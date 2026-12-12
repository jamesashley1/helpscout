// "How it usually goes": a short animated run-through of a call, website,
// visit or text for one program, so the person can picture it before they do
// it. Two figures (you, and the person or website on the other side) act out
// each line above the conversation: the one speaking leans in and talks, the
// other side shows dots while "typing", and a light bulb lights for tips.
//
// In accessibility mode, or with the system's reduced-motion setting, every
// line shows at once and Play steps through them, reading each one aloud.
import { t } from "./i18n.js";
import { esc, host } from "./util.js";
import { canSpeak, speak, stopSpeaking } from "./speech.js";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const a11yMode = () => document.documentElement.classList.contains("a11y");

// Speaker labels and names for each way of reaching a program.
const LABELS = {
  call: { them: "wtCallThem", you: "wtCallYou", name: "wtWhoCall" },
  text: { them: "wtTextThem", you: "wtTextYou", name: "wtWhoText" },
  online: { them: "wtOnlineThem", you: "wtOnlineYou", name: "wtWhoOnline" },
  in_person: { them: "wtVisitThem", you: "wtVisitYou", name: "wtWhoVisit" },
};

const ICON = {
  call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/>',
  text: '<path d="M4 5h16v11H8l-4 4z"/>',
  in_person: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  online: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/>',
};
const icon = (how) => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[how]}</svg>`;

// ---- The figures: simple outline drawings, no skin colour. ----

// A person facing right (side "left") or left (side "right"), with extras.
function person(side, body, extras = "") {
  const w = side === "left"
    ? '<path class="waves" d="M58 24q5 5 0 10M64 19q9 10 0 20"/>'
    : '<path class="waves" d="M22 24q-5 5 0 10M16 19q-9 10 0 20"/>';
  return `<svg viewBox="0 0 80 92" aria-hidden="true">
    <g class="think"><circle cx="30" cy="5" r="2.6"/><circle cx="40" cy="5" r="2.6"/><circle cx="50" cy="5" r="2.6"/></g>
    <path class="torso" d="M16 90c0-24 10-36 24-36s24 12 24 36z" fill="${body}"/>
    <circle class="head" cx="40" cy="30" r="15"/>
    <g class="eyes"><circle cx="34.5" cy="28" r="1.9"/><circle cx="45.5" cy="28" r="1.9"/></g>
    <path class="smile" d="M35 35.5q5 4.5 10 0"/><ellipse class="mouth" cx="40" cy="37" rx="4" ry="1.4"/>
    ${w}${extras}</svg>`;
}

const HEADSET = '<path class="gear" d="M24 31a16 16 0 0132 0"/><rect class="gear-fill" x="21" y="28" width="6" height="9" rx="2"/><path class="gear" d="M26 37q3 7 10 7"/>';
const PHONE_L = '<rect class="gear-fill" x="51" y="22" width="8" height="15" rx="2" transform="rotate(12 55 29)"/>';
const PHONE_R = '<rect class="gear-fill" x="21" y="22" width="8" height="15" rx="2" transform="rotate(-12 25 29)"/>';
const BADGE = '<rect x="44" y="64" width="11" height="8" rx="1.5" fill="#fff" stroke="#11161C" stroke-width="2"/>';
const LAPTOP = '<rect x="20" y="66" width="40" height="22" rx="3" fill="#fff" stroke="#11161C" stroke-width="2.5"/><circle cx="40" cy="77" r="2" fill="#11161C"/>';

// The website: a browser window whose form fills in while it "talks".
const WEBSITE = `<svg viewBox="0 0 80 92" aria-hidden="true">
  <g class="think"><circle cx="30" cy="5" r="2.6"/><circle cx="40" cy="5" r="2.6"/><circle cx="50" cy="5" r="2.6"/></g>
  <rect x="8" y="14" width="64" height="72" rx="7" fill="#fff" stroke="#11161C" stroke-width="2.5"/>
  <path d="M8 26h64" stroke="#11161C" stroke-width="2"/>
  <g fill="#C4CFCC"><circle cx="16" cy="20" r="2"/><circle cx="23" cy="20" r="2"/><circle cx="30" cy="20" r="2"/></g>
  <rect x="16" y="34" width="48" height="8" rx="2" fill="#E3F0ED"/>
  <rect class="mouth field" x="16" y="34" width="30" height="8" rx="2" fill="#106D63"/>
  <rect x="16" y="48" width="48" height="8" rx="2" fill="#E3F0ED"/>
  <rect x="16" y="62" width="22" height="10" rx="3" fill="#106D63"/>
  <path class="waves" d="M76 40q4 5 0 10"/></svg>`;

const BULB = `<svg class="bulb" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/></svg>`;

function sceneHTML(how) {
  const them = {
    call: person("left", "#F0783C", HEADSET),
    text: person("left", "#F0783C", PHONE_L),
    in_person: person("left", "#F0783C", BADGE),
    online: WEBSITE,
  }[how];
  const you = person("right", "#106D63", how === "online" ? LAPTOP : how === "in_person" ? "" : PHONE_R);
  const middle = how === "in_person"
    ? '<rect x="4" y="52" width="72" height="10" rx="2" fill="#C4CFCC"/><rect x="10" y="62" width="6" height="26" fill="#C4CFCC"/><rect x="64" y="62" width="6" height="26" fill="#C4CFCC"/>'
    : '<path class="wire" d="M2 46h76"/>';
  return `<div class="scene" aria-hidden="true">
    <div class="fig them">${them}<span class="fig-name">${esc(t(LABELS[how].name))}</span></div>
    <div class="mid"><svg viewBox="0 0 80 92">${middle}</svg>${BULB}</div>
    <div class="fig you">${you}<span class="fig-name">${esc(t("wtWhoYou"))}</span></div>
  </div>`;
}

// The program's walkthrough, or a plain one built from its script and
// documents for plans made before walkthroughs existed. The plain one never
// puts words in the other side's mouth.
export function walkthroughFor(p) {
  if (p.walkthrough?.steps?.length) return p.walkthrough;
  const how = p.phone ? "call" : p.website ? "online" : p.address ? "in_person" : "call";
  const steps = [];
  if (p.documents?.length) steps.push({ who: "tip", text: t("wtHaveReady").replace("{docs}", p.documents.join(", ")) });
  if (p.draft) steps.push({ who: "you", text: p.draft });
  steps.push({ who: "tip", text: t("wtWriteDown") });
  return { how, steps };
}

function deviceBar(how, p) {
  if (how === "online") {
    return `<div class="dev-bar"><span class="dev-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="dev-url">${icon("online")}${esc(p.website ? host(p.website) : p.org)}</span></div>`;
  }
  const who = how === "in_person" ? p.org : p.phone || p.org;
  const verb = { call: t("wtCalling"), text: t("wtTexting"), in_person: t("wtAt") }[how];
  return `<div class="dev-bar">${icon(how)}<span class="dev-title">${esc(verb)} ${esc(who)}</span>
    ${how === "call" ? `<span class="dev-timer" data-wt="clock">0:00</span>` : ""}</div>`;
}

