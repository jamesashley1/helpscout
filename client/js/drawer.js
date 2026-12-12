// The "What to say" drawer: editable words for a phone call or an application, for one program.
import { t } from "./i18n.js";
import { esc, toast } from "./util.js";

export function openDraft(p) {
  const s = document.createElement("div");
  s.className = "scrim";
  s.innerHTML = `<div class="drawer"><div class="pill">${t("draftTitle")}</div><h3>${esc(p.name)}</h3><p class="note">${esc(p.org)}</p>
    <div class="draft" contenteditable="true">${esc(p.draft)}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${p.phone ? `<a class="btn primary" href="tel:${esc(p.phone.replace(/[^\d+]/g, ""))}">${t("call")} ${esc(p.phone)}</a>` : ""}
      <button class="btn${p.phone ? "" : " primary"}" id="cp">${t("copy")}</button>
      ${p.website ? `<a class="btn" href="${esc(p.website)}" target="_blank" rel="noopener">${t("visit")}</a>` : ""}
      <button class="btn" id="cl" style="margin-inline-start:auto">${t("close")}</button></div>
    <p class="note">${t("draftNote")}</p></div>`;
  document.body.appendChild(s);
  s.onclick = e => { if (e.target === s) s.remove(); };
  s.querySelector("#cl").onclick = () => s.remove();
  s.querySelector("#cp").onclick = async () => {
    try { await navigator.clipboard.writeText(s.querySelector(".draft").innerText); } catch {}
    toast(t("copied"));
  };
}
