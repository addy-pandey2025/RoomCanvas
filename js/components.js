/* ==========================================================================
   RoomCanvas — components.js
   Shared building blocks:
     • Inline SVG icon sprite (Lucide-style, no external requests)
     • Furniture library (SVG illustrations + defaults)
     • Room renderer (pure: state in -> SVG markup out)
     • Room templates, inspiration scenes, testimonials
   Loaded on every page, before app.js / page scripts.
   ========================================================================== */

/* ==========================================================================
   1. ICONS
   Curated 24x24 stroke icons drawn in the Lucide visual language so the app
   never depends on a network request for its UI glyphs.
   ========================================================================== */
var RC_ICONS = {
  'home': '<path d="M3 10.4 12 3l9 7.4"/><path d="M5.2 9.2V21h13.6V9.2"/><path d="M9.6 21v-5.8h4.8V21"/>',
  'dashboard': '<rect x="3" y="3" width="7.6" height="9" rx="1.6"/><rect x="13.4" y="3" width="7.6" height="5.6" rx="1.6"/><rect x="13.4" y="11.6" width="7.6" height="9.4" rx="1.6"/><rect x="3" y="15" width="7.6" height="6" rx="1.6"/>',
  'folder': '<path d="M3 7.6A2 2 0 0 1 5 5.6h3.6a2 2 0 0 1 1.5.7l1.1 1.3h7.8a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  'plus': '<path d="M12 5v14M5 12h14"/>',
  'minus': '<path d="M5 12h14"/>',
  'template': '<rect x="3" y="3" width="18" height="18" rx="2.2"/><path d="M3 9.2h18M9.2 21V9.2"/>',
  'bulb': '<path d="M9.2 18h5.6M10.2 21h3.6"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2v.1h5v-.1c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
  'settings': '<path d="M4 6.5h8M17 6.5h3M4 12h3M12 12h8M4 17.5h9M18.5 17.5h1.5"/><circle cx="14.5" cy="6.5" r="2.2"/><circle cx="9.5" cy="12" r="2.2"/><circle cx="15.5" cy="17.5" r="2.2"/>',
  'search': '<circle cx="11" cy="11" r="6.8"/><path d="m20 20-4-4"/>',
  'more': '<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>',
  'copy': '<rect x="9" y="9" width="12" height="12" rx="2.2"/><path d="M5.5 15H4.6A1.6 1.6 0 0 1 3 13.4V4.6A1.6 1.6 0 0 1 4.6 3h8.8A1.6 1.6 0 0 1 15 4.6v.9"/>',
  'trash': '<path d="M3.5 6.5h17M8.5 6.5V4.8A1.3 1.3 0 0 1 9.8 3.5h4.4a1.3 1.3 0 0 1 1.3 1.3v1.7"/><path d="M6.2 6.5 7.1 20a1.4 1.4 0 0 0 1.4 1.3h7a1.4 1.4 0 0 0 1.4-1.3l.9-13.5"/><path d="M10.2 10.8v6.6M13.8 10.8v6.6"/>',
  'pencil': '<path d="M12.5 20.5H21"/><path d="M16.6 3.6a2.05 2.05 0 0 1 2.9 2.9L7.6 18.4l-4 1.1 1.1-4z"/>',
  'clock': '<circle cx="12" cy="12" r="8.8"/><path d="M12 7.2V12l3.2 2"/>',
  'calendar': '<rect x="3.2" y="5" width="17.6" height="16" rx="2.2"/><path d="M3.2 10h17.6M8 3v4M16 3v4"/>',
  'sofa': '<path d="M5 12.2V9.4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2.8"/><path d="M2.6 13.4a1.9 1.9 0 0 1 3.8 0v3.4h11.2v-3.4a1.9 1.9 0 0 1 3.8 0v4.4a1 1 0 0 1-1 1H3.6a1 1 0 0 1-1-1z"/><path d="M6.4 18.8v1.6M17.6 18.8v1.6"/>',
  'bed': '<path d="M2.6 19.4V8.6a1 1 0 0 1 1-1h11.2a3.2 3.2 0 0 1 3.2 3.2v2.4"/><path d="M2.6 15.2h18.8v4.2"/><path d="M2.6 19.4h18.8"/><path d="M6.2 7.6v-3h5.2v3"/>',
  'dining': '<path d="M4 3v6.4a1.8 1.8 0 0 0 3.6 0V3"/><path d="M5.8 11.2V21"/><path d="M15.4 3.4c-1.5 1.1-2.2 3-2.2 5.2s.7 3 2.2 3 2.2-.9 2.2-3-.7-4.1-2.2-5.2z"/><path d="M15.4 11.6V21"/>',
  'lamp': '<path d="M9 3h6l2.2 7.4H6.8z"/><path d="M12 10.4V19"/><path d="M8.6 21.2h6.8"/>',
  'sparkles': '<path d="m12 3 1.7 4.6L18.3 9.3l-4.6 1.7L12 15.6l-1.7-4.6L5.7 9.3l4.6-1.7z"/><path d="m18.6 15.4.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z"/><path d="m5.2 15.6.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/>',
  'palette': '<path d="M12 21a9 9 0 1 1 9-9c0 2.3-1.8 3.6-4.1 3.6h-1.3a2 2 0 0 0-1.4 3.4A1.9 1.9 0 0 1 12 21z"/><circle cx="7.6" cy="12.4" r="1.2"/><circle cx="9.6" cy="8.2" r="1.2"/><circle cx="14.2" cy="7.6" r="1.2"/><circle cx="16.6" cy="11.2" r="1.2"/>',
  'layers': '<path d="m12 3 9 4.8-9 4.8-9-4.8z"/><path d="m3 12.6 9 4.8 9-4.8"/><path d="m3 16.9 9 4.8 9-4.8"/>',
  'undo': '<path d="M9 14.2 4 9.2l5-5"/><path d="M4 9.2h10.4a5.6 5.6 0 0 1 0 11.2H11"/>',
  'redo': '<path d="m15 14.2 5-5-5-5"/><path d="M20 9.2H9.6a5.6 5.6 0 0 0 0 11.2H13"/>',
  'zoom-in': '<circle cx="11" cy="11" r="6.8"/><path d="m20 20-4-4M11 8.4v5.2M8.4 11h5.2"/>',
  'zoom-out': '<circle cx="11" cy="11" r="6.8"/><path d="m20 20-4-4M8.4 11h5.2"/>',
  'maximize': '<path d="M4 9.4V5.4a1.4 1.4 0 0 1 1.4-1.4h4M14.6 4h4A1.4 1.4 0 0 1 20 5.4v4M20 14.6v4a1.4 1.4 0 0 1-1.4 1.4h-4M9.4 20h-4A1.4 1.4 0 0 1 4 18.6v-4"/>',
  'minimize': '<path d="M4 14.6h4a1.4 1.4 0 0 1 1.4 1.4v4M14.6 20v-4A1.4 1.4 0 0 1 16 14.6h4M20 9.4h-4A1.4 1.4 0 0 0 14.6 8V4M9.4 4v4A1.4 1.4 0 0 1 8 9.4H4"/>',
  'eye': '<path d="M2.4 12S6 5.6 12 5.6 21.6 12 21.6 12 18 18.4 12 18.4 2.4 12 2.4 12z"/><circle cx="12" cy="12" r="3.1"/>',
  'eye-off': '<path d="M10.6 6.2A9.4 9.4 0 0 1 12 6c6 0 9.6 6 9.6 6a17.5 17.5 0 0 1-2.6 3.4M6.4 7.5A17.4 17.4 0 0 0 2.4 12S6 18 12 18c1.3 0 2.5-.3 3.5-.8"/><path d="m3 3 18 18"/><path d="M9.8 9.9a3.1 3.1 0 0 0 4.3 4.3"/>',
  'save': '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-7.6H7V21"/><path d="M7 3v4.6h7.4"/>',
  'download': '<path d="M12 3.2v12"/><path d="m7.4 10.6 4.6 4.6 4.6-4.6"/><path d="M4.6 20.8h14.8"/>',
  'upload': '<path d="M12 20.8v-12"/><path d="m7.4 13.4 4.6-4.6 4.6 4.6"/><path d="M4.6 3.2h14.8"/>',
  'printer': '<path d="M6.4 9.4V3.4h11.2v6"/><rect x="3.4" y="9.4" width="17.2" height="7.6" rx="2"/><path d="M7 17h10v4.6H7z"/>',
  'image': '<rect x="3" y="3" width="18" height="18" rx="2.4"/><circle cx="8.6" cy="9" r="1.8"/><path d="m20.4 16-4.6-4.6L6.4 21"/>',
  'arrow-left': '<path d="M19.4 12H4.6"/><path d="m11 18.4-6.4-6.4L11 5.6"/>',
  'arrow-right': '<path d="M4.6 12h14.8"/><path d="m13 5.6 6.4 6.4-6.4 6.4"/>',
  'chevron-right': '<path d="m9.4 5.6 6.4 6.4-6.4 6.4"/>',
  'chevron-down': '<path d="m5.6 9.4 6.4 6.4 6.4-6.4"/>',
  'chevron-up': '<path d="m5.6 14.6 6.4-6.4 6.4 6.4"/>',
  'x': '<path d="M18 6 6 18M6 6l12 12"/>',
  'check': '<path d="m4.4 12.6 5.2 5.2L19.6 6.6"/>',
  'menu': '<path d="M4 7h16M4 12h16M4 17h16"/>',
  'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2.4v2.4M12 19.2v2.4M2.4 12h2.4M19.2 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/>',
  'moon': '<path d="M20.4 14.6A8.8 8.8 0 0 1 9.4 3.6a8.8 8.8 0 1 0 11 11z"/>',
  'rotate': '<path d="M20.6 12a8.6 8.6 0 1 1-2.9-6.4"/><path d="M20.6 3.2v5h-5"/>',
  'move': '<path d="M12 3v18M3 12h18"/><path d="m9.2 5.8 2.8-2.8 2.8 2.8M9.2 18.2l2.8 2.8 2.8-2.8M5.8 9.2 3 12l2.8 2.8M18.2 9.2 21 12l-2.8 2.8"/>',
  'grid': '<rect x="3" y="3" width="18" height="18" rx="2.2"/><path d="M3 9.2h18M3 14.8h18M9.2 3v18M14.8 3v18"/>',
  'ruler': '<path d="M15.4 2.6 21.4 8.6 8.6 21.4 2.6 15.4z"/><path d="m6.8 11.6 2.2 2.2M10 8.4l2.2 2.2M13.2 5.2l2.2 2.2"/>',
  'square': '<rect x="4" y="4" width="16" height="16" rx="2.4"/>',
  'circle': '<circle cx="12" cy="12" r="8.4"/>',
  'lock': '<rect x="4.2" y="10.4" width="15.6" height="10.4" rx="2.2"/><path d="M8 10.4V7.6a4 4 0 0 1 8 0v2.8"/>',
  'unlock': '<rect x="4.2" y="10.4" width="15.6" height="10.4" rx="2.2"/><path d="M8 10.4V7.6a4 4 0 0 1 7.6-1.8"/>',
  'star': '<path d="m12 3.6 2.6 5.4 6 .8-4.4 4.2 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.4 9.8l6-.8z"/>',
  'quote': '<path d="M9.6 6.2C6.8 7.2 5.2 9.6 5.2 13v5h6v-6H7.8c0-2.2.8-3.8 2.4-4.6z"/><path d="M19 6.2c-2.8 1-4.4 3.4-4.4 6.8v5h6v-6h-3.4c0-2.2.8-3.8 2.4-4.6z"/>',
  'play': '<path d="M6.4 4.4 19.4 12 6.4 19.6z"/>',
  'wand': '<path d="m3 21 11.4-11.4"/><path d="m13.4 4.6 6 6"/><path d="m17.4 2.4.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>',
  'filter': '<path d="M3.4 5h17.2l-6.8 7.8v6.4l-3.6 1.8v-8.2z"/>',
  'sort': '<path d="M7 4.4v15.2M3.4 16l3.6 3.6L10.6 16"/><path d="M17 19.6V4.4M13.4 8l3.6-3.6L20.6 8"/>',
  'info': '<circle cx="12" cy="12" r="8.8"/><path d="M12 11v5.6M12 7.8h.01"/>',
  'alert': '<path d="M12 3.4 2.6 20h18.8z"/><path d="M12 9.4v4.8M12 17.2h.01"/>',
  'keyboard': '<rect x="2.4" y="6" width="19.2" height="12" rx="2.2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7.4 14h9.2"/>',
  'user': '<circle cx="12" cy="8.2" r="3.8"/><path d="M4.4 20.8c0-3.9 3.5-6.4 7.6-6.4s7.6 2.5 7.6 6.4"/>',
  'login': '<path d="M15 3.4h3.6a2 2 0 0 1 2 2v13.2a2 2 0 0 1-2 2H15"/><path d="m9.6 16.6 4.6-4.6-4.6-4.6"/><path d="M14.2 12H3.4"/>',
  'rocket': '<path d="M5 15c-1.6 1.6-2.2 5.4-2.2 5.4s3.8-.6 5.4-2.2"/><path d="M14.6 4.4C18.2.8 22.4 2 22.4 2s1.2 4.2-2.4 7.8L15.4 14.4l-5.8-5.8z"/><path d="M9.6 8.6H5.4l-2 3.4 4 1M15.4 14.4v4.2l3.4-2-1-4"/><circle cx="16.6" cy="7.4" r="1.4"/>',
  'check-circle': '<circle cx="12" cy="12" r="8.8"/><path d="m8.4 12.4 2.6 2.6 4.8-5.2"/>',
  'x-circle': '<circle cx="12" cy="12" r="8.8"/><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6"/>',
  'check-square': '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3.2"/><path d="m8.2 12.4 2.6 2.6 5-5.8"/>',
  'leaf': '<path d="M4 20c0-8.4 5.2-13.6 13.6-13.6C17.6 14.8 12.4 20 4 20z"/><path d="M4 20c3.2-3.2 6.4-6.4 9.6-7.6"/>',
  'frame': '<rect x="3" y="4" width="18" height="16" rx="2.2"/><path d="m6.6 16.4 3.2-4.4 2.6 3.2 2.2-2.6 3.8 3.8z"/><circle cx="8.6" cy="8.6" r="1.3"/>',
  'mirror': '<ellipse cx="12" cy="12" rx="6.8" ry="8.8"/><path d="M9.2 8.2c.8-1.2 1.9-1.9 3-1.9"/>',
  'vase': '<path d="M9 3h6l-1 3.2c2 1.6 3 4 3 7 0 4.6-2.6 8-5 8s-5-3.4-5-8c0-3 1-5.4 3-7z"/>',
  'wardrobe': '<rect x="4" y="3" width="16" height="18" rx="2.2"/><path d="M12 3v18M9.4 11.8h.01M14.6 11.8h.01"/>',
  'table': '<rect x="2.4" y="9" width="19.2" height="4" rx="1.6"/><path d="M5.4 13v6.4M18.6 13v6.4M8.6 13v6.4M15.4 13v6.4"/>',
  'chair': '<path d="M7 3.6h10v8.4H7z"/><path d="M7 12v8.4M17 12v8.4M7 16h10"/>',
  'tv': '<rect x="3" y="4.4" width="18" height="12" rx="2.2"/><path d="M8 20.4h8M12 16.4v4"/>',
  'books': '<rect x="3" y="3" width="18" height="18" rx="1.8"/><path d="M3 9.6h18M3 15.6h18M8.4 3v6.6M14.6 9.6v6M8.4 15.6V21"/>',
  'expand': '<path d="M14.6 3h6.4v6.4M9.4 21H3v-6.4M21 3l-7.4 7.4M3 21l7.4-7.4"/>',
  'shrink': '<path d="M20.6 9.4h-6.2V3.2M3.4 14.6h6.2v6.2M14.4 9.4l6.2-6.2M9.6 14.6 3.4 20.8"/>',
  'sliders': '<path d="M4 6h6M14 6h6M4 12h12M20 12h0M4 18h3M11 18h9"/><circle cx="12" cy="6" r="2.2"/><circle cx="18" cy="12" r="2.2"/><circle cx="9" cy="18" r="2.2"/>',
  'flame': '<path d="M12 2.6c3 3.4 5.4 5.8 5.4 9.4a5.4 5.4 0 0 1-10.8 0c0-1.4.5-2.6 1.4-3.8.6 1 1.4 1.6 2.2 1.6 0-3.4 1.8-5.4 1.8-7.2z"/>',
  'github': '<path d="M9.4 20.4c-4.4 1.3-4.4-2.2-6.2-2.7m12.4 5.4v-3.4c0-1 .1-1.4-.5-2 2.8-.3 5.6-1.4 5.6-6.2a4.8 4.8 0 0 0-1.3-3.3 4.5 4.5 0 0 0-.1-3.3s-1.1-.3-3.5 1.3a12 12 0 0 0-6.3 0C7.1 4.6 6 4.9 6 4.9a4.5 4.5 0 0 0-.1 3.3A4.8 4.8 0 0 0 4.6 11.5c0 4.8 2.8 5.9 5.6 6.2-.4.4-.5.9-.5 1.5v3.9"/>',
  'twitter': '<path d="M21 5.6a7.6 7.6 0 0 1-2.2.6 3.8 3.8 0 0 0 1.7-2.1 7.6 7.6 0 0 1-2.4.9 3.8 3.8 0 0 0-6.5 3.5A10.8 10.8 0 0 1 3.7 4.9a3.8 3.8 0 0 0 1.2 5.1 3.8 3.8 0 0 1-1.7-.5 3.8 3.8 0 0 0 3 3.7 3.8 3.8 0 0 1-1.7.1 3.8 3.8 0 0 0 3.5 2.6A7.6 7.6 0 0 1 3 17.4a10.8 10.8 0 0 0 5.8 1.7c7 0 10.8-5.8 10.8-10.8v-.5A7.7 7.7 0 0 0 21 5.6z"/>',
  'dribbble': '<circle cx="12" cy="12" r="8.8"/><path d="M5.2 6.6c3.4 3.8 5.6 8.2 6.4 13.6M3.4 13.4c4.8-.6 9.6.4 13.2 3.6M8.4 3.8c3 2.6 5.6 6 7 10 4.4-.6 8.4-2.6 10.6-5.6"/>',
  'wall': '<rect x="2.6" y="4.6" width="18.8" height="14.8" rx="1.6"/><path d="M2.6 10.2h6.2v4.2h6.2v5M8.8 4.6v5.6M15 10.2v4.2M15 19.4h6.4v-4.2"/>',
  'floor': '<rect x="2.6" y="4.6" width="18.8" height="14.8" rx="1.6"/><path d="M2.6 9.6h18.8M2.6 14.4h18.8M8.4 4.6v5M13.6 9.6v4.8M8.4 14.4v5M16 14.4v5"/>',
  'shapes': '<path d="M8.4 3.4 13 11.4H3.8z"/><rect x="12.6" y="12.6" width="8.4" height="8.4" rx="2"/><circle cx="7.4" cy="16.6" r="4"/>',
  'ruler-2': '<path d="M4 3.4h16a1.6 1.6 0 0 1 1.6 1.6v14a1.6 1.6 0 0 1-1.6 1.6H4z"/><path d="M8 3.4v3M12 3.4v3M16 3.4v3"/>',
  'refresh': '<path d="M20.4 11.4a8.4 8.4 0 1 0-1.6 5.6"/><path d="M20.4 4.4v7h-7"/>',
  'link': '<path d="M9.6 13.4a4 4 0 0 0 5.8 0l3.2-3.2a4.1 4.1 0 0 0-5.8-5.8l-1.4 1.4"/><path d="M14.4 10.6a4 4 0 0 0-5.8 0l-3.2 3.2a4.1 4.1 0 0 0 5.8 5.8l1.4-1.4"/>',
  'scale': '<rect x="2.6" y="4.6" width="18.8" height="14.8" rx="2"/><path d="M7 4.6v14.8M17 4.6v14.8M2.6 9.6h4.4M2.6 14.4h4.4M17 9.6h4.4M17 14.4h4.4"/>',
  'target': '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1"/>'
};

