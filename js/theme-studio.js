import { BUILTIN_THEMES, DEFAULT_CUSTOM, compileCustomTheme, getSavedCustomThemes, saveCustomThemesList } from "./themes.js?v=phase12a-fix3";
import { SAMPLE_CARDS } from "./storage.js?v=phase12a-fix3";
import { computeLayout, renderCard } from "./svg-engine.js?v=phase12a-fix3";
import { triggerDownload } from "./export.js?v=phase12a-fix3";
import { FONTCSS } from "./fonts.js?v=phase12a-fix3";
import { History } from "./history.mjs?v=phase12a-fix3";
import { bindTapTooltips, hydrateIcons } from "./icons.mjs?v=phase12a-fix3";
import { attachColorHexFields, syncColorHexFields } from "./color-controls.mjs?v=phase12a-fix3";
import { configForTheme, nextCustomThemeName, PREVIEW_OPTIONS, uniqueThemeName } from "./theme-studio-utils.mjs?v=phase12a-fix3";

const $ = id => document.getElementById(id);
const FIELD_MAP = {
  name: "ts_name", bg: "ts_bg", ink: "ts_ink", acc: "ts_acc", frame: "ts_frame", tape: "ts_tape",
  pa: "ts_pa", grad: "ts_grad", gs: "ts_gs", gl: "ts_gl"
};
const PALETTE_KEYS = ["bg", "ink", "acc", "frame", "tape", "pa", "grad", "gs", "gl"];
const PREVIEW_LAYOUT = computeLayout("a4", "ticket");
const DRAFT_HISTORY_LIMIT = 100;
const coalescingTimers = new Map();
const tileRecords = new Map();
let draftBaseline = { ...DEFAULT_CUSTOM };
let draftOriginTheme = null;
let draftPreviewUrl = "";
let selectedThemeKey = "";
let editingId = "";
let draftGradStops = null;
let draftGradOffsets = null;
let draftGradType = "";
let activeSourceFilter = "all";
let activeCategoryFilter = "all";
let searchFilterQuery = "";
let intersectionObserver;

const draftHistory = new History({ limit: DRAFT_HISTORY_LIMIT, onChange: updateHistoryControls });

