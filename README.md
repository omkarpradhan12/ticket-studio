# Ticket Card Studio

A multi-surface design studio, digital collectible binder, and interactive music desk for creating, collecting, packaging, and playing custom concert ticket cards, album cards, trading cards, and visiting cards — available in the browser, as a **Windows Desktop app** (`pywebview` + PyInstaller), and as an **Android Companion APK** (Capacitor).

---

## Highlights

- **9 Card & Print Formats**: Ticket (`60 × 84 mm`), Poker (`63.5 × 88.9 mm`), Credit / CR80 (`54 × 85.6 mm`), PVC NTAG213, Mini (`45 × 64 mm`), Tarot (`70 × 120 mm`), and Visiting Cards (`85 × 55 mm`, `89 × 51 mm`, `90 × 50 mm`) on A4 or US Letter sheets.
- **Deep Visual Customization**: **60** built-in themes + custom multi-stop gradient builder, **24** border styles, **42** stamp emblems (with draggable extra stamps), **15** background-scoped SVG paper patterns, corner mounts & hardware, surface wear/scuffs, tear lines, QR codes, and NFC badges.
- **5 Companion & Creative Workspaces**: Sheet Editor, Card Binder Companion (desktop + mobile APK), SpinCrate 3D Vinyl Turntable, PinBoard 3D Wall & Desk, Theme Studio, plus Band/Album Lookup and Bulk Batch Import.
- **Print, Cutter & Packaging Exports**: 300 dpi print PDFs, clean browser print layouts, vector SVGs, per-card PNG ZIP packs, Silhouette/Cricut cutter templates with bleed/registration marks, and **4 folded 3D Deck Box styles**.
- **Light & Dark Interface Modes**: Switch between dark studio charcoal and crisp light mode across every workspace (`localStorage`-persisted).

---

## Workspaces & Screenshots

### 1. Sheet Editor & Light/Dark UI

Three-zone workspace with a collapsible left tool rail (`Cards`, `Pages`, `Tools`, `Settings`, `Export`), live zoomable multi-page sheet canvas, contextual single/multi-card/sheet inspector, 100-step undo/redo history, IndexedDB autosave, and local JSON repository sync (`/api/saves`).

| Dark Mode Studio | Light Mode UI |
| :---: | :---: |
| ![Sheet Editor Dark Mode](docs/screenshots/sheet-editor.png) | ![Light Mode Theme Studio](docs/screenshots/light-mode.png) |

---

### 2. Single Card, Card Back & 3D Deck Box Editors

- **Edit Card Modal (`#pv`)**: Switch between `2D Flat` and `3D Front & Back` views while editing content, loading image URLs or local photos, dragging/zooming artwork directly on canvas, and positioning rotated stamps.
- **Edit Card Back Modal (`#pvb`)**: Design mirrored duplex backs per card or across the whole sheet with solid fills, multi-stop gradients, 15 background paper patterns, custom back borders, and centered stamps.
- **Deck Box & Packaging (`#box-editor`)**: Choose between **Classic Tuck Box** (`tuck`), **Slipcase + Pull Drawer** (`slipcase`), **Two-Piece Lid & Base** (`telescope`), and **Desktop Display Caddy** (`caddy`), calibrated to card thickness presets with outer trim bleed, zoomable dielines, and an interactive **Folded 3D** preview.

| Single Card Editor | Card Back Editor | 3D Deck Box Designer |
| :---: | :---: | :---: |
| ![Single Card Editor](docs/screenshots/card-editor-modal.png) | ![Card Back Editor](docs/screenshots/card-back-editor.png) | ![Deck Box Folded 3D](docs/screenshots/box-template.png) |

---

### 3. Card Binder Companion (Desktop & Android APK)

A dedicated digital binder and lightweight studio (`companion.html`) built to browse, edit, print, and export exported `.json` decks or live Sheet Editor cards anywhere — compiled cleanly via `build_companion.py` into `mobile-dist/` and packaged for Android (`com.ticketcardstudio.companion`).

- **Three Browsing Modes**:
  - **Showcase**: Resting 3D Coverflow carousel that fans out naturally under your finger when dragged, supports hard-flick inertia spinning with tap/hold-to-stop, zoom inspection, fullscreen zen view, and smooth 3D card flipping.
  - **9-Pocket**: Ring-bound sleeve binder view with animated page turns and per-page front/back flipping.
  - **Grid**: Search, filter by card type, sort, multi-select cards, duplicate/delete, Copy/Paste visual style across cards, create brand-new cards, and run batch PNG/PDF/SVG/ZIP exports.
- **Offline Multi-Deck Shelf & Recovery**: Manage multiple saved decks locally, track unsaved edits with undo/redo, and save/share exports cleanly on Android (`@capacitor/filesystem`, `@capacitor/share`).

