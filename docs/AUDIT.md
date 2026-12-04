# Phase 0 Audit

## 1. Architecture
- The app is a static, ES-module app with no framework or build step.
- Entry points: `index.html` -> `js/app.js`, `theme-studio.html` -> `js/theme-studio.js`, `bulk-import.html` -> `js/bulk-import.js`.
- Shared modules:
  - `js/storage.js`: IndexedDB/localStorage session and defaults/card seeds.
  - `js/themes.js`: built-in and saved custom themes.
  - `js/svg-engine.js`: layout and SVG card/rendering primitives.
  - `js/export.js`: SVG/PNG/PDF/JSON export.
  - `js/fonts.js`: embedded WOFF2 `FONTCSS` data.
  - `js/image-utils.js`: image loading, color sampling, HSL/hex helpers.
- Sheet state flow: DOM controls and card fields -> `readSettings()` / card objects -> `renderCard()` / `computeLayout()` -> SVG inside `#sheets` -> SVG/PNG/PDF/print exports.
- Sheet save: IndexedDB key `ticketgen_db/sessions/ticketgen.v1`, with a localStorage fallback in `loadSession()`/`persistSession()`.
- Custom themes: localStorage key `ticketgen.customThemes.v1`; `themes.js` also exposes live registries `THEMES` and `saved_*`.
- Sheet Editor and Theme Studio share custom themes through `localStorage` and the `refreshSavedThemes()` registry. Theme Studio does not save sheet state. Bulk Import loads/persists the same session key.

## 2. Sheet Editor controls
Controls listed from `index.html` and its state wiring:

| Control / element | State key or variable | Live preview |
|---|---|---|
| `count` | `count`; trims cards to max 72 | `change` -> rebuild/render |
| `paper` | `settings.paper` | `data-live` input |
| `csize` | `settings.cardSize` | `data-live` input |
| `crad` | settings only; cutter SVG | no preview sheet geometry; change not directly live |
| `marks` | settings/cfg.cropMarks | change |
| `bleed` | settings/cfg.bleed | change |
| `regmarks` | settings/cfg.regMarks | change |
| `tpl` | settings; adds template sheet | change |
| `style` | settings.style/cfg.style | change |
| `prev-style`, `next-style` | select `style` | render |
| `tfont` | settings.titleFont | data-live input |
| `nfc` | settings/cfg.nfc | change |
| `serial` | settings/cfg.serials | data-live input |
| `punch` | settings/cfg.punchHole | data-live/change |
| `gdoors`, `gside` | global card labels | input |
| `dial`, arrow/Home keys | module `gradientAngle` | live/keyboard |
| `gspread` | settings/cfg.gradientSpread | input |
| `ct_bg`, `ct_ink`, `ct_acc`, `ct_tape` | `CUSTOM.*` quick theme palette | input/change |
| `ct_pa` | `CUSTOM.pa` | input/change |
| `design-border` | settings/cfg.borderStyle | change |
| `design-badge` | settings/cfg.yearBadge | change |
| `design-tear` | settings/cfg.tearStyle | change |
| `design-filter` | settings/cfg.photoFilter | change |
| mount checkboxes | settings/cfg.photoMounts | change |
| `design-center`, `design-halftone` | cfg booleans | change |
| `sshape` | settings/cfg.stampShape | change |
| `ssize` | settings/cfg.stampSize | input |
| `gstamp`, `gsyear`, `gs2` | stamp text fields | input |
| `scol` | settings/cfg.stampColor | data-live input |
| `sauto` | settings/cfg.stampAuto | change/data-live |
| `wear`, `bwear` | stamp/border wear | input |
| `tgr`, `tew`, `tcr`, `tsc` | texture settings | input/data-live |
| Export/print/cutter actions | export helper calls | no state mutation |
| Randomise | mutates theme/stamp/wear/texture controls | render |
| Load Samples | replaces cards | render/save |
| Reset All | clears session then applies `SET0` | render/save |
| Import/Export JSON | card/settings payload | import mutates state |
| pasted JSON load | card import | import mutates state |
| `drag` | cfg.drag | change |
| `page-select` | module `activePage` | page selection |
| `page-theme` | module `pageThemes[activePage]` | change/render |
| `duplicate-page` | clones a page of cards and theme | render/save |
| Card fields title/genre/place/year/code/URL/accent | card object fields | input/change |
| Card crop zoom/X/Y | `card.zm/px/py` | input |
| Card theme/stamp/text | `card.theme/sk/stx` | input |
| Card row move/duplicate/delete/clear/reset/photo | cards array | immediate render/save |

The implementation mixes `data-live` input listeners with explicit `change`/`input` lists. Live controls are mostly live by schedule-render and debounced save; some fields (card list and custom colors) still use direct card/CUSTOM mutation.

## 3. CSS
- `tokens.css` establishes variables and the baseline light/dark page shell.
- `main.css` contains the original component styles and print media rules.
- `redesign.css` overrides top bar, layout, controls, rows, stage and mobile behavior with a “tour poster” visual system; it is loaded after `main.css`.
- `studio.css` contains Theme Studio and Bulk Import components.
- Because `index.html` loads `main.css` then `redesign.css`, and Theme/Bulk load `main`, `studio`, then `redesign`, selectors in `redesign.css` win in shared areas. Specific duplicate rules exist for topbar, app, panel, row, sheet, page tools and print-adjacent components.
- Dead/fragile candidates: print rules in `main.css` are late and may interact with JS-injected `@page` rules; repeated mobile `.app/.stage/.panel` rules are split across main and redesign; `.gctl`/dial rules overlap.
- Hard-coded UI values include colors, font sizes, spacing, radii and shadow values in all CSS and inline HTML/JS templates. Several card/theme colors must remain renderer values, not UI tokens.
- Inline styles are concentrated in all three HTML files and dynamic styles in `app.js`, `theme-studio.js`, `bulk-import.js`. Most are layout, swatches, thumbnails, and one gradient dial state rather than cached style configuration.
- Cache-busters mismatch: `index` loads `redesign.css?v=1` and app `v=palette-only-pages-4`; Theme/Bulk use studio without a version and app scripts with `?v=palette-only-pages-4`.

