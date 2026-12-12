// Entry point: wires the intake form, language toggle and run flow together.
import { state, resetState } from "./state.js";
import { applyUI, languageName } from "./i18n.js";
import { $, esc } from "./util.js";
import { getHealth, streamPlan, translate } from "./api.js";
import { addStep, addSources, finishTrace, resetTrace } from "./trace.js";
import { renderPlan, crisisBanner } from "./plan.js";
import { initEmptyMap, clearMarkers } from "./map.js";
import { loadDemo, playDemo } from "./demo.js";

// Handles one event from the server stream (or the demo replay). See contract/API.md.
function handle(ev) {
  if (ev.type === "step") addStep(ev);
  else if (ev.type === "sources") addSources(ev);
  else if (ev.type === "plan") showPlan(ev.plan, { [state.lang]: ev.plan });
  else if (ev.type === "error") { finishTrace(); $("#planArea").innerHTML = `<div class="err">${esc(ev.message)}</div>`; }
}

function showPlan(plan, byLang) {
  state.planByLang = byLang;
  state.plan = plan;
  finishTrace();
  renderPlan(true);
}

function reset() {
  resetState();
  resetTrace();
  $("#planArea").innerHTML = `<div class="skeleton"></div><div class="skeleton" style="margin-top:22px;height:200px"></div>`;
  clearMarkers();
}

async function run() {
  const situation = $("#situation").value.trim() || (await loadDemo()).situation[state.lang];
  const zip = $("#zip").value.trim() || "30030";
  reset();
  $("#intake").classList.add("hidden");
  $("#results").classList.remove("hidden");
  $("#newBtn").classList.remove("hidden");
  window.scrollTo(0, 0);
  setTimeout(initEmptyMap, 30);

  // Client-side safety net: show crisis lines immediately on obvious signals.
  state.clientCrisis = /suicid|kill myself|end my life|hurt myself|abus|matarme/i.test(situation);
  if (state.clientCrisis) {
    $("#planArea").insertAdjacentHTML("afterbegin", crisisBanner(false).replace('class="crisis"', 'class="crisis" style="margin-bottom:22px"'));
  }

  if (!state.live) return playDemo(state.lang, handle, plans => showPlan(plans[state.lang], { ...plans }));
  await streamPlan({ situation, zip, language: languageName(state.lang) }, handle);
}

async function switchLanguage(code) {
  if (code === state.lang) return;
  state.lang = code;
  applyUI();
  if (!state.plan) return;
  if (state.planByLang[code]) { state.plan = state.planByLang[code]; return renderPlan(false); }
  if (!state.live) return;
  $("#main").classList.add("translating");
  try {
    const j = await translate(state.plan, languageName(code));
    if (j.plan) { state.planByLang[code] = j.plan; state.plan = j.plan; renderPlan(false); }
  } finally {
    $("#main").classList.remove("translating");
  }
}

document.querySelectorAll(".lang button").forEach(b => b.onclick = () => switchLanguage(b.dataset.lang));
$("#go").onclick = run;
$("#situation").addEventListener("keydown", e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) run(); });
$("#newBtn").onclick = () => {
  $("#results").classList.add("hidden");
  $("#intake").classList.remove("hidden");
  $("#newBtn").classList.add("hidden");
};

applyUI();
getHealth().then(h => { state.live = !!h.live; applyUI(); });