export function walkthroughHTML(p) {
  const w = walkthroughFor(p);
  const how = LABELS[w.how] ? w.how : "call";
  const label = (who) => (who === "tip" ? t("wtTip") : t(LABELS[how][who] || LABELS[how].them));
  return `<section class="wt" data-how="${how}">
    <h4>${t("wtTitle")}</h4>
    <p class="note">${t("wtNote")}</p>
    <div class="device dev-${how}">
      ${deviceBar(how, p)}
      ${sceneHTML(how)}
      <ol class="dev-screen" aria-live="polite">
        ${w.steps.map((s) => `<li class="b ${s.who === "you" ? "you" : s.who === "tip" ? "tip" : "them"}" hidden><span class="who">${esc(label(s.who))}</span><p>${esc(s.text)}</p></li>`).join("")}
        <li class="typing" hidden aria-hidden="true"><i></i><i></i><i></i></li>
      </ol>
    </div>
    <div class="wt-ctrl">
      <button class="btn" data-wt="back">${t("wtBack")}</button>
      <button class="btn primary" data-wt="play"></button>
      <button class="btn" data-wt="next">${t("wtNext")}</button>
      ${canSpeak() ? `<button class="btn" data-wt="voice"></button>` : ""}
    </div>
    <p class="wt-count" data-wt="count"></p>
  </section>`;
}