## 4. Icons and glyph use
- Unicode/nav icons include `<`/`>` theme and preview arrows, `▲`, `▼`, `⧉`, `✕`, `↺`, `★`, `←`, `→`, and close/modal symbols.
- Text-only controls include `JSON Help ?`, NFC badge, Add photo, action labels, and several “View/Edit/Delete/Remove/Load” buttons.
- No central icon component or SVG icon sprite is present.
- Card renderer also uses textual star/logo and year badge content rather than icon assets.

## 5. Card renderer
- `renderCard(c, i, cfg)` accepts card data plus layout, theme, global text, stamp, wear, texture, border, mount, title font, crop/filter, NFC/serial/punch, drag and gradient settings.
- SVG defs are globally emitted per card and use card-indexed IDs: `bgg${i}`, `ink${i}`, `bd${i}`, `np${i}`, `ht${i}`, `gr${i}`, `sc${i}`, `ew${i}`, `cc${i}`, `ck${i}`. They are usually collision-safe within one page because the card index is unique. However preview clone and modal fallbacks can also contain cloned markup; reused/indexed IDs should be audited if cards are sorted or preview fragments are reused.
- Fonts are self-contained through `FONTCSS` embedded in `fonts.js`; `fonts.js` is 207,923 bytes and embeds WOFF2 data URLs for SVG/Canvas use. The Sheet Editor injects these faces before its first full-sheet render; individual-card and exported SVGs retain their embedded font styles.
- Title layout uses font selection and `fit(cleanTitle, tf.s, 136, tf.k)`, uppercases the title, and is centered or left by `centerTitle`. It does not wrap; long titles shrink with the font fit helper, but fit uses fixed length and has a minimum of 3.4.
- The card is scaled using layout `K`; all internal mm geometry is effectively expressed in a 170px-wide SVG coordinate system.

## 6. Card sizes and photo framing
`SIZES`:

| Size | mm | Aspect ratio | Internal `CH` behavior |
|---|---:|---:|---|
| Ticket | 59.97 x 84.31 | 0.711 | baseline 239 |
| Poker | 63.5 x 88.9 | 0.714 | 239-ish |
| Credit | 54 x 85.6 | 0.631 | height > baseline |
| Mini | 45 x 64 | 0.703 | 239-ish |
| Tarot | 70 x 120 | 0.583 | height 309 max |

Photo area is X 17..153 and Y 16..`16 + 136 + D`, where `D = CH - 239`. `fitBox()` uses `k = max(136/iw, ph/ih) * zoom`, which cover-fits the frame. In the normal card branch, `<image>` uses explicit `b.w/b.h` and `preserveAspectRatio="none"` only when both intrinsic dimensions are known; otherwise it falls back to `slice`. Thus known Tarot photos may be raster-shaped, but the cover calculation is independent of card-width scaling and is computed for the current photo area. No normal case intentionally stretches an unknown intrinsic image. `preserveAspectRatio="none"` was introduced to apply crop offsets and fixed cover-box dimensions and can distort if intrinsic dimensions or fitBox diverge; verify at real Tarot size.

## 7. Print
- The Print button calls `window.print()` directly.
- `@page` is injected by JS into `#print-page-style` with A4/Letter portrait and zero margin, while `main.css` also defines `@page size:auto; margin:0`.
- Print CSS hides `.topbar`, `.panel`, `h1`, and `p.subtitle`, displays the app/stage normally, and each `.sheet` as width 100%, height auto, with page breaks after all but the last.
- It prints `#sheets`, including active sheet pages and cut-template page if enabled. It does not print the UI chrome.
- `.pp` drag overlays are hidden.
- The print size is nominally controlled by sheet SVG `width/height` and `@page`; actual browser scaling/headers may vary. Preview zoom does not exist currently, but print CSS overrides screen stage sizing.
- Need real print/PDF validation for true physical size, blank trailing pages, browser print scaling, and bleed/crop marks.

## 8. Borders
- Border style values (`js/borders.mjs`): `0` Double, `1` Thick, `2` Brackets, `3` Dashed, `4` Rounded (legacy exact fast-path when unmodified), plus `5` Triple line, `6` Thick retro, `7` Art-Deco, `8` Flourishes, `9` Dashed stitch, `10` Film-strip, `11` Scalloped stub, `12` Ink-bleed, `13` Holographic, `14` Neon glow, `15` None.
- Sheet-level defaults remain `settings.borderStyle` and `settings.borderWear`; optional non-default customisations live in `settings.border`, and optional per-card overrides live in `card.border`.
- Customisation controls inside the Look `Customise` fold dynamically filter by style support: line width, inset, colour (theme token or custom hex), opacity, line pattern/dash/gap, corner style/size (`square`, `rounded`, `notched`, `chamfered`), line gap, second inner border, corner ornament/size, border wear (synced with `#bwear`), and glow amount.
- Named presets persist in `localStorage` (`ticketgen.borderPresets.v1`) with Apply-to-sheet, Apply-to-selected-card, Apply-to-all-cards, and per-card `"Use sheet border"` reset.
- Filter/gradient IDs (`bd`, `bgl`, `bgd`) are scoped by render context (`sw-` for swatches, `pv-` in preview modal, card index on sheets) so inline SVGs never collide.
- The 3mm bleed is represented as an outer clip/background expansion and card crop marks account for bleed. Cutter corner radius is separate and exported in cutter SVG, not the normal card border.
- Stamps, mounts, crop marks and photo areas sit in separate groups and have independent indices/geometry.

