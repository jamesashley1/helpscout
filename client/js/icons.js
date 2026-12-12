// Category colours and icons, and the icons used in the research trace.

export const CAT = {
  housing:{c:"var(--c-housing)",hex:"#2F6F62",p:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'},
  food:{c:"var(--c-food)",hex:"#C0702A",p:'<path d="M5 3v8a3 3 0 003 3v7"/><path d="M8 3v5M11 3v8a3 3 0 01-3 3"/><path d="M17 21V3c-2 1-3 4-3 8h3"/>'},
  utilities:{c:"var(--c-utilities)",hex:"#C49A1C",p:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'},
  income:{c:"var(--c-income)",hex:"#4A6FA5",p:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'},
  health:{c:"var(--c-health)",hex:"#B4506A",p:'<path d="M12 21s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 6-8 11-8 11z"/>'},
  jobs:{c:"var(--c-jobs)",hex:"#6B5FA8",p:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2"/>'},
  legal:{c:"var(--c-legal)",hex:"#5F6B73",p:'<path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z"/>'},
  other:{c:"var(--c-other)",hex:"#7A8C3A",p:'<circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/>'}
};
export const icon = (cat,color="currentColor",size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${(CAT[cat]||CAT.other).p}</svg>`;
export const STEP_IC = {
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  read:'<path d="M4 5a2 2 0 012-2h9l5 5v11a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>',
  think:'<path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z"/>',
  map:'<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  warn:'<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>',
  done:'<path d="M5 12l5 5 9-10"/>'
};
export const stepIcon = k => `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3a3833" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${STEP_IC[k]||STEP_IC.think}</svg>`;
