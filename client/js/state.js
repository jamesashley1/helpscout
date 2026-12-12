// Shared mutable state for the page. Modules read and write these fields directly.
export const state = {
  lang: "en",          // a code from contract/languages.json
  live: false,         // true when /api/health reports the server has keys
  plan: null,          // the plan currently shown (see contract/plan.schema.json)
  planByLang: {},      // cached plans per language, so switching back is instant
  clientCrisis: false, // set by the client-side keyword check in main.js
  checked: new Set(),  // indexes of ticked document checklist items
  stepsDone: new Set(), // indexes (in plan.timeline) of steps marked done
  counts: { search: 0, read: 0, src: new Set(), official: new Set() },
};

export function resetState() {
  state.plan = null;
  state.planByLang = {};
  state.checked = new Set();
  state.stepsDone = new Set();
  state.counts = { search: 0, read: 0, src: new Set(), official: new Set() };
}