function message(text) {
  $("st-msg").textContent = text;
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function blendHex(a, b, t = 0.5) {
  const pa = String(a || "#000000").match(/^#([0-9a-f]{6})$/i)?.[1] || "000000";
  const pb = String(b || "#000000").match(/^#([0-9a-f]{6})$/i)?.[1] || "000000";
  const mixCh = i => Math.round(
    Number.parseInt(pa.slice(i, i + 2), 16) * (1 - t) + Number.parseInt(pb.slice(i, i + 2), 16) * t
  ).toString(16).padStart(2, "0");
  return `#${mixCh(0)}${mixCh(2)}${mixCh(4)}`;
}

function readForm() {
  const config = {};
  for (const [key, id] of Object.entries(FIELD_MAP)) {
    const element = $(id);
    config[key] = element.type === "checkbox" ? element.checked : element.value;
  }
  config.gl = Number(config.gl);
  if (Array.isArray(draftGradStops) && draftGradStops.length >= 2) {
    config.gradStops = draftGradStops.slice(0, 4);
  }
  if (Array.isArray(draftGradOffsets) && draftGradOffsets.length >= 2) {
    config.gradStopOffsets = draftGradOffsets.slice(0, 4);
  }
  if (draftGradType) {
    config.gradType = draftGradType;
  }
  return config;
}

function writeForm(config) {
  const normalized = { ...DEFAULT_CUSTOM, ...config };
  for (const [key, id] of Object.entries(FIELD_MAP)) {
    const element = $(id);
    const value = normalized[key];
    if (element.type === "checkbox") element.checked = Boolean(value);
    else element.value = value ?? DEFAULT_CUSTOM[key] ?? "";
  }
  draftGradStops = Array.isArray(config?.gradStops) && config.gradStops.length >= 2
    ? config.gradStops.slice(0, 4)
    : null;
  draftGradOffsets = Array.isArray(config?.gradStopOffsets) && config.gradStopOffsets.length >= 2
    ? config.gradStopOffsets.slice(0, 4).map(n => Math.max(0, Math.min(100, Math.round(Number(n) || 0))))
    : null;
  draftGradType = typeof config?.gradType === "string" ? config.gradType : "";
  syncColorHexFields();
  updateGradientControls(true);
}

function updateGradientControls(rebuildSwatches = false) {
  const enabled = $("ts_grad").checked;
  $("grad-opts").hidden = !enabled;
  if ($("ts-sec-gradient") && enabled) $("ts-sec-gradient").open = true;
  const glVal = Number($("ts_gl").value);
  const value = `${Math.round(glVal * 100)}%`;
  $("ts_gl_value").textContent = value;
  $("ts_gl").setAttribute("aria-valuetext", value);
  if (enabled) renderTsGradSliderBar({ rebuildSwatches });
}

let tsActiveGradStop = 0;

function resolveTsStopsAndOffsets(config) {
  const activeRecord = tileRecords.get(selectedThemeKey);
  const stops = Array.isArray(draftGradStops) && draftGradStops.length >= 2
    ? draftGradStops.slice(0, 4)
    : (Array.isArray(activeRecord?.themeObj?.gradStops) && activeRecord.themeObj.gradStops.length >= 2
      ? activeRecord.themeObj.gradStops.slice(0, 4)
      : [config.gs || "#0b0b10", config.acc || "#ff5a36"]);
  const offsets = Array.isArray(draftGradOffsets) && draftGradOffsets.length === stops.length
    ? draftGradOffsets.slice()
    : stops.map((_, idx) => Math.round((idx / Math.max(1, stops.length - 1)) * 100));
  return { stops, offsets, activeRecord };
}

function renderTsGradSliderBar({ rebuildSwatches = false } = {}) {
  const bar = $("ts-grad-slider-bar");
  const stopsRow = $("ts-grad-stops-row");
  if (!bar) return;
  const config = readForm();
  const { stops, offsets, activeRecord } = resolveTsStopsAndOffsets(config);
  tsActiveGradStop = Math.max(0, Math.min(stops.length - 1, tsActiveGradStop));

  const paired = stops.map((hex, idx) => ({ hex, pct: offsets[idx], idx })).sort((a, b) => a.pct - b.pct);
  bar.style.background = `linear-gradient(90deg, ${paired.map(p => `${p.hex} ${p.pct}%`).join(", ")})`;

  const themeType = draftGradType || activeRecord?.themeObj?.gradType || (stops.length >= 4 ? "multi" : (stops.length === 3 ? "triple" : ""));
  if ($("ts_grad_type_label")) {
    $("ts_grad_type_label").textContent = themeType === "radial"
      ? "Radial"
      : (stops.length >= 4 ? "4-stop" : (stops.length === 3 ? "3-stop" : "Linear"));
  }
  if ($("ts_grad_add")) $("ts_grad_add").disabled = stops.length >= 4;
  if ($("ts_grad_remove")) $("ts_grad_remove").disabled = stops.length <= 2;

  bar.replaceChildren();
  for (let idx = 0; idx < stops.length - 1; idx++) {
    const midPct = Math.round((offsets[idx] + offsets[idx + 1]) / 2);
    const diamond = document.createElement("button");
    diamond.type = "button";
    diamond.className = "grad-midpoint-diamond";
    diamond.dataset.tsGradMid = String(idx);
    diamond.style.left = `${midPct}%`;
    diamond.setAttribute("aria-label", `Gradient midpoint between stop ${idx + 1} and ${idx + 2} (${midPct}%)`);
    bar.append(diamond);
  }

  stops.forEach((hex, idx) => {
    const thumb = document.createElement("button");
    thumb.type = "button";
    thumb.className = `grad-stop-thumb${idx === tsActiveGradStop ? " is-active" : ""}`;
    thumb.dataset.tsGradThumb = String(idx);
    thumb.style.left = `${offsets[idx]}%`;
    thumb.style.backgroundColor = hex;
    thumb.setAttribute("aria-label", `Gradient stop ${idx + 1} (${offsets[idx]}%)`);
    bar.append(thumb);
  });

  if (stopsRow) {
    const existingInputs = [...stopsRow.querySelectorAll("input[data-ts-grad-stop]")];
    if (rebuildSwatches || existingInputs.length !== stops.length) {
      stopsRow.innerHTML = stops.map((hex, idx) =>
        `<label class="swatch-control"><span>Stop ${idx + 1}</span><input type="color" data-ts-grad-stop="${idx}" aria-label="Gradient stop ${idx + 1}" value="${hex}"></label>`
      ).join("");
      attachColorHexFields(stopsRow);
    } else {
      stops.forEach((hex, idx) => {
        if (existingInputs[idx] && existingInputs[idx].value !== hex) existingInputs[idx].value = hex;
      });
      syncColorHexFields(stopsRow);
    }
  }
}

function samePalette(left, right) {
  return PALETTE_KEYS.every(key => left[key] === right[key])
    && JSON.stringify(left.gradStops || null) === JSON.stringify(right.gradStops || null)
    && JSON.stringify(left.gradStopOffsets || null) === JSON.stringify(right.gradStopOffsets || null)
    && (left.gradType || "") === (right.gradType || "");
}

function isDraftDirty() {
  return JSON.stringify(readForm()) !== JSON.stringify(draftBaseline);
}

function confirmDiscard(action) {
  return !isDraftDirty() || window.confirm(`Discard unsaved theme changes before ${action}?`);
}

function updateHistoryControls() {
  const undo = $("ts_undo");
  const redo = $("ts_redo");
  if (!undo || !redo) return;
  undo.disabled = !draftHistory.canUndo;
  redo.disabled = !draftHistory.canRedo;
  undo.setAttribute("aria-label", draftHistory.undoLabel);
  undo.dataset.tooltip = draftHistory.undoLabel;
  redo.setAttribute("aria-label", draftHistory.redoLabel);
  redo.dataset.tooltip = draftHistory.redoLabel;
}

function recordDraftChange(key, label) {
  const coalesceKey = `draft:${key}`;
  draftHistory.record(readForm(), label, coalesceKey);
  clearTimeout(coalescingTimers.get(coalesceKey));
  coalescingTimers.set(coalesceKey, setTimeout(() => {
    draftHistory.endCoalescing(coalesceKey);
    coalescingTimers.delete(coalesceKey);
  }, 600));
}

function finishDraftChange(key) {
  const coalesceKey = `draft:${key}`;
  clearTimeout(coalescingTimers.get(coalesceKey));
  coalescingTimers.delete(coalesceKey);
  draftHistory.endCoalescing(coalesceKey);
}

function clearCoalescing() {
  for (const timer of coalescingTimers.values()) clearTimeout(timer);
  coalescingTimers.clear();
}

function inferThemeCategory(config, themeObj) {
  const isGrad = Boolean(themeObj?.grad || config?.grad);
  const cat = String(themeObj?.cat || "");
  if (isGrad) {
    if (/\(Light\)|Light Presets/i.test(cat)) return "Light Gradient";
    if (/\(Dark\)|Dark Presets/i.test(cat)) return "Dark Gradient";
  } else if (themeObj?.grp === "Light" || themeObj?.grp === "Dark") {
    return themeObj.grp;
  }
  const sampleHex = themeObj?.bg || (isGrad ? (config?.gs || config?.bg) : config?.bg) || "";
  const hex = String(sampleHex).match(/^#([0-9a-f]{6})$/i)?.[1];
  const lumVal = hex
    ? (0.299 * Number.parseInt(hex.slice(0, 2), 16) + 0.587 * Number.parseInt(hex.slice(2, 4), 16) + 0.114 * Number.parseInt(hex.slice(4, 6), 16)) / 255
    : 0.2;
  if (isGrad) return lumVal > 0.54 ? "Light Gradient" : "Dark Gradient";
  return lumVal > 0.54 ? "Light" : "Dark";
}

function shortCategoryBadge(category) {
  if (category === "Light Gradient") return "Light Grad";
  if (category === "Dark Gradient") return "Dark Grad";
  return category;
}

function getThemeItems() {
  const builtins = Object.entries(BUILTIN_THEMES).map(([id, theme], index) => {
    const config = configForTheme(id, theme, DEFAULT_CUSTOM);
    return {
      key: `builtin:${id}`,
      id,
      type: "builtin",
      index,
      name: theme.n,
      category: inferThemeCategory(config, theme),
      catLabel: theme.cat || theme.grp || "Preset",
      config,
      themeObj: theme
    };
  });
  const saved = getSavedCustomThemes().map((item, index) => {
    const rawCfg = item.config || {};
    const config = {
      ...configForTheme(item.id, { config: rawCfg }, DEFAULT_CUSTOM),
      ...(Array.isArray(rawCfg.gradStops) && rawCfg.gradStops.length >= 2 ? { gradStops: rawCfg.gradStops.slice(0, 4) } : {}),
      ...(Array.isArray(rawCfg.gradStopOffsets) && rawCfg.gradStopOffsets.length >= 2 ? { gradStopOffsets: rawCfg.gradStopOffsets.slice(0, 4) } : {}),
      ...(typeof rawCfg.gradType === "string" && rawCfg.gradType ? { gradType: rawCfg.gradType } : {})
    };
    const category = inferThemeCategory(config, null);
    return {
      key: `saved:${item.id}`,
      id: item.id,
      type: "saved",
      index: builtins.length + index,
      name: String(item.config?.name || "Untitled theme"),
      category,
      catLabel: `Saved · ${category}`,
      config
    };
  });
  return [...builtins, ...saved];
}

function sampleIndexFor(record) {
  const selection = $("ts_sample").value;
  if (selection === "auto") return record.index % SAMPLE_CARDS.length;
  const index = Number(selection);
  return Number.isInteger(index) && SAMPLE_CARDS[index] ? index : 0;
}

function sampleForDraft(record) {
  if (record) return SAMPLE_CARDS[sampleIndexFor(record)];
  const selection = $("ts_sample").value;
  const index = selection === "auto" ? 0 : Number(selection);
  return SAMPLE_CARDS[index] || SAMPLE_CARDS[0];
}

function themeForRecord(record, config, override) {
  if (override) return override;
  if (record.type === "builtin" && record.key !== selectedThemeKey) return record.themeObj;
  if (record.type === "builtin" && draftOriginTheme && samePalette(config, draftBaseline)) return draftOriginTheme;
  return compileCustomTheme(config);
}

function previewMarkup(config, themeObj, card) {
  const rendered = renderCard(card, 0, {
    ...PREVIEW_OPTIONS,
    lay: PREVIEW_LAYOUT,
    themeObj
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="170" height="${PREVIEW_LAYOUT.CH}" viewBox="0 0 170 ${PREVIEW_LAYOUT.CH}"><defs><style>${FONTCSS}</style></defs>${rendered}</svg>`;
}

function setImageSource(image, markup) {
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
  image.src = url;
  return url;
}

function renderTile(record, configOverride, themeOverride) {
  const config = configOverride || (record.key === selectedThemeKey ? readForm() : record.config);
  const themeObj = themeForRecord(record, config, themeOverride);
  const sampleIndex = sampleIndexFor(record);
  const renderConfig = { ...config };
  delete renderConfig.name;
  const renderTheme = { ...themeObj };
  delete renderTheme.n;
  delete renderTheme.grp;
  delete renderTheme._raw;
  const fingerprint = JSON.stringify({ config: renderConfig, theme: renderTheme, sampleIndex });
  if (record.fingerprint !== fingerprint) {
    if (record.url) URL.revokeObjectURL(record.url);
    record.markup = previewMarkup(config, themeObj, SAMPLE_CARDS[sampleIndex]);
    record.fingerprint = fingerprint;
    record.url = setImageSource(record.image, record.markup);
  } else if (record.image.src !== record.url) {
    record.image.src = record.url;
  }
  if (record.key === selectedThemeKey) $("ts-preview-image").src = record.url;
}

function nearViewport(element) {
  const rect = element.getBoundingClientRect();
  return rect.bottom >= -240 && rect.top <= innerHeight + 240 && rect.right >= 0 && rect.left <= innerWidth;
}

function updateSelectionStyles() {
  for (const [key, record] of tileRecords) {
    const selected = key === selectedThemeKey;
    record.button?.classList.toggle("is-selected", selected);
    record.button?.setAttribute("aria-pressed", String(selected));
  }
  const isOpen = Boolean($("theme-editor").dataset.open);
  $("theme-editor").hidden = false;
  $("theme-workspace").classList.toggle("editor-open", isOpen);
  document.body.classList.toggle("theme-editor-open", isOpen && window.matchMedia("(max-width: 960px)").matches);
}

function openEditor() {
  $("theme-editor").dataset.open = "true";
  updateSelectionStyles();
}

function closeEditor() {
  delete $("theme-editor").dataset.open;
  updateSelectionStyles();
}

function syncNavAndFilterUi(items, visibleItems) {
  const builtinCount = items.filter(i => i.type === "builtin").length;
  const savedCount = items.filter(i => i.type === "saved").length;
  const setCount = (id, n) => { if ($(id)) $(id).textContent = String(n); };
  setCount("ts-count-all", items.length);
  setCount("ts-count-builtin", builtinCount);
  setCount("ts-count-saved", savedCount);
  setCount("ts-count-light", items.filter(i => i.category === "Light").length);
  setCount("ts-count-dark", items.filter(i => i.category === "Dark").length);
  setCount("ts-count-light-grad", items.filter(i => i.category === "Light Gradient").length);
  setCount("ts-count-dark-grad", items.filter(i => i.category === "Dark Gradient").length);
  setCount("ts-visible-count", `${visibleItems.length} ${visibleItems.length === 1 ? "theme" : "themes"}`);

  document.querySelectorAll("[data-ts-filter]").forEach(btn => {
    btn.setAttribute("aria-pressed", String(btn.dataset.tsFilter === activeSourceFilter));
  });
  document.querySelectorAll("[data-ts-cat]").forEach(btn => {
    btn.setAttribute("aria-pressed", String(btn.dataset.tsCat === activeCategoryFilter));
  });

  const sourceTitles = { all: "All Themes", builtin: "Built-in Themes", saved: "Saved Themes" };
  const catSuffix = activeCategoryFilter !== "all" ? ` · ${activeCategoryFilter}` : "";
  if ($("theme-studio-title")) {
    $("theme-studio-title").textContent = `${sourceTitles[activeSourceFilter] || "All Themes"}${catSuffix}`;
  }
  if ($("ts_search_clear")) $("ts_search_clear").hidden = !searchFilterQuery.trim();
}

function itemMatchesFilters(item) {
  if (activeSourceFilter !== "all" && item.type !== activeSourceFilter) return false;
  if (activeCategoryFilter !== "all" && item.category !== activeCategoryFilter) return false;
  const q = searchFilterQuery.trim().toLowerCase();
  if (q) {
    const hay = `${item.name} ${item.category} ${item.catLabel} ${item.type}`.toLowerCase();
    if (!q.split(/\s+/).every(tok => hay.includes(tok))) return false;
  }
  return true;
}

function renderGallery() {
  intersectionObserver?.disconnect();
  const items = getThemeItems();
  const visibleItems = items.filter(itemMatchesFilters);
  const liveKeys = new Set(items.map(item => item.key));
  for (const [key, record] of tileRecords) {
    if (!liveKeys.has(key)) {
      if (record.url) URL.revokeObjectURL(record.url);
      tileRecords.delete(key);
    }
  }

  const builtinGallery = $("builtin-gallery");
  const savedGallery = $("saved-gallery");
  builtinGallery.replaceChildren();
  savedGallery.replaceChildren();

  intersectionObserver = "IntersectionObserver" in window
    ? new IntersectionObserver(entries => {
        entries.filter(entry => entry.isIntersecting).forEach(entry => {
          const record = tileRecords.get(entry.target.dataset.themeKey);
          if (record) renderTile(record);
        });
      }, { rootMargin: "240px" })
    : null;

  items.forEach(item => {
    let record = tileRecords.get(item.key);
    if (!record) {
      record = { ...item, fingerprint: "", markup: "", url: "" };
      tileRecords.set(item.key, record);
    } else {
      Object.assign(record, item);
    }
  });

  const createTileButton = item => {
    const record = tileRecords.get(item.key);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "theme-tile";
    button.dataset.themeKey = item.key;
    button.setAttribute("aria-label", `${item.name} theme${item.type === "saved" ? ", Custom" : ""}`);
    button.setAttribute("aria-pressed", String(item.key === selectedThemeKey));
    button.innerHTML = `<span class="theme-tile-image"><img alt="" loading="lazy" decoding="async"></span><div class="theme-tile-meta"><span class="theme-tile-name">${escapeHtml(item.name)}</span><span class="theme-tile-sub">${escapeHtml(shortCategoryBadge(item.category))}</span></div>${item.type === "saved" ? '<span class="theme-custom-badge">Custom</span>' : ""}`;
    record.button = button;
    record.image = button.querySelector("img");
    if (record.url) record.image.src = record.url;
    button.addEventListener("click", () => selectTheme(item.key));
    return { button, record };
  };

  visibleItems.filter(i => i.type === "saved").forEach(item => {
    const { button, record } = createTileButton(item);
    savedGallery.append(button);
    if (intersectionObserver) intersectionObserver.observe(button);
    else renderTile(record);
  });

  const visibleBuiltin = visibleItems.filter(i => i.type === "builtin");
  const builtinSections = activeCategoryFilter === "all"
    ? [
        ["Light & Paper", visibleBuiltin.filter(i => i.category === "Light")],
        ["Dark & Neon", visibleBuiltin.filter(i => i.category === "Dark")],
        ["Light Gradients", visibleBuiltin.filter(i => i.category === "Light Gradient")],
        ["Dark Gradients", visibleBuiltin.filter(i => i.category === "Dark Gradient")]
      ].filter(([, list]) => list.length > 0)
    : [[null, visibleBuiltin]];

  builtinSections.forEach(([subTitle, list]) => {
    if (subTitle) {
      const sub = document.createElement("div");
      sub.className = "ts-gallery-subhead";
      sub.innerHTML = `<span>${escapeHtml(subTitle)}</span><span class="ts-subhead-count">${list.length}</span>`;
      builtinGallery.append(sub);
    }
    list.forEach(item => {
      const { button, record } = createTileButton(item);
      builtinGallery.append(button);
      if (intersectionObserver) intersectionObserver.observe(button);
      else renderTile(record);
    });
  });

  const hasSaved = savedGallery.children.length > 0;
  const hasBuiltin = builtinGallery.children.length > 0;
  if ($("saved-gallery-group")) $("saved-gallery-group").hidden = !hasSaved;
  if ($("builtin-gallery-group")) $("builtin-gallery-group").hidden = !hasBuiltin;
  if ($("ts-empty-state")) {
    $("ts-empty-state").hidden = hasSaved || hasBuiltin;
    if ($("ts-empty-text")) {
      $("ts-empty-text").textContent = (activeSourceFilter === "saved" && !items.some(i => i.type === "saved") && !searchFilterQuery.trim())
        ? "You haven't saved any custom themes yet."
        : "No themes match your current filter.";
    }
  }

  syncNavAndFilterUi(items, visibleItems);
  updateSelectionStyles();
  for (const item of visibleItems) {
    const record = tileRecords.get(item.key);
    if (record?.button && nearViewport(record.button) && record.fingerprint) renderTile(record);
  }
}

function setDraft(config, { baseline = config, originTheme = null, themeKey = "", savedId = "", openPanel = true } = {}) {
  clearCoalescing();
  selectedThemeKey = themeKey;
  editingId = savedId;
  draftOriginTheme = originTheme;
  tsActiveGradStop = 0;
  writeForm(config);
  const normalizedBaseline = { ...DEFAULT_CUSTOM, ...baseline };
  draftBaseline = {
    ...Object.fromEntries(Object.keys(FIELD_MAP).map(key => [key, normalizedBaseline[key]])),
    ...(Array.isArray(normalizedBaseline.gradStops) && normalizedBaseline.gradStops.length >= 2 ? { gradStops: normalizedBaseline.gradStops.slice(0, 4) } : {}),
    ...(Array.isArray(normalizedBaseline.gradStopOffsets) && normalizedBaseline.gradStopOffsets.length >= 2 ? { gradStopOffsets: normalizedBaseline.gradStopOffsets.slice(0, 4) } : {}),
    ...(normalizedBaseline.gradType ? { gradType: normalizedBaseline.gradType } : {})
  };
  draftHistory.initialize(readForm());
  $("theme-editor-title").textContent = String(config.name || "New theme");
  const activeRecord = tileRecords.get(themeKey);
  if ($("ts-editor-kicker")) {
    $("ts-editor-kicker").textContent = savedId ? "Saved Theme" : (themeKey ? "Built-in Preset" : "New Draft");
  }
  if ($("ts-editor-meta")) {
    $("ts-editor-meta").textContent = activeRecord?.catLabel || (savedId ? "Saved Custom Theme" : "Unsaved Draft");
  }
  $("ts_update").hidden = !editingId;
  $("ts_duplicate").hidden = !editingId;
  $("ts_delete").hidden = !editingId;
  updateSelectionStyles();
  if (openPanel) openEditor();
  renderDraftPreview();
}

function selectTheme(key) {
  if (key === selectedThemeKey) {
    openEditor();
    return;
  }
  if (!confirmDiscard("switching themes")) return;
  const record = tileRecords.get(key);
  if (!record) return;
  if (selectedThemeKey) {
    const previous = tileRecords.get(selectedThemeKey);
    if (previous && previous.type === "builtin") renderTile(previous, previous.config, previous.themeObj);
    else if (previous) renderTile(previous, previous.config);
  }
  const config = { ...record.config };
  setDraft(config, {
    baseline: config,
    originTheme: record.type === "builtin" ? record.themeObj : null,
    themeKey: key,
    savedId: record.type === "saved" ? record.id : ""
  });
  message(`Editing "${record.name}".`);
}

function renderDraftPreview() {
  updateGradientControls();
  const config = readForm();
  const selected = tileRecords.get(selectedThemeKey);
  if (selected) {
    renderTile(selected, config);
    return;
  }
  const markup = previewMarkup(config, compileCustomTheme(config), sampleForDraft(null));
  if (draftPreviewUrl) URL.revokeObjectURL(draftPreviewUrl);
  draftPreviewUrl = setImageSource($("ts-preview-image"), markup);
}

function bindDraftControls() {
  document.querySelectorAll("[data-ts]").forEach(element => {
    const key = Object.keys(FIELD_MAP).find(field => FIELD_MAP[field] === element.id);
    const label = element.id === "ts_name" ? "change theme name"
      : element.id === "ts_gl" ? "change accent lightness"
        : element.type === "checkbox" ? `toggle ${element.id === "ts_grad" ? "gradient background" : "photo accent"}`
          : `change ${element.labels?.[0]?.textContent?.trim().toLowerCase() || "theme colour"}`;
    const historyKey = key || element.id;
    element.addEventListener("input", () => {
      if (element.id === "ts_name" && $("theme-editor-title")) {
        $("theme-editor-title").textContent = element.value.trim() || "Untitled theme";
      }
      renderDraftPreview();
      recordDraftChange(historyKey, label);
    });
    element.addEventListener("change", () => {
      renderDraftPreview();
      if (!draftHistory.isCoalescing(`draft:${historyKey}`)) recordDraftChange(historyKey, label);
      finishDraftChange(historyKey);
    });
    element.addEventListener("blur", () => finishDraftChange(historyKey));
  });
}

function existingThemeNames(exceptId = "") {
  return [
    ...Object.values(BUILTIN_THEMES).map(theme => theme.n),
    ...getSavedCustomThemes()
      .filter(theme => theme.id !== exceptId)
      .map(theme => theme.config?.name || "Untitled theme")
  ];
}

function createThemeId() {
  return globalThis.crypto?.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function persistTheme(item, replaceId = "") {
  const themes = getSavedCustomThemes();
  if (replaceId) {
    const index = themes.findIndex(theme => theme.id === replaceId);
    if (index < 0) {
      message("This saved theme no longer exists. Reload the library before updating.");
      return false;
    }
    themes[index] = item;
  } else {
    themes.push(item);
  }
  if (!saveCustomThemesList(themes)) {
    message("Could not save the theme library. Check browser storage availability and try again.");
    return false;
  }
  return true;
}

function afterSave(item, status) {
  editingId = item.id;
  selectedThemeKey = `saved:${item.id}`;
  draftOriginTheme = null;
  $("theme-editor-title").textContent = String(item.config.name || "New theme");
  if ($("ts-editor-kicker")) $("ts-editor-kicker").textContent = "Saved Theme";
  $("ts_update").hidden = false;
  $("ts_duplicate").hidden = false;
  $("ts_delete").hidden = false;
  draftBaseline = { ...item.config };
  writeForm(item.config);
  draftHistory.initialize(readForm());
  if (activeSourceFilter === "builtin") activeSourceFilter = "all";
  if (activeCategoryFilter !== "all" && inferThemeCategory(item.config, null) !== activeCategoryFilter) {
    activeCategoryFilter = "all";
  }
  renderGallery();
  if ($("ts-editor-meta")) $("ts-editor-meta").textContent = tileRecords.get(selectedThemeKey)?.catLabel || "Saved Custom Theme";
  openEditor();
  renderDraftPreview();
  tileRecords.get(selectedThemeKey)?.button?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  message(status);
}

function saveAsNewTheme() {
  const config = readForm();
  config.name = nextCustomThemeName(config.name, existingThemeNames());
  const item = { id: createThemeId(), config };
  if (!persistTheme(item)) return;
  afterSave(item, `Saved "${config.name}" as a new custom theme.`);
}

function updateTheme() {
  if (!editingId) return;
  const config = readForm();
  config.name = uniqueThemeName(config.name, existingThemeNames(editingId));
  const item = { id: editingId, config };
  if (!persistTheme(item, editingId)) return;
  afterSave(item, `Updated "${config.name}".`);
}

function duplicateTheme() {
  if (!editingId) return;
  const config = readForm();
  config.name = nextCustomThemeName(config.name, existingThemeNames());
  const item = { id: createThemeId(), config };
  if (!persistTheme(item)) return;
  afterSave(item, `Duplicated as "${config.name}".`);
}

function deleteTheme() {
  if (!editingId) return;
  const target = getSavedCustomThemes().find(theme => theme.id === editingId);
  if (!target) {
    message("This saved theme no longer exists.");
    return;
  }
  const prompt = isDraftDirty()
    ? `Delete "${target.config?.name || "Untitled theme"}" and discard its unsaved changes?`
    : `Delete "${target.config?.name || "Untitled theme"}"?`;
  if (!window.confirm(prompt)) return;
  const remaining = getSavedCustomThemes().filter(theme => theme.id !== editingId);
  if (!saveCustomThemesList(remaining)) {
    message("Could not delete the theme. Check browser storage availability and try again.");
    return;
  }
  selectedThemeKey = "";
  setDraft(DEFAULT_CUSTOM, { baseline: DEFAULT_CUSTOM });
  closeEditor();
  renderGallery();
  message("Theme deleted.");
}

function newTheme() {
  if (!confirmDiscard("starting a new draft")) return;
  setDraft(DEFAULT_CUSTOM, { baseline: DEFAULT_CUSTOM });
  message("Started a new theme draft.");
}

function exportTheme() {
  triggerDownload(new Blob([JSON.stringify({ config: readForm() }, null, 2)], { type: "application/json" }), "ticket-theme.json");
  message("Theme JSON exported.");
}

function normalizeImportedTheme(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("The file must contain a theme object.");
  const normalized = { ...DEFAULT_CUSTOM };
  for (const [key, id] of Object.entries(FIELD_MAP)) {
    const element = $(id);
    if (Object.hasOwn(config, key)) {
      normalized[key] = element.type === "checkbox" ? Boolean(config[key]) : config[key];
    }
  }
  if (typeof normalized.name !== "string") throw new Error("Theme name must be text.");
  normalized.name = normalized.name.trim().slice(0, 60) || "Untitled theme";
  for (const key of ["bg", "ink", "acc", "frame", "tape", "gs"]) {
    if (typeof normalized[key] !== "string" || !/^#[0-9a-f]{6}$/i.test(normalized[key])) {
      throw new Error(`${key} must be a 6-digit hex colour.`);
    }
  }
  normalized.gl = Number(normalized.gl);
  if (!Number.isFinite(normalized.gl)) normalized.gl = DEFAULT_CUSTOM.gl;
  normalized.gl = Math.max(0.2, Math.min(0.85, normalized.gl));
  normalized.pa = normalized.pa === true || normalized.pa === "true" || normalized.pa === 1 || normalized.pa === "1";
  normalized.grad = normalized.grad === true || normalized.grad === "true" || normalized.grad === 1 || normalized.grad === "1";
  if (Array.isArray(config.gradStops) && config.gradStops.length >= 2) {
    const validStops = config.gradStops.filter(s => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s)).slice(0, 4);
    if (validStops.length >= 2) normalized.gradStops = validStops;
  }
  if (Array.isArray(config.gradStopOffsets) && config.gradStopOffsets.length >= 2) {
    normalized.gradStopOffsets = config.gradStopOffsets.slice(0, 4).map(n => Math.max(0, Math.min(100, Math.round(Number(n) || 0))));
  }
  if (typeof config.gradType === "string" && ["radial", "triple", "multi", ""].includes(config.gradType)) {
    if (config.gradType) normalized.gradType = config.gradType;
  }
  normalized.name = uniqueThemeName(normalized.name, existingThemeNames());
  return normalized;
}

async function importTheme(file) {
  if (!confirmDiscard("importing a theme")) return;
  try {
    const payload = JSON.parse(await file.text());
    const normalized = normalizeImportedTheme(payload.config || payload);
    setDraft(normalized, { baseline: DEFAULT_CUSTOM });
    message(`Imported "${normalized.name}" as a draft. Save it to add it to the library.`);
  } catch (error) {
    message(`Could not import theme: ${error instanceof Error ? error.message : "Invalid theme file."}`);
  }
}

function isTextEditingTarget(target) {
  if (!(target instanceof HTMLElement) || target.isContentEditable) return Boolean(target?.isContentEditable);
  if (target.tagName === "TEXTAREA") return true;
  if (target.tagName !== "INPUT") return false;
  return ["text", "search", "url", "email", "password", "tel"].includes(target.type);
}

function bindKeyboardHistory() {
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && $("theme-editor").dataset.open) {
      closeEditor();
      return;
    }
    if (!(event.metaKey || event.ctrlKey) || event.altKey || isTextEditingTarget(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === "z" && event.shiftKey) {
      event.preventDefault();
      redoDraft();
    } else if (key === "z") {
      event.preventDefault();
      undoDraft();
    } else if (key === "y") {
      event.preventDefault();
      redoDraft();
    }
  });
}

function undoDraft() {
  const result = draftHistory.undo();
  if (result) {
    writeForm(result.snapshot);
    renderDraftPreview();
  }
}

function redoDraft() {
  const result = draftHistory.redo();
  if (result) {
    writeForm(result.snapshot);
    renderDraftPreview();
  }
}

function bind() {
  document.querySelectorAll("[data-ts-filter]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeSourceFilter = btn.dataset.tsFilter || "all";
      renderGallery();
    });
  });
  document.querySelectorAll("[data-ts-cat]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeCategoryFilter = btn.dataset.tsCat || "all";
      renderGallery();
    });
  });
  $("ts_search")?.addEventListener("input", event => {
    searchFilterQuery = event.target.value;
    renderGallery();
  });
  $("ts_search_clear")?.addEventListener("click", () => {
    searchFilterQuery = "";
    if ($("ts_search")) {
      $("ts_search").value = "";
      $("ts_search").focus();
    }
    renderGallery();
  });
  $("ts_clear_filters")?.addEventListener("click", () => {
    activeSourceFilter = "all";
    activeCategoryFilter = "all";
    searchFilterQuery = "";
    if ($("ts_search")) $("ts_search").value = "";
    renderGallery();
  });
  $("ts_empty_new")?.addEventListener("click", newTheme);

  const ensureDraftGradientArrays = () => {
    const config = readForm();
    const { stops, offsets, activeRecord } = resolveTsStopsAndOffsets(config);
    draftGradStops = stops.slice();
    draftGradOffsets = offsets.slice();
    if (!draftGradType) {
      draftGradType = activeRecord?.themeObj?.gradType || (stops.length >= 4 ? "multi" : (stops.length === 3 ? "triple" : ""));
    }
    return { stops: draftGradStops, offsets: draftGradOffsets };
  };

  $("ts-grad-stops-row")?.addEventListener("input", event => {
    const input = event.target.closest?.("input[data-ts-grad-stop]");
    if (!input) return;
    const idx = Number(input.dataset.tsGradStop);
    if (!/^#[0-9a-f]{6}$/i.test(input.value)) return;
    const { stops } = ensureDraftGradientArrays();
    stops[idx] = input.value.toLowerCase();
    if (idx === 0 && $("ts_gs")) $("ts_gs").value = stops[0];
    renderTsGradSliderBar({ rebuildSwatches: false });
    renderDraftPreview();
    recordDraftChange(`grad-stop:${idx}`, "change gradient colour");
  });
  $("ts-grad-stops-row")?.addEventListener("change", event => {
    const input = event.target.closest?.("input[data-ts-grad-stop]");
    if (!input) return;
    finishDraftChange(`grad-stop:${input.dataset.tsGradStop}`);
  });

  $("ts_grad_add")?.addEventListener("click", () => {
    const { stops, offsets } = ensureDraftGradientArrays();
    if (stops.length >= 4) return;
    const insertAfter = Math.max(0, Math.min(stops.length - 2, tsActiveGradStop));
    const midHex = blendHex(stops[insertAfter], stops[insertAfter + 1], 0.5);
    const midPct = Math.round((offsets[insertAfter] + offsets[insertAfter + 1]) / 2);
    stops.splice(insertAfter + 1, 0, midHex);
    offsets.splice(insertAfter + 1, 0, midPct);
    tsActiveGradStop = insertAfter + 1;
    if (draftGradType !== "radial") {
      draftGradType = stops.length >= 4 ? "multi" : (stops.length === 3 ? "triple" : "");
    }
    renderTsGradSliderBar({ rebuildSwatches: true });
    renderDraftPreview();
    recordDraftChange("grad-add", "add gradient colour");
    finishDraftChange("grad-add");
  });

  $("ts_grad_remove")?.addEventListener("click", () => {
    const { stops, offsets } = ensureDraftGradientArrays();
    if (stops.length <= 2) return;
    const rmIdx = Math.max(0, Math.min(stops.length - 1, tsActiveGradStop));
    stops.splice(rmIdx, 1);
    offsets.splice(rmIdx, 1);
    tsActiveGradStop = Math.max(0, Math.min(stops.length - 1, rmIdx));
    if ($("ts_gs")) $("ts_gs").value = stops[0];
    if (draftGradType !== "radial") {
      draftGradType = stops.length >= 4 ? "multi" : (stops.length === 3 ? "triple" : "");
    }
    renderTsGradSliderBar({ rebuildSwatches: true });
    renderDraftPreview();
    recordDraftChange("grad-rem", "remove gradient colour");
    finishDraftChange("grad-rem");
  });

  $("ts-grad-slider-bar")?.addEventListener("pointerdown", event => {
    const bar = $("ts-grad-slider-bar");
    const midEl = event.target.closest?.("[data-ts-grad-mid]");
    const thumbEl = event.target.closest?.("[data-ts-grad-thumb]");
    const rect = bar.getBoundingClientRect();
    const { stops, offsets } = ensureDraftGradientArrays();

    if (midEl) {
      const mIdx = Number(midEl.dataset.tsGradMid);
      const startLeft = offsets[mIdx];
      const startRight = offsets[mIdx + 1];
      const initialMid = (startLeft + startRight) / 2;
      const updateMid = clientX => {
        const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * 100)));
        const delta = pct - initialMid;
        offsets[mIdx] = Math.max(0, Math.min(100, Math.round(startLeft + delta)));
        offsets[mIdx + 1] = Math.max(0, Math.min(100, Math.round(startRight + delta)));
        renderTsGradSliderBar({ rebuildSwatches: false });
        renderDraftPreview();
        recordDraftChange("grad-mid", "adjust gradient midpoint");
      };
      bar.setPointerCapture?.(event.pointerId);
      const onMove = ev => updateMid(ev.clientX);
      const onUp = () => {
        bar.removeEventListener("pointermove", onMove);
        bar.removeEventListener("pointerup", onUp);
        bar.removeEventListener("pointercancel", onUp);
        finishDraftChange("grad-mid");
      };
      bar.addEventListener("pointermove", onMove);
      bar.addEventListener("pointerup", onUp);
      bar.addEventListener("pointercancel", onUp);
      return;
    }

    if (!thumbEl && stops.length < 4) {
      const clickPct = Math.max(0, Math.min(100, Math.round(((event.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
      let insertAt = stops.length;
      for (let i = 0; i < offsets.length; i++) {
        if (clickPct < offsets[i]) { insertAt = i; break; }
      }
      const leftIdx = Math.max(0, insertAt - 1);
      const rightIdx = Math.min(stops.length - 1, insertAt);
      const span = Math.max(1, offsets[rightIdx] - offsets[leftIdx]);
      const t = Math.max(0, Math.min(1, (clickPct - offsets[leftIdx]) / span));
      const newHex = blendHex(stops[leftIdx], stops[rightIdx], t);
      stops.splice(insertAt, 0, newHex);
      offsets.splice(insertAt, 0, clickPct);
      tsActiveGradStop = insertAt;
      if (draftGradType !== "radial") {
        draftGradType = stops.length >= 4 ? "multi" : (stops.length === 3 ? "triple" : "");
      }
      renderTsGradSliderBar({ rebuildSwatches: true });
      renderDraftPreview();
      recordDraftChange("grad-add", "add gradient colour");
      finishDraftChange("grad-add");
      return;
    }

    let idx = thumbEl ? Number(thumbEl.dataset.tsGradThumb) : 0;
    if (!thumbEl) {
      const clickPct = Math.max(0, Math.min(100, Math.round(((event.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
      let bestDist = Infinity;
      offsets.forEach((p, i) => {
        const d = Math.abs(p - clickPct);
        if (d < bestDist) { bestDist = d; idx = i; }
      });
    }
    tsActiveGradStop = idx;
    renderTsGradSliderBar({ rebuildSwatches: false });
    const updatePos = clientX => {
      const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * 100)));
      offsets[idx] = pct;
      renderTsGradSliderBar({ rebuildSwatches: false });
      renderDraftPreview();
      recordDraftChange("grad-pos", "slide gradient colour");
    };
    bar.setPointerCapture?.(event.pointerId);
    const onMove = ev => updatePos(ev.clientX);
    const onUp = () => {
      bar.removeEventListener("pointermove", onMove);
      bar.removeEventListener("pointerup", onUp);
      bar.removeEventListener("pointercancel", onUp);
      finishDraftChange("grad-pos");
    };
    bar.addEventListener("pointermove", onMove);
    bar.addEventListener("pointerup", onUp);
    bar.addEventListener("pointercancel", onUp);
  });
  $("ts_sample").addEventListener("change", () => {
    for (const record of tileRecords.values()) {
      if (record.button?.isConnected && (nearViewport(record.button) || record.key === selectedThemeKey)) renderTile(record);
    }
    if (selectedThemeKey) renderDraftPreview();
    else renderDraftPreview();
  });
  $("ts_new_btn").addEventListener("click", newTheme);
  $("ts_save_new").addEventListener("click", saveAsNewTheme);
  $("ts_update").addEventListener("click", updateTheme);
  $("ts_duplicate").addEventListener("click", duplicateTheme);
  $("ts_delete").addEventListener("click", deleteTheme);
  $("ts_undo").addEventListener("click", undoDraft);
  $("ts_redo").addEventListener("click", redoDraft);
  $("ts_close").addEventListener("click", closeEditor);
  $("ts_export_btn").addEventListener("click", exportTheme);
  $("ts_import_btn").addEventListener("click", () => $("ts_import_file").click());
  $("ts_import_file").addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (file) importTheme(file);
    event.target.value = "";
  });
  window.addEventListener("resize", updateSelectionStyles);
  window.addEventListener("beforeunload", event => {
    if (!isDraftDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  });
  bindDraftControls();
  bindKeyboardHistory();
}

function init() {
  hydrateIcons();
  bindTapTooltips();
  attachColorHexFields();
  $("ts_sample").insertAdjacentHTML("beforeend", SAMPLE_CARDS.map((card, index) => `<option value="${index}">${escapeHtml(card.title)}</option>`).join(""));
  writeForm(DEFAULT_CUSTOM);
  draftBaseline = readForm();
  draftHistory.initialize(readForm());
  bind();
  renderGallery();
  const initialRecord = tileRecords.get("builtin:cream") || tileRecords.values().next().value;
  if (initialRecord) {
    setDraft({ ...initialRecord.config }, {
      baseline: { ...initialRecord.config },
      originTheme: initialRecord.type === "builtin" ? initialRecord.themeObj : null,
      themeKey: initialRecord.key,
      savedId: initialRecord.type === "saved" ? initialRecord.id : "",
      openPanel: !window.matchMedia("(max-width: 960px)").matches
    });
  }
  updateHistoryControls();
}

init();
