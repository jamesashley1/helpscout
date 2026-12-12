// HelpScout server
// Claude runs an agent loop with Tavily tools, streams its work to the browser
// over Server-Sent Events, and finishes by submitting a structured plan.

import "dotenv/config";
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { tavily } from "@tavily/core";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const MAX_TURNS = 10;

const hasKeys = Boolean(process.env.ANTHROPIC_API_KEY && process.env.TAVILY_API_KEY);
const anthropic = hasKeys ? new Anthropic() : null;
const tvly = hasKeys ? tavily({ apiKey: process.env.TAVILY_API_KEY }) : null;

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) => res.json({ ok: true, live: hasKeys, model: MODEL }));

// ---------------------------------------------------------------------------
// The plan schema. Claude must call submit_plan with exactly this shape.
// The frontend renders every visual straight from it.
// ---------------------------------------------------------------------------
const PLAN_SCHEMA = {
  type: "object",
  required: ["summary", "crisis", "programs", "timeline", "documents"],
  properties: {
    summary: { type: "string", description: "2-3 warm, plain sentences describing the situation and the overall plan. Speak directly to the person." },
    crisis: { type: "boolean", description: "True if the person mentions risk of harm to themselves or others, abuse, or a medical emergency." },
    area_name: { type: "string", description: "City/county name for the zip, e.g. 'Gwinnett County, GA'." },
    programs: {
      type: "array",
      description: "4-8 programs, best fit first.",
      items: {
        type: "object",
        required: ["id", "name", "org", "category", "eligibility", "reason", "benefit", "sources"],
        properties: {
          id: { type: "string", description: "short slug, e.g. 'snap'" },
          name: { type: "string" },
          org: { type: "string", description: "Who runs it" },
          category: { type: "string", enum: ["housing", "food", "utilities", "income", "health", "jobs", "legal", "other"] },
          eligibility: { type: "string", enum: ["likely", "possible", "unlikely"] },
          reason: { type: "string", description: "One sentence: why this eligibility rating, tied to what the person said." },
          benefit: { type: "string", description: "What they could get, e.g. 'Up to 3 months of rent paid to landlord'." },
          deadline: { type: ["string", "null"], description: "Deadline or timing if known from a source, else null." },
          phone: { type: ["string", "null"] },
          website: { type: ["string", "null"] },
          address: { type: ["string", "null"], description: "Full street address of a physical location if the source gives one, else null. Never invent." },
          documents: { type: "array", items: { type: "string" } },
          draft: { type: "string", description: "A ready-to-use phone script or application answer the person can use, first person, under 120 words." },
          sources: {
            type: "array",
            items: { type: "object", required: ["title", "url"], properties: { title: { type: "string" }, url: { type: "string" } } },
          },
        },
      },
    },
    timeline: {
      type: "array",
      description: "Ordered steps. 2-3 for today, 2-3 for this_week, 1-3 for this_month.",
      items: {
        type: "object",
        required: ["when", "title"],
        properties: {
          when: { type: "string", enum: ["today", "this_week", "this_month"] },
          title: { type: "string" },
          detail: { type: "string" },
          program_id: { type: ["string", "null"] },
        },
      },
    },
    documents: {
      type: "array",
      description: "Deduplicated checklist of documents across all programs.",
      items: {
        type: "object",
        required: ["item", "program_ids"],
        properties: {
          item: { type: "string" },
          why: { type: "string" },
          program_ids: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
};

const TOOLS = [
  {
    name: "web_search",
    description:
      "Search the live web with Tavily. Use specific local queries that include the county or city, e.g. 'emergency rental assistance Gwinnett County GA 2026'. Returns titles, URLs and snippets.",
    input_schema: {
      type: "object",
      required: ["query"],
      properties: {
        query: { type: "string" },
        purpose: { type: "string", description: "Short human-readable label shown in the UI, e.g. 'Rent assistance in Gwinnett County'" },
      },
    },
  },
  {
    name: "read_pages",
    description:
      "Read the full text of up to 5 pages with Tavily Extract. Use this on official program pages to confirm eligibility rules, deadlines, phone numbers and addresses before you rate eligibility.",
    input_schema: {
      type: "object",
      required: ["urls"],
      properties: {
        urls: { type: "array", items: { type: "string" }, maxItems: 5 },
        purpose: { type: "string", description: "Short label shown in the UI" },
      },
    },
  },
  {
    name: "submit_plan",
    description: "Submit the final plan. Call this exactly once, when research is done.",
    input_schema: PLAN_SCHEMA,
  },
];

const SYSTEM = `You are HelpScout, a caring and practical caseworker.
A person describes a hard situation in their own words. Your job: find real, current, LOCAL help near their zip code and turn it into a clear plan.

How to work:
1. Work out the needs (housing, food, utilities, income, health, jobs, legal) from what they said.
2. Use web_search for each need with local queries. Prefer official sources (.gov, county sites, 211, established nonprofits).
3. Use read_pages on the most promising official pages to confirm eligibility, deadlines, phone numbers and addresses.
4. Aim for about 4-6 searches and 2-3 reads. Be efficient; the person is waiting.
5. Call submit_plan once.

Rules:
- Every program must cite at least one source URL you actually saw. Never invent phone numbers, addresses, amounts or deadlines; use null if unknown.
- Rate eligibility honestly from what the person said. Explain the rating in one sentence.
- Include 211 (call or text 211) as a fallback program unless clearly irrelevant.
- If the person mentions danger to themselves or others, abuse, or a medical emergency, set crisis=true.
- Write everything in this language: {{LANGUAGE}}. Use warm, plain words at about a 6th-grade reading level.
- Before each tool call, write one short sentence about what you are doing next. It is shown to the person live.`;

// ---------------------------------------------------------------------------
// SSE helpers
// ---------------------------------------------------------------------------
function sse(res) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });
  return (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);
}

const hostname = (u) => {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; }
};