/* Build the sprite once and inject it into the document body. */
function rcInjectIcons() {
  if (document.getElementById('rc-icon-sprite')) return;
  var NS = 'http://www.w3.org/2000/svg';
  var sprite = document.createElementNS(NS, 'svg');
  sprite.setAttribute('id', 'rc-icon-sprite');
  sprite.setAttribute('aria-hidden', 'true');
  sprite.setAttribute('focusable', 'false');
  sprite.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  var markup = '';
  for (var name in RC_ICONS) {
    if (!Object.prototype.hasOwnProperty.call(RC_ICONS, name)) continue;
    markup += '<symbol id="ic-' + name + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
              'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + RC_ICONS[name] + '</symbol>';
  }
  sprite.innerHTML = markup;
  document.body.insertBefore(sprite, document.body.firstChild);
}

/* Replace every <i data-icon="name"> with a real <svg><use></svg>. */
function rcHydrateIcons(root) {
  var scope = root || document;
  var nodes = scope.querySelectorAll('i[data-icon]');
  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    var name = el.getAttribute('data-icon');
    if (!RC_ICONS[name]) { el.remove(); continue; }
    var size = parseInt(el.getAttribute('data-size') || '20', 10);
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon ' + (el.getAttribute('data-class') || ''));
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#ic-' + name);
    use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#ic-' + name);
    svg.appendChild(use);
    el.parentNode.replaceChild(svg, el);
  }
}

