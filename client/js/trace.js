// The live research panel: one step per agent action, favicons for sources.
import { state } from "./state.js";
import { stepIcon } from "./icons.js";
import { $, esc, favicon } from "./util.js";

let lastStep = null;

export function addStep(ev) {
  if (lastStep) lastStep.classList.remove("active");
  const li = document.createElement("li");
  li.className = `step ${ev.kind} active`;
  li.innerHTML = `<div class="ic">${stepIcon(ev.kind)}</div><div><div class="tx">${esc(ev.text)}</div>
    ${ev.query ? `<div class="q">"${esc(ev.query)}"</div>` : ""}
    ${ev.urls ? `<div class="favs">${ev.urls.map(u => `<span class="fav"><i>${esc(u[0]?.toUpperCase())}</i><span>${esc(u)}</span></span>`).join("")}</div>` : ""}
    <div class="favs"></div></div>`;
  $("#trace").appendChild(li);
  li.scrollIntoView({ block: "nearest", behavior: "smooth" });
  lastStep = li;
  const c = state.counts;
  if (ev.kind === "search") $("#sSearch").textContent = ++c.search;
  if (ev.kind === "read") $("#sRead").textContent = (c.read += (ev.urls?.length || 1));
}

export function addSources(ev) {
  if (!lastStep) return;
  const box = lastStep.querySelector(".favs:last-child");
  ev.sources.forEach((s, i) => setTimeout(() => {
    box.insertAdjacentHTML("beforeend", favicon(s.url, s.title));
    state.counts.src.add(s.url);
    $("#sSrc").textContent = state.counts.src.size;
  }, i * 90));
}

export function finishTrace() {
  if (lastStep) lastStep.classList.remove("active");
  addStep({ kind: "done", text: state.lang === "es" ? "Tu plan está listo" : "Your plan is ready" });
  lastStep.classList.remove("active");
}

export function resetTrace() {
  lastStep = null;
  $("#trace").innerHTML = "";
  ["#sSearch", "#sRead", "#sSrc"].forEach(s => $(s).textContent = "0");
}