## 9. Stamps
- Up to two stamps per card (`stamp` primary + optional `stamp2` rectangular stamp).
- Controls: 36-swatch visual stamp picker (`34` named shapes + `mixed` + `none`), `Customise` fold (`fillMode`, `weight`, `pattern`, `opacity`, `innerRing`, `showYear`, `wear` synced with `#wear`), `localStorage` presets (`ticketgen.stampPresets.v1`), size, primary text, year, second text, ink, accent-vs-fixed color, ink wear, plus Phase 7 `Move stamps` toolbar mode (mutually exclusive with `#drag`), snap toggle, and per-card rotary angle dial + scale controls.
- Un-overridden stamps keep deterministic-random auto placement; per-card overrides live in optional `card.stampPos` / `card.stamp2Pos` (`{ x, y, r, scale }` in card-relative fractions of `CW`/`CH`), strictly clamped inside card bounds via `stampNormBounds` (`[0.04, 0.96]`) with optional centre/margin snapping.
- Drag photos mode (`#drag`) adds transparent `.pp` rectangles on cards; `Move stamps` adds `.st-ui` outlines, `.st-hit` (`>=116×116` SVG units) drag/keyboard handles, and `.st-rot-hit` (`r=56` SVG units) rotation knobs (stripped in exports and hidden in `@media print`). Both use `getScreenCTM()` and Pointer Events with `setPointerCapture`.
- Photo mounts (`photoMounts`, up to 2): `0` Tape, `1` Pins, `2` Corners, `3` None, plus `4` Washi tape, `5` Brads, `6` Paperclip, `7` Staples, `8` Wax seal.

## 10. Global vs per-card
- Global: paper, card size, cutter radius, crop/bleed/template/reg marks, sheet theme, card count limit (`MAX_CARDS = 300`), global doors/side labels, stamp defaults, and surface defaults.
- Per-page: `pageThemes[]` overrides the sheet theme; card-level `card.theme` wins over `pageThemes[]`, which wins over `settings.style`.
- Per-card (all optional): `title`, `genre`, `loc`, `year`, `code`, `img`, `imgUrl`, sampled `h`/`s`, photo zoom/X/Y, `theme`, `palette`, `tape`, `border`, `sk`, `stx`, `stampStyle`, `stampColor`, `stampAuto`, `stampSize`, `stampWear`, `stampPos`, `stamp2Pos`, `photoMounts`, `titleFont`, `titleScale`, `centerTitle`, `yearBadge`, `tearStyle`, `grain`, `edgeWear`, `creases`, `scuffs`, `photoFilter`, `halftone`, `gradientAngle`, `gradientSpread`, and `locked`.
- Still global-only: paper size, card size, cutter radius, bleed/crop/reg/template marks, global doors/side labels, stamp2 text/year, serials, NFC, punchHole.
- Mirrored backs receive the matching card record in `renderCardBack()` and use its optional theme/palette and border configuration by default. Back-specific border settings can override the inherited border; optional sheet settings can override border colour per theme. The solid-base-colour toggle can replace a card's full theme/gradient with its theme base colour. Back patterns and stamp styling remain independently controlled. Cards without a card theme/palette retain the previous sheet/page theme. New settings are optional and the saved payload shape remains unchanged.

## 11. Card data model
`blankCard()` fields: `title`, `genre`, `loc`, `year`, `code`, `img`, `imgUrl`, `corsLimited`, `h`, `s`.
Optional/runtime fields: `iw`, `ih`, `zm`, `px`, `py`, plus optional styling fields (`theme`, `palette`, `tape`, `border`, `sk`, `stx`, `stampStyle`, `stampColor`, `stampAuto`, `stampSize`, `stampWear`, `stampPos`, `stamp2Pos`, `photoMounts`, `titleFont`, `titleScale`, `centerTitle`, `yearBadge`, `tearStyle`, `grain`, `edgeWear`, `creases`, `scuffs`, `photoFilter`, `halftone`, `gradientAngle`, `gradientSpread`, `locked`).
- Saved in session payload `{v, count, settings, cards}` in IndexedDB/localStorage.
- Bulk Import parses files, URLs, JSON, and CSV (`MAX_CARDS = 300`). JSON/CSV maps name/title/artist, genre, place/location/loc, year, abbreviation/abbr/code, photo/photoUrl/image/url, and optional card style fields via `sanitizeCardStyleOverrides`.
- Bulk staged cards use the same shape and are appended/replaced in the session.
- Card list (`buildRows()`) uses lazy `<details class="adj">` dropdown population and a shared photo file input so 200-card sheets stay responsive.

## 12. State and history readiness
- Phase 2 refactored Sheet Editor state into `studioState`: cards, count, selected card, active page, page themes, gradient angle and settings/custom palette. `previewIndex` and `dragState` remain transient view/gesture state.
- Card updates are copy-on-write, and card arrays/page-theme arrays are replaced rather than mutated, allowing history entries to share unchanged records safely.
- DOM controls are synchronized into settings at render boundaries; renderer configuration reads the resulting settings snapshot. `CUSTOM` and `THEMES` remain shared renderer/theme registries, with custom palette values captured in state.
- Save remains debounced 450ms by `saveSoon()` after `render()`. `persistSession()` retains the existing `{v, count, settings, cards}` payload and IndexedDB/localStorage behavior.
- Photo data URLs can make a snapshot very large. IndexedDB avoids the localStorage quota, but fallback intentionally drops only embedded `data:` photos, not external URLs.
- Phase 2 added in-memory undo/redo with a 100-entry limit, copy-on-write snapshots, coalescing, redo clearing, action labels and a subscription hook for future draft-scoped history.
- Snapshots include cards, count, selected card, active page, page themes, gradient angle and complete settings/custom palette. They exclude view-only state and Theme Studio drafts until Phase 5.
- The editable Sheet Editor title is now an optional `settings.sheetTitle` value with a default fallback for older saved sheets.
- Snapshot restore synchronizes controls, custom controls, card rows, page tools and preview, preserves current focus/expanded card details/scroll, and requests the existing debounced autosave once. History itself is never persisted.
- Sheet Editor JSON import, card/image actions, settings, pages, Randomise, Load Samples and Reset All are undoable. Bulk Upload transfer stays on its page with a single in-memory Undo/Open Editor toast; the transfer undo is lost on leave/reload.

## 13. Responsive behavior
- Desktop: Sheet Editor sidebar is 380px beside the preview; other pages retain their existing layouts.
- At mobile widths, the Sheet Editor has a workspace menu, Edit/Preview toggle, 40px Undo/Redo controls, and a fixed Print/Export action bar with 44px buttons.
- In mobile Preview mode, the stage is the scroll container; Edit mode exposes the panel. At 390px, browser verification found no horizontal document overflow.
- The preview toolbar contains page count/theme, duplicate page, a disabled Move stamps placeholder, and zoom/Fit controls.

