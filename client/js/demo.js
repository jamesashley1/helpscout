// Demo mode: replays the sample run in contract/fixtures/ with the same event
// handler the live stream uses. Program names marked "(sample)" are placeholders.
const FIX = "/contract/fixtures";
const get = (f) => fetch(`${FIX}/${f}`).then(r => r.json());

let cache = null;
export async function loadDemo() {
  if (!cache) {
    const [situation, traceEn, traceEs, planEn, planEs] = await Promise.all(
      ["situation.json", "trace.en.json", "trace.es.json", "plan.en.json", "plan.es.json"].map(get));
    cache = { situation, trace: { en: traceEn, es: traceEs }, plans: { en: planEn, es: planEs } };
  }
  return cache;
}

// Feeds trace events to onEvent with realistic pauses, then calls onPlans({en, es}).
export async function playDemo(lang, onEvent, onPlans) {
  const demo = await loadDemo();
  let tt = 300;
  demo.trace[lang].forEach(ev => {
    setTimeout(() => onEvent(ev), tt);
    tt += ev.type === "sources" ? 500 : (ev.kind === "read" ? 1300 : 900);
  });
  setTimeout(() => onPlans(demo.plans), tt + 300);
}
