// Checks that phone numbers and addresses in a plan appear in the text Claude
// was given: search snippets and pages it read. Claude is told never to invent
// them, and this makes sure.
const digits = (s) => s.replace(/\D/g, "");
const squash = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Numbers every plan may use without a source.
const WELL_KNOWN = new Set(["211", "911", "988"]);
const PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g;

// Everything Claude has read during one run.
export class SourceText {
  constructor() { this.parts = []; this.phones = new Set(); this.squashed = null; }

  add(text) {
    if (!text) return;
    this.parts.push(text);
    this.squashed = null;
    for (const m of text.matchAll(PHONE)) this.phones.add(digits(m[0]).slice(-10));
  }

  #all() { return (this.squashed ??= ` ${squash(this.parts.join("\n"))} `); }

  hasPhone(phone) {
    const d = digits(phone);
    if (WELL_KNOWN.has(d)) return true;
    if (d.length >= 10 && this.phones.has(d.slice(-10))) return true;
    // Vanity numbers such as 1-800-GEORGIA: look for the text as written.
    const s = squash(phone);
    return s.length >= 3 && this.#all().includes(` ${s} `);
  }

  // An address counts as found when its street number and the first word of
  // the street name appear together, e.g. "3597 covington".
  hasAddress(address) {
    const parts = address.split(",").map((p) => p.trim());
    const street = parts.find((p) => /^\d+[a-z]?\s+\S/i.test(p));
    const key = street ? street.split(/\s+/).slice(0, 2).join(" ") : parts[0];
    const s = squash(key);
    return s.length >= 3 && this.#all().includes(` ${s} `);
  }
}

// The phone numbers and addresses in a plan that no source mentions.
export function unverified(plan, sources) {
  const out = [];
  for (const p of plan.programs || []) {
    if (p.phone && !sources.hasPhone(p.phone)) out.push({ id: p.id, field: "phone", value: p.phone });
    if (p.address && !sources.hasAddress(p.address)) out.push({ id: p.id, field: "address", value: p.address });
  }
  return out;
}