| Desktop Showcase | 9-Pocket Ring Binder | Android / Mobile (`384×854`) |
| :---: | :---: | :---: |
| ![Card Binder Desktop Showcase](docs/screenshots/companion-desktop.png) | ![Card Binder 9-Pocket Binder](docs/screenshots/companion-binder.png) | ![Card Binder Mobile View](docs/screenshots/companion-mobile.png) |

---

### 4. SpinCrate — 3D Vinyl Turntable & Music Crate

An interactive YouTube Music vinyl crate & Three.js turntable workspace (`spincrate.html`) with blind sealed mystery sleeves on toggleable **Rack** and **Wall** shelves:

- **Five Distinct 3D Turntable Models**: Switch live between **Heritage**, **Silhouette**, **Prism**, **Monolith**, and **Modular** — each with custom plinth geometry, platters, tonearms, lighting, and articulated dust covers where supported.
- **Crate & Playback Controls**: Deal random tracks from deselectable artist chips, add YouTube Music playlist/album URLs as multi-track LPs, `Unseal All` / `Re-seal` sleeves, toggle `33 / 45 RPM`, switch elevated/top camera angles, scrub/skip tracks with needle tracking, and resolve playback through local `yt-dlp` audio/search routes (`/api/yt-audio`, `/api/yt-search`) with embed fallback.

![SpinCrate 3D Turntable and Vinyl Rack](docs/screenshots/spincrate.png)

---

### 5. PinBoard — 3D Wall & Desk Sandbox

Arrange, stack, fan, rotate, flip, and inspect your active Sheet Editor deck and folded 3D Deck Box on a real-time **Wall** or **3D Desk** canvas (`pinboard.html`):

- **4 Surfaces**: **Glossy Whiteboard**, **Cork**, **Slate**, and **Warm Oak**.
- **Interactive Modes**: Mount with push-pins, magnets, or washi tape; link Post-it notes with Corkboard evidence red strings; snap card fans/stacks; or animate opening/playing all 4 folded 3D box designs.

![PinBoard 3D Desk and Corkboard](docs/screenshots/pinboard.png)

---

### 6. Theme Studio, Music Lookup & Batch Importers

- **Theme Studio (`theme-studio.html`)**: Browse **60** built-in themes grouped across *Light & Classic Paper*, *Dark & Neon*, *Light Gradients*, and *Dark Gradients*, build multi-stop custom gradients with live colour pickers, auto-sample accents from card photos, and import/export theme JSON libraries.
- **Band Lookup (`band-lookup.html`) & Album Lookup (`album-lookup.html`)**: Query TheAudioDB, Apple/iTunes Search, and Wikipedia for band or album metadata and cover art, preview live SVG/PNG album cards, and send entries directly to your print sheet.
- **Bulk Upload (`bulk-import.html`)**: Drop up to 300 local image files or parse pasted URLs, CSV, or JSON rows into editable staging cards before appending to or replacing your sheet.

| Theme Studio (60 Presets) | Band Lookup | Album Lookup | Bulk Upload |
| :---: | :---: | :---: | :---: |
| ![Theme Studio](docs/screenshots/theme-studio.png) | ![Band Lookup](docs/screenshots/band-lookup.png) | ![Album Lookup](docs/screenshots/album-lookup.png) | ![Bulk Upload](docs/screenshots/bulk-upload.png) |

---

## Getting Started

### Browser / Local Python Server

Ticket Card Studio uses native ES modules and serves local save, image-cache, and SpinCrate YouTube audio/search routes over HTTP:

```powershell
# Windows one-click launcher
.\run-ticket-studio.bat
```

Or run manually from any OS (install optional `yt-dlp` from `requirements.txt` for SpinCrate local audio playback):

```bash
pip install -r requirements.txt
python serve/serve.py 8000
```

