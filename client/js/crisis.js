// Client-side safety net: shows crisis lines the moment someone submits a
// situation with an obvious sign of danger, before the plan arrives. Claude's
// own crisis flag in the plan is the main check; this only needs to catch the
// clear cases quickly. Phrases are matched without accents or case.
const PHRASES = [
  // English
  "suicid", "kill myself", "end my life", "take my life", "want to die", "wanna die", "better off dead",
  "hurt myself", "harm myself", "cutting myself", "no reason to live", "can't go on", "cant go on",
  "abuse", "abusive", "hits me", "beats me", "beat me", "hurting me", "hurts me", "threatened to kill",
  "afraid for my life", "scared for my life", "not safe at home", "domestic violence", "overdose",
  // Spanish
  "suicid", "matarme", "quitarme la vida", "quiero morir", "me quiero morir", "no quiero vivir",
  "acabar con mi vida", "hacerme dano", "lastimarme", "abuso", "abusa de mi", "me pega", "me golpea",
  "me maltrata", "violencia domestica", "amenazo con matar", "miedo por mi vida", "no estoy a salvo",
  "sobredosis",
];

const normalize = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "'");

export const crisisSignal = (text) => {
  const t = normalize(text);
  return PHRASES.some((p) => t.includes(p));
};
