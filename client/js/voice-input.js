// The Speak button: the person says what's going on and the browser turns it
// into text in the situation box (Web Speech API). Hidden where the browser
// has no speech recognition (Firefox, for example). Chrome sends the audio to
// Google to do this, and the page says so while listening.
import { state } from "./state.js";
import { t, LANGUAGES } from "./i18n.js";
import { $, toast } from "./util.js";

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export function initVoiceInput() {
  const btn = $("#micBtn"), box = $("#situation"), status = $("#micStatus");
  if (!Recognition) { btn.hidden = true; return; }
  let rec = null;
  let before = ""; // what was in the box when listening started

  const label = () => { btn.querySelector("span").textContent = rec ? t("micStop") : t("mic"); };
  const done = () => {
    rec = null;
    btn.setAttribute("aria-pressed", "false");
    btn.classList.remove("on");
    status.hidden = true;
    label();
  };

  btn.onclick = () => {
    if (rec) return rec.stop();
    rec = new Recognition();
    rec.lang = (LANGUAGES.find((l) => l.code === state.lang) || LANGUAGES[0]).speech;
    rec.continuous = true;
    rec.interimResults = true;
    before = box.value.trim();
    rec.onresult = (e) => {
      // Rebuild from every result so far: final words, then the words still being heard.
      let heard = "";
      for (const r of e.results) heard += r[0].transcript;
      box.value = (before ? before + " " : "") + heard.trim();
      box.scrollTop = box.scrollHeight;
    };
    rec.onerror = (e) => {
      if (e.error === "aborted") return;
      toast(t(e.error === "not-allowed" || e.error === "service-not-allowed" ? "micBlocked" : e.error === "no-speech" ? "micNothing" : "micFailed"), 4000);
    };
    rec.onend = done;
    try {
      rec.start();
    } catch {
      toast(t("micFailed"), 4000);
      return done();
    }
    btn.setAttribute("aria-pressed", "true");
    btn.classList.add("on");
    status.hidden = false;
    label();
    box.focus();
  };
  label();
  return { relabel: label, stop: () => rec?.stop() };
}
