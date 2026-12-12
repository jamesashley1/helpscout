// Read aloud with the browser's own voice (Web Speech API), in the page's
// language. Nothing is sent to the server.
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

let run = 0; // bumps on every new reading, so a stopped one never continues

// Reads lines one after another. onLine(i) runs as each line starts; onEnd
// runs after the last one (not when stopped).
export function speak(lines, { onLine, onEnd, from = 0 } = {}) {
  stopSpeaking();
  if (!canSpeak()) return;
  const me = run;
  const lang = document.documentElement.lang;
  const voice = speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
  let i = from;
  const next = () => {
    if (me !== run) return;
    if (i >= lines.length) return onEnd?.();
    onLine?.(i);
    const u = new SpeechSynthesisUtterance(lines[i]);
    u.lang = lang;
    if (voice) u.voice = voice;
    u.rate = 0.95;
    u.onend = u.onerror = () => { i++; setTimeout(next, 350); };
    speechSynthesis.speak(u);
  };
  next();
}

export function stopSpeaking() {
  run++;
  if (canSpeak()) speechSynthesis.cancel();
}
