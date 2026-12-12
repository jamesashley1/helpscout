// Strings for the page's own words. English and Spanish come from
// contract/ui-strings.json; other languages from contract/languages.json are
// translated by the server the first time someone picks them. Plan content
// arrives already in the chosen language.
import { state } from "./state.js";
import { $, esc, setOfficialLabel } from "./util.js";

const load = (name) => fetch(`/contract/${name}`).then((r) => r.json());
export const [UI, LANGUAGES] = await Promise.all([load("ui-strings.json"), load("languages.json")]);

const lang = (code) => LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];

// English is the fallback for any string a translation is missing.
export const t = (k) => (UI[state.lang] || UI.en)[k] ?? UI.en[k] ?? k;
setOfficialLabel(() => t("official"));

// Fetch the page's words in another language. Returns an error message, or null.
export async function loadStrings(code) {
  if (UI[code]) return null;
  try {
    const r = await fetch("/api/ui", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: code }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.strings) return j.error || `The server answered ${r.status}.`;
    UI[code] = j.strings;
    return null;
  } catch (e) {
    return String(e.message || e);
  }
}

// The "More languages" menu: every language that isn't on the toggle, each
// written in its own language.
export function fillLanguageMenu() {
  $("#langMenu ul").innerHTML = LANGUAGES.filter((l) => !l.short)
    .map((l) => `<li><button data-lang="${l.code}" lang="${l.html || l.code}"${l.dir ? ` dir="${l.dir}"` : ""}>${esc(l.label)}</button></li>`).join("");
}

// Fill every [data-i] / [data-ph] element and the header controls for the current language.
export function applyUI() {
  const l = lang(state.lang);
  document.documentElement.lang = l.html || l.code;
  document.documentElement.dir = l.dir || "ltr";
  document.querySelectorAll("[data-i]").forEach(el => el.textContent = t(el.dataset.i));
  document.querySelectorAll("[data-ph]").forEach(el => el.placeholder = t(el.dataset.ph));
  document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.lang === state.lang));
  // The menu button names the language when one from the menu is on.
  const more = $("#moreLang"), other = !l.short;
  more.classList.toggle("on", other);
  more.setAttribute("aria-label", other ? `${t("moreLangs")}: ${l.label}` : t("moreLangs"));
  $("#moreLangText").textContent = other ? l.label : t("moreLangs");
  $("#moreLangCode").textContent = other ? l.code.toUpperCase() : "";
  document.querySelectorAll("#langMenu button").forEach(b => b.setAttribute("aria-current", b.dataset.lang === state.lang));
  $("#examples").innerHTML = t("examples").map(e => `<button>${esc(e)}</button>`).join("");
  $("#examples").querySelectorAll("button").forEach(b => b.onclick = () => { $("#situation").value = b.textContent; $("#situation").focus(); });
  $("#modePill").textContent = state.live ? "Live" : "Demo";
  $("#modePill").classList.toggle("demo", !state.live);
}

// Language name the server expects in API requests.
export const languageName = (code) => lang(code).name;
