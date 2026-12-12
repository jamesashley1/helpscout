export const $ = (s) => document.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

export function favicon(url, title) {
  const h = host(url);
  return `<a class="fav" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(title || h)}">
    <img src="https://www.google.com/s2/favicons?sz=32&domain=${esc(h)}" alt="" onerror="this.outerHTML='<i>${esc(h[0]?.toUpperCase() || "?")}</i>'"><span>${esc(h)}</span></a>`;
}

export function toast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}
