# CLAUDE.md

## Session rules
- Work on dedicated feature branches (`feature/<topic>`). Never commit directly to `main` or stale phase branches such as `ui-overhaul`.
- If the working tree has unexpected edits before a task, confirm with the owner before touching or discarding them.
- Keep `CLAUDE.md` current when major features or workflow rules change.
- Work cleanly and verify changes against both Node unit tests (`tests/*.test.mjs`, Python `tests/` when applicable) and live browser checks via headless Chromium CDP.
- Make small, focused commits with clear commit messages, one concern at a time.
- No new frameworks, bundlers, or runtime CDN dependencies.
- Keep the visual identity: dark UI, orange accent, uppercase section headers, and existing card art. Do not redesign existing cards.
- If an implementation choice could affect saved data or exports, confirm options clearly before changing behavior.
- Do not change year or `EST.` display logic.

## Current layout
### Sheet Editor, desktop
- Top bar: logo and `Ticket Card Studio`, Sheet Editor / Theme Studio / Bulk Upload / Band Lookup / Album Lookup / PinBoard / SpinCrate tabs, Undo, Redo, primary Export PDF button, and overflow menu (`Card Print ZIP`, `Vector SVG`, `Copy SVG code`, `Save Library / JSON`).
- `pinboard.html` + `js/pinboard.js` + `css/pinboard.css`: Interactive 3D Wall (`PinBoard`) & Desk sandbox rendering all active deck cards and playable 3D Box (`tuck`, `slipcase`, `telescope`, `caddy`) with drag/stack/flip physics, Corkboard evidence red-string mode, and 4 selectable surfaces (`Glossy Whiteboard`, `Cork`, `Slate`, `Warm Oak`).
- `spincrate.html` + `js/spincrate.js` + `js/spincrate-utils.mjs` + `css/spincrate.css`: Independent YouTube Music vinyl crate & spinning turntable page (`localStorage`), with CRUD Crate Manager, blind sealed mystery sleeves on an upright Vertical Spine Rack & Wall, deselectable artist chips for random band track dealing, auto-swap embed mirror resolution (`/api/yt-search`), and drag-to-turntable unseal & playback (`YT.Player`).
- Left sidebar + contextual rail: compact Cards list & search, Pages navigation (including Card Backs & Box Template jumps), Tools drawer, Settings (`Card & Page Setup`, `Print Guides`, `Card Backs`, `Deck Box & Packaging`, `Sheet Styling & Data`), and Export (`PDF`, `Vector SVG`, `PNG`, `Card Printer PNG ZIP`, `Deck Box PDF/SVG`).
- Right contextual inspector (`#studio-inspector`): Selected card editor / Multi-select batch editor / Document setup & decorations.
- Modals: Single Card Viewer (`#pv` with `2D Flat | 3D Front & Back`), Card Back Editor (`#pvb` with `2D Flat | 3D Front & Back`), Deck Box Editor (`#box-editor` with zoomable Dieline + multi-part Folded 3D), Save Library / JSON, Surprise Me options.

### Theme Studio & Lookup pages
- `theme-studio.html`: Live theme tile gallery, built-ins first and custom saved themes after, with palette editor & import/export.
- `band-lookup.html` & `album-lookup.html`: Isolated lookup pages (TheAudioDB / iTunes defaults) pushing directly to Sheet Editor.

### Phone (< 820px)
- Header menu, responsive sidebar drawer & inspector, sticky bottom Export action.

## Safety rails
- Never change the saved-data format in a way that breaks existing sheets or themes. Put new values in optional fields with backward-compatible defaults.
- Preserve existing renderer output for existing sizes, themes, border styles, and stamps when new optional fields are left at defaults.
- Sheet Editor state is centralized in `studioState`; card records and arrays use copy-on-write updates for safe undo/redo snapshots.
- Keep local CSS, scripts, modules, and favicon aligned on the active `?v=` cache query version (`?v=phase12c-fix3`).
- Use the shared `js/icons.mjs` SVG set for interface icons.
- Pair color pickers with validated hex fields wired through the existing history/autosave path.

## Verification checklist
1. Run `node tests/*.test.mjs` across all test suites and verify exit 0.
2. Run live browser CDP checks for UI interactions, layout/no console errors, and visual screenshot inspection for non-trivial UI/3D/dieline work.
3. Verify saved sheet/theme backward compatibility and export outputs (PDF, SVG, PNG sheets, Card Print ZIP, Box template dielines).

## Feature status
- Phases 4–11: Dark studio layout, Theme Studio, 17 customizable borders, draggable stamps & multi-stamp support, Surprise Me seeded randomizer, Band & Album lookup pages, Visiting Card & CR80 sizes, mirrored Card Backs, 300 dpi PDF/PNG/SVG/JSON export, Python local save & image-cache server (`serve/serve.py`).
- Phase 12 (`feature/box-template`): Deck Box & Packaging templates (`Classic Tuck Box`, `Slipcase + Pull Drawer`, `Two-Piece Lid & Base`, `Desktop Display Caddy`), card-thickness presets & measured stack height, 6 mm print margins & clean 2-page split, zoomable box dieline, interactive multi-part Folded 3D preview (`tuck`, `slipcase`, `telescope`, `caddy`), single-card & card-back `3D Front & Back` previews, click-to-scroll Card Backs & Box drawers.
- `feature/pinboard`: Interactive `PinBoard` 3D Wall & Desk page (`pinboard.html`), `Glossy Whiteboard`/`Cork`/`Slate`/`Warm Oak` surfaces, Corkboard red-string evidence assembly, Fan/Stack group grips, in-plane card rotation, and animated `playMode` on all 4 3D box styles.
- Current branch (`feature/spincrate`): Independent `SpinCrate` YouTube Music vinyl record crate & spinning turntable (`spincrate.html`, `js/spincrate.js`, `js/spincrate-utils.mjs`, `css/spincrate.css`, `serve/yt_search_routes.py`) with Vertical Spine Rack & Wall layouts, sealed blind mystery sleeves, deselectable saved-band chips for random dealing, auto-swap embed mirror resolution, and drag-to-platter reveal & playback.

