// Geocode with OpenStreetMap Nominatim (free, 1 request/sec, needs a User-Agent).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function geocode(q) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`;
    const r = await fetch(url, { headers: { "User-Agent": "HelpScout-hackathon/0.1" } });
    const j = await r.json();
    if (j[0]) return { lat: Number(j[0].lat), lng: Number(j[0].lon) };
  } catch {}
  return null;
}

// Adds plan.center and programs[].lat/lng. These fields are not in the schema
// Claude fills; the server adds them after the plan is submitted.
export async function addLocations(plan, zip, send) {
  send({ type: "step", kind: "map", text: "Placing locations on the map" });
  plan.center = await geocode(`${zip}, USA`);
  for (const p of plan.programs || []) {
    if (!p.address) continue;
    await sleep(1100);
    const loc = await geocode(p.address);
    if (loc) Object.assign(p, loc);
  }
  return plan;
}
