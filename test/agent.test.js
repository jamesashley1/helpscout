// Runs the agent loop and translation against fake Claude and Tavily clients,
// so the request shapes and retry logic can be checked without API keys.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

process.env.ANTHROPIC_API_KEY ||= "test-key";
process.env.TAVILY_API_KEY ||= "test-key";
const { anthropic, tvly } = await import("../server/clients.js");
const { runAgent, translatePlan } = await import("../server/agent/run.js");
const { MAX_TURNS } = await import("../server/config.js");

const fixture = (l) => JSON.parse(fs.readFileSync(new URL(`../contract/fixtures/plan.${l}.json`, import.meta.url), "utf8"));
// A valid plan as Claude would send it: no geocodes, and no addresses so the geocoder doesn't sleep.
const claudePlan = (l = "en") => {
  const p = fixture(l);
  delete p.center;
  p.programs.forEach((x) => { delete x.lat; delete x.lng; x.address = null; });
  return p;
};

let requests, replies, searches;
const reply = (content, stop_reason = "tool_use") => ({ content, stop_reason });
const toolUse = (id, name, input) => ({ type: "tool_use", id, name, input });

beforeEach(() => {
  requests = [];
  replies = [];
  searches = [];
  anthropic.beta.messages.create = async (params) => {
    requests.push(structuredClone(params));
    return replies.shift() ?? reply([toolUse("tu_x", "web_search", { query: "more" })]);
  };
  tvly.search = async (_q, opts) => {
    searches.push(opts);
    return { results: [{ title: "211", url: "https://www.211.org", content: "Call 211" }] };
  };
  tvly.extract = async () => ({ results: [], failedResults: [] });
  globalThis.fetch = async () => ({ json: async () => [{ lat: "33.77", lon: "-84.29" }] });
});

test("agent never forces a tool call and shows progress notes in the trace", async () => {
  const bad = claudePlan(); delete bad.summary;
  replies.push(
    reply([{ type: "thinking", thinking: "Looking for rent help first." }, toolUse("tu_1", "web_search", { query: "rent help" })]),
    reply([toolUse("tu_2", "submit_plan", bad)]),
    reply([toolUse("tu_3", "submit_plan", claudePlan())]),
  );
  const events = [];
  const plan = await runAgent({ situation: "Laid off", zip: "30030", language: "English" }, (e) => events.push(e));

  assert.equal(requests.length, 3);
  for (const r of requests) {
    assert.equal(r.tool_choice, undefined);
    assert.deepEqual(r.thinking, { type: "adaptive", display: "updates" });
    assert.ok(r.betas.includes("thinking-display-updates-2026-08-18"));
  }
  assert.ok(events.some((e) => e.kind === "think" && e.text === "Looking for rent help first."));
  assert.ok(events.some((e) => e.type === "sources" && e.sources[0].official === true));
  // Each web_search runs a filtered search and a .gov-only search.
  assert.equal(searches.length, 2);
  assert.ok(searches.some((o) => o.excludeDomains?.includes("facebook.com")));
  assert.ok(searches.some((o) => o.includeDomains?.includes(".gov")));
  // The invalid plan went back to Claude as an error tool_result naming the problem.
  const fix = requests[2].messages.at(-1).content[0];
  assert.equal(fix.is_error, true);
  assert.match(fix.content, /summary/);
  assert.deepEqual(plan.center, { lat: 33.77, lng: -84.29 });
});

test("agent adds a last-turn notice and gives up after MAX_TURNS", async () => {
  await assert.rejects(runAgent({ situation: "x", zip: "30030", language: "English" }, () => {}), /Ran out of steps/);
  assert.equal(requests.length, MAX_TURNS);
  const last = requests.at(-1).messages.at(-1);
  assert.equal(last.role, "system");
  assert.match(last.content, /submit_plan/);
  assert.ok(requests.slice(0, -1).every((r) => r.messages.at(-1).role !== "system"));
});

test("a refusal becomes a readable error", async () => {
  replies.push(reply([], "refusal"));
  await assert.rejects(runAgent({ situation: "x", zip: "1", language: "English" }, () => {}), /declined/);
});

test("translation retries once when Claude answers in text, and keeps the geocodes", async () => {
  replies.push(reply([{ type: "text", text: "Here is the plan..." }], "end_turn"), reply([toolUse("tu_t", "submit_plan", claudePlan("es"))]));
  const original = fixture("en");
  const out = await translatePlan(original, "Spanish");
  assert.equal(requests.length, 2);
  assert.equal(requests[0].tool_choice, undefined);
  assert.deepEqual(requests[0].output_config, { effort: "low" });
  assert.equal(out.summary, fixture("es").summary);
  assert.deepEqual(out.center, original.center);
  assert.equal(out.programs[0].lat, original.programs[0].lat);
});

