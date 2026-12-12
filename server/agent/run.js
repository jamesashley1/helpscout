// The agent loop: Claude searches and reads with Tavily until it calls
// submit_plan. Every step is reported through send() as an SSE event.
//
// Current models (claude-sonnet-5-5, claude-opus-5-5) reject a forced
// tool_choice, so Claude is asked to call submit_plan in the prompt and the
// server checks the plan it gets back: first against the schema, then that
// every phone number and address appears in something Claude read.
import { anthropic } from "../clients.js";
import { MODEL, MAX_TURNS, EFFORT } from "../config.js";
import { addLocations } from "../lib/geocode.js";
import { hostname } from "../lib/sse.js";
import { planErrors } from "../lib/validate-plan.js";
import { SourceText, unverified } from "../lib/verify.js";
import { systemPrompt, userMessage, translatePrompt, LAST_TURN_NOTICE } from "./prompt.js";
import { TOOLS, submitPlanTool, runTool } from "./tools.js";
import { markOfficialSources } from "./sources.js";
import { UI_STRINGS, mergeTranslated } from "../lib/languages.js";

// Short notes Claude writes between tool calls can come back as thinking
// blocks instead of text. display "updates" returns them with their text, so
// the live trace keeps showing what Claude is doing.
const REQUEST = {
  betas: ["thinking-display-updates-2026-08-18"],
  thinking: { type: "adaptive", display: "updates" },
  max_tokens: 16000,
};

async function ask(params, signal) {
  const resp = await anthropic.beta.messages.create({ model: MODEL, ...REQUEST, ...params }, { signal });
  if (resp.stop_reason === "refusal") {
    throw new Error("Claude declined this request. Try describing the situation another way, or call 211.");
  }
  return resp;
}

// The text of a step Claude wants to show the person, from a text block or a progress-update thinking block.
const noteText = (block) =>
  (block.type === "text" && block.text.trim()) || (block.type === "thinking" && block.thinking?.trim()) || "";

const stopIfAborted = (signal) => { if (signal?.aborted) throw signal.reason ?? new Error("Aborted"); };

// signal (optional) is aborted when the person closes the page; the loop stops
// at the next request instead of spending more on a plan nobody will see.
export async function runAgent({ situation, zip, language }, send, signal) {
  const ctx = { send, sources: new SourceText(), steps: 0, askedToVerify: false };
  const messages = [{ role: "user", content: userMessage(zip, situation) }];
  send({ type: "step", kind: "think", text: "Reading your situation" });

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    stopIfAborted(signal);
    const resp = await ask({
      system: systemPrompt(language),
      tools: TOOLS,
      messages,
      output_config: { effort: EFFORT },
      // The tools, system prompt and conversation so far are the same on every
      // turn, so each turn reads them from the cache instead of paying again.
      cache_control: { type: "ephemeral" },
    }, signal);
    messages.push({ role: "assistant", content: resp.content });

    for (const block of resp.content) {
      const text = noteText(block);
      if (text) send({ type: "step", kind: "think", text });
    }

    const toolUses = resp.content.filter((b) => b.type === "tool_use");
    if (!toolUses.length) {
      messages.push({ role: "user", content: "Please call submit_plan now with what you have found." });
      continue;
    }

    // A good plan ends the run at once, without running other tools from the same turn.
    const submit = toolUses.find((b) => b.name === "submit_plan");
    const verdict = submit && checkPlan(submit, ctx);
    if (verdict?.ok) {
      stopIfAborted(signal);
      return markOfficialSources(await addLocations(submit.input, zip, send, signal), hostname);
    }

    // Searches and reads from the same turn run at the same time.
    const results = await Promise.all(toolUses.filter((b) => b !== submit).map(async (tu) => {
      try {
        return { type: "tool_result", tool_use_id: tu.id, content: await runTool(tu.name, tu.input, ctx) };
      } catch (e) {
        send({ type: "step", kind: "warn", text: "A source didn't load, moving on" });
        return { type: "tool_result", tool_use_id: tu.id, content: JSON.stringify({ error: String(e.message || e) }) };
      }
    }));
    if (verdict) results.push(verdict.result);
    messages.push({ role: "user", content: results });

    // Before the last turn, tell Claude to stop researching and submit.
    if (turn === MAX_TURNS - 2) messages.push({ role: "system", content: LAST_TURN_NOTICE });
  }
  throw new Error("Ran out of steps before a plan was ready.");
}

