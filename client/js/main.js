// Entry point: wires the intake form, language toggle and run flow together.
import { state, resetState } from "./state.js";
import { UI, applyUI, fillLanguageMenu, languageName, loadStrings, t } from "./i18n.js";
import { $, esc, toast } from "./util.js";
import { stopSpeaking } from "./speech.js";
import { initVoiceInput } from "./voice-input.js";
import { crisisSignal } from "./crisis.js";
import { getHealth, streamPlan, translate } from "./api.js";
import { addStep, addSources, finishTrace, resetTrace, paintSummary } from "./trace.js";
import { renderPlan, crisisBanner } from "./plan.js";
import { initEmptyMap, clearMarkers } from "./map.js";
import { loadDemo, playDemo } from "./demo.js";
import { showLoading, updateLoading, stopLoading, paint as paintLoading } from "./loading.js";

// Handles one event from the server stream (or the demo replay). See contract/API.md.
function handle(ev) {
  if (ev.type === "step") { addStep(ev); updateLoading(ev); }
  else if (ev.type === "sources") addSources(ev);
  else if (ev.type === "plan") showPlan(ev.plan, { [state.lang]: ev.plan });
  else if (ev.type === "error") { stopLoading(); finishTrace(); $("#planArea").innerHTML = `<div class="err">${esc(ev.message)}</div>`; }
}

function showPlan(plan, byLang) {
  stopLoading();
  state.planByLang = byLang;
  state.plan = plan;
  finishTrace();
  renderPlan(true);
}

function reset(zip) {
  resetState();
  resetTrace();
  showLoading(zip);
  clearMarkers();
}

// The live run in progress, so "Start over" or a new run can cancel it. Closing
// the request tells the server to stop the agent.
let current = null;

async function run() {
  voiceInput?.stop();
  current?.abort();
  const situation = $("#situation").value.trim() || (await loadDemo()).situation[state.lang];
  const zip = $("#zip").value.trim() || "30030";
  reset(zip);
  $("#intake").classList.add("hidden");
  $("#results").classList.remove("hidden");
  $("#newBtn").classList.remove("hidden");
  window.scrollTo(0, 0);
  setTimeout(initEmptyMap, 30);

  // Client-side safety net: show crisis lines immediately on obvious signals.
  state.clientCrisis = crisisSignal(situation);
  if (state.clientCrisis) {
    $("#planArea").insertAdjacentHTML("afterbegin", crisisBanner(false).replace('class="crisis"', 'class="crisis" style="margin-bottom:22px"'));
  }

  if (!state.live) return playDemo(state.lang, handle, plans => showPlan(plans[state.lang], { ...plans }));
  const run = (current = new AbortController());
  try {
    await streamPlan({ situation, zip, language: languageName(state.lang) }, (ev) => { if (!run.signal.aborted) handle(ev); }, run.signal);
  } catch (e) {
    if (!run.signal.aborted) handle({ type: "error", message: String(e.message || e) });
  }
}

async function switchLanguage(code) {
  if (!code || code === state.lang) return applyUI();
  const previous = state.lang;
  // The demo has English and Spanish only; other languages need the server.
  if (!state.live && !["en", "es"].includes(code)) { applyUI(); return toast(t("needsLive")); }
  if (!UI[code]) {
    // The first switch to a language asks the server to translate the page's words.
    document.body.classList.add("switching");
    const note = toast(t("loadingLang"), 60_000);
    const err = await loadStrings(code);
    note.remove();
    document.body.classList.remove("switching");
    if (err) { applyUI(); return toast(/limit/.test(err) ? err : t("translateFailed")); }
  }
  voiceInput?.stop();
  state.lang = code;
  applyUI();
  voiceInput?.relabel();
  paintLoading();
  paintSummary();
  if (!state.plan) return;
  if (state.planByLang[code]) { state.plan = state.planByLang[code]; return renderPlan(false); }
  if (!state.live) return;
  $("#planArea").classList.add("translating");
  try {
    const j = await translate(state.plan, languageName(code));
    if (j.plan) { state.planByLang[code] = j.plan; state.plan = j.plan; renderPlan(false); }
    else {
      // Put the page back in the plan's language.
      state.lang = previous;
      applyUI();
      toast(j.error && /limit/.test(j.error) ? j.error : t("translateFailed"));
    }
  } finally {
    $("#planArea").classList.remove("translating");
  }
}

fillLanguageMenu();
const voiceInput = initVoiceInput();

// Accessibility mode: larger text, stronger contrast, no animation, and
// read-aloud buttons. Remembered on this device only.
function setA11y(on, announce) {
  document.documentElement.classList.toggle("a11y", on);
  $("#a11yBtn").setAttribute("aria-pressed", on);
  try { localStorage.setItem("helpscout-a11y", on ? "1" : "0"); } catch {}
  stopSpeaking();
  if (state.plan) renderPlan(false);
  if (announce) toast(t(on ? "a11yOn" : "a11yOff"), 3500);
}
setA11y(document.documentElement.classList.contains("a11y"), false);
$("#a11yBtn").onclick = () => setA11y(!document.documentElement.classList.contains("a11y"), true);
document.querySelectorAll(".lang button").forEach(b => b.onclick = () => switchLanguage(b.dataset.lang));
document.querySelectorAll("#langMenu button").forEach(b => b.onclick = () => { $("#langMenu").hidePopover(); switchLanguage(b.dataset.lang); });
$("#go").onclick = run;
$("#situation").addEventListener("keydown", e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) run(); });
$("#newBtn").onclick = () => {
  current?.abort();
  current = null;
  stopLoading();
  stopSpeaking();
  $("#results").classList.add("hidden");
  $("#intake").classList.remove("hidden");
  $("#newBtn").classList.add("hidden");
};

applyUI();
getHealth().then(h => { state.live = !!h.live; applyUI(); });