## 14. Accessibility
- A shared `:focus-visible` rule covers links, buttons, form controls, summaries, tabindex targets, and role-based buttons/sliders. Keyboard Tab checks showed a 3px visible outline on the workspace menu controls across all pages.
- Icon-only controls have accessible labels. Tooltips display on hover, keyboard focus, and tap; the SVG icon set uses `currentColor` with a consistent stroke width.
- The preview modal is labelled, and `#msg`/`#sv` status uses partial live status.
- Theme Studio status message is not `aria-live`.
- Bulk/dropzone and card staging have some labels but staging drag reorder is mouse/desktop drag with no keyboard equivalent.
- Every rendered color picker has a separate validated hex text field with two-way synchronization. Sheet Editor hex changes use the existing undo path. Theme Studio draft-scoped undo was added in Phase 5.
- JSON format help is an anchored `<details>` popover operable by click/tap and keyboard, not a hover-only tooltip.
- The effective muted token `#9a928c` measures at least 5.25:1 on the sampled dark UI surfaces; see Phase 4 disposition below. No contrast token change was needed.
- Gradient dial remains visible but is disabled for non-gradient themes, removed from keyboard tab order, guarded against pointer/keyboard input, and accompanied by a helper message.
- Modal keyboard focus trap and full dialog focus management are incomplete for nested/preview use.

## 16. Box template customizer (Phase 12C)
- The in-sheet box-template toggle still generates printable A4 SVG dielines through `createBoxTemplatePages()`; the modal editor is a separate preview/customization surface.
- The modal has Panels, Pattern, and Stamps sections. Front/back solid colours and gradient-stop colours can be linked or separated; when linked, stop colours and additions/removals stay aligned while each panel's stop positions remain independently editable.
- Box patterns reuse the shared `PAPER_PATTERNS` definitions and render across the printable net, including lids/flaps and side faces, while glue tabs and assembly guides remain clear.
- Adjustable box-border controls are no longer exposed. Existing optional border values remain accepted and rendered for backward compatibility.
- Adding visual customization hides panel/side labels in the generated custom dieline.
- The optional uploaded-image preview was removed at the owner's request; box artwork remains limited to the supported panel colours/gradients, paper patterns, and stamps.
- The live customized dieline preview remains in the modal and is refreshed from `createBoxTemplatePages()`; only the image overlay/upload workflow was removed.
- Box stamp sizing now ranges from 30% to 300%, with new stamps starting at 100%; existing saved scales remain unchanged. Oversized stamps are centered consistently in preview and generated dielines.
- Live browser testing confirmed box-stamp pointer dragging and rotation controls are operational when Move stamps is enabled; the reported disabled-drag issue was not reproduced.
- Owner manual testing of the full Phase 12C customization workflow remains pending. The original Phase 12C automated tests were not run as requested; targeted box-template tests for the sizing follow-up passed.

## 15. Other bugs and risks
- B1: title fitting will shrink long titles, but verify visual “touch/overflow” at all card sizes and real fonts.
- B2: subtitle is hard-coded 9/page.
- B3: current Section 1 label layout has narrow hint/input alignment and source may be altered by redesign rule overlap.
- B4: row header contains six glyph/action buttons and can crowd/wrap.
- B5: card inputs are full CSS widths but image URL/title rows may clip in narrow sidebars.
- B6: photo cover/`none` behavior needs visual aspect-ratio validation for all sizes.
- B7: real print media and page-break behavior are unverified.
- B8: clone saved config issue is present in `configForTheme()`: `theme._raw` is handled for compiled saved themes, but direct saved item config is currently lost/normalized in clone dropdown path.
- B9: delete refreshes clone dropdown only via `saveCustomThemesList()` and `populateCloneOptions()`; delete handler calls neither correctly in visible clone state and has no confirmation.
- B10: save uses editingId to update and otherwise appends duplicate names; duplicate names are allowed.
- B11: import validates only object shape, not hex strings, grad lightness range, or field types.
- B12: no unsaved warning exists in either sheet or theme page navigation.
- B13: theme status `#st-msg` is not live.
- B14: addressed in Phase 3; gradient dial is disabled for non-gradient themes with a visible explanation.
- B2-B5 and B1/B6/B7 remain verification-dependent, not assumed defects.
- U9: Plotter registration, cutter radius, and punch-hole helper text is now visible; JSON help uses a click/tap/keyboard popover.
- U10: field labels and general controls use sentence case; uppercase is limited to section headers and navigation.
- U11: not an issue; sampled muted-text contrast is above 4.5:1.
- U12: accordions use rotating SVG chevrons.
- U13: UI icon glyphs are replaced with a shared inline SVG set; card-art glyphs are unchanged.
- U14: visible theme palette terminology is “Text”; saved data still uses the `ink` key.
- U15: old stylesheets are consolidated into layered `css/app.css`; static inline styles and cache versions are normalized, and known dead/overridden rules were removed.
- U16: all color pickers have validated, synchronized hex fields; Sheet Editor hex edits are undoable.

## 16. Screenshots
Browser checks used the existing browser harness; no Playwright dependency was added. Phase 1 screenshots cover the three pages at desktop and 390px. Phase 2 and Phase 3 browser checks are summarized in `docs/PROGRESS.md`. No pre-change export files were captured in `.baseline/`, so exact export and physical-printer parity remain unverified.

## Verification conclusions
- Sheet Editor now has a canonical state layer and tested history module suitable for future optional card fields. Node tests cover coalescing, the 100-entry limit, redo clearing and snapshot sharing.
- Browser checks cover settings and card edits, photo upload, import, page/card operations, batch actions, keyboard/native undo, mobile overflow, focus/expanded-state restoration and reload behavior. The three pages loaded without observed console errors.
- IndexedDB's saved payload remains `{v, count, settings, cards}`; history is memory-only and saved state survives reload.
- Phase 7 (draggable stamps) and Phase 8 (Surprise me) require per-card style override support for stamp position and randomised styling. Add optional per-card fields only and preserve old defaults.

