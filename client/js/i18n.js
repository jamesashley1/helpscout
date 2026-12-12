// Strings for the UI chrome. Plan content arrives already translated from the server.
import { state } from "./state.js";
import { $, esc } from "./util.js";

export const UI = {
  en:{brand:"HelpScout",startOver:"Start over",h1:"Tell us what's going on.",lede:"Use your own words. We'll search for real help near you and turn it into a plan you can start today.",
    ph:"For example: I lost my job two weeks ago and rent is due on the 1st. I have two kids...",zip:"ZIP",go:"Find help",
    privacy:"Nothing you type is saved. In an emergency, call 911. For crisis support, call or text 988.",pw1:"reads, reasons and writes",pw2:"searches and reads the live web",
    trace:"Live research",searches:"searches",pages:"pages read",sources:"sources",nearYou:"Near you",
    yourPlan:"Your plan",today:"Today",this_week:"This week",this_month:"This month",programs:"Help you may qualify for",
    programsSub:"Best fit first",docs:"What to gather",docsSub:"Tap to check off",ready:"ready",likely:"Likely eligible",possible:"Maybe eligible",unlikely:"Unlikely",
    why:"Why:",draft:"Script",copy:"Copy",copied:"Copied",visit:"Website",call:"Call",deadline:"Deadline",
    checked:"Sources checked today. Programs change, so call to confirm before you go.",draftTitle:"Ready to use",
    draftNote:"Edit anything that isn't right. Read it out on the phone or paste it into the application.",close:"Close",
    crisisT:"You don't have to handle this alone.",crisisB:"If you're in danger, call 911. For crisis support any time, call or text",
    home:"Your area",sourcesN:"sources",demoBanner:"Sample run with example data. Add API keys to search live.",
    usedFor:"For",cats:{housing:"housing",food:"food",utilities:"utilities",income:"income",health:"health",jobs:"jobs",legal:"legal",other:"other"},translating:"Translating…",
    examples:["I lost my job and rent is due in 2 weeks","My power is about to be shut off","I need food for my kids this week","I'm a senior and can't afford my medication"]},
  es:{brand:"HelpScout",startOver:"Empezar de nuevo",h1:"Cuéntanos qué está pasando.",lede:"Usa tus propias palabras. Buscaremos ayuda real cerca de ti y te daremos un plan para empezar hoy.",
    ph:"Por ejemplo: Perdí mi trabajo hace dos semanas y la renta vence el día 1. Tengo dos hijos...",zip:"Código postal",go:"Buscar ayuda",
    privacy:"No guardamos nada de lo que escribes. En una emergencia, llama al 911. Para apoyo en crisis, llama o envía un texto al 988.",pw1:"lee, razona y escribe",pw2:"busca y lee la web en vivo",
    trace:"Investigación en vivo",searches:"búsquedas",pages:"páginas leídas",sources:"fuentes",nearYou:"Cerca de ti",
    yourPlan:"Tu plan",today:"Hoy",this_week:"Esta semana",this_month:"Este mes",programs:"Ayuda para la que podrías calificar",
    programsSub:"Las mejores opciones primero",docs:"Qué reunir",docsSub:"Toca para marcar",ready:"listo",likely:"Probablemente califica",possible:"Quizás califica",unlikely:"Poco probable",
    why:"Por qué:",draft:"Guion",copy:"Copiar",copied:"Copiado",visit:"Sitio web",call:"Llamar",deadline:"Fecha límite",
    checked:"Fuentes revisadas hoy. Los programas cambian, así que llama para confirmar antes de ir.",draftTitle:"Listo para usar",
    draftNote:"Cambia lo que no sea correcto. Léelo por teléfono o pégalo en la solicitud.",close:"Cerrar",
    crisisT:"No tienes que enfrentar esto solo.",crisisB:"Si estás en peligro, llama al 911. Para apoyo en crisis a cualquier hora, llama o envía un texto al",
    home:"Tu zona",sourcesN:"fuentes",demoBanner:"Ejemplo con datos de muestra. Agrega las claves de API para buscar en vivo.",
    usedFor:"Para",cats:{housing:"vivienda",food:"comida",utilities:"servicios",income:"ingresos",health:"salud",jobs:"empleo",legal:"legal",other:"otros"},translating:"Traduciendo…",
    examples:["Perdí mi trabajo y la renta vence en 2 semanas","Me van a cortar la luz","Necesito comida para mis hijos esta semana","Soy mayor y no puedo pagar mis medicinas"]}
};


export const t = (k) => UI[state.lang][k] ?? k;

// Fill every [data-i] / [data-ph] element and the header controls for the current language.
export function applyUI() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i]").forEach(el => el.textContent = t(el.dataset.i));
  document.querySelectorAll("[data-ph]").forEach(el => el.placeholder = t(el.dataset.ph));
  document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.lang === state.lang));
  $("#examples").innerHTML = t("examples").map(e => `<button>${esc(e)}</button>`).join("");
  $("#examples").querySelectorAll("button").forEach(b => b.onclick = () => { $("#situation").value = b.textContent; $("#situation").focus(); });
  $("#modePill").textContent = state.live ? "Live" : "Demo";
  $("#modePill").classList.toggle("demo", !state.live);
}

// Language name the server expects in API requests.
export const languageName = (code) => (code === "es" ? "Spanish" : "English");
