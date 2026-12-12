// The panel shown in the plan area while a run is in progress: what Claude is
// doing right now, which stage the run is in, and how long it has taken.
import { t } from "./i18n.js";
import { $, esc } from "./util.js";

// Stages, in order, and the step kinds that mean a stage has started.
const STAGES = [
  { key: "stageUnderstand", kinds: ["think"] },
  { key: "stageSearch", kinds: ["search"] },
  { key: "stageRead", kinds: ["read"] },
  { key: "stageBuild", kinds: ["map", "done"] },
];

let timer = null, started = 0, stage = 0, zipCode = "";

const panel = () => document.getElementById("loading");

export function showLoading(zip) {
  stopLoading();
  zipCode = zip;
  started = Date.now();
  stage = 0;
  $("#planArea").innerHTML = `
    <section class="loading" id="loading" aria-live="polite">
      <div class="ld-head">
        <img class="ld-mark" src="img/mark.svg" alt="">
        <div>
          <h2 data-ld="title"></h2>
          <p class="ld-now" data-ld="now">${esc(t("stageUnderstand"))}</p>
        </div>
      </div>
      <ol class="ld-stages">${STAGES.map((s) => `<li data-stage="${s.key}"><span class="ld-tick"></span><span data-ld="${s.key}"></span></li>`).join("")}</ol>
      <p class="ld-time" data-ld="time"></p>
    </section>`;
  paint();
  timer = setInterval(tick, 1000);
}

// Called for every step event while the run is in progress.
export function updateLoading(ev) {
  if (!panel()) return;
  const i = STAGES.findIndex((s) => s.kinds.includes(ev.kind));
  if (i > stage) stage = i;
  if (ev.text) panel().querySelector('[data-ld="now"]').textContent = ev.text;
  paint();
}

export function stopLoading() {
  clearInterval(timer);
  timer = null;
}

// Re-draws the words, for the first paint and after a language switch.
export function paint() {
  const el = panel();
  if (!el) return;
  el.querySelector('[data-ld="title"]').textContent = t("findingHelp").replace("{zip}", zipCode);
  STAGES.forEach((s, i) => {
    const li = el.querySelector(`[data-stage="${s.key}"]`);
    li.className = i < stage ? "done" : i === stage ? "active" : "";
    li.querySelector(`[data-ld="${s.key}"]`).textContent = t(s.key);
  });
  tick();
}

function tick() {
  const el = panel();
  if (!el) return stopLoading();
  const s = Math.floor((Date.now() - started) / 1000);
  const time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  el.querySelector('[data-ld="time"]').textContent = t("elapsed").replace("{time}", time);
}