## Phase 2 design follow-up
- The approved Phase 2 plan chooses canonical in-memory Sheet Editor state rather than treating DOM controls as history storage.
- Snapshot history relies on immutable card records and copy-on-write updates; current card updates replace both the record and card array.
- Snapshots shallow-copy settings/arrays and share unchanged card records, including their image/data-URL strings. New optional card fields are retained because snapshots store full records rather than selecting known keys.
- No migration or saved-data format change is planned. History remains in-memory only.

## Phase 3 layout verification
- The Sheet Editor now groups controls under Page, Look, Content, and Effects and uses an editable title stored in the optional `settings.sheetTitle` field. Older saved sheets receive the default title.
- The top bar uses SVG as its primary export because that was the previously highlighted action. Usage telemetry is unavailable, so the actual most-used format could not be determined.
- Cards use compact rows with only the selected card expanded; disabled placeholders reserve future Surprise me/search/Move stamps entry points.
- At 390px the page had no horizontal overflow; the mobile action bar remained fixed and Undo/Redo/workspace menu controls stayed reachable.

## Phase 4 visual system disposition
- Replaced the old `main.css`, `redesign.css`, and `studio.css` links with `tokens.css` and layered `app.css`. Static inline presentation was moved into CSS; remaining script-set styles are data-dependent (for example photo URLs and preview transforms). Local CSS/JS/module/favicon references use the `?v=phase4` cache query.
- The shared `js/icons.mjs` renders currentColor SVGs with `stroke-width="2"`. Interface arrows, action glyphs, and the NFC word badge were replaced; SVG card art and its stars remain unchanged.
- The prior rendered-card inner-markup SHA-256 is unchanged: `02fa9ed895dbd65ee64f56bb0f1432cc2d7e3095309012832cebb382f8f53c1b`. Browser checks found no console errors or horizontal overflow at 1440px and 390px on Sheet Editor, Theme Studio, and Bulk Upload.
- Color fields were paired and checked on all three pages, including dynamically staged Bulk Upload cards. Invalid values set `aria-invalid` and show inline guidance; editor hex changes undo through the existing history. Theme Studio draft history remains Phase 5 scope.
- Muted contrast pairs for `--mute: #9a928c` on the touched dark surfaces: `#141211` 6.11:1; `#1f1c1a` 5.54:1; `#181614` 5.90:1; `#0c0b0a` 6.43:1; `#121210` 6.13:1; `#1d1b18` 5.62:1; `#23211d` 5.25:1; `#151412` 6.02:1; `#0d0c0b` 6.39:1. All exceed 4.5:1.
- Browser verification covered tap and keyboard disclosure behavior, visible keyboard focus, gradient option visibility, hex synchronization/validation/undo, local asset links, and mobile workspace menus. `node tests/color-controls.test.mjs`, module syntax checks, and `git diff --check` passed.
- Pre-change `.baseline/` exports are still absent; byte-for-byte export and physical-printer parity are not claimed. No saved-data migration or renderer change was made.
- The default rendered card inner markup matched the pre-change baseline hash; changing preview zoom left serialized SVG output unchanged. Print emulation hid editor chrome and retained the 210 × 297 mm sheet dimensions, but does not certify physical printer output.

## Phase 5 Theme Studio disposition
- B8-B11: saved custom themes now retain their palette config in the gallery and Sheet Editor selector. New saves always use the lowest unused ` - Custom vN` suffix; Update is explicit, Duplicate creates a separate version, and Delete remains confirmed. Imports validate palette values and make colliding names unique.
- B12: dirty Theme Studio drafts warn before switching themes, starting a new draft, and leaving the page; clean drafts do not warn. Sheet Editor navigation warnings were not part of the approved Theme Studio scope.
- B13: `#st-msg` is an `aria-live="polite"` status region.
- The gallery uses one blob-backed real-renderer image per theme, lazy rendering, cached markup, and shared `PREVIEW_OPTIONS`. Samples cycle across `SAMPLE_CARDS` by default; a chosen sample is shared across visible tiles.
- Draft undo/redo uses the existing history module, is limited to 100 entries, coalesces control changes, preserves native text-input undo, and is memory-only. Theme saved-data remains palette-only; gradient angle/spread are not added.
- The owner approved optional `settings.titleScale` for the Sheet Editor (70-100%, default 85%). This intentionally changes title sizing in preview and exports, preserves a wrap fallback, and does not change year/`EST.` logic.
- Local CSS, script, module, and favicon references use the consistent `?v=phase5.1` cache query.
- Browser verification covered v1/v2 saves, Update, draft undo/redo, v3 Duplicate, confirmed Delete, import collision naming, custom preview and Sheet Editor SVG palette rendering, editor dropdown integration, dirty-state warnings, 390px panel geometry, and keyboard tile open/close. All three pages loaded without observed console errors.
- `node tests/theme-studio-utils.test.mjs`, `node tests/history.test.mjs`, `node tests/color-controls.test.mjs`, module syntax checks, and four browser title-layout checks passed. The browser harness did not expose a JSON download event, though the Export JSON handler ran and reported success.
- No pre-change `.baseline/` exports are available. Exact SVG/PNG/PDF comparisons and physical-printer parity remain unverified.

## Standalone Sheet Editor font preview fix
- Reproduced at full A4 size: the full-sheet preview showed a fallback serif title while the individual-card preview showed the selected Pirata One font.
- The full-sheet SVG was inline without document-level embedded font faces; opening the card preview loaded its embedded `FONTCSS`, making the font available afterward.
- The Sheet Editor now calls `injectFonts()` before its first render. This changes font availability for the on-page preview only; saved data, SVG markup, and export serialization are unchanged.

