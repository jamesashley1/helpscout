// The languages the page offers (contract/languages.json) and the English and
// Spanish UI strings (contract/ui-strings.json). Requests may only name a
// language from the list, so free text never reaches a prompt as a language.
import { readFileSync } from "node:fs";

const read = (name) => JSON.parse(readFileSync(new URL(`../../contract/${name}`, import.meta.url), "utf8"));

export const LANGUAGES = read("languages.json");
export const UI_STRINGS = read("ui-strings.json");

const byName = new Map(LANGUAGES.map((l) => [l.name, l]));
const byCode = new Map(LANGUAGES.map((l) => [l.code, l]));

export const languageByCode = (code) => byCode.get(code);
export const isLanguageName = (name) => byName.has(name);

// Placeholders like {zip} that must survive translation unchanged.
export const placeholders = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(",");

// Keep a translated string only if it is a non-empty string with the same
// placeholders as the English one; otherwise use the English one. Works on
// nested objects (cats) and arrays (examples).
export function mergeTranslated(english, out) {
  if (Array.isArray(english)) {
    return english.map((e, i) => mergeTranslated(e, Array.isArray(out) ? out[i] : undefined));
  }
  if (english && typeof english === "object") {
    const o = out && typeof out === "object" ? out : {};
    return Object.fromEntries(Object.entries(english).map(([k, v]) => [k, mergeTranslated(v, o[k])]));
  }
  return typeof out === "string" && out.trim() && placeholders(out) === placeholders(english) ? out : english;
}
