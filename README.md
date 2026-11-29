# Ticket Card Studio

A dark-mode, print-ready design studio for creating custom music trading cards, concert ticket cards, album cards, and visiting cards in the browser — complete with interactive SVG layout rendering, mirrored duplex card backs, multi-stop theme gradients, online music lookup, batch import, and 300 dpi PDF / SVG / PNG / cutter-template exports.

---

## Workspaces & Screenshots

### Sheet Editor
Three-zone workspace featuring a collapsible tool rail & contextual drawer, live zoomable multi-page sheet canvas, single/multi-card property inspector, full undo/redo history, and IndexedDB autosave.

![Sheet Editor workspace](docs/screenshots/sheet-editor.png)

### Single Card Editor & Clickable Card Back Modal
- **Edit Card Modal (`#pv`)**: Dedicated live card preview with tabbed editing (**Content**, **Style**, **Advanced**), instant control search, visual theme/border/stamp/pattern pickers, direct photo pan/zoom, and interactive draggable/rotatable stamp handles.
- **Edit Card Back Modal (`#pvb`)**: Click any mirrored card back directly on the back sheet to customize solid fills, custom multi-stop gradients (linear, radial, diagonal, wave, top/bottom glow), background paper patterns, back border styles & colours, and centered rotatable stamps with ink fill and wear controls.

![Single Card Editor modal](docs/screenshots/card-editor-modal.png)

![Card Back Editor modal](docs/screenshots/card-back-editor.png)

### Theme Studio
Design library & live preview inspector organizing built-in presets (**Light & Paper**, **Dark & Neon**, **Light Gradients**, **Dark Gradients**) and custom saved themes, with interactive multi-stop gradient sliders, color pickers, and JSON import/export.

![Theme Studio workspace](docs/screenshots/theme-studio.png)

### Band Lookup & Album Lookup
Integrated music discovery workspaces sharing a collapsible left search panel, popular search chips, multi-provider API ranking/filtering, release-type & metadata filter bars, structured metadata tags, missing-artwork placeholders, live Album Card SVG/PNG export, and one-click transfer into your sheet.

![Band Lookup workspace](docs/screenshots/band-lookup.png)

![Album Lookup workspace](docs/screenshots/album-lookup.png)

### Bulk Upload & Batch Importer
Drop up to 300 local image files at once or parse batch image URLs, CSV, or JSON rows into editable staging cards before appending to or replacing the active print sheet.

![Bulk Upload workspace](docs/screenshots/bulk-upload.png)

---

## Features

- **Card Formats & Print Layouts**: Supports Ticket (`60 × 84 mm`), Poker (`63.5 × 88.9 mm`), Credit (`54 × 85.6 mm`), Mini (`45 × 64 mm`), Tarot (`70 × 120 mm`), and Visiting Cards (`85 × 55 mm`, `89 × 51 mm`, `90 × 50 mm`) in landscape or portrait on A4 or US Letter sheets.
- **Typography, Badges & Artwork**: Independent Genre and Origin lines, `EST. YYYY` badge styles, tear-line & notch options, corner mounting styles (tapes, photo corners), corner hardware (bolts, pins, staples, rivets), NFC badge toggles with streaming platform marks, and per-card photo crop/zoom/filter overrides.
- **Background-Scoped Paper Patterns & Surface Wear**: Apply subtle SVG surface patterns (**Wave**, **Halftone**, **Hatching**, **Crosshatch**, **Linen**, **Diagonal Stripes**, **Grid**, **Herringbone**) cleanly onto card backgrounds without affecting photos, borders, stamps, or text, plus adjustable paper grain, edge vignette, and scuffs.
- **Interactive Gradient Sliders**: Add up to 4 colour stops, drag stop pins, adjust color midpoints with diamond handles, or pick gradient style, angle, and spread in both Theme Studio and Card Back Editor.
- **Exports & Print Pipeline**: Export 300 dpi print PDFs, trigger clean browser print sheets (`@media print`), download per-page vector SVGs or PNGs, and generate red/blue Silhouette & Cricut cutter template SVGs with registration marks, bleed, and corner radius controls.
- **Persistence, History & Accessibility**: Automatic local persistence via IndexedDB (`ticket-studio`), 100-step undo/redo (`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`), keyboard modal navigation (`ArrowLeft` / `ArrowRight` / `Escape`), and visible keyboard focus outlines.

---

## Getting Started

Ticket Card Studio runs as static ES modules and requires an HTTP server (opening `index.html` via `file://` will block module imports).

### Windows quick launch

```bat
run-ticket-studio.bat
```

### Python HTTP server (macOS / Linux / Windows)

```bash
python serve/serve.py 8000
```

Then open [http://127.0.0.1:8000](http://127.0.0.1:8000).

---

## Running Tests

Unit test suites live under `tests/*.test.mjs` and run with Node.js:

```powershell
Get-ChildItem tests\*.test.mjs | ForEach-Object { node $_.FullName }
```

Or on POSIX shells:

```bash
for f in tests/*.test.mjs; do node "$f" || exit 1; done
```

---

## Project Structure

```text
ticket-studio/
├── index.html                    # Sheet Editor workspace & card/back modals
├── theme-studio.html             # Theme Studio design library & inspector
├── bulk-import.html              # Bulk Upload & URL/CSV/JSON importer
├── band-lookup.html              # Online Band Lookup workspace
├── album-lookup.html             # Standalone Album Card Maker & Lookup
├── css/
│   ├── tokens.css                # Shared V2 colour, radius, spacing & control tokens
│   └── app.css                   # Responsive workspace, modal & print styles
├── js/
│   ├── app.js                    # Sheet Editor controller, modals & inspector
│   ├── svg-engine.js             # Deterministic SVG front/back/template renderer
│   ├── themes.js                 # Built-in themes, custom theme & gradient state
│   ├── theme-studio.js           # Theme Studio UI & gallery controller
│   ├── storage.js                # Defaults & IndexedDB/localStorage persistence
│   ├── export.js                 # PDF, SVG, PNG & cut-template export helpers
│   ├── bulk-import.js            # Batch file, URL, CSV & JSON staging controller
│   ├── band-lookup.js            # Band Lookup UI & filter controller
│   ├── band-lookup-providers.mjs # MusicBrainz, TheAudioDB, iTunes & Wikipedia APIs
│   ├── album-lookup.js           # Album Lookup UI & live card preview controller
│   ├── album-lookup-providers.mjs# Album search, filtering & Cover Art Archive APIs
│   └── ...                       # Borders, stamps, corners, QR, history, search, icons
├── tests/                        # Node.js unit test suites (*.test.mjs)
├── docs/screenshots/             # Workspace screenshots for documentation
├── saves/                        # Local JSON project save repository (*.json ignored)
├── serve/
│   ├── serve.py                  # Local development HTTP server
│   └── saves_routes.py           # /api/saves JSON repository routes
└── run-ticket-studio.bat         # Windows one-click server launcher
```
