// Leaflet map of program locations. Leaflet is loaded as the global `L` from index.html.
import { state } from "./state.js";
import { t } from "./i18n.js";
import { icon } from "./icons.js";
import { $, esc } from "./util.js";
import { focusProgram } from "./plan.js";

let map = null;
export let markers = {};

function addTiles() {
  // If remote tiles are blocked (e.g. a sandboxed preview), fall back to a drawn street grid.
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap contributors", maxZoom: 19 })
    .on("tileerror", () => map.getContainer().classList.add("notiles")).addTo(map);
}

export function initEmptyMap() {
  if (!window.L || map) return;
  map = L.map("map", { scrollWheelZoom: false }).setView([33.77, -84.3], 11);
  addTiles();
}

export function clearMarkers() {
  Object.values(markers).forEach(m => m.remove());
  markers = {};
}

export function flyToMarker(pid) {
  const m = markers[pid];
  if (m && map) { map.flyTo(m.getLatLng(), Math.max(map.getZoom(), 13), { duration: .6 }); m.openPopup(); }
}

export function renderMap() {
  const plan = state.plan;
  if (!window.L) { $("#map").innerHTML = `<p style="padding:20px;color:var(--muted)">Map unavailable</p>`; return; }
  const progs = (plan.programs || []).filter(p => p.lat && p.lng);
  const center = plan.center || (progs[0] && { lat: progs[0].lat, lng: progs[0].lng }) || { lat: 39.8, lng: -98.6 };
  if (!map) {
    map = L.map("map", { zoomControl: true, scrollWheelZoom: false }).setView([center.lat, center.lng], 12);
    addTiles();
  }
  clearMarkers();
  if (plan.center) {
    markers.__home = L.marker([plan.center.lat, plan.center.lng], { icon: L.divIcon({ className: "", html: '<div class="home-pin"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }) })
      .addTo(map).bindPopup(`<b>${t("home")}</b>`);
  }
  progs.forEach((p, i) => {
    const html = `<div class="pin">${icon(p.category, "#fff", 14)}</div>`;
    setTimeout(() => {
      const m = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "", html, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] }) })
        .addTo(map).bindPopup(`<b>${esc(p.name)}</b><br><span style="color:#4A555B">${esc(p.address || "")}</span><br><span class="badge ${p.eligibility}" style="display:inline-flex;margin-top:6px">${t(p.eligibility)}</span>`);
      m.on("click", () => focusProgram(p.id, true));
      markers[p.id] = m;
    }, 400 + i * 180);
  });
  const pts = progs.map(p => [p.lat, p.lng]);
  if (plan.center) pts.push([plan.center.lat, plan.center.lng]);
  if (pts.length > 1) map.fitBounds(pts, { padding: [40, 40], maxZoom: 13 }); else map.setView([center.lat, center.lng], 12);
  setTimeout(() => map.invalidateSize(), 50);

  // Every pin is the logo's green; the icon inside shows the kind of help.
  $("#legend").innerHTML = (plan.center ? `<span><i class="home"></i>${esc(t("home"))}</span>` : "") +
    (progs.length ? `<span><i class="place"></i>${esc(t("places"))}</span>` : "");
}