test("addresses are cleaned up before geocoding", async () => {
  const { addressQueries } = await import("../server/lib/geocode.js");
  assert.deepEqual(
    addressQueries("205 Sycamore St, Decatur, GA 30030 (Threshold Ministry). Salvation Army: 3500 Sherrydale Lane, Decatur, GA 30032, 404-486-2714."),
    [{ q: "205 Sycamore St, Decatur, GA 30030" }, { street: "205 Sycamore Street", state: "GA", postalcode: "30030" }],
  );
  assert.deepEqual(addressQueries("3597 Covington Hwy, Decatur, GA 30032")[1], { street: "3597 Covington Highway", state: "GA", postalcode: "30032" });
  assert.deepEqual(addressQueries("Holy Trinity Church, 12 Main St., Decatur, GA 30030")[0], { q: "12 Main St, Decatur, GA 30030" });
  assert.deepEqual(addressQueries("Holy Trinity Episcopal Church, Sycamore Place, Decatur, GA (pantry entrance)"), [{ q: "Holy Trinity Episcopal Church, Sycamore Place, Decatur, GA" }]);
});

test("a directional abbreviation doesn't cut the address short", async () => {
  const { addressQueries } = await import("../server/lib/geocode.js");
  assert.equal(addressQueries("123 N. Decatur Rd., Decatur, GA 30030")[0].q, "123 N Decatur Rd, Decatur, GA 30030");
});


test("plan requests use the configured effort and prompt caching", async () => {
  replies.push(reply([toolUse("tu_1", "submit_plan", claudePlan())]));
  await runAgent({ situation: "x", zip: "30030", language: "English" }, () => {});
  assert.deepEqual(requests[0].output_config, { effort: "medium" });
  assert.deepEqual(requests[0].cache_control, { type: "ephemeral" });
});

test("searches from one turn run at the same time, and sources name their step", async () => {
  let running = 0, overlap = 0;
  tvly.search = async (_q, opts) => {
    running++; overlap = Math.max(overlap, running);
    await new Promise((r) => setTimeout(r, 20));
    running--;
    return { results: [{ title: "DFCS", url: `https://dfcs.georgia.gov/${opts.includeDomains ? "gov" : "main"}`, content: "" }] };
  };
  replies.push(
    reply([toolUse("tu_a", "web_search", { query: "rent" }), toolUse("tu_b", "web_search", { query: "food" })]),
    reply([toolUse("tu_c", "submit_plan", claudePlan())]),
  );
  const events = [];
  await runAgent({ situation: "x", zip: "30030", language: "English" }, (e) => events.push(e));
  assert.equal(overlap, 4); // two web_search calls, each running two Tavily searches
  const stepIds = events.filter((e) => e.kind === "search").map((e) => e.id);
  assert.deepEqual(events.filter((e) => e.type === "sources").map((e) => e.step).sort(), stepIds.sort());
  assert.equal(requests[1].messages.at(-1).content.length, 2);
});

test("an unsourced phone number is sent back once, then removed", async () => {
  const withPhone = () => { const p = claudePlan(); p.programs[0].phone = "770-555-0100"; return p; };
  replies.push(reply([toolUse("tu_1", "submit_plan", withPhone())]), reply([toolUse("tu_2", "submit_plan", withPhone())]));
  const events = [];
  const plan = await runAgent({ situation: "x", zip: "30030", language: "English" }, (e) => events.push(e));
  const asked = requests[1].messages.at(-1).content[0];
  assert.equal(asked.is_error, true);
  assert.match(asked.content, /770-555-0100/);
  assert.equal(plan.programs[0].phone, null);
  assert.ok(events.some((e) => e.kind === "warn" && /Removed 1 phone number/.test(e.text)));
});

test("a phone number found in a search result is kept", async () => {
  tvly.search = async () => ({ results: [{ title: "DeKalb", url: "https://dekalbcountyga.gov/x", content: "Call 404-687-3500" }] });
  const p = claudePlan(); p.programs[0].phone = "(404) 687-3500";
  replies.push(reply([toolUse("tu_1", "web_search", { query: "rent" })]), reply([toolUse("tu_2", "submit_plan", p)]));
  const plan = await runAgent({ situation: "x", zip: "30030", language: "English" }, () => {});
  assert.equal(plan.programs[0].phone, "(404) 687-3500");
  assert.equal(requests.length, 2);
});

test("program sources are marked official", async () => {
  replies.push(reply([toolUse("tu_1", "submit_plan", claudePlan())]));
  const plan = await runAgent({ situation: "x", zip: "30030", language: "English" }, () => {});
  const all = plan.programs.flatMap((p) => p.sources);
  assert.ok(all.some((s) => s.official === true) && all.some((s) => s.official === false));
  assert.ok(all.filter((s) => s.official).every((s) => /\.gov$|211/.test(new URL(s.url).hostname)));
});

test("closing the page stops the run before the next request", async () => {
  const stop = new AbortController();
  anthropic.beta.messages.create = async (params) => {
    requests.push(params);
    stop.abort(new Error("Client disconnected"));
    return reply([toolUse(`tu_${requests.length}`, "web_search", { query: "rent" })]);
  };
  await assert.rejects(runAgent({ situation: "x", zip: "30030", language: "English" }, () => {}, stop.signal), /Client disconnected/);
  assert.equal(requests.length, 1);
});
