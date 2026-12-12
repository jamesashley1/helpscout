// The agent loop: Claude searches and reads with Tavily until it calls
// submit_plan. Every step is reported through send() as an SSE event.
import { anthropic } from "../clients.js";
import { MODEL, MAX_TURNS } from "../config.js";
import { addLocations } from "../lib/geocode.js";
import { systemPrompt, userMessage, translatePrompt } from "./prompt.js";
import { TOOLS, submitPlanTool, runTool } from "./tools.js";

export async function runAgent({ situation, zip, language }, send) {
  const messages = [{ role: "user", content: userMessage(zip, situation) }];
  send({ type: "step", kind: "think", text: "Reading your situation" });

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const lastTurn = turn === MAX_TURNS - 1;
    const resp = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: systemPrompt(language),
      tools: TOOLS,
      tool_choice: lastTurn ? { type: "tool", name: "submit_plan" } : { type: "auto" },
      messages,
    });
    messages.push({ role: "assistant", content: resp.content });

    for (const block of resp.content) {
      if (block.type === "text" && block.text.trim()) send({ type: "step", kind: "think", text: block.text.trim() });
    }

    const toolUses = resp.content.filter((b) => b.type === "tool_use");
    const submit = toolUses.find((b) => b.name === "submit_plan");
    if (submit) return addLocations(submit.input, zip, send);

    if (!toolUses.length) {
      messages.push({ role: "user", content: "Please call submit_plan now with what you have found." });
      continue;
    }

    const results = [];
    for (const tu of toolUses) {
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
  }
  throw new Error("Ran out of steps before a plan was ready.");
}

export async function translatePlan(plan, language) {
  const resp = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 8000,
    tools: [{ ...submitPlanTool, description: "Return the translated plan." }],
    tool_choice: { type: "tool", name: "submit_plan" },
    messages: [{ role: "user", content: translatePrompt(plan, language) }],
  });
  const out = resp.content.find((b) => b.type === "tool_use").input;
  // Keep the geocodes from the original; the model never sees them as its job.
  out.center = plan.center;
  out.programs?.forEach((p) => {
    const o = plan.programs.find((x) => x.id === p.id);
    if (o) { p.lat = o.lat; p.lng = o.lng; }
  });
  return out;
}
