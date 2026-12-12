// The script drawer: an editable phone script / application answer for one program.
import { t } from "./i18n.js";
import { esc, toast } from "./util.js";

export function openDraft(p) {
  const s = document.createElement("div");
  s.className = "scrim";
  s.innerHTML = `<div class="drawer"><div class="pill">${t("draftTitle")}</div><h3>${esc(p.name)}</h3><div class="org" style="color:var(--ink3)">${esc(p.org)}</div>
    <div class="draft" contenteditable="true">${esc(p.draft)}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="cp">${t("copy")}</button>
      ${p.phone ? `<a class="btn" href="tel:${esc(p.phone.replace(/[^\d+]/g, ""))}">☎ ${t("call")} ${esc(p.phone)}</a>` : ""}
      ${p.website ? `<a class="btn" href="${esc(p.website)}" target="_blank" rel="noopener">↗ ${t("visit")}</a>` : ""}
      <button class="btn" id="cl" style="margin-left:auto">${t("close")}</button></div>
    <p class="note">${t("draftNote")}</p></div>`;
  document.body.appendChild(s);
  s.onclick = e => { if (e.target === s) s.remove(); };
  s.querySelector("#cl").onclick = () => s.remove();
  s.querySelector("#cp").onclick = async () => {
    try { await navigator.clipboard.writeText(s.querySelector(".draft").innerText); } catch {}
    toast(t("copied"));
  };
}
