// Renders a plan (contract/plan.schema.json) into #planArea, in the order a
// person needs it: what to do today, what comes later, the programs, the
// documents to gather, and ways to keep the plan.
import { state } from "./state.js";
import { t } from "./i18n.js";
import { CAT, icon, stepIcon } from "./icons.js";
import { $, esc, host, favicon } from "./util.js";
import { renderMap, markers, flyToMarker } from "./map.js";
import { openDraft } from "./drawer.js";
import { shareButtons, wireShareButtons } from "./share.js";
import { canSpeak, speak, stopSpeaking } from "./speech.js";

const ELIGIBILITY_ORDER = { likely: 0, possible: 1, unlikely: 2 };
const WHEN = ["today", "this_week", "this_month"];

const tel = (phone) => `tel:${esc(phone.replace(/[^\d+]/g, ""))}`;

export const crisisBanner = (withLinks = true) =>
  `<div class="crisis">${stepIcon("warn")}<div><b>${t("crisisT")}</b>${t("crisisB")} <a href="tel:988">988</a>.${withLinks ? ` <a href="tel:211">211</a>` : ""}</div></div>`;

// One step: a number to tick when it's done, what to do, and the program's
// call button and name (which scrolls to its card).
function stepRow(s, n, prog) {
  const done = state.stepsDone.has(s.i);
  return `<li class="st-row${done ? " done" : ""}">
    <button class="st-check" data-step="${s.i}" aria-pressed="${done}" aria-label="${esc(t("markDone"))}: ${esc(s.title)}"><span>${n}</span></button>
    <div class="st-body"><b>${esc(s.title)}</b>${s.detail ? `<p>${esc(s.detail)}</p>` : ""}
      ${prog ? `<div class="st-links">
        ${prog.phone ? `<a class="st-call" href="${tel(prog.phone)}">${t("call")} ${esc(prog.phone)}</a>` : ""}
        <button class="link st-how" data-how="${esc(prog.id)}"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>${t("wtSee")}</button>
        <button class="link st-prog" data-pid="${esc(prog.id)}">${esc(prog.name)}</button>
      </div>` : ""}
    </div></li>`;
}

function programCard(x) {
  const c = CAT[x.category] || CAT.other;
  // The main action is the phone call; without a phone number, the website.
  const main = x.phone
    ? `<a class="btn primary" href="${tel(x.phone)}">${t("call")} ${esc(x.phone)}</a>`
    : x.website ? `<a class="btn primary" href="${esc(x.website)}" target="_blank" rel="noopener">${t("visit")}</a>` : "";
  return `<article class="card" id="card-${esc(x.id)}" data-pid="${esc(x.id)}" style="--cat:${c.c}">
    <div class="card-top"><div class="cat">${icon(x.category, c.hex)}</div>
      <div style="min-width:0"><h3>${esc(x.name)}</h3><p class="org">${esc(x.org)}</p>
      <span class="badge ${x.eligibility}">${t(x.eligibility)}</span></div></div>
    <p class="benefit">${esc(x.benefit)}</p>
    <p class="reason"><b>${t("why")}</b> ${esc(x.reason)}</p>
    <ul class="details">
      ${x.deadline ? `<li class="deadline">${t("deadline")}: ${esc(x.deadline)}</li>` : ""}
      <li>${x.address ? esc(x.address) : t("phoneOnly")}</li>
      ${x.website && x.phone ? `<li><a href="${esc(x.website)}" target="_blank" rel="noopener">${esc(host(x.website))}</a></li>` : ""}
    </ul>
    <div class="card-actions">
      ${main}
      ${x.draft ? `<button class="btn" data-draft="${esc(x.id)}">${t("draft")}</button>` : ""}
      <div class="srcs" title="${(x.sources || []).length} ${t("sourcesN")}">${(x.sources || []).slice(0, 4).map(s => favicon(s.url, s.title, s.official)).join("")}</div>
    </div></article>`;
}

