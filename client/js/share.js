// Ways to keep the plan after the page closes: print or save as PDF, copy as
// text, or open a text message to yourself. Nothing is stored on the server.
import { state } from "./state.js";
import { t } from "./i18n.js";
import { toast } from "./util.js";

// The plan as plain text, short enough for a text message: the summary, the
// steps, and each program's phone number and website.
export function planToText(plan) {
  const lines = [t("yourPlan"), plan.summary, ""];
  for (const w of ["today", "this_week", "this_month"]) {
    const steps = (plan.timeline || []).filter((s) => s.when === w);
    if (!steps.length) continue;
    lines.push(`${t(w)}:`);
    steps.forEach((s) => lines.push(`- ${s.title}`));
  }
  lines.push("", `${t("programs")}:`);
  for (const p of plan.programs || []) {
    lines.push(`- ${p.name}${p.phone ? `: ${p.phone}` : ""}${p.website ? ` ${p.website}` : ""}`);
  }
  lines.push("", t("checked"));
  return lines.join("\n");
}

export function shareButtons() {
  return `<div class="share no-print">
    <a class="btn" data-share="sms" href="#">${t("textPlan")}</a>
    <button class="btn" data-share="copy">${t("copyPlan")}</button>
    <button class="btn" data-share="print">${t("print")}</button>
  </div>`;
}

export function wireShareButtons(root) {
  root.querySelector('[data-share="print"]').onclick = () => window.print();
  root.querySelector('[data-share="copy"]').onclick = async () => {
    try { await navigator.clipboard.writeText(planToText(state.plan)); toast(t("planCopied")); } catch {}
  };
  // sms: with a body opens the phone's messaging app with the plan filled in.
  root.querySelector('[data-share="sms"]').onclick = (e) => {
    e.currentTarget.href = `sms:?&body=${encodeURIComponent(planToText(state.plan))}`;
  };
}
