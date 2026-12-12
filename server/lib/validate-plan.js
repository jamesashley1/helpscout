// Checks a plan from Claude against contract/plan.schema.json. Claude is told
// to call submit_plan but the API no longer lets us force the call, so the
// server checks what comes back and sends any errors to Claude to fix.
import fs from "node:fs";
import Ajv from "ajv/dist/2020.js";

const schema = JSON.parse(fs.readFileSync(new URL("../../contract/plan.schema.json", import.meta.url), "utf8"));
const validate = new Ajv({ allErrors: true, strict: false }).compile(schema);

// Returns null if the plan is valid, otherwise a short list of problems.
export function planErrors(plan) {
  if (validate(plan)) return null;
  return validate.errors.slice(0, 10).map((e) => `${e.instancePath || "(root)"} ${e.message}`).join("\n");
}
