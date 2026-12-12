import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeResults, isOfficial, BLOCKED_DOMAINS } from "../server/agent/sources.js";
import { hostname } from "../server/lib/sse.js";

const r = (url) => ({ title: url, url, content: "" });

test("official hosts are recognized", () => {
  for (const h of ["dekalbcountyga.gov", "dol.georgia.gov", "liheapch.acf.gov", "co.fulton.ga.us", "211.org", "211ga.org"]) assert.ok(isOfficial(h), h);
  for (const h of ["pcaction.org", "georgiapower.com", "gov.example.com", "news.monroelocal.org"]) assert.ok(!isOfficial(h), h);
});

test("merge drops blocked and repeated results and puts official sites first", () => {
  const out = mergeResults([
    [r("https://dfcs.georgia.gov/snap")],
    [r("https://www.facebook.com/somepage"), r("https://pcaction.org/liheap"), r("https://m.facebook.com/x"),
     r("https://dfcs.georgia.gov/snap"), r("https://www.needhelppayingbills.com/x"), r("https://www.dekalbcountyga.gov/rent")],
  ], hostname);
  assert.deepEqual(out.map((x) => x.url), ["https://dfcs.georgia.gov/snap", "https://www.dekalbcountyga.gov/rent", "https://pcaction.org/liheap"]);
  assert.deepEqual(out.map((x) => x.official), [true, true, false]);
});

test("merge keeps at most 8 results", () => {
  const many = Array.from({ length: 12 }, (_, i) => r(`https://site${i}.org/`));
  assert.equal(mergeResults([many], hostname).length, 8);
});

test("blocked domains are bare hostnames Tavily accepts", () => {
  for (const d of BLOCKED_DOMAINS) assert.match(d, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, d);
});