## Phase 6 customisable borders disposition
- Implemented `js/borders.mjs` with 16 border styles (`0..4` legacy exact fast-path, `5..15` appended), style-filtered customisation controls in a collapsed `Customise` fold, 16 live-themed visual picker swatches, named `localStorage` presets, per-card optional `card.border` overrides, JSON import/export support, and `#rnd` border style randomisation.
- Local CSS, JS, module, test, and favicon references bumped uniformly to `?v=phase6`.
- Verification: `node tests/borders.test.mjs`, `tests/history.test.mjs`, `tests/theme-studio-utils.test.mjs`, `tests/color-controls.test.mjs`, `tests/title-layout.test.html` (4 checks), and browser verification across Sheet Editor, Theme Studio, and Bulk Upload passed with 0 console errors, 0 duplicate DOM IDs, legacy v1 `Brackets` round-trip, 300 dpi PNG/PDF exports on filtered/gradient borders, print emulation at 210mm × 297mm, and 0 horizontal overflow at 390px.
- Pre-existing Tarot observation (not introduced by Phase 6): `renderCard()` in `js/svg-engine.js` (from commit `84bcc50`) adds `+ D` inside `titleMarkup` while placing `${titleMarkup}` inside `<g transform="translate(0 ${D})">`, causing the card title on Tarot (`D = 52.4`) to double-offset downward below the bottom border. Fixed in Phase 7 (`696cf73`) per owner Option A approval.

## Phase 7 draggable stamps & extra mounts disposition
- Implemented `js/stamps.mjs` (`resolveStampTransform`, `clampStampNorm`, `snapStampNorm`, `sanitizeStampOverride`) with optional `card.stampPos` and `card.stamp2Pos`, plus 5 extra photo mounts (`4` Washi tape, `5` Brads, `6` Paperclip, `7` Staples, `8` Wax seal) and the Tarot title `D` offset fix.
- Wired `#move-stamps` (mutually exclusive with `#drag`), `#stamp-snap`, `#reset-all-stamps`, per-card rotary angle dial + scale controls, copy-to-page/all, keyboard arrow nudges, `.st-ui` export stripping, and `?v=phase7` cache bump.
- Follow-up fix (`ced4597`, `276f6bd`, `7ce1da6`) corrected `.closest("g[data-ci]:not(.st-ui)")` for second-stamp dragging, enforced strict card-boundary clamping (`stampNormBounds`), added the 33-swatch Visual Stamp Picker (`a6b67ca`, `d0d93b6`, `0c7e278`, `155b2a0`), and enlarged `.st-hit` (`>=116×116`) / `.st-rot-hit` (`r=56`) SVG hit regions so rendered `390×844` touch targets exceed `44 CSS px` (`59.06` / `57.03` CSS px).

## Phase 8 Surprise me disposition
- Added `js/card-styles.mjs` and `js/randomiser.mjs` supporting optional per-card style overrides, Mulberry32 seeded PRNG, scope/strength preferences (`ticketgen.surprisePrefs.v1`), WCAG `>= 4.5:1` contrast checks across solid & multi-stop gradient stops, print-safe accents/borders, anti-occlusion stamp bounds, per-card locks (`Keep this one`), `Custom` row badges, `Surprise this card`, `Reset this card's styling`, `Clear all random styling`, 1-step Undo/Redo, and `MAX_CARDS = 300` with lazy row select population (`?v=phase8`).
- Follow-up UI & workflow enhancements (`809d7e8`, `d56aade`, `9a3b3dd`, `1c2035e`, `1c0f4e2`, `e5dea0b`, `?v=phase8.1`): preserved grey/white card `accent` overrides without orange saturation clamping, added `19` new built-in Gradient themes (`21` total: triple reactive light/dark, radial light/dark, and curated 3-/4-stop presets), added `#grad-angle-reset` (`Reset 180°`), made **Quick colours** live-override the active sheet theme via `settings.quickColors` with `#ct_reset`, added 2–4 multi-stop **Gradient colours** pickers inside `#gctl`, organised themes into `8` scannable built-in categories with `#theme-dropdown` thumbnails + `#theme-filter`, segregated the sidebar into `6` focused accordions (`Page`, `Paper & wear`, `Theme & colours`, `Borders`, `Card & photo`, `Stamps`), added `#delete-page` (`deleteActivePage`, 1-step undoable) beside `#duplicate-page`, and added `.rows-page-break` end-of-page dividers inside `#rows`.
- Browser verification (`1440×900` & `390×844`) passed across all 4 entry points (`0` console errors), 18-card & 200-card sheets (`1948 ms` `#surprise-all` & `1587 ms` `#undo` on 200 cards), Card > Page > Sheet theme precedence, `#png`/`#pdf` exports, `0` duplicate SVG IDs (`130` checked), and `390×844` touch targets (`59.06 × 59.06` / `57.03 × 57.03` CSS px). Latest edits (`560b07c`, `b36f160`, `de221e7`, `?v=phase8.4`) overhauled `vinyl`, made `spotify`, `ytmusic` (concentric play disc), and `clef` standalone ringless shapes (`34` named stamp shapes / `36` options), expanded title fonts to `16` choices (adding `scrawl` Reenie Beanie/Ink Free, `rough` Rock Salt, `script` Caveat, `calligraphy` Great Vibes, `brush` Dancing Script, `marker`, `georgia`, `trebuchet`, `impact`, `consolas`), added the `polaroid` theme (defaulting to `scrawl` scraggly handwriting with only band name + year), and wired `T.min` (`Minimal` & `Minimal ink`) to the uncluttered Swiss minimal layout (`isMinimal`, defaulting to `TF.mont`), passing all 6 Node unit test suites and `git diff --check`.

