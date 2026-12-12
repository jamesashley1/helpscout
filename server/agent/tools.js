// Tool definitions Claude sees, and the code that runs them.
import fs from "node:fs";
import { tvly } from "../clients.js";
import { hostname } from "../lib/sse.js";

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
  submitPlanTool,
];

export async function runTool(name, input, send) {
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
