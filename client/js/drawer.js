// The program drawer: "How it usually goes" (an animated walkthrough), then
// "What to say", editable words for the call or application.
import { t } from "./i18n.js";
import { esc, toast } from "./util.js";
import { walkthroughHTML, runWalkthrough } from "./walkthrough.js";

export function openDraft(p) {
  const opener = document.activeElement;
  const s = document.createElement("div");
  s.className = "scrim";
  s.innerHTML = `<div class="drawer" role="dialog" aria-modal="true" aria-labelledby="drTitle">
    <div class="dr-head">
      <div><h3 id="drTitle">${esc(p.name)}</h3><p class="note">${esc(p.org)}</p></div>
      <button class="btn" id="cl">${t("close")}</button>
    </div>
    ${walkthroughHTML(p)}
    ${p.draft ? `<section class="dr-say">
      <h4>${t("draft")}</h4>
      <p class="note">${t("draftNote")}</p>
      <div class="draft" contenteditable="true">${esc(p.draft)}</div>
    </section>` : ""}
    <div class="dr-actions">
      ${p.phone ? `<a class="btn primary" href="tel:${esc(p.phone.replace(/[^\d+]/g, ""))}">${t("call")} ${esc(p.phone)}</a>` : ""}
      ${p.draft ? `<button class="btn${p.phone ? "" : " primary"}" id="cp">${t("copy")}</button>` : ""}
      ${p.website ? `<a class="btn" href="${esc(p.website)}" target="_blank" rel="noopener">${t("visit")}</a>` : ""}
    </div></div>`;
  document.body.appendChild(s);

  const stopWalkthrough = runWalkthrough(s.querySelector(".wt"));
  const close = () => {
    stopWalkthrough();
    s.remove();
    document.removeEventListener("keydown", onKey);
    opener?.focus?.();
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  s.onclick = e => { if (e.target === s) close(); };
  s.querySelector("#cl").onclick = close;
  s.querySelector("#cl").focus();
  s.querySelector("#cp")?.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(s.querySelector(".draft").innerText); } catch {}
    toast(t("copied"));
  });
}
