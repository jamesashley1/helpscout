// HTTP API. Request and response shapes are documented in contract/API.md.
import { Router } from "express";
import { hasKeys, MODEL, PLAN_LIMIT_PER_HOUR, TRANSLATE_LIMIT_PER_HOUR } from "../config.js";
import { sse } from "../lib/sse.js";
import { rateLimit } from "../lib/rate-limit.js";
import { runAgent, translatePlan, translateUI } from "../agent/run.js";
import { isLanguageName, languageByCode } from "../lib/languages.js";

export const api = Router();

api.get("/health", (_req, res) => res.json({ ok: true, live: hasKeys, model: MODEL }));

// POST /api/plan  { situation, zip, language }  ->  SSE stream
// Rate limited before the stream starts, so a refusal is a plain 429 with JSON.
api.post("/plan", rateLimit(PLAN_LIMIT_PER_HOUR), async (req, res) => {
  const send = sse(res);
  const { situation = "", zip = "" } = req.body || {};
  const language = isLanguageName(req.body?.language) ? req.body.language : "English";
  if (!hasKeys) {
    send({ type: "error", message: "Server has no API keys. Add them to .env, or use demo mode." });
    return res.end();
  }
  // Stop the agent if the person closes the page or starts over.
  const stop = new AbortController();
  let finished = false;
  res.on("close", () => { if (!finished) stop.abort(new Error("Client disconnected")); });
  try {
    const plan = await runAgent({ situation, zip, language }, send, stop.signal);
    send({ type: "plan", plan });
    send({ type: "done" });
  } catch (e) {
    if (stop.signal.aborted) console.log("Plan run stopped: the page was closed.");
    else { console.error(e); send({ type: "error", message: String(e.message || e) }); }
  } finally {
    finished = true;
  }
  res.end();
});

// POST /api/translate  { plan, language }  ->  { plan }
api.post("/translate", rateLimit(TRANSLATE_LIMIT_PER_HOUR), async (req, res) => {
  if (!hasKeys) return res.status(400).json({ error: "No API keys" });
  const { plan, language } = req.body || {};
  if (!isLanguageName(language)) return res.status(400).json({ error: "That language isn't offered." });
  try {
    res.json({ plan: await translatePlan(plan, language) });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

// POST /api/ui  { language: "vi" }  ->  { strings }
// The page's own words in a language from contract/languages.json.
api.post("/ui", rateLimit(TRANSLATE_LIMIT_PER_HOUR), async (req, res) => {
  const lang = languageByCode(req.body?.language);
  if (!lang) return res.status(400).json({ error: "That language isn't offered." });
  if (!hasKeys && !["en", "es"].includes(lang.code)) return res.status(400).json({ error: "No API keys" });
  try {
    res.json({ strings: await translateUI(lang.name) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: String(e.message || e) });
  }
});