## Phase 9 Band Search & Lookup disposition
- **Part A (Local Search, `ac5d0e9`, `?v=phase9`) & Single-Card Preview Quick Editor (`3430114`)**: Added pure module `js/search.mjs` (`normalizeSearchText` with NFD diacritic stripping + Latin ligatures `æ`/`ø`/`œ`/`ß`/`ł`/`đ`/`ð`/`þ`, `tokenizeSearchQuery`, `cardSearchHaystack`, `filterCardIndices`, `formatSearchCount`, `debounce`) and enabled `#card-search` with `#card-search-clear`, `#card-search-count` (`"1 of 18"` / `"0 of 18"`), and `#card-search-empty` notice. Search state (`cardSearchQuery`) is strictly transient/view-only outside `studioState`, `History` undo/redo, page layout, `#sheets` SVG rendering, session autosave, and exports; clicking or pressing `Enter` on a match selects the card and scrolls `#stage` cleanly to its page (`scrollStageToPage`). Also added a live side/stacked editor (`#pv-editor`) inside the `#pv` single-card preview modal (`3430114`) with text fields (`#pv-title`, `#pv-genre`, `#pv-loc`, `#pv-year`, `#pv-code`, `#pv-stx`), photo upload/crop sliders (`#pv-zm`, `#pv-px`, `#pv-py`), `#pv-accent`, theme/stamp overrides (`#pv-theme`, `#pv-stamp`), stamp angle/scale sliders (`#pv-srot`, `#pv-sscale`), lock/surprise/reset actions, continuous/discrete undo sync, and responsive mobile stacking (`390×844` verified with `0` overlap and `0` horizontal overflow). Verified via `node tests/search.test.mjs`, all 7 Node unit tests (`23.8 ms` 200-card generation), `245` unique HTML IDs (`0` duplicates), `git diff --check`, and browser QA (`1440×900` & `390×844`, 0 console errors).
- **Part B (Isolated Online Band Lookup Page, `19d3674`, `?v=phase9b`)**: Built separate workspace `band-lookup.html` + `js/band-lookup.js` + swappable `js/band-lookup-providers.mjs` (`LOOKUP_FEATURE_CONFIG.enabled` kill switch + isolated endpoints). Supports MusicBrainz v2 CC0 multi-match lookup (serialized `>=1250ms` queue, in-memory cache, `HTTP 503` retry/Wikipedia fallback), Wikipedia search fallback, explicit user disclosure & copyright warning, on-demand CORS-safe `wikimedia.org` photo lookup (`processImageUrl` accent sampling with non-crashing default fallback), `Add as new card to sheet`, `Fill selected card` (preserving edited fields via `mergeCardLookupFields` unless overwrite is ticked), and 1-step transfer Undo toast. Verified via `node tests/band-lookup.test.mjs` and browser QA (`1440×900` & `390×844`, `0` console errors, `0` horizontal overflow).
- **Corner Hardware & Fun Surface FX (`0c728b3`) & 2-Line Subtitle Wrapping (`561d0d2`, `?v=phase9c`)**: Added `js/corners.mjs` (`CORNER_HARDWARE_OPTIONS`: `bolts` byte-for-byte legacy parity, `pins`, `staples`, `rivets`, `none`; `renderSurfaceFx`: `fxClaw`, `fxTear`, `fxBullet`, `fxBlood`) wired through `SET0`, `Paper & wear` (`#corner-hw`, `#fx-claw`, `#fx-tear`, `#fx-bullet`, `#fx-blood`), optional per-card `#pv-hardware` & JSON export/sanitization. Also extracted shared `wrapToTwoLines()` and added `subtitleLayout()` in `js/svg-engine.js` so long `Genre // Place` strings wrap onto 2 readable lines (`y=213.0`/`221.0` on standard tickets, `minimalSubY`/`minimalSubY+7.5` on Minimal cards) instead of shrinking to `3.4pt`, keeping short subtitles byte-for-byte identical.
- **Standalone Album Lookup & Card Mode (`1b99442`, `?v=phase9d`) & NFC / Photo / Preview / Zoom UX Polish (`?v=phase9e`, `662bbae`, `31b8eb2`)**: Added completely standalone `album-lookup.html` + `js/album-lookup.js` + `js/album-lookup-providers.mjs` (MusicBrainz release-groups filtered by `primarytype:album` + optional artist filter, serialized `>=1250ms` queue, session cache, Wikipedia album search fallback, CORS-safe Cover Art Archive `front-500` / Wikipedia cover lookup, live SVG preview via `renderCard`, direct SVG/PNG export, non-overwriting sheet fill & 1-step Undo transfer; skips any 3rd-studio-album ordinal calculation per owner instruction). Added `card.kind === "album"` handling in `js/svg-engine.js` (Album Name, Artist Name cleanly without `"Genre //"`, `EST. <Year>` + `NO. <Year>-<Abbr>`, `ALBUM PASS` tag) + JSON export/import round-trip (`js/export.js`, `js/app.js`). Follow-up (`?v=phase9e`, `662bbae`, `31b8eb2`): updated album abbreviation derivation (`album-lookup-providers.mjs`, `album-lookup.js`, `svg-engine.js`, `app.js`, `export.js`) to derive from the band/artist (`artistName` / `loc`) rather than album title; added `renderNfcBadge()` in `js/svg-engine.js` plus `#nfc-yt` (`With YT Music logo` / `nfc-only` mode toggle) and `#nfc-scale` (`50%`–`200%` right-anchored scale slider, `SET0.nfcWithYt` / `SET0.nfcScale`); added `removeCardPhoto()` with compact `Remove photo` buttons in sidebar card rows (`.row-remove-photo`) and Single Card View (`#pv-photo-remove`); wired `#pv-drag-photo` and `#pv-move-stamps` into Single Card View (`#pv`) via shared `bindCardStageInteractions()` with live photo/stamp DOM patching inside `#pvi` while keeping exports clean; and added scroll-to-zoom (`wheel`), trackpad pinch (`ctrlKey` + `wheel`), and touchscreen two-finger pinch-to-zoom (`activePpPointers` / `pinchState`) over `.pp` whenever photo drag is active (`31b8eb2`). - **Phase 10 Visiting Cards, Mirrored Card Backs, `P9-03` PDF Primary / SVG Code Dialog, & 2 Reference Borders (`6ea940f`, `2dd7072`, `?v=phase10`)**:
  - `P9-03` (`6ea940f`): Promoted `#pdf` (`Export PDF (300 dpi)`) to primary `.accent` topbar download button and `#mobile-export` (`Export PDF`), moved `#svg` into `.export-menu` (`Advanced`), and added `#svg-code-dialog` with per-page readonly `<textarea>` SVG blocks, `Embed font CSS` toggle (`serializeSheetSvg({ embedFonts })`), and 1-click Copy SVG buttons. Fixed mobile `max-width: 520px` `.export-menu > summary` padding/width so `"Advanced"` is never clipped to `40px`.
  - Borders (`2dd7072`): Added border styles `16` (`lattice` — **Lattice knot**, interlocking endless corner weave + scroll finials from `20261126_130121.heic`) and `17` (`keyfret` — **Key fret**, stepped Chinese meander corner fret from `20261126_130125.heic`) in `js/borders.mjs`, added to `BORDER_POOLS` in `js/randomiser.mjs`, excluded `15` (`none`) properly in `#rnd`, preserving `0..15` parity.
  - Phase 10 Visiting Cards & Mirrored Card Backs (`?v=phase10`): Added pure-JS zero-dependency ISO/IEC 18004 Byte-mode ECC-M QR generator (`js/qr.mjs`); appended `vc_eu` (`85×55 mm`), `vc_us` (`89×51 mm`), and `vc_90` (`90×50 mm`) to `SIZES` + `#corient` (`landscape` default / `portrait`) + `#vc-badge` (`qr-nfc` / `qr` / `nfc` / `none`) + `#card-back` mirrored back-page toggle (`SET0.cardBack`); adapted `computeLayout()`, `getCardPhotoRect()`, `renderCard()`, `tplSvg()`, `cutSvg()`, `stamps.mjs` (`CH < 204`), `randomiser.mjs`, `search.mjs`, `bulk-import.js`, `export.js`, `#pv`, and `VISITING_SAMPLE_CARDS` (`#smp-visiting`) while keeping all 5 legacy sizes untouched (`59.97 × 84.31 mm` verified). Added `renderCardBack()` for horizontally mirrored `.sheet.sheet-back` pages (`x_back = W - x_front - CWp`) and a clean centered rotated centerpiece stamp logo (`wear = 0`); theme and border inheritance were refined in Phase 10B-10C below. Verified across all `11` Node test suites and desktop + `390×844` browser QA (`0` console errors, `0` overflow).
  - Phase 10B-10C mirrored-back follow-up (`?v=phase10n`): backs resolve the matching card's theme/palette and per-card gradient stops, with a global toggle for the card's solid base colour. Border style and colors inherit from the matching card unless a back override is configured; `settings.cardBackBorderColorsByTheme` stores optional per-sheet hex overrides keyed by theme. Back paper patterns and centered stamp colour remain independently editable. Legacy sheets default to full theme mode and retain existing explicit custom-back settings.