Then open [http://127.0.0.1:8000](http://127.0.0.1:8000).

---

### Windows Desktop App (`TicketCardStudio.exe`)

Runs locally inside a native window via `pywebview` (`desktop_app.py`) with persistent desktop data directories and Inno Setup packaging (`installer/TicketCardStudio.iss`):

```bash
pip install -r requirements-desktop.txt
python desktop_app.py
```

To build the standalone PyInstaller executable (`dist/TicketCardStudio/TicketCardStudio.exe`):

```bash
python build_desktop.py
```

---

### Android Companion APK (`Card Binder`)

Requires Node.js, Python 3, Android SDK / JDK 17 (`capacitor.config.json`):

```bash
npm ci
python build_companion.py
npx cap sync android
cd android && ./gradlew assembleDebug
```

`build_companion.py` bundles `js/companion.js` via esbuild (`scripts/build-companion-bundle.mjs`) and prepares `mobile-dist/` so the Android app boots straight into `companion.html`.

---

## Automated Releases (GitHub Actions)

`.github/workflows/release.yml` automatically runs all JS and Python unit tests on pushes to `master` (or manual `workflow_dispatch`), bumps the release version tag (`vX.Y.Z`, controlled by `[minor]` or `[major]` in the commit message or patch by default), and publishes artifacts:

- Default push to `master` or `[exe]`: builds `TicketCardStudio-Setup-vX.Y.Z.exe` + `TicketCardStudio-vX.Y.Z-win64-portable.zip`
- Commit tag `[apk]`: builds `TicketCardStudio-Companion-vX.Y.Z.apk`
- Commit tag `[exe,apk]` or `[both]`: builds and attaches both Windows and Android releases
- Commit tag `[skip-release]`: skips artifact builds

---

## Running Tests

Run all Node.js unit test suites (`tests/*.test.mjs`) and Python server/route unit tests (`tests/test_*.py`):

```powershell
npm test
python -m unittest discover -s tests
```

Or on POSIX shells:

```bash
for f in tests/*.test.mjs; do node "$f" || exit 1; done
python -m unittest discover -s tests
```

---

## Project Structure

```text
ticket-studio/
├── index.html                    # Sheet Editor workspace, modals & 3D previews
├── companion.html                # Card Binder Companion (Showcase / 9-Pocket / Grid)
├── spincrate.html                # SpinCrate 3D Turntable & vinyl crate player
├── pinboard.html                 # PinBoard 3D Wall & Desk card sandbox
├── theme-studio.html             # Theme Studio library & custom gradient editor
├── band-lookup.html              # Online Band Lookup (TheAudioDB / iTunes / Wikipedia)
├── album-lookup.html             # Online Album Lookup & Album Card exporter
├── bulk-import.html              # Bulk photo upload & URL/CSV/JSON importer
├── desktop_app.py                # Native Windows desktop wrapper (pywebview)
├── build_desktop.py              # PyInstaller packager for Windows desktop build
├── build_companion.py            # Bundler & mobile-dist builder for Capacitor Android
├── capacitor.config.json         # Capacitor Android app configuration
├── VERSION                       # Base release version string
├── css/
│   ├── tokens.css                # Shared dark/light design tokens & controls
│   ├── app.css                   # Core studio, lookup, print & modal styles
│   ├── companion.css             # Responsive Card Binder styles (desktop & phone)
│   ├── pinboard.css              # PinBoard 3D Desk & corkboard styles
│   └── spincrate.css             # SpinCrate rack, wall & turntable deck styles
├── js/
│   ├── app.js                    # Sheet Editor state, inspector & modal controller
│   ├── svg-engine.js             # Deterministic SVG front/back/template renderer
│   ├── companion.js              # Card Binder UI, Coverflow/Fan spin & 9-Pocket binder
│   ├── companion.bundle.js       # Prebuilt esbuild bundle loaded by companion.html
│   ├── spincrate.js              # Crate CRUD, YouTube playback & sleeve mechanics
│   ├── spincrate-3d.mjs          # Three.js renderer for 5 turntable models
│   ├── pinboard.js               # Interactive 3D Wall/Desk & evidence string engine
│   ├── box-template.mjs          # 4 Deck Box dielines & interactive Folded 3D renderer
│   ├── themes.js                 # 60 built-in themes & custom gradient compiler
│   ├── borders.mjs               # 24 customizable border renderers
│   ├── stamps.mjs                # 42 stamp shapes, presets & rotatable placement
│   ├── paper-patterns.mjs        # 15 background-scoped SVG surface patterns
│   ├── corners.mjs               # Corner mounts, hardware bolts/pins & surface wear
│   ├── export.js                 # 300 dpi PDF, Vector SVG, PNG & cut-template exports
│   └── ...                       # Lookup providers, QR, history, zip, search, updates
├── serve/
│   ├── serve.py                  # Local HTTP server & API router
│   ├── saves_routes.py           # /api/saves JSON repository endpoints
│   ├── image_cache_routes.py     # /api/image-cache proxy/caching endpoints
│   ├── yt_search_routes.py       # /api/yt-search metadata resolver for SpinCrate
│   ├── yt_audio_routes.py        # /api/yt-audio yt-dlp audio stream helper
│   ├── update_routes.py          # /api/app-meta & GitHub release update check
│   └── runtime_paths.py          # Portable/frozen app & save path resolution
├── scripts/
│   └── build-companion-bundle.mjs# esbuild companion bundle generator
├── installer/
│   └── TicketCardStudio.iss      # Inno Setup script for Windows Setup.exe
├── android/                      # Capacitor Android project
├── docs/screenshots/             # Workspace & companion screenshots
├── tests/                        # Node.js (*.test.mjs) & Python (test_*.py) suites
├── .github/workflows/release.yml # CI test, versioning, Windows & Android release job
└── run-ticket-studio.bat         # Windows one-click server launcher
```