// Starts the player inside root (a .wt section). Returns a function that stops it.
export function runWalkthrough(root, autoplay = true) {
  const items = [...root.querySelectorAll(".b")];
  const typing = root.querySelector(".typing");
  const screen = root.querySelector(".dev-screen");
  const clock = root.querySelector('[data-wt="clock"]');
  const playBtn = root.querySelector('[data-wt="play"]');
  const voiceBtn = root.querySelector('[data-wt="voice"]');
  const still = reducedMotion() || a11yMode(); // every line shown, no typing or sliding
  let shown = still ? items.length : 0; // lines revealed so far
  let cur = -1;                         // the line being acted out
  let playing = false, timer = null, tick = null, secs = 0;
  let voice = a11yMode() && canSpeak(); // read each line aloud

  const kind = (i) => (i < 0 ? "" : items[i].classList.contains("you") ? "you" : items[i].classList.contains("tip") ? "tip" : "them");
  const said = (i) => `${items[i].querySelector(".who").textContent}. ${items[i].querySelector("p").textContent}`;
  const setSpeaker = (s) => { root.dataset.speaker = s; };

  const render = () => {
    items.forEach((li, i) => { li.hidden = i >= shown; li.classList.toggle("current", i === cur); });
    root.querySelector('[data-wt="count"]').textContent =
      t("wtStepOf").replace("{n}", Math.max(cur + 1, 1)).replace("{total}", items.length);
    root.querySelector('[data-wt="back"]').disabled = cur <= 0;
    root.querySelector('[data-wt="next"]').disabled = cur >= items.length - 1;
    playBtn.textContent = playing ? t("wtPause") : cur >= items.length - 1 ? t("wtReplay") : t("wtPlay");
    if (voiceBtn) {
      voiceBtn.textContent = t("readAloud");
      voiceBtn.setAttribute("aria-pressed", voice);
    }
    // Keep the current line in view: the newest one, or the highlighted one.
    if (!still) screen.scrollTop = screen.scrollHeight;
    else if (cur >= 0) screen.scrollTop = Math.max(0, items[cur].offsetTop - 12);
  };

  const show = (i, trim = false) => {
    cur = i;
    if (!still) shown = trim ? i + 1 : Math.max(shown, i + 1);
    setSpeaker(kind(i));
    render();
  };

  const finish = () => {
    playing = false;
    clearInterval(tick);
    setSpeaker("");
    render();
  };

  const stop = () => {
    clearTimeout(timer);
    stopSpeaking();
    typing.hidden = true;
    if (root.dataset.speaker === "typing") setSpeaker("");
    finish();
  };

  // Long enough to read the line, or until the voice has read it.
  const afterLine = (i) => {
    if (!playing) return;
    if (voice) speak([said(i)], { onEnd: () => { if (playing) timer = setTimeout(advance, 300); } });
    else timer = setTimeout(advance, Math.min(5200, 1100 + items[i].textContent.split(/\s+/).length * 240));
  };

  // Act out the next line; the other side types for a moment first.
  const advance = () => {
    const i = cur + 1;
    if (i >= items.length) return finish();
    if (!still && kind(i) === "them") {
      setSpeaker("typing");
      typing.hidden = false;
      screen.scrollTop = screen.scrollHeight;
      timer = setTimeout(() => { typing.hidden = true; show(i); afterLine(i); }, 900);
    } else {
      show(i);
      afterLine(i);
    }
  };

  const play = () => {
    if (cur >= items.length - 1) { cur = -1; secs = 0; if (!still) shown = 0; }
    playing = true;
    if (clock) tick = setInterval(() => { secs++; clock.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`; }, 1000);
    render();
    advance();
  };

  playBtn.onclick = () => (playing ? stop() : play());
  root.querySelector('[data-wt="next"]').onclick = () => { stop(); if (cur < items.length - 1) show(cur + 1); };
  root.querySelector('[data-wt="back"]').onclick = () => { stop(); if (cur > 0) show(cur - 1, true); };
  if (voiceBtn) voiceBtn.onclick = () => { voice = !voice; stop(); };

  root.classList.toggle("still", still);
  if (!still && autoplay) play();
  else { setSpeaker(""); render(); }
  return stop;
}