// Returns { ok: true } for a plan that can be shown, or { result } with a
// tool_result telling Claude what to fix.
function checkPlan(tu, ctx) {
  const fix = (content) => ({ result: { type: "tool_result", tool_use_id: tu.id, is_error: true, content } });
  const errors = planErrors(tu.input);
  if (errors) return fix(`The plan does not match the schema. Fix these and call submit_plan again:\n${errors}`);

  const missing = unverified(tu.input, ctx.sources);
  if (!missing.length) return { ok: true };
  const list = missing.map((m) => `- ${m.id}: ${m.field} "${m.value}"`).join("\n");
  // Ask Claude once to find a source; after that, remove what is still unsourced.
  if (!ctx.askedToVerify) {
    ctx.askedToVerify = true;
    return fix(`These details don't appear in any search result or page you read:\n${list}\nUse read_pages on the page that lists them, or set them to null. Then call submit_plan again.`);
  }
  for (const m of missing) tu.input.programs.find((p) => p.id === m.id)[m.field] = null;
  ctx.send({ type: "step", kind: "warn", text: `Removed ${missing.length} phone number${missing.length === 1 ? "" : "s"} or address${missing.length === 1 ? "" : "es"} we couldn't find in a source` });
  return { ok: true };
}

export async function translatePlan(plan, language) {
  const messages = [{ role: "user", content: translatePrompt(plan, language) }];
  // One retry if Claude answers without calling the tool or returns an invalid plan.
  for (let attempt = 0; attempt < 2; attempt++) {
    const resp = await ask({
      tools: [{ ...submitPlanTool, description: "Return the translated plan." }],
      output_config: { effort: "low" },
      messages,
    });
    messages.push({ role: "assistant", content: resp.content });
    const tu = resp.content.find((b) => b.type === "tool_use" && b.name === "submit_plan");
    const errors = tu ? planErrors(tu.input) : "No submit_plan call.";
    if (!errors) return keepServerFields(tu.input, plan);
    messages.push({
      role: "user",
      content: tu
        ? [{ type: "tool_result", tool_use_id: tu.id, is_error: true, content: `Fix these and call submit_plan again:\n${errors}` }]
        : "Call submit_plan with the translated plan.",
    });
  }
  throw new Error("Translation did not return a valid plan.");
}

// The page's own words (buttons, headings) in another language, translated
// from the English strings once and kept for the life of the server. Only the
// server's copy of the strings is translated, so no request can change what
// other visitors see.
const uiCache = new Map(); // language name -> Promise of strings

export function translateUI(language) {
  if (language === "English") return Promise.resolve(UI_STRINGS.en);
  if (language === "Spanish") return Promise.resolve(UI_STRINGS.es);
  if (!uiCache.has(language)) {
    const p = askForStrings(language);
    uiCache.set(language, p);
    p.catch(() => uiCache.delete(language)); // try again on the next request
  }
  return uiCache.get(language);
}

async function askForStrings(language) {
  const english = UI_STRINGS.en;
  const tool = {
    name: "submit_strings",
    description: "Return the translated strings.",
    input_schema: { type: "object", properties: { strings: { type: "object" } }, required: ["strings"] },
  };
  const messages = [{
    role: "user",
    content: `These are the labels and messages of a website that helps people in hard situations (job loss, eviction, hunger) find local help. Translate every string value into ${language}, in warm, plain words at about a 6th-grade reading level. Keep the same keys. Keep placeholders such as {zip} and {n} exactly as they are. Keep "HelpScout", 211, 911 and 988 unchanged. Return the result by calling submit_strings with the whole object as "strings".\n\n${JSON.stringify(english)}`,
  }];
  for (let attempt = 0; attempt < 2; attempt++) {
    const resp = await ask({ tools: [tool], output_config: { effort: "low" }, messages });
    const tu = resp.content.find((b) => b.type === "tool_use" && b.name === "submit_strings");
    if (tu?.input?.strings && typeof tu.input.strings === "object") return mergeTranslated(english, tu.input.strings);
    messages.push({ role: "assistant", content: resp.content }, { role: "user", content: "Call submit_strings with the translated strings." });
  }
  throw new Error("Translation did not return the strings.");
}

// Keep what the server added to the original (geocodes, official flags);
// translation never touches them.
function keepServerFields(out, plan) {
  out.center = plan.center;
  out.programs?.forEach((p) => {
    const o = plan.programs.find((x) => x.id === p.id);
    if (o) { p.lat = o.lat; p.lng = o.lng; }
  });
  return markOfficialSources(out, hostname);
}