## Phase 11A Provider Migration
- MusicBrainz search and Cover Art Archive requests have been removed from both lookup workspaces. Band Lookup defaults to TheAudioDB; Album Lookup defaults to iTunes. Wikipedia remains an alternative on both pages, and iTunes remains an alternative for bands.
- Album artwork now uses the iTunes result URL directly or the existing Wikipedia summary fallback. No card/save schema or JSON export behavior changed in this phase.
- Provider tests passed. Browser checks confirmed each default selection and successful live searches (TheAudioDB: Radiohead; iTunes: Comatose / Skillet). TheAudioDB's `r2.theaudiodb.com` image response still triggers a browser CORS resource error; this pre-existing limitation is the target of Phase 11B.

## Phase 11B JSON Photo Embedding
- JSON export now requests unique remote photos from the same-origin `/api/image-cache` endpoint and embeds validated raster data URLs while retaining each source in optional `photoUrl`. Existing card and sheet save formats are unchanged.
- The loopback server only fetches HTTPS URLs from TheAudioDB's image host and Apple's `is1`–`is5-ssl.mzstatic.com` image hosts. Redirect targets are revalidated; response MIME type must match a supported raster file signature. Per-image size is capped at 8 MiB, total raw image bytes at 32 MiB, request size at 1 MiB, URL count at 300, and aggregate fetch time at 20 seconds.
- The JSON exporter applies a strict 45 MiB serialized-output cap. Unsupported hosts, fetch failures, malformed responses, and per-image/aggregate limits leave photos as external URLs and are reported in the Sheet Editor status. Existing images are not rewritten in persistent sheet state.
- Endpoint tests cover approved URLs, redirect/content validation, deduplication, origin checks, and per-image size rejection. Node tests cover the export helper's deduplication, failure fallback, response validation, and size limit. Live integration confirmed a TheAudioDB Radiohead thumbnail was embedded by both the local endpoint and browser helper.
- Residual limitation: remote images from hosts outside the allowlist intentionally remain linked; exporting JSON above 45 MiB fails rather than downloading a file that violates the approved limit.

## Phase 12A Box Template Core
- The `Box template page` toggle sits beside `Cut template page` and appends a dieline to the normal sheet preview/export. It is off by default. A fitting net uses one A4 portrait or landscape page; if it does not fit, the generator splits front/back sections across two joinable A4 portrait sheets. Targets that exceed the two-page limit are rejected with an explicit message. All templates include cut/fold marks and a 50 mm scale check.
- Users choose a target card count and 100–700 gsm. The estimated uncoated-stock caliper determines box depth with 1 mm clearance; GSM is only an approximation and actual card thickness/capacity varies. The optional saved settings remain backward-compatible and use the existing history/autosave path.
- SVG, PNG, PDF, and print preserve the generated A4 page dimensions, including portrait/landscape box pages; shared card-size definitions keep generator geometry aligned with the renderer.
- Browser verification at 390 px confirmed no horizontal overflow; a wide visiting-card template printed at A4 landscape size, and a 78-card Tarot box produced two A4 portrait sections. An oversized target produced no template and a visible limit message. The SVG notch arc is browser-renderable without console errors; all 14 Node test files passed. Physical printing and joining the two sections still need manual validation.

## Phase 12B Box Appearance (`?v=phase12b-fix1`)
- Optional settings nested under `settings.boxTemplate.appearance` add separate front/back solid fills or linear gradients, gradient angle, a shared panel border colour/width, and editable stamps mirrored on both panels. Older sheets receive defaults without a migration.
- Box stamps reuse the shared sanitization and SVG renderer, are positioned within their panels, and are capped at 12. Colour pickers have validated hex companions; all appearance edits use the app's existing history/autosave behavior. Default panel markup remains unchanged.
- Focused tests cover default markup, solid/gradient panel styles, validation and stamp caps, and distinct mirrored stamp IDs across one- and two-section output. All 14 Node test files passed.
- Browser verification covered gradient rendering, border styling, hex synchronization, mirrored stamps, the 12-stamp cap, save/reload, stamp undo/redo, one-page Ticket and two-page Tarot output, zero console errors, and no horizontal overflow at 390 px.
- Residual manual check: physical printing at actual size and assembly of a customized two-sheet box, as noted in Phase 12A.