/* Return raw icon markup (used when building HTML strings). */
function rcIcon(name, size, cls) {
  if (!RC_ICONS[name]) return '';
  return '<svg class="icon ' + (cls || '') + '" width="' + (size || 20) + '" height="' + (size || 20) +
         '" viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-' + name + '"></use></svg>';
}

/* ==========================================================================
   2. FURNITURE LIBRARY
   Every item is drawn inside a normalised 0..100 box. The renderer scales that
   box to the item's real dimensions, so one drawing serves every size.
   Colours come from CSS custom properties so a single colour choice re-tints
   the whole illustration:
     --fill   primary   --fill-2  shaded   --fill-3  highlight   --stroke outline
   ========================================================================== */
var RC_CATEGORIES = [
  { id: 'living',  name: 'Living Room', icon: 'sofa' },
  { id: 'bedroom', name: 'Bedroom',     icon: 'bed' },
  { id: 'dining',  name: 'Dining',      icon: 'dining' },
  { id: 'office',  name: 'Home Office', icon: 'table' },
  { id: 'decor',   name: 'Decoration',  icon: 'sparkles' }
];

var RC_FURNITURE = [
  /* ---------------------------- LIVING ROOM ---------------------------- */
  { id: 'sofa', name: 'Sofa', category: 'living', w: 210, h: 92, color: '#6F9D7B', icon: 'sofa',
    svg: '<rect x="3" y="3" width="94" height="31" rx="9" fill="var(--fill)"/>' +
         '<rect x="3" y="34" width="15" height="63" rx="7" fill="var(--fill)"/>' +
         '<rect x="82" y="34" width="15" height="63" rx="7" fill="var(--fill)"/>' +
         '<rect x="19" y="34" width="30" height="62" rx="7" fill="var(--fill-2)"/>' +
         '<rect x="51" y="34" width="30" height="62" rx="7" fill="var(--fill-2)"/>' +
         '<path d="M4 62h92" stroke="var(--stroke)" stroke-width="1.4" opacity=".5"/>' },

  { id: 'armchair', name: 'Armchair', category: 'living', w: 92, h: 92, color: '#8FB58C', icon: 'sofa',
    svg: '<rect x="9" y="5" width="82" height="27" rx="11" fill="var(--fill)"/>' +
         '<rect x="9" y="31" width="16" height="62" rx="8" fill="var(--fill)"/>' +
         '<rect x="75" y="31" width="16" height="62" rx="8" fill="var(--fill)"/>' +
         '<rect x="26" y="33" width="48" height="60" rx="9" fill="var(--fill-2)"/>' },

  { id: 'coffee-table', name: 'Coffee Table', category: 'living', w: 112, h: 62, color: '#8A6A4F', icon: 'table',
    svg: '<rect x="4" y="8" width="92" height="84" rx="11" fill="var(--fill)"/>' +
         '<rect x="13" y="17" width="74" height="66" rx="7" fill="var(--fill-2)"/>' +
         '<circle cx="50" cy="50" r="9" fill="var(--fill-3)" opacity=".45"/>' },

  { id: 'tv-unit', name: 'TV Unit', category: 'living', w: 175, h: 46, color: '#5A6B63', icon: 'tv',
    svg: '<rect x="24" y="5" width="52" height="14" rx="3" fill="var(--fill-2)"/>' +
         '<rect x="2" y="32" width="96" height="58" rx="5" fill="var(--fill)"/>' +
         '<rect x="2" y="32" width="96" height="9" rx="4" fill="var(--fill-3)" opacity=".3"/>' +
         '<path d="M34 42v48M66 42v48" stroke="var(--stroke)" stroke-width="1.6" opacity=".7"/>' +
         '<circle cx="50" cy="66" r="3" fill="var(--fill-3)" opacity=".7"/>' },

  { id: 'bookshelf', name: 'Bookshelf', category: 'living', w: 100, h: 36, color: '#7A5C43', icon: 'books',
    svg: '<rect x="2" y="4" width="96" height="92" rx="4" fill="var(--fill)"/>' +
         '<rect x="8" y="10" width="84" height="80" rx="2" fill="var(--fill-2)"/>' +
         '<rect x="14" y="16" width="9" height="68" rx="2" fill="var(--fill-3)" opacity=".7"/>' +
         '<rect x="26" y="22" width="7" height="62" rx="2" fill="var(--fill-3)" opacity=".42"/>' +
         '<rect x="36" y="16" width="10" height="68" rx="2" fill="var(--fill-3)" opacity=".6"/>' +
         '<rect x="52" y="26" width="8" height="58" rx="2" fill="var(--fill-3)" opacity=".38"/>' +
         '<rect x="64" y="18" width="9" height="66" rx="2" fill="var(--fill-3)" opacity=".66"/>' +
         '<rect x="77" y="24" width="8" height="60" rx="2" fill="var(--fill-3)" opacity=".5"/>' },

  { id: 'floor-lamp', name: 'Floor Lamp', category: 'living', w: 46, h: 46, color: '#E6B86A', icon: 'lamp',
    svg: '<circle cx="50" cy="50" r="34" fill="var(--fill)" opacity=".26"/>' +
         '<circle cx="50" cy="50" r="34" fill="none" stroke="var(--fill)" stroke-width="3"/>' +
         '<circle cx="50" cy="50" r="11" fill="var(--fill-2)"/>' },

  { id: 'ottoman', name: 'Ottoman', category: 'living', w: 72, h: 62, color: '#B98A6A', icon: 'square',
    svg: '<rect x="4" y="6" width="92" height="88" rx="24" fill="var(--fill)"/>' +
         '<circle cx="50" cy="50" r="5" fill="var(--stroke)" opacity=".45"/>' },

  /* ------------------------------ BEDROOM ------------------------------ */
  { id: 'bed', name: 'Bed', category: 'bedroom', w: 168, h: 208, color: '#8E9EA8', icon: 'bed',
    svg: '<rect x="2" y="2" width="96" height="15" rx="5" fill="var(--fill)"/>' +
         '<rect x="4" y="15" width="92" height="83" rx="6" fill="var(--fill-2)"/>' +
         '<rect x="11" y="22" width="35" height="19" rx="5" fill="var(--fill-3)"/>' +
         '<rect x="54" y="22" width="35" height="19" rx="5" fill="var(--fill-3)"/>' +
         '<rect x="4" y="48" width="92" height="50" rx="6" fill="var(--fill)" opacity=".62"/>' },

  { id: 'wardrobe', name: 'Wardrobe', category: 'bedroom', w: 185, h: 62, color: '#6B7A72', icon: 'wardrobe',
    svg: '<rect x="2" y="6" width="96" height="88" rx="4" fill="var(--fill)"/>' +
         '<rect x="8" y="12" width="40" height="76" rx="3" fill="var(--fill-2)"/>' +
         '<rect x="52" y="12" width="40" height="76" rx="3" fill="var(--fill-2)"/>' +
         '<circle cx="44.5" cy="50" r="2.4" fill="var(--fill-3)"/>' +
         '<circle cx="55.5" cy="50" r="2.4" fill="var(--fill-3)"/>' },

  { id: 'bedside-table', name: 'Bedside Table', category: 'bedroom', w: 52, h: 46, color: '#7A5C43', icon: 'square',
    svg: '<rect x="4" y="6" width="92" height="88" rx="8" fill="var(--fill)"/>' +
         '<rect x="12" y="14" width="76" height="72" rx="5" fill="var(--fill-2)"/>' +
         '<path d="M12 50h76" stroke="var(--stroke)" stroke-width="1.6" opacity=".6"/>' +
         '<circle cx="50" cy="32" r="3" fill="var(--fill-3)"/>' +
         '<circle cx="50" cy="68" r="3" fill="var(--fill-3)"/>' },

  { id: 'dressing-table', name: 'Dressing Table', category: 'bedroom', w: 128, h: 52, color: '#8A6A4F', icon: 'table',
    svg: '<ellipse cx="50" cy="12" rx="27" ry="10" fill="var(--fill-3)" opacity=".75"/>' +
         '<rect x="2" y="18" width="96" height="76" rx="6" fill="var(--fill)"/>' +
         '<rect x="8" y="24" width="84" height="64" rx="4" fill="var(--fill-2)"/>' +
         '<circle cx="34" cy="58" r="3" fill="var(--fill-3)"/>' +
         '<circle cx="66" cy="58" r="3" fill="var(--fill-3)"/>' },

  /* ------------------------------- DINING ------------------------------ */
  { id: 'dining-table', name: 'Dining Table', category: 'dining', w: 168, h: 98, color: '#7A5C43', icon: 'table',
    svg: '<rect x="2" y="4" width="96" height="92" rx="13" fill="var(--fill)"/>' +
         '<rect x="10" y="12" width="80" height="76" rx="9" fill="var(--fill-2)"/>' +
         '<circle cx="50" cy="50" r="10" fill="var(--fill-3)" opacity=".4"/>' },

  { id: 'dining-chair', name: 'Dining Chair', category: 'dining', w: 50, h: 54, color: '#8A6A4F', icon: 'chair',
    svg: '<rect x="11" y="3" width="78" height="21" rx="8" fill="var(--fill)"/>' +
         '<rect x="18" y="23" width="64" height="74" rx="9" fill="var(--fill-2)"/>' },

  { id: 'bar-stool', name: 'Bar Stool', category: 'dining', w: 44, h: 44, color: '#6F9D7B', icon: 'circle',
    svg: '<circle cx="50" cy="50" r="31" fill="var(--fill)"/>' +
         '<circle cx="50" cy="50" r="31" fill="none" stroke="var(--stroke)" stroke-width="2" opacity=".6"/>' +
         '<circle cx="50" cy="50" r="15" fill="var(--fill-2)"/>' },

  /* ----------------------------- HOME OFFICE --------------------------- */
  { id: 'desk', name: 'Desk', category: 'office', w: 152, h: 76, color: '#8A6A4F', icon: 'table',
    svg: '<rect x="2" y="6" width="96" height="88" rx="6" fill="var(--fill)"/>' +
         '<rect x="10" y="14" width="80" height="72" rx="4" fill="var(--fill-2)"/>' +
         '<rect x="56" y="58" width="34" height="28" rx="3" fill="var(--fill-3)" opacity=".45"/>' +
         '<circle cx="73" cy="72" r="2" fill="var(--stroke)" opacity=".6"/>' },

  { id: 'office-chair', name: 'Office Chair', category: 'office', w: 58, h: 58, color: '#5A6B63', icon: 'chair',
    svg: '<rect x="20" y="4" width="60" height="22" rx="10" fill="var(--fill)"/>' +
         '<rect x="24" y="26" width="52" height="70" rx="13" fill="var(--fill-2)"/>' +
         '<circle cx="50" cy="61" r="4" fill="var(--stroke)" opacity=".3"/>' },

  /* ----------------------------- DECORATION ---------------------------- */
  { id: 'plant', name: 'Plant', category: 'decor', w: 58, h: 58, color: '#6F9D7B', icon: 'leaf',
    svg: '<circle cx="50" cy="50" r="30" fill="var(--fill)" opacity=".16"/>' +
         '<path d="M50 80C40 68 40 46 50 22c10 24 10 46 0 58z" fill="var(--fill)"/>' +
         '<path d="M50 78c-15 0-25-8-27-21 13-2 21 5 27 21z" fill="var(--fill-2)"/>' +
         '<path d="M50 78c15 0 25-8 27-21-13-2-21 5-27 21z" fill="var(--fill-3)"/>' +
         '<circle cx="50" cy="80" r="4" fill="var(--stroke)" opacity=".4"/>' },

  { id: 'rug', name: 'Rug', category: 'decor', w: 205, h: 145, color: '#8C6F5A', icon: 'frame',
    svg: '<rect x="2" y="2" width="96" height="96" rx="6" fill="var(--fill)"/>' +
         '<rect x="10" y="10" width="80" height="80" rx="4" fill="none" stroke="var(--fill-3)" stroke-width="3" opacity=".5"/>' +
         '<rect x="21" y="21" width="58" height="58" rx="3" fill="var(--fill-2)" opacity=".55"/>' },

  { id: 'wall-art', name: 'Wall Art', category: 'decor', w: 115, h: 16, color: '#B5E48C', icon: 'frame',
    svg: '<rect x="1" y="2" width="98" height="96" rx="3" fill="var(--fill-2)"/>' +
         '<rect x="7" y="8" width="86" height="84" rx="2" fill="var(--fill)"/>' +
         '<circle cx="36" cy="37" r="13" fill="var(--fill-3)" opacity=".7"/>' +
         '<path d="M14 78l22-26 16 18 14-16 20 24z" fill="var(--fill-3)" opacity=".55"/>' },

  { id: 'mirror', name: 'Mirror', category: 'decor', w: 74, h: 18, color: '#A8B8C0', icon: 'mirror',
    svg: '<rect x="2" y="2" width="96" height="96" rx="9" fill="var(--fill)"/>' +
         '<rect x="9" y="9" width="82" height="82" rx="7" fill="var(--fill-2)" opacity=".8"/>' +
         '<path d="M22 74 74 22" stroke="var(--fill-3)" stroke-width="6" opacity=".45" stroke-linecap="round"/>' +
         '<path d="M38 80 80 38" stroke="var(--fill-3)" stroke-width="3" opacity=".3" stroke-linecap="round"/>' },

  { id: 'vase', name: 'Vase', category: 'decor', w: 34, h: 34, color: '#B5E48C', icon: 'vase',
    svg: '<circle cx="50" cy="50" r="28" fill="var(--fill)" opacity=".18"/>' +
         '<path d="M50 22c10 6 16 16 16 28S58 78 50 78s-16-6-16-28 6-22 16-28z" fill="var(--fill)"/>' +
         '<ellipse cx="50" cy="26" rx="9" ry="4" fill="var(--fill-2)"/>' }
];