export function renderPlan(animate = true) {
  const p = state.plan;
  const progs = p.programs || [];
  const byId = Object.fromEntries(progs.map(x => [x.id, x]));
  progs.sort((a, b) => (ELIGIBILITY_ORDER[a.eligibility] ?? 3) - (ELIGIBILITY_ORDER[b.eligibility] ?? 3));

  const crisis = (p.crisis || state.clientCrisis) ? crisisBanner() : "";
  const demo = !state.live ? `<p class="demo-note">${t("demoBanner")}</p>` : "";
  const likely = progs.filter(x => x.eligibility === "likely").length;

  // Steps, numbered in order. The first group (normally today) gets the bold
  // block; the rest go under it, quieter.
  const steps = (p.timeline || []).map((s, i) => ({ ...s, i }));
  const groups = WHEN.map(w => ({ w, rows: steps.filter(s => s.when === w) })).filter(g => g.rows.length);
  let n = 0;
  const list = (g) => `<ol class="steps-list">${g.rows.map(s => stepRow(s, ++n, byId[s.program_id])).join("")}</ol>`;
  const [first, ...rest] = groups;
  const counter = () => t("stepsSub").replace("{done}", state.stepsDone.size).replace("{total}", steps.length);

  const docs = (p.documents || []).map((x, i) => `
    <li class="doc ${state.checked.has(i) ? "done" : ""}" data-i="${i}" role="checkbox" tabindex="0" aria-checked="${state.checked.has(i)}"><span class="box-ck"></span>
      <div><div class="d-t">${esc(x.item)}</div><div class="d-w">${esc(x.why || (t("usedFor") + ": " + (x.program_ids || []).map(id => byId[id]?.name || id).join(", ")))}</div></div></li>`).join("");

  $("#planArea").innerHTML = `
    <div class="plan"${animate ? "" : ' style="animation:none"'}>
      ${crisis}${demo}
      <div class="plan-head">
        ${p.area_name ? `<p class="area">${esc(p.area_name)}</p>` : ""}
        <h1>${t("yourPlan")}</h1>
        <p class="summary">${esc(p.summary)}</p>
        <p class="found">${t("found").replace("{n}", progs.length).replace("{likely}", likely)}
          <button class="link" id="showResearch">${t("showResearch")}</button></p>
        <p class="found">${t("checked")}</p>
        ${canSpeak() ? `<button class="btn primary read-plan" id="readPlan" aria-pressed="false">${t("readPlan")}</button>` : ""}
      </div>

      ${first ? `<section class="today">
        <h2>${t(first.w)}</h2><p class="sub" id="stepCount">${counter()}</p>
        ${list(first)}
      </section>` : ""}

      ${rest.length ? `<section class="later">
        ${rest.map(g => `<h2>${t(g.w)}</h2>${list(g)}`).join("")}
      </section>` : ""}

      <section>
        <h2>${t("programs")}</h2><p class="sub">${t("programsSub")}</p>
        <div class="cards">${progs.map(programCard).join("")}</div>
      </section>

      <section>
        <h2>${t("docs")}</h2><p class="sub">${t("docsSub")}</p>
        <div class="check"><div class="ring" id="ring"></div><ul class="docs">${docs}</ul></div>
      </section>

      <section class="no-print">
        <h2>${t("keep")}</h2>
        ${shareButtons()}
      </section>
    </div>`;

  // interactions
  const root = $("#planArea");
  wireShareButtons(root);
  $("#showResearch").onclick = () => {
    $("#research").open = true;
    $("#research").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // Read aloud (shown in accessibility mode): the summary, then each step in order.
  const readBtn = $("#readPlan");
  if (readBtn) readBtn.onclick = () => {
    if (readBtn.getAttribute("aria-pressed") === "true") return stopReading();
    const lines = [t("yourPlan") + ".", p.summary, ...groups.flatMap(g => [t(g.w) + ".", ...g.rows.map(s => `${s.title}. ${s.detail || ""}`)])];
    readBtn.setAttribute("aria-pressed", "true");
    readBtn.textContent = t("stopReading");
    speak(lines, { onEnd: stopReading });
  };
  function stopReading() {
    stopSpeaking();
    if (!readBtn) return;
    readBtn.setAttribute("aria-pressed", "false");
    readBtn.textContent = t("readPlan");
  }
  root.querySelectorAll(".st-prog").forEach(el => el.onclick = () => focusProgram(el.dataset.pid, true));
  root.querySelectorAll(".st-check").forEach(el => el.onclick = () => {
    const i = +el.dataset.step, done = !state.stepsDone.has(i);
    done ? state.stepsDone.add(i) : state.stepsDone.delete(i);
    el.closest(".st-row").classList.toggle("done", done);
    el.setAttribute("aria-pressed", done);
    const count = $("#stepCount");
    if (count) count.textContent = counter();
  });
  root.querySelectorAll(".card").forEach(el => {
    el.onmouseenter = () => highlight(el.dataset.pid, true);
    el.onmouseleave = () => highlight(el.dataset.pid, false);
  });
  root.querySelectorAll("[data-draft]").forEach(b => b.onclick = () => openDraft(byId[b.dataset.draft]));
  root.querySelectorAll("[data-how]").forEach(b => b.onclick = () => openDraft(byId[b.dataset.how]));
  root.querySelectorAll(".doc").forEach(el => {
    const toggle = () => {
      const i = +el.dataset.i, on = !state.checked.has(i);
      on ? state.checked.add(i) : state.checked.delete(i);
      el.classList.toggle("done", on);
      el.setAttribute("aria-checked", on);
      drawRing();
    };
    el.onclick = toggle;
    el.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); } };
  });
  drawRing();
  renderMap();
}

function drawRing() {
  const n = (state.plan.documents || []).length, k = state.checked.size, R = 44, C = 2 * Math.PI * R, pct = n ? k / n : 0;
  $("#ring").innerHTML = `<svg width="104" height="104" aria-hidden="true"><circle cx="52" cy="52" r="${R}" fill="none" stroke="#DCE3E1" stroke-width="10"/>
    <circle cx="52" cy="52" r="${R}" fill="none" stroke="#106D63" stroke-width="10" stroke-linecap="round"
      stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" style="transition:stroke-dashoffset .4s ease"/></svg>
    <div class="rl"><b>${k}/${n}</b><small>${t("ready")}</small></div>`;
}

export function focusProgram(pid, scroll) {
  if (!pid) return;
  const el = document.getElementById("card-" + pid);
  if (el && scroll) el.scrollIntoView({ behavior: "smooth", block: "center" });
  highlight(pid, true);
  setTimeout(() => highlight(pid, false), 1600);
  flyToMarker(pid);
}

function highlight(pid, on) {
  document.getElementById("card-" + pid)?.classList.toggle("hl", on);
  markers[pid]?.getElement()?.querySelector(".pin")?.classList.toggle("hl", on);
}
