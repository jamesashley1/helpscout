// Tool definitions Claude sees, and the code that runs them.
import fs from "node:fs";
import { tvly } from "../clients.js";
import { hostname } from "../lib/sse.js";
import { SEARCH_OPTIONS, OFFICIAL_OPTIONS, mergeResults } from "./sources.js";

// The plan schema lives in contract/ so the frontend and backend share one copy.
const { $schema, $id, title, ...PLAN_SCHEMA } = JSON.parse(
  fs.readFileSync(new URL("../../contract/plan.schema.json", import.meta.url), "utf8"),
);
export { PLAN_SCHEMA };

export const submitPlanTool = {
  name: "submit_plan",
  description: "Submit the final plan. Call this exactly once, when research is done.",
  input_schema: PLAN_SCHEMA,
};

export const TOOLS = [
  {
    name: "web_search",
    description:
      "Search the live web with Tavily. Use specific local queries that include the county or city, e.g. 'emergency rental assistance Gwinnett County GA 2026'. Returns titles, URLs and snippets. Results from government sites come first and are marked official: true.",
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
  submitPlanTool,
];

export async function runTool(name, input, send) {
  if (name === "web_search") {
    send({ type: "step", kind: "search", text: input.purpose || input.query, query: input.query });
    // The .gov search is a bonus: if it fails, use the main results alone.
    const [main, official] = await Promise.all([
      tvly.search(input.query, SEARCH_OPTIONS),
      tvly.search(input.query, OFFICIAL_OPTIONS).catch(() => ({ results: [] })),
    ]);
    const results = mergeResults([official.results || [], main.results || []], hostname)
      .map((x) => ({ title: x.title, url: x.url, official: x.official, host: x.host, content: (x.content || "").slice(0, 700) }));
    send({ type: "sources", sources: results.map(({ title, url, host, official }) => ({ title, url, host, official })) });
    return JSON.stringify(results.map(({ host, ...x }) => x));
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