// ---------------------------------------------------------------------------
// Tool execution
// ---------------------------------------------------------------------------
async function runTool(name, input, send) {
  if (name === "web_search") {
    send({ type: "step", kind: "search", text: input.purpose || input.query, query: input.query });
    const r = await tvly.search(input.query, { searchDepth: "advanced", maxResults: 6, country: "united states" });
    const results = (r.results || []).map((x) => ({ title: x.title, url: x.url, content: (x.content || "").slice(0, 700) }));
    send({ type: "sources", sources: results.map((x) => ({ title: x.title, url: x.url, host: hostname(x.url) })) });
    return JSON.stringify(results);
  }
  if (name === "read_pages") {
    const urls = (input.urls || []).slice(0, 5);
    send({ type: "step", kind: "read", text: input.purpose || `Reading ${urls.length} page${urls.length === 1 ? "" : "s"}`, urls: urls.map(hostname) });
    const r = await tvly.extract(urls, { extractDepth: "basic" });
    const pages = (r.results || []).map((x) => ({ url: x.url, text: (x.rawContent || "").slice(0, 7000) }));
    const failed = (r.failedResults || []).map((x) => x.url);
    return JSON.stringify({ pages, failed });
  }
  return JSON.stringify({ error: `Unknown tool ${name}` });
}

// Geocode with OpenStreetMap Nominatim (free, 1 request/sec, needs a User-Agent).
async function geocode(q) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`;
    const r = await fetch(url, { headers: { "User-Agent": "HelpScout-hackathon/0.1" } });
    const j = await r.json();
    if (j[0]) return { lat: Number(j[0].lat), lng: Number(j[0].lon) };
  } catch {}
  return null;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function addLocations(plan, zip, send) {
  send({ type: "step", kind: "map", text: "Placing locations on the map" });
  plan.center = await geocode(`${zip}, USA`);
  for (const p of plan.programs || []) {
    if (!p.address) continue;
    await sleep(1100);
    const loc = await geocode(p.address);
    if (loc) Object.assign(p, loc);
  }
  return plan;
}

// ---------------------------------------------------------------------------
// Main endpoint: POST /api/plan  { situation, zip, language }
// ---------------------------------------------------------------------------
app.post("/api/plan", async (req, res) => {
  const send = sse(res);
  const { situation = "", zip = "", language = "English" } = req.body || {};

  if (!hasKeys) {
    send({ type: "error", message: "Server has no API keys. Add them to .env, or use demo mode." });
    return res.end();
  }

  const messages = [
    {
      role: "user",
      content: `My zip code: ${zip}\nToday's date: ${new Date().toDateString()}\n\nMy situation, in my words:\n"""${situation}"""`,
    },
  ];

  try {
    send({ type: "step", kind: "think", text: "Reading your situation" });

    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const lastTurn = turn === MAX_TURNS - 1;
      const resp = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 8000,
        system: SYSTEM.replace("{{LANGUAGE}}", language),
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
      if (submit) {
        const plan = await addLocations(submit.input, zip, send);
        send({ type: "plan", plan });
        send({ type: "done" });
        return res.end();
      }
      if (!toolUses.length) {
        messages.push({ role: "user", content: "Please call submit_plan now with what you have found." });
        continue;
      }

      const results = [];
      for (const tu of toolUses) {
        let content;
        try { content = await runTool(tu.name, tu.input, send); }
        catch (e) { content = JSON.stringify({ error: String(e.message || e) }); send({ type: "step", kind: "warn", text: `A source didn't load, moving on` }); }
        results.push({ type: "tool_result", tool_use_id: tu.id, content });
      }
      messages.push({ role: "user", content: results });
    }
    send({ type: "error", message: "Ran out of steps before a plan was ready." });
  } catch (e) {
    console.error(e);
    send({ type: "error", message: String(e.message || e) });
  }
  res.end();
});

// ---------------------------------------------------------------------------
// POST /api/translate  { plan, language } -> translated plan (same shape)
// ---------------------------------------------------------------------------
app.post("/api/translate", async (req, res) => {
  if (!hasKeys) return res.status(400).json({ error: "No API keys" });
  const { plan, language } = req.body || {};
  try {
    const resp = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 8000,
      tools: [{ ...TOOLS[2], description: "Return the translated plan." }],
      tool_choice: { type: "tool", name: "submit_plan" },
      messages: [{
        role: "user",
        content: `Translate every human-readable string in this plan into ${language}. Keep warm, plain wording. Do not change ids, enums, URLs, phone numbers, addresses, or numbers.\n\n${JSON.stringify(plan)}`,
      }],
    });
    const out = resp.content.find((b) => b.type === "tool_use").input;
    // keep geocodes from the original
    out.center = plan.center;
    out.programs?.forEach((p) => {
      const o = plan.programs.find((x) => x.id === p.id);
      if (o) { p.lat = o.lat; p.lng = o.lng; }
    });
    res.json({ plan: out });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`HelpScout on http://localhost:${PORT}  (${hasKeys ? "live mode, " + MODEL : "no keys: demo mode only"})`);
});