/* Fast lookup by id */
var RC_FURNITURE_MAP = {};
for (var _fi = 0; _fi < RC_FURNITURE.length; _fi++) RC_FURNITURE_MAP[RC_FURNITURE[_fi].id] = RC_FURNITURE[_fi];

function rcFurniture(id) { return RC_FURNITURE_MAP[id] || null; }
function rcFurnitureByCategory(cat) {
  if (!cat || cat === 'all') return RC_FURNITURE.slice();
  return RC_FURNITURE.filter(function (f) { return f.category === cat; });
}

/* ==========================================================================
   3. ROOM TEMPLATES
   Coordinates are in centimetres, relative to the top-left of the room
   interior. Items are centred on (x, y).
   ========================================================================== */
var RC_TEMPLATES = [
  {
    id: 'modern-living', name: 'Modern Living Room',
    description: 'Deep sectional seating, a media wall and layered lighting.',
    tags: ['Living', 'Modern', 'Spacious'],
    room: { name: 'Modern Living Room', width: 560, height: 440, shape: 'rectangular',
            wallColor: '#26312B', floorColor: '#8A6A4F', floorPattern: 'wood', wallTexture: 'solid', showGrid: true },
    items: [
      { def: 'rug', x: 280, y: 265, w: 300, h: 200, rot: 0, color: '#7E6450' },
      { def: 'sofa', x: 280, y: 105, w: 230, h: 95, rot: 0, color: '#6F9D7B' },
      { def: 'coffee-table', x: 280, y: 250, w: 130, h: 70, rot: 0, color: '#8A6A4F' },
      { def: 'vase', x: 280, y: 250, w: 34, h: 34, rot: 0, color: '#B5E48C' },
      { def: 'tv-unit', x: 280, y: 408, w: 190, h: 48, rot: 0, color: '#4E5C55' },
      { def: 'armchair', x: 95, y: 250, w: 92, h: 92, rot: 90, color: '#8FB58C' },
      { def: 'armchair', x: 465, y: 250, w: 92, h: 92, rot: -90, color: '#8FB58C' },
      { def: 'plant', x: 512, y: 62, w: 60, h: 60, rot: 0, color: '#6F9D7B' },
      { def: 'floor-lamp', x: 48, y: 88, w: 46, h: 46, rot: 0, color: '#E6B86A' },
      { def: 'bookshelf', x: 62, y: 408, w: 105, h: 38, rot: 0, color: '#7A5C43' }
    ]
  },
  {
    id: 'minimal-bedroom', name: 'Minimalist Bedroom',
    description: 'Calm neutrals, a low profile bed and uncluttered storage.',
    tags: ['Bedroom', 'Minimal', 'Calm'],
    room: { name: 'Minimalist Bedroom', width: 420, height: 400, shape: 'rectangular',
            wallColor: '#2A332E', floorColor: '#B99A78', floorPattern: 'oak', wallTexture: 'solid', showGrid: true },
    items: [
      { def: 'bed', x: 210, y: 128, w: 175, h: 212, rot: 0, color: '#B7C2C9' },
      { def: 'bedside-table', x: 88, y: 62, w: 52, h: 46, rot: 0, color: '#8A6A4F' },
      { def: 'bedside-table', x: 332, y: 62, w: 52, h: 46, rot: 0, color: '#8A6A4F' },
      { def: 'floor-lamp', x: 58, y: 130, w: 46, h: 46, rot: 0, color: '#E6B86A' },
      { def: 'rug', x: 210, y: 300, w: 150, h: 86, rot: 0, color: '#C9BBA8' },
      { def: 'wardrobe', x: 210, y: 366, w: 200, h: 60, rot: 0, color: '#6B7A72' },
      { def: 'plant', x: 374, y: 330, w: 56, h: 56, rot: 0, color: '#6F9D7B' }
    ]
  },
  {
    id: 'luxury-bedroom', name: 'Luxury Bedroom',
    description: 'Upholstered statement bed, dressing area and reading corner.',
    tags: ['Bedroom', 'Luxury', 'Suite'],
    room: { name: 'Luxury Bedroom', width: 520, height: 460, shape: 'rectangular',
            wallColor: '#1F2A26', floorColor: '#4A3B30', floorPattern: 'walnut', wallTexture: 'panel', showGrid: true },
    items: [
      { def: 'rug', x: 260, y: 340, w: 250, h: 170, rot: 0, color: '#6E5A4C' },
      { def: 'bed', x: 260, y: 140, w: 195, h: 226, rot: 0, color: '#8E9EA8' },
      { def: 'bedside-table', x: 122, y: 72, w: 56, h: 50, rot: 0, color: '#6B4F3A' },
      { def: 'bedside-table', x: 398, y: 72, w: 56, h: 50, rot: 0, color: '#6B4F3A' },
      { def: 'floor-lamp', x: 74, y: 150, w: 46, h: 46, rot: 0, color: '#E6B86A' },
      { def: 'armchair', x: 448, y: 348, w: 92, h: 92, rot: -90, color: '#7E8F86' },
      { def: 'dressing-table', x: 78, y: 400, w: 132, h: 54, rot: 0, color: '#6B4F3A' },
      { def: 'wardrobe', x: 280, y: 420, w: 250, h: 62, rot: 0, color: '#4E5C55' },
      { def: 'plant', x: 480, y: 70, w: 60, h: 60, rot: 0, color: '#5F8A6B' },
      { def: 'vase', x: 260, y: 262, w: 34, h: 34, rot: 0, color: '#B5E48C' }
    ]
  },
  {
    id: 'scandi-living', name: 'Scandinavian Living Room',
    description: 'Light oak, soft textiles and plenty of natural light.',
    tags: ['Living', 'Scandi', 'Bright'],
    room: { name: 'Scandinavian Living Room', width: 540, height: 420, shape: 'rectangular',
            wallColor: '#D9DED6', floorColor: '#D3B58E', floorPattern: 'oak', wallTexture: 'solid', showGrid: true },
    items: [
      { def: 'sofa', x: 270, y: 98, w: 240, h: 96, rot: 0, color: '#A8B8AE' },
      { def: 'rug', x: 270, y: 258, w: 300, h: 190, rot: 0, color: '#CFC3B2' },
      { def: 'coffee-table', x: 270, y: 258, w: 140, h: 74, rot: 0, color: '#B08A5E' },
      { def: 'armchair', x: 88, y: 232, w: 92, h: 92, rot: 90, color: '#8FB58C' },
      { def: 'floor-lamp', x: 58, y: 82, w: 46, h: 46, rot: 0, color: '#E6B86A' },
      { def: 'bookshelf', x: 62, y: 388, w: 115, h: 38, rot: 0, color: '#B08A5E' },
      { def: 'tv-unit', x: 270, y: 388, w: 180, h: 46, rot: 0, color: '#9AA69D' },
      { def: 'plant', x: 496, y: 372, w: 58, h: 58, rot: 0, color: '#6F9D7B' },
      { def: 'wall-art', x: 270, y: 24, w: 130, h: 18, rot: 0, color: '#6F9D7B' }
    ]
  },
  {
    id: 'contemporary-dining', name: 'Contemporary Dining Room',
    description: 'Six-seat table, sculptural lighting and a clean sideboard.',
    tags: ['Dining', 'Contemporary', 'Hosting'],
    room: { name: 'Contemporary Dining Room', width: 470, height: 430, shape: 'rectangular',
            wallColor: '#232D29', floorColor: '#8A6A4F', floorPattern: 'marble', wallTexture: 'solid', showGrid: true },
    items: [
      { def: 'rug', x: 235, y: 205, w: 260, h: 170, rot: 0, color: '#7E6450' },
      { def: 'dining-table', x: 235, y: 205, w: 190, h: 108, rot: 0, color: '#6B4F3A' },
      { def: 'vase', x: 235, y: 205, w: 36, h: 36, rot: 0, color: '#B5E48C' },
      { def: 'dining-chair', x: 235, y: 128, w: 52, h: 56, rot: 180, color: '#8A6A4F' },
      { def: 'dining-chair', x: 235, y: 284, w: 52, h: 56, rot: 0, color: '#8A6A4F' },
      { def: 'dining-chair', x: 118, y: 205, w: 52, h: 56, rot: 90, color: '#8A6A4F' },
      { def: 'dining-chair', x: 352, y: 205, w: 52, h: 56, rot: -90, color: '#8A6A4F' },
      { def: 'sideboard', x: 235, y: 392, w: 170, h: 46, rot: 0, color: '#5A6B63' },
      { def: 'plant', x: 420, y: 62, w: 58, h: 58, rot: 0, color: '#6F9D7B' },
      { def: 'floor-lamp', x: 48, y: 62, w: 46, h: 46, rot: 0, color: '#E6B86A' }
    ]
  },
  {
    id: 'small-apartment', name: 'Small Apartment',
    description: 'A compact studio layout that keeps every zone usable.',
    tags: ['Studio', 'Compact', 'Smart'],
    room: { name: 'Small Apartment', width: 390, height: 350, shape: 'rectangular',
            wallColor: '#2A332E', floorColor: '#C4A57E', floorPattern: 'oak', wallTexture: 'solid', showGrid: true },
    items: [
      { def: 'bed', x: 98, y: 108, w: 148, h: 192, rot: 0, color: '#9FAEB6' },
      { def: 'bedside-table', x: 196, y: 44, w: 48, h: 44, rot: 0, color: '#8A6A4F' },
      { def: 'sofa', x: 258, y: 296, w: 176, h: 82, rot: 0, color: '#6F9D7B' },
      { def: 'coffee-table', x: 262, y: 200, w: 92, h: 52, rot: 0, color: '#B08A5E' },
      { def: 'tv-unit', x: 262, y: 44, w: 132, h: 42, rot: 0, color: '#4E5C55' },
      { def: 'rug', x: 258, y: 226, w: 150, h: 96, rot: 0, color: '#CFC3B2' },
      { def: 'plant', x: 352, y: 130, w: 52, h: 52, rot: 0, color: '#6F9D7B' },
      { def: 'floor-lamp', x: 200, y: 306, w: 42, h: 42, rot: 0, color: '#E6B86A' }
    ]
  },
  {
    id: 'home-office', name: 'Home Office',
    description: 'A focused work corner with storage and a reading nook.',
    tags: ['Office', 'Focus', 'Compact'],
    room: { name: 'Home Office', width: 370, height: 330, shape: 'rectangular',
            wallColor: '#242E2A', floorColor: '#6B5442', floorPattern: 'walnut', wallTexture: 'solid', showGrid: true },
    items: [
      { def: 'desk', x: 176, y: 92, w: 158, h: 78, rot: 0, color: '#7A5C43' },
      { def: 'office-chair', x: 176, y: 168, w: 58, h: 58, rot: 180, color: '#4E5C55' },
      { def: 'bookshelf', x: 176, y: 300, w: 120, h: 40, rot: 0, color: '#7A5C43' },
      { def: 'floor-lamp', x: 42, y: 44, w: 46, h: 46, rot: 0, color: '#E6B86A' },
      { def: 'plant', x: 326, y: 52, w: 54, h: 54, rot: 0, color: '#6F9D7B' },
      { def: 'armchair', x: 300, y: 258, w: 88, h: 88, rot: -90, color: '#8FB58C' },
      { def: 'rug', x: 176, y: 210, w: 160, h: 96, rot: 0, color: '#8C6F5A' }
    ]
  },
  {
    id: 'reading-nook', name: 'Cosy Reading Nook',
    description: 'A warm corner built around one very good armchair.',
    tags: ['Lounge', 'Cosy', 'Accent'],
    room: { name: 'Cosy Reading Nook', width: 320, height: 300, shape: 'square',
            wallColor: '#2B2320', floorColor: '#5C4433', floorPattern: 'walnut', wallTexture: 'plaster', showGrid: true },
    items: [
      { def: 'rug', x: 160, y: 190, w: 210, h: 150, rot: 0, color: '#8C6F5A' },
      { def: 'armchair', x: 160, y: 92, w: 96, h: 96, rot: 0, color: '#8FB58C' },
      { def: 'floor-lamp', x: 62, y: 76, w: 46, h: 46, rot: 0, color: '#E6B86A' },
      { def: 'bookshelf', x: 62, y: 262, w: 110, h: 38, rot: 0, color: '#7A5C43' },
      { def: 'ottoman', x: 160, y: 200, w: 74, h: 64, rot: 0, color: '#B98A6A' },
      { def: 'plant', x: 262, y: 244, w: 56, h: 56, rot: 0, color: '#6F9D7B' },
      { def: 'wall-art', x: 160, y: 26, w: 120, h: 17, rot: 0, color: '#B5E48C' }
    ]
  }
];

