export const $ = (s) => document.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let officialLabel = () => "official";
// i18n.js sets this, so util.js doesn't import i18n.js (which imports util.js).
export const setOfficialLabel = (fn) => { officialLabel = fn; };
export const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

// official: the server marked this source as a government site or 211.
export function favicon(url, title, official = false) {
  const h = host(url);
  const label = (title || h) + (official ? ` (${officialLabel()})` : "");
  return `<a class="fav${official ? " official" : ""}" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(label)}">
    <img src="https://www.google.com/s2/favicons?sz=32&domain=${esc(h)}" alt="" onerror="this.outerHTML='<i>${esc(h[0]?.toUpperCase() || "?")}</i>'"><span>${esc(h)}</span></a>`;
}

// A short message at the bottom of the screen. Returns it, so a caller can remove it early.
export function toast(msg, ms = 1600) {
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}
