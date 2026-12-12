// Geocode with OpenStreetMap Nominatim (free, 1 request/sec, needs a User-Agent).
// Nominatim is strict about how an address is written, so each address is
// tried in a few cleaned-up forms until one matches.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&";
const GAP_MS = 1100; // Nominatim's usage policy allows one request per second

let lastRequest = 0;
async function nominatim(params) {
  const wait = lastRequest + GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  try {
    const r = await fetch(BASE + new URLSearchParams(params), { headers: { "User-Agent": "HelpScout-hackathon/0.1" } });
    const j = await r.json();
    if (j[0]) return { lat: Number(j[0].lat), lng: Number(j[0].lon) };
  } catch {}
  return null;
}

const ABBR = { Hwy: "Highway", St: "Street", Rd: "Road", Ave: "Avenue", Dr: "Drive", Ln: "Lane", Blvd: "Boulevard", Pkwy: "Parkway", Ct: "Court", Pl: "Place", Cir: "Circle" };

// The queries to try for one address, best first. Exported for tests.
export function addressQueries(address) {
  // Drop notes in parentheses, and anything after the first ZIP code or semicolon
  // (a second location, a phone number).
  let a = address.replace(/\([^)]*\)/g, " ").split(";")[0];
  const zip = a.match(/\b\d{5}(-\d{4})?\b/);
  if (zip) a = a.slice(0, zip.index + zip[0].length);
  // "St." -> "St", then tidy spaces and trailing punctuation.
  a = a.replace(/\b([A-Za-z]{1,4})\.(?=[\s,]|$)/g, "$1");
  a = a.replace(/\s+/g, " ").replace(/\s+,/g, ",").trim().replace(/[.,]$/, "");
  // Drop a leading place name: "Holy Trinity Church, 123 Main St, ..." -> "123 Main St, ..."
  const parts = a.split(",").map((s) => s.trim()).filter(Boolean);
  const streetAt = parts.findIndex((p) => /^\d+\s/.test(p));
  if (streetAt > 0) parts.splice(0, streetAt);
  a = parts.join(", ");

  const queries = [{ q: a }];
  // Structured search: street + state + ZIP, without the city. OpenStreetMap often
  // files an address under a different town than the one people use.
  const street = parts[0]?.replace(/\b(Hwy|St|Rd|Ave|Dr|Ln|Blvd|Pkwy|Ct|Pl|Cir)\b\.?/g, (m, w) => ABBR[w]);
  const stateZip = a.match(/\b([A-Z]{2})\s+(\d{5})(?:-\d{4})?$/);
  if (streetAt >= 0 && street && stateZip) queries.push({ street, state: stateZip[1], postalcode: stateZip[2] });
  return queries;
}

export async function geocodeAddress(address) {
  for (const params of addressQueries(address)) {
    const loc = await nominatim(params);
    if (loc) return loc;
  }
  return null;
}

// Adds plan.center and programs[].lat/lng. These fields are not in the schema
// Claude fills; the server adds them after the plan is submitted.
export async function addLocations(plan, zip, send, signal) {
  send({ type: "step", kind: "map", text: "Placing locations on the map" });
  plan.center = await nominatim({ q: `${zip}, USA` });
  for (const p of plan.programs || []) {
    if (!p.address || signal?.aborted) continue;
    const loc = await geocodeAddress(p.address);
    if (loc) Object.assign(p, loc);
  }
  return plan;
}
