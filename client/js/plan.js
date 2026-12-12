// Renders a plan (contract/plan.schema.json) into #planArea: crisis banner,
// summary, timeline, program cards and the document checklist.
import { state } from "./state.js";
import { t } from "./i18n.js";
import { CAT, icon, stepIcon } from "./icons.js";
import { $, esc, host, favicon } from "./util.js";
import { renderMap, markers, flyToMarker } from "./map.js";
import { openDraft } from "./drawer.js";

const ELIGIBILITY_ORDER = { likely: 0, possible: 1, unlikely: 2 };

export const crisisBanner = (withLinks = true) =>
  `<div class="crisis">${stepIcon("warn")}<div><b>${t("crisisT")}</b>${t("crisisB")} <a href="tel:988">988</a>.${withLinks ? ` <a href="tel:211">211</a>` : ""}</div></div>`;

export function renderPlan(animate = true) {
  const p = state.plan, d = animate ? 1 : 0;
  const progs = p.programs || [];
  const byId = Object.fromEntries(progs.map(x => [x.id, x]));
  progs.sort((a, b) => (ELIGIBILITY_ORDER[a.eligibility] ?? 3) - (ELIGIBILITY_ORDER[b.eligibility] ?? 3));

  const crisis = (p.crisis || state.clientCrisis) ? crisisBanner() : "";
  const demo = !state.live ? `<div class="chip" style="align-self:flex-start;background:var(--possible-bg);border-color:#F2E0BC;color:var(--possible)">${t("demoBanner")}</div>` : "";

  const tl = ["today", "this_week", "this_month"].map(w => `
    <div class="tl-col ${w}"><div class="tl-head"><span class="tl-dot"></span><b>${t(w)}</b></div>
    ${(p.timeline || []).filter(s => s.when === w).map((s, i) => `
      <div class="tl-item" data-pid="${esc(s.program_id || "")}" style="animation-delay:${d * (.15 + i * .08)}s">
        <b>${esc(s.title)}</b>${s.detail ? `<span>${esc(s.detail)}</span>` : ""}</div>`).join("")}
    </div>`).join("");

  const cards = progs.map((x, i) => {
    const c = CAT[x.category] || CAT.other;
    return `<article class="panel card" id="card-${esc(x.id)}" data-pid="${esc(x.id)}" style="--cat:${c.c};animation-delay:${d * (.25 + i * .1)}s">
      <div class="card-top"><div class="cat">${icon(x.category, c.hex)}</div>
        <div style="min-width:0"><h3>${esc(x.name)}</h3><div class="org">${esc(x.org)}</div>
        <span class="badge ${x.eligibility}">${t(x.eligibility)}</span></div></div>
      <div class="benefit">${esc(x.benefit)}</div>
      <div class="reason"><b>${t("why")}</b> ${esc(x.reason)}</div>
      <div class="meta">
        ${x.deadline ? `<span class="chip deadline">${t("deadline")}: ${esc(x.deadline)}</span>` : ""}
        ${x.phone ? `<a class="chip" href="tel:${esc(x.phone.replace(/[^\d+]/g, ""))}">☎ ${esc(x.phone)}</a>` : ""}
        ${x.website ? `<a class="chip" href="${esc(x.website)}" target="_blank" rel="noopener">↗ ${esc(host(x.website))}</a>` : ""}
      </div>
      <div class="card-foot">
        ${x.draft ? `<button class="btn primary" data-draft="${esc(x.id)}">✎ ${t("draft")}</button>` : ""}
        <div class="srcs" title="${(x.sources || []).length} ${t("sourcesN")}">${(x.sources || []).slice(0, 4).map(s => favicon(s.url, s.title)).join("")}</div>
      </div></article>`;
  }).join("");

  const docs = (p.documents || []).map((x, i) => `
    <li class="doc ${state.checked.has(i) ? "done" : ""}" data-i="${i}"><span class="box-ck"></span>
      <div><div class="d-t">${esc(x.item)}</div><div class="d-w">${esc(x.why || (t("usedFor") + ": " + (x.program_ids || []).map(id => byId[id]?.name || id).join(", ")))}</div></div></li>`).join("");

  $("#planArea").innerHTML = `
    <div class="main">
      ${crisis}${demo}
      <section class="panel summary"><div class="area">${esc(p.area_name || "")}</div>
        <h2>${t("yourPlan")}</h2><p>${esc(p.summary)}</p>
        <div class="verified">${stepIcon("done")} ${t("checked")}</div></section>

      <div class="section-title">${t("yourPlan")} <small>${t("today")} → ${t("this_month")}</small></div>
      <section class="panel timeline"><div class="tl-line"></div>${tl}</section>

      <div class="section-title">${t("programs")} <small>${t("programsSub")}</small></div>
      <section class="cards">${cards}</section>

      <div class="section-title">${t("docs")} <small>${t("docsSub")}</small></div>
      <section class="panel check"><div class="ring" id="ring"></div><ul class="docs">${docs}</ul></section>
    </div>`;

  // interactions
  document.querySelectorAll(".tl-item").forEach(el => el.onclick = () => focusProgram(el.dataset.pid, true));
  document.querySelectorAll(".card").forEach(el => {
    el.onmouseenter = () => highlight(el.dataset.pid, true);
    el.onmouseleave = () => highlight(el.dataset.pid, false);
  });
  document.querySelectorAll("[data-draft]").forEach(b => b.onclick = () => openDraft(byId[b.dataset.draft]));
  document.querySelectorAll(".doc").forEach(el => el.onclick = () => {
    const i = +el.dataset.i;
    state.checked.has(i) ? state.checked.delete(i) : state.checked.add(i);
    el.classList.toggle("done");
    drawRing();
  });
  drawRing();
  renderMap();
}

function drawRing() {
  const n = (state.plan.documents || []).length, k = state.checked.size, R = 46, C = 2 * Math.PI * R, pct = n ? k / n : 0;
  $("#ring").innerHTML = `<svg width="110" height="110"><circle cx="55" cy="55" r="${R}" fill="none" stroke="#EFEAE1" stroke-width="10"/>
    <circle cx="55" cy="55" r="${R}" fill="none" stroke="#2F6F62" stroke-width="10" stroke-linecap="round"
      stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" style="transition:stroke-dashoffset .5s ease"/></svg>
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