/* 'sideboard' appears in the dining template — define it as a furniture variant
   so templates can never reference a missing definition. */
if (!RC_FURNITURE_MAP['sideboard']) {
  var _sideboard = { id: 'sideboard', name: 'Sideboard', category: 'living', w: 170, h: 48,
    color: '#5A6B63', icon: 'table',
    svg: '<rect x="2" y="6" width="96" height="88" rx="5" fill="var(--fill)"/>' +
         '<rect x="9" y="13" width="39" height="74" rx="3" fill="var(--fill-2)"/>' +
         '<rect x="52" y="13" width="39" height="74" rx="3" fill="var(--fill-2)"/>' +
         '<circle cx="44" cy="50" r="2.4" fill="var(--fill-3)"/>' +
         '<circle cx="56" cy="50" r="2.4" fill="var(--fill-3)"/>' };
  RC_FURNITURE.push(_sideboard);
  RC_FURNITURE_MAP['sideboard'] = _sideboard;
}

/* ==========================================================================
   4. IDS + SMALL HELPERS
   ========================================================================== */
var rcIdCounter = 0;
function rcNewId(prefix) {
  rcIdCounter++;
  return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + rcIdCounter.toString(36) +
         Math.floor(Math.random() * 1296).toString(36);
}
function rcClamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function rcRound(v, step) { return Math.round(v / step) * step; }
function rcEscape(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ==========================================================================
   5. ROOM RENDERER
   Pure function: (state) -> SVG markup. Used by the editor canvas, the
   dashboard previews and the PNG export, so every view stays in sync.
   ========================================================================== */
var RCRender = (function () {
  var uidCounter = 0;
  var WALL_T = 12;               /* wall thickness in centimetres */

  var FLOOR_PATTERNS = [
    { id: 'solid',       name: 'Solid' },
    { id: 'wood',        name: 'Wooden Planks' },
    { id: 'oak',         name: 'Light Oak' },
    { id: 'walnut',      name: 'Dark Walnut' },
    { id: 'marble',      name: 'Marble' },
    { id: 'concrete',    name: 'Concrete' },
    { id: 'tiles',       name: 'Tiles' },
    { id: 'herringbone', name: 'Herringbone' }
  ];

  var WALL_TEXTURES = [
    { id: 'solid',    name: 'Solid' },
    { id: 'gradient', name: 'Gradient' },
    { id: 'plaster',  name: 'Plaster' },
    { id: 'panel',    name: 'Panelled' },
    { id: 'brick',    name: 'Brick' }
  ];

  function parseHex(hex) {
    var s = String(hex || '#000000').replace('#', '').trim();
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var n = parseInt(s, 16);
    if (isNaN(n)) return { r: 120, g: 120, b: 120 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function toHex(c) {
    function h(v) { v = rcClamp(Math.round(v), 0, 255); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + h(c.r) + h(c.g) + h(c.b);
  }
  /* amt > 0 lightens toward white, amt < 0 darkens toward black */
  function shade(hex, amt) {
    var c = parseHex(hex);
    if (amt >= 0) {
      c.r += (255 - c.r) * amt; c.g += (255 - c.g) * amt; c.b += (255 - c.b) * amt;
    } else {
      c.r *= (1 + amt); c.g *= (1 + amt); c.b *= (1 + amt);
    }
    return toHex(c);
  }
  function alpha(hex, a) {
    var c = parseHex(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + a + ')';
  }
  /* Perceived luminance — used to pick readable label colours. */
  function luminance(hex) {
    var c = parseHex(hex);
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  }

  /* ------------------------------ patterns ------------------------------ */
  function floorPatternDef(uid, pattern, color) {
    var id = uid + '-floor';
    var dark = alpha(shade(color, -0.7), 0.34);
    var light = alpha(shade(color, 0.75), 0.24);
    var inner = '';

    if (pattern === 'wood') {
      inner = '<pattern id="' + id + '" width="72" height="26" patternUnits="userSpaceOnUse">' +
        '<rect width="72" height="26" fill="' + color + '"/>' +
        '<path d="M0 25.5H72" stroke="' + dark + '" stroke-width="1.1"/>' +
        '<path d="M36 0V13" stroke="' + dark + '" stroke-width="1.1"/>' +
        '<path d="M0 13H72" stroke="' + light + '" stroke-width="0.8"/>' +
        '</pattern>';
    } else if (pattern === 'oak') {
      inner = '<pattern id="' + id + '" width="26" height="72" patternUnits="userSpaceOnUse">' +
        '<rect width="26" height="72" fill="' + color + '"/>' +
        '<path d="M25.5 0V72" stroke="' + dark + '" stroke-width="1.1"/>' +
        '<path d="M0 36H13" stroke="' + dark + '" stroke-width="1.1"/>' +
        '<path d="M13 0V72" stroke="' + light + '" stroke-width="0.8"/>' +
        '</pattern>';
    } else if (pattern === 'walnut') {
      inner = '<pattern id="' + id + '" width="92" height="22" patternUnits="userSpaceOnUse">' +
        '<rect width="92" height="22" fill="' + color + '"/>' +
        '<path d="M0 21.4H92" stroke="' + dark + '" stroke-width="1.3"/>' +
        '<path d="M46 0V11" stroke="' + dark + '" stroke-width="1.3"/>' +
        '<path d="M6 6q10 3 20 0t20 0" fill="none" stroke="' + light + '" stroke-width="0.9"/>' +
        '<path d="M52 17q10 3 20 0t20 0" fill="none" stroke="' + light + '" stroke-width="0.9"/>' +
        '</pattern>';
    } else if (pattern === 'marble') {
      inner = '<pattern id="' + id + '" width="220" height="220" patternUnits="userSpaceOnUse">' +
        '<rect width="220" height="220" fill="' + color + '"/>' +
        '<path d="M-20 150 C40 120 60 60 120 40 S200 30 250 0" fill="none" stroke="' + alpha(shade(color, -0.6), .22) + '" stroke-width="6"/>' +
        '<path d="M-20 90 C50 70 90 130 160 110 S220 90 260 130" fill="none" stroke="' + light + '" stroke-width="3"/>' +
        '<path d="M0 210 C60 190 110 210 170 185 S230 170 260 190" fill="none" stroke="' + alpha(shade(color, -0.6), .16) + '" stroke-width="9"/>' +
        '<path d="M40 0 C60 40 30 80 60 120" fill="none" stroke="' + light + '" stroke-width="2"/>' +
        '</pattern>';
    } else if (pattern === 'concrete') {
      var dots = '';
      for (var i = 0; i < 26; i++) {
        var x = (i * 37) % 60, y = (i * 53) % 60, r = 0.7 + (i % 3) * 0.5;
        dots += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (i % 2 ? light : dark) + '"/>';
      }
      inner = '<pattern id="' + id + '" width="60" height="60" patternUnits="userSpaceOnUse">' +
        '<rect width="60" height="60" fill="' + color + '"/>' + dots + '</pattern>';
    } else if (pattern === 'tiles') {
      inner = '<pattern id="' + id + '" width="56" height="56" patternUnits="userSpaceOnUse">' +
        '<rect width="56" height="56" fill="' + color + '"/>' +
        '<path d="M0 55.4H56M55.4 0V56" stroke="' + alpha(shade(color, -0.7), .5) + '" stroke-width="1.6"/>' +
        '<path d="M0 0.8H56M0.8 0V56" stroke="' + light + '" stroke-width="1"/>' +
        '</pattern>';
    } else if (pattern === 'herringbone') {
      inner = '<pattern id="' + id + '" width="64" height="64" patternUnits="userSpaceOnUse">' +
        '<rect width="64" height="64" fill="' + color + '"/>' +
        '<path d="M0 64 L32 32 L0 0" fill="none" stroke="' + dark + '" stroke-width="1.4"/>' +
        '<path d="M64 64 L32 32 L64 0" fill="none" stroke="' + dark + '" stroke-width="1.4"/>' +
        '<path d="M32 32 L64 64" fill="none" stroke="' + light + '" stroke-width="0.9"/>' +
        '<path d="M32 32 L0 0" fill="none" stroke="' + light + '" stroke-width="0.9"/>' +
        '</pattern>';
    }
    return inner;
  }

  function wallTextureDef(uid, texture, color) {
    var id = uid + '-wall';
    var dark = alpha(shade(color, -0.7), 0.3);
    var light = alpha(shade(color, 0.8), 0.16);
    if (texture === 'gradient') {
      return '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + shade(color, 0.16) + '"/>' +
        '<stop offset="1" stop-color="' + shade(color, -0.34) + '"/></linearGradient>';
    }
    if (texture === 'plaster') {
      var dots = '';
      for (var i = 0; i < 40; i++) {
        var x = (i * 29) % 44, y = (i * 41) % 44;
        dots += '<circle cx="' + x + '" cy="' + y + '" r="0.9" fill="' + (i % 2 ? light : dark) + '"/>';
      }
      return '<pattern id="' + id + '" width="44" height="44" patternUnits="userSpaceOnUse">' +
        '<rect width="44" height="44" fill="' + color + '"/>' + dots + '</pattern>';
    }
    if (texture === 'panel') {
      return '<pattern id="' + id + '" width="46" height="200" patternUnits="userSpaceOnUse">' +
        '<rect width="46" height="200" fill="' + color + '"/>' +
        '<path d="M45 0V200" stroke="' + dark + '" stroke-width="2"/>' +
        '<path d="M2 0V200" stroke="' + light + '" stroke-width="1.4"/>' +
        '</pattern>';
    }
    if (texture === 'brick') {
      return '<pattern id="' + id + '" width="48" height="26" patternUnits="userSpaceOnUse">' +
        '<rect width="48" height="26" fill="' + color + '"/>' +
        '<path d="M0 25H48M24 0V13M0 13H48" stroke="' + dark + '" stroke-width="1.4"/>' +
        '<path d="M0 0.7H48" stroke="' + light + '" stroke-width="0.8"/>' +
        '</pattern>';
    }
    return '';
  }

  function gridDef(uid, room) {
    var step = 25;
    if (room.width > 700 || room.height > 700) step = 50;
    return '<pattern id="' + uid + '-grid" width="' + step + '" height="' + step + '" patternUnits="userSpaceOnUse">' +
      '<path d="M' + step + ' 0V' + step + 'H0" fill="none" stroke="rgba(181,228,140,.22)" stroke-width="0.8"/>' +
      '<path d="M0 0h' + step + 'v' + step + '" fill="none" stroke="rgba(181,228,140,.34)" stroke-width="1.1" opacity="0"/>' +
      '</pattern>';
  }

  /* ------------------------------- items -------------------------------- */
  function itemMarkup(item, uid, opts) {
    var def = rcFurniture(item.def) || { name: item.def, svg: '', w: 100, h: 100, color: '#6F9D7B' };
    var w = Math.max(10, +item.w || def.w);
    var h = Math.max(10, +item.h || def.h);
    var rot = +item.rot || 0;
    var col = item.color || def.color || '#6F9D7B';
    var tf = 'translate(' + (+item.x) + ' ' + (+item.y) + ') rotate(' + rot + ') scale(' +
             (w / 100) + ' ' + (h / 100) + ') translate(-50 -50)';
    /* Colour tokens are resolved to real hex values here. CSS custom properties
       are unreliable inside SVG presentation attributes, and resolving them at
       render time also means exports rasterise identically everywhere. */
    var art = String(def.svg)
      .replace(/var\(--fill-2\)/g, shade(col, -0.3))
      .replace(/var\(--fill-3\)/g, shade(col, 0.42))
      .replace(/var\(--stroke\)/g, shade(col, -0.62))
      .replace(/var\(--fill\)/g, col);
    var sel = (opts && opts.selectedId === item.id) ? ' is-selected' : '';
    var shadow = (opts && opts.shadow === false) ? '' : ' filter="url(#' + uid + '-sh)"';
    return '<g class="item-group' + sel + '" data-id="' + rcEscape(item.id) + '" data-item="1"' +
           ' transform="' + tf + '"' + shadow + '>' +
           /* invisible hit area: makes the whole footprint selectable even where
              the artwork has transparent gaps (e.g. the seat of a sofa) */
           '<rect x="0" y="0" width="100" height="100" fill="transparent"/>' + art + '</g>';
  }

  /* ------------------------------- render ------------------------------- */
  function render(svgEl, state, opts) {
    opts = opts || {};
    var room = state.room || {};
    var W = Math.max(60, +room.width || 400);
    var H = Math.max(60, +room.height || 400);
    var wallColor = room.wallColor || '#26312B';
    var floorColor = room.floorColor || '#8A6A4F';
    var floorPattern = room.floorPattern || 'solid';
    var wallTexture = room.wallTexture || 'solid';
    var uid = 'rc' + (++uidCounter);

    var items = (state.items || []).slice().sort(function (a, b) {
      return (a.z || 0) - (b.z || 0);
    });

    /* ---- defs ---- */
    var defs = '<defs>';
    defs += '<filter id="' + uid + '-sh" x="-25%" y="-25%" width="150%" height="150%">' +
            '<feDropShadow dx="0" dy="1.6" stdDeviation="2.2" flood-color="#000" flood-opacity="0.42"/>' +
            '</filter>';
    if (floorPattern !== 'solid') defs += floorPatternDef(uid, floorPattern, floorColor);
    defs += wallTextureDef(uid, wallTexture, wallColor);
    defs += gridDef(uid, room);
    defs += '</defs>';

    /* ---- room shell ---- */
    var t = WALL_T;
    var shell = '';
    /* floor */
    shell += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' +
             (floorPattern === 'solid' ? floorColor : 'url(#' + uid + '-floor)') + '"/>';
    /* soft vignette so the floor reads as a lit interior */
    shell += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + uid + '-vig)" opacity="0.5"/>';
    /* walls: a thick frame around the interior */
    shell += '<path d="M' + (-t) + ' ' + (-t) + 'H' + (W + t) + 'V' + (H + t) + 'H' + (-t) +
             'Z M0 0H' + W + 'V' + H + 'H0Z" fill="' + (wallTexture === 'solid' ? wallColor : 'url(#' + uid + '-wall)') +
             '" fill-rule="evenodd"/>';
    /* crisp inner edge */
    shell += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="none" stroke="' +
             alpha(shade(wallColor, -0.8), .85) + '" stroke-width="1.4"/>';
    /* wall highlight */
    shell += '<rect x="' + (-t) + '" y="' + (-t) + '" width="' + (W + 2 * t) + '" height="' + (H + 2 * t) +
             '" fill="none" stroke="' + alpha(shade(wallColor, 0.55), .3) + '" stroke-width="1"/>';

    defs = defs.replace('</defs>',
      '<radialGradient id="' + uid + '-vig" cx="0.5" cy="0.42" r="0.78">' +
      '<stop offset="0.55" stop-color="#000" stop-opacity="0"/>' +
      '<stop offset="1" stop-color="#000" stop-opacity="0.30"/></radialGradient></defs>');

    /* ---- grid (editor aid, excluded from export) ---- */
    var grid = '';
    if (room.showGrid !== false && opts.grid !== false) {
      grid = '<rect data-ui="grid" pointer-events="none" x="0" y="0" width="' + W + '" height="' + H +
             '" fill="url(#' + uid + '-grid)"/>' +
             '<rect data-ui="grid" pointer-events="none" x="0" y="0" width="' + W + '" height="' + H +
             '" fill="none" stroke="rgba(181,228,140,.28)" stroke-width="1.2"/>';
    }

    /* ---- items ---- */
    var body = '';
    for (var i = 0; i < items.length; i++) body += itemMarkup(items[i], uid, opts);

    /* ---- overlay (selection handles, dimensions …) ---- */
    var overlay = opts.overlayMarkup ? '<g data-ui="overlay">' + opts.overlayMarkup + '</g>' : '';

    /* ---- empty state hint inside the room ---- */
    var emptyHint = '';
    if (!items.length && opts.emptyHint) {
      emptyHint = '<g data-ui="hint" pointer-events="none" opacity="0.5">' +
        '<text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" ' +
        'font-family="Inter, sans-serif" font-size="' + (Math.max(14, W / 26)) + '" ' +
        'fill="' + alpha(shade(floorColor, 0.9), .85) + '">Your room is empty</text></g>';
    }

    svgEl.innerHTML = defs + shell + grid + body + emptyHint + overlay;
    svgEl.setAttribute('data-uid', uid);
    return { uid: uid, width: W, height: H, wallT: t };
  }

  /* Bounds of the full room including walls, plus optional padding. */
  function bounds(room, pad) {
    var W = Math.max(60, +room.width || 400);
    var H = Math.max(60, +room.height || 400);
    var p = (pad == null ? 34 : pad) + WALL_T;
    return { x: -p, y: -p, w: W + p * 2, h: H + p * 2 };
  }

  /* Compute an aspect-correct viewBox that fits the bounds into the element. */
  function fitView(el, b) {
    var rect = el.getBoundingClientRect();
    var ar = (rect.width > 0 && rect.height > 0) ? rect.width / rect.height : 1.4;
    var vw = b.w, vh = b.h;
    if (b.w / b.h > ar) vh = b.w / ar; else vw = b.h * ar;
    return { x: b.x - (vw - b.w) / 2, y: b.y - (vh - b.h) / 2, w: vw, h: vh };
  }

  return {
    WALL_T: WALL_T,
    FLOOR_PATTERNS: FLOOR_PATTERNS,
    WALL_TEXTURES: WALL_TEXTURES,
    render: render,
    itemMarkup: itemMarkup,
    bounds: bounds,
    fitView: fitView,
    shade: shade,
    alpha: alpha,
    luminance: luminance,
    floorPatternDef: floorPatternDef,
    wallTextureDef: wallTextureDef
  };
})();

/* Normalise any stored project/state into a safe, fully-populated shape. */
function rcNormalizeState(state) {
  state = state || {};
  var r = state.room || {};
  var room = {
    name: typeof r.name === 'string' && r.name.trim() ? r.name : 'Untitled Room',
    width: rcClamp(Number(r.width) || 460, 120, 1400),
    height: rcClamp(Number(r.height) || 400, 120, 1400),
    shape: r.shape === 'square' ? 'square' : 'rectangular',
    wallColor: r.wallColor || '#26312B',
    floorColor: r.floorColor || '#8A6A4F',
    floorPattern: r.floorPattern || 'solid',
    wallTexture: r.wallTexture || 'solid',
    showGrid: r.showGrid !== false
  };
  if (room.shape === 'square') room.height = room.width;
  var items = [];
  (state.items || []).forEach(function (it, i) {
    if (!it || !it.def) return;
    var def = rcFurniture(it.def);
    if (!def) return;
    items.push({
      id: it.id || rcNewId('item'),
      def: it.def,
      x: Number(it.x) || 0,
      y: Number(it.y) || 0,
      w: rcClamp(Number(it.w) || def.w, 10, 2000),
      h: rcClamp(Number(it.h) || def.h, 10, 2000),
      rot: Number(it.rot) || 0,
      color: it.color || def.color,
      z: typeof it.z === 'number' ? it.z : i,
      locked: !!it.locked
    });
  });
  return { room: room, items: items };
}

/* ==========================================================================
   6. ILLUSTRATED ROOM SCENES
   Flat vector "interior photography" used on the landing page, the dashboard
   gallery and template cards. No external images — everything is inline SVG.
   ========================================================================== */
function rcRoomScene(cfg) {
  var id = cfg.uid || cfg.id;
  var wallA = cfg.wallA, wallB = cfg.wallB, floor = cfg.floor;
  var accent = cfg.accent, soft = cfg.soft || RCRender.shade(cfg.accent, 0.55);
  var wood = cfg.wood || '#8A6A4F';
  var kind = cfg.kind;

  var s = '';
  s += '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' +
       rcEscape(cfg.title) + '">';
  s += '<defs>' +
       '<linearGradient id="' + id + '-w" x1="0" y1="0" x2="0.3" y2="1">' +
       '<stop offset="0" stop-color="' + wallA + '"/><stop offset="1" stop-color="' + wallB + '"/></linearGradient>' +
       '<linearGradient id="' + id + '-l" x1="0" y1="0" x2="0.4" y2="1">' +
       '<stop offset="0" stop-color="#FFFDF4" stop-opacity="0.92"/><stop offset="1" stop-color="' + soft +
       '" stop-opacity="0.35"/></linearGradient>' +
       '<linearGradient id="' + id + '-f" x1="0" y1="0" x2="0" y2="1">' +
       '<stop offset="0" stop-color="' + RCRender.shade(floor, 0.08) + '"/>' +
       '<stop offset="1" stop-color="' + RCRender.shade(floor, -0.34) + '"/></linearGradient>' +
       '<radialGradient id="' + id + '-gl" cx="0.5" cy="0.5" r="0.5">' +
       '<stop offset="0" stop-color="' + accent + '" stop-opacity="0.55"/>' +
       '<stop offset="1" stop-color="' + accent + '" stop-opacity="0"/></radialGradient>' +
       '</defs>';

  /* room shell */
  s += '<rect width="400" height="300" fill="url(#' + id + '-w)"/>';
  s += '<rect y="188" width="400" height="112" fill="url(#' + id + '-f)"/>';
  s += '<path d="M200 188 60 300M200 188 140 300M200 188 260 300M200 188 340 300" stroke="rgba(0,0,0,.14)" stroke-width="1"/>';
  s += '<path d="M0 188h400" stroke="rgba(0,0,0,.35)" stroke-width="2"/>';

  /* window + light */
  s += '<rect x="272" y="34" width="94" height="92" rx="6" fill="url(#' + id + '-l)"/>';
  s += '<path d="M319 34v92M272 80h94" stroke="' + RCRender.shade(wallB, -0.4) + '" stroke-width="3"/>';
  s += '<rect x="272" y="34" width="94" height="92" rx="6" fill="none" stroke="' + RCRender.shade(wallB, -0.45) + '" stroke-width="3"/>';
  s += '<path d="M272 126 200 300h150L366 126z" fill="#FFFDF4" opacity="0.07"/>';

  function art(x, y, w, h, tone) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="' +
      RCRender.shade(wallB, -0.3) + '"/>' +
      '<rect x="' + (x + 4) + '" y="' + (y + 4) + '" width="' + (w - 8) + '" height="' + (h - 8) +
      '" rx="2" fill="' + tone + '"/>' +
      '<circle cx="' + (x + w * 0.36) + '" cy="' + (y + h * 0.42) + '" r="' + (h * 0.16) + '" fill="' +
      RCRender.shade(tone, 0.45) + '" opacity=".8"/>' +
      '<path d="M' + (x + 8) + ' ' + (y + h - 8) + 'l' + (w * 0.3) + ' -' + (h * 0.36) + 'l' + (w * 0.22) + ' ' +
      (h * 0.2) + 'l' + (w * 0.2) + ' -' + (h * 0.26) + 'l' + (w * 0.22) + ' ' + (h * 0.42) + 'z" fill="' +
      RCRender.shade(tone, 0.3) + '" opacity=".7"/>';
  }
  function plantAt(x, base, scale) {
    scale = scale || 1;
    var h = 62 * scale;
    return '<g transform="translate(' + x + ' ' + base + ') scale(' + scale + ')">' +
      '<ellipse cx="0" cy="4" rx="20" ry="5" fill="rgba(0,0,0,.28)"/>' +
      '<path d="M0 2c-6-16-4-34 0-46 5 12 7 30 0 46z" fill="' + RCRender.shade(accent, -0.15) + '"/>' +
      '<path d="M0 2c-14-6-20-20-18-32 12 4 18 18 18 32z" fill="' + RCRender.shade(accent, 0.2) + '"/>' +
      '<path d="M0 2c14-6 20-20 18-32-12 4-18 18-18 32z" fill="' + RCRender.shade(accent, 0.38) + '"/>' +
      '<path d="M-11 2h22l-3 18h-16z" fill="' + wood + '"/>' +
      '<path d="M-11 2h22v4h-22z" fill="' + RCRender.shade(wood, 0.22) + '"/></g>';
  }
  function lampAt(x, base, scale) {
    scale = scale || 1;
    return '<g transform="translate(' + x + ' ' + base + ') scale(' + scale + ')">' +
      '<ellipse cx="0" cy="0" rx="14" ry="4" fill="rgba(0,0,0,.3)"/>' +
      '<path d="M0 0v-58" stroke="' + RCRender.shade(wallB, -0.5) + '" stroke-width="2.5"/>' +
      '<path d="M-16-58h32l-6-22h-20z" fill="' + RCRender.shade(accent, 0.55) + '"/>' +
      '<ellipse cx="0" cy="-58" rx="16" ry="4" fill="' + accent + '"/>' +
      '<circle cx="0" cy="-70" r="30" fill="url(#' + id + '-gl)" opacity=".8"/></g>';
  }
  function sofaAt(x, y, w, h, tone) {
    return '<g>' +
      '<ellipse cx="' + (x + w / 2) + '" cy="' + (y + h + 6) + '" rx="' + (w * 0.56) + '" ry="6" fill="rgba(0,0,0,.26)"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + (h * 0.42) + '" rx="6" fill="' +
      RCRender.shade(tone, -0.16) + '"/>' +
      '<rect x="' + (x + w * 0.03) + '" y="' + (y + h * 0.2) + '" width="' + (w * 0.94) + '" height="' + (h * 0.78) +
      '" rx="8" fill="' + tone + '"/>' +
      '<path d="M' + (x + w * 0.5) + ' ' + (y + h * 0.24) + 'v' + (h * 0.68) + '" stroke="' +
      RCRender.shade(tone, -0.28) + '" stroke-width="2"/>' +
      '<rect x="' + x + '" y="' + (y + h * 0.24) + '" width="' + (w * 0.1) + '" height="' + (h * 0.72) + '" rx="5" fill="' +
      RCRender.shade(tone, -0.1) + '"/>' +
      '<rect x="' + (x + w * 0.9) + '" y="' + (y + h * 0.24) + '" width="' + (w * 0.1) + '" height="' + (h * 0.72) +
      '" rx="5" fill="' + RCRender.shade(tone, -0.1) + '"/>' +
      '<rect x="' + (x + w * 0.1) + '" y="' + (y + h * 0.86) + '" width="' + (w * 0.8) + '" height="' + (h * 0.14) +
      '" rx="3" fill="' + RCRender.shade(wood, -0.1) + '"/></g>';
  }

  if (kind === 'living') {
    s += '<ellipse cx="185" cy="252" rx="122" ry="30" fill="' + soft + '" opacity=".55"/>';
    s += '<ellipse cx="185" cy="252" rx="100" ry="24" fill="none" stroke="' + accent + '" stroke-width="2" opacity=".35"/>';
    s += art(78, 56, 76, 54, accent);
    s += sofaAt(78, 150, 210, 62, accent);
    s += '<rect x="168" y="214" width="86" height="9" rx="4" fill="' + wood + '"/>' +
         '<path d="M176 223v14M246 223v14" stroke="' + RCRender.shade(wood, -0.4) + '" stroke-width="3"/>' +
         '<circle cx="211" cy="206" r="7" fill="' + RCRender.shade(accent, 0.6) + '"/>';
    s += lampAt(34, 240, 1.05);
    s += plantAt(352, 246, 1.1);
  } else if (kind === 'bedroom') {
    s += '<rect x="66" y="118" width="200" height="52" rx="9" fill="' + RCRender.shade(wood, -0.2) + '"/>';
    s += '<rect x="76" y="160" width="180" height="26" rx="5" fill="#EDEAE2"/>';
    s += '<rect x="76" y="170" width="180" height="62" rx="7" fill="' + RCRender.shade(accent, 0.35) + '"/>';
    s += '<rect x="76" y="170" width="180" height="16" fill="' + RCRender.shade(accent, 0.62) + '"/>';
    s += '<rect x="88" y="132" width="52" height="26" rx="7" fill="#F7F5EF"/>';
    s += '<rect x="146" y="132" width="52" height="26" rx="7" fill="#F7F5EF"/>';
    s += '<path d="M76 226v14M256 226v14" stroke="' + RCRender.shade(wood, -0.5) + '" stroke-width="5"/>';
    s += '<rect x="286" y="176" width="52" height="52" rx="6" fill="' + wood + '"/>';
    s += '<rect x="294" y="186" width="36" height="14" rx="3" fill="' + RCRender.shade(wood, 0.24) + '"/>';
    s += '<circle cx="312" cy="160" r="14" fill="' + RCRender.shade(accent, 0.62) + '"/>' +
         '<path d="M312 160v18" stroke="' + RCRender.shade(wallB, -0.5) + '" stroke-width="2.5"/>';
    s += art(120, 48, 96, 46, accent);
    s += plantAt(42, 244, 0.95);
  } else if (kind === 'dining') {
    s += '<path d="M200 8v40" stroke="' + RCRender.shade(wallB, -0.5) + '" stroke-width="2"/>';
    s += '<path d="M180 48h40l-12 26h-16z" fill="' + accent + '"/>';
    s += '<ellipse cx="200" cy="82" rx="46" ry="9" fill="' + accent + '" opacity=".22"/>';
    s += '<ellipse cx="200" cy="256" rx="120" ry="26" fill="' + soft + '" opacity=".5"/>';
    /* chairs */
    s += '<rect x="126" y="140" width="34" height="52" rx="6" fill="' + RCRender.shade(wood, -0.3) + '"/>' +
         '<rect x="240" y="140" width="34" height="52" rx="6" fill="' + RCRender.shade(wood, -0.3) + '"/>';
    s += '<rect x="104" y="196" width="30" height="54" rx="6" fill="' + RCRender.shade(wood, -0.15) + '"/>' +
         '<rect x="266" y="196" width="30" height="54" rx="6" fill="' + RCRender.shade(wood, -0.15) + '"/>';
    /* table */
    s += '<rect x="96" y="186" width="208" height="13" rx="6" fill="' + wood + '"/>';
    s += '<rect x="96" y="186" width="208" height="5" rx="2" fill="' + RCRender.shade(wood, 0.3) + '"/>';
    s += '<path d="M118 199v52M282 199v52" stroke="' + RCRender.shade(wood, -0.45) + '" stroke-width="7"/>';
    s += '<ellipse cx="200" cy="180" rx="13" ry="6" fill="' + RCRender.shade(accent, 0.6) + '"/>';
    s += '<path d="M200 180v-16" stroke="' + RCRender.shade(accent, 0.2) + '" stroke-width="3"/>';
    s += plantAt(44, 246, 1);
  } else if (kind === 'office') {
    s += art(66, 46, 84, 52, accent);
    s += '<rect x="60" y="118" width="118" height="8" rx="3" fill="' + wood + '"/>' +
         '<path d="M64 126v10M174 126v10" stroke="' + RCRender.shade(wood, -0.4) + '" stroke-width="3"/>' +
         '<rect x="70" y="106" width="10" height="14" rx="2" fill="' + accent + '"/>' +
         '<rect x="84" y="102" width="9" height="18" rx="2" fill="' + RCRender.shade(accent, 0.4) + '"/>' +
         '<rect x="97" y="108" width="11" height="12" rx="2" fill="' + RCRender.shade(accent, -0.2) + '"/>';
    /* desk */
    s += '<rect x="196" y="188" width="164" height="12" rx="5" fill="' + wood + '"/>';
    s += '<path d="M208 200v54M348 200v54" stroke="' + RCRender.shade(wood, -0.45) + '" stroke-width="6"/>';
    s += '<rect x="248" y="132" width="70" height="44" rx="4" fill="' + RCRender.shade(wallB, -0.5) + '"/>' +
         '<rect x="252" y="136" width="62" height="36" rx="2" fill="' + RCRender.shade(accent, 0.7) + '"/>' +
         '<rect x="276" y="176" width="12" height="12" fill="' + RCRender.shade(wallB, -0.5) + '"/>';
    /* chair */
    s += '<rect x="216" y="204" width="46" height="34" rx="8" fill="' + RCRender.shade(accent, -0.05) + '"/>' +
         '<rect x="222" y="166" width="34" height="40" rx="9" fill="' + RCRender.shade(accent, 0.12) + '"/>' +
         '<path d="M239 238v18" stroke="' + RCRender.shade(wallB, -0.45) + '" stroke-width="4"/>';
    s += plantAt(366, 246, 0.9);
  } else if (kind === 'studio') {
    s += '<ellipse cx="200" cy="250" rx="140" ry="30" fill="' + soft + '" opacity=".45"/>';
    s += '<rect x="36" y="118" width="120" height="30" rx="7" fill="' + RCRender.shade(wood, -0.2) + '"/>';
    s += '<rect x="44" y="146" width="104" height="20" rx="4" fill="#EDEAE2"/>';
    s += '<rect x="44" y="154" width="104" height="50" rx="6" fill="' + RCRender.shade(accent, 0.42) + '"/>';
    s += '<rect x="52" y="126" width="36" height="18" rx="5" fill="#F7F5EF"/>';
    s += art(210, 50, 74, 50, accent);
    s += sofaAt(186, 150, 168, 56, RCRender.shade(accent, -0.12));
    s += '<rect x="248" y="212" width="70" height="8" rx="3" fill="' + wood + '"/>';
    s += lampAt(28, 240, 0.95);
    s += plantAt(374, 246, 0.95);
  } else { /* luxury */
    s += '<path d="M200 4v22" stroke="' + RCRender.shade(wallB, -0.5) + '" stroke-width="2"/>';
    s += '<path d="M186 26h28l-4 10h-20z" fill="' + accent + '"/>';
    s += '<ellipse cx="200" cy="40" rx="30" ry="7" fill="' + accent + '" opacity=".18"/>';
    s += '<ellipse cx="190" cy="256" rx="132" ry="30" fill="' + soft + '" opacity=".5"/>';
    s += '<ellipse cx="190" cy="256" rx="108" ry="23" fill="none" stroke="' + accent + '" stroke-width="2" opacity=".3"/>';
    s += art(74, 60, 82, 58, accent);
    s += sofaAt(74, 152, 232, 66, accent);
    s += '<rect x="166" y="220" width="92" height="10" rx="4" fill="' + wood + '"/>' +
         '<path d="M176 230v16M248 230v16" stroke="' + RCRender.shade(wood, -0.4) + '" stroke-width="3"/>';
    s += '<ellipse cx="352" cy="150" rx="16" ry="42" fill="' + RCRender.shade(accent, 0.72) + '" opacity=".8"/>' +
         '<ellipse cx="352" cy="150" rx="16" ry="42" fill="none" stroke="' + RCRender.shade(wood, -0.1) + '" stroke-width="4"/>';
    s += lampAt(30, 244, 1.1);
    s += plantAt(316, 248, 1.15);
  }
  s += '</svg>';
  return s;
}

var RC_SCENES = [
  { id: 'sc-1', title: 'Warm Minimal', sub: 'Soft neutrals · 24 m²', tags: ['Living'],
    cfg: { id: 'sc1', wallA: '#2C3A33', wallB: '#1D2621', floor: '#C0A17C', accent: '#9CC49B', wood: '#8A6A4F', kind: 'living' } },
  { id: 'sc-2', title: 'Nordic Calm', sub: 'Light oak · 18 m²', tags: ['Bedroom'],
    cfg: { id: 'sc2', wallA: '#3A4038', wallB: '#242A25', floor: '#D3B58E', accent: '#A8B8AE', wood: '#B08A5E', kind: 'bedroom' } },
  { id: 'sc-3', title: 'Supper Club', sub: 'Moody dining · 20 m²', tags: ['Dining'],
    cfg: { id: 'sc3', wallA: '#2A2620', wallB: '#1A1714', floor: '#6B4F3A', accent: '#C9A66B', wood: '#7A5C43', kind: 'dining' } },
  { id: 'sc-4', title: 'The Studio', sub: 'Focused workspace · 14 m²', tags: ['Office'],
    cfg: { id: 'sc4', wallA: '#242E2A', wallB: '#161D1A', floor: '#7A5C43', accent: '#8FB58C', wood: '#6B4F3A', kind: 'office' } },
  { id: 'sc-5', title: 'City Compact', sub: 'Studio living · 22 m²', tags: ['Studio'],
    cfg: { id: 'sc5', wallA: '#2E3430', wallB: '#1C211E', floor: '#C4A57E', accent: '#8FB58C', wood: '#8A6A4F', kind: 'studio' } },
  { id: 'sc-6', title: 'Emerald Suite', sub: 'Statement luxury · 32 m²', tags: ['Luxury'],
    cfg: { id: 'sc6', wallA: '#1F2A26', wallB: '#131A17', floor: '#4A3B30', accent: '#B5E48C', wood: '#5A4130', kind: 'luxury' } }
];

var RC_TESTIMONIALS = [
  { quote: 'I blocked out my entire flat in an afternoon. Seeing the sofa footprint before I bought it saved me a very expensive mistake.',
    name: 'Amara Osei', role: 'Homeowner · Accra', initials: 'AO' },
  { quote: 'RoomCanvas is the fastest way I have found to pitch a layout. I drop in a template, tweak it, export a PNG and the client gets it the same day.',
    name: 'Daniel Reyes', role: 'Interior Designer · Studio Norte', initials: 'DR' },
  { quote: 'It feels like professional software without the learning curve. The measurement controls are exact, which is all I actually needed.',
    name: 'Priya Raghavan', role: 'Architecture Student · NIT', initials: 'PR' }
];

/* Ready-made palettes for the room customiser. */
var RC_PALETTES = {
  wall: [
    '#26312B', '#1F2A26', '#2E3A34', '#3A453D', '#D9DED6', '#E7E2D8',
    '#C9BBA8', '#8A9A90', '#5C6B62', '#4A3B45', '#3B3F52', '#7C5E4A'
  ],
  floor: [
    '#8A6A4F', '#6B4F3A', '#4A3B30', '#B08A5E', '#D3B58E', '#C9BBA8',
    '#E3DDD2', '#8C8C86', '#5E6260', '#3F4442', '#A88C6E', '#7E6450'
  ],
  furniture: [
    '#B5E48C', '#6F9D7B', '#8FB58C', '#4E5C55', '#2F3B36',
    '#8A6A4F', '#B08A5E', '#6B4F3A', '#C9BBA8', '#E7E2D8',
    '#8E9EA8', '#A8B8C0', '#E6B86A', '#E87575', '#B98A6A', '#5A6B63'
  ]
};
