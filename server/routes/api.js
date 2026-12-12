// HTTP API. Request and response shapes are documented in contract/API.md.
import { Router } from "express";
import { hasKeys, MODEL } from "../config.js";
import { sse } from "../lib/sse.js";
import { runAgent, translatePlan } from "../agent/run.js";

export const api = Router();

api.get("/health", (_req, res) => res.json({ ok: true, live: hasKeys, model: MODEL }));

// POST /api/plan  { situation, zip, language }  ->  SSE stream
api.post("/plan", async (req, res) => {
  const send = sse(res);
  const { situation = "", zip = "", language = "English" } = req.body || {};
  if (!hasKeys) {
    send({ type: "error", message: "Server has no API keys. Add them to .env, or use demo mode." });
    return res.end();
  }
  try {
    const plan = await runAgent({ situation, zip, language }, send);
    send({ type: "plan", plan });
    send({ type: "done" });
  } catch (e) {
    console.error(e);
    send({ type: "error", message: String(e.message || e) });
  }
  res.end();
});

// POST /api/translate  { plan, language }  ->  { plan }
api.post("/translate", async (req, res) => {
  if (!hasKeys) return res.status(400).json({ error: "No API keys" });
  const { plan, language } = req.body || {};
  try {
    res.json({ plan: await translatePlan(plan, language) });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});
