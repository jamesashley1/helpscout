import { test } from "node:test";
import assert from "node:assert/strict";
import { SourceText, unverified } from "../server/lib/verify.js";
import { rateLimit } from "../server/lib/rate-limit.js";

const sources = () => {
  const s = new SourceText();
  s.add("Call the DeKalb office at (404) 687-3500 or 1-800-GEORGIA. Visit us at 3597 Covington Highway, Decatur.");
  return s;
};

test("phone numbers match in any format", () => {
  const s = sources();
  for (const p of ["404-687-3500", "(404) 687-3500", "+1 404.687.3500", "1-800-GEORGIA", "211", "988"]) assert.ok(s.hasPhone(p), p);
  for (const p of ["404-687-3501", "1-800-GEORGIAN", "770-555-0100"]) assert.ok(!s.hasPhone(p), p);
});

test("addresses match on street number and street name", () => {
  const s = sources();
  assert.ok(s.hasAddress("3597 Covington Hwy, Decatur, GA 30032"));
  assert.ok(!s.hasAddress("3598 Covington Hwy, Decatur, GA 30032"));
  assert.ok(!s.hasAddress("12 Main St, Decatur, GA 30030"));
});

test("unverified lists only the unsourced fields", () => {
  const plan = { programs: [
    { id: "a", phone: "404-687-3500", address: "3597 Covington Hwy, Decatur, GA" },
    { id: "b", phone: "770-555-0100", address: null },
  ] };
  assert.deepEqual(unverified(plan, sources()), [{ id: "b", field: "phone", value: "770-555-0100" }]);
});

test("rate limit allows perHour requests per IP per hour", () => {
  let now = 0;
  const limit = rateLimit(2, () => now);
  const call = (ip) => {
    let status = 200;
    const res = { set() {}, status(s) { status = s; return { json() {} }; } };
    limit({ ip }, res, () => {});
    return status;
  };
  assert.deepEqual([call("a"), call("a"), call("a"), call("b")], [200, 200, 429, 200]);
  now = 60 * 60 * 1000;
  assert.equal(call("a"), 200);
  assert.equal(rateLimit(0)({ ip: "a" }, {}, () => "next"), "next");
});
