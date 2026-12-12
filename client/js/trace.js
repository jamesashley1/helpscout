// The search log: one step per agent action, with favicons for sources. It
// sits under the plan area, open while the run is in progress and folded into
// a one-line summary once the plan arrives.
import { state } from "./state.js";
import { t } from "./i18n.js";
import { stepIcon } from "./icons.js";
import { $, esc, favicon } from "./util.js";

let lastStep = null;
let finished = false;
const stepsById = new Map(); // step id -> <li>, for sources from searches that ran at the same time

export function addStep(ev) {
  if (lastStep) lastStep.classList.remove("active");
  const li = document.createElement("li");
  li.className = `step ${ev.kind} active`;
  li.innerHTML = `<div class="ic">${stepIcon(ev.kind)}</div><div><div class="tx">${esc(ev.text)}</div>
    ${ev.query ? `<div class="q">"${esc(ev.query)}"</div>` : ""}
    ${ev.urls ? `<div class="favs">${ev.urls.map(u => `<span class="fav"><i>${esc(u[0]?.toUpperCase())}</i><span>${esc(u)}</span></span>`).join("")}</div>` : ""}
    <div class="favs"></div></div>`;
  $("#trace").appendChild(li);
  lastStep = li;
  if (ev.id != null) stepsById.set(ev.id, li);
  const c = state.counts;
  if (ev.kind === "search") c.search++;
  if (ev.kind === "read") c.read += ev.urls?.length || 1;
  paintSummary();
}

export function addSources(ev) {
  // Older events (and the demo fixtures) have no step id: use the latest step.
  const li = (ev.step != null && stepsById.get(ev.step)) || lastStep;
  if (!li) return;
  const box = li.querySelector(".favs:last-child");
  box.insertAdjacentHTML("beforeend", ev.sources.map(s => favicon(s.url, s.title, s.official)).join(""));
  for (const s of ev.sources) {
    state.counts.src.add(s.url);
    if (s.official) state.counts.official.add(s.url);
  }
  paintSummary();
}

// The plan is ready: mark the last step and fold the log away.
export function finishTrace() {
  if (lastStep) lastStep.classList.remove("active");
  addStep({ kind: "done", text: state.lang === "es" ? "Tu plan está listo" : "Your plan is ready" });
  lastStep.classList.remove("active");
  finished = true;
  $("#research").open = false;
  paintSummary();
}

export function resetTrace() {
  lastStep = null;
  finished = false;
  stepsById.clear();
  $("#trace").innerHTML = "";
  $("#research").open = true;
  paintSummary();
}

// The log's one-line summary, also re-drawn after a language switch.
export function paintSummary() {
  const c = state.counts;
  $("#researchSum").textContent = t(finished ? "researchDone" : "researchLive")
    .replace("{s}", c.search).replace("{src}", c.src.size).replace("{off}", c.official.size);
}
