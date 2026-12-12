// The agent loop: Claude searches and reads with Tavily until it calls
// submit_plan. Every step is reported through send() as an SSE event.
//
// Current models (claude-sonnet-5-5, claude-opus-5-5) reject a forced
// tool_choice, so Claude is asked to call submit_plan in the prompt and the
// server validates the plan it gets back.
import { anthropic } from "../clients.js";
import { MODEL, MAX_TURNS } from "../config.js";
import { addLocations } from "../lib/geocode.js";
import { planErrors } from "../lib/validate-plan.js";
import { systemPrompt, userMessage, translatePrompt, LAST_TURN_NOTICE } from "./prompt.js";
import { TOOLS, submitPlanTool, runTool } from "./tools.js";

// Short notes Claude writes between tool calls can come back as thinking
// blocks instead of text. display "updates" returns them with their text, so
// the live trace keeps showing what Claude is doing.
const REQUEST = {
  betas: ["thinking-display-updates-2026-08-18"],
  thinking: { type: "adaptive", display: "updates" },
  max_tokens: 16000,
};

async function ask(params) {
  const resp = await anthropic.beta.messages.create({ model: MODEL, ...REQUEST, ...params });
  if (resp.stop_reason === "refusal") {
    throw new Error("Claude declined this request. Try describing the situation another way, or call 211.");
  }
  return resp;
}

// The text of a step Claude wants to show the person, from a text block or a progress-update thinking block.
const noteText = (block) =>
  (block.type === "text" && block.text.trim()) || (block.type === "thinking" && block.thinking?.trim()) || "";

export async function runAgent({ situation, zip, language }, send) {
  const messages = [{ role: "user", content: userMessage(zip, situation) }];
  send({ type: "step", kind: "think", text: "Reading your situation" });

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const resp = await ask({ system: systemPrompt(language), tools: TOOLS, messages });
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

    const results = [];
    for (const tu of toolUses) {
      if (tu.name === "submit_plan") {
        const errors = planErrors(tu.input);
        if (!errors) return addLocations(tu.input, zip, send);
        results.push({ type: "tool_result", tool_use_id: tu.id, is_error: true,
          content: `The plan does not match the schema. Fix these and call submit_plan again:\n${errors}` });
        continue;
      }
      let content;
      try {
        content = await runTool(tu.name, tu.input, send);
      } catch (e) {
        content = JSON.stringify({ error: String(e.message || e) });
        send({ type: "step", kind: "warn", text: "A source didn't load, moving on" });
      }
      results.push({ type: "tool_result", tool_use_id: tu.id, content });
    }
    messages.push({ role: "user", content: results });

    // Before the last turn, tell Claude to stop researching and submit.
    if (turn === MAX_TURNS - 2) messages.push({ role: "system", content: LAST_TURN_NOTICE });
  }
  throw new Error("Ran out of steps before a plan was ready.");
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
    if (!errors) return keepGeocodes(tu.input, plan);
    messages.push({
      role: "user",
      content: tu
        ? [{ type: "tool_result", tool_use_id: tu.id, is_error: true, content: `Fix these and call submit_plan again:\n${errors}` }]
        : "Call submit_plan with the translated plan.",
    });
  }
  throw new Error("Translation did not return a valid plan.");
}

// Keep the geocodes from the original; translation never touches them.
function keepGeocodes(out, plan) {
  out.center = plan.center;
  out.programs?.forEach((p) => {
    const o = plan.programs.find((x) => x.id === p.id);
    if (o) { p.lat = o.lat; p.lng = o.lng; }
  });
  return out;
}
