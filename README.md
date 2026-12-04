# RoomCanvas — Your Personal Space Designer

RoomCanvas is a premium-feeling, **2D interior design studio** that runs entirely in the
browser. Plan a room to the centimetre, drag in furniture, restyle walls and floors, save
your work locally and export a crisp PNG or print-ready plan.

Built with **plain HTML5, CSS3 and vanilla JavaScript** — no frameworks, no build step,
no backend. Icons are an inline SVG sprite and every illustration is vector art drawn in
code, so the whole app works offline once loaded (only Google Fonts is fetched remotely).

---

## Quick start

No installation, no server required.

1. Open `index.html` in any modern browser (Chrome, Edge, Firefox or Safari).

That is it. Everything else is reached through the UI:

| Page | Purpose |
| --- | --- |
| `index.html` | Marketing landing page — features, how it works, gallery, reviews |
| `dashboard.html` | Your workspace — saved projects, creation flow, templates, inspiration, settings |
| `editor.html` | The design studio — canvas, furniture library, inspector, export |

> Opening the files directly from disk (`file://`) works. If your browser restricts local
> storage on `file://`, serve the folder instead — for example `npx serve .` or
> `python -m http.server` — and open `http://localhost:<port>/`.

The editor can also be opened directly with a query string:

- `editor.html?id=<projectId>` — open a saved design
- `editor.html?template=<templateId>` — start from a template

---

## Features

### The studio (`editor.html`)
- **Single SVG canvas** with a live measurement grid and a centimetre ruler.
- **22 furniture & decor pieces** across five categories (Living, Bedroom, Dining,
  Home Office, Decoration), each drawn as editable vector art.
- **Full object editing** — add (drag & drop or click), move, resize by drag handles or by
  typing exact numbers, rotate (slider, ±45°/90° buttons, or the quick toolbar),
  recolour (palette swatches + colour picker), duplicate, delete, lock, and reorder layers.
- **Room customisation** — name, width/height in cm, rectangular or square shape, wall
  colour, wall texture (5 options), floor colour, floor pattern (8 options) and grid toggle.
- **Undo / redo** with a snapshot history (up to 60 steps) plus a **Before & after compare**
  modal with a reveal slider.
- **Zoom & pan** — scroll to zoom, space-drag or middle-drag to pan, one-click fit-to-screen.
- **Snap-to-grid** (5 cm) and arrow-key nudging.
- **Preview mode** — hides all editing chrome to show the finished room.
- **Export to PNG** (rasterised in-browser, no libraries) and a **print** stylesheet.
- **Auto-save** to LocalStorage, plus manual save, with a live save-state indicator.

### The workspace (`dashboard.html`)
- **Overview** — greeting, at-a-glance stats, recent designs, quick actions and activity feed.
- **My Projects** — search, sort, open, rename, duplicate and delete saved designs, each with
  a live SVG thumbnail.
- **Create New** — set dimensions, shape, floor pattern, wall texture and colours with a
  live preview before you enter the studio.
- **Templates** — 8 furnished starting rooms, filterable by tag, with a preview modal.
- **Inspiration** — 6 illustrated room scenes and 6 colour stories.
- **Settings** — default room, grid/snap preferences, theme, storage usage, JSON backup
  export/import, and data reset.

### Global
- **Midnight Emerald** dark theme by default, with an opt-in light theme.
- Custom inline **SVG icon sprite** (no icon CDN).
- Toasts, modals, confirm/prompt dialogs, tooltips, empty states and scroll reveals.
- Responsive from wide desktop down to mobile, with slide-in panels and a bottom status bar.

---

## Keyboard shortcuts (studio)

| Shortcut | Action |
| --- | --- |
| `Ctrl` + `Z` | Undo |
| `Ctrl` + `Y` / `Ctrl` + `Shift` + `Z` | Redo |
| `Ctrl` + `D` | Duplicate selection |
| `Ctrl` + `S` | Save |
| `Delete` / `Backspace` | Delete selection |
| Arrow keys | Nudge 1 cm (`Shift` for 10 cm) |
| `Ctrl` + `0` | Fit room to screen |
| `G` | Toggle grid |
| `Esc` | Deselect / exit preview |
| `Space` + drag | Pan the canvas |

---

## Project structure

```
RoomCanvas/
├─ index.html                Landing page
├─ dashboard.html            Workspace (SPA with hash routing)
├─ editor.html               Design studio
├─ styles/
│  ├─ global.css             Design tokens, reset, shared components
│  ├─ landing.css            Landing page
│  ├─ dashboard.css          Workspace shell
│  └─ editor.css             Studio layout
├─ js/
│  ├─ components.js          Icon sprite, furniture library, templates,
│  │                         scenes, palettes and the SVG room renderer
│  ├─ storage.js             RCStorage — LocalStorage persistence layer
│  ├─ app.js                 RC — shared UI helpers (theme, toasts, modals…)
│  ├─ editor.js              Studio logic
│  └─ dashboard.js           Workspace logic
├─ assets/images/
│  ├─ favicon.svg
│  └─ logo.svg
└─ README.md
```

### How the rendering works
All furniture is drawn inside a normalised `0..100` box and the renderer scales it to the
real dimensions, so one illustration serves every size. A single pure function,
`RCRender.render(svgEl, state, opts)`, draws a room and is reused by the editor canvas,
the dashboard thumbnails and the PNG export — guaranteeing they always match.

---

## Data & privacy

Everything you create is stored in **your own browser's LocalStorage** under the key
`roomcanvas.store.v1`. There is **no cloud sync, no account and no server** — designs do
not leave the device. Clearing your browser data, or using *Erase all data* in Settings,
will remove them permanently, so keep a JSON backup if a design matters to you.

---

## Known limitations

- **Local only** — data lives in one browser on one device; there is no sync between them.
- **2D only** — this is a top-down plan view, not a 3D walkthrough.
- **PNG export** is limited by the browser's canvas size; extremely large rooms may export
  at a reduced scale.
- **Google Fonts** is the only external request; if it is blocked the app falls back to
  system serif/sans fonts and still works.
- Undo history is capped at 60 steps and is not persisted across page reloads.

---

## Tech notes

- No React/Vue/Angular, no Tailwind/Bootstrap, no bundler.
- All icons are an inline `<symbol>` sprite; all imagery is inline SVG.
- PNG export clones the canvas SVG, strips editor-only UI layers, serialises it to a data
  URL and rasterises it through an off-screen canvas — no `html2canvas` or similar.
