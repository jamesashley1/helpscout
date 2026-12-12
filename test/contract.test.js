// Checks the shared fixtures against the contract, so the demo data the UI is
// built on stays a valid example of what the server sends.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import Ajv from "ajv/dist/2020.js";

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../contract/${p}`, import.meta.url), "utf8"));
const schema = read("plan.schema.json");
const validate = new Ajv({ allErrors: true, strict: false }).compile(schema);

const STEP_KINDS = new Set(["think", "search", "read", "map", "warn", "done"]);

for (const lang of ["en", "es"]) {
  test(`plan.${lang}.json matches plan.schema.json`, () => {
    const plan = read(`fixtures/plan.${lang}.json`);
    assert.ok(validate(plan), JSON.stringify(validate.errors, null, 2));
  });

  test(`plan.${lang}.json references only programs it contains`, () => {
    const plan = read(`fixtures/plan.${lang}.json`);
    const ids = new Set(plan.programs.map((p) => p.id));
    for (const s of plan.timeline) if (s.program_id) assert.ok(ids.has(s.program_id), s.program_id);
    for (const d of plan.documents) for (const id of d.program_ids) assert.ok(ids.has(id), id);
  });

  test(`trace.${lang}.json holds only valid stream events`, () => {
    for (const ev of read(`fixtures/trace.${lang}.json`)) {
      if (ev.type === "step") {
        assert.ok(STEP_KINDS.has(ev.kind), `unknown step kind ${ev.kind}`);
        assert.equal(typeof ev.text, "string");
      } else if (ev.type === "sources") {
        for (const s of ev.sources) assert.ok(s.title && s.url && s.host);
      } else {
        assert.fail(`unexpected event type ${ev.type}`);
      }
    }
  });
}

test("en and es plans have the same program ids", () => {
  const ids = (l) => read(`fixtures/plan.${l}.json`).programs.map((p) => p.id);
  assert.deepEqual(ids("en"), ids("es"));
});

test("server tool definition uses the contract schema", async () => {
  const { submitPlanTool } = await import("../server/agent/tools.js");
  assert.deepEqual(submitPlanTool.input_schema.required, schema.required);
  assert.equal(submitPlanTool.input_schema.$schema, undefined);
});
