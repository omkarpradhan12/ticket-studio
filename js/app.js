import { DEFAULT_CARDS, SET0, VISITING_SAMPLE_CARDS, blankCard, loadSession, persistSession, clearSession } from "./storage.js?v=phase12c-fix3";
import { BUILTIN_THEMES, CUSTOM, DEFAULT_CUSTOM, THEMES, buildCustom, getGroupedThemes, populateThemeSelect, renderThemeThumbSvg } from "./themes.js?v=phase12c-fix3";
import { processImageFile, processImageUrl, fetchServerCachedImageMap, sampleImageColor, hslToHex, hexToHS } from "./image-utils.js?v=phase12c-fix3";
import { searchOnlineBands } from "./band-lookup-providers.mjs?v=phase12c-fix3";
import { searchOnlineAlbums } from "./album-lookup-providers.mjs?v=phase12c-fix3";
import { CW, PAPER_PATTERNS, SIZES, STAMPS, computeLayout, fitBox, getCardPhotoRect, isVisitingSize, renderCard, renderCardBack, renderPaperPatternSwatchSvg, resolveCardKind, resolvePatternStrokeColor, tplSvg, cutSvg, regMarksSvg, abbr, hueOf } from "./svg-engine.js?v=phase12c-fix3";
import { isIntermittentPattern } from "./paper-patterns.mjs?v=phase12c-fix3";
import { buildProjectPayload, exportAllSvgs, exportAllPngs, exportCardPrinterZip, exportPdf, exportProjectJson, serializeSheetSvg, triggerDownload, rasterizeSvg } from "./export.js?v=phase12c-fix3";
import { createProjectSaveStore } from "./project-saves.mjs?v=phase12c-fix3";
import { FONTCSS, injectFonts } from "./fonts.js?v=phase12c-fix3";
import { History } from "./history.mjs?v=phase12c-fix3";
import { bindTapTooltips, hydrateIcons, iconMarkup } from "./icons.mjs?v=phase12c-fix3";
import { attachColorHexFields, syncColorHexFields } from "./color-controls.mjs?v=phase12c-fix3";
import {
  BORDER_STYLES,
  compactBorderOverrides,
  getBorderPresets,
  getBorderStyleMeta,
  hasBorderOverrides,
  renderBorderSwatchSvg,
  resolveBorderConfig,
  resolveBorderColor,
  sanitizeBorderPatch,
  saveBorderPresetsList,
  uniquePresetName
} from "./borders.mjs?v=phase12c-fix3";
import {
  EXTRA_STAMP_MAX,
  SKINDS,
  STAMP_OPTIONS,
  clampStampNorm,
  clampStampScale,
  compactStampStyle,
  getStampPresets,
  getStampShapeName,
  hasStampStyleOverrides,
  normalizeAngle,
  normalizeExtraStamp,
  renderStampSwatchSvg,
  resolveStampStyle,
  resolveStampTransform,
  sanitizeExtraStamps,
  sanitizeStampOverride,
  sanitizeStampStyle,
  saveStampPresetsList,
  snapStampNorm,
  uniqueStampPresetName
} from "./stamps.mjs?v=phase12c-fix3";
import {
  CARD_STYLE_OVERRIDE_KEYS,
  MAX_CARDS_LIMIT,
  blendHex,
  clearCardStylingRecord,
  compactCardBackOverrides,
  hasCustomCardStyling,
  hslObjectToHex,
  normalizeHex,
  sanitizeCardBackOverrides,
  sanitizeCardStyleOverrides
} from "./card-styles.mjs?v=phase12c-fix3";
import { buildSingleCardSvg, resolveCardNfcUrl } from "./companion-utils.mjs?v=phase12c-fix3";
import {
  generateSeed,
  getSurprisePrefs,
  saveSurprisePrefs,
  surpriseCardsBatch
} from "./randomiser.mjs?v=phase12c-fix3";
import {
  cardSearchHaystack,
  debounce,
  filterCardIndices,
  formatSearchCount
} from "./search.mjs?v=phase12c-fix3";
import { bindGradientSliderBar, renderGradientSliderBar } from "./gradient-slider.mjs?v=phase12c-fix3";
import {
  BOX_TEMPLATE_DEFAULTS,
  BOX_TEMPLATE_STAMP_DEFAULT_SCALE,
  BOX_TEMPLATE_STAMP_MAX,
  BOX_TEMPLATE_STAMP_SCALE_MAX,
  BOX_TEMPLATE_STAMP_SCALE_MIN,
  clampBoxStampPosition,
  createBoxTemplatePages,
  normalizeBoxTemplateSettings,
  renderBox3dFaces,
  sanitizeBoxTemplateStamps
} from "./box-template.mjs?v=phase12c-fix3";

const MOUNT_NAMES = {
  "0": "Tape",
  "1": "Pins",
  "2": "Corners",
  "3": "None",
  "4": "Washi tape",
  "5": "Brads",
  "6": "Paperclip",
  "7": "Staples",
  "8": "Wax seal"
};

const $ = id => document.getElementById(id);
const MAX_CARDS = MAX_CARDS_LIMIT;
const SURPRISE_STRENGTH_LABELS = ["Subtle", "Normal", "Wild"];
const HISTORY_LIMIT = 100;
const SETTINGS_FIELDS = {
  sheetTitle: "sheet-title",
  style: "style", titleFont: "tfont", titleScale: "title-size",
  subFont: "sfont", subScale: "sub-size",
  doors: "gdoors", side: "gside", leftMargin: "gleft", admitText: "gadmit", passText: "gpass",
  stamp: "gstamp", stampYear: "gsyear", stampSize: "ssize",
  stampColor: "scol", stampWear: "wear", borderWear: "bwear",
  gradientSpread: "gspread", gradMode: "grad-mode", paper: "paper", cardSize: "csize", cardKind: "card-kind",
  cutterCorners: "crad", bleedMm: "bleed-mm",
  grain: "tgr", edgeWear: "tew", scuffs: "tsc", scuffRotation: "tsc-rot",
  paperPattern: "paper-pattern", paperPatternOpacity: "paper-pattern-opacity",
  paperPatternScale: "paper-pattern-scale",
  paperPatternColorMode: "paper-pattern-color-mode", paperPatternColor: "paper-pattern-color",
  cornerHardware: "corner-hw",
  yearBadge: "design-badge", tearStyle: "design-tear", photoFilter: "design-filter",
  nfcStyle: "nfc-platform", nfcScale: "nfc-scale",
  cardOrientation: "corient", vcBadge: "vc-badge",
  cardBackBgMode: "card-back-bg-mode", cardBackBgColor: "card-back-bg-color",
  cardBackGradMode: "card-back-grad-mode", cardBackGradAngle: "card-back-grad-angle", cardBackGradSpread: "card-back-grad-spread",
  cardBackPaperPattern: "card-back-paper-pattern", cardBackPaperPatternOpacity: "card-back-paper-opacity",
  cardBackPaperPatternScale: "card-back-paper-scale",
  cardBackPaperPatternColorMode: "card-back-paper-color-mode", cardBackPaperPatternColor: "card-back-paper-color",
  cardBackBorderStyle: "card-back-border-style",
  cardBackBorderColorMode: "card-back-border-mode", cardBackBorderColor: "card-back-border-color",
  cardBackLogoColorMode: "card-back-logo-mode", cardBackLogoColor: "card-back-logo-color",
  cardBackStampShape: "card-back-stamp-shape",
  cardBackStampText: "card-back-stamp-text", cardBackStampYear: "card-back-stamp-year",
  cardBackStampFill: "card-back-stamp-fill",
  cardBackStampWashLevel: "card-back-stamp-wash-level",
  cardBackStampWashMode: "card-back-stamp-wash-mode",
  cardBackStampWashColor: "card-back-stamp-wash-color",
  cardBackStampWear: "card-back-stamp-wear", cardBackStampOpacity: "card-back-stamp-opacity",
  cardBackStampScale: "card-back-stamp-scale", cardBackStampRotation: "card-back-stamp-rotation"
};
const CHECK_FIELDS = {
  cropMarks: "marks", bleed: "bleed", lockTicketRatio: "lock-ticket-ratio", cardBack: "card-back", cardBackUseBaseColor: "card-back-use-base-color", nfc: "nfc", cutTemplate: "tpl",
  boxTemplateEnabled: "box-template",
  stampAuto: "sauto", regMarks: "regmarks", punchHole: "punch",
  centerTitle: "design-center", yearBadgeWashed: "design-badge-washed",
  tearNotches: "design-notches", halftone: "design-halftone"
};
const CUSTOM_FIELDS = ["bg", "ink", "acc", "tape", "pa", "grad"];

const initialCards = DEFAULT_CARDS.map(c => ({ ...c }));
const studioState = {
  cards: initialCards,
  count: initialCards.length,
  selectedCard: 0,
  activePage: 0,
  pageThemes: [],
  gradientAngle: SET0.gradientAngle,
  gradStopOffsets: [],
  cardBackGradStops: SET0.cardBackGradStops.slice(),
  cardBackGradStopOffsets: SET0.cardBackGradStopOffsets.slice(),
  cardBackBorderColorsByTheme: {},
  borderStyle: SET0.borderStyle,
  borderConfig: undefined,
  stampShape: SET0.stampShape,
  stampStyle: undefined,
  extraStamps: [],
  paperPatternSeed: SET0.paperPatternSeed || 101,
  cardBackPaperPatternSeed: SET0.cardBackPaperPatternSeed || 202,
  quickColors: undefined,
  settings: {
    customTheme: { ...CUSTOM },
    boxTemplate: normalizeBoxTemplateSettings(SET0.boxTemplate)
  }
};
let lastSwatchThemeKey = "";
let lastStampSwatchKey = "";
let lastBuiltRowsPerPage = 0;
let lastBuiltLayoutKind = "";
const cardIds = new WeakMap();
let nextCardId = 0;
let currentLayout;
let renderFrame = 0;
let saveTimer;
let dragState = null;
let pinchState = null;
let stampDragState = null;
const activePpPointers = new Map();
const photoZoomWheelTimers = new Map();
let dragPhotoMode = false;
let moveStampsMode = false;
let selectedStampIndex = 0;
let selectedCards = new Set([0]);
let activeRailPanel = "cards";
let activeGradientStopIndex = 0;
let previewIndex = -1;
let pvPreviewViewMode = "2d";
let pv3dRotation = { rx: -10, ry: -24 };
let pv3dDragState = null;
let pvbPreviewViewMode = "2d";
let pvb3dRotation = { rx: -10, ry: 156 };
let pvb3dDragState = null;
let pvEntryCardSnapshot = null;
let pvEntryCardIndex = -1;
let pvbSlotIndex = 0;
let pvbEntrySnapshot = null;
let pvbActiveGradStop = 0;
let pvbEditScope = "sheet";
let pvbSheetBackSnapshot = null;
let pvbSeedCardDraft = 0;
let previousFocus = null;
let boxEditorEntrySnapshot = null;
let boxEditorPreviousFocus = null;
let boxMoveStampsMode = false;
let boxPreviewViewMode = "dieline";
let boxPreviewZoom = 1;
let pendingSheetJumpSelector = "";
let box3dRotation = { rx: -18, ry: -28 };
let box3dDragState = null;
let boxStampDragState = null;
let boxGradientDraft = null;
const boxActiveGradientStops = { front: 0, back: 0 };
let historyReady = false;
let batchImportInProgress = false;
let undoToastTimer;
let previewZoom = 1;
// Transient local card-list filter (never stored in studioState, history, layout, or exports)
let cardSearchQuery = "";
let lastSurpriseSeed = generateSeed();
let pendingPhotoUploadIndex = -1;
let sharedPhotoFileInput = null;
let copiedCardStyle = null;
let draggedCardIndex = -1;
const COPYABLE_STYLE_KEYS = Object.freeze([...new Set([...CARD_STYLE_OVERRIDE_KEYS, "h", "s", "accent", "borderStyle"])]);
const coalescingTimers = new Map();
const history = new History({ limit: HISTORY_LIMIT, onChange: updateHistoryControls });

function cardIdentity(card) {
  let id = cardIds.get(card);
  if (!id) {
    id = ++nextCardId;
    cardIds.set(card, id);
  }
  return id;
}

function updateCard(index, changes) {
  const current = studioState.cards[index];
  if (!current) return;
  const next = { ...current, ...changes };
  cardIds.set(next, cardIdentity(current));
  studioState.cards = studioState.cards.map((card, cardIndex) => cardIndex === index ? next : card);
  return next;
}

function pruneSelectedCards() {
  const valid = [...selectedCards].filter(idx => Number.isInteger(idx) && idx >= 0 && idx < studioState.count);
  selectedCards = new Set(valid);
  if (studioState.selectedCard >= studioState.count) {
    studioState.selectedCard = valid.length ? valid[valid.length - 1] : -1;
  }
  if (studioState.selectedCard >= 0 && !selectedCards.has(studioState.selectedCard)) {
    selectedCards.add(studioState.selectedCard);
  }
}

function syncSelectionClasses() {
  document.querySelectorAll(".row").forEach((row, i) => {
    const isPrimary = i === studioState.selectedCard;
    const isMulti = selectedCards.has(i);
    row.classList.toggle("selected", isPrimary);
    row.classList.toggle("is-multi-selected", isMulti);
    row.setAttribute("aria-expanded", String(isPrimary));
    if (isPrimary) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
  });
  $("sheets")?.querySelectorAll("svg.sheet g[data-ci]:not(.st-ui)").forEach(cardEl => {
    const ci = Number(cardEl.dataset.ci);
    cardEl.classList.toggle("is-card-selected", ci === studioState.selectedCard);
    cardEl.classList.toggle("is-card-multi-selected", selectedCards.has(ci));
  });
  if (moveStampsMode) {
    $("sheets")?.querySelectorAll(".st-ui").forEach(el => {
      const sel = Number(el.dataset.ci) === studioState.selectedCard && Number(el.dataset.si) === selectedStampIndex;
      el.classList.toggle("is-selected", sel);
    });
  }
}

function clearCardSelection() {
  studioState.selectedCard = -1;
  selectedCards = new Set();
  syncSelectionClasses();
  syncRightInspector();
  if (historyReady) history.refresh(captureSnapshot());
}

function clearCardFieldsByIndex(index, fields, label) {
  if (index < 0 || index >= studioState.count) return;
  const current = studioState.cards[index];
  if (!current) return;
  const next = { ...current };
  let changed = false;
  for (const key of fields) {
    if (key in next) {
      delete next[key];
      changed = true;
    }
  }
  if (!changed) return;
  cardIds.set(next, cardIdentity(current));
  studioState.cards = studioState.cards.map((item, idx) => idx === index ? next : item);
  recordDiscrete(label);
  buildRows();
  render();
}
function readPageThemes() {
  return studioState.pageThemes.slice();
}

function message(text) {
  $("msg").textContent = text;
}

function ensureBoxGradientDraft(appearance = normalizeBoxTemplateSettings(studioState.settings.boxTemplate).appearance) {
  if (!boxGradientDraft) {
    boxGradientDraft = {
      front: {
        stops: appearance.frontGradientStops.slice(),
        offsets: appearance.frontGradientStopOffsets.slice()
      },
      back: {
        stops: appearance.backGradientStops.slice(),
        offsets: appearance.backGradientStopOffsets.slice()
      }
    };
  }
  return boxGradientDraft;
}

function renderBoxGradientSlider(panel, { rebuildSwatches = false } = {}) {
  const model = ensureBoxGradientDraft()[panel];
  const bar = $(`box-${panel}-gradient-slider`);
  const stopsRow = $(`box-${panel}-gradient-stops`);
  if (!bar || !stopsRow) return;
  const activeIndex = Math.max(0, Math.min(model.stops.length - 1, boxActiveGradientStops[panel]));
  boxActiveGradientStops[panel] = activeIndex;
  renderGradientSliderBar(bar, model.stops, model.offsets, activeIndex);

  const existingInputs = [...stopsRow.querySelectorAll("input[data-box-gradient-stop]")];
  if (rebuildSwatches || existingInputs.length !== model.stops.length) {
    stopsRow.innerHTML = model.stops.map((color, index) =>
      `<label class="swatch-control"><span>Stop ${index + 1}</span><input type="color" data-box-gradient-stop="${panel}" data-stop-index="${index}" data-live aria-label="${panel} panel gradient stop ${index + 1}" value="${color}"></label>`
    ).join("");
    attachColorHexFields(stopsRow);
  } else {
    model.stops.forEach((color, index) => {
      if (existingInputs[index].value !== color) existingInputs[index].value = color;
    });
    syncColorHexFields(stopsRow);
  }
  const mode = $("box-gradient-mode")?.value || "linear";
  const typeLabel = $(`box-${panel}-gradient-type`);
  if (typeLabel) {
    typeLabel.textContent = mode === "radial"
      ? "Radial"
      : model.stops.length >= 4 ? "4-stop" : model.stops.length === 3 ? "3-stop" : "Linear";
  }
  const add = $(`box-${panel}-gradient-add`);
  const remove = $(`box-${panel}-gradient-remove`);
  if (add) add.disabled = model.stops.length >= 4;
  if (remove) remove.disabled = model.stops.length <= 2;
  syncBoxSameColorControls();
}

function syncBoxSameColorControls() {
  const linked = Boolean($("box-same-colors")?.checked);
  const backColor = $("box-back-color");
  if (backColor) {
    backColor.disabled = linked;
    backColor.closest("label")?.querySelectorAll(".color-hex").forEach(input => {
      input.disabled = linked;
    });
  }
  $("box-back-gradient-stops")?.querySelectorAll("input[type='color'], input.color-hex").forEach(input => {
    input.disabled = linked;
  });
}

function syncLinkedBoxGradientStops(panel, action, index, color = "") {
  if (!$("box-same-colors")?.checked) return;
  const gradients = ensureBoxGradientDraft();
  const peerPanel = panel === "front" ? "back" : "front";
  const source = gradients[panel];
  const peer = gradients[peerPanel];
  if (action === "add") {
    const offset = index <= 0
      ? 0
      : index >= peer.offsets.length
        ? 100
        : Math.round((peer.offsets[index - 1] + peer.offsets[index]) / 2);
    peer.stops.splice(index, 0, color || source.stops[index]);
    peer.offsets.splice(index, 0, offset);
    renderBoxGradientSlider(peerPanel, { rebuildSwatches: true });
  } else if (action === "remove") {
    peer.stops.splice(index, 1);
    peer.offsets.splice(index, 1);
    renderBoxGradientSlider(peerPanel, { rebuildSwatches: true });
  } else if (action === "color") {
    peer.stops[index] = color;
    renderBoxGradientSlider(peerPanel);
  }
}

function enableLinkedBoxColors() {
  if (!$("box-same-colors")?.checked) {
    syncBoxSameColorControls();
    return;
  }
  const gradients = ensureBoxGradientDraft();
  const front = gradients.front;
  const back = gradients.back;
  if ($("box-back-color")) $("box-back-color").value = $("box-front-color")?.value || "#ffffff";
  back.stops = front.stops.slice();
  if (back.offsets.length !== front.offsets.length) {
    back.offsets = front.stops.map((_, index) => Math.round(index / (front.stops.length - 1) * 100));
  }
  if ($("box-back-color")) syncColorHexFields($("box-back-color").parentElement?.parentElement || document);
  renderBoxGradientSlider("back", { rebuildSwatches: true });
  syncBoxSameColorControls();
}

function populateBoxFontSelect() {
  const boxFontSel = $("box-text-font");
  const tfontSel = $("tfont");
  if (!boxFontSel || !tfontSel || boxFontSel.options.length) return;
  const opts = [...tfontSel.options]
    .filter(opt => opt.value !== "theme")
    .map(opt => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.textContent)}</option>`)
    .join("");
  boxFontSel.innerHTML = opts;
  boxFontSel.value = "pirata";
}

function readBoxTemplateSettings() {
  const current = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
  const previous = current.appearance;
  const gradients = ensureBoxGradientDraft(previous);
  return normalizeBoxTemplateSettings({
    ...current,
    boxStyle: $("box-style")?.value || current.boxStyle,
    paperSize: $("paper")?.value === "letter" ? "letter" : "a4",
    thicknessPreset: $("box-thickness-preset")?.value || current.thicknessPreset,
    customDepthMm: $("box-custom-depth")?.value ?? current.customDepthMm,
    targetCards: $("box-target-cards")?.value,
    appearance: {
      ...previous,
      useGradient: $("box-use-gradient")?.checked ?? previous.useGradient,
      samePanelColors: $("box-same-colors")?.checked ?? previous.samePanelColors,
      colorLids: $("box-color-lids")?.checked ?? previous.colorLids,
      bleedEnabled: $("box-bleed-enabled")?.checked ?? previous.bleedEnabled,
      frontColor: $("box-front-color")?.value || previous.frontColor,
      frontGradientColor: gradients.front.stops[gradients.front.stops.length - 1] || previous.frontGradientColor,
      frontGradientStops: gradients.front.stops,
      frontGradientStopOffsets: gradients.front.offsets,
      backColor: $("box-back-color")?.value || previous.backColor,
      backGradientColor: gradients.back.stops[gradients.back.stops.length - 1] || previous.backGradientColor,
      backGradientStops: gradients.back.stops,
      backGradientStopOffsets: gradients.back.offsets,
      gradientMode: $("box-gradient-mode")?.value || previous.gradientMode,
      gradientAngle: $("box-gradient-angle")?.value ?? previous.gradientAngle,
      gradientSpread: $("box-gradient-spread")?.value ?? previous.gradientSpread,
      paperPattern: $("box-paper-pattern")?.value || previous.paperPattern,
      paperPatternOpacity: $("box-paper-pattern-opacity")?.value ?? previous.paperPatternOpacity,
      stampColor: $("box-stamp-color")?.value || previous.stampColor,
      frontTitle: $("box-front-title")?.value ?? previous.frontTitle,
      frontSubtitle: $("box-front-subtitle")?.value ?? previous.frontSubtitle,
      spineText: $("box-spine-text")?.value ?? previous.spineText,
      lidText: $("box-lid-text")?.value ?? previous.lidText,
      textFont: $("box-text-font")?.value || previous.textFont,
      textColor: $("box-text-color")?.value || previous.textColor,
      textScale: $("box-text-scale")?.value ?? previous.textScale
    }
  });
}

function syncBoxAppearanceControls(boxTemplate) {
  populateBoxFontSelect();
  const appearance = boxTemplate.appearance;
  boxGradientDraft = {
    front: {
      stops: appearance.frontGradientStops.slice(),
      offsets: appearance.frontGradientStopOffsets.slice()
    },
    back: {
      stops: appearance.backGradientStops.slice(),
      offsets: appearance.backGradientStopOffsets.slice()
    }
  };
  if ($("box-style")) $("box-style").value = boxTemplate.boxStyle || "tuck";
  if ($("box-modal-style")) $("box-modal-style").value = boxTemplate.boxStyle || "tuck";
  if ($("box-thickness-preset")) $("box-thickness-preset").value = boxTemplate.thicknessPreset || "standard";
  if ($("box-custom-depth")) $("box-custom-depth").value = String(boxTemplate.customDepthMm || 18);
  if ($("box-custom-depth-value")) $("box-custom-depth-value").textContent = `${Number(boxTemplate.customDepthMm || 18).toFixed(1)} mm`;
  const isCustomDepth = (boxTemplate.thicknessPreset || "standard") === "custom";
  if ($("box-cards-field")) $("box-cards-field").hidden = isCustomDepth;
  if ($("box-custom-depth-field")) $("box-custom-depth-field").hidden = !isCustomDepth;
  if ($("box-use-gradient")) $("box-use-gradient").checked = appearance.useGradient;
  if ($("box-same-colors")) $("box-same-colors").checked = appearance.samePanelColors;
  if ($("box-color-lids")) $("box-color-lids").checked = appearance.colorLids !== false;
  if ($("box-bleed-enabled")) $("box-bleed-enabled").checked = appearance.bleedEnabled !== false;
  if ($("box-front-color")) $("box-front-color").value = appearance.frontColor;
  if ($("box-back-color")) $("box-back-color").value = appearance.backColor;
  if ($("box-gradient-mode")) $("box-gradient-mode").value = appearance.gradientMode;
  if ($("box-gradient-angle")) $("box-gradient-angle").value = String(appearance.gradientAngle);
  if ($("box-gradient-spread")) $("box-gradient-spread").value = String(appearance.gradientSpread);
  if ($("box-gradient-controls")) $("box-gradient-controls").hidden = !appearance.useGradient;
  if ($("box-gradient-angle-value")) $("box-gradient-angle-value").textContent = `${appearance.gradientAngle}°`;
  if ($("box-gradient-spread-value")) $("box-gradient-spread-value").textContent = `${appearance.gradientSpread}%`;
  if ($("box-paper-pattern")) $("box-paper-pattern").value = appearance.paperPattern;
  if ($("box-paper-pattern-opacity")) $("box-paper-pattern-opacity").value = String(appearance.paperPatternOpacity);
  if ($("box-paper-pattern-opacity-value")) $("box-paper-pattern-opacity-value").textContent = `${appearance.paperPatternOpacity}%`;
  if ($("box-stamp-color")) $("box-stamp-color").value = appearance.stampColor;
  if ($("box-front-title")) $("box-front-title").value = appearance.frontTitle || "";
  if ($("box-front-subtitle")) $("box-front-subtitle").value = appearance.frontSubtitle || "";
  if ($("box-spine-text")) $("box-spine-text").value = appearance.spineText || "";
  if ($("box-lid-text")) $("box-lid-text").value = appearance.lidText || "";
  if ($("box-text-font")) $("box-text-font").value = appearance.textFont || "pirata";
  if ($("box-text-color")) $("box-text-color").value = appearance.textColor || "#1c1917";
  if ($("box-text-scale")) $("box-text-scale").value = String(appearance.textScale || 100);
  if ($("box-text-scale-value")) $("box-text-scale-value").textContent = `${appearance.textScale || 100}%`;
  renderBoxGradientSlider("front", { rebuildSwatches: true });
  renderBoxGradientSlider("back", { rebuildSwatches: true });
  const patternTheme = THEMES[$("style")?.value] || THEMES.cream || {};
  visualSwatchControllers.get($("box-paper-pattern"))?.sync({
    themeObj: patternTheme,
    accentHex: patternTheme.fixed || "#ff5a36"
  });
}

function readSettings() {
  const settings = {};
  for (const [key, id] of Object.entries(SETTINGS_FIELDS)) {
    const el = $(id);
    if (!el) continue;
    const value = el.value;
    settings[key] = /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
  }
  for (const [key, id] of Object.entries(CHECK_FIELDS)) {
    const el = $(id);
    if (el) settings[key] = el.checked;
  }
  settings.boxTemplate = readBoxTemplateSettings();
  settings.gradientAngle = studioState.gradientAngle;
  if (Array.isArray(studioState.gradStopOffsets) && studioState.gradStopOffsets.length >= 2) {
    settings.gradStopOffsets = studioState.gradStopOffsets.slice();
  }
  settings.cardBackGradStops = Array.isArray(studioState.cardBackGradStops) && studioState.cardBackGradStops.length >= 2
    ? studioState.cardBackGradStops.slice(0, 4)
    : SET0.cardBackGradStops.slice();
  settings.cardBackGradStopOffsets = Array.isArray(studioState.cardBackGradStopOffsets) && studioState.cardBackGradStopOffsets.length === settings.cardBackGradStops.length
    ? studioState.cardBackGradStopOffsets.slice(0, 4)
    : settings.cardBackGradStops.map((_, i) => Math.round((i / Math.max(1, settings.cardBackGradStops.length - 1)) * 100));
  settings.cardBackBorderColorsByTheme = { ...studioState.cardBackBorderColorsByTheme };
  settings.paperPatternSeed = Math.max(1, Math.round(Number(studioState.paperPatternSeed) || SET0.paperPatternSeed || 101));
  settings.cardBackPaperPatternSeed = Math.max(1, Math.round(Number(studioState.cardBackPaperPatternSeed) || SET0.cardBackPaperPatternSeed || 202));
  if (pvbEditScope === "card" && pvbSheetBackSnapshot) {
    Object.assign(settings, pvbSheetBackSnapshot);
    settings.cardBackBorderColorsByTheme = { ...(pvbSheetBackSnapshot.cardBackBorderColorsByTheme || {}) };
    settings.cardBackGradStops = [...(pvbSheetBackSnapshot.cardBackGradStops || SET0.cardBackGradStops)];
    settings.cardBackGradStopOffsets = [...(pvbSheetBackSnapshot.cardBackGradStopOffsets || SET0.cardBackGradStopOffsets)];
  }
  settings.borderStyle = studioState.borderStyle;
  if (studioState.borderConfig) settings.border = { ...studioState.borderConfig };
  settings.stampShape = studioState.stampShape;
  if (studioState.stampStyle) settings.stampStyle = { ...studioState.stampStyle };
  settings.extraStamps = sanitizeExtraStamps(studioState.extraStamps);
  settings.customTheme = { ...studioState.settings.customTheme };
  if (studioState.quickColors) {
    settings.quickColors = {
      ...studioState.quickColors,
      ...(Array.isArray(studioState.quickColors.gradStops) ? { gradStops: studioState.quickColors.gradStops.slice() } : {})
    };
  }
  settings.pageThemes = readPageThemes();
  settings.photoMounts = [...document.querySelectorAll("[data-quick-mount]:checked")].map(input => Number(input.value)).slice(0, 2);

  if ($("title-size-value")) $("title-size-value").textContent = `${settings.titleScale}%`;
  if ($("title-size")) $("title-size").setAttribute("aria-valuetext", `${settings.titleScale}%`);
  if ($("sub-size-val")) $("sub-size-val").textContent = `${settings.subScale ?? 100}%`;
  const bleedMm = settings.bleedMm ?? 3;
  if ($("bleed-mm-val")) $("bleed-mm-val").textContent = `${Number(bleedMm).toFixed(1)} mm`;
  if ($("bleed-mm")) $("bleed-mm").disabled = !settings.bleed;
  $("bleed-mm-wrap")?.classList.toggle("is-disabled", !settings.bleed);
  if ($("tgr-val")) $("tgr-val").textContent = `${settings.grain ?? 15}%`;
  if ($("tew-val")) $("tew-val").textContent = `${settings.edgeWear ?? 0}%`;
  if ($("tsc-val")) $("tsc-val").textContent = `${settings.scuffs ?? 0}%`;
  if ($("tsc-rot-val")) $("tsc-rot-val").textContent = `${settings.scuffRotation ?? 0}°`;
  if ($("paper-pattern-opacity-val")) $("paper-pattern-opacity-val").textContent = `${settings.paperPatternOpacity ?? 24}%`;
  if ($("paper-pattern-scale-val")) $("paper-pattern-scale-val").textContent = `${settings.paperPatternScale ?? 100}%`;
  const anyIntermittent = isIntermittentPattern(settings.paperPattern) ||
    (studioState.cards || []).slice(0, studioState.count).some(c => isIntermittentPattern(c?.paperPattern));
  if ($("paper-pattern-seed-wrap")) $("paper-pattern-seed-wrap").hidden = !anyIntermittent;
  if ($("paper-pattern-seed-val")) $("paper-pattern-seed-val").textContent = `#${settings.paperPatternSeed}`;
  syncWashSwatches("doc-pattern", settings.paperPatternColorMode || "auto", settings.paperPatternColor || "#ff5a36");

  const nfcScaleVal = settings.nfcScale ?? 100;
  if ($("nfc-scale-val")) $("nfc-scale-val").textContent = `${nfcScaleVal}%`;
  if ($("nfc-scale")) {
    $("nfc-scale").setAttribute("aria-valuetext", `${nfcScaleVal}%`);
    $("nfc-scale").disabled = !settings.nfc;
  }
  if ($("nfc-platform")) $("nfc-platform").disabled = !settings.nfc;
  $("nfc-controls-wrap")?.classList.toggle("is-disabled", !settings.nfc);
  settings.nfcStyle = settings.nfcStyle || "ytmusic";
  settings.nfcWithYt = settings.nfcStyle === "ytmusic";
  settings.cardOrientation = settings.cardOrientation === "portrait" ? "portrait" : "landscape";
  settings.vcBadge = settings.vcBadge || "qr-nfc";
  studioState.settings = settings;
  return settings;
}

function sanitizeBackBorderColorsByTheme(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const colors = {};
  for (const [themeKey, value] of Object.entries(raw)) {
    const color = normalizeHex(value, "");
    if (/^[\w-]{1,128}$/.test(themeKey) && color) colors[themeKey] = color;
  }
  return colors;
}

function layoutFromControls() {
  return computeLayout($("paper")?.value || "a4", $("csize")?.value || "ticket", $("corient")?.value || "landscape");
}

function syncCardBackControls() {
  const enabled = Boolean($("card-back")?.checked);
  const wrap = $("card-back-logo-wrap");
  if (wrap) {
    wrap.hidden = false;
    wrap.classList.toggle("is-disabled", !enabled);
    const editBtn = $("card-back-edit-btn");
    if (editBtn) editBtn.disabled = !enabled;
  }

  const bgMode = $("card-back-bg-mode")?.value || "theme";
  const stampMode = $("card-back-logo-mode")?.value || "theme";
  const borderMode = $("card-back-border-mode")?.value || "";
  if ($("card-back-bg-color-wrap")) $("card-back-bg-color-wrap").hidden = bgMode !== "custom";
  if ($("card-back-grad-wrap")) $("card-back-grad-wrap").hidden = bgMode !== "gradient";
  if ($("card-back-logo-color-wrap")) $("card-back-logo-color-wrap").hidden = stampMode !== "custom";
  if ($("card-back-border-color-wrap")) $("card-back-border-color-wrap").hidden = borderMode !== "custom";

  const bAngle = Number($("card-back-grad-angle")?.value ?? 180);
  const bSpread = Number($("card-back-grad-spread")?.value ?? 32);
  const bPatOp = Number($("card-back-paper-opacity")?.value ?? 24);
  const bPatScale = Number($("card-back-paper-scale")?.value ?? 100);
  const bScale = Number($("card-back-stamp-scale")?.value ?? 100);
  const bRot = Number($("card-back-stamp-rotation")?.value ?? -14);
  const bWear = Number($("card-back-stamp-wear")?.value ?? 0);
  const bOp = Number($("card-back-stamp-opacity")?.value ?? 100);
  const bFill = $("card-back-stamp-fill")?.value || "";
  const sheetStampStyle = resolveStampStyle({ stampShape: studioState.stampShape, stampStyle: studioState.stampStyle }, null);
  const effBackFill = bFill || sheetStampStyle.fillMode;
  const bWashLevel = Number($("card-back-stamp-wash-level")?.value ?? 14);
  const bWashMode = $("card-back-stamp-wash-mode")?.value || "same";
  if ($("card-back-stamp-wash-wrap")) $("card-back-stamp-wash-wrap").hidden = effBackFill !== "tinted";
  if ($("card-back-stamp-wash-color-wrap")) $("card-back-stamp-wash-color-wrap").hidden = effBackFill !== "tinted";
  syncWashSwatches("card-back", bWashMode === "custom", $("card-back-stamp-wash-color")?.value || "#d9322f");
  if ($("card-back-stamp-wash-level-val")) $("card-back-stamp-wash-level-val").textContent = `${Math.round(bWashLevel)}%`;
  if ($("card-back-grad-angle-val")) $("card-back-grad-angle-val").textContent = `${Math.round(bAngle)}°`;
  if ($("card-back-grad-spread-val")) $("card-back-grad-spread-val").textContent = `${Math.round(bSpread)}%`;
  if ($("card-back-paper-opacity-val")) $("card-back-paper-opacity-val").textContent = `${Math.round(bPatOp)}%`;
  if ($("card-back-paper-scale-val")) $("card-back-paper-scale-val").textContent = `${Math.round(bPatScale)}%`;
  const bPatId = $("card-back-paper-pattern")?.value || $("paper-pattern")?.value || "none";
  if ($("card-back-paper-seed-wrap")) $("card-back-paper-seed-wrap").hidden = !isIntermittentPattern(bPatId);
  const shownBackSeed = pvbEditScope === "card"
    ? (pvbSeedCardDraft || studioState.cards[pvbSlotIndex]?.back?.cardBackPaperPatternSeed || (pvbSheetBackSnapshot?.cardBackPaperPatternSeed ?? studioState.cardBackPaperPatternSeed) || 202)
    : (studioState.cardBackPaperPatternSeed || 202);
  if ($("card-back-paper-seed-val")) $("card-back-paper-seed-val").textContent = `#${shownBackSeed}`;
  const bPatColMode = $("card-back-paper-color-mode")?.value || ($("paper-pattern-color-mode")?.value || "auto");
  const bPatCol = $("card-back-paper-color")?.value || "#ff5a36";
  syncWashSwatches("back-pattern", bPatColMode, bPatCol);
  if ($("card-back-stamp-scale-val")) $("card-back-stamp-scale-val").textContent = `${Math.round(bScale)}%`;
  if ($("card-back-stamp-rotation-val")) $("card-back-stamp-rotation-val").textContent = `${Math.round(bRot)}°`;
  if ($("card-back-stamp-wear-val")) $("card-back-stamp-wear-val").textContent = `${Math.round(bWear)}%`;
  if ($("card-back-stamp-opacity-val")) $("card-back-stamp-opacity-val").textContent = `${Math.round(bOp)}%`;

  syncBackGradSliderBar();
  const pvbEditor = $("pvb-editor");
  const activeEl = document.activeElement;
  if (pvbEditor && (!activeEl?.classList?.contains("color-hex") || !pvbEditor.contains(activeEl))) {
    syncColorHexFields(pvbEditor);
  }
}

function syncVisitingControlsUi() {
  const visiting = isVisitingSize($("csize")?.value);
  if ($("corient-wrap")) $("corient-wrap").hidden = !visiting;
  if ($("vc-badge-wrap")) $("vc-badge-wrap").hidden = !visiting;
  if ($("card-kind-wrap")) $("card-kind-wrap").hidden = visiting;
  syncCardBackControls();
}

function applySettings(settings = {}) {
  const allThemes = { ...THEMES, ...BUILTIN_THEMES };
  const normalizedSettings = { ...settings };
  if (!normalizedSettings.nfcStyle && normalizedSettings.nfcWithYt !== undefined) {
    normalizedSettings.nfcStyle = normalizedSettings.nfcWithYt ? "ytmusic" : "nfc";
  }
  for (const [key, id] of Object.entries(SETTINGS_FIELDS)) {
    if (normalizedSettings[key] === undefined) continue;
    const value = String(normalizedSettings[key]);
    const element = $(id);
    if (!element) continue;
    if (element.tagName !== "SELECT" || [...element.options].some(option => option.value === value)) element.value = value;
  }
  for (const [key, id] of Object.entries(CHECK_FIELDS)) {
    const el = $(id);
    if (el && typeof normalizedSettings[key] === "boolean") el.checked = normalizedSettings[key];
  }
  const boxTemplateSettings = normalizeBoxTemplateSettings(normalizedSettings.boxTemplate);
  studioState.settings.boxTemplate = boxTemplateSettings;
  if ($("box-style")) $("box-style").value = boxTemplateSettings.boxStyle;
  if ($("box-modal-style")) $("box-modal-style").value = boxTemplateSettings.boxStyle;
  if ($("box-thickness-preset")) $("box-thickness-preset").value = boxTemplateSettings.thicknessPreset;
  if ($("box-custom-depth")) $("box-custom-depth").value = String(boxTemplateSettings.customDepthMm);
  if ($("box-target-cards")) $("box-target-cards").value = String(boxTemplateSettings.targetCards);
  if ($("box-custom-depth-value")) $("box-custom-depth-value").textContent = `${boxTemplateSettings.customDepthMm.toFixed(1)} mm`;
  syncBoxAppearanceControls(boxTemplateSettings);
  if (Array.isArray(normalizedSettings.photoMounts)) {
    const savedMounts = normalizedSettings.photoMounts.slice(0, 2).map(Number);
    const selectedMounts = savedMounts.includes(3) ? [3] : savedMounts;
    document.querySelectorAll("[data-quick-mount]").forEach(input => {
      input.checked = selectedMounts.includes(Number(input.value));
    });
    updateMountStatus();
  }
  if (normalizedSettings.customTheme && typeof normalizedSettings.customTheme === "object") {
    studioState.settings = {
      ...studioState.settings,
      customTheme: { ...normalizedSettings.customTheme }
    };
    Object.assign(CUSTOM, studioState.settings.customTheme);
    for (const key of CUSTOM_FIELDS) {
      const el = $("ct_" + key);
      if (el) el.type === "checkbox"
        ? (el.checked = Boolean(studioState.settings.customTheme[key]))
        : (el.value = studioState.settings.customTheme[key]);
    }
    buildCustom();
  }
  if (normalizedSettings.gradientAngle !== undefined && Number.isFinite(+normalizedSettings.gradientAngle)) {
    studioState.gradientAngle = ((+normalizedSettings.gradientAngle % 360) + 360) % 360;
  }
  studioState.gradStopOffsets = Array.isArray(normalizedSettings.gradStopOffsets)
    ? normalizedSettings.gradStopOffsets.map(n => Math.max(0, Math.min(100, Math.round(Number(n) || 0))))
    : [];
  studioState.cardBackGradStops = Array.isArray(normalizedSettings.cardBackGradStops) && normalizedSettings.cardBackGradStops.length >= 2
    ? normalizedSettings.cardBackGradStops.map(c => toHex6(c, "#111111")).slice(0, 4)
    : SET0.cardBackGradStops.slice();
  studioState.cardBackGradStopOffsets = Array.isArray(normalizedSettings.cardBackGradStopOffsets) && normalizedSettings.cardBackGradStopOffsets.length === studioState.cardBackGradStops.length
    ? normalizedSettings.cardBackGradStopOffsets.map(n => Math.max(0, Math.min(100, Math.round(Number(n) || 0))))
    : studioState.cardBackGradStops.map((_, i) => Math.round((i / Math.max(1, studioState.cardBackGradStops.length - 1)) * 100));
  studioState.cardBackBorderColorsByTheme = sanitizeBackBorderColorsByTheme(normalizedSettings.cardBackBorderColorsByTheme);
  studioState.paperPatternSeed = (Number.isFinite(Number(normalizedSettings.paperPatternSeed)) && Number(normalizedSettings.paperPatternSeed) > 0)
    ? Math.round(Number(normalizedSettings.paperPatternSeed))
    : (SET0.paperPatternSeed || 101);
  studioState.cardBackPaperPatternSeed = (Number.isFinite(Number(normalizedSettings.cardBackPaperPatternSeed)) && Number(normalizedSettings.cardBackPaperPatternSeed) > 0)
    ? Math.round(Number(normalizedSettings.cardBackPaperPatternSeed))
    : (SET0.cardBackPaperPatternSeed || 202);
  if (normalizedSettings.borderStyle !== undefined) {
    const styleId = Number.parseInt(normalizedSettings.borderStyle, 10);
    studioState.borderStyle = Number.isInteger(styleId) && styleId >= 0 && styleId < BORDER_STYLES.length ? styleId : 0;
  }
  studioState.borderConfig = normalizedSettings.border && typeof normalizedSettings.border === "object"
    ? compactBorderOverrides(studioState.borderStyle, normalizedSettings.border)
    : undefined;
  if (normalizedSettings.stampShape !== undefined) {
    const shapeId = String(normalizedSettings.stampShape || "round");
    studioState.stampShape = STAMP_OPTIONS.some(o => o.id === shapeId) ? shapeId : "round";
  }
  studioState.stampStyle = normalizedSettings.stampStyle && typeof normalizedSettings.stampStyle === "object"
    ? compactStampStyle(normalizedSettings.stampStyle)
    : undefined;
  if (Array.isArray(normalizedSettings.extraStamps)) {
    studioState.extraStamps = sanitizeExtraStamps(normalizedSettings.extraStamps);
  } else if (typeof normalizedSettings.stamp2 === "string" && normalizedSettings.stamp2.trim()) {
    studioState.extraStamps = sanitizeExtraStamps([{
      id: "xs_1",
      text: normalizedSettings.stamp2.trim(),
      shape: "rect",
      fillMode: "inherit",
      autoColor: true,
      scale: 85,
      r: 0
    }]);
  } else {
    studioState.extraStamps = [];
  }
  if (Array.isArray(normalizedSettings.pageThemes)) studioState.pageThemes = normalizedSettings.pageThemes.map(theme => String(theme || ""));
  studioState.quickColors = normalizedSettings.quickColors && typeof normalizedSettings.quickColors === "object"
    ? {
      ...normalizedSettings.quickColors,
      ...(Array.isArray(normalizedSettings.quickColors.gradStops) ? { gradStops: normalizedSettings.quickColors.gradStops.slice() } : {})
    }
    : undefined;
  $("needle").style.transform = `rotate(${studioState.gradientAngle}deg)`;
  $("dial").setAttribute("aria-valuenow", studioState.gradientAngle);
  $("gav").textContent = studioState.gradientAngle + "°";
  if (normalizedSettings.style && !allThemes[normalizedSettings.style]) {
    const found = Object.keys(THEMES).find(key => THEMES[key].n.toLowerCase() === String(normalizedSettings.style).toLowerCase());
    if (found) $("style").value = found;
  }
  syncBorderControls();
  syncStampControls();
  syncQuickColorsControls({ rebuildStops: true });
  syncThemeDropdown();
  renderGlobalExtraStampsEditor();
  renderBoxStampsEditor();
  syncVisitingControlsUi();
  studioState.settings = readSettings();
  syncColorHexFields();
}

function renderConfig(one = false, interactive = false) {
  const settings = studioState.settings;
  return {
    lay: currentLayout,
    style: settings.style,
    cardKind: settings.cardKind || "ticket",
    lockTicketRatio: Boolean(settings.lockTicketRatio),
    one,
    interactive,
    bleed: settings.bleed,
    bleedMm: settings.bleedMm ?? 3,
    cropMarks: settings.cropMarks,
    regMarks: settings.regMarks,
    stampWear: settings.stampWear,
    borderWear: settings.borderWear,
    stampSize: settings.stampSize,
    stampShape: settings.stampShape,
    stampStyle: settings.stampStyle,
    stamp: settings.stamp,
    stampYear: settings.stampYear,
    stampColor: settings.stampColor,
    stampAuto: settings.stampAuto,
    extraStamps: settings.extraStamps,
    titleFont: settings.titleFont,
    titleScale: settings.titleScale / 100,
    subFont: settings.subFont || "mont",
    subScale: settings.subScale ?? 100,
    gradMode: settings.gradMode || "",
    gradStopOffsets: settings.gradStopOffsets,
    gradientAngle: settings.gradientAngle,
    gradientSpread: settings.gradientSpread,
    grain: settings.grain,
    edgeWear: settings.edgeWear,
    scuffs: settings.scuffs,
    scuffRotation: settings.scuffRotation ?? 0,
    paperPattern: settings.paperPattern || "none",
    paperPatternOpacity: settings.paperPatternOpacity ?? 24,
    paperPatternScale: settings.paperPatternScale ?? 100,
    paperPatternColorMode: settings.paperPatternColorMode || "auto",
    paperPatternColor: settings.paperPatternColor || "#ff5a36",
    paperPatternSeed: settings.paperPatternSeed || 101,
    nfc: settings.nfc,
    nfcStyle: settings.nfcStyle || "ytmusic",
    nfcWithYt: settings.nfcWithYt !== false,
    nfcScale: settings.nfcScale ?? 100,
    vcBadge: settings.vcBadge || "qr-nfc",
    cardBack: Boolean(settings.cardBack),
    cardBackUseBaseColor: Boolean(settings.cardBackUseBaseColor),
    cardBackBgMode: settings.cardBackBgMode || "theme",
    cardBackBgColor: settings.cardBackBgColor || "#1b1a19",
    cardBackGradMode: settings.cardBackGradMode || "linear",
    cardBackGradStops: settings.cardBackGradStops,
    cardBackGradStopOffsets: settings.cardBackGradStopOffsets,
    cardBackGradAngle: settings.cardBackGradAngle ?? 180,
    cardBackGradSpread: settings.cardBackGradSpread ?? 32,
    cardBackPaperPattern: settings.cardBackPaperPattern || "",
    cardBackPaperPatternOpacity: settings.cardBackPaperPatternOpacity ?? 24,
    cardBackPaperPatternScale: settings.cardBackPaperPatternScale ?? 100,
    cardBackPaperPatternColorMode: settings.cardBackPaperPatternColorMode || "",
    cardBackPaperPatternColor: settings.cardBackPaperPatternColor || "#ff5a36",
    cardBackPaperPatternSeed: settings.cardBackPaperPatternSeed || 202,
    cardBackBorderStyle: settings.cardBackBorderStyle ?? "",
    cardBackBorderColorMode: settings.cardBackBorderColorMode || "",
    cardBackBorderColor: settings.cardBackBorderColor || "#1b1a19",
    cardBackBorderColorsByTheme: settings.cardBackBorderColorsByTheme,
    cardBackLogoColorMode: settings.cardBackLogoColorMode || "theme",
    cardBackLogoColor: settings.cardBackLogoColor || "#1b1a19",
    cardBackStampShape: settings.cardBackStampShape || "",
    cardBackStampText: settings.cardBackStampText ?? "",
    cardBackStampYear: settings.cardBackStampYear ?? "",
    cardBackStampFill: settings.cardBackStampFill || "",
    cardBackStampWashLevel: settings.cardBackStampWashLevel ?? 14,
    cardBackStampWashMode: settings.cardBackStampWashMode || "same",
    cardBackStampWashColor: settings.cardBackStampWashColor || "#d9322f",
    cardBackStampWear: settings.cardBackStampWear ?? 0,
    cardBackStampOpacity: settings.cardBackStampOpacity ?? 100,
    cardBackStampScale: settings.cardBackStampScale ?? 100,
    cardBackStampRotation: settings.cardBackStampRotation ?? -14,
    punchHole: settings.punchHole,
    borderStyle: settings.borderStyle,
    border: settings.border,
    borderScope: one ? "pv" : "",
    quickColors: settings.quickColors,
    yearBadge: settings.yearBadge,
    yearBadgeWashed: Boolean(settings.yearBadgeWashed),
    tearStyle: settings.tearStyle,
    tearNotches: Boolean(settings.tearNotches),
    photoFilter: settings.photoFilter,
    photoMounts: settings.photoMounts,
    centerTitle: settings.centerTitle,
    halftone: settings.halftone,
    cornerHardware: settings.cornerHardware || "none",
    pageThemes: settings.pageThemes,
    doors: settings.doors,
    side: settings.side,
    leftMargin: settings.leftMargin ?? "",
    admitText: settings.admitText ?? "★ ADMIT ONE",
    passText: settings.passText ?? "",
    drag: Boolean(dragPhotoMode && one && interactive),
    moveStamps: moveStampsMode && (!one || interactive),
    selectedCard: studioState.selectedCard,
    selectedStamp: selectedStampIndex
  };
}

function captureSnapshot() {
  const settings = readSettings();
  return {
    version: 1,
    state: {
      cards: studioState.cards.slice(),
      count: studioState.count,
      selectedCard: studioState.selectedCard,
      activePage: studioState.activePage,
      pageThemes: studioState.pageThemes.slice(),
      gradientAngle: studioState.gradientAngle,
      settings: {
        ...settings,
        ...(settings.border ? { border: { ...settings.border } } : {}),
        ...(settings.stampStyle ? { stampStyle: { ...settings.stampStyle } } : {}),
        customTheme: { ...settings.customTheme },
        photoMounts: settings.photoMounts.slice(),
        boxTemplate: { ...settings.boxTemplate }
      }
    }
  };
}

function snapshotsEqual(left, right) {
  if (!left || !right || left.version !== right.version) return false;
  const a = left.state, b = right.state;
  if (a.count !== b.count || a.selectedCard !== b.selectedCard
    || a.activePage !== b.activePage || a.gradientAngle !== b.gradientAngle
    || a.cards.length !== b.cards.length || a.pageThemes.length !== b.pageThemes.length) return false;
  if (a.cards.some((card, index) => card !== b.cards[index])
    || a.pageThemes.some((theme, index) => theme !== b.pageThemes[index])) return false;
  const settingKeys = new Set([...Object.keys(a.settings), ...Object.keys(b.settings)]);
  for (const key of settingKeys) {
    const first = a.settings[key], second = b.settings[key];
    if (Array.isArray(first) && Array.isArray(second)) {
      if (first.length !== second.length || first.some((value, index) => value !== second[index])) return false;
    } else if (first && second && typeof first === "object" && typeof second === "object") {
      const keys = new Set([...Object.keys(first), ...Object.keys(second)]);
      if ([...keys].some(name => first[name] !== second[name])) return false;
    } else if (first !== second) return false;
  }
  return true;
}

function recordHistory(label, coalesceKey = null) {
  if (!historyReady) return false;
  const snapshot = captureSnapshot();
  if (snapshotsEqual(history.present, snapshot)) return false;
  history.record(snapshot, label, coalesceKey);
  return true;
}

function clearCoalescingTimers() {
  for (const timer of coalescingTimers.values()) clearTimeout(timer);
  coalescingTimers.clear();
}

function recordContinuous(label, coalesceKey) {
  if (!recordHistory(label, coalesceKey) && !history.isCoalescing(coalesceKey)) return;
  clearTimeout(coalescingTimers.get(coalesceKey));
  coalescingTimers.set(coalesceKey, setTimeout(() => {
    history.endCoalescing(coalesceKey);
    coalescingTimers.delete(coalesceKey);
  }, 600));
}

function finishContinuous(label, coalesceKey) {
  clearTimeout(coalescingTimers.get(coalesceKey));
  coalescingTimers.delete(coalesceKey);
  if (!history.isCoalescing(coalesceKey)) recordHistory(label, coalesceKey);
  history.endCoalescing(coalesceKey);
}

function bindContinuousHistory(element, label, coalesceKey) {
  element.addEventListener("input", () => recordContinuous(label, coalesceKey));
  ["change", "blur", "pointerup", "pointercancel"].forEach(name => {
    element.addEventListener(name, () => finishContinuous(label, coalesceKey));
  });
}

function recordDiscrete(label) {
  if (!historyReady) return;
  clearCoalescingTimers();
  history.endCoalescing();
  recordHistory(label);
}

function updateHistoryControls(current = history) {
  const undo = $("undo"), redo = $("redo");
  if (!undo || !redo) return;
  undo.disabled = !current.canUndo;
  redo.disabled = !current.canRedo;
  undo.setAttribute("aria-label", current.undoLabel);
  undo.dataset.tooltip = current.undoLabel;
  redo.setAttribute("aria-label", current.redoLabel);
  redo.dataset.tooltip = current.redoLabel;
}

function showUndoToast(text) {
  const toast = $("undo-toast");
  $("undo-toast-message").textContent = text;
  toast.hidden = false;
  clearTimeout(undoToastTimer);
  undoToastTimer = setTimeout(() => { toast.hidden = true; }, 8000);
}

function hideUndoToast() {
  clearTimeout(undoToastTimer);
  $("undo-toast").hidden = true;
}

function focusedRowControl() {
  const element = document.activeElement;
  const row = element?.closest?.(".row");
  if (!row) return null;
  const attribute = ["data-field", "data-adjust", "data-option", "data-url", "data-accent"]
    .find(name => element.hasAttribute(name));
  if (!attribute) return null;
  const supportsSelection = element.tagName === "TEXTAREA"
    || (element.tagName === "INPUT" && ["text", "search", "url", "tel", "password"].includes(element.type));
  return {
    index: Number(row.dataset.index),
    attribute,
    value: element.getAttribute(attribute),
    selectionStart: supportsSelection ? element.selectionStart : null,
    selectionEnd: supportsSelection ? element.selectionEnd : null
  };
}

function getCardRowEl(index) {
  return $("rows")?.querySelector(`.row[data-index="${index}"]`) || null;
}

function restoreRowFocus(focus) {
  if (!focus) return;
  const row = getCardRowEl(focus.index);
  const control = [...(row?.querySelectorAll(`[${focus.attribute}]`) || [])]
    .find(element => element.getAttribute(focus.attribute) === focus.value);
  if (!control) return;
  control.focus({ preventScroll: true });
  if (focus.selectionStart !== null && focus.selectionEnd !== null) {
    control.setSelectionRange(focus.selectionStart, focus.selectionEnd);
  }
}

function applySnapshot(snapshot) {
  if (snapshot?.version !== 1 || !snapshot.state) throw new TypeError("Invalid Sheet Editor history snapshot.");
  const focus = focusedRowControl();
  const expandedCardIds = new Set([...document.querySelectorAll(".row")].flatMap(row => {
    const card = studioState.cards[Number(row.dataset.index)];
    return row.querySelector("details.adj")?.open && card ? [cardIdentity(card)] : [];
  }));
  const scrollPosition = { x: window.scrollX, y: window.scrollY, rows: $("rows").scrollTop };
  const previewCardId = previewIndex >= 0 && studioState.cards[previewIndex]
    ? cardIdentity(studioState.cards[previewIndex])
    : null;
  const state = snapshot.state;
  studioState.cards = state.cards.slice();
  studioState.count = state.count;
  studioState.selectedCard = state.selectedCard;
  selectedCards = state.selectedCard >= 0 ? new Set([state.selectedCard]) : new Set();
  studioState.activePage = state.activePage;
  studioState.pageThemes = state.pageThemes.slice();
  studioState.gradientAngle = state.gradientAngle;
  $("count").value = state.count;
  applySettings(state.settings);
  studioState.activePage = state.activePage;
  if (previewIndex >= 0) {
    const restoredIndex = previewCardId === null
      ? -1
      : studioState.cards.findIndex(card => cardIdentity(card) === previewCardId);
    previewIndex = restoredIndex >= 0 ? restoredIndex : Math.min(previewIndex, studioState.count - 1);
  }
  buildRows();
  document.querySelectorAll(".row").forEach(row => {
    const card = studioState.cards[Number(row.dataset.index)];
    const details = row.querySelector("details.adj");
    if (card && details) details.open = expandedCardIds.has(cardIdentity(card));
  });
  render();
  $("rows").scrollTop = scrollPosition.rows;
  window.scrollTo(scrollPosition.x, scrollPosition.y);
  restoreRowFocus(focus);
}

function undo() {
  const result = history.undo();
  if (result) applySnapshot(result.snapshot);
  hideUndoToast();
  return result;
}

function redo() {
  const result = history.redo();
  if (result) applySnapshot(result.snapshot);
  return result;
}

const BORDER_CONTROL_IDS = [
  "bd-width", "bd-inset", "bd-opacity", "bd-linegap",
  "bd-color-mode", "bd-color", "bd-pattern", "bd-dash", "bd-gap",
  "bd-corner", "bd-corner-size", "bd-ornament", "bd-ornament-size",
  "bd-wear", "bd-glow", "bd-inner", "bd-inner-width", "bd-inner-gap",
  "bd-inner-color-mode", "bd-inner-color"
];
const STAMP_CONTROL_IDS = [
  "st-fill-mode", "st-pattern", "st-wash-level", "st-wash-color-mode", "st-wash-color",
  "st-weight", "st-opacity",
  "st-wear", "st-inner-ring", "st-show-year"
];
const STAMP_WASH_SWATCHES = [
  { hex: "#d9322f", label: "Crimson" },
  { hex: "#ff5a36", label: "Ember" },
  { hex: "#eab308", label: "Gold" },
  { hex: "#10b981", label: "Emerald" },
  { hex: "#06b6d4", label: "Cyan" },
  { hex: "#3b82f6", label: "Cobalt" },
  { hex: "#a855f7", label: "Violet" },
  { hex: "#18181b", label: "Ink Black" }
];

function syncWashSwatches(targetKey, modeOrCustom, hexValue) {
  const isCustom = modeOrCustom === true || modeOrCustom === "custom";
  const isRainbow = modeOrCustom === "rainbow";
  const cleanHex = normalizeHex(hexValue, "").toLowerCase();
  document.querySelectorAll(`.wash-swatches[data-wash-target="${targetKey}"]`).forEach(wrap => {
    wrap.querySelectorAll(".wash-swatch").forEach(btn => {
      const special = btn.dataset.washSpecial || "";
      const active = special === "rainbow"
        ? isRainbow
        : (Boolean(isCustom) && String(btn.dataset.washHex || "").toLowerCase() === cleanHex);
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    const matchBtn = wrap.querySelector(".wash-match-btn");
    if (matchBtn) {
      const isResetActive = !isCustom && !isRainbow;
      matchBtn.classList.toggle("is-active", isResetActive);
      matchBtn.setAttribute("aria-pressed", String(isResetActive));
    }
    const scopeRoot = wrap.parentElement;
    if (scopeRoot && (!document.activeElement?.classList?.contains("color-hex") || !scopeRoot.contains(document.activeElement))) {
      syncColorHexFields(scopeRoot);
    }
  });
}

function nextPatternSeed(currentSeed = 101) {
  let candidate = 101;
  for (let i = 0; i < 8; i++) {
    candidate = 1000 + Math.floor(Math.random() * 9000);
    if (candidate !== Number(currentSeed)) break;
  }
  return candidate;
}

function mountWashSwatches(targetKey, { onPick, onRainbow, onMatchInk, resetLabel = "Match ink", resetTitle = "Match wash colour to stamp ink" }) {
  const isPatternTarget = String(targetKey).includes("pattern");
  document.querySelectorAll(`.wash-swatches[data-wash-target="${targetKey}"]`).forEach(wrap => {
    wrap.replaceChildren();
    for (const sw of STAMP_WASH_SWATCHES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "wash-swatch";
      btn.dataset.washHex = sw.hex;
      btn.style.background = sw.hex;
      btn.title = `Use ${sw.label} (${sw.hex})`;
      btn.setAttribute("aria-label", `Use ${sw.label} ${isPatternTarget ? "pattern" : "wash"} colour`);
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => onPick(sw.hex));
      wrap.append(btn);
    }
    if (isPatternTarget && typeof onRainbow === "function") {
      const rbBtn = document.createElement("button");
      rbBtn.type = "button";
      rbBtn.className = "wash-swatch wash-swatch-rainbow";
      rbBtn.dataset.washSpecial = "rainbow";
      rbBtn.title = "Use Rainbow colours";
      rbBtn.setAttribute("aria-label", "Use Rainbow pattern colours");
      rbBtn.setAttribute("aria-pressed", "false");
      rbBtn.addEventListener("click", () => onRainbow());
      wrap.append(rbBtn);
    }
    const matchBtn = document.createElement("button");
    matchBtn.type = "button";
    matchBtn.className = "wash-match-btn";
    matchBtn.textContent = resetLabel;
    matchBtn.title = resetTitle;
    matchBtn.setAttribute("aria-pressed", "false");
    matchBtn.addEventListener("click", () => onMatchInk());
    wrap.append(matchBtn);
  });
}

function patchCardStampStyle(idx, patch, label, continuousKey = "", { syncModal = false } = {}) {
  if (idx < 0) return;
  const cur = studioState.cards[idx];
  if (!cur) return;
  const base = resolveStampStyle(renderConfig(), cur);
  const merged = compactStampStyle({ ...base, ...patch });
  if (merged) {
    updateCard(idx, { stampStyle: merged });
    if (continuousKey) recordContinuous(label, continuousKey);
    else recordDiscrete(label);
    if (syncModal) syncPreviewControls();
    if (studioState.selectedCard === idx) syncRightInspector();
    if (continuousKey) scheduleRender();
    else {
      buildRows();
      render();
    }
  } else if (!continuousKey) {
    clearCardOverrideFields(["stampStyle"], label);
  }
}

function toHex6(color, fallback = "#111111") {
  return normalizeHex(color, "") || fallback;
}

function resolveActiveThemeStops(theme, overrides = null) {
  if (Array.isArray(overrides?.gradStops) && overrides.gradStops.length >= 2) {
    return overrides.gradStops.map(col => toHex6(col, "#111111")).slice(0, 4);
  }
  if (Array.isArray(theme?.gradStops) && theme.gradStops.length >= 2) {
    return theme.gradStops.map(col => toHex6(col, "#111111")).slice(0, 4);
  }
  const refCard = (studioState.selectedCard >= 0 ? studioState.cards[studioState.selectedCard] : null) || studioState.cards[0] || { h: 35, s: 0.75 };
  const gsHex = toHex6(overrides?.bg || theme?.gs || theme?.bg, "#0b0b10");
  const endSat = theme?.fixed ? 0.7 : Math.max(theme?.sm || 0, refCard.s ?? 0.75);
  const endHex = toHex6(
    overrides?.acc || theme?.fixed,
    hslObjectToHex({ h: refCard.h ?? 35, s: endSat, l: Number(theme?.gl) || 0.45 })
  );
  if (theme?.gradType === "triple" || theme?.gradType === "radial") {
    return [gsHex, blendHex(gsHex, endHex, 0.52), endHex];
  }
  return [gsHex, endHex];
}

function syncQuickColorsControls({ rebuildStops = true } = {}) {
  const themeKey = $("style")?.value || "cream";
  const theme = THEMES[themeKey] || THEMES.cream;
  const isCustomTheme = themeKey === "custom";
  const qc = isCustomTheme ? studioState.settings.customTheme : (studioState.quickColors || {});
  const refCard = (studioState.selectedCard >= 0 ? studioState.cards[studioState.selectedCard] : null) || studioState.cards[0] || { h: 35, s: 0.75 };

  const bgVal = toHex6(qc.bg || theme.bg, "#1f2430");
  const inkVal = toHex6(qc.ink || theme.ink, "#ffffff");
  const accFallback = toHex6(theme.fixed, refCard.accent || hslToHex(refCard));
  const accVal = toHex6(qc.acc, accFallback);
  const tapeVal = toHex6(qc.tape || theme.tape, "#d8b46b");
  const paVal = qc.pa !== undefined ? Boolean(qc.pa) : !theme.fixed;

  if ($("ct_bg")) $("ct_bg").value = bgVal;
  if ($("ct_ink")) $("ct_ink").value = inkVal;
  if ($("ct_acc")) $("ct_acc").value = accVal;
  if ($("ct_tape")) $("ct_tape").value = tapeVal;
  if ($("ct_pa")) $("ct_pa").checked = paVal;
  const effectiveGradEnabled = Boolean(theme.grad || qc.grad);
  if ($("ct_grad")) $("ct_grad").checked = effectiveGradEnabled;

  const legend = $("quick-colours-legend");
  if (legend) {
    legend.textContent = isCustomTheme
      ? "Color options · My theme"
      : (studioState.quickColors ? `Color options · ${theme.n} (customised)` : `Color options · ${theme.n}`);
  }
  if ($("ct_reset")) {
    const customDirty = isCustomTheme && JSON.stringify(studioState.settings.customTheme) !== JSON.stringify(DEFAULT_CUSTOM);
    $("ct_reset").disabled = !(isCustomTheme ? customDirty : Boolean(studioState.quickColors));
  }

  if ($("single-theme-select") && !theme.grad) $("single-theme-select").value = themeKey;
  if ($("grad-theme-select") && theme.grad) $("grad-theme-select").value = themeKey;

  const gradBlock = $("grad-stops-block");
  const gradRow = $("grad-stops-row");
  if (gradBlock && gradRow) {
    const showGradStops = effectiveGradEnabled;
    gradBlock.hidden = !showGradStops;
    if (showGradStops) {
      const stops = resolveActiveThemeStops(theme, isCustomTheme ? CUSTOM : studioState.quickColors);
      const existingInputs = [...gradRow.querySelectorAll("input[data-grad-stop]")];
      if (rebuildStops || existingInputs.length !== stops.length) {
        gradRow.innerHTML = stops.map((hex, idx) =>
          `<label class="swatch-control"><span>Stop ${idx + 1}</span><input type="color" data-grad-stop="${idx}" aria-label="Gradient colour ${idx + 1}" value="${hex}"></label>`
        ).join("");
        attachColorHexFields(gradRow);
      } else {
        stops.forEach((hex, idx) => {
          if (existingInputs[idx] && existingInputs[idx].value !== hex) existingInputs[idx].value = hex;
        });
      }
      if ($("grad-stop-add")) $("grad-stop-add").disabled = stops.length >= 4;
      if ($("grad-stop-remove")) $("grad-stop-remove").disabled = stops.length <= 2;
      syncGradSliderBar(stops);
    } else if (gradRow.children.length) {
      gradRow.replaceChildren();
    }
  }

  const quickScope = $("ct_bg")?.closest("[data-crumb-panel], .studio-tab-panel, .insp-sec");
  if (quickScope) syncColorHexFields(quickScope);
}

function resolveEffectiveGradOffsets(count) {
  const saved = studioState.gradStopOffsets;
  if (Array.isArray(saved) && saved.length === count) return saved.slice();
  return Array.from({ length: count }, (_, idx) => Math.round((idx / Math.max(1, count - 1)) * 100));
}

function syncGradSliderBar(stops = null) {
  const bar = $("grad-slider-bar");
  if (!bar) return;
  const themeKey = $("style")?.value || "cream";
  const theme = THEMES[themeKey] || THEMES.cream;
  const activeStops = Array.isArray(stops) && stops.length >= 2
    ? stops
    : resolveActiveThemeStops(theme, themeKey === "custom" ? CUSTOM : studioState.quickColors);
  const offsets = resolveEffectiveGradOffsets(activeStops.length);
  const cssStops = activeStops.map((hex, idx) => `${hex} ${offsets[idx]}%`).join(", ");
  bar.style.background = `linear-gradient(90deg, ${cssStops})`;
  bar.replaceChildren();
  for (let idx = 0; idx < activeStops.length - 1; idx++) {
    const midPct = Math.round((offsets[idx] + offsets[idx + 1]) / 2);
    const diamond = document.createElement("button");
    diamond.type = "button";
    diamond.className = "grad-midpoint-diamond";
    diamond.dataset.gradMid = String(idx);
    diamond.style.left = `${midPct}%`;
    diamond.setAttribute("aria-label", `Gradient midpoint between stop ${idx + 1} and ${idx + 2} (${midPct}%)`);
    bar.append(diamond);
  }
  activeStops.forEach((hex, idx) => {
    const thumb = document.createElement("button");
    thumb.type = "button";
    thumb.className = `grad-stop-thumb${idx === activeGradientStopIndex ? " is-active" : ""}`;
    thumb.dataset.gradThumb = String(idx);
    thumb.style.left = `${offsets[idx]}%`;
    thumb.style.backgroundColor = hex;
    thumb.setAttribute("aria-label", `Gradient stop ${idx + 1} (${offsets[idx]}%)`);
    bar.append(thumb);
  });
}

function ensureBackGradState() {
  if (!Array.isArray(studioState.cardBackGradStops) || studioState.cardBackGradStops.length < 2) {
    studioState.cardBackGradStops = SET0.cardBackGradStops.slice();
  }
  const count = studioState.cardBackGradStops.length;
  if (!Array.isArray(studioState.cardBackGradStopOffsets) || studioState.cardBackGradStopOffsets.length !== count) {
    studioState.cardBackGradStopOffsets = Array.from({ length: count }, (_, idx) =>
      Math.round((idx / Math.max(1, count - 1)) * 100)
    );
  }
  if (pvbActiveGradStop >= count) pvbActiveGradStop = count - 1;
  if (pvbActiveGradStop < 0) pvbActiveGradStop = 0;
  return {
    stops: studioState.cardBackGradStops,
    offsets: studioState.cardBackGradStopOffsets
  };
}

function syncBackGradSliderBar({ rebuildStops = true } = {}) {
  const bar = $("card-back-grad-bar");
  const row = $("card-back-grad-stops-row");
  if (!bar) return;
  const { stops, offsets } = ensureBackGradState();
  const cssStops = stops.map((hex, idx) => `${hex} ${offsets[idx]}%`).join(", ");
  bar.style.background = `linear-gradient(90deg, ${cssStops})`;
  bar.replaceChildren();
  for (let idx = 0; idx < stops.length - 1; idx++) {
    const midPct = Math.round((offsets[idx] + offsets[idx + 1]) / 2);
    const diamond = document.createElement("button");
    diamond.type = "button";
    diamond.className = "grad-midpoint-diamond";
    diamond.dataset.backGradMid = String(idx);
    diamond.style.left = `${midPct}%`;
    diamond.setAttribute("aria-label", `Back gradient midpoint between stop ${idx + 1} and ${idx + 2} (${midPct}%)`);
    bar.append(diamond);
  }
  stops.forEach((hex, idx) => {
    const thumb = document.createElement("button");
    thumb.type = "button";
    thumb.className = `grad-stop-thumb${idx === pvbActiveGradStop ? " is-active" : ""}`;
    thumb.dataset.backGradThumb = String(idx);
    thumb.style.left = `${offsets[idx]}%`;
    thumb.style.backgroundColor = hex;
    thumb.setAttribute("aria-label", `Back gradient stop ${idx + 1} (${offsets[idx]}%)`);
    bar.append(thumb);
  });
  if (row) {
    const existingInputs = [...row.querySelectorAll("input[data-back-grad-stop]")];
    if (rebuildStops || existingInputs.length !== stops.length) {
      row.innerHTML = stops.map((hex, idx) =>
        `<label class="swatch-control"><span>Stop ${idx + 1}</span><input type="color" data-back-grad-stop="${idx}" aria-label="Back gradient colour ${idx + 1}" value="${hex}"></label>`
      ).join("");
      attachColorHexFields(row);
    } else {
      stops.forEach((hex, idx) => {
        if (existingInputs[idx] && existingInputs[idx].value !== hex) existingInputs[idx].value = hex;
      });
      syncColorHexFields(row);
    }
  }
  if ($("card-back-grad-add")) $("card-back-grad-add").disabled = stops.length >= 4;
  if ($("card-back-grad-remove")) $("card-back-grad-remove").disabled = stops.length <= 2;
}

function populateFilteredThemeSelects() {
  const singleSel = $("single-theme-select");
  const gradSel = $("grad-theme-select");
  const grouped = getGroupedThemes();
  if (singleSel) {
    singleSel.innerHTML = `<option value="">Choose a single-colour theme…</option>` + grouped
      .map(([lbl, entries]) => {
        const items = entries.filter(([, t]) => !t.grad);
        return items.length ? `<optgroup label="${escapeHtml(lbl)}">${items.map(([k, v]) => `<option value="${k}">${escapeHtml(v.n)}</option>`).join("")}</optgroup>` : "";
      }).join("");
  }
  if (gradSel) {
    gradSel.innerHTML = `<option value="">Choose a gradient theme…</option>` + grouped
      .map(([lbl, entries]) => {
        const items = entries.filter(([, t]) => Boolean(t.grad));
        return items.length ? `<optgroup label="${escapeHtml(lbl)}">${items.map(([k, v]) => `<option value="${k}">${escapeHtml(v.n)}</option>`).join("")}</optgroup>` : "";
      }).join("");
  }
}

function renderExtraStampsEditor({
  containerId,
  getList,
  setList,
  labelPrefix = "Extra stamp",
  autoColorLabel = "Use card accent colour",
  includePosition = false,
  panelOptions = null,
  minScale = 40,
  maxScale = 200,
  fillModeOptions = [
    { value: "inherit", label: "Inherit main" },
    { value: "outline", label: "Outline" },
    { value: "tinted", label: "Tinted wash" },
    { value: "solid", label: "Solid badge" }
  ]
}) {
  const container = $(containerId);
  if (!container) return;
  const list = getList() || [];
  container.replaceChildren();
  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "hint";
    empty.textContent = "No extra stamps yet. Click “+ Add stamp” to add a VIP or custom badge.";
    container.append(empty);
    return;
  }
  const shapeOptsHtml = SKINDS.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(STAMPS[k]?.name || k)}</option>`).join("");
  const fillModeOptsHtml = fillModeOptions
    .map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`)
    .join("");
  const panelOptsHtml = Array.isArray(panelOptions) && panelOptions.length
    ? panelOptions.map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join("")
    : "";
  const normalizeItem = (rawItem, index) => {
    const item = normalizeExtraStamp(rawItem, index);
    if (!item) return item;
    const rawScale = rawItem?.scale;
    const parsedScale = Number(rawScale);
    return {
      ...item,
      ...(panelOptsHtml ? { panel: ["both", "front", "back"].includes(rawItem?.panel) ? rawItem.panel : "both" } : {}),
      scale: rawScale != null && Number.isFinite(parsedScale)
        ? Math.round(Math.max(minScale, Math.min(maxScale, parsedScale)))
        : Math.max(minScale, Math.min(maxScale, item.scale))
    };
  };
  list.forEach((rawItem, idx) => {
    const item = normalizeItem(rawItem, idx);
    const cardEl = document.createElement("div");
    cardEl.className = "extra-stamp-card";
    cardEl.innerHTML = `
      <div class="extra-stamp-head">
        <input type="text" data-xs-field="text" placeholder="Stamp label (e.g. VIP)" value="${escapeHtml(item.text || "")}" aria-label="${labelPrefix} ${idx + 1} text">
        <button class="danger sm" type="button" data-xs-remove="${idx}" aria-label="Remove ${labelPrefix} ${idx + 1}" title="Remove stamp">${iconMarkup("close")}</button>
      </div>
      <div class="extra-stamp-grid">
        <label class="fld"><span>Shape</span><select data-xs-field="shape">${shapeOptsHtml}</select></label>
        <label class="fld"><span>Ink style</span><select data-xs-field="fillMode">${fillModeOptsHtml}</select></label>
        ${panelOptsHtml ? `<label class="fld"><span>Panel</span><select data-xs-field="panel">${panelOptsHtml}</select></label>` : ""}
        <label class="fld"><span>Year (opt)</span><input type="text" data-xs-field="year" placeholder="Blank" value="${escapeHtml(item.year || "")}"></label>
        <label class="fld"><span class="lbl-row"><span>Size</span><output data-xs-out="scale">${item.scale}%</output></span><input type="range" data-xs-field="scale" min="${minScale}" max="${maxScale}" step="5" value="${item.scale}"></label>
        <label class="fld"><span class="lbl-row"><span>Angle</span><output data-xs-out="r">${Math.round(item.r || 0)}°</output></span><input type="range" data-xs-field="r" min="-180" max="180" step="5" value="${Math.round(item.r || 0)}"></label>
        ${includePosition ? `<label class="fld"><span class="lbl-row"><span>X position</span><output data-xs-out="x">${Math.round(item.x * 100)}%</output></span><input type="range" data-xs-field="x" min="10" max="90" step="1" value="${Math.round(item.x * 100)}"></label>
        <label class="fld"><span class="lbl-row"><span>Y position</span><output data-xs-out="y">${Math.round(item.y * 100)}%</output></span><input type="range" data-xs-field="y" min="10" max="90" step="1" value="${Math.round(item.y * 100)}"></label>` : ""}
        <label class="fld"><span>Custom hex</span><input type="color" data-xs-field="color" value="${escapeHtml(item.color || "#d9322f")}"${item.autoColor ? " disabled" : ""}></label>
        <label class="switch-row" style="grid-column:1 / -1">
          <input type="checkbox" role="switch" class="switch-input" data-xs-field="autoColor"${item.autoColor ? " checked" : ""}>
          <span class="switch-track" aria-hidden="true"></span>
          <span class="switch-text">${escapeHtml(autoColorLabel)}</span>
        </label>
      </div>`;
    cardEl.querySelector("[data-xs-field='shape']").value = item.shape;
    cardEl.querySelector("[data-xs-field='fillMode']").value = item.fillMode;
    if (panelOptsHtml && cardEl.querySelector("[data-xs-field='panel']")) {
      cardEl.querySelector("[data-xs-field='panel']").value = item.panel || "both";
    }
    hydrateIcons(cardEl);
    attachColorHexFields(cardEl);

    cardEl.querySelector("[data-xs-remove]").addEventListener("click", () => {
      const next = getList().filter((_, i) => i !== idx);
      setList(next, `remove ${labelPrefix.toLowerCase()}`, true);
    });
    cardEl.querySelectorAll("[data-xs-field]").forEach(ctrl => {
      const field = ctrl.dataset.xsField;
      const updateItem = (commit = false) => {
        const curList = getList().slice();
        const cur = normalizeItem(curList[idx] || {}, idx);
        const val = ctrl.type === "checkbox"
          ? ctrl.checked
          : (field === "scale" || field === "r" ? Number(ctrl.value)
            : field === "x" || field === "y" ? Number(ctrl.value) / 100
              : ctrl.value);
        cur[field] = val;
        if (field === "color") cur.autoColor = false;
        curList[idx] = normalizeItem(cur, idx);
        if (field === "scale") cardEl.querySelector("[data-xs-out='scale']").textContent = `${curList[idx].scale}%`;
        if (field === "r") cardEl.querySelector("[data-xs-out='r']").textContent = `${Math.round(curList[idx].r)}°`;
        if (field === "x" || field === "y") cardEl.querySelector(`[data-xs-out='${field}']`).textContent = `${Math.round(curList[idx][field] * 100)}%`;
        if (field === "autoColor") {
          const colorIn = cardEl.querySelector("[data-xs-field='color']");
          if (colorIn) colorIn.disabled = Boolean(curList[idx].autoColor);
        }
        setList(curList, `edit ${labelPrefix.toLowerCase()} ${field}`, commit);
      };
      ctrl.addEventListener("input", () => updateItem(false));
      ctrl.addEventListener("change", () => updateItem(true));
    });
    container.append(cardEl);
  });
}

function renderGlobalExtraStampsEditor() {
  renderExtraStampsEditor({
    containerId: "extra-stamps-list",
    getList: () => studioState.extraStamps,
    setList: (next, label, discrete) => {
      studioState.extraStamps = sanitizeExtraStamps(next);
      if (discrete) {
        renderGlobalExtraStampsEditor();
        recordDiscrete(label);
        render();
      } else {
        scheduleRender();
      }
    },
    labelPrefix: "Extra stamp"
  });
  if ($("extra-stamp-add")) $("extra-stamp-add").disabled = (studioState.extraStamps?.length || 0) >= EXTRA_STAMP_MAX;
}

function renderBoxStampsEditor() {
  const boxTemplate = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
  const stamps = boxTemplate.appearance.stamps;
  renderExtraStampsEditor({
    containerId: "box-stamps-list",
    getList: () => normalizeBoxTemplateSettings(studioState.settings.boxTemplate).appearance.stamps,
    setList: (next, label, discrete) => {
      const current = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
      studioState.settings.boxTemplate = normalizeBoxTemplateSettings({
        ...current,
        appearance: { ...current.appearance, stamps: sanitizeBoxTemplateStamps(next) }
      });
      if (discrete) {
        renderBoxStampsEditor();
        recordDiscrete(label);
        render();
      } else {
        scheduleRender();
      }
    },
    labelPrefix: "Box stamp",
    autoColorLabel: "Use shared box stamp ink",
    includePosition: true,
    panelOptions: [
      { value: "both", label: "Both panels" },
      { value: "front", label: "Front only" },
      { value: "back", label: "Back only" }
    ],
    minScale: BOX_TEMPLATE_STAMP_SCALE_MIN,
    maxScale: BOX_TEMPLATE_STAMP_SCALE_MAX,
    fillModeOptions: [
      { value: "outline", label: "Outline" },
      { value: "tinted", label: "Tinted wash" },
      { value: "solid", label: "Solid badge" }
    ]
  });
  if ($("box-stamp-add")) $("box-stamp-add").disabled = stamps.length >= BOX_TEMPLATE_STAMP_MAX;
  if ($("box-stamps-count")) $("box-stamps-count").textContent = `${stamps.length} / ${BOX_TEMPLATE_STAMP_MAX}`;
  syncBoxMoveStampsButtons();
}

function updateBoxStampData(index, patch) {
  const current = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
  if (!current.appearance.stamps[index]) return;
  const stamps = current.appearance.stamps.map((stamp, stampIndex) =>
    stampIndex === index ? { ...stamp, ...patch } : stamp
  );
  studioState.settings.boxTemplate = normalizeBoxTemplateSettings({
    ...current,
    appearance: { ...current.appearance, stamps }
  });
}

function patchBoxStampPreview(index) {
  const stamp = normalizeBoxTemplateSettings(studioState.settings.boxTemplate).appearance.stamps[index];
  if (!stamp) return;
  document.querySelectorAll(`#box-editor-preview .box-stamp-target[data-box-stamp-index="${index}"]`).forEach(target => {
    const panelWidth = Number(target.dataset.panelWidth);
    const panelHeight = Number(target.dataset.panelHeight);
    const scale = Math.min(panelWidth, panelHeight) * 0.5 * (stamp.scale / 100) / 40;
    const { x, y } = clampBoxStampPosition(stamp.x, stamp.y, stamp.scale, panelWidth, panelHeight);
    const px = Number(target.dataset.panelX) + x * panelWidth;
    const py = Number(target.dataset.panelY) + y * panelHeight;
    const transform = `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${stamp.r.toFixed(1)}) scale(${scale})`;
    target.dataset.x = String(x);
    target.dataset.y = String(y);
    target.dataset.r = String(stamp.r);
    target.dataset.scale = String(scale);
    const artwork = target.querySelector(".box-stamp-art > g");
    const handles = target.querySelector(".box-stamp-handles");
    if (artwork) artwork.setAttribute("transform", transform);
    if (handles) handles.setAttribute("transform", transform);
  });
}

function themeTagLabel(theme) {
  if (!theme.grad) return "";
  if (theme.gradType === "radial") return "Radial";
  if (theme.gradType === "triple" || (Array.isArray(theme.gradStops) && theme.gradStops.length === 3)) return "3-colour";
  if (theme.gradType === "multi" || (Array.isArray(theme.gradStops) && theme.gradStops.length >= 4)) return "4-colour";
  return "Gradient";
}

function effectivePreviewThemeForThumb(key, theme) {
  if (key !== ($("style")?.value || "cream") || !studioState.quickColors || key === "custom") return theme;
  const qc = studioState.quickColors;
  return {
    ...theme,
    ...(qc.bg ? { bg: qc.bg } : {}),
    ...(qc.ink ? { ink: qc.ink } : {}),
    ...(qc.acc && qc.pa !== true ? { fixed: qc.acc } : {}),
    ...(Array.isArray(qc.gradStops) && qc.gradStops.length >= 2 ? { gradStops: qc.gradStops, gs: qc.gradStops[0] } : {})
  };
}

function buildThemeDropdown(filterText = "") {
  const listEl = $("theme-menu-list");
  if (!listEl) return;
  const q = String(filterText || "").trim().toLowerCase();
  const activeKey = $("style")?.value || "cream";
  const groups = getGroupedThemes();
  const html = groups.map(([groupLabel, entries]) => {
    const filtered = q
      ? entries.filter(([, theme]) =>
        theme.n.toLowerCase().includes(q) || groupLabel.toLowerCase().includes(q) || themeTagLabel(theme).toLowerCase().includes(q)
      )
      : entries;
    if (!filtered.length) return "";
    const optionsHtml = filtered.map(([key, theme]) => {
      const tag = themeTagLabel(theme);
      const selected = key === activeKey;
      return `<button class="theme-option" type="button" role="option" data-theme-key="${escapeHtml(key)}" aria-selected="${selected}">
        <span class="theme-thumb">${renderThemeThumbSvg(key, theme, "th-mnu")}</span>
        <span class="theme-option-name">${escapeHtml(theme.n)}</span>
        ${tag ? `<span class="theme-option-tag">${tag}</span>` : ""}
      </button>`;
    }).join("");
    return `<div class="theme-group-label">${escapeHtml(groupLabel)}</div>${optionsHtml}`;
  }).join("");
  listEl.innerHTML = html || `<p class="hint" style="padding:10px">No matching themes.</p>`;
}

function syncThemeDropdown() {
  const key = $("style")?.value || "cream";
  const theme = THEMES[key] || THEMES.cream;
  const previewTheme = effectivePreviewThemeForThumb(key, theme);
  if ($("theme-trigger-thumb")) $("theme-trigger-thumb").innerHTML = renderThemeThumbSvg(key, previewTheme, "th-trg");
  if ($("theme-trigger-label")) $("theme-trigger-label").textContent = theme.n || "Cream";
  if ($("theme-trigger-cat")) $("theme-trigger-cat").textContent = theme.cat || theme.grp || "Theme";
  $("theme-menu-list")?.querySelectorAll(".theme-option").forEach(btn => {
    btn.setAttribute("aria-selected", String(btn.dataset.themeKey === key));
  });
}

function closeThemeMenu(restoreFocus = false) {
  const menu = $("theme-menu");
  const trigger = $("theme-trigger");
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  trigger?.setAttribute("aria-expanded", "false");
  if (restoreFocus) trigger?.focus();
}

function openThemeMenu() {
  const menu = $("theme-menu");
  const trigger = $("theme-trigger");
  if (!menu) return;
  if ($("theme-filter")) $("theme-filter").value = "";
  buildThemeDropdown("");
  menu.hidden = false;
  trigger?.setAttribute("aria-expanded", "true");
  const activeOption = menu.querySelector('.theme-option[aria-selected="true"]');
  activeOption?.scrollIntoView({ block: "nearest" });
  ($("theme-filter") || activeOption)?.focus();
}

function selectThemeKey(key) {
  if (!key || !THEMES[key] || !$("style")) return;
  $("style").value = key;
  studioState.quickColors = undefined;
  syncQuickColorsControls({ rebuildStops: true });
  syncThemeDropdown();
  closeThemeMenu(true);
  recordDiscrete("change theme");
  render();
}

function bindHistoryControlEvents() {
  const labels = {
    sheetTitle: "change sheet title",
    style: "change theme",
    titleFont: "change title font",
    titleScale: "change card title size",
    subFont: "change subtitle font",
    subScale: "change subtitle size",
    doors: "change doors text",
    side: "change right margin text",
    leftMargin: "change left margin text",
    admitText: "change top-left badge text",
    passText: "change pass badge text",
    stamp: "change stamp text",
    stampYear: "change stamp year",
    stampSize: "change stamp size",
    stampColor: "change stamp colour",
    stampWear: "change stamp wear",
    borderWear: "change border wear",
    gradientSpread: "change gradient spread",
    gradMode: "change gradient style",
    paper: "change paper size",
    cardSize: "change card size",
    lockTicketRatio: "toggle square Ticket ratio on taller cards",
    cardOrientation: "change card orientation",
    vcBadge: "change visiting card badge",
    cutterCorners: "change cutter corner radius",
    grain: "change paper grain",
    edgeWear: "change vignette",
    scuffs: "change surface scuffs",
    scuffRotation: "change scuff rotation",
    paperPattern: "change paper pattern",
    paperPatternOpacity: "change paper pattern strength",
    paperPatternScale: "change paper pattern scale",
    paperPatternColorMode: "change paper pattern colour source",
    paperPatternColor: "change paper pattern colour",
    yearBadge: "change year badge",
    yearBadgeWashed: "toggle washed year badge",
    tearStyle: "change tear line",
    tearNotches: "toggle tear line notches",
    photoFilter: "change photo filter",
    cropMarks: "toggle crop marks",
    bleed: "toggle bleed",
    bleedMm: "change bleed size",
    cardBack: "toggle mirrored card backs",
    cardBackUseBaseColor: "toggle solid card-back colour",
    cardBackBgMode: "change card back background mode",
    cardBackBgColor: "change card back background colour",
    cardBackGradMode: "change card back gradient style",
    cardBackGradAngle: "change card back gradient angle",
    cardBackGradSpread: "change card back gradient spread",
    cardBackPaperPattern: "change card back paper pattern",
    cardBackPaperPatternOpacity: "change card back pattern strength",
    cardBackPaperPatternScale: "change card back pattern scale",
    cardBackPaperPatternColorMode: "change card back pattern colour source",
    cardBackPaperPatternColor: "change card back pattern colour",
    cardBackBorderStyle: "change card back border style",
    cardBackBorderColorMode: "change card back border colour mode",
    cardBackBorderColor: "change card back border colour",
    cardBackLogoColorMode: "change card back stamp colour",
    cardBackLogoColor: "change card back custom stamp colour",
    cardBackStampShape: "change card back stamp shape",
    cardBackStampText: "change card back stamp text",
    cardBackStampYear: "change card back stamp year",
    cardBackStampFill: "change card back stamp fill",
    cardBackStampWashLevel: "change card back wash level",
    cardBackStampWashMode: "change card back wash colour mode",
    cardBackStampWashColor: "change card back wash colour",
    cardBackStampWear: "change card back stamp wash",
    cardBackStampOpacity: "change card back stamp opacity",
    cardBackStampScale: "change card back stamp size",
    cardBackStampRotation: "change card back stamp rotation",
    nfc: "toggle NFC badge",
    nfcStyle: "change NFC platform logo",
    nfcScale: "change NFC badge size",
    cutTemplate: "toggle cut template",
    stampAuto: "toggle stamp accent",
    regMarks: "toggle registration marks",
    punchHole: "toggle punch hole",
    centerTitle: "toggle centered title",
    halftone: "toggle photo halftone",
    cornerHardware: "change border hardware"
  };
  labels.boxTemplateEnabled = "toggle box template";
  const controls = new Map();
  for (const [field, id] of Object.entries(SETTINGS_FIELDS)) controls.set(id, labels[field]);
  for (const [field, id] of Object.entries(CHECK_FIELDS)) controls.set(id, labels[field]);
  for (const [id, label] of [
    ["box-front-color", "change front box panel colour"],
    ["box-back-color", "change back box panel colour"],
    ["box-gradient-mode", "change box gradient style"],
    ["box-gradient-angle", "change box gradient angle"],
    ["box-gradient-spread", "change box gradient spread"],
    ["box-paper-pattern", "change box paper pattern"],
    ["box-paper-pattern-opacity", "change box paper pattern strength"],
    ["box-stamp-color", "change shared box stamp ink"]
  ]) controls.set(id, label);
  for (const key of CUSTOM_FIELDS) controls.set("ct_" + key, `change custom ${key} colour`);
  for (const id of BORDER_CONTROL_IDS) controls.set(id, "customise border");
  for (const id of STAMP_CONTROL_IDS) controls.set(id, "customise stamp");
  controls.forEach((label, id) => {
    const element = $(id);
    if (element) bindContinuousHistory(element, label, `setting:${id}`);
  });
  const backBorderThemeColor = $("card-back-theme-border-color");
  if (backBorderThemeColor) {
    bindContinuousHistory(backBorderThemeColor, "change theme-specific back border colour", "setting:card-back-theme-border-color");
    backBorderThemeColor.addEventListener("input", () => {
      const color = normalizeHex(backBorderThemeColor.value, "");
      if (!color) return;
      if (pvbEditScope === "card") {
        if ($("card-back-border-mode")) $("card-back-border-mode").value = "custom";
        if ($("card-back-border-color")) $("card-back-border-color").value = color;
        commitPvbCardOverrides();
        syncCardBackControls();
        scheduleRender();
        return;
      }
      const layout = currentLayout || layoutFromControls();
      const page = Math.floor(Math.max(0, pvbSlotIndex) / Math.max(1, layout.PER));
      const card = studioState.cards[pvbSlotIndex] || null;
      const themeKey = cardVisualRenderContext(card, renderConfig(), page).cardThemeKey;
      studioState.cardBackBorderColorsByTheme = {
        ...studioState.cardBackBorderColorsByTheme,
        [themeKey]: color
      };
      scheduleRender();
    });
  }
  $("card-back-theme-border-reset")?.addEventListener("click", () => {
    if (pvbEditScope === "card") {
      if ($("card-back-border-mode")) $("card-back-border-mode").value = pvbSheetBackSnapshot?.cardBackBorderColorMode || "";
      if ($("card-back-border-color")) $("card-back-border-color").value = pvbSheetBackSnapshot?.cardBackBorderColor || "#1b1a19";
      commitPvbCardOverrides();
      syncCardBackControls();
      recordDiscrete("clear card back border colour");
      scheduleRender();
      return;
    }
    const layout = currentLayout || layoutFromControls();
    const page = Math.floor(Math.max(0, pvbSlotIndex) / Math.max(1, layout.PER));
    const card = studioState.cards[pvbSlotIndex] || null;
    const themeKey = cardVisualRenderContext(card, renderConfig(), page).cardThemeKey;
    const colors = { ...studioState.cardBackBorderColorsByTheme };
    delete colors[themeKey];
    studioState.cardBackBorderColorsByTheme = colors;
    recordDiscrete("clear theme-specific back border colour");
    scheduleRender();
  });
  document.querySelectorAll("[data-quick-mount]").forEach(input => {
    const name = MOUNT_NAMES[input.value] || "mount";
    bindContinuousHistory(input, `toggle ${name.toLowerCase()} mount`, `mount:${input.value}`);
  });
}

function buildBorderPicker() {
  const container = $("border-picker");
  if (!container) return;
  container.replaceChildren();
  BORDER_STYLES.forEach(style => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "border-swatch";
    btn.setAttribute("role", "radio");
    btn.dataset.borderStyle = String(style.id);
    btn.setAttribute("aria-checked", String(style.id === studioState.borderStyle));
    btn.tabIndex = style.id === studioState.borderStyle ? 0 : -1;
    btn.innerHTML = `<span class="border-swatch-svg"></span><span class="border-swatch-name">${escapeHtml(style.name)}</span>`;
    container.append(btn);
  });
  lastSwatchThemeKey = "";
  refreshBorderSwatches();
}

function refreshBorderSwatches() {
  const container = $("border-picker");
  if (!container) return;
  const active = THEMES[$("style").value] || THEMES.cream;
  const accent = active.fixed || "#ff5a36";
  const key = `${active.bg || ""}|${active.ink || ""}|${accent}|${active.hi || ""}`;
  if (key === lastSwatchThemeKey) return;
  lastSwatchThemeKey = key;
  container.querySelectorAll(".border-swatch").forEach(btn => {
    const styleId = Number(btn.dataset.borderStyle);
    btn.querySelector(".border-swatch-svg").innerHTML = renderBorderSwatchSvg(styleId, accent, active);
  });
}

function syncBorderControls() {
  const bwearEl = $("bwear");
  const resolved = resolveBorderConfig({
    borderStyle: studioState.borderStyle,
    borderWear: bwearEl ? Number(bwearEl.value) : 35,
    border: studioState.borderConfig
  }, null);
  const meta = getBorderStyleMeta(resolved.style);
  const sup = meta.supports;

  const activeLabel = $("border-style-active");
  if (activeLabel) activeLabel.textContent = meta.name;

  document.querySelectorAll("#border-picker .border-swatch").forEach(btn => {
    const selected = Number(btn.dataset.borderStyle) === resolved.style;
    btn.setAttribute("aria-checked", String(selected));
    btn.tabIndex = selected ? 0 : -1;
  });

  const printNote = $("border-print-note");
  if (printNote) {
    printNote.textContent = meta.printNote || "";
    printNote.hidden = !meta.printNote;
  }
  const noneNote = $("border-none-note");
  if (noneNote) noneNote.hidden = meta.id !== 15;
  const grid = $("border-controls-grid");
  if (grid) grid.hidden = meta.id === 15;

  const setVal = (id, value) => {
    const el = $(id);
    if (!el) return;
    if (el.type === "checkbox") el.checked = Boolean(value);
    else el.value = String(value);
  };
  setVal("bd-width", resolved.width);
  setVal("bd-inset", resolved.inset);
  setVal("bd-opacity", resolved.opacity);
  setVal("bd-linegap", resolved.lineGap);
  setVal("bd-color-mode", resolved.colorMode);
  setVal("bd-color", resolved.color);
  setVal("bd-pattern", resolved.pattern);
  setVal("bd-dash", resolved.dash);
  setVal("bd-gap", resolved.gap);
  setVal("bd-corner", resolved.corner);
  setVal("bd-corner-size", resolved.cornerSize);
  setVal("bd-ornament", resolved.ornament);
  setVal("bd-ornament-size", resolved.ornamentSize);
  setVal("bd-wear", resolved.wear);
  setVal("bd-glow", resolved.glow);
  setVal("bd-inner", resolved.inner);
  setVal("bd-inner-width", resolved.innerWidth);
  setVal("bd-inner-gap", resolved.innerGap);
  setVal("bd-inner-color-mode", resolved.innerColorMode);
  setVal("bd-inner-color", resolved.innerColor);

  $("bd-width-val").textContent = Number(resolved.width).toFixed(1);
  $("bd-inset-val").textContent = Number(resolved.inset).toFixed(1);
  $("bd-opacity-val").textContent = `${Math.round(resolved.opacity)}%`;
  $("bd-linegap-val").textContent = Number(resolved.lineGap).toFixed(1);
  $("bd-dash-val").textContent = String(resolved.dash);
  $("bd-gap-val").textContent = String(resolved.gap);
  $("bd-corner-size-val").textContent = String(resolved.cornerSize);
  $("bd-ornament-size-val").textContent = String(resolved.ornamentSize);
  $("bd-wear-val").textContent = `${Math.round(resolved.wear)}%`;
  $("bd-glow-val").textContent = `${Math.round(resolved.glow)}%`;
  $("bd-inner-width-val").textContent = Number(resolved.innerWidth).toFixed(1);
  $("bd-inner-gap-val").textContent = Number(resolved.innerGap).toFixed(1);

  const showGroup = (group, visible) => {
    const el = document.querySelector(`[data-border-group="${group}"]`);
    if (el) el.hidden = !visible;
  };
  showGroup("width", sup.width);
  showGroup("inset", sup.inset);
  showGroup("opacity", sup.opacity);
  showGroup("lineGap", sup.lineGap);
  showGroup("color", sup.color);
  showGroup("customColor", sup.color && resolved.colorMode === "custom");
  showGroup("pattern", sup.pattern);
  showGroup("dash", sup.pattern && (resolved.pattern === "dashed" || resolved.pattern === "dashdot"));
  showGroup("dashGap", sup.pattern && resolved.pattern !== "solid");
  showGroup("corner", sup.corner);
  showGroup("cornerSize", sup.corner && resolved.corner !== "square");
  showGroup("ornament", sup.ornament);
  showGroup("ornamentSize", sup.ornament && resolved.ornament !== "none");
  showGroup("wear", sup.wear);
  showGroup("glow", sup.glow);
  showGroup("inner", sup.inner);

  $("bd-inner-fields").hidden = !(sup.inner && resolved.inner);
  $("bd-inner-color-wrap").hidden = !(sup.inner && resolved.inner && resolved.innerColorMode === "custom");

  const metaEl = $("border-customise-meta");
  if (metaEl) {
    if (meta.id === 15) {
      metaEl.textContent = "None";
    } else if (hasBorderOverrides(resolved)) {
      const tags = [`${Number(resolved.width).toFixed(1)}px`];
      if (sup.corner && resolved.corner !== meta.defaults.corner) tags.push(resolved.corner);
      if (resolved.ornament !== "none") tags.push(resolved.ornament);
      if (resolved.inner) tags.push("+inner");
      if (resolved.glow > 0 && resolved.glow !== meta.defaults.glow) tags.push("glow");
      metaEl.textContent = tags.join(" · ");
    } else {
      metaEl.textContent = "Default";
    }
  }

  const applySelBtn = $("bd-apply-selected");
  if (applySelBtn) applySelBtn.textContent = `Apply to card #${studioState.selectedCard + 1}`;
  const activeEl = document.activeElement;
  const borderScope = $("border-controls-grid");
  if (borderScope && (!activeEl?.classList?.contains("color-hex") || !borderScope.contains(activeEl))) {
    syncColorHexFields(borderScope);
  }
}

function readBorderControlsIntoState(syncBwear = true) {
  const raw = {
    width: Number($("bd-width").value),
    inset: Number($("bd-inset").value),
    opacity: Number($("bd-opacity").value),
    lineGap: Number($("bd-linegap").value),
    colorMode: $("bd-color-mode").value,
    color: $("bd-color").value,
    pattern: $("bd-pattern").value,
    dash: Number($("bd-dash").value),
    gap: Number($("bd-gap").value),
    corner: $("bd-corner").value,
    cornerSize: Number($("bd-corner-size").value),
    ornament: $("bd-ornament").value,
    ornamentSize: Number($("bd-ornament-size").value),
    glow: Number($("bd-glow").value),
    inner: $("bd-inner").checked,
    innerWidth: Number($("bd-inner-width").value),
    innerGap: Number($("bd-inner-gap").value),
    innerColorMode: $("bd-inner-color-mode").value,
    innerColor: $("bd-inner-color").value
  };
  studioState.borderConfig = compactBorderOverrides(studioState.borderStyle, raw);
  if (syncBwear && $("bwear") && $("bd-wear")) {
    $("bwear").value = $("bd-wear").value;
  }
  syncBorderControls();
  scheduleRender();
}

function populateBorderPresets(selectedId = "") {
  const select = $("bd-preset-select");
  if (!select) return;
  const presets = getBorderPresets();
  select.innerHTML = `<option value="">Saved presets…</option>${presets.map(p =>
    `<option value="${escapeHtml(p.id)}"${p.id === selectedId ? " selected" : ""}>${escapeHtml(p.name)} (${escapeHtml(getBorderStyleMeta(p.border.style).name)})</option>`
  ).join("")}`;
  syncPresetButtons();
}

function syncPresetButtons() {
  const select = $("bd-preset-select");
  if (!select) return;
  const hasSelection = Boolean(select.value);
  $("bd-preset-apply").disabled = !hasSelection;
  $("bd-preset-apply-card").disabled = !hasSelection;
  $("bd-preset-delete").disabled = !hasSelection;
}

function selectBorderStyle(styleId) {
  const nextId = Math.max(0, Math.min(BORDER_STYLES.length - 1, Number(styleId) || 0));
  if (nextId === studioState.borderStyle) return;
  studioState.borderStyle = nextId;
  studioState.borderConfig = undefined;
  syncBorderControls();
  recordDiscrete("change border style");
  render();
}

function buildStampPicker() {
  const container = $("stamp-picker");
  if (!container) return;
  container.replaceChildren();
  STAMP_OPTIONS.forEach(opt => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "border-swatch stamp-swatch";
    btn.setAttribute("role", "radio");
    btn.dataset.stampShape = opt.id;
    btn.setAttribute("aria-checked", String(opt.id === studioState.stampShape));
    btn.tabIndex = opt.id === studioState.stampShape ? 0 : -1;
    btn.innerHTML = `<span class="border-swatch-svg"></span><span class="border-swatch-name">${escapeHtml(opt.name)}</span>`;
    container.append(btn);
  });
  lastStampSwatchKey = "";
  refreshStampSwatches();
}

function refreshStampSwatches() {
  const container = $("stamp-picker");
  if (!container) return;
  const active = THEMES[$("style").value] || THEMES.cream;
  const accent = $("sauto")?.checked ? (active.fixed || "#ff5a36") : ($("scol")?.value || "#d9322f");
  const style = resolveStampStyle({ stampShape: studioState.stampShape, stampStyle: studioState.stampStyle }, null);
  const key = `${active.bg || ""}|${active.ink || ""}|${accent}|${JSON.stringify(style)}`;
  if (key === lastStampSwatchKey) return;
  lastStampSwatchKey = key;
  container.querySelectorAll(".stamp-swatch").forEach(btn => {
    const shapeKey = btn.dataset.stampShape;
    btn.querySelector(".border-swatch-svg").innerHTML = renderStampSwatchSvg(shapeKey, accent, active, style);
  });
}

function syncStampControls() {
  const wearEl = $("wear");
  const resolved = resolveStampStyle({
    stampShape: studioState.stampShape,
    stampStyle: studioState.stampStyle
  }, null);
  const wearVal = wearEl ? Number(wearEl.value) : 35;

  const activeLabel = $("stamp-shape-active");
  if (activeLabel) activeLabel.textContent = getStampShapeName(studioState.stampShape);

  document.querySelectorAll("#stamp-picker .stamp-swatch").forEach(btn => {
    const selected = btn.dataset.stampShape === studioState.stampShape;
    btn.setAttribute("aria-checked", String(selected));
    btn.tabIndex = selected ? 0 : -1;
  });

  const isNone = studioState.stampShape === "none";
  const noneNote = $("stamp-none-note");
  if (noneNote) noneNote.hidden = !isNone;
  const grid = $("stamp-controls-grid");
  if (grid) grid.hidden = isNone;

  if ($("st-fill-mode")) $("st-fill-mode").value = resolved.fillMode;
  if ($("st-pattern")) $("st-pattern").value = resolved.pattern;
  if ($("st-wash-level")) $("st-wash-level").value = String(resolved.washLevel ?? 14);
  if ($("st-wash-level-val")) $("st-wash-level-val").textContent = `${Math.round(resolved.washLevel ?? 14)}%`;
  if ($("st-wash-color-mode")) $("st-wash-color-mode").value = resolved.washColorMode || "same";
  if ($("st-wash-color")) $("st-wash-color").value = normalizeHex(resolved.washColor, "#d9322f");
  if ($("st-wash-controls")) $("st-wash-controls").hidden = resolved.fillMode !== "tinted";
  if ($("st-wash-color-wrap")) $("st-wash-color-wrap").hidden = resolved.fillMode !== "tinted";
  syncWashSwatches("st", (resolved.washColorMode || "same") === "custom", $("st-wash-color")?.value || "#d9322f");
  const stWashWrap = $("st-wash-controls");
  if (stWashWrap && (!document.activeElement?.classList?.contains("color-hex") || !stWashWrap.contains(document.activeElement))) {
    syncColorHexFields(stWashWrap);
  }
  if ($("st-weight")) $("st-weight").value = String(resolved.weight);
  if ($("st-opacity")) $("st-opacity").value = String(resolved.opacity);
  if ($("st-wear")) $("st-wear").value = String(wearVal);
  if ($("st-inner-ring")) $("st-inner-ring").checked = Boolean(resolved.innerRing);
  if ($("st-show-year")) $("st-show-year").checked = Boolean(resolved.showYear);

  if ($("st-weight-val")) $("st-weight-val").textContent = `${Number(resolved.weight).toFixed(1)}×`;
  if ($("st-opacity-val")) $("st-opacity-val").textContent = `${Math.round(resolved.opacity)}%`;
  if ($("st-wear-val")) $("st-wear-val").textContent = `${Math.round(wearVal)}%`;

  const metaEl = $("stamp-customise-meta");
  if (metaEl) {
    if (isNone) {
      metaEl.textContent = "None";
    } else if (hasStampStyleOverrides(resolved)) {
      const tags = [];
      if (resolved.fillMode !== "outline") tags.push(resolved.fillMode);
      if (resolved.fillMode === "tinted" && resolved.washLevel !== 14) tags.push(`wash ${resolved.washLevel}%`);
      if (resolved.fillMode === "tinted" && resolved.washColorMode === "custom") tags.push("2-tone wash");
      if (resolved.weight !== 1) tags.push(`${Number(resolved.weight).toFixed(1)}×`);
      if (resolved.pattern !== "solid") tags.push(resolved.pattern);
      if (resolved.opacity !== 95) tags.push(`${resolved.opacity}%`);
      if (!resolved.innerRing) tags.push("no inner");
      if (!resolved.showYear) tags.push("no year");
      metaEl.textContent = tags.join(" · ");
    } else {
      metaEl.textContent = "Default";
    }
  }

  const applySelBtn = $("st-apply-selected");
  if (applySelBtn) applySelBtn.textContent = `Apply to card #${studioState.selectedCard + 1}`;
}

function readStampControlsIntoState(syncWear = true) {
  const raw = {
    fillMode: $("st-fill-mode").value,
    pattern: $("st-pattern").value,
    washLevel: Number($("st-wash-level")?.value ?? 14),
    washColorMode: $("st-wash-color-mode")?.value || "same",
    washColor: $("st-wash-color")?.value || "#d9322f",
    weight: Number($("st-weight").value),
    opacity: Number($("st-opacity").value),
    innerRing: $("st-inner-ring").checked,
    showYear: $("st-show-year").checked
  };
  studioState.stampStyle = compactStampStyle(raw);
  if (syncWear && $("wear") && $("st-wear")) {
    $("wear").value = $("st-wear").value;
  }
  syncStampControls();
  refreshStampSwatches();
  scheduleRender();
}

function selectStampShape(shapeKey) {
  if (!STAMP_OPTIONS.some(o => o.id === shapeKey) || shapeKey === studioState.stampShape) return;
  studioState.stampShape = shapeKey;
  syncStampControls();
  recordDiscrete("change stamp shape");
  render();
}

const visualThemeControllers = new Map();
const visualSwatchControllers = new Map();

function closeVisualThemeMenus(restoreFocus = false, exceptEl = null) {
  let closedAny = false;
  visualThemeControllers.forEach(ctrl => {
    if (exceptEl && ctrl.root === exceptEl) return;
    if (!ctrl.menu.hidden) {
      ctrl.close(restoreFocus);
      closedAny = true;
    }
  });
  return closedAny;
}

function mountVisualThemeSelect(selectEl, {
  prefix = "vth",
  allowSameAsSheet = true,
  allowKeepMixed = false,
  getSheetFallbackKey = null
} = {}) {
  if (!selectEl || visualThemeControllers.has(selectEl)) return;
  const fallbackFn = getSheetFallbackKey || (() => $("style")?.value || "cream");

  const root = document.createElement("div");
  root.className = "theme-dropdown visual-theme-dropdown";
  root.innerHTML = `
    <button class="theme-trigger" type="button" aria-haspopup="listbox" aria-expanded="false">
      <span class="theme-thumb" aria-hidden="true"></span>
      <span class="theme-trigger-text">
        <span class="theme-trigger-label">Same as sheet</span>
        <span class="theme-trigger-cat">Sheet default</span>
      </span>
      <span class="disclosure-icon" aria-hidden="true">${iconMarkup("chevron")}</span>
    </button>
    <div class="theme-menu" role="listbox" hidden>
      <div class="theme-menu-search">
        <input type="search" placeholder="Filter themes…" aria-label="Filter themes" autocomplete="off" spellcheck="false">
      </div>
      <div class="theme-menu-list"></div>
    </div>
  `;
  selectEl.insertAdjacentElement("afterend", root);

  const trigger = root.querySelector(".theme-trigger");
  const thumb = root.querySelector(".theme-thumb");
  const labelEl = root.querySelector(".theme-trigger-label");
  const catEl = root.querySelector(".theme-trigger-cat");
  const menu = root.querySelector(".theme-menu");
  const filterInput = root.querySelector(".theme-menu-search input");
  const listEl = root.querySelector(".theme-menu-list");

  const rebuildList = (rawFilter = "") => {
    const q = String(rawFilter || "").trim().toLowerCase();
    const curVal = selectEl.value;
    const sheetKey = fallbackFn();
    const sheetTheme = THEMES[sheetKey] || THEMES.cream;
    const sheetPreview = effectivePreviewThemeForThumb(sheetKey, sheetTheme);
    const parts = [];

    if (allowKeepMixed && (!q || "mixed no change keep".includes(q))) {
      parts.push(`
        <button class="theme-option" type="button" role="option" data-theme-val="__keep__" aria-selected="${curVal === "__keep__"}">
          <span class="theme-thumb theme-thumb-neutral">MIX</span>
          <span class="theme-option-name">Mixed / No change</span>
          <span class="theme-option-tag">Keep</span>
        </button>
      `);
    }
    if (allowSameAsSheet && (!q || "same as sheet default".includes(q) || (sheetTheme.n || "").toLowerCase().includes(q))) {
      parts.push(`
        <button class="theme-option" type="button" role="option" data-theme-val="" aria-selected="${curVal === ""}">
          <span class="theme-thumb">${renderThemeThumbSvg(sheetKey, sheetPreview, `${prefix}-sh`)}</span>
          <span class="theme-option-name">Same as sheet (${escapeHtml(sheetTheme.n || "Cream")})</span>
          <span class="theme-option-tag">Sheet</span>
        </button>
      `);
    }

    getGroupedThemes().forEach(([groupLabel, entries]) => {
      const filtered = q
        ? entries.filter(([, theme]) =>
          theme.n.toLowerCase().includes(q) || groupLabel.toLowerCase().includes(q) || themeTagLabel(theme).toLowerCase().includes(q)
        )
        : entries;
      if (!filtered.length) return;
      const groupHtml = filtered.map(([key, theme]) => {
        const tag = themeTagLabel(theme);
        const selected = key === curVal;
        return `
          <button class="theme-option" type="button" role="option" data-theme-val="${escapeHtml(key)}" aria-selected="${selected}">
            <span class="theme-thumb">${renderThemeThumbSvg(key, theme, `${prefix}-opt`)}</span>
            <span class="theme-option-name">${escapeHtml(theme.n)}</span>
            ${tag ? `<span class="theme-option-tag">${tag}</span>` : ""}
          </button>
        `;
      }).join("");
      parts.push(`<div class="theme-group-label">${escapeHtml(groupLabel)}</div>${groupHtml}`);
    });

    listEl.innerHTML = parts.join("") || `<p class="hint" style="padding:10px">No matching themes.</p>`;
  };

  const sync = () => {
    const val = selectEl.value;
    const sheetKey = fallbackFn();
    const sheetTheme = THEMES[sheetKey] || THEMES.cream;
    if (val === "__keep__") {
      thumb.className = "theme-thumb theme-thumb-neutral";
      thumb.innerHTML = "MIX";
      labelEl.textContent = "Mixed / No change";
      catEl.textContent = "Select a theme to apply to all selected cards";
    } else if (!val || !THEMES[val]) {
      const previewTheme = effectivePreviewThemeForThumb(sheetKey, sheetTheme);
      thumb.className = "theme-thumb";
      thumb.innerHTML = renderThemeThumbSvg(sheetKey, previewTheme, `${prefix}-trg`);
      labelEl.textContent = "Same as sheet";
      catEl.textContent = `Inherits ${sheetTheme.n || "Cream"}`;
    } else {
      const theme = THEMES[val];
      thumb.className = "theme-thumb";
      thumb.innerHTML = renderThemeThumbSvg(val, theme, `${prefix}-trg`);
      labelEl.textContent = theme.n || val;
      catEl.textContent = theme.cat || theme.grp || "Theme";
    }
    if (!menu.hidden) {
      listEl.querySelectorAll(".theme-option").forEach(btn => {
        btn.setAttribute("aria-selected", String((btn.dataset.themeVal ?? "") === val));
      });
    }
  };

  const close = (restoreFocus = false) => {
    if (menu.hidden) return;
    menu.hidden = true;
    root.classList.remove("open-up");
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus();
  };

  const open = () => {
    closeVisualThemeMenus(false, root);
    closeThemeMenu(false);
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    root.classList.toggle("open-up", spaceBelow < 260 && rect.top > 280);
    filterInput.value = "";
    rebuildList("");
    menu.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const activeOpt = listEl.querySelector('.theme-option[aria-selected="true"]');
    activeOpt?.scrollIntoView({ block: "nearest" });
    (filterInput || activeOpt)?.focus({ preventScroll: true });
  };

  trigger.addEventListener("click", () => {
    if (menu.hidden) open();
    else close();
  });

  filterInput.addEventListener("input", () => rebuildList(filterInput.value));

  listEl.addEventListener("click", event => {
    const opt = event.target.closest?.(".theme-option");
    if (!opt) return;
    selectEl.value = opt.dataset.themeVal ?? "";
    selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    sync();
    close(true);
  });

  menu.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const options = [...listEl.querySelectorAll(".theme-option")];
      if (!options.length) return;
      event.preventDefault();
      const idx = options.indexOf(document.activeElement);
      const next = idx < 0
        ? (event.key === "ArrowDown" ? 0 : options.length - 1)
        : (idx + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
      options[next].focus();
    }
  });

  visualThemeControllers.set(selectEl, { root, menu, sync, close });
  sync();
}

function mountVisualSwatchSelect(selectEl, {
  kind,
  allowSameAsSheet = true,
  allowKeepMixed = false,
  columns = 4
} = {}) {
  if (!selectEl || visualSwatchControllers.has(selectEl)) return;
  const wrap = document.createElement("div");
  wrap.className = "visual-picker-wrap";
  const pillsHtml = [
    allowKeepMixed ? `<button type="button" class="g sm visual-pill" data-special-val="__keep__" aria-pressed="false">Mixed</button>` : "",
    allowSameAsSheet ? `<button type="button" class="g sm visual-pill" data-special-val="" aria-pressed="false">Sheet default</button>` : ""
  ].filter(Boolean).join("");
  const gridRoleLabel = kind === "border" ? "Border style" : (kind === "pattern" ? "Paper pattern" : "Stamp shape");
  wrap.innerHTML = `
    <div class="visual-picker-bar">
      <span class="visual-picker-active">Same as sheet</span>
      <div class="visual-picker-pills">${pillsHtml}</div>
    </div>
    <div class="border-picker ${kind === "stamp" ? "stamp-picker " : ""}visual-swatch-grid" role="radiogroup" aria-label="${gridRoleLabel}" style="--swatch-cols:${columns}"></div>
  `;
  selectEl.insertAdjacentElement("afterend", wrap);

  const activeLabel = wrap.querySelector(".visual-picker-active");
  const grid = wrap.querySelector(".visual-swatch-grid");
  const pills = [...wrap.querySelectorAll(".visual-pill")];
  const items = kind === "border"
    ? BORDER_STYLES.map(s => ({ val: String(s.id), name: s.name }))
    : (kind === "pattern"
      ? PAPER_PATTERNS.map(p => ({ val: p.id, name: p.name }))
      : STAMP_OPTIONS.map(o => ({ val: o.id, name: o.name })));

  items.forEach(item => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = kind === "stamp" ? "border-swatch stamp-swatch" : "border-swatch";
    btn.setAttribute("role", "radio");
    btn.dataset.pickVal = item.val;
    btn.setAttribute("aria-checked", "false");
    btn.tabIndex = -1;
    btn.innerHTML = `<span class="border-swatch-svg"></span><span class="border-swatch-name">${escapeHtml(item.name)}</span>`;
    grid.append(btn);
  });

  const swatches = [...grid.querySelectorAll("[data-pick-val]")];

  const selectValue = val => {
    selectEl.value = val;
    selectEl.dispatchEvent(new Event("change", { bubbles: true }));
  };

  wrap.addEventListener("click", event => {
    const pill = event.target.closest?.("[data-special-val]");
    if (pill) {
      selectValue(pill.dataset.specialVal ?? "");
      return;
    }
    const swatch = event.target.closest?.("[data-pick-val]");
    if (swatch) {
      selectValue(swatch.dataset.pickVal ?? "");
    }
  });

  grid.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    const idx = swatches.indexOf(document.activeElement);
    if (idx < 0 || !swatches.length) return;
    event.preventDefault();
    const step = (event.key === "ArrowLeft" || event.key === "ArrowUp") ? -1 : 1;
    const next = swatches[(idx + step + swatches.length) % swatches.length];
    next.focus();
    selectValue(next.dataset.pickVal ?? "");
  });

  let lastSvgKey = "";
  const sync = ({ themeObj, accentHex, stampStyle = null, fallbackLabel = "", patternColor = "" } = {}) => {
    const curVal = selectEl.value;
    pills.forEach(p => {
      p.setAttribute("aria-pressed", String((p.dataset.specialVal ?? "") === curVal));
    });
    swatches.forEach((btn, idx) => {
      const checked = (btn.dataset.pickVal ?? "") === curVal;
      btn.setAttribute("aria-checked", String(checked));
      btn.tabIndex = (checked || (curVal !== "" && curVal !== "__keep__" ? false : idx === 0)) ? 0 : -1;
    });
    if (curVal === "__keep__") {
      activeLabel.textContent = "Mixed / No change";
    } else if (curVal === "") {
      activeLabel.textContent = fallbackLabel ? `Same as sheet (${fallbackLabel})` : "Same as sheet";
    } else {
      const match = items.find(i => i.val === curVal);
      activeLabel.textContent = match ? match.name : curVal;
    }

    const t = themeObj || THEMES.cream || {};
    const svgKey = kind === "border"
      ? `b|${t.bg || ""}|${t.ink || ""}|${accentHex}|${t.hi || ""}`
      : (kind === "pattern"
        ? `p|${t.bg || ""}|${patternColor || ""}`
        : `s|${t.bg || ""}|${t.ink || ""}|${accentHex}|${JSON.stringify(stampStyle || {})}`);
    if (svgKey !== lastSvgKey) {
      lastSvgKey = svgKey;
      swatches.forEach(btn => {
        const v = btn.dataset.pickVal ?? "";
        btn.querySelector(".border-swatch-svg").innerHTML = kind === "border"
          ? renderBorderSwatchSvg(Number(v), accentHex, t)
          : (kind === "pattern"
            ? renderPaperPatternSwatchSvg(v, t, selectEl.id || "sw", patternColor)
            : renderStampSwatchSvg(v, accentHex, t, stampStyle));
      });
    }
  };

  visualSwatchControllers.set(selectEl, { wrap, sync });
}

function initVisualSelectPickers() {
  mountVisualThemeSelect($("pv-theme"), { prefix: "pvth", allowSameAsSheet: true, allowKeepMixed: false });
  mountVisualThemeSelect($("insp-theme"), { prefix: "inth", allowSameAsSheet: true, allowKeepMixed: false });
  mountVisualThemeSelect($("multi-theme"), { prefix: "mth", allowSameAsSheet: true, allowKeepMixed: true });

  mountVisualSwatchSelect($("pv-border-style"), { kind: "border", allowSameAsSheet: true, allowKeepMixed: false, columns: 4 });
  mountVisualSwatchSelect($("insp-border-style"), { kind: "border", allowSameAsSheet: true, allowKeepMixed: false, columns: 3 });
  mountVisualSwatchSelect($("multi-border-style"), { kind: "border", allowSameAsSheet: true, allowKeepMixed: true, columns: 3 });

  mountVisualSwatchSelect($("pv-stamp"), { kind: "stamp", allowSameAsSheet: true, allowKeepMixed: false, columns: 4 });
  mountVisualSwatchSelect($("insp-stamp"), { kind: "stamp", allowSameAsSheet: true, allowKeepMixed: false, columns: 3 });
  mountVisualSwatchSelect($("multi-stamp"), { kind: "stamp", allowSameAsSheet: true, allowKeepMixed: true, columns: 3 });

  mountVisualSwatchSelect($("paper-pattern"), { kind: "pattern", allowSameAsSheet: false, allowKeepMixed: false, columns: 3 });
  mountVisualSwatchSelect($("insp-paper-pattern"), { kind: "pattern", allowSameAsSheet: true, allowKeepMixed: false, columns: 3 });
  mountVisualSwatchSelect($("pv-paper-pattern"), { kind: "pattern", allowSameAsSheet: true, allowKeepMixed: false, columns: 3 });

  mountVisualSwatchSelect($("card-back-paper-pattern"), { kind: "pattern", allowSameAsSheet: true, allowKeepMixed: false, columns: 3 });
  mountVisualSwatchSelect($("box-paper-pattern"), { kind: "pattern", allowSameAsSheet: false, allowKeepMixed: false, columns: 3 });
  mountVisualSwatchSelect($("card-back-border-style"), { kind: "border", allowSameAsSheet: true, allowKeepMixed: false, columns: 4 });
  mountVisualSwatchSelect($("card-back-stamp-shape"), { kind: "stamp", allowSameAsSheet: true, allowKeepMixed: false, columns: 4 });
}

function cardVisualRenderContext(card, cfg, pageIndex) {
  const pageThemeKey = studioState.pageThemes[pageIndex] || cfg.style || "cream";
  const baseThemeKey = (card?.theme && THEMES[card.theme]) ? card.theme : pageThemeKey;
  const effTheme = effectivePreviewThemeForThumb(baseThemeKey, THEMES[baseThemeKey] || THEMES.cream || {});
  const mergedTheme = card?.palette ? { ...effTheme, ...card.palette } : effTheme;
  const accentHex = card && card.autoAccent === false ? hslToHex(card) : (mergedTheme.fixed || "#ff5a36");
  const stampAuto = card?.stampAuto ?? cfg.stampAuto ?? true;
  const stampAccent = stampAuto ? accentHex : normalizeHex(card?.stampColor || cfg.stampColor, "#d9322f");
  const resolvedStampStyle = resolveStampStyle(card || {}, cfg);
  return {
    pageThemeKey,
    cardThemeKey: baseThemeKey,
    themeName: (THEMES[baseThemeKey] || THEMES.cream || {}).n || baseThemeKey,
    mergedTheme,
    accentHex,
    stampAccent,
    resolvedStampStyle,
    sheetBorderName: getBorderStyleMeta(cfg.borderStyle ?? 0).name,
    sheetStampName: getStampShapeName(cfg.stampShape || "round")
  };
}

function syncCardVisualPickers(scope, cardIndex = -1) {
  const cfg = renderConfig();
  if (scope === "doc") {
    const sheetTheme = THEMES[cfg.style] || THEMES.cream || {};
    const patColor = resolvePatternStrokeColor({
      mode: cfg.paperPatternColorMode || "auto",
      customColor: cfg.paperPatternColor || "#ff5a36",
      bgHex: sheetTheme.bg || "#f2eadb",
      accent: sheetTheme.fixed || "#ff5a36"
    });
    visualSwatchControllers.get($("paper-pattern"))?.sync({
      themeObj: sheetTheme,
      accentHex: sheetTheme.fixed || "#ff5a36",
      patternColor: patColor
    });
    return;
  }
  if (scope === "multi") {
    const sheetTheme = THEMES[cfg.style] || THEMES.cream || {};
    const accentHex = sheetTheme.fixed || "#ff5a36";
    const stampAccent = (cfg.stampAuto ?? true) ? accentHex : normalizeHex(cfg.stampColor, "#d9322f");
    const stampStyle = resolveStampStyle({}, cfg);
    visualThemeControllers.get($("multi-theme"))?.sync();
    visualSwatchControllers.get($("multi-border-style"))?.sync({
      themeObj: sheetTheme,
      accentHex,
      fallbackLabel: getBorderStyleMeta(cfg.borderStyle ?? 0).name
    });
    visualSwatchControllers.get($("multi-stamp"))?.sync({
      themeObj: sheetTheme,
      accentHex: stampAccent,
      stampStyle,
      fallbackLabel: getStampShapeName(cfg.stampShape || "round")
    });
    return;
  }
  if (scope === "pvb") {
    const page = pvbSlotIndex >= 0 ? Math.floor(pvbSlotIndex / (currentLayout?.PER || 9)) : 0;
    const backCard = studioState.cards[pvbSlotIndex] || null;
    const effBackCfg = (backCard?.back && typeof backCard.back === "object") ? { ...cfg, ...backCard.back } : cfg;
    const backContext = cardVisualRenderContext(backCard, effBackCfg, page);
    const sheetTheme = backContext.mergedTheme;
    const backBgHex = effBackCfg.cardBackBgMode === "custom"
      ? toHex6(effBackCfg.cardBackBgColor, sheetTheme.bg || "#1b1a19")
      : (effBackCfg.cardBackBgMode === "gradient" && Array.isArray(effBackCfg.cardBackGradStops) && effBackCfg.cardBackGradStops[0]
        ? toHex6(effBackCfg.cardBackGradStops[0], sheetTheme.bg || "#1b1a19")
        : sheetTheme.bg);
    const backThemeObj = {
      ...sheetTheme,
      bg: backBgHex,
      ...(effBackCfg.cardBackUseBaseColor ? { grad: 0, gradStops: undefined, gradType: "" } : {})
    };
    const accent = sheetTheme.fixed || sheetTheme.frame || sheetTheme.ink || "#ff5a36";
    const resolveColor = (mode, customVal, fallback) => {
      if (mode === "custom") return toHex6(customVal, fallback);
      if (mode === "ink") return sheetTheme.ink || fallback;
      if (mode === "frame") return sheetTheme.frame || fallback;
      if (mode === "mute") return sheetTheme.mute || fallback;
      if (mode === "stamp") return (effBackCfg.stampAuto ?? true) ? accent : toHex6(effBackCfg.stampColor, fallback);
      return accent;
    };
    const stampAccent = resolveColor(effBackCfg.cardBackLogoColorMode || "theme", effBackCfg.cardBackLogoColor, accent);
    const inheritedBorder = resolveBorderConfig(effBackCfg, backCard);
    const borderBaseAccent = sheetTheme.fixed || normalizeHex(backCard?.accent, "") || backContext.accentHex || accent;
    const inheritedBorderColor = resolveBorderColor(inheritedBorder.colorMode, inheritedBorder.color, borderBaseAccent, sheetTheme);
    const themeBorderColor = !backCard?.back?.cardBackBorderColorMode
      ? normalizeHex(effBackCfg.cardBackBorderColorsByTheme?.[backContext.cardThemeKey], "")
      : "";
    const borderAccent = themeBorderColor
      || (effBackCfg.cardBackBorderColorMode
        ? resolveColor(effBackCfg.cardBackBorderColorMode, effBackCfg.cardBackBorderColor, stampAccent)
        : inheritedBorderColor);
    const themeBorderInput = $("card-back-theme-border-color");
    if (themeBorderInput) themeBorderInput.value = borderAccent;
    if ($("card-back-theme-border-label")) {
      $("card-back-theme-border-label").textContent = pvbEditScope === "card"
        ? `Custom border colour (#${pvbSlotIndex + 1})`
        : `Back border colour for ${backContext.themeName}`;
    }
    if ($("card-back-theme-border-reset")) {
      $("card-back-theme-border-reset").disabled = pvbEditScope === "card" ? !backCard?.back?.cardBackBorderColorMode : !themeBorderColor;
    }
    if (!document.activeElement?.classList?.contains("color-hex")) syncColorHexFields($("pvb-editor"));
    const stampStyle = {
      ...resolveStampStyle({}, effBackCfg),
      ...(effBackCfg.cardBackStampFill ? { fillMode: effBackCfg.cardBackStampFill } : {})
    };
    const sheetPatternName = (PAPER_PATTERNS.find(p => p.id === (effBackCfg.paperPattern || "none")) || PAPER_PATTERNS[0]).name;
    const backPatColor = resolvePatternStrokeColor({
      mode: effBackCfg.cardBackPaperPatternColorMode || effBackCfg.paperPatternColorMode || "auto",
      customColor: effBackCfg.cardBackPaperPatternColorMode ? effBackCfg.cardBackPaperPatternColor : effBackCfg.paperPatternColor,
      bgHex: backThemeObj.bg || "#1b1a19",
      accent
    });
    visualSwatchControllers.get($("card-back-paper-pattern"))?.sync({
      themeObj: backThemeObj,
      accentHex: stampAccent,
      fallbackLabel: sheetPatternName,
      patternColor: backPatColor
    });
    const inheritedBorderStyle = effBackCfg.cardBackBorderStyle !== "" && effBackCfg.cardBackBorderStyle !== undefined
      ? Number(effBackCfg.cardBackBorderStyle)
      : (backCard?.border?.style ?? effBackCfg.borderStyle ?? 0);
    visualSwatchControllers.get($("card-back-border-style"))?.sync({
      themeObj: backThemeObj,
      accentHex: borderAccent,
      fallbackLabel: getBorderStyleMeta(inheritedBorderStyle).name
    });
    visualSwatchControllers.get($("card-back-stamp-shape"))?.sync({
      themeObj: backThemeObj,
      accentHex: stampAccent,
      stampStyle,
      fallbackLabel: getStampShapeName(effBackCfg.cardBackStampShape || effBackCfg.stampShape || "round")
    });
    return;
  }

  const card = cardIndex >= 0 && cardIndex < studioState.count ? studioState.cards[cardIndex] : null;
  const page = cardIndex >= 0 ? Math.floor(cardIndex / (currentLayout?.PER || 9)) : 0;
  const ctx = cardVisualRenderContext(card, cfg, page);
  const ids = scope === "pv"
    ? { theme: "pv-theme", border: "pv-border-style", stamp: "pv-stamp", pattern: "pv-paper-pattern" }
    : { theme: "insp-theme", border: "insp-border-style", stamp: "insp-stamp", pattern: "insp-paper-pattern" };
  const sheetPatternName = (PAPER_PATTERNS.find(p => p.id === (cfg.paperPattern || "none")) || PAPER_PATTERNS[0]).name;

  visualThemeControllers.get($(ids.theme))?.sync();
  visualSwatchControllers.get($(ids.border))?.sync({
    themeObj: ctx.mergedTheme,
    accentHex: ctx.accentHex,
    fallbackLabel: ctx.sheetBorderName
  });
  visualSwatchControllers.get($(ids.stamp))?.sync({
    themeObj: ctx.mergedTheme,
    accentHex: ctx.stampAccent,
    stampStyle: ctx.resolvedStampStyle,
    fallbackLabel: ctx.sheetStampName
  });
  const cardPatColor = resolvePatternStrokeColor({
    mode: card?.paperPatternColorMode || cfg.paperPatternColorMode || "auto",
    customColor: card?.paperPatternColor || cfg.paperPatternColor || "#ff5a36",
    bgHex: ctx.mergedTheme.bg || "#f2eadb",
    accent: ctx.accentHex
  });
  visualSwatchControllers.get($(ids.pattern))?.sync({
    themeObj: ctx.mergedTheme,
    accentHex: ctx.accentHex,
    fallbackLabel: sheetPatternName,
    patternColor: cardPatColor
  });
}

function populateStampPresets(selectedId = "") {
  const select = $("st-preset-select");
  if (!select) return;
  const presets = getStampPresets();
  select.innerHTML = `<option value="">Saved presets…</option>${presets.map(p =>
    `<option value="${escapeHtml(p.id)}"${p.id === selectedId ? " selected" : ""}>${escapeHtml(p.name)} (${escapeHtml(getStampShapeName(p.stamp.shape))})</option>`
  ).join("")}`;
  syncStampPresetButtons();
}

function syncStampPresetButtons() {
  const select = $("st-preset-select");
  if (!select) return;
  const hasSelection = Boolean(select.value);
  $("st-preset-apply").disabled = !hasSelection;
  $("st-preset-apply-card").disabled = !hasSelection;
  $("st-preset-delete").disabled = !hasSelection;
}

function isTextEditingTarget(target) {
  if (!target || target.isContentEditable) return Boolean(target?.isContentEditable);
  if (target.tagName === "TEXTAREA") return true;
  return target.tagName === "INPUT"
    && ["text", "search", "url", "tel", "password", "email", "number"].includes(target.type);
}

function updateMountStatus() {
  const checked = [...document.querySelectorAll("[data-quick-mount]:checked")];
  $("quick-mount-status").textContent = checked.length
    ? `Active mounts: ${checked.map(element => MOUNT_NAMES[element.value] || "Mount").join(" + ")}`
    : "Active mounts: None";
}

function applyMountCheckboxRule(inputs, changedInput) {
  if (changedInput.value === "3" && changedInput.checked) {
    inputs.forEach(other => {
      if (other !== changedInput) other.checked = false;
    });
  } else if (changedInput.checked) {
    const none = inputs.find(el => el.value === "3");
    if (none) none.checked = false;
  }
  const checked = inputs.filter(el => el.checked);
  if (checked.length > 2) {
    changedInput.checked = false;
    message("Choose no more than 2 photo mounts.");
    return null;
  }
  return checked.map(el => Number(el.value));
}

function stampKeyFor(stampIndex) {
  return stampIndex === 1 ? "stamp2Pos" : "stampPos";
}

function resolveCardStamp(index, stampIndex = 0) {
  const card = studioState.cards[index];
  if (!card) return null;
  const CH = currentLayout?.CH || 239;
  const useSquareCore = Boolean(studioState.settings?.lockTicketRatio) && !currentLayout?.isVisiting && CH > 239;
  const coreH = useSquareCore ? 239 : CH;
  const yOff = useSquareCore ? (CH - 239) / 2 : 0;
  const stampSize = Number($("ssize")?.value) || 100;
  const raw = resolveStampTransform({
    index,
    stampIndex,
    CW,
    CH: coreH,
    stampSize,
    override: card[stampKeyFor(stampIndex)]
  });
  return yOff ? { ...raw, y: raw.y + yOff } : raw;
}

function cardHasExtraStamp(index) {
  const card = studioState.cards[index];
  const cardExtra = Array.isArray(card?.extraStamps) && card.extraStamps.length ? card.extraStamps : null;
  const src = cardExtra || studioState.extraStamps || [];
  return Boolean(src.some(x => String(x?.text || "").trim()) || String(card?.stamp2 || "").trim());
}

function syncCardStampRow(index) {
  const row = getCardRowEl(index);
  if (!row) return;
  const box = row.querySelector(".card-stamp-pos");
  if (!box) return;
  const hasSecond = cardHasExtraStamp(index);
  const targetSelect = box.querySelector("[data-stamp-target]");
  const targetWrap = box.querySelector("[data-stamp-target-wrap]");
  if (!hasSecond && selectedStampIndex === 1) selectedStampIndex = 0;
  if (targetWrap) targetWrap.hidden = !hasSecond;
  if (targetSelect) targetSelect.value = String(selectedStampIndex);

  const st = resolveCardStamp(index, selectedStampIndex);
  if (!st) return;
  const card = studioState.cards[index];
  const hasOverride = Boolean(card?.[stampKeyFor(selectedStampIndex)]);
  const angleDeg = Math.round(st.r);
  const scalePct = Math.round(st.mult * 100);

  const dial = box.querySelector("[data-stamp-dial]");
  const needle = box.querySelector("[data-stamp-needle]");
  const rotInput = box.querySelector("[data-stamp-rot]");
  const scaleRange = box.querySelector("[data-stamp-scale-range]");
  const scaleInput = box.querySelector("[data-stamp-scale]");
  const posLabel = box.querySelector("[data-stamp-pos-label]");
  const resetBtn = box.querySelector("[data-action='reset-stamp']");

  if (needle) needle.style.transform = `rotate(${angleDeg}deg)`;
  if (dial) dial.setAttribute("aria-valuenow", String(angleDeg));
  if (rotInput && document.activeElement !== rotInput) rotInput.value = String(angleDeg);
  if (scaleRange) scaleRange.value = String(scalePct);
  if (scaleInput && document.activeElement !== scaleInput) scaleInput.value = String(scalePct);
  if (posLabel) {
    posLabel.textContent = hasOverride
      ? `Custom · ${Math.round(st.nx * 100)}% × ${Math.round(st.ny * 100)}%`
      : `Auto · ${Math.round(st.nx * 100)}% × ${Math.round(st.ny * 100)}%`;
  }
  if (resetBtn) resetBtn.disabled = !(card?.stampPos || card?.stamp2Pos);
}

function updateSnapGuides(cardGroup, snapInfo) {
  if (!cardGroup) return;
  cardGroup.querySelectorAll(".st-snap-guide").forEach(node => node.remove());
  if (!snapInfo || (!snapInfo.snappedX && !snapInfo.snappedY)) return;
  const CH = currentLayout?.CH || 239;
  const ns = "http://www.w3.org/2000/svg";
  if (snapInfo.snappedX && snapInfo.snapPxX !== null) {
    const line = document.createElementNS(ns, "line");
    line.setAttribute("class", "st-snap-guide");
    line.setAttribute("x1", snapInfo.snapPxX.toFixed(1));
    line.setAttribute("y1", "0");
    line.setAttribute("x2", snapInfo.snapPxX.toFixed(1));
    line.setAttribute("y2", String(CH));
    cardGroup.append(line);
  }
  if (snapInfo.snappedY && snapInfo.snapPxY !== null) {
    const line = document.createElementNS(ns, "line");
    line.setAttribute("class", "st-snap-guide");
    line.setAttribute("x1", "0");
    line.setAttribute("y1", snapInfo.snapPxY.toFixed(1));
    line.setAttribute("x2", String(CW));
    line.setAttribute("y2", snapInfo.snapPxY.toFixed(1));
    cardGroup.append(line);
  }
}

function patchLiveStampDom(index, si, snapInfo = null) {
  const st = resolveCardStamp(index, si);
  if (!st) return;
  const tx = `translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) rotate(${st.r.toFixed(1)}) scale(${Number(st.scale.toFixed(3))})`;
  const uiTx = `translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) rotate(${st.r.toFixed(1)})`;
  const vText = `${Math.round(st.nx * 100)}% across, ${Math.round(st.ny * 100)}% down, ${Math.round(st.r)} degrees`;
  const patchRoot = (root, prefix = "") => {
    if (!root) return;
    const stampEl = $(`${prefix}st${si}-${index}`);
    if (stampEl) stampEl.setAttribute("transform", tx);
    const uiEl = root.querySelector(`.st-ui[data-ci="${index}"][data-si="${si}"]`);
    if (uiEl) {
      uiEl.setAttribute("transform", uiTx);
      const hit = uiEl.querySelector(".st-hit");
      if (hit) hit.setAttribute("aria-valuetext", vText);
    }
    updateSnapGuides(root.querySelector(`g[data-ci="${index}"]:not(.st-ui)`), snapInfo);
  };
  patchRoot($("sheets"), "");
  if (!$("pv")?.hidden && previewIndex === index) {
    patchRoot($("pvi"), "pv-");
    const rotDeg = Math.round(st.r || 0);
    const scalePct = Math.round((st.mult || 1) * 100);
    if ($("pv-srot") && document.activeElement !== $("pv-srot")) $("pv-srot").value = String(rotDeg);
    if ($("pv-srot-val")) $("pv-srot-val").textContent = `${rotDeg}°`;
    if ($("pv-sscale") && document.activeElement !== $("pv-sscale")) $("pv-sscale").value = String(scalePct);
    if ($("pv-sscale-val")) $("pv-sscale-val").textContent = `${scalePct}%`;
  }
  syncCardStampRow(index);
}

function getCardPhotoGeometry(index) {
  const card = studioState.cards[index];
  const CH = currentLayout?.CH || 239;
  const page = Math.floor(index / (currentLayout?.PER || 9));
  const themeKey = card?.theme || studioState.pageThemes[page] || studioState.settings?.style || "cream";
  const isVisiting = Boolean(currentLayout?.isVisiting);
  const orientation = currentLayout?.orientation || "landscape";
  const isPolaroid = !isVisiting && Boolean((THEMES[themeKey] || THEMES.cream)?.polaroid) && !studioState.settings?.minimalLayout;
  const lockTicketRatio = Boolean(studioState.settings?.lockTicketRatio);
  const { PX, PY, PS, PH } = getCardPhotoRect({ isPolaroid, isVisiting, orientation, CH, lockTicketRatio });
  return { CH, isPolaroid, isVisiting, PX, PY, PS, PH };
}

function patchLivePhotoDom(index, px, py, box, isPolaroid = false, updateSize = false) {
  const { PX, PY, PS, PH } = getCardPhotoGeometry(index);
  const PMY = PY + PH / 2;
  const nextX = (PX + PS / 2 - box.w / 2 + px / 100 * box.mx).toFixed(2);
  const nextY = (PMY - box.h / 2 + py / 100 * box.my).toFixed(2);
  [$("photo" + index), $("pv-photo" + index)].forEach(image => {
    if (!image) return;
    image.setAttribute("x", nextX);
    image.setAttribute("y", nextY);
    if (updateSize) {
      image.setAttribute("width", box.w.toFixed(2));
      image.setAttribute("height", box.h.toFixed(2));
    }
  });
  const card = studioState.cards[index];
  const zmPct = Math.round((card?.zm || 1) * 100);
  const row = getCardRowEl(index);
  if (row) {
    if (updateSize) row.querySelector("[data-adjust='zm']").value = zmPct;
    row.querySelector("[data-adjust='px']").value = px;
    row.querySelector("[data-adjust='py']").value = py;
  }
  if (!$("pv")?.hidden && previewIndex === index) {
    const pxR = Math.round(px);
    const pyR = Math.round(py);
    if (updateSize) {
      if ($("pv-zm") && document.activeElement !== $("pv-zm")) $("pv-zm").value = String(zmPct);
      if ($("pv-zm-val")) $("pv-zm-val").textContent = `${zmPct}%`;
    }
    if ($("pv-px") && document.activeElement !== $("pv-px")) $("pv-px").value = String(pxR);
    if ($("pv-py") && document.activeElement !== $("pv-py")) $("pv-py").value = String(pyR);
    if ($("pv-px-val")) $("pv-px-val").textContent = String(pxR);
    if ($("pv-py-val")) $("pv-py-val").textContent = String(pyR);
  }
}

function copyStampPlacement(sourceIndex, targetIndices, label) {
  const src = studioState.cards[sourceIndex];
  if (!src) return;
  const st0 = resolveCardStamp(sourceIndex, 0);
  const stampPos = src.stampPos
    ? sanitizeStampOverride(src.stampPos)
    : sanitizeStampOverride({ x: st0.nx, y: st0.ny, r: st0.r, scale: 1 });
  const hasSecond = cardHasExtraStamp(sourceIndex);
  const st1 = hasSecond ? resolveCardStamp(sourceIndex, 1) : null;
  const stamp2Pos = src.stamp2Pos
    ? sanitizeStampOverride(src.stamp2Pos)
    : (st1 ? sanitizeStampOverride({ x: st1.nx, y: st1.ny, r: st1.r, scale: 1 }) : undefined);

  const targetSet = new Set(targetIndices);
  studioState.cards = studioState.cards.map((card, i) => {
    if (!targetSet.has(i) || i === sourceIndex) return card;
    const next = { ...card, stampPos: { ...stampPos } };
    if (stamp2Pos) next.stamp2Pos = { ...stamp2Pos };
    cardIds.set(next, cardIdentity(card));
    return next;
  });
  recordDiscrete(label);
  currentLayout = computeLayout($("paper").value, $("csize").value);
  buildRows();
  render();
}

function scheduleRender() {
  if (renderFrame) cancelAnimationFrame(renderFrame);
  renderFrame = requestAnimationFrame(() => {
    renderFrame = 0;
    render();
  });
}

function isValidBoxTargetCount(value, maxCards) {
  const raw = String(value ?? "").trim();
  const count = Number(raw);
  return raw !== "" && Number.isInteger(count) && count >= 1 && count <= maxCards;
}

function isValidBoxSizing(boxTemplateSettings, dimensions) {
  if ((boxTemplateSettings?.thicknessPreset || "standard") === "custom") {
    const raw = String($("box-custom-depth")?.value ?? boxTemplateSettings?.customDepthMm ?? "").trim();
    const mm = Number(raw);
    const maxCustom = Math.max(3, Math.floor((dimensions.maxDepthMm - 1) * 2) / 2);
    return raw !== "" && Number.isFinite(mm) && mm >= 3 && mm <= maxCustom && dimensions.pageCount > 0;
  }
  return isValidBoxTargetCount($("box-target-cards")?.value, dimensions.maxCards) && dimensions.pageCount > 0;
}

function renderBoxTemplateSummary(settings, generated) {
  const { dimensions, capacity, cardCaliperMm } = generated;
  const targetInput = $("box-target-cards");
  const customDepthInput = $("box-custom-depth");
  const isCustomDepth = (settings.boxTemplate.thicknessPreset || "standard") === "custom";
  const targetCountValid = isValidBoxSizing(settings.boxTemplate, dimensions);
  const ready = Boolean(settings.boxTemplateEnabled && targetCountValid && dimensions.pageCount);
  if ($("box-template-options")) $("box-template-options").hidden = !settings.boxTemplateEnabled;
  if ($("box-cards-field")) $("box-cards-field").hidden = isCustomDepth;
  if ($("box-custom-depth-field")) $("box-custom-depth-field").hidden = !isCustomDepth;
  if ($("box-customize-btn")) $("box-customize-btn").disabled = !ready;
  if ($("box-jump-btn")) $("box-jump-btn").disabled = !ready;
  if ($("export-box-pdf-btn")) $("export-box-pdf-btn").disabled = !ready;
  if ($("export-box-svg-btn")) $("export-box-svg-btn").disabled = !ready;
  if ($("export-box-edit-btn")) $("export-box-edit-btn").disabled = !ready;
  if ($("box-match-deck-btn")) {
    $("box-match-deck-btn").textContent = `Match (${studioState.count})`;
  }
  if (targetInput) targetInput.max = String(Math.max(1, dimensions.maxCards));
  if (customDepthInput) customDepthInput.max = String(Math.max(3, Math.floor((dimensions.maxDepthMm - 1) * 2) / 2));
  if ($("box-custom-depth-value")) {
    $("box-custom-depth-value").textContent = `${Number(customDepthInput?.value || settings.boxTemplate.customDepthMm || 18).toFixed(1)} mm`;
  }
  if ($("box-dimensions")) {
    const orientSummary = dimensions.pageCount === 2 && dimensions.partPages?.[0] && dimensions.partPages?.[1]
      && dimensions.partPages[0].orientation !== dimensions.partPages?.[1].orientation
      ? `${dimensions.partPages[0].orientation} + ${dimensions.partPages[1].orientation}`
      : dimensions.page.orientation;
    $("box-dimensions").textContent =
      `${dimensions.faceWidthMm.toFixed(1)} × ${dimensions.faceHeightMm.toFixed(1)} × ${dimensions.depthMm.toFixed(1)} mm · `
      + `${dimensions.pageCount ? `${dimensions.pageCount}p ${dimensions.paperLabel} (${orientSummary})` : `Too large for ${dimensions.paperLabel}`}`;
  }
  if ($("box-capacity")) {
    if (!targetCountValid) {
      $("box-capacity").textContent = isCustomDepth
        ? `Enter stack height from 3 to ${Math.max(3, Math.floor((dimensions.maxDepthMm - 1) * 2) / 2)} mm.`
        : `Enter 1–${dimensions.maxCards} cards.`;
    } else if (!dimensions.pageCount) {
      $("box-capacity").textContent = `Max ${dimensions.maxCards} cards fit on ${dimensions.paperLabel}.`;
    } else if (isCustomDepth) {
      $("box-capacity").textContent = `Stack + 1 mm ease · fits ≈ ${capacity} cards`;
    } else {
      $("box-capacity").textContent = `Fits ~${capacity} cards (${cardCaliperMm.toFixed(2)} mm stock)`;
    }
  }
}

function render() {
  studioState.settings = readSettings();
  syncVisitingControlsUi();
  const active = THEMES[$("style").value] || THEMES.cream;
  currentLayout = layoutFromControls();
  const desiredKind = currentLayout.isVisiting ? "visiting" : "standard";
  if ((lastBuiltRowsPerPage && currentLayout.PER !== lastBuiltRowsPerPage) || (lastBuiltLayoutKind && desiredKind !== lastBuiltLayoutKind)) {
    buildRows();
  }
  const cfg = renderConfig();
  const activeCards = studioState.cards.slice(0, studioState.count);
  if (studioState.selectedCard >= 0) {
    studioState.selectedCard = Math.min(studioState.count - 1, studioState.selectedCard);
  }
  pruneSelectedCards();
  const pages = Math.ceil(activeCards.length / currentLayout.PER);
  const width = (currentLayout.W / 2.83465).toFixed(2) + "mm";
  const height = (currentLayout.H / 2.83465).toFixed(2) + "mm";
  const svgPages = [];
  for (let page = 0; page < pages; page++) {
    const pageCards = activeCards.slice(page * currentLayout.PER, (page + 1) * currentLayout.PER);
    const pageTheme = (cfg.pageThemes?.[page] || "");
    const pageCfg = { ...cfg, style: pageTheme || cfg.style, themeForce: pageTheme || "" };
    const frontName = `ticket-cards-p${page + 1}${cfg.cardBack ? "-front" : ""}`;
    svgPages.push(
      `<svg class="sheet" data-name="${frontName}" data-page="${page}" width="${width}" height="${height}" viewBox="0 0 ${currentLayout.W} ${currentLayout.H}" xmlns="http://www.w3.org/2000/svg"><rect width="${currentLayout.W}" height="${currentLayout.H}" fill="#fff"/>${regMarksSvg(currentLayout.W, currentLayout.H, cfg.regMarks)}${pageCards.map((card, i) => renderCard(card, page * currentLayout.PER + i, pageCfg)).join("")}</svg>`
    );
    if (cfg.cardBack) {
      svgPages.push(
        `<svg class="sheet sheet-back" data-name="ticket-cards-p${page + 1}-back" data-page="${page}-back" width="${width}" height="${height}" viewBox="0 0 ${currentLayout.W} ${currentLayout.H}" xmlns="http://www.w3.org/2000/svg"><rect width="${currentLayout.W}" height="${currentLayout.H}" fill="#fff"/>${regMarksSvg(currentLayout.W, currentLayout.H, cfg.regMarks)}${pageCards.map((card, i) => renderCardBack(page * currentLayout.PER + i, pageCfg, card)).join("")}</svg>`
      );
    }
  }
  if ($("tpl").checked) svgPages.push(tplSvg(currentLayout, cfg.regMarks, Boolean(cfg.lockTicketRatio)));
  const boxTemplateResult = createBoxTemplatePages(
    studioState.settings.cardSize,
    studioState.settings.cardOrientation,
    studioState.settings.boxTemplate
  );
  const boxTargetCountValid = isValidBoxSizing(
    studioState.settings.boxTemplate,
    boxTemplateResult.dimensions
  );
  if (studioState.settings.boxTemplateEnabled && boxTargetCountValid) {
    svgPages.push(...boxTemplateResult.pages);
  }
  $("sheets").innerHTML = svgPages.join("");
  renderBoxTemplateSummary(studioState.settings, boxTemplateResult);
  refreshBoxCustomizerPreview();
  updatePreviewZoom(previewZoom);
  if (pendingSheetJumpSelector) {
    const sel = pendingSheetJumpSelector;
    pendingSheetJumpSelector = "";
    jumpToSheetSelector(sel);
  }
  const printStyle = $("print-page-style");
  if (printStyle) {
    const paperSize = $("paper").value === "letter" ? "letter" : "A4 portrait";
    const paperWidth = $("paper").value === "letter" ? "215.9mm" : "210mm";
    const paperHeight = $("paper").value === "letter" ? "279.4mm" : "297mm";
    const boxSpec = boxTemplateResult.dimensions.paperSize === "letter"
      ? { pW: "215.9mm", pH: "279.4mm", pSize: "letter portrait", lW: "279.4mm", lH: "215.9mm", lSize: "letter landscape" }
      : { pW: "210mm", pH: "297mm", pSize: "A4 portrait", lW: "297mm", lH: "210mm", lSize: "A4 landscape" };
    printStyle.textContent = `@media print {
      @page { size: ${paperSize}; margin: 0; }
      @page box-template-portrait { size: ${boxSpec.pSize}; margin: 0; }
      @page box-template-landscape { size: ${boxSpec.lSize}; margin: 0; }
      .topbar, .tool-rail, .panel, .page-tools, .canvas-toolbar, .sidebar-edge-handle, #pv, h1, p.subtitle { display: none !important; }
      .app[data-mobile-view] .stage { display: block !important; }
      .mobile-view-toggle, .mobile-actionbar { display: none !important; }
      .sheet { width: ${paperWidth} !important; height: ${paperHeight} !important; }
      .sheet.box-template-page-portrait { page: box-template-portrait; width: ${boxSpec.pW} !important; height: ${boxSpec.pH} !important; }
      .sheet.box-template-page-landscape { page: box-template-landscape; width: ${boxSpec.lW} !important; height: ${boxSpec.lH} !important; }
    }`;
  }
  const boxTemplatePageCount = studioState.settings.boxTemplateEnabled && boxTargetCountValid
    ? boxTemplateResult.pages.length
    : 0;
  const totalSheetPages = pages * (cfg.cardBack ? 2 : 1)
    + ($("tpl").checked ? 1 : 0)
    + boxTemplatePageCount;
  $("pg").textContent = `${totalSheetPages} page${totalSheetPages === 1 ? "" : "s"} · ${currentLayout.PER}/page`;
  const paperName = $("paper").value === "letter" ? "US Letter" : "A4";
  const sizeNote = currentLayout.isVisiting ? ` (${currentLayout.physW}×${currentLayout.physH} mm)` : "";
  const backNote = cfg.cardBack ? " ×2 with mirrored backs" : "";
  const boxPageNote = boxTemplatePageCount ? ` · ${boxTemplatePageCount} box template page${boxTemplatePageCount === 1 ? "" : "s"}` : "";
  $("sub-info").textContent = `${studioState.count} cards across ${pages} ${paperName} page${pages === 1 ? "" : "s"}${backNote} · ${currentLayout.PER}/page${sizeNote}${boxPageNote}`;
  $("card-count-lbl").textContent = studioState.count;
  $("ssv").textContent = cfg.stampSize + "%";
  $("gsv").textContent = cfg.gradientSpread + "%";
  const gradientEnabled = Boolean(active.grad || studioState.quickColors?.grad);
  $("dial").setAttribute("aria-disabled", String(!gradientEnabled));
  $("dial").tabIndex = gradientEnabled ? 0 : -1;
  $("dial").classList.toggle("disabled", !gradientEnabled);
  if ($("grad-angle-reset")) {
    $("grad-angle-reset").disabled = !gradientEnabled || studioState.gradientAngle === 180;
  }
  const activeGradMode = cfg.gradMode || active.gradType || "";
  $("gradient-hint").textContent = gradientEnabled
    ? (activeGradMode === "radial" ? "Drag dial to shift spotlight; drag stops on bar above." : "Drag dial, style or stop handles on the gradient bar.")
    : "Enable gradient or choose a gradient theme to customise stops and angle.";
  syncPageTools(pages);
  refreshBorderSwatches();
  refreshStampSwatches();
  syncThemeDropdown();
  const moveBtn = $("move-stamps");
  if (moveBtn) moveBtn.setAttribute("aria-pressed", String(moveStampsMode));
  const toolsMoveBtn = $("tools-move-stamps");
  if (toolsMoveBtn) toolsMoveBtn.setAttribute("aria-pressed", String(moveStampsMode));
  if ($("card-tool-select")) $("card-tool-select").setAttribute("aria-pressed", String(!moveStampsMode));
  if ($("card-tool-move")) $("card-tool-move").setAttribute("aria-pressed", String(moveStampsMode));
  const snapWrap = $("stamp-snap-wrap");
  if (snapWrap) snapWrap.hidden = !moveStampsMode;
  const resetAllStampsBtn = $("reset-all-stamps");
  const anyStampOverride = activeCards.some(c => Boolean(c.stampPos || c.stamp2Pos));
  if (resetAllStampsBtn) {
    resetAllStampsBtn.hidden = !(moveStampsMode || anyStampOverride);
  }
  if ($("canvas-stamp-bar")) {
    $("canvas-stamp-bar").hidden = !(moveStampsMode || anyStampOverride);
  }
  if ($("tools-reset-stamps")) $("tools-reset-stamps").disabled = !anyStampOverride;
  const resetAllCardsBtn = $("reset-all-cards");
  if (resetAllCardsBtn) {
    const customCount = activeCards.filter(hasCustomCardStyling).length;
    resetAllCardsBtn.disabled = customCount === 0;
    resetAllCardsBtn.classList.toggle("has-custom", customCount > 0);
    resetAllCardsBtn.innerHTML = `${iconMarkup("reset")} ${customCount ? `Reset cards (${customCount})` : "Reset cards"}`;
    resetAllCardsBtn.title = customCount
      ? `Reset custom & Surprise me styling on ${customCount} card${customCount === 1 ? "" : "s"}`
      : "All cards currently match sheet defaults";
  }
  if ($("tools-reset-cards")) {
    const customCount = activeCards.filter(hasCustomCardStyling).length;
    $("tools-reset-cards").disabled = customCount === 0;
  }
  const selCardNum = studioState.selectedCard >= 0 ? studioState.selectedCard + 1 : 1;
  const applySelBtn = $("bd-apply-selected");
  if (applySelBtn) {
    applySelBtn.textContent = studioState.selectedCard >= 0 ? `Apply to card #${selCardNum}` : "Apply to selected card";
    applySelBtn.disabled = studioState.selectedCard < 0;
  }
  const applyStBtn = $("st-apply-selected");
  if (applyStBtn) {
    applyStBtn.textContent = studioState.selectedCard >= 0 ? `Apply to card #${selCardNum}` : "Apply to selected card";
    applyStBtn.disabled = studioState.selectedCard < 0;
  }
  syncSelectionClasses();
  if (studioState.selectedCard >= 0) syncCardStampRow(studioState.selectedCard);
  syncRightInspector();
  if (!$("pv").hidden) refreshPreview();
  if ($("pvb") && !$("pvb").hidden) refreshBackPreview();
  if (historyReady) history.refresh(captureSnapshot());
  saveSoon();
}

let programmaticScrollTarget = null;
let programmaticScrollTimer = 0;
let stageScrollRaf = 0;

function parseSheetPageIndex(sheetEl) {
  const raw = sheetEl?.dataset?.page;
  if (!raw) return null;
  const page = Number.parseInt(raw, 10);
  return Number.isInteger(page) && page >= 0 ? page : null;
}

function markActiveSheetClass(activePage) {
  $("sheets")?.querySelectorAll("svg.sheet").forEach(sheet => {
    const p = parseSheetPageIndex(sheet);
    sheet.classList.toggle("is-active-page", p !== null && p === activePage);
  });
}

function detectVisibleStagePage() {
  const desk = $("canvas-desk");
  const stage = $("stage");
  const sheetsWrap = $("sheets");
  if (!stage || !sheetsWrap) return null;
  const sheets = [...sheetsWrap.querySelectorAll("svg.sheet[data-page]")];
  if (!sheets.length) return null;

  const scroller = desk && desk.scrollHeight > desk.clientHeight + 2 ? desk : stage;
  const stageScrollable = scroller.scrollHeight > scroller.clientHeight + 2;
  let viewTop, viewBottom, atTop, atBottom;
  if (stageScrollable) {
    const stageRect = scroller.getBoundingClientRect();
    viewTop = stageRect.top + (scroller === stage ? ($("page-tools")?.offsetHeight || 0) : 0);
    viewBottom = stageRect.bottom;
    atTop = scroller.scrollTop <= 4;
    atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
  } else {
    const toolsRect = $("page-tools")?.getBoundingClientRect();
    viewTop = Math.max(0, toolsRect ? toolsRect.bottom : 0);
    viewBottom = window.innerHeight || document.documentElement.clientHeight || 0;
    atTop = (window.scrollY || 0) <= 4;
    const docH = document.documentElement.scrollHeight || 0;
    atBottom = (window.scrollY || 0) + (window.innerHeight || 0) >= docH - 4;
  }

  const pageScores = new Map();
  let highestVisiblePage = -1;
  for (const sheet of sheets) {
    const pageIdx = parseSheetPageIndex(sheet);
    if (pageIdx === null) continue;
    const rect = sheet.getBoundingClientRect();
    if (rect.height <= 0) continue;
    const overlap = Math.max(0, Math.min(rect.bottom, viewBottom) - Math.max(rect.top, viewTop));
    if (overlap > 0) {
      if (overlap > 40 && pageIdx > highestVisiblePage) highestVisiblePage = pageIdx;
      const prev = pageScores.get(pageIdx) || 0;
      if (overlap > prev) pageScores.set(pageIdx, overlap);
    }
  }
  if (!pageScores.size) return null;
  if (atTop && pageScores.has(0)) return 0;
  if (atBottom && highestVisiblePage >= 0) return highestVisiblePage;

  let bestPage = null;
  let bestScore = -1;
  for (const [pageIdx, overlap] of pageScores.entries()) {
    if (overlap > bestScore) {
      bestScore = overlap;
      bestPage = pageIdx;
    }
  }
  return bestPage;
}

function clearProgrammaticScrollGuard() {
  programmaticScrollTarget = null;
  if (programmaticScrollTimer) {
    clearTimeout(programmaticScrollTimer);
    programmaticScrollTimer = 0;
  }
}

function scheduleStagePageSync() {
  if (stageScrollRaf) return;
  stageScrollRaf = window.requestAnimationFrame(() => {
    stageScrollRaf = 0;
    const detected = detectVisibleStagePage();
    if (detected === null) return;
    if (programmaticScrollTarget !== null) {
      if (detected === programmaticScrollTarget) {
        clearProgrammaticScrollGuard();
      } else {
        return;
      }
    }
    if (detected !== studioState.activePage) {
      const per = currentLayout?.PER || layoutFromControls().PER || 9;
      const pageCount = Math.max(1, Math.ceil(studioState.count / per));
      studioState.activePage = Math.max(0, Math.min(pageCount - 1, detected));
      syncPageTools(pageCount);
      if (historyReady) history.refresh(captureSnapshot());
    }
  });
}

function scrollStageToElement(sheetEl, { guardPage = null } = {}) {
  const desk = $("canvas-desk");
  const stage = $("stage");
  if (!stage || !sheetEl) return false;
  clearProgrammaticScrollGuard();
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (!reducedMotion && guardPage !== null) {
    programmaticScrollTarget = guardPage;
    programmaticScrollTimer = window.setTimeout(clearProgrammaticScrollGuard, 700);
  }
  const behavior = reducedMotion ? "auto" : "smooth";
  const scroller = desk && desk.scrollHeight > desk.clientHeight + 2 ? desk : stage;
  if (scroller.scrollHeight > scroller.clientHeight + 2) {
    const scrollerRect = scroller.getBoundingClientRect();
    const sheetRect = sheetEl.getBoundingClientRect();
    const offsetTop = scroller === stage ? ($("page-tools")?.offsetHeight || 48) + 12 : 20;
    const targetTop = Math.max(0, scroller.scrollTop + (sheetRect.top - scrollerRect.top) - offsetTop);
    if (typeof scroller.scrollTo === "function") scroller.scrollTo({ top: targetTop, behavior });
    else scroller.scrollTop = targetTop;
  } else {
    sheetEl.scrollIntoView({ behavior, block: "start" });
  }
  return true;
}

function jumpToSheetSelector(selector) {
  const target = $("sheets")?.querySelector(selector);
  return target ? scrollStageToElement(target) : false;
}

function scrollStageToPage(targetPage) {
  const sheetEl = $("sheets")?.querySelector(`svg.sheet[data-page="${targetPage}"]`);
  scrollStageToElement(sheetEl, { guardPage: targetPage });
}

function syncPreviewPageForCard(index, scrollStage = false) {
  const per = currentLayout?.PER || layoutFromControls().PER || 9;
  const pageCount = Math.max(1, Math.ceil(studioState.count / per));
  const targetPage = Math.max(0, Math.min(pageCount - 1, Math.floor(index / per)));
  if (studioState.activePage !== targetPage) {
    studioState.activePage = targetPage;
    syncPageTools(pageCount);
  }
  if (scrollStage) scrollStageToPage(targetPage);
}

function applyCardSearchFilter() {
  const rowsContainer = $("rows");
  const clearBtn = $("card-search-clear");
  const countEl = $("card-search-count");
  if (clearBtn) clearBtn.hidden = !cardSearchQuery.length;
  const res = filterCardIndices(studioState.cards, studioState.count, cardSearchQuery);
  if (countEl) {
    countEl.hidden = !res.isActive;
    countEl.textContent = res.isActive ? formatSearchCount(res.matchCount, res.totalCount) : "";
  }
  if (!rowsContainer) return;
  const per = currentLayout?.PER || lastBuiltRowsPerPage || 9;
  const activeEl = document.activeElement;
  const visiblePages = new Set();
  rowsContainer.querySelectorAll(".row").forEach(row => {
    const idx = Number(row.dataset.index);
    const matches = !res.isActive || res.matchedSet.has(idx);
    const keepFocused = Boolean(activeEl && row.contains(activeEl));
    const hidden = res.isActive && !matches && !keepFocused;
    row.hidden = hidden;
    if (!hidden) visiblePages.add(Math.floor(idx / per));
  });
  rowsContainer.querySelectorAll(".rows-page-break").forEach(div => {
    const pageIdx = Number(div.dataset.page);
    div.hidden = res.isActive && !visiblePages.has(pageIdx);
  });
  const emptyEl = $("card-search-empty");
  if (emptyEl) {
    const showEmpty = res.isActive && res.matchCount === 0;
    emptyEl.hidden = !showEmpty;
    const emptyMsg = emptyEl.querySelector("[data-search-empty-msg]");
    if (emptyMsg) {
      emptyMsg.textContent = showEmpty ? `No cards match “${cardSearchQuery.trim()}”.` : "";
    }
  }
}

const debouncedCardSearch = debounce(() => applyCardSearchFilter(), 110);

function clearCardSearch(refocus = true) {
  debouncedCardSearch.cancel();
  cardSearchQuery = "";
  const input = $("card-search");
  if (input) {
    input.value = "";
    if (refocus) input.focus();
  }
  applyCardSearchFilter();
}

let activeStudioTab = "cards";
let controlSearchEntries = null;
let pvControlSearchEntries = null;
let flashControlTimer = 0;

function switchRailPanel(railKey, { expandIfCollapsed = true } = {}) {
  const railWrap = $("tool-rail");
  if (!railWrap) return;
  const targetBtn = railWrap.querySelector(`[data-rail="${railKey}"]`);
  if (!targetBtn) return;
  activeRailPanel = railKey;
  activeStudioTab = railKey;
  railWrap.querySelectorAll("[data-rail]").forEach(btn => {
    const selected = btn.dataset.rail === railKey;
    btn.setAttribute("aria-selected", String(selected));
    btn.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll("[data-rail-panel]").forEach(panel => {
    panel.hidden = panel.dataset.railPanel !== railKey;
  });
  if (expandIfCollapsed && $("app")?.classList.contains("is-sidebar-collapsed")) {
    $("app").classList.remove("is-sidebar-collapsed");
    const toggleBtn = $("sidebar-toggle");
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", "true");
      toggleBtn.setAttribute("aria-label", "Collapse tool panel");
    }
    const edgeBtn = $("sidebar-edge-open");
    if (edgeBtn) edgeBtn.hidden = true;
    window.setTimeout(() => updatePreviewZoom(previewZoom), 220);
  }
}

function switchCrumb(tabKey, crumbKey) {
  const bar = document.querySelector(`[data-crumb-bar="${tabKey}"]`);
  const panel = document.querySelector(`[data-tab-panel="${tabKey}"]`);
  if (!bar || !panel || !crumbKey) return;
  const targetPanel = panel.querySelector(`[data-crumb-panel="${tabKey}:${crumbKey}"]`);
  if (!targetPanel) return;
  bar.querySelectorAll(`[data-crumb-for="${tabKey}"]`).forEach(btn => {
    const selected = btn.dataset.crumb === crumbKey;
    btn.setAttribute("aria-selected", String(selected));
    btn.tabIndex = selected ? 0 : -1;
  });
  panel.querySelectorAll(`[data-crumb-panel^="${tabKey}:"]`).forEach(cp => {
    cp.hidden = cp.dataset.crumbPanel !== `${tabKey}:${crumbKey}`;
  });
  const activeLbl = bar.querySelector(`[data-crumb-active-label="${tabKey}"]`);
  if (activeLbl) activeLbl.textContent = targetPanel.dataset.crumbLabel || crumbKey;
}

function switchStudioTab(tabKey) {
  switchRailPanel(tabKey);
}

function switchPvTab(tabKey) {
  const tabsWrap = $("pv-tabs");
  if (!tabsWrap) return;
  const targetBtn = tabsWrap.querySelector(`[data-pv-tab="${tabKey}"]`);
  if (!targetBtn) return;
  tabsWrap.querySelectorAll("[data-pv-tab]").forEach(btn => {
    const selected = btn.dataset.pvTab === tabKey;
    btn.setAttribute("aria-selected", String(selected));
    btn.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll("[data-pv-panel]").forEach(panel => {
    panel.hidden = panel.dataset.pvPanel !== tabKey;
  });
}

function buildControlSearchIndex() {
  if (controlSearchEntries) return controlSearchEntries;
  const entries = [];
  const seen = new Set();
  const scanRoot = (rootEl, areaLabel, meta) => {
    if (!rootEl) return;
    const controls = rootEl.querySelectorAll(
      "input[id], select[id], button[id], .dial[id], #border-picker, #stamp-picker, #grad-slider-bar, #extra-stamps-list"
    );
    controls.forEach(ctrl => {
      if (ctrl.classList.contains("color-hex")) return;
      if (ctrl.tagName === "SELECT" && ctrl.classList.contains("sr-only") && !ctrl.closest(".visual-fld")) return;
      if (ctrl.id === "ctrl-search" || ctrl.id === "ctrl-search-clear") return;
      const box = ctrl.closest("label.fld, div.fld, label.switch-row, label.chk, label.swatch-control, fieldset, .gctl, .border-picker-block, .grad-slider-wrap") || ctrl;
      if (ctrl.id && seen.has(ctrl.id)) return;
      if (ctrl.id) seen.add(ctrl.id);
      const secEl = ctrl.closest("details.insp-sec");
      const secName = secEl?.querySelector(":scope > summary > span:first-child")?.textContent?.trim() || "";
      const labelNode =
        box.querySelector(":scope > .lbl-row > span:first-child")
        || box.querySelector(":scope > .switch-text")
        || box.querySelector(":scope > span:first-child:not(.lbl-row)")
        || box.querySelector(":scope > legend, :scope > h2");
      const rawText = (
        labelNode?.textContent
        || ctrl.getAttribute("aria-label")
        || ctrl.textContent
        || box.textContent
        || ""
      ).replace(/\s+/g, " ").trim();
      if (!rawText) return;
      const trailLabel = secName ? `${areaLabel} › ${secName}` : areaLabel;
      const kwParts = [rawText, areaLabel, secName];
      let cur = ctrl;
      while (cur && cur !== rootEl) {
        if (cur.dataset?.keywords) kwParts.push(cur.dataset.keywords);
        cur = cur.parentElement;
      }
      if (ctrl.placeholder) kwParts.push(ctrl.placeholder);
      entries.push({
        id: ctrl.id || "",
        el: ctrl,
        flashTarget: box.matches?.("fieldset") ? ctrl.closest("label") || box : box,
        rail: meta.rail || "",
        isDocInspector: Boolean(meta.isDocInspector),
        tabLabel: trailLabel,
        label: rawText,
        haystack: kwParts.join(" ").toLowerCase()
      });
    });
  };

  document.querySelectorAll("[data-rail-panel]").forEach(panel => {
    const railKey = panel.dataset.railPanel;
    if (railKey === "cards") return;
    const railBtn = $("tool-rail")?.querySelector(`[data-rail="${railKey}"] .rail-label`);
    const railLabel = railBtn ? railBtn.textContent.trim() : railKey;
    scanRoot(panel, railLabel, { rail: railKey });
  });
  scanRoot($("insp-doc-panel"), "Document", { isDocInspector: true });
  controlSearchEntries = entries;
  return entries;
}

function jumpToControlEntry(entry) {
  if (!entry) return;
  if (entry.rail) switchRailPanel(entry.rail);
  if (entry.isDocInspector) {
    clearCardSelection();
    if ($("app")?.classList.contains("is-inspector-collapsed")) {
      $("app").classList.remove("is-inspector-collapsed");
      $("inspector-toggle")?.setAttribute("aria-expanded", "true");
    }
    if (window.matchMedia("(max-width: 640px)").matches) {
      $("app").dataset.mobileView = "inspector";
      document.body.dataset.mobileView = "inspector";
    }
  }
  let p = entry.el.parentElement;
  while (p && !p.classList.contains("panel")) {
    if (p.tagName === "DETAILS") p.open = true;
    p = p.parentElement;
  }
  const target = entry.flashTarget || entry.el;
  document.querySelectorAll(".is-control-flash").forEach(n => n.classList.remove("is-control-flash"));
  if (flashControlTimer) clearTimeout(flashControlTimer);
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  target.classList.add("is-control-flash");
  flashControlTimer = window.setTimeout(() => target.classList.remove("is-control-flash"), 1400);
  const focusEl = entry.el.id === "border-picker" || entry.el.id === "stamp-picker"
    ? entry.el.querySelector("button")
    : (entry.el.classList?.contains("sr-only")
      ? (target.querySelector(".theme-trigger, .border-swatch[aria-checked='true'], .border-swatch, .visual-pill") || entry.el)
      : entry.el);
  focusEl?.focus?.({ preventScroll: true });
}

function renderControlSearchResults(rawQuery) {
  const resultsEl = $("ctrl-search-results");
  const clearBtn = $("ctrl-search-clear");
  const query = String(rawQuery || "").trim().toLowerCase();
  if (clearBtn) clearBtn.hidden = !query.length;
  if (!query) {
    if (resultsEl) {
      resultsEl.innerHTML = "";
      resultsEl.hidden = true;
    }
    return [];
  }
  const tokens = query.split(/\s+/).filter(Boolean);
  const entries = buildControlSearchIndex();
  const matches = entries.filter(e => tokens.every(tok => e.haystack.includes(tok))).slice(0, 14);
  if (resultsEl) {
    resultsEl.hidden = false;
    resultsEl.innerHTML = matches.length
      ? matches.map((m, idx) =>
          `<button type="button" class="ctrl-search-item" data-ctrl-idx="${idx}"><span>${escapeHtml(m.label)}</span><span class="ctrl-search-tab-pill">${escapeHtml(m.tabLabel)}</span></button>`
        ).join("")
      : `<p class="hint">No settings match “${escapeHtml(rawQuery.trim())}”.</p>`;
  }
  return matches;
}

function buildPvControlSearchIndex() {
  if (pvControlSearchEntries) return pvControlSearchEntries;
  const entries = [];
  const seen = new Set();
  document.querySelectorAll("[data-pv-panel]").forEach(panel => {
    const tabKey = panel.dataset.pvPanel;
    const tabBtn = $("pv-tabs")?.querySelector(`[data-pv-tab="${tabKey}"]`);
    const tabLabel = tabBtn ? tabBtn.textContent.trim() : tabKey;
    panel.querySelectorAll("input[id], select[id], button[id]").forEach(ctrl => {
      if (ctrl.classList.contains("color-hex") || !ctrl.id) return;
      if (seen.has(ctrl.id)) return;
      seen.add(ctrl.id);
      const box = ctrl.closest("label.fld, div.fld, label.pv-slider-fld, label.switch-row, label.chk, label, fieldset, .pv-section") || ctrl;
      const secEl = ctrl.closest(".pv-section");
      const secTitle = secEl?.querySelector(":scope > .pv-section-head > .pv-section-title")?.textContent?.trim() || "";
      const labelNode =
        box.querySelector(":scope > .lbl-row > span:first-child")
        || box.querySelector(":scope > .switch-text")
        || box.querySelector(":scope > span:first-child:not(.lbl-row)")
        || box.querySelector(":scope > legend > span:first-child, :scope > .pv-section-head > .pv-section-title");
      const rawText = (
        labelNode?.textContent
        || ctrl.getAttribute("aria-label")
        || ctrl.textContent
        || ""
      ).replace(/\s+/g, " ").trim();
      if (!rawText) return;
      const kwParts = [rawText, tabLabel, secTitle].filter(Boolean);
      let cur = ctrl;
      while (cur && cur !== panel) {
        if (cur.dataset?.keywords) kwParts.push(cur.dataset.keywords);
        cur = cur.parentElement;
      }
      if (ctrl.placeholder) kwParts.push(ctrl.placeholder);
      entries.push({
        id: ctrl.id,
        el: ctrl,
        flashTarget: box,
        tab: tabKey,
        tabLabel,
        label: rawText,
        haystack: kwParts.join(" ").toLowerCase()
      });
    });
  });
  pvControlSearchEntries = entries;
  return entries;
}

function jumpToPvControlEntry(entry) {
  if (!entry) return;
  switchPvTab(entry.tab);
  const target = entry.flashTarget || entry.el;
  document.querySelectorAll("#pv-editor .is-control-flash").forEach(n => n.classList.remove("is-control-flash"));
  if (flashControlTimer) clearTimeout(flashControlTimer);
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  target.classList.add("is-control-flash");
  flashControlTimer = window.setTimeout(() => target.classList.remove("is-control-flash"), 1400);
  const pvFocusEl = entry.el?.classList?.contains("sr-only")
    ? (target.querySelector(".theme-trigger, .border-swatch[aria-checked='true'], .border-swatch, .visual-pill") || entry.el)
    : entry.el;
  pvFocusEl?.focus?.({ preventScroll: true });
}

function renderPvControlSearchResults(rawQuery) {
  const resultsEl = $("pv-ctrl-search-results");
  const clearBtn = $("pv-ctrl-search-clear");
  const query = String(rawQuery || "").trim().toLowerCase();
  if (clearBtn) clearBtn.hidden = !query.length;
  const tabsWrap = $("pv-tabs");
  if (!query) {
    if (resultsEl) {
      resultsEl.innerHTML = "";
      resultsEl.hidden = true;
    }
    tabsWrap?.querySelectorAll("[data-pv-tab]").forEach(btn => btn.removeAttribute("data-has-match"));
    return [];
  }
  const tokens = query.split(/\s+/).filter(Boolean);
  const entries = buildPvControlSearchIndex();
  const matches = entries.filter(e => tokens.every(tok => e.haystack.includes(tok))).slice(0, 12);
  const matchedTabs = new Set(matches.map(m => m.tab));
  tabsWrap?.querySelectorAll("[data-pv-tab]").forEach(btn => {
    btn.dataset.hasMatch = matchedTabs.has(btn.dataset.pvTab) ? "true" : "false";
  });
  if (resultsEl) {
    resultsEl.hidden = false;
    resultsEl.innerHTML = matches.length
      ? matches.map((m, idx) =>
          `<button type="button" class="ctrl-search-item" data-pv-ctrl-idx="${idx}"><span>${escapeHtml(m.label)}</span><span class="ctrl-search-tab-pill">${escapeHtml(m.tabLabel)}</span></button>`
        ).join("")
      : `<p class="hint">No card settings match “${escapeHtml(rawQuery.trim())}”.</p>`;
  }
  return matches;
}

function selectCard(index, scroll = false, scrollPreview = false, { multiMode = "single" } = {}) {
  if (index < 0 || index >= studioState.count) return;
  if (multiMode === "toggle") {
    if (selectedCards.has(index)) {
      selectedCards.delete(index);
      const remaining = [...selectedCards];
      studioState.selectedCard = remaining.length ? remaining[remaining.length - 1] : -1;
    } else {
      selectedCards.add(index);
      studioState.selectedCard = index;
    }
  } else if (multiMode === "range") {
    const anchor = studioState.selectedCard >= 0 ? studioState.selectedCard : 0;
    const lo = Math.min(anchor, index);
    const hi = Math.max(anchor, index);
    for (let k = lo; k <= hi; k++) selectedCards.add(k);
    studioState.selectedCard = index;
  } else {
    studioState.selectedCard = index;
    selectedCards = new Set([index]);
  }
  if (studioState.selectedCard >= 0) {
    syncPreviewPageForCard(studioState.selectedCard, scrollPreview);
  }
  const selNum = studioState.selectedCard >= 0 ? studioState.selectedCard + 1 : 1;
  const applySelBtn = $("bd-apply-selected");
  if (applySelBtn) {
    applySelBtn.textContent = studioState.selectedCard >= 0 ? `Apply to card #${selNum}` : "Apply to selected card";
    applySelBtn.disabled = studioState.selectedCard < 0;
  }
  const applyStBtn = $("st-apply-selected");
  if (applyStBtn) {
    applyStBtn.textContent = studioState.selectedCard >= 0 ? `Apply to card #${selNum}` : "Apply to selected card";
    applyStBtn.disabled = studioState.selectedCard < 0;
  }
  if (historyReady) history.refresh(captureSnapshot());
  syncSelectionClasses();
  if (studioState.selectedCard >= 0) syncCardStampRow(studioState.selectedCard);
  syncRightInspector();
  if (scroll) getCardRowEl(index)?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function ensureSharedPhotoInput() {
  if (sharedPhotoFileInput) return sharedPhotoFileInput;
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.hidden = true;
  input.addEventListener("change", async () => {
    const targetIdx = pendingPhotoUploadIndex;
    const fileObj = input.files?.[0];
    input.value = "";
    pendingPhotoUploadIndex = -1;
    if (fileObj && targetIdx >= 0 && targetIdx < studioState.count) {
      await setImage(targetIdx, () => processImageFile(fileObj));
    }
  });
  document.body.append(input);
  sharedPhotoFileInput = input;
  return input;
}

function buildRows() {
  const activeCards = studioState.cards.slice(0, studioState.count);
  const lay = currentLayout || layoutFromControls();
  const per = lay.PER || 9;
  const isVisitingMode = Boolean(lay.isVisiting);
  lastBuiltRowsPerPage = per;
  lastBuiltLayoutKind = isVisitingMode ? "visiting" : "standard";

  const frag = document.createDocumentFragment();
  activeCards.forEach((card, index) => {
    const row = document.createElement("article");
    const isPrimary = index === studioState.selectedCard;
    const isMulti = selectedCards.has(index);
    row.className = "row" + (isPrimary ? " selected" : "") + (isMulti ? " is-multi-selected" : "");
    row.dataset.index = index;
    row.setAttribute("aria-expanded", String(isPrimary));
    const imgSrc = card.img || card.imgUrl;
    const isCustomStyled = hasCustomCardStyling(card);
    const isLocked = Boolean(card.locked);
    const effKind = resolveCardKind(card, studioState.settings);
    const metaText = isVisitingMode
      ? [card.role, card.company].filter(Boolean).join(" · ") || "Visiting card"
      : (effKind === "memory"
          ? ([card.loc, card.year].filter(Boolean).join(" · ") || "Memory card")
          : ([card.genre, card.year].filter(Boolean).join(" · ") || "Ticket card"));
    row.innerHTML = `
      <div class="cv-wrap">
        <div class="cv" tabindex="0" role="button" aria-label="Choose photo for card ${index + 1}">${imgSrc ? "" : `${iconMarkup("upload")}`}</div>
        <button class="cv-remove-btn" type="button" data-action="remove-photo"${imgSrc ? "" : " hidden"} aria-label="Remove photo from card ${index + 1}" title="Remove photo"><svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg></button>
      </div>
      <div class="row-content">
        <div class="row-heading">
          <span class="row-drag-handle" draggable="true" title="Drag to reorder card" aria-hidden="true">⋮⋮</span>
          <button class="card-name" type="button" data-action="select-card" aria-label="Select card ${index + 1}">${index + 1}. ${escapeHtml(card.title || "Untitled card")}</button>
          <span class="card-badges">
            ${isCustomStyled ? `<span class="card-custom-badge" title="Card has custom styling">Custom</span>` : ""}
            ${isLocked ? `<span class="card-lock-badge" title="Kept locked when shuffling" aria-label="Locked">${iconMarkup("lock")}</span>` : ""}
          </span>
          <div class="row-actions">
            <button class="g icon-only sm card-lock-btn${isLocked ? " is-locked" : ""}" type="button" data-action="toggle-lock" aria-pressed="${isLocked}" aria-label="${isLocked ? `Unlock styling for card ${index + 1}` : `Keep card ${index + 1} styling when shuffling`}" data-tooltip="${isLocked ? "Locked" : "Keep"}">${iconMarkup("lock")}</button>
            <button class="g icon-only sm" type="button" data-action="view" aria-label="Open card ${index + 1} preview modal" data-tooltip="Modal preview">${iconMarkup("view")}</button>
            <button class="danger icon-only sm" type="button" data-action="delete" aria-label="Delete card ${index + 1}" data-tooltip="Delete card"${studioState.count <= 1 ? " disabled" : ""}>${iconMarkup("delete")}</button>
            <details class="card-menu">
              <summary aria-label="More actions for card ${index + 1}" data-tooltip="More card actions"><span data-icon="more"></span></summary>
              <div class="menu-panel">
                <button class="g" type="button" data-action="up"${index === 0 ? " disabled" : ""}>${iconMarkup("moveUp")} Move up</button>
                <button class="g" type="button" data-action="down"${index === studioState.count - 1 ? " disabled" : ""}>${iconMarkup("moveDown")} Move down</button>
                <button class="g" type="button" data-action="duplicate"${studioState.count >= MAX_CARDS ? " disabled" : ""}>${iconMarkup("duplicate")} Duplicate card</button>
                <button class="g" type="button" data-action="surprise">${iconMarkup("surprise")} Surprise this card</button>
                <button class="g" type="button" data-action="toggle-lock">${iconMarkup("lock")} ${isLocked ? "Unlock styling" : "Keep this one"}</button>
                <button class="g" type="button" data-action="reset-styling"${isCustomStyled ? "" : " disabled"}>${iconMarkup("reset")} Reset this card's styling</button>
                <button class="g" type="button" data-action="clear">${iconMarkup("reset")} Reset card</button>
              </div>
            </details>
          </div>
        </div>
        <div class="card-meta"><span>${escapeHtml(metaText)}</span></div>
      </div>`;
    hydrateIcons(row);
    const thumb = row.querySelector(".cv");
    if (imgSrc) thumb.style.backgroundImage = `url(${JSON.stringify(String(imgSrc))})`;
    thumb.addEventListener("click", event => {
      event.stopPropagation();
      selectCard(index);
      pendingPhotoUploadIndex = index;
      ensureSharedPhotoInput().click();
    });
    thumb.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectCard(index);
        pendingPhotoUploadIndex = index;
        ensureSharedPhotoInput().click();
      }
    });
    const handle = row.querySelector(".row-drag-handle");
    handle?.addEventListener("dragstart", event => {
      draggedCardIndex = index;
      row.classList.add("is-dragging");
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/x-ticket-card-idx", String(index));
      }
    });
    handle?.addEventListener("dragend", () => {
      draggedCardIndex = -1;
      document.querySelectorAll("#rows .row").forEach(el => el.classList.remove("is-dragging", "is-drop-before", "is-drop-after", "drag-over"));
    });
    row.addEventListener("dragover", event => {
      event.preventDefault();
      if (draggedCardIndex >= 0 && draggedCardIndex !== index) {
        const rect = row.getBoundingClientRect();
        const after = event.clientY > rect.top + rect.height / 2;
        row.classList.toggle("is-drop-before", !after);
        row.classList.toggle("is-drop-after", after);
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      } else {
        row.classList.add("drag-over");
      }
    });
    row.addEventListener("dragleave", () => {
      row.classList.remove("drag-over", "is-drop-before", "is-drop-after");
    });
    row.addEventListener("drop", async event => {
      event.preventDefault();
      const rect = row.getBoundingClientRect();
      const after = event.clientY > rect.top + rect.height / 2;
      row.classList.remove("drag-over", "is-drop-before", "is-drop-after");
      const rawIdx = event.dataTransfer?.getData("text/x-ticket-card-idx");
      const fromIdx = rawIdx !== "" && rawIdx !== undefined ? Number(rawIdx) : draggedCardIndex;
      if (Number.isInteger(fromIdx) && fromIdx >= 0 && fromIdx < studioState.count && draggedCardIndex >= 0) {
        draggedCardIndex = -1;
        let toIdx = after ? index + 1 : index;
        if (fromIdx < toIdx) toIdx -= 1;
        if (fromIdx !== toIdx) reorderCard(fromIdx, toIdx);
        return;
      }
      const dropped = event.dataTransfer?.files?.[0];
      if (dropped) await setImage(index, () => processImageFile(dropped));
    });
    row.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", event => {
      event.stopPropagation();
      const action = button.dataset.action;
      if (action === "select-card") {
        const multiMode = (event.ctrlKey || event.metaKey) ? "toggle" : (event.shiftKey ? "range" : "single");
        selectCard(index, false, true, { multiMode });
        return;
      }
      selectCard(index);
      if (action === "view") { openPreview(index); }
      else if (action === "surprise") {
        surpriseCards({ seed: generateSeed(), onlyIndex: index, actionLabel: "surprise card styling" });
      } else if (action === "toggle-lock") {
        toggleCardLock(index);
      } else if (action === "reset-styling") {
        resetSingleCardStyling(index);
      } else if (action === "up" && index > 0) moveCard(index, index - 1);
      else if (action === "down" && index < studioState.count - 1) moveCard(index, index + 1);
      else if (action === "duplicate" && studioState.count < MAX_CARDS) {
        const duplicate = { ...studioState.cards[index] };
        cardIds.set(duplicate, ++nextCardId);
        studioState.cards = [...studioState.cards.slice(0, index + 1), duplicate, ...studioState.cards.slice(index + 1)];
        studioState.count++;
        studioState.selectedCard = index + 1;
        selectedCards = new Set([index + 1]);
        $("count").value = studioState.count;
        recordDiscrete("duplicate card");
        buildRows();
        render();
      } else if (action === "delete" && studioState.count > 1) {
        studioState.cards = studioState.cards.filter((_, cardIndex) => cardIndex !== index);
        studioState.count--;
        studioState.selectedCard = Math.min(index, studioState.count - 1);
        selectedCards = new Set([studioState.selectedCard]);
        $("count").value = studioState.count;
        recordDiscrete("delete card");
        buildRows();
        render();
        showUndoToast("Card deleted.");
      } else if (action === "clear") {
        studioState.cards = studioState.cards.map((current, cardIndex) =>
          cardIndex === index ? blankCard() : current
        );
        recordDiscrete("clear card");
        buildRows();
        render();
      } else if (action === "remove-photo") {
        removeCardPhoto(index);
      }
      button.closest(".card-menu")?.removeAttribute("open");
    }));
    frag.append(row);
    if ((index + 1) % per === 0 || index === activeCards.length - 1) {
      const pageNum = Math.floor(index / per) + 1;
      const pageStart = (pageNum - 1) * per;
      const divider = document.createElement("div");
      divider.className = "rows-page-break";
      divider.dataset.page = String(pageNum - 1);
      divider.setAttribute("role", "separator");
      divider.setAttribute("aria-label", `Page ${pageNum}`);
      divider.innerHTML = `<span>Page ${pageNum}</span><span class="rows-page-range">${pageStart + 1}–${index + 1}</span>`;
      frag.append(divider);
    }
  });
  const emptyNotice = document.createElement("div");
  emptyNotice.id = "card-search-empty";
  emptyNotice.className = "card-search-empty";
  emptyNotice.hidden = true;
  emptyNotice.innerHTML = `<span data-search-empty-msg></span><button class="g sm" type="button" data-action="clear-search">Clear search</button>`;
  frag.append(emptyNotice);
  $("rows").replaceChildren(frag);
  applyCardSearchFilter();
  if (studioState.selectedCard >= 0) syncCardStampRow(studioState.selectedCard);
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

async function setImage(index, loader) {
  const targetId = cardIdentity(studioState.cards[index]);
  try {
    const image = await loader();
    const currentIndex = studioState.cards.findIndex(card => cardIdentity(card) === targetId);
    if (currentIndex < 0) {
      message("That card changed before its image finished loading.");
      return;
    }
    const keepImportedAccent = batchImportInProgress && studioState.cards[currentIndex]?.autoAccent === false;
    const updatedCard = updateCard(currentIndex, keepImportedAccent ? image : { accent: undefined, autoAccent: true, ...image });
    buildRows();
    if (!batchImportInProgress) recordDiscrete("change card image");
    render();
    message(`Image added to card ${currentIndex + 1}${updatedCard.corsLimited ? " (host limits raster export)" : ""}.`);
  } catch (error) {
    message(error instanceof Error ? error.message : "Could not load the image.");
  }
}

function removeCardPhoto(index) {
  const current = studioState.cards[index];
  if (!current || !(current.img || current.imgUrl)) return;
  const { iw: _iw, ih: _ih, corsLimited: _cors, ...rest } = current;
  const next = { ...rest, img: null, imgUrl: "", zm: 1, px: 0, py: 0 };
  cardIds.set(next, cardIdentity(current));
  studioState.cards = studioState.cards.map((card, cardIndex) => cardIndex === index ? next : card);
  recordDiscrete("remove card photo");
  buildRows();
  render();
  message(`Removed photo from card ${index + 1}.`);
  showUndoToast(`Removed photo from card ${index + 1}.`);
}

function moveCard(from, to) {
  const cards = studioState.cards.slice();
  [cards[from], cards[to]] = [cards[to], cards[from]];
  studioState.cards = cards;
  studioState.selectedCard = to;
  selectedCards = new Set([to]);
  recordDiscrete("move card");
  currentLayout = layoutFromControls();
  buildRows();
  render();
}

function reorderCard(from, to) {
  const clampedFrom = Math.max(0, Math.min(studioState.count - 1, from));
  const clampedTo = Math.max(0, Math.min(studioState.count - 1, to));
  if (clampedFrom === clampedTo) return;
  const active = studioState.cards.slice(0, studioState.count);
  const trailing = studioState.cards.slice(studioState.count);
  const [moved] = active.splice(clampedFrom, 1);
  active.splice(clampedTo, 0, moved);
  studioState.cards = [...active, ...trailing];
  studioState.selectedCard = clampedTo;
  selectedCards = new Set([clampedTo]);
  recordDiscrete("reorder cards");
  currentLayout = layoutFromControls();
  buildRows();
  render();
  message(`Moved "${moved?.title || `Card #${clampedFrom + 1}`}" to position #${clampedTo + 1}.`);
}

function syncStyleClipboardButtons() {
  const ready = Boolean(copiedCardStyle);
  ["insp-paste-style", "pv-paste-style", "multi-paste-style"].forEach(id => {
    const el = $(id);
    if (el) el.disabled = !ready;
  });
}

function copyStyleFromCard(idx) {
  const card = studioState.cards[idx];
  if (!card) return;
  const snap = {};
  COPYABLE_STYLE_KEYS.forEach(k => {
    if (card[k] !== undefined) {
      snap[k] = typeof structuredClone === "function" ? structuredClone(card[k]) : JSON.parse(JSON.stringify(card[k]));
    }
  });
  copiedCardStyle = snap;
  syncStyleClipboardButtons();
  message(`Copied style from "${card.title || `Card #${idx + 1}`}".`);
}

function pasteStyleToCards(indices = []) {
  if (!copiedCardStyle) return;
  const targets = indices.filter(i => Number.isInteger(i) && i >= 0 && i < studioState.count);
  if (!targets.length) return;
  targets.forEach(idx => {
    const cur = studioState.cards[idx];
    if (!cur) return;
    const next = { ...cur };
    COPYABLE_STYLE_KEYS.forEach(k => { delete next[k]; });
    Object.entries(copiedCardStyle).forEach(([k, val]) => {
      next[k] = typeof structuredClone === "function" ? structuredClone(val) : JSON.parse(JSON.stringify(val));
    });
    cardIds.set(next, cardIdentity(cur));
    studioState.cards = studioState.cards.map((c, ci) => (ci === idx ? next : c));
  });
  recordDiscrete(targets.length > 1 ? `paste style to ${targets.length} cards` : "paste card style");
  buildRows();
  render();
  message(`Pasted style onto ${targets.length} card${targets.length === 1 ? "" : "s"}.`);
}

function batchAutoFillQr(indices = null) {
  const targets = Array.isArray(indices) && indices.length
    ? indices.filter(i => Number.isInteger(i) && i >= 0 && i < studioState.count)
    : Array.from({ length: studioState.count }, (_, i) => i);
  const cfg = renderConfig();
  let updated = 0;
  targets.forEach(idx => {
    const card = studioState.cards[idx];
    if (!card || String(card.qrText || "").trim()) return;
    const url = resolveCardNfcUrl(card, cfg);
    if (!url) return;
    updateCard(idx, { qrText: url });
    updated += 1;
  });
  if (!updated) {
    message("All targeted cards already have QR links (or lack a title/link).");
    return;
  }
  recordDiscrete(`auto-fill QR on ${updated} card${updated === 1 ? "" : "s"}`);
  buildRows();
  render();
  message(`Generated QR links on ${updated} card${updated === 1 ? "" : "s"}.`);
}

function cardExportSlug(idx) {
  const card = studioState.cards[idx];
  const slug = String(card?.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug || `card-${idx + 1}`;
}

function buildDesktopSingleExportDoc(idx, side = "front", selectId = "pv-export-size") {
  const card = studioState.cards[idx];
  if (!card && side === "front") return null;
  const lay = currentLayout || layoutFromControls();
  const page = Math.floor(Math.max(0, idx) / Math.max(1, lay.PER || 9));
  const pageTheme = studioState.pageThemes[page] || "";
  const exportMode = $(selectId)?.value || "current";
  const targetSize = exportMode === "pvc_ntag213" ? "pvc_ntag213" : ($("csize")?.value || "ticket");
  const lockTicketRatio = exportMode === "pvc_ntag213"
    ? true
    : Boolean(studioState.settings?.lockTicketRatio);
  const baseCfg = renderConfig(true, false);
  const cfg = {
    ...baseCfg,
    cardSize: targetSize,
    cardOrientation: $("corient")?.value || baseCfg.cardOrientation || "landscape",
    lockTicketRatio,
    ...(pageTheme ? { style: pageTheme, themeForce: pageTheme } : {})
  };
  const doc = buildSingleCardSvg({
    card: card || {},
    cardIndex: Math.max(0, idx),
    settings: cfg,
    side,
    cardSize: targetSize,
    bleedMm: 0,
    lockTicketRatio,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  return { doc, targetSize };
}

async function exportSingleCardPng(idx) {
  if (idx < 0 || !studioState.cards[idx]) return;
  try {
    message(`Rendering card #${idx + 1} PNG…`);
    await refreshCardPhotos({ indices: [idx], quietIfNone: true, repairBroken: true });
    const built = buildDesktopSingleExportDoc(idx, "front", "pv-export-size");
    if (!built) return;
    const { doc, targetSize } = built;
    const canvas = await rasterizeSvg(doc.svg, doc.pxW, doc.pxH);
    const suffix = targetSize === "pvc_ntag213" ? "-nfc" : "";
    const fname = `${cardExportSlug(idx)}${suffix}.png`;
    await new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (!blob) {
        reject(new Error("Canvas export failed."));
        return;
      }
      triggerDownload(blob, fname);
      resolve();
    }, "image/png"));
    message(`Saved ${fname} (${doc.pxW}×${doc.pxH} px · ${doc.mmW.toFixed(1)}×${doc.mmH.toFixed(1)} mm @ 300 dpi, no border).`);
  } catch (error) {
    message("Card PNG export failed: " + error.message);
  }
}

async function exportSingleCardPdf(idx) {
  if (idx < 0 || !studioState.cards[idx]) return;
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) {
    message("PDF library offline. Try PNG or SVG.");
    return;
  }
  try {
    message(`Rendering card #${idx + 1} PDF…`);
    await refreshCardPhotos({ indices: [idx], quietIfNone: true, repairBroken: true });
    const frontBuilt = buildDesktopSingleExportDoc(idx, "front", "pv-export-size");
    if (!frontBuilt) return;
    const { doc: frontDoc, targetSize } = frontBuilt;
    const ori = frontDoc.ptW > frontDoc.ptH ? "landscape" : "portrait";
    const pdf = new J({ unit: "pt", format: [frontDoc.ptW, frontDoc.ptH], orientation: ori });
    const frontCanvas = await rasterizeSvg(frontDoc.svg, frontDoc.pxW, frontDoc.pxH);
    pdf.addImage(frontCanvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, frontDoc.ptW, frontDoc.ptH);
    if (Boolean($("card-back")?.checked)) {
      const backBuilt = buildDesktopSingleExportDoc(idx, "back", "pv-export-size");
      if (backBuilt) {
        const backCanvas = await rasterizeSvg(backBuilt.doc.svg, backBuilt.doc.pxW, backBuilt.doc.pxH);
        pdf.addPage([backBuilt.doc.ptW, backBuilt.doc.ptH], ori);
        pdf.addImage(backCanvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, backBuilt.doc.ptW, backBuilt.doc.ptH);
      }
    }
    const suffix = targetSize === "pvc_ntag213" ? "-nfc" : "";
    const fname = `${cardExportSlug(idx)}${suffix}.pdf`;
    pdf.save(fname);
    message(`Saved ${fname} (${frontDoc.mmW.toFixed(1)}×${frontDoc.mmH.toFixed(1)} mm @ 300 dpi, no border).`);
  } catch (error) {
    message("Card PDF export failed: " + error.message);
  }
}

function setCount(value) {
  studioState.count = Math.max(1, Math.min(MAX_CARDS, Number.parseInt(value, 10) || 1));
  if (studioState.cards.length < studioState.count) {
    const padded = studioState.cards.slice();
    while (padded.length < studioState.count) padded.push(blankCard());
    studioState.cards = padded;
  } else if (studioState.cards.length > studioState.count) {
    studioState.cards = studioState.cards.slice(0, studioState.count);
  }
  if (studioState.selectedCard >= 0) {
    studioState.selectedCard = Math.min(studioState.selectedCard, studioState.count - 1);
  }
  pruneSelectedCards();
  $("count").value = studioState.count;
  recordDiscrete("change card count");
  currentLayout = layoutFromControls();
  buildRows();
  render();
}

function imageDataFromJson(value) {
  if (typeof value !== "string") return "";
  if (/^data:image\//i.test(value)) return value;
  return /^https?:\/\//i.test(value) ? value : "";
}

function photoForJson(entry) {
  const photo = imageDataFromJson(entry?.photo);
  return photo.startsWith("data:") ? photo : imageDataFromJson(entry?.photoUrl || photo);
}

async function importJson(text, { cardsOnly = false } = {}) {
  let data;
  try { data = JSON.parse(text); }
  catch (error) { message("Invalid JSON: " + error.message); return false; }
  const entries = Array.isArray(data) ? data : data?.cards;
  if (!Array.isArray(entries) || !entries.length) {
    message('No cards found. Use an array of cards or an object with a "cards" array.');
    return false;
  }
  const imported = entries.slice(0, MAX_CARDS).map(entry => {
    const item = entry && typeof entry === "object" ? entry : {};
    const title = String(item.name || item.title || "");
    const accent = /^#[\da-f]{6}$/i.test(item.accent || "") ? hexToHS(item.accent) : null;
    const photo = photoForJson(item);
    const styleOverrides = sanitizeCardStyleOverrides(item, THEMES, STAMPS);
    return {
      ...blankCard(),
      title,
      genre: String(item.genre || ""),
      loc: String(item.place || item.location || item.loc || ""),
      year: String(item.year || ""),
      code: String(item.abbreviation || item.abbr || item.code || abbr(item.kind === "album" ? (item.place || item.location || item.loc || title) : title)),
      h: accent?.h ?? hueOf(title),
      s: accent?.s ?? .75,
      img: photo.startsWith("data:") ? photo : null,
      imgUrl: photo.startsWith("http") ? photo : "",
      zm: Math.max(1, Math.min(3, Number(item.photoZoom) || 1)),
      px: Math.max(-100, Math.min(100, Number(item.photoX) || 0)),
      py: Math.max(-100, Math.min(100, Number(item.photoY) || 0)),
      ...styleOverrides,
      ...(item.kind === "ticket" || item.kind === "album" || item.kind === "visiting" || item.kind === "memory" ? { kind: item.kind } : {}),
      ...(item.notes !== undefined && String(item.notes).trim() ? { notes: String(item.notes) } : (item.memoryNote !== undefined && String(item.memoryNote).trim() ? { notes: String(item.memoryNote) } : {})),
      ...(item.printMemoryNote !== undefined ? { printMemoryNote: Boolean(item.printMemoryNote) } : {}),
      ...(item.role ? { role: String(item.role) } : {}),
      ...(item.company ? { company: String(item.company) } : {}),
      ...(item.phone ? { phone: String(item.phone) } : {}),
      ...(item.email ? { email: String(item.email) } : {}),
      ...(item.website ? { website: String(item.website) } : {}),
      ...(item.address ? { address: String(item.address) } : {}),
      ...(item.qrText ? { qrText: String(item.qrText) } : {}),
      theme: styleOverrides.theme || String(item.theme || ""),
      sk: styleOverrides.sk || String(item.stampShape || ""),
      stx: String(item.stampText || ""),
      autoAccent: !accent,
      ...(accent || {})
    };
  });
  studioState.cards = imported;
  studioState.count = imported.length;
  studioState.selectedCard = 0;
  selectedCards = new Set([0]);
  $("count").value = studioState.count;
  if (!cardsOnly && !Array.isArray(data) && data.settings) applySettings(data.settings);
  buildRows();
  recordDiscrete(cardsOnly ? "import cards into current layout" : "import card data");
  render();
  batchImportInProgress = true;
  try {
    const httpEntries = [];
    for (let i = 0; i < imported.length; i++) {
      const photo = photoForJson(entries[i]);
      if (photo.startsWith("http")) httpEntries.push({ index: i, photo });
    }
    const { cached: serverCached } = httpEntries.length
      ? await fetchServerCachedImageMap(httpEntries.map(item => item.photo))
      : { cached: new Map() };

    for (let i = 0; i < imported.length; i++) {
      const entry = entries[i];
      const photo = photoForJson(entry);
      if (photo.startsWith("http")) {
        if (serverCached.has(photo)) {
          const cachedData = serverCached.get(photo);
          const keepImportedAccent = studioState.cards[i]?.autoAccent === false;
          updateCard(i, keepImportedAccent ? cachedData : { accent: undefined, autoAccent: true, ...cachedData });
        } else {
          await setImage(i, () => processImageUrl(photo));
        }
      } else if (photo.startsWith("data:")) {
        await hydrateDataImage(imported[i]);
      }
    }
    if (httpEntries.length) {
      buildRows();
      render();
    }
  } finally {
    batchImportInProgress = false;
    if (historyReady) history.refresh(captureSnapshot());
  }
  const layoutSuffix = cardsOnly ? " into current layout" : "";
  message(`Loaded ${imported.length} card${imported.length === 1 ? "" : "s"}${entries.length > MAX_CARDS ? ` (first ${MAX_CARDS} only)` : ""}${layoutSuffix}.`);
  showUndoToast(cardsOnly ? "Cards loaded into current layout." : "Card data imported.");
  return true;
}

function hydrateDataImage(card) {
  const targetId = cardIdentity(card);
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      const cardIndex = studioState.cards.findIndex(current => cardIdentity(current) === targetId);
      if (cardIndex < 0) {
        resolve();
        return;
      }
      const changes = { iw: image.naturalWidth, ih: image.naturalHeight };
      if (card.autoAccent) Object.assign(changes, sampleImageColor(image));
      const next = updateCard(cardIndex, changes);
      if (next.autoAccent) {
        const { autoAccent: _autoAccent, ...cleanCard } = next;
        const id = cardIdentity(next);
        const clean = { ...cleanCard };
        cardIds.set(clean, id);
        studioState.cards = studioState.cards.map((current, index) => index === cardIndex ? clean : current);
      }
      if (historyReady) history.refresh(captureSnapshot());
      resolve();
    };
    image.onerror = () => {
      const cardIndex = studioState.cards.findIndex(current => cardIdentity(current) === targetId);
      if (cardIndex >= 0) {
        const { autoAccent: _autoAccent, ...cleanCard } = studioState.cards[cardIndex];
        const clean = { ...cleanCard };
        cardIds.set(clean, cardIdentity(studioState.cards[cardIndex]));
        studioState.cards = studioState.cards.map((current, index) => index === cardIndex ? clean : current);
        if (historyReady) history.refresh(captureSnapshot());
      }
      resolve();
    };
    image.src = card.img;
  });
}

function setGradientAngle(angle, snap = true) {
  const rounded = snap ? Math.round(angle / 5) * 5 : Math.round(angle);
  studioState.gradientAngle = ((rounded % 360) + 360) % 360;
  $("needle").style.transform = `rotate(${studioState.gradientAngle}deg)`;
  $("dial").setAttribute("aria-valuenow", studioState.gradientAngle);
  $("gav").textContent = studioState.gradientAngle + "°";
  if ($("grad-angle-reset")) {
    const gradientActive = Boolean((THEMES[$("style").value] || THEMES.cream)?.grad);
    $("grad-angle-reset").disabled = !gradientActive || studioState.gradientAngle === 180;
  }
  scheduleRender();
}

function saveSoon() {
  clearTimeout(saveTimer);
  const topPill = $("top-sv-pill");
  if (topPill) {
    topPill.textContent = "Saving…";
    topPill.dataset.state = "dirty";
  }
  saveTimer = setTimeout(async () => {
    const result = await persistSession({ v: 1, count: studioState.count, settings: readSettings(), cards: studioState.cards });
    $("sv").textContent = result;
    if (topPill) {
      topPill.textContent = result || "Saved";
      topPill.dataset.state = "saved";
    }
  }, 450);
}

function syncCustomControls() {
  for (const key of CUSTOM_FIELDS) {
    const el = $("ct_" + key);
    if (!el) continue;
    if (el.type === "checkbox") el.checked = Boolean(studioState.settings.customTheme[key]);
    else el.value = studioState.settings.customTheme[key];
  }
  syncQuickColorsControls();
  syncColorHexFields();
  updateMountStatus();
}

function resetDefaults() {
  studioState.cards = DEFAULT_CARDS.map(card => ({ ...card }));
  studioState.count = studioState.cards.length;
  studioState.selectedCard = 0;
  selectedCards = new Set([0]);
  studioState.quickColors = undefined;
  $("count").value = studioState.count;
  applySettings(SET0);
  syncCustomControls();
  buildRows();
  recordDiscrete("reset all");
  render();
  message("Defaults restored.");
  showUndoToast("Sheet reset.");
}

function loadSamples() {
  const sample = [
    ["Three Days Grace", "Alt-Rock", "Canada", "1997", "TDG", 345],
    ["Linkin Park", "Nu Metal", "California", "1996", "LP", 325],
    ["Skillet", "Hard Rock", "Tennessee", "1996", "SKLT", 18],
    ["Breaking Benjamin", "Hard Rock", "Pennsylvania", "1999", "BB", 30],
    ["Simple Plan", "Pop-Punk", "Quebec", "1999", "SP", 203],
    ["Saint Asonia", "Alt-Metal", "Ontario", "2015", "SA", 355],
    ["Sum 41", "Punk Rock", "Ontario", "1996", "SUM", 2],
    ["Citizen Soldier", "Alt-Rock", "Utah", "2016", "CS", 220],
    ["Daughtry", "Post-Grunge", "North Carolina", "2006", "DGHT", 32]
  ];
  studioState.cards = sample.map(([title, genre, loc, year, code, h]) => ({ ...blankCard(), title, genre, loc, year, code, h, s: .75 }));
  studioState.count = studioState.cards.length;
  studioState.selectedCard = 0;
  selectedCards = new Set([0]);
  $("count").value = studioState.count;
  buildRows();
  recordDiscrete("load samples");
  render();
  message("Sample cards loaded.");
  showUndoToast("Sample cards loaded.");
}

function loadVisitingSamples() {
  if (!isVisitingSize($("csize")?.value)) $("csize").value = "vc_eu";
  if ($("corient")) $("corient").value = "landscape";
  studioState.cards = VISITING_SAMPLE_CARDS.map(card => ({ ...blankCard(), ...card }));
  studioState.count = studioState.cards.length;
  studioState.selectedCard = 0;
  selectedCards = new Set([0]);
  $("count").value = studioState.count;
  currentLayout = layoutFromControls();
  buildRows();
  recordDiscrete("load visiting samples");
  render();
  message("Loaded 3 sample visiting cards.");
  showUndoToast("Visiting card samples loaded.");
}

function updateSurpriseDialogMeta() {
  const lockedCount = studioState.cards.slice(0, studioState.count).filter(c => c.locked).length;
  const info = $("sp-seed-info");
  if (info) {
    info.textContent = `Seed #${lastSurpriseSeed} · ${lockedCount} locked card${lockedCount === 1 ? "" : "s"}`;
  }
}

function syncSurpriseDialog() {
  const prefs = getSurprisePrefs();
  if ($("sp-colors")) $("sp-colors").checked = prefs.scope.colors;
  if ($("sp-keep-theme")) {
    $("sp-keep-theme").checked = prefs.keepTheme;
    $("sp-keep-theme").disabled = !prefs.scope.colors;
  }
  if ($("sp-border")) $("sp-border").checked = prefs.scope.border;
  if ($("sp-stamps")) $("sp-stamps").checked = prefs.scope.stamps;
  if ($("sp-keep-moved")) {
    $("sp-keep-moved").checked = prefs.keepMovedStamps;
    $("sp-keep-moved").disabled = !prefs.scope.stamps;
  }
  if ($("sp-wear")) $("sp-wear").checked = prefs.scope.wear;
  if ($("sp-font")) $("sp-font").checked = prefs.scope.font;
  if ($("sp-strength")) $("sp-strength").value = String(prefs.strength);
  if ($("sp-strength-val")) $("sp-strength-val").textContent = SURPRISE_STRENGTH_LABELS[prefs.strength] || "Normal";
  updateSurpriseDialogMeta();
}

function readSurpriseDialogIntoPrefs() {
  const prefs = saveSurprisePrefs({
    scope: {
      colors: Boolean($("sp-colors")?.checked),
      border: Boolean($("sp-border")?.checked),
      stamps: Boolean($("sp-stamps")?.checked),
      wear: Boolean($("sp-wear")?.checked),
      font: Boolean($("sp-font")?.checked)
    },
    strength: Number($("sp-strength")?.value ?? 1),
    keepTheme: Boolean($("sp-keep-theme")?.checked),
    keepMovedStamps: Boolean($("sp-keep-moved")?.checked)
  });
  syncSurpriseDialog();
  return prefs;
}

function surpriseCards({ seed = generateSeed(), onlyIndex = null, actionLabel = "surprise styling" } = {}) {
  const prefs = getSurprisePrefs();
  if (!Object.values(prefs.scope).some(Boolean)) {
    message("Tick at least one Surprise option first.");
    if (!$("surprise-dialog")?.open) $("surprise-dialog")?.showModal();
    return;
  }
  lastSurpriseSeed = seed;
  studioState.settings = readSettings();
  const cfg = renderConfig();
  const lay = currentLayout || layoutFromControls();
  const previousCards = studioState.cards;
  const res = surpriseCardsBatch({
    cards: previousCards,
    count: studioState.count,
    seed: lastSurpriseSeed,
    cfg,
    prefs,
    themes: THEMES,
    CH: lay.CH,
    CW,
    perPage: lay.PER,
    onlyIndices: onlyIndex !== null ? [onlyIndex] : null
  });
  if (onlyIndex === null && res.surprisedCount === 0) {
    message("All cards are locked. Unlock a card or use 'Surprise this card' in its menu.");
    updateSurpriseDialogMeta();
    return;
  }
  res.cards.forEach((nextCard, idx) => {
    if (previousCards[idx] && nextCard !== previousCards[idx]) {
      cardIds.set(nextCard, cardIdentity(previousCards[idx]));
    }
  });
  studioState.cards = res.cards;
  recordDiscrete(actionLabel);
  currentLayout = layoutFromControls();
  buildRows();
  render();
  updateSurpriseDialogMeta();

  if (onlyIndex !== null) {
    const movedNote = res.replacedStampCount > 0 ? " (replaced moved stamp)" : "";
    message(`Surprised card #${onlyIndex + 1}${movedNote} (seed #${lastSurpriseSeed}).`);
    showUndoToast(`Card #${onlyIndex + 1} styling randomised.`);
  } else {
    const parts = [`Surprised ${res.surprisedCount} card${res.surprisedCount === 1 ? "" : "s"}`];
    if (res.skippedLocked > 0) parts.push(`${res.skippedLocked} locked`);
    if (res.replacedStampCount > 0) parts.push(`updated ${res.replacedStampCount} moved stamp${res.replacedStampCount === 1 ? "" : "s"}`);
    const summary = parts.join(" · ");
    message(`${summary} (seed #${lastSurpriseSeed}).`);
    showUndoToast(`${summary}.`);
  }
}

function toggleCardLock(index) {
  const current = studioState.cards[index];
  if (!current) return;
  const nextLocked = !current.locked;
  if (nextLocked) {
    updateCard(index, { locked: true });
  } else {
    const { locked: _removed, ...rest } = current;
    const next = { ...rest };
    cardIds.set(next, cardIdentity(current));
    studioState.cards = studioState.cards.map((card, i) => i === index ? next : card);
  }
  recordDiscrete(nextLocked ? "lock card styling" : "unlock card styling");
  currentLayout = layoutFromControls();
  buildRows();
  render();
  updateSurpriseDialogMeta();
  message(nextLocked ? `Card #${index + 1} locked ("Keep this one").` : `Card #${index + 1} unlocked.`);
}

function resetSingleCardStyling(index) {
  const current = studioState.cards[index];
  if (!current || !hasCustomCardStyling(current)) {
    message(`Card #${index + 1} already uses sheet defaults.`);
    return;
  }
  const cleared = clearCardStylingRecord(current);
  cardIds.set(cleared, cardIdentity(current));
  studioState.cards = studioState.cards.map((card, i) => i === index ? cleared : card);
  recordDiscrete("reset card styling");
  currentLayout = layoutFromControls();
  buildRows();
  render();
  message(`Reset card #${index + 1} styling to sheet defaults.`);
  showUndoToast(`Card #${index + 1} styling reset.`);
}

function clearAllRandomStyling() {
  let changed = 0;
  studioState.cards = studioState.cards.map((card, idx) => {
    if (idx >= studioState.count || !hasCustomCardStyling(card)) return card;
    changed++;
    const cleared = clearCardStylingRecord(card);
    cardIds.set(cleared, cardIdentity(card));
    return cleared;
  });
  if (!changed) {
    message("All cards already match sheet defaults.");
    return;
  }
  recordDiscrete("clear random styling");
  currentLayout = layoutFromControls();
  buildRows();
  render();
  updateSurpriseDialogMeta();
  message(`Cleared custom styling on ${changed} card${changed === 1 ? "" : "s"}.`);
  showUndoToast("Cleared random card styling.");
}

function randomise() {
  const themeKeys = Object.keys(THEMES).filter(key => key !== "custom");
  $("style").value = themeKeys[Math.floor(Math.random() * themeKeys.length)];
  studioState.stampShape = [...SKINDS, "mixed"][Math.floor(Math.random() * (SKINDS.length + 1))];
  studioState.stampStyle = undefined;
  $("wear").value = 15 + Math.floor(Math.random() * 60);
  $("bwear").value = 15 + Math.floor(Math.random() * 60);
  $("ssize").value = 50 + 25 * Math.floor(Math.random() * 9);
  $("tgr").value = Math.floor(Math.random() * 40);
  $("tew").value = Math.floor(Math.random() * 50);
  $("tsc").value = Math.random() > .5 ? Math.floor(Math.random() * 40) : 0;
  if ($("tsc-rot")) $("tsc-rot").value = Math.round((Math.random() * 2 - 1) * 45);
  $("gspread").value = 25 + Math.floor(Math.random() * 45);
  const randBorders = BORDER_STYLES.filter(s => s.id !== 15);
  studioState.borderStyle = randBorders[Math.floor(Math.random() * randBorders.length)].id;
  studioState.borderConfig = undefined;
  syncBorderControls();
  syncStampControls();
  setGradientAngle(Math.floor(Math.random() * 24) * 15, false);
  recordDiscrete("randomise styling");
  message("Randomised theme, border, stamp and surface details.");
  showUndoToast("Sheet styling randomised.");
}

function previewSvg(index, { interactive = false } = {}) {
  const originalIndex = studioState.selectedCard;
  studioState.selectedCard = index;
  const layout = currentLayout;
  const baseConfig = renderConfig(true, interactive);
  const page = Math.floor(index / layout.PER);
  const cardMarkup = renderCard(studioState.cards[index], index, {
    ...baseConfig,
    lay: layout,
    one: true,
    interactive,
    drag: interactive ? baseConfig.drag : false,
    moveStamps: interactive ? moveStampsMode : false,
    cropMarks: false,
    style: studioState.pageThemes[page] || baseConfig.style,
    themeForce: studioState.pageThemes[page] || ""
  });
  studioState.selectedCard = originalIndex;
  const height = layout.CH;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 ${CW + 16} ${height + 16}" width="${(CW + 16) * 4}" height="${(height + 16) * 4}"><defs><style>${FONTCSS}</style></defs><rect x="-8" y="-8" width="${CW + 16}" height="${height + 16}" fill="#fff"/>${cardMarkup}</svg>`;
}

function sheetCardPreviewSvg(index) {
  const source = $("sheets").querySelector(`.sheet [data-ci="${index}"]`);
  if (!source) return previewSvg(index);
  const clone = source.cloneNode(true);
  clone.removeAttribute("class");
  clone.querySelectorAll(".pp, .st-ui, .st-snap-guide").forEach(node => node.remove());
  clone.setAttribute("transform", "translate(0 0) scale(1)");
  const height = currentLayout.CH;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 ${CW + 16} ${height + 16}" width="${(CW + 16) * 4}" height="${(height + 16) * 4}"><defs><style>${FONTCSS}</style></defs><rect x="-8" y="-8" width="${CW + 16}" height="${height + 16}" fill="#fff"/>${clone.outerHTML}</svg>`;
}

function scopePreviewSvgIds(markup, prefix = "pv-") {
  return markup
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${prefix}${id}"`)
    .replace(/\burl\(#([^)]+)\)/g, (_, id) => `url(#${prefix}${id})`);
}

function populateSubtitleFontSelect() {
  const sfontSel = $("sfont");
  const tfontSel = $("tfont");
  if (!sfontSel || !tfontSel || sfontSel.options.length) return;
  const opts = [...tfontSel.options]
    .filter(opt => opt.value !== "theme")
    .map(opt => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.textContent)}</option>`)
    .join("");
  sfontSel.innerHTML = opts;
  sfontSel.value = "mont";
}

function renderPvExtraStampsEditor() {
  if (previewIndex < 0) return;
  const card = studioState.cards[previewIndex];
  const cfg = renderConfig();
  const baseList = Array.isArray(card?.extraStamps) && card.extraStamps.length
    ? card.extraStamps
    : (Array.isArray(cfg.extraStamps) ? cfg.extraStamps : []);
  renderExtraStampsEditor({
    containerId: "pv-extra-stamps-list",
    getList: () => baseList,
    setList: (next, label, discrete) => {
      if (previewIndex < 0) return;
      const clean = sanitizeExtraStamps(next);
      if (clean.length) {
        updateCard(previewIndex, { extraStamps: clean });
      } else {
        const cur = studioState.cards[previewIndex];
        if (cur) {
          const { extraStamps: _rm, ...rest } = cur;
          const updated = { ...rest };
          cardIds.set(updated, cardIdentity(cur));
          studioState.cards = studioState.cards.map((c, idx) => idx === previewIndex ? updated : c);
        }
      }
      syncSidebarRowValues(previewIndex);
      if (discrete) {
        renderPvExtraStampsEditor();
        recordDiscrete(label);
        buildRows();
        render();
      } else {
        scheduleRender();
      }
    },
    labelPrefix: "Card extra stamp"
  });
  if ($("pv-extra-stamp-add")) {
    $("pv-extra-stamp-add").disabled = baseList.length >= EXTRA_STAMP_MAX;
  }
}

function syncPreviewSelects(force = false) {
  const themeSel = $("pv-theme");
  const stampSel = $("pv-stamp");
  const borderSel = $("pv-border-style");
  const fontSel = $("pv-title-font");
  const subFontSel = $("pv-sub-font");
  if (themeSel && (force || !themeSel.options.length)) {
    populateThemeSelect(themeSel, true);
  }
  if (stampSel && (force || !stampSel.options.length)) {
    stampSel.innerHTML = [["", "Same as sheet"], ["none", "No stamp"], ...Object.keys(STAMPS).map(key => [key, STAMPS[key].name || (key[0].toUpperCase() + key.slice(1))]), ["mixed", "Mixed"]]
      .map(([value, name]) => `<option value="${value}">${escapeHtml(name)}</option>`).join("");
  }
  if (borderSel && (force || !borderSel.options.length)) {
    borderSel.innerHTML = [["", "Same as sheet"], ...BORDER_STYLES.map(s => [String(s.id), s.name])]
      .map(([value, name]) => `<option value="${value}">${escapeHtml(name)}</option>`).join("");
  }
  if (fontSel && (force || !fontSel.options.length)) {
    const tfontOpts = [...($("tfont")?.options || [])].map(opt => [opt.value, opt.textContent]);
    fontSel.innerHTML = [["", "Same as sheet"], ...tfontOpts]
      .map(([value, name]) => `<option value="${escapeHtml(value)}">${escapeHtml(name)}</option>`).join("");
  }
  if (subFontSel && (force || !subFontSel.options.length)) {
    const sfontOpts = [...($("sfont")?.options || [])].map(opt => [opt.value, opt.textContent]);
    subFontSel.innerHTML = [["", "Same as sheet"], ...sfontOpts]
      .map(([value, name]) => `<option value="${escapeHtml(value)}">${escapeHtml(name)}</option>`).join("");
  }
  const pvPatSel = $("pv-paper-pattern");
  if (pvPatSel && (force || !pvPatSel.options.length)) {
    pvPatSel.innerHTML = [["", "Same as sheet"], ...PAPER_PATTERNS.map(p => [p.id, p.name])]
      .map(([value, name]) => `<option value="${escapeHtml(value)}">${escapeHtml(name)}</option>`).join("");
  }
}

function syncCardPatternControls(prefix, card, cfg) {
  const effPat = card.paperPattern || cfg.paperPattern || "none";
  const effScale = Math.max(50, Math.min(250, Number(card.paperPatternScale ?? cfg.paperPatternScale ?? 100) || 100));
  const scaleEl = $(`${prefix}-paper-pattern-scale`);
  const scaleValEl = $(`${prefix}-paper-pattern-scale-val`);
  if (scaleEl && document.activeElement !== scaleEl) scaleEl.value = String(effScale);
  if (scaleValEl) scaleValEl.textContent = `${Math.round(effScale)}%`;
  const effColorMode = card.paperPatternColorMode || "";
  const resolvedMode = effColorMode || cfg.paperPatternColorMode || "auto";
  const effColor = normalizeHex(card.paperPatternColor || cfg.paperPatternColor, "#ff5a36");
  const modeEl = $(`${prefix}-paper-pattern-color-mode`);
  const colEl = $(`${prefix}-paper-pattern-color`);
  if (modeEl && document.activeElement !== modeEl) modeEl.value = effColorMode;
  if (colEl && document.activeElement !== colEl) colEl.value = effColor;
  syncWashSwatches(`${prefix}-pattern`, resolvedMode, effColor);

  const hasCustomSeed = Number.isFinite(Number(card.paperPatternSeed)) && Number(card.paperPatternSeed) > 0;
  const sheetSeed = Math.max(1, Math.round(Number(cfg.paperPatternSeed) || 101));
  const effSeed = hasCustomSeed ? Math.round(Number(card.paperPatternSeed)) : sheetSeed;
  const seedWrap = $(`${prefix}-paper-pattern-seed-wrap`);
  const seedVal = $(`${prefix}-paper-pattern-seed-val`);
  const seedReset = $(`${prefix}-paper-pattern-seed-reset`);
  if (seedWrap) seedWrap.hidden = !isIntermittentPattern(effPat);
  if (seedVal) seedVal.textContent = hasCustomSeed ? `Card #${effSeed}` : `Shared #${effSeed}`;
  if (seedReset) seedReset.hidden = !hasCustomSeed;
}

function syncPreviewControls() {
  if (previewIndex < 0 || $("pv").hidden) return;
  const card = studioState.cards[previewIndex];
  if (!card) return;
  syncPreviewSelects();
  const active = document.activeElement;
  const setVal = (id, val) => {
    const el = $(id);
    if (!el || active === el) return;
    if (el.type === "checkbox") el.checked = Boolean(val);
    else el.value = String(val);
  };
  const triState = val => val === undefined ? "" : (val ? "1" : "0");
  const cfg = renderConfig();
  const isVisitingMode = isVisitingSize($("csize")?.value);
  const isMemoryMode = !isVisitingMode && resolveCardKind(card, cfg) === "memory";
  if ($("pv-kind")?.closest(".pv-kind-fld")) $("pv-kind").closest(".pv-kind-fld").hidden = isVisitingMode;
  setVal("pv-kind", card.kind === "ticket" || card.kind === "album" || card.kind === "memory" ? card.kind : "");
  if ($("pv-title-label")) $("pv-title-label").textContent = isVisitingMode ? "Full name" : (isMemoryMode ? "Memory title" : "Artist / band name");
  if ($("pv-genre-lbl")) $("pv-genre-lbl").textContent = isMemoryMode ? "Short front caption" : "Genre";
  if ($("pv-loc-lbl")) $("pv-loc-lbl").textContent = isMemoryMode ? "Trip / place" : "Origin / place";
  if ($("pv-year-lbl")) $("pv-year-lbl").textContent = isMemoryMode ? "Date" : "Year";
  document.querySelectorAll(".pv-band-fld").forEach(el => { el.hidden = isVisitingMode; });
  document.querySelectorAll(".pv-code-fld").forEach(el => { el.hidden = isVisitingMode || isMemoryMode; });
  document.querySelectorAll(".pv-vc-fld").forEach(el => { el.hidden = !isVisitingMode; });
  setVal("pv-title", card.title || "");
  setVal("pv-genre", card.genre || "");
  setVal("pv-loc", card.loc || "");
  setVal("pv-year", card.year || "");
  setVal("pv-code", card.code || "");
  setVal("pv-notes", card.notes || "");
  setVal("pv-print-note", card.printMemoryNote !== false);
  if ($("pv-print-note-wrap")) $("pv-print-note-wrap").hidden = !isMemoryMode;
  if ($("pv-notes-lbl")) $("pv-notes-lbl").textContent = isMemoryMode ? "Memory note / story (prints on back)" : "Collector note";
  setVal("pv-role", card.role ?? "");
  setVal("pv-company", card.company ?? "");
  setVal("pv-phone", card.phone ?? "");
  setVal("pv-email", card.email ?? "");
  setVal("pv-website", card.website ?? "");
  setVal("pv-address", card.address ?? "");
  setVal("pv-qrtext", card.qrText ?? "");
  if ($("pv-qr-label")) {
    $("pv-qr-label").textContent = isVisitingMode
      ? "QR code text / link"
      : (cfg.cardBack ? "QR code link (Card Back)" : "QR code link (Card Front)");
  }
  if ($("pv-qrtext")) {
    $("pv-qrtext").placeholder = isVisitingMode ? "Auto (website / email / phone)" : "https://… (music / ticket URL)";
  }
  if ($("pv-qr-clear")) $("pv-qr-clear").disabled = !String(card.qrText || "").trim();
  setVal("pv-left-margin", card.leftMargin ?? "");
  setVal("pv-doors", card.doors ?? "");
  setVal("pv-side", card.side ?? "");
  setVal("pv-admit", card.admitText ?? "");
  setVal("pv-pass", card.passText ?? "");
  setVal("pv-vc-badge", card.vcBadge || "");
  setVal("pv-nfc", triState(card.nfc));
  setVal("pv-nfc-platform", card.nfcStyle || "");
  setVal("pv-punch", triState(card.punchHole));
  const effNfcScale = card.nfcScale ?? cfg.nfcScale ?? 100;
  setVal("pv-nfc-scale", effNfcScale);
  if ($("pv-nfc-scale-val")) $("pv-nfc-scale-val").textContent = `${effNfcScale}%`;
  const hasTicketOverride = ["leftMargin", "doors", "side", "admitText", "passText", "vcBadge", "nfc", "nfcStyle", "nfcScale", "punchHole"]
    .some(k => card[k] !== undefined && card[k] !== "");
  if ($("pv-ticket-reset")) $("pv-ticket-reset").hidden = !hasTicketOverride;

  const zmVal = Math.round((card.zm || 1) * 100);
  const pxVal = card.px || 0;
  const pyVal = card.py || 0;
  setVal("pv-zm", zmVal);
  setVal("pv-px", pxVal);
  setVal("pv-py", pyVal);
  if ($("pv-zm-val")) $("pv-zm-val").textContent = `${zmVal}%`;
  if ($("pv-px-val")) $("pv-px-val").textContent = String(pxVal);
  if ($("pv-py-val")) $("pv-py-val").textContent = String(pyVal);
  setVal("pv-accent", hslToHex(card));
  setVal("pv-theme", card.theme || "");
  setVal("pv-hardware", card.cornerHardware || "");

  // Typography & photo look
  setVal("pv-title-font", card.titleFont || "");
  const effTitleScale = Math.round((card.titleScale ?? (cfg.titleScale || 85) / 100) * 100);
  setVal("pv-title-scale", effTitleScale);
  if ($("pv-title-scale-val")) $("pv-title-scale-val").textContent = `${effTitleScale}%`;
  setVal("pv-sub-font", card.subFont || "");
  const effSubScale = Math.round((card.subScale ?? cfg.subScale ?? 100) > 3
    ? (card.subScale ?? cfg.subScale ?? 100)
    : (card.subScale ?? 1) * 100);
  setVal("pv-sub-scale", effSubScale);
  if ($("pv-sub-scale-val")) $("pv-sub-scale-val").textContent = `${effSubScale}%`;
  setVal("pv-center-title", triState(card.centerTitle));
  setVal("pv-photo-filter", card.photoFilter !== undefined ? String(card.photoFilter) : "");
  setVal("pv-halftone", triState(card.halftone));
  setVal("pv-year-badge", card.yearBadge !== undefined ? String(card.yearBadge) : "");
  setVal("pv-badge-washed", triState(card.yearBadgeWashed));
  setVal("pv-tear-style", card.tearStyle !== undefined ? String(card.tearStyle) : "");
  setVal("pv-tear-notches", triState(card.tearNotches));
  const hasLookOverride = ["titleFont", "titleScale", "subFont", "subScale", "centerTitle", "photoFilter", "halftone", "yearBadge", "yearBadgeWashed", "tearStyle", "tearNotches"]
    .some(k => card[k] !== undefined && card[k] !== "");
  if ($("pv-look-reset")) $("pv-look-reset").hidden = !hasLookOverride;

  // Page config & palette / gradient / wear
  const page = Math.floor(previewIndex / (currentLayout?.PER || 9));
  const pageCfg = { ...cfg, style: studioState.pageThemes[page] || cfg.style };
  const effTheme = THEMES[card.theme] || THEMES[pageCfg.style] || THEMES.cream || {};
  const effBg = normalizeHex(card.palette?.bg || effTheme.bg, "#f2eadb");
  const effInk = normalizeHex(card.palette?.ink || effTheme.ink, "#1b1a19");
  const effTape = normalizeHex(card.tape || effTheme.tape, "#d8b46b");
  setVal("pv-pal-bg", effBg);
  setVal("pv-pal-ink", effInk);
  setVal("pv-pal-tape", effTape);
  setVal("pv-grad-mode", card.gradMode || "");
  const effAngle = card.gradientAngle ?? cfg.gradientAngle ?? 180;
  const effSpread = card.gradientSpread ?? cfg.gradientSpread ?? 32;
  setVal("pv-grad-angle", effAngle);
  setVal("pv-grad-spread", effSpread);
  if ($("pv-grad-angle-val")) $("pv-grad-angle-val").textContent = `${effAngle}°`;
  if ($("pv-grad-spread-val")) $("pv-grad-spread-val").textContent = `${effSpread}%`;
  const hasPalOverride = Boolean(card.palette || card.tape || card.gradMode || card.gradientAngle !== undefined || card.gradientSpread !== undefined);
  if ($("pv-pal-reset")) $("pv-pal-reset").hidden = !hasPalOverride;

  const effGrain = card.grain ?? cfg.grain ?? 15;
  const effEw = card.edgeWear ?? cfg.edgeWear ?? 0;
  const effSc = card.scuffs ?? cfg.scuffs ?? 0;
  const effScRot = card.scuffRotation ?? cfg.scuffRotation ?? 0;
  const effPatOp = card.paperPatternOpacity ?? cfg.paperPatternOpacity ?? 24;
  setVal("pv-grain", effGrain);
  setVal("pv-edge-wear", effEw);
  setVal("pv-scuffs", effSc);
  setVal("pv-scuff-rot", effScRot);
  setVal("pv-paper-pattern", card.paperPattern || "");
  setVal("pv-paper-pattern-opacity", effPatOp);
  if ($("pv-grain-val")) $("pv-grain-val").textContent = `${effGrain}%`;
  if ($("pv-edge-wear-val")) $("pv-edge-wear-val").textContent = `${effEw}%`;
  if ($("pv-scuffs-val")) $("pv-scuffs-val").textContent = `${effSc}%`;
  if ($("pv-scuff-rot-val")) $("pv-scuff-rot-val").textContent = `${effScRot}°`;
  if ($("pv-paper-pattern-opacity-val")) $("pv-paper-pattern-opacity-val").textContent = `${effPatOp}%`;
  syncCardPatternControls("pv", card, cfg);
  if ($("pv-wear-reset")) {
    $("pv-wear-reset").hidden = !["grain", "edgeWear", "scuffs", "scuffRotation", "paperPattern", "paperPatternOpacity", "paperPatternScale", "paperPatternColorMode", "paperPatternColor", "paperPatternSeed"].some(k => card[k] !== undefined && card[k] !== "");
  }

  // Sync per-card border controls
  const resolvedBorder = resolveBorderConfig(pageCfg, card);
  const bMeta = getBorderStyleMeta(resolvedBorder.style);
  const bSup = bMeta.supports;
  const hasCardBorder = Boolean(card.border && typeof card.border === "object");
  setVal("pv-border-style", hasCardBorder ? String(resolvedBorder.style) : "");
  setVal("pv-border-color-mode", resolvedBorder.colorMode);
  setVal("pv-border-color", resolvedBorder.color);
  setVal("pv-border-pattern", resolvedBorder.pattern);
  setVal("pv-border-corner", resolvedBorder.corner);
  setVal("pv-border-ornament", resolvedBorder.ornament);
  setVal("pv-border-width", resolvedBorder.width);
  setVal("pv-border-inset", resolvedBorder.inset);
  setVal("pv-border-opacity", resolvedBorder.opacity);
  setVal("pv-border-glow", resolvedBorder.glow);
  setVal("pv-border-corner-size", resolvedBorder.cornerSize);
  setVal("pv-border-wear", resolvedBorder.wear);
  setVal("pv-border-inner", resolvedBorder.inner);
  if ($("pv-border-width-val")) $("pv-border-width-val").textContent = Number(resolvedBorder.width).toFixed(1);
  if ($("pv-border-inset-val")) $("pv-border-inset-val").textContent = Number(resolvedBorder.inset).toFixed(1);
  if ($("pv-border-opacity-val")) $("pv-border-opacity-val").textContent = `${Math.round(resolvedBorder.opacity)}%`;
  if ($("pv-border-glow-val")) $("pv-border-glow-val").textContent = `${Math.round(resolvedBorder.glow)}%`;
  if ($("pv-border-corner-size-val")) $("pv-border-corner-size-val").textContent = String(resolvedBorder.cornerSize);
  if ($("pv-border-wear-val")) $("pv-border-wear-val").textContent = `${Math.round(resolvedBorder.wear)}%`;
  if ($("pv-border-reset")) $("pv-border-reset").hidden = !hasCardBorder;
  if ($("pv-border-none-note")) $("pv-border-none-note").hidden = bMeta.id !== 15;
  const showPvGroup = (group, visible) => {
    document.querySelectorAll(`[data-pv-border-group="${group}"]`).forEach(el => { el.hidden = !visible; });
  };
  const isNoneBorder = bMeta.id === 15;
  showPvGroup("width", !isNoneBorder && bSup.width);
  showPvGroup("inset", !isNoneBorder && bSup.inset);
  showPvGroup("opacity", !isNoneBorder && bSup.opacity);
  showPvGroup("glow", !isNoneBorder && bSup.glow);
  showPvGroup("color", !isNoneBorder && bSup.color);
  showPvGroup("customColor", !isNoneBorder && bSup.color && resolvedBorder.colorMode === "custom");
  showPvGroup("pattern", !isNoneBorder && bSup.pattern);
  showPvGroup("corner", !isNoneBorder && bSup.corner);
  showPvGroup("cornerSize", !isNoneBorder && bSup.corner && resolvedBorder.corner !== "square");
  showPvGroup("ornament", !isNoneBorder && bSup.ornament);
  showPvGroup("wear", !isNoneBorder && bSup.wear);
  showPvGroup("inner", !isNoneBorder && bSup.inner);

  // Sync per-card photo mounts
  const effMounts = Array.isArray(card.photoMounts) && card.photoMounts.length ? card.photoMounts : cfg.photoMounts;
  document.querySelectorAll("[data-pv-mount]").forEach(el => {
    el.checked = effMounts.includes(Number(el.value));
  });
  if ($("pv-mounts-reset")) $("pv-mounts-reset").hidden = !(Array.isArray(card.photoMounts) && card.photoMounts.length);

  // Sync per-card stamp styling & extra stamps
  setVal("pv-stamp", card.sk || "");
  setVal("pv-stx", card.stx || "");
  setVal("pv-stamp-year", card.stampYear ?? "");
  setVal("pv-stamp-auto", triState(card.stampAuto));
  setVal("pv-stamp-color", normalizeHex(card.stampColor || cfg.stampColor, "#d9322f"));
  setVal("pv-stamp-fill", card.stampStyle?.fillMode || "");
  setVal("pv-stamp-pattern", card.stampStyle?.pattern || "");
  const pvResolvedStamp = resolveStampStyle(cfg, card);
  const pvEffFill = card.stampStyle?.fillMode || pvResolvedStamp.fillMode;
  const pvEffWashLevel = card.stampStyle?.washLevel ?? pvResolvedStamp.washLevel ?? 14;
  const pvEffWashMode = card.stampStyle?.washColorMode || "";
  const pvEffWashColor = normalizeHex(card.stampStyle?.washColor || pvResolvedStamp.washColor, "#d9322f");
  setVal("pv-stamp-wash-level", pvEffWashLevel);
  if ($("pv-stamp-wash-level-val")) $("pv-stamp-wash-level-val").textContent = `${Math.round(pvEffWashLevel)}%`;
  setVal("pv-stamp-wash-mode", pvEffWashMode);
  setVal("pv-stamp-wash-color", pvEffWashColor);
  if ($("pv-stamp-wash-controls")) $("pv-stamp-wash-controls").hidden = pvEffFill !== "tinted";
  if ($("pv-stamp-wash-color-wrap")) $("pv-stamp-wash-color-wrap").hidden = pvEffFill !== "tinted";
  syncWashSwatches("pv", (pvEffWashMode || pvResolvedStamp.washColorMode) === "custom", pvEffWashColor);
  setVal("pv-stamp-inner-ring", triState(card.stampStyle?.innerRing));
  setVal("pv-stamp-show-year", triState(card.stampStyle?.showYear));
  const effStampWear = card.stampWear ?? cfg.stampWear ?? 35;
  setVal("pv-stamp-wear", effStampWear);
  if ($("pv-stamp-wear-val")) $("pv-stamp-wear-val").textContent = `${effStampWear}%`;
  const hasStampOverride = ["sk", "stx", "stampYear", "extraStamps", "stampAuto", "stampColor", "stampStyle", "stampWear"]
    .some(k => card[k] !== undefined && card[k] !== "" && (!Array.isArray(card[k]) || card[k].length));
  if ($("pv-stamp-style-reset")) $("pv-stamp-style-reset").hidden = !hasStampOverride;

  if (!active?.closest?.("#pv-extra-stamps-list")) {
    renderPvExtraStampsEditor();
  }

  if (!active?.classList?.contains("color-hex") || !$("pv-editor")?.contains(active)) {
    syncColorHexFields($("pv-editor"));
  }

  const st = resolveCardStamp(previewIndex, 0);
  const rotDeg = Math.round(st.r || 0);
  const scalePct = Math.round((st.mult || 1) * 100);
  setVal("pv-srot", rotDeg);
  setVal("pv-sscale", scalePct);
  if ($("pv-srot-val")) $("pv-srot-val").textContent = `${rotDeg}°`;
  if ($("pv-sscale-val")) $("pv-sscale-val").textContent = `${scalePct}%`;
  const lockBtn = $("pv-lock");
  if (lockBtn) {
    const isLocked = Boolean(card.locked);
    lockBtn.setAttribute("aria-pressed", String(isLocked));
    lockBtn.classList.toggle("is-locked", isLocked);
  }
  const removePhotoBtn = $("pv-photo-remove");
  if (removePhotoBtn) removePhotoBtn.disabled = !(card.img || card.imgUrl);
  const pvImgUrl = card.imgUrl || (String(card.img || "").startsWith("http") ? card.img : "");
  setVal("pv-url-in", pvImgUrl);
  const pvDragBtn = $("pv-drag-photo");
  if (pvDragBtn) pvDragBtn.setAttribute("aria-pressed", String(Boolean(dragPhotoMode)));
  const pvMoveBtn = $("pv-move-stamps");
  if (pvMoveBtn) pvMoveBtn.setAttribute("aria-pressed", String(moveStampsMode));
  const resetStyleBtn = $("pv-reset-style");
  if (resetStyleBtn) {
    resetStyleBtn.hidden = false;
    resetStyleBtn.disabled = !hasCustomCardStyling(card);
  }
  syncCardVisualPickers("pv", previewIndex);
}

function cloneCardSnapshot(card) {
  if (!card) return null;
  try {
    return structuredClone(card);
  } catch {
    return JSON.parse(JSON.stringify(card));
  }
}

function syncSidebarRowValues(index) {
  const row = getCardRowEl(index);
  const card = studioState.cards[index];
  if (!row || !card) return;
  const nameBtn = row.querySelector(".card-name");
  if (nameBtn) nameBtn.textContent = `${index + 1}. ${card.title || "Untitled card"}`;
  const metaEl = row.querySelector(".card-meta span");
  if (metaEl) {
    const isVisitingMode = isVisitingSize($("csize")?.value);
    metaEl.textContent = isVisitingMode
      ? [card.role, card.company].filter(Boolean).join(" · ") || "Visiting card"
      : [card.genre, card.year].filter(Boolean).join(" · ") || "Ticket card";
  }
  syncCardStampRow(index);
  if (index === studioState.selectedCard) syncRightInspector();
  if (cardSearchQuery.trim()) applyCardSearchFilter();
}

function applyCard3dTransform(stageId, rotation) {
  const cardEl = $(stageId)?.querySelector(".pv-3d-card");
  if (!cardEl) return;
  cardEl.style.transform = `rotateX(${rotation.rx.toFixed(1)}deg) rotateY(${rotation.ry.toFixed(1)}deg)`;
}

function updatePv3dTransform() {
  applyCard3dTransform("pv-3d-stage", pv3dRotation);
}

function updatePvb3dTransform() {
  applyCard3dTransform("pvb-3d-stage", pvb3dRotation);
}

function renderSingleCard3dToStage({ stageId, cardIndex, rotation, idPrefix }) {
  const stage = $(stageId);
  if (!stage || cardIndex < 0) return;
  const card = studioState.cards[cardIndex];
  if (!card) return;
  const layout = currentLayout || layoutFromControls();
  const cfg = renderConfig(true, false);
  const page = Math.floor(cardIndex / Math.max(1, layout.PER));
  const pageTheme = studioState.pageThemes[page] || "";
  const fullCfg = {
    ...cfg,
    lay: layout,
    one: true,
    interactive: false,
    cropMarks: false,
    bleed: false,
    bleedMm: 0,
    ...(pageTheme ? { style: pageTheme, themeForce: pageTheme } : {})
  };
  const cardW = CW;
  const cardH = layout.CH || 239;
  const frontMarkup = renderCard(card, cardIndex, fullCfg);
  const backMarkup = renderCardBack(cardIndex, fullCfg, card);
  const wrapSvg = markup => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cardW} ${cardH}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet"><defs><style>${FONTCSS}</style></defs>${markup}</svg>`;

  const maxW = Math.max(180, stage.clientWidth - 48);
  const maxH = Math.max(180, stage.clientHeight - 36);
  const scale = Math.min(maxW / cardW, maxH / cardH, 2.2);
  const pw = (cardW * scale).toFixed(2);
  const ph = (cardH * scale).toFixed(2);
  const physW = layout.physW || 60;
  const cradMm = Math.max(0, Number($("crad")?.value) || 0);
  const radiusPx = Math.max(2, (cradMm / physW) * Number(pw)).toFixed(1);

  stage.innerHTML = `<div class="pv-3d-card" style="width:${pw}px;height:${ph}px;transform:rotateX(${rotation.rx.toFixed(1)}deg) rotateY(${rotation.ry.toFixed(1)}deg)">
    <div class="pv-3d-card-face" style="border-radius:${radiusPx}px;transform:translateZ(1.5px)">${scopePreviewSvgIds(wrapSvg(frontMarkup), `${idPrefix}f-`)}</div>
    <div class="pv-3d-card-face" style="border-radius:${radiusPx}px;transform:rotateY(180deg) translateZ(1.5px)">${scopePreviewSvgIds(wrapSvg(backMarkup), `${idPrefix}b-`)}</div>
  </div>`;
}

function renderPv3dPreview() {
  renderSingleCard3dToStage({
    stageId: "pv-3d-stage",
    cardIndex: previewIndex,
    rotation: pv3dRotation,
    idPrefix: "p3d"
  });
}

function renderPvb3dPreview() {
  const safeIndex = Math.max(0, Math.min(Math.max(0, studioState.cards.length - 1), pvbSlotIndex));
  renderSingleCard3dToStage({
    stageId: "pvb-3d-stage",
    cardIndex: safeIndex,
    rotation: pvb3dRotation,
    idPrefix: "pvb3d"
  });
}

function setPvPreviewView(mode) {
  pvPreviewViewMode = mode === "3d" ? "3d" : "2d";
  const is3d = pvPreviewViewMode === "3d";
  if ($("pv-view-2d")) {
    $("pv-view-2d").classList.toggle("is-active", !is3d);
    $("pv-view-2d").setAttribute("aria-pressed", String(!is3d));
  }
  if ($("pv-view-3d")) {
    $("pv-view-3d").classList.toggle("is-active", is3d);
    $("pv-view-3d").setAttribute("aria-pressed", String(is3d));
  }
  if ($("pvi")) $("pvi").hidden = is3d;
  if ($("pv-3d")) $("pv-3d").hidden = !is3d;
  if ($("pv-drag-photo")) $("pv-drag-photo").disabled = is3d;
  if ($("pv-move-stamps")) $("pv-move-stamps").disabled = is3d;
  if ($("pv-preview-hint")) {
    if (is3d) {
      const backsOn = $("card-back")?.checked;
      $("pv-preview-hint").textContent = backsOn
        ? "Drag to spin 360° — flip to inspect this card's mirrored back."
        : "3D Front & Back preview — enable Print mirrored card backs in Settings to print backs.";
    } else {
      $("pv-preview-hint").textContent = "Live card render · Scroll or drag photo when Drag photo is active";
    }
  }
  refreshPreview();
}

function refreshPreview() {
  if (previewIndex < 0 || $("pv").hidden) return;
  $("pvi").innerHTML = scopePreviewSvgIds(previewSvg(previewIndex, { interactive: true }));
  if (pvPreviewViewMode === "3d") renderPv3dPreview();
  $("pvt").textContent = `Card ${previewIndex + 1} of ${studioState.count}`;
  syncPreviewControls();
}

function openPreview(index) {
  const wasClosed = $("pv").hidden;
  previewIndex = (index + studioState.count) % studioState.count;
  pvEntryCardIndex = previewIndex;
  pvEntryCardSnapshot = cloneCardSnapshot(studioState.cards[previewIndex]);
  selectCard(previewIndex);
  if (wasClosed) {
    previousFocus = document.activeElement;
    pvPreviewViewMode = "2d";
    pv3dRotation = { rx: -10, ry: -24 };
    switchPvTab("content");
    const pvSearch = $("pv-ctrl-search");
    if (pvSearch && pvSearch.value) {
      pvSearch.value = "";
      renderPvControlSearchResults("");
    }
    const scroller = document.querySelector("#pv-editor .pv-editor-scroll");
    if (scroller) scroller.scrollTop = 0;
  }
  $("pv").hidden = false;
  syncPreviewSelects(true);
  setPvPreviewView(pvPreviewViewMode);
  $("pvx").focus();
}

function closePreview() {
  closeVisualThemeMenus(false);
  $("pv").hidden = true;
  dragPhotoMode = false;
  pvPreviewViewMode = "2d";
  pv3dDragState = null;
  previewIndex = -1;
  pvEntryCardIndex = -1;
  pvEntryCardSnapshot = null;
  $("pvi").replaceChildren();
  $("pv-3d-stage")?.replaceChildren();
  if (previousFocus?.isConnected) previousFocus.focus();
}

function cancelPreview() {
  if (pvEntryCardSnapshot && pvEntryCardIndex >= 0 && studioState.cards[pvEntryCardIndex]) {
    const current = studioState.cards[pvEntryCardIndex];
    if (JSON.stringify(current) !== JSON.stringify(pvEntryCardSnapshot)) {
      const restored = cloneCardSnapshot(pvEntryCardSnapshot);
      cardIds.set(restored, cardIdentity(current));
      studioState.cards = studioState.cards.map((item, idx) => idx === pvEntryCardIndex ? restored : item);
      syncSidebarRowValues(pvEntryCardIndex);
      currentLayout = layoutFromControls();
      buildRows();
      render();
      message(`Cancelled edits to Card #${pvEntryCardIndex + 1}.`);
    }
  }
  closePreview();
}

function applyPreview() {
  const idx = previewIndex;
  pvEntryCardIndex = -1;
  pvEntryCardSnapshot = null;
  if (idx >= 0) {
    syncSidebarRowValues(idx);
    currentLayout = layoutFromControls();
    buildRows();
    render();
  }
  closePreview();
}

function backCardPreviewSvg(slotIndex = pvbSlotIndex) {
  const layout = currentLayout || layoutFromControls();
  const cfg = renderConfig(true, false);
  const page = Math.floor(Math.max(0, slotIndex) / Math.max(1, layout.PER));
  const pageTheme = studioState.pageThemes[page] || "";
  const fullCfg = {
    ...cfg,
    lay: layout,
    one: true,
    cropMarks: false,
    bleed: false,
    bleedMm: 0,
    ...(pageTheme ? { style: pageTheme, themeForce: pageTheme } : {})
  };
  const backMarkup = renderCardBack(Math.max(0, slotIndex), fullCfg, studioState.cards[slotIndex] || null);
  const height = layout.CH;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 ${CW + 16} ${height + 16}" width="${(CW + 16) * 4}" height="${(height + 16) * 4}"><defs><style>${FONTCSS}</style></defs><rect x="-8" y="-8" width="${CW + 16}" height="${height + 16}" fill="#fff"/>${backMarkup}</svg>`;
}

function switchPvbTab(tab) {
  const target = ["bg", "border", "stamp"].includes(tab) ? tab : "bg";
  document.querySelectorAll("#pvb-tabs [data-pvb-tab]").forEach(btn => {
    const active = btn.dataset.pvbTab === target;
    btn.setAttribute("aria-selected", String(active));
    btn.tabIndex = active ? 0 : -1;
  });
  document.querySelectorAll("#pvb-editor [data-pvb-panel]").forEach(panel => {
    panel.hidden = panel.dataset.pvbPanel !== target;
  });
}

function setPvbPreviewView(mode) {
  pvbPreviewViewMode = mode === "3d" ? "3d" : "2d";
  const is3d = pvbPreviewViewMode === "3d";
  if ($("pvb-view-2d")) {
    $("pvb-view-2d").classList.toggle("is-active", !is3d);
    $("pvb-view-2d").setAttribute("aria-pressed", String(!is3d));
  }
  if ($("pvb-view-3d")) {
    $("pvb-view-3d").classList.toggle("is-active", is3d);
    $("pvb-view-3d").setAttribute("aria-pressed", String(is3d));
  }
  if ($("pvbi")) $("pvbi").hidden = is3d;
  if ($("pvb-3d")) $("pvb-3d").hidden = !is3d;
  if ($("pvb-preview-hint")) {
    $("pvb-preview-hint").textContent = is3d
      ? "Drag to spin 360° — inspect how the card back pairs with its front."
      : "Applies cleanly across all mirrored card backs on print & PDF exports.";
  }
  refreshBackPreview();
}

function refreshBackPreview() {
  if (!$("pvb") || $("pvb").hidden) return;
  syncCardBackControls();
  $("pvbi").innerHTML = scopePreviewSvgIds(backCardPreviewSvg(pvbSlotIndex), "pvb-");
  if (pvbPreviewViewMode === "3d") renderPvb3dPreview();
  const layout = currentLayout || layoutFromControls();
  const page = Math.floor(Math.max(0, pvbSlotIndex) / Math.max(1, layout.PER)) + 1;
  const slotOnPage = (Math.max(0, pvbSlotIndex) % Math.max(1, layout.PER)) + 1;
  if ($("pvbt")) $("pvbt").textContent = `Page ${page} · Back Slot #${slotOnPage}`;
  syncCardVisualPickers("pvb", pvbSlotIndex);
}

const BACK_SETTING_KEYS = [
  "cardBackUseBaseColor", "cardBackBgMode", "cardBackBgColor",
  "cardBackGradMode", "cardBackGradAngle", "cardBackGradSpread",
  "cardBackPaperPattern", "cardBackPaperPatternOpacity", "cardBackPaperPatternScale",
  "cardBackPaperPatternColorMode", "cardBackPaperPatternColor",
  "cardBackBorderStyle", "cardBackBorderColorMode", "cardBackBorderColor",
  "cardBackLogoColorMode", "cardBackLogoColor",
  "cardBackStampShape", "cardBackStampText", "cardBackStampYear",
  "cardBackStampFill", "cardBackStampWashLevel", "cardBackStampWashMode", "cardBackStampWashColor",
  "cardBackStampWear", "cardBackStampOpacity",
  "cardBackStampScale", "cardBackStampRotation"
];

function applyBackSettings(backSettings = {}) {
  for (const key of BACK_SETTING_KEYS) {
    if (key === "cardBackUseBaseColor") continue;
    const el = $(SETTINGS_FIELDS[key]);
    if (el && backSettings[key] !== undefined) el.value = String(backSettings[key]);
  }
  if (backSettings.cardBackUseBaseColor !== undefined && $("card-back-use-base-color")) {
    $("card-back-use-base-color").checked = Boolean(backSettings.cardBackUseBaseColor);
  }
  if (backSettings.cardBackBorderColorsByTheme !== undefined) {
    studioState.cardBackBorderColorsByTheme = sanitizeBackBorderColorsByTheme(backSettings.cardBackBorderColorsByTheme);
  }
  if (backSettings.cardBackPaperPatternSeed !== undefined && Number(backSettings.cardBackPaperPatternSeed) > 0) {
    studioState.cardBackPaperPatternSeed = Math.round(Number(backSettings.cardBackPaperPatternSeed));
  }
  if (Array.isArray(backSettings.cardBackGradStops) && backSettings.cardBackGradStops.length >= 2) {
    studioState.cardBackGradStops = backSettings.cardBackGradStops.map(c => toHex6(c, "#111111")).slice(0, 4);
  }
  if (Array.isArray(backSettings.cardBackGradStopOffsets) && backSettings.cardBackGradStopOffsets.length === studioState.cardBackGradStops.length) {
    studioState.cardBackGradStopOffsets = backSettings.cardBackGradStopOffsets.map(n => Math.max(0, Math.min(100, Math.round(Number(n) || 0))));
  }
}

function captureBackSettingsSnapshot() {
  const s = readSettings();
  return {
    cardBackUseBaseColor: s.cardBackUseBaseColor,
    cardBackBorderColorsByTheme: { ...s.cardBackBorderColorsByTheme },
    cardBackBgMode: s.cardBackBgMode,
    cardBackBgColor: s.cardBackBgColor,
    cardBackGradStops: [...(s.cardBackGradStops || SET0.cardBackGradStops)],
    cardBackGradStopOffsets: [...(s.cardBackGradStopOffsets || SET0.cardBackGradStopOffsets)],
    cardBackGradMode: s.cardBackGradMode,
    cardBackGradAngle: s.cardBackGradAngle,
    cardBackGradSpread: s.cardBackGradSpread,
    cardBackPaperPattern: s.cardBackPaperPattern,
    cardBackPaperPatternOpacity: s.cardBackPaperPatternOpacity,
    cardBackPaperPatternScale: s.cardBackPaperPatternScale,
    cardBackPaperPatternColorMode: s.cardBackPaperPatternColorMode,
    cardBackPaperPatternColor: s.cardBackPaperPatternColor,
    cardBackPaperPatternSeed: s.cardBackPaperPatternSeed,
    cardBackBorderStyle: s.cardBackBorderStyle,
    cardBackBorderColorMode: s.cardBackBorderColorMode,
    cardBackBorderColor: s.cardBackBorderColor,
    cardBackLogoColorMode: s.cardBackLogoColorMode,
    cardBackLogoColor: s.cardBackLogoColor,
    cardBackStampShape: s.cardBackStampShape,
    cardBackStampText: s.cardBackStampText,
    cardBackStampYear: s.cardBackStampYear,
    cardBackStampFill: s.cardBackStampFill,
    cardBackStampWashLevel: s.cardBackStampWashLevel,
    cardBackStampWashMode: s.cardBackStampWashMode,
    cardBackStampWashColor: s.cardBackStampWashColor,
    cardBackStampWear: s.cardBackStampWear,
    cardBackStampOpacity: s.cardBackStampOpacity,
    cardBackStampScale: s.cardBackStampScale,
    cardBackStampRotation: s.cardBackStampRotation
  };
}

function readRawBackControlsSnapshot(fallbackSeed = 202) {
  const out = {};
  for (const key of BACK_SETTING_KEYS) {
    if (key === "cardBackUseBaseColor") continue;
    const el = $(SETTINGS_FIELDS[key]);
    if (!el) continue;
    const val = el.value;
    out[key] = /^-?\d+(\.\d+)?$/.test(val) ? Number(val) : val;
  }
  if ($("card-back-use-base-color")) out.cardBackUseBaseColor = Boolean($("card-back-use-base-color").checked);
  out.cardBackGradStops = Array.isArray(studioState.cardBackGradStops) && studioState.cardBackGradStops.length >= 2
    ? studioState.cardBackGradStops.slice(0, 4)
    : SET0.cardBackGradStops.slice();
  out.cardBackGradStopOffsets = Array.isArray(studioState.cardBackGradStopOffsets) && studioState.cardBackGradStopOffsets.length === out.cardBackGradStops.length
    ? studioState.cardBackGradStopOffsets.slice(0, 4)
    : out.cardBackGradStops.map((_, i) => Math.round((i / Math.max(1, out.cardBackGradStops.length - 1)) * 100));
  out.cardBackPaperPatternSeed = Math.max(1, Math.round(Number(pvbSeedCardDraft || fallbackSeed || 202)));
  return out;
}

function backExportFilename(slotIndex = pvbSlotIndex, ext = "png") {
  const card = studioState.cards[slotIndex];
  const rawTitle = String(card?.title || "").trim();
  const slug = rawTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const suffix = card?.back ? "custom-back" : "back";
  return slug ? `${slug}-${suffix}.${ext}` : `card-${suffix}-${slotIndex + 1}.${ext}`;
}

function syncPvbScopeUi() {
  const card = studioState.cards[pvbSlotIndex] || null;
  const hasCard = Boolean(card);
  const rawTitle = String(card?.title || `Card #${pvbSlotIndex + 1}`).trim();
  const shortTitle = rawTitle.length > 18 ? `${rawTitle.slice(0, 17)}…` : rawTitle;
  const isCardScope = pvbEditScope === "card" && hasCard;
  const hasOverride = Boolean(card?.back && Object.keys(card.back).length);
  if ($("pvb-scope-sheet")) {
    $("pvb-scope-sheet").classList.toggle("is-active", !isCardScope);
    $("pvb-scope-sheet").setAttribute("aria-pressed", String(!isCardScope));
  }
  if ($("pvb-scope-card")) {
    $("pvb-scope-card").disabled = !hasCard;
    $("pvb-scope-card").textContent = hasCard ? `Only #${pvbSlotIndex + 1}: ${shortTitle}` : "Only This Card";
    $("pvb-scope-card").classList.toggle("is-active", isCardScope);
    $("pvb-scope-card").setAttribute("aria-pressed", String(isCardScope));
  }
  if ($("pvb-card-custom-badge")) $("pvb-card-custom-badge").hidden = !hasOverride;
  if ($("pvb-card-back-reset")) $("pvb-card-back-reset").hidden = !hasOverride;
  if ($("pvb-preview-hint")) {
    if (pvbPreviewViewMode === "3d") {
      $("pvb-preview-hint").textContent = "Drag to spin 360° — inspect how the card back pairs with its front.";
    } else if (isCardScope) {
      $("pvb-preview-hint").textContent = `Customising only Card #${pvbSlotIndex + 1} (${rawTitle}). Exports under Customs with this card's name.`;
    } else {
      $("pvb-preview-hint").textContent = "Applies across all uncustomised mirrored card backs on print & PDF exports.";
    }
  }
}

function commitPvbCardOverrides() {
  if (pvbEditScope !== "card" || !pvbSheetBackSnapshot) return;
  const cur = studioState.cards[pvbSlotIndex];
  if (!cur) return;
  const raw = readRawBackControlsSnapshot(pvbSheetBackSnapshot.cardBackPaperPatternSeed || 202);
  const nextBack = compactCardBackOverrides(raw, pvbSheetBackSnapshot);
  if (nextBack) {
    updateCard(pvbSlotIndex, { back: nextBack });
  } else if ("back" in cur) {
    const nextCard = { ...cur };
    delete nextCard.back;
    cardIds.set(nextCard, cardIdentity(cur));
    studioState.cards = studioState.cards.map((item, idx) => idx === pvbSlotIndex ? nextCard : item);
  }
  syncPvbScopeUi();
  buildRows();
}

function setPvbEditScope(nextScope) {
  const card = studioState.cards[pvbSlotIndex] || null;
  const resolved = nextScope === "card" && card ? "card" : "sheet";
  if (pvbEditScope === "card" && resolved === "sheet") {
    commitPvbCardOverrides();
  } else if (pvbEditScope === "sheet") {
    pvbSheetBackSnapshot = captureBackSettingsSnapshot();
  }
  pvbEditScope = resolved;
  if (resolved === "card" && card) {
    const merged = { ...(pvbSheetBackSnapshot || {}), ...(card.back || {}) };
    pvbSeedCardDraft = Number(card.back?.cardBackPaperPatternSeed) || 0;
    applyBackSettings(merged);
  } else if (pvbSheetBackSnapshot) {
    pvbSeedCardDraft = 0;
    applyBackSettings(pvbSheetBackSnapshot);
  }
  syncCardBackControls();
  syncBackGradSliderBar({ rebuildStops: true });
  syncPvbScopeUi();
  refreshBackPreview();
}

function openBackPreview(slotIndex = 0, { scope = "auto" } = {}) {
  if (!$("pvb")) return;
  const wasClosed = $("pvb").hidden;
  pvbSlotIndex = Math.max(0, Number.isFinite(Number(slotIndex)) ? Number(slotIndex) : 0);
  const targetCard = studioState.cards[pvbSlotIndex] || null;
  if (wasClosed) {
    previousFocus = document.activeElement;
    pvbEditScope = "sheet";
    pvbSheetBackSnapshot = captureBackSettingsSnapshot();
    pvbEntrySnapshot = {
      sheet: captureBackSettingsSnapshot(),
      slotIndex: pvbSlotIndex,
      cardBack: targetCard?.back ? structuredClone(targetCard.back) : undefined
    };
    pvbPreviewViewMode = "2d";
    pvb3dRotation = { rx: -10, ry: 156 };
    switchPvbTab("bg");
    const scroller = document.querySelector("#pvb-editor .pv-editor-scroll");
    if (scroller) scroller.scrollTop = 0;
  }
  populateInspectorSelects();
  $("pvb").hidden = false;
  const wantCardScope = (scope === "card" || (scope === "auto" && Boolean(targetCard?.back && Object.keys(targetCard.back).length))) && Boolean(targetCard);
  setPvbEditScope(wantCardScope ? "card" : "sheet");
  setPvbPreviewView(pvbPreviewViewMode);
  $("pvbx")?.focus();
}

function closeBackPreview() {
  if (!$("pvb")) return;
  if (pvbEditScope === "card" && pvbSheetBackSnapshot) {
    pvbEditScope = "sheet";
    pvbSeedCardDraft = 0;
    applyBackSettings(pvbSheetBackSnapshot);
    readSettings();
  }
  pvbSheetBackSnapshot = null;
  $("pvb").hidden = true;
  pvbPreviewViewMode = "2d";
  pvb3dDragState = null;
  pvbEntrySnapshot = null;
  $("pvbi")?.replaceChildren();
  $("pvb-3d-stage")?.replaceChildren();
  if (previousFocus?.isConnected) previousFocus.focus();
}

function cancelBackPreview() {
  if (pvbEntrySnapshot) {
    const entry = pvbEntrySnapshot;
    if (pvbEditScope === "card" && pvbSheetBackSnapshot) {
      pvbEditScope = "sheet";
      pvbSeedCardDraft = 0;
    }
    pvbSheetBackSnapshot = null;
    applyBackSettings(entry.sheet);
    const cur = studioState.cards[entry.slotIndex];
    if (cur) {
      if (entry.cardBack) {
        updateCard(entry.slotIndex, { back: sanitizeCardBackOverrides(entry.cardBack) });
      } else if ("back" in cur) {
        const nextCard = { ...cur };
        delete nextCard.back;
        cardIds.set(nextCard, cardIdentity(cur));
        studioState.cards = studioState.cards.map((item, idx) => idx === entry.slotIndex ? nextCard : item);
      }
    }
    readSettings();
    syncCardBackControls();
    buildRows();
    render();
    message("Cancelled card back edits.");
  }
  closeBackPreview();
}

function applyBackPreview() {
  if (pvbEditScope === "card") commitPvbCardOverrides();
  const label = pvbEditScope === "card" ? `customise card #${pvbSlotIndex + 1} back` : "edit card back";
  pvbEntrySnapshot = null;
  closeBackPreview();
  recordDiscrete(label);
  render();
}

function resetBackSettings() {
  if (pvbEditScope === "card") {
    const cur = studioState.cards[pvbSlotIndex];
    if (cur && "back" in cur) {
      const nextCard = { ...cur };
      delete nextCard.back;
      cardIds.set(nextCard, cardIdentity(cur));
      studioState.cards = studioState.cards.map((item, idx) => idx === pvbSlotIndex ? nextCard : item);
    }
    pvbSeedCardDraft = 0;
    if (pvbSheetBackSnapshot) applyBackSettings(pvbSheetBackSnapshot);
    syncCardBackControls();
    syncPvbScopeUi();
    syncCardVisualPickers("pvb", pvbSlotIndex);
    recordDiscrete(`reset card #${pvbSlotIndex + 1} back to sheet`);
    buildRows();
    render();
    refreshBackPreview();
    return;
  }
  applyBackSettings({
    cardBackUseBaseColor: SET0.cardBackUseBaseColor,
    cardBackBorderColorsByTheme: {},
    cardBackBgMode: SET0.cardBackBgMode,
    cardBackBgColor: SET0.cardBackBgColor,
    cardBackGradStops: SET0.cardBackGradStops.slice(),
    cardBackGradStopOffsets: SET0.cardBackGradStopOffsets.slice(),
    cardBackGradMode: SET0.cardBackGradMode,
    cardBackGradAngle: SET0.cardBackGradAngle,
    cardBackGradSpread: SET0.cardBackGradSpread,
    cardBackPaperPattern: SET0.cardBackPaperPattern,
    cardBackPaperPatternOpacity: SET0.cardBackPaperPatternOpacity,
    cardBackPaperPatternScale: SET0.cardBackPaperPatternScale,
    cardBackPaperPatternColorMode: SET0.cardBackPaperPatternColorMode,
    cardBackPaperPatternColor: SET0.cardBackPaperPatternColor,
    cardBackPaperPatternSeed: SET0.cardBackPaperPatternSeed,
    cardBackBorderStyle: SET0.cardBackBorderStyle,
    cardBackBorderColorMode: SET0.cardBackBorderColorMode,
    cardBackBorderColor: SET0.cardBackBorderColor,
    cardBackLogoColorMode: SET0.cardBackLogoColorMode,
    cardBackLogoColor: SET0.cardBackLogoColor,
    cardBackStampShape: SET0.cardBackStampShape,
    cardBackStampText: SET0.cardBackStampText,
    cardBackStampYear: SET0.cardBackStampYear,
    cardBackStampFill: SET0.cardBackStampFill,
    cardBackStampWashLevel: SET0.cardBackStampWashLevel,
    cardBackStampWashMode: SET0.cardBackStampWashMode,
    cardBackStampWashColor: SET0.cardBackStampWashColor,
    cardBackStampWear: SET0.cardBackStampWear,
    cardBackStampOpacity: SET0.cardBackStampOpacity,
    cardBackStampScale: SET0.cardBackStampScale,
    cardBackStampRotation: SET0.cardBackStampRotation
  });
  pvbSheetBackSnapshot = captureBackSettingsSnapshot();
  pvbActiveGradStop = 0;
  syncCardBackControls();
  syncPvbScopeUi();
  syncCardVisualPickers("pvb", pvbSlotIndex);
  recordDiscrete("reset card back design");
  render();
  refreshBackPreview();
}

function syncBoxMoveStampsButtons(hasPages = true) {
  const hasStamps = (normalizeBoxTemplateSettings(studioState.settings.boxTemplate).appearance.stamps.length || 0) > 0;
  const disabled = !hasPages || !hasStamps || boxPreviewViewMode === "3d";
  ["box-move-stamps", "box-stamps-move-btn"].forEach(id => {
    const btn = $(id);
    if (!btn) return;
    btn.disabled = disabled;
    btn.setAttribute("aria-pressed", String(boxMoveStampsMode && !disabled));
    btn.classList.toggle("is-active", Boolean(boxMoveStampsMode && !disabled));
  });
}

function switchBoxEditorTab(tab) {
  const target = ["bg", "text", "pattern", "stamp"].includes(tab) ? tab : "bg";
  document.querySelectorAll("#box-editor-tabs [data-box-tab]").forEach(button => {
    const active = button.dataset.boxTab === target;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  document.querySelectorAll("#box-editor-controls [data-box-panel]").forEach(panel => {
    panel.hidden = panel.dataset.boxPanel !== target;
  });
}

function applyBoxPreviewZoom({ preserveCenter = false } = {}) {
  const preview = $("box-editor-preview");
  const readout = $("box-zoom-reset");
  const zoomOutBtn = $("box-zoom-out");
  const zoomInBtn = $("box-zoom-in");
  boxPreviewZoom = Math.max(0.75, Math.min(3.5, Math.round(boxPreviewZoom * 100) / 100));
  if (readout) readout.textContent = `${Math.round(boxPreviewZoom * 100)}%`;
  if (zoomOutBtn) zoomOutBtn.disabled = boxPreviewZoom <= 0.75;
  if (zoomInBtn) zoomInBtn.disabled = boxPreviewZoom >= 3.5;
  if ($("box-zoom-controls")) $("box-zoom-controls").hidden = boxPreviewViewMode === "3d";
  if (!preview) return;
  const hadScroll = preserveCenter && preview.scrollWidth > preview.clientWidth;
  const rx = hadScroll ? (preview.scrollLeft + preview.clientWidth / 2) / Math.max(1, preview.scrollWidth) : 0.5;
  const ry = hadScroll ? (preview.scrollTop + preview.clientHeight / 2) / Math.max(1, preview.scrollHeight) : 0.5;
  const isDefault = Math.abs(boxPreviewZoom - 1) < 0.01;
  preview.classList.toggle("is-custom-zoom", !isDefault);
  if (isDefault) {
    preview.style.removeProperty("--box-preview-zoom");
    preview.style.removeProperty("--box-preview-base-w");
  } else {
    const baseW = Math.max(240, Math.min((preview.clientWidth || 390) - 24, 460));
    preview.style.setProperty("--box-preview-base-w", `${baseW}px`);
    preview.style.setProperty("--box-preview-zoom", String(boxPreviewZoom));
  }
  if (preserveCenter && !isDefault) {
    preview.scrollLeft = Math.max(0, rx * preview.scrollWidth - preview.clientWidth / 2);
    preview.scrollTop = Math.max(0, ry * preview.scrollHeight - preview.clientHeight / 2);
  }
}

function setBoxPreviewZoom(nextZoom) {
  boxPreviewZoom = Math.max(0.75, Math.min(3.5, Math.round(nextZoom * 100) / 100));
  applyBoxPreviewZoom({ preserveCenter: true });
}

function setBoxPreviewView(mode) {
  boxPreviewViewMode = mode === "3d" ? "3d" : "dieline";
  const is3d = boxPreviewViewMode === "3d";
  if ($("box-view-dieline")) {
    $("box-view-dieline").classList.toggle("is-active", !is3d);
    $("box-view-dieline").setAttribute("aria-pressed", String(!is3d));
  }
  if ($("box-view-3d")) {
    $("box-view-3d").classList.toggle("is-active", is3d);
    $("box-view-3d").setAttribute("aria-pressed", String(is3d));
  }
  if ($("box-editor-preview")) $("box-editor-preview").hidden = is3d;
  if ($("box-editor-3d")) $("box-editor-3d").hidden = !is3d;
  if ($("box-zoom-controls")) $("box-zoom-controls").hidden = is3d;
  if ($("box-preview-hint")) {
    $("box-preview-hint").textContent = is3d
      ? "Drag the 3D box to orbit, or click an angle button below to inspect spine and lid."
      : "Use +/- zoom to fine-tune multiple stamps on the dieline.";
  }
  if (is3d && boxMoveStampsMode) boxMoveStampsMode = false;
  refreshBoxCustomizerPreview();
}

function updateBox3dTransform() {
  const cuboid = $("box-3d-stage")?.querySelector(".box-3d-cuboid");
  if (!cuboid) return;
  cuboid.style.transform = `rotateX(${box3dRotation.rx.toFixed(1)}deg) rotateY(${box3dRotation.ry.toFixed(1)}deg)`;
}

function renderBox3dPreview() {
  const stage = $("box-3d-stage");
  if (!stage) return;
  const { dimensions, faces, model } = renderBox3dFaces(
    studioState.settings.cardSize,
    studioState.settings.cardOrientation,
    studioState.settings.boxTemplate
  );
  const { faceWidthMm, faceHeightMm, depthMm } = dimensions;
  const bounds = model?.boundsMm || { w: faceWidthMm, h: faceHeightMm, d: depthMm };
  const parts = Array.isArray(model?.parts) && model.parts.length
    ? model.parts
    : [{ id: "main", wMm: faceWidthMm, hMm: faceHeightMm, dMm: depthMm, txMm: 0, tyMm: 0, tzMm: 0, shapedFaces: {}, faces }];
  const maxStageW = Math.max(210, stage.clientWidth - 48);
  const maxStageH = Math.max(210, stage.clientHeight - 40);
  const scale = Math.min(maxStageW / (bounds.w + bounds.d * 0.9), maxStageH / (bounds.h + bounds.d * 0.72), 2.4);
  const rootW = (bounds.w * scale).toFixed(2);
  const rootH = (bounds.h * scale).toFixed(2);

  const partHtml = parts.map((part, idx) => {
    const pw = (part.wMm * scale).toFixed(2);
    const ph = (part.hMm * scale).toFixed(2);
    const pd = Math.max(8, part.dMm * scale).toFixed(2);
    const hw = (Number(pw) / 2).toFixed(2);
    const hh = (Number(ph) / 2).toFixed(2);
    const hd = (Number(pd) / 2).toFixed(2);
    const tx = ((part.txMm || 0) * scale).toFixed(2);
    const ty = ((part.tyMm || 0) * scale).toFixed(2);
    const tz = ((part.tzMm || 0) * scale).toFixed(2);
    const shaped = part.shapedFaces || {};
    const f = part.faces || {};
    const facePrefix = `b3d-${part.id || idx}-`;
    const faceMarkup = [];
    const addFace = (key, w, h, tf) => {
      if (!f[key]) return;
      const cls = `box-3d-face${shaped[key] ? " is-shaped" : ""}`;
      faceMarkup.push(`<div class="${cls}" style="width:${w}px;height:${h}px;transform:translate(-50%,-50%) ${tf}">${scopePreviewSvgIds(f[key], `${facePrefix}${key}-`)}</div>`);
    };
    addFace("front", pw, ph, `translateZ(${hd}px)`);
    addFace("back", pw, ph, `rotateY(180deg) translateZ(${hd}px)`);
    addFace("right", pd, ph, `rotateY(90deg) translateZ(${hw}px)`);
    addFace("left", pd, ph, `rotateY(-90deg) translateZ(${hw}px)`);
    addFace("top", pw, pd, `rotateX(90deg) translateZ(${hh}px)`);
    addFace("bottom", pw, pd, `rotateX(-90deg) translateZ(${hh}px)`);
    return `<div class="box-3d-part" data-box-part="${escapeHtml(part.id || String(idx))}" style="width:${pw}px;height:${ph}px;transform:translate(-50%,-50%) translate3d(${tx}px,${ty}px,${tz}px)">${faceMarkup.join("")}</div>`;
  }).join("");

  stage.innerHTML = `<div class="box-3d-cuboid" data-box-style="${escapeHtml(dimensions.boxStyle || "tuck")}" style="width:${rootW}px;height:${rootH}px;transform:rotateX(${box3dRotation.rx.toFixed(1)}deg) rotateY(${box3dRotation.ry.toFixed(1)}deg)">${partHtml}</div>`;
}

function matchBoxToSheetTheme() {
  studioState.settings = readSettings();
  const cfg = renderConfig();
  const theme = THEMES[cfg.style] || THEMES.cream || {};
  const baseBg = (cfg.quickColors?.bg && /^#[\da-f]{6}$/i.test(cfg.quickColors.bg))
    ? cfg.quickColors.bg
    : (theme.bg || "#ffffff");
  const isGrad = Boolean(cfg.quickColors?.grad || theme.grad);
  const gradStops = isGrad && Array.isArray(cfg.quickColors?.gradStops) && cfg.quickColors.gradStops.length >= 2
    ? cfg.quickColors.gradStops.slice(0, 4)
    : (isGrad && Array.isArray(theme.grad) && theme.grad.length >= 2 ? theme.grad.slice(0, 4) : [baseBg, theme.acc || theme.hi || baseBg]);
  const gradOffsets = Array.isArray(cfg.gradStopOffsets) && cfg.gradStopOffsets.length === gradStops.length
    ? cfg.gradStopOffsets.slice()
    : Array.from({ length: gradStops.length }, (_, i) => Math.round(i / (gradStops.length - 1) * 100));
  const stampInk = cfg.stampColor || theme.fixed || theme.acc || "#d9322f";
  const textInk = (cfg.quickColors?.ink && /^#[\da-f]{6}$/i.test(cfg.quickColors.ink))
    ? cfg.quickColors.ink
    : (theme.ink || "#1c1917");
  const current = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
  studioState.settings.boxTemplate = normalizeBoxTemplateSettings({
    ...current,
    appearance: {
      ...current.appearance,
      useGradient: isGrad,
      samePanelColors: true,
      colorLids: true,
      frontColor: baseBg,
      backColor: baseBg,
      frontGradientStops: gradStops,
      frontGradientStopOffsets: gradOffsets,
      backGradientStops: gradStops.slice(),
      backGradientStopOffsets: gradOffsets.slice(),
      gradientMode: cfg.gradMode || theme.gradType || "linear",
      gradientAngle: Number(cfg.gradientAngle) || 0,
      gradientSpread: Number(cfg.gradientSpread) || 100,
      paperPattern: cfg.paperPattern || "none",
      paperPatternOpacity: Number(cfg.paperPatternOpacity) || 24,
      borderColor: theme.frame || current.appearance.borderColor,
      stampColor: stampInk,
      textColor: textInk,
      textFont: cfg.titleFont && cfg.titleFont !== "theme" ? cfg.titleFont : current.appearance.textFont
    }
  });
  syncBoxAppearanceControls(studioState.settings.boxTemplate);
  syncColorHexFields($("box-editor-controls"));
  renderBoxStampsEditor();
  recordDiscrete("match box to sheet theme");
  render();
  message("Matched deck box design to active sheet theme.");
}

function resetBoxDesign() {
  const current = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
  studioState.settings.boxTemplate = normalizeBoxTemplateSettings({
    ...current,
    appearance: { ...BOX_TEMPLATE_DEFAULTS.appearance }
  });
  boxMoveStampsMode = false;
  syncBoxAppearanceControls(studioState.settings.boxTemplate);
  syncColorHexFields($("box-editor-controls"));
  renderBoxStampsEditor();
  recordDiscrete("reset box customisation");
  render();
  message("Reset box design to clean craft defaults.");
}

async function exportBoxPagesOnly(format = "pdf") {
  studioState.settings = readSettings();
  const generated = createBoxTemplatePages(
    studioState.settings.cardSize,
    studioState.settings.cardOrientation,
    studioState.settings.boxTemplate,
    { interactive: false }
  );
  const valid = isValidBoxSizing(studioState.settings.boxTemplate, generated.dimensions);
  if (!valid || !generated.pages.length) {
    message("Deck box does not fit current page bounds — reduce deck count first.");
    return;
  }
  const host = document.createElement("div");
  host.innerHTML = generated.pages.join("");
  const boxEls = [...host.querySelectorAll("svg.box-template-page")];
  const fallbackW = generated.dimensions.page.widthMm * 2.83465;
  const fallbackH = generated.dimensions.page.heightMm * 2.83465;
  if (format === "svg") {
    exportAllSvgs(boxEls, fallbackW, fallbackH, message);
  } else if (format === "png") {
    await exportAllPngs(boxEls, fallbackW, fallbackH, message);
  } else {
    await exportPdf(boxEls, fallbackW, fallbackH, message, "ticket-box-template.pdf");
  }
}

function refreshBoxCustomizerPreview() {
  const modal = $("box-editor");
  if (!modal || modal.hidden) return;
  modal.classList.toggle("is-moving-stamps", boxMoveStampsMode && boxPreviewViewMode !== "3d");
  const generated = createBoxTemplatePages(
    studioState.settings.cardSize,
    studioState.settings.cardOrientation,
    studioState.settings.boxTemplate,
    { interactive: boxMoveStampsMode && boxPreviewViewMode !== "3d" }
  );
  const valid = isValidBoxSizing(studioState.settings.boxTemplate, generated.dimensions);
  const pages = valid ? generated.pages : [];
  const preview = $("box-editor-preview");
  if (preview) {
    preview.innerHTML = pages.length
      ? scopePreviewSvgIds(pages.join(""), "box-editor-")
      : `<p class="hint box-preview-empty">This target does not fit on the supported ${generated.dimensions.paperLabel} template. Reduce the card count to ${generated.dimensions.maxCards} or less.</p>`;
    applyBoxPreviewZoom({ preserveCenter: false });
  }
  if (boxPreviewViewMode === "3d") {
    renderBox3dPreview();
  }
  if ($("box-editor-pages")) {
    $("box-editor-pages").textContent = pages.length
      ? `${pages.length} ${generated.dimensions.paperLabel} ${generated.dimensions.page.orientation} page${pages.length === 1 ? "" : "s"}`
      : "Template too large";
  }
  ["box-dl-pdf", "box-dl-svg", "box-dl-png"].forEach(id => {
    if ($(id)) $(id).disabled = !pages.length;
  });
  syncBoxMoveStampsButtons(pages.length > 0);
}

function openBoxCustomizer() {
  const modal = $("box-editor");
  if (!modal || $("box-customize-btn")?.disabled) return;
  studioState.settings = readSettings();
  const generated = createBoxTemplatePages(
    studioState.settings.cardSize,
    studioState.settings.cardOrientation,
    studioState.settings.boxTemplate
  );
  if (!studioState.settings.boxTemplateEnabled
    || !isValidBoxSizing(studioState.settings.boxTemplate, generated.dimensions)) return;
  syncBoxAppearanceControls(studioState.settings.boxTemplate);
  boxEditorPreviousFocus = document.activeElement;
  boxEditorEntrySnapshot = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
  boxMoveStampsMode = false;
  boxPreviewViewMode = "dieline";
  boxPreviewZoom = 1;
  switchBoxEditorTab("bg");
  const scroller = document.querySelector("#box-editor-controls .pv-editor-scroll");
  if (scroller) scroller.scrollTop = 0;
  modal.hidden = false;
  setBoxPreviewView("dieline");
  syncColorHexFields($("box-editor-controls"));
  $("box-editor-close")?.focus();
}

function closeBoxCustomizer() {
  const modal = $("box-editor");
  if (!modal) return;
  modal.hidden = true;
  boxMoveStampsMode = false;
  boxStampDragState = null;
  box3dDragState = null;
  boxEditorEntrySnapshot = null;
  $("box-editor-preview")?.replaceChildren();
  $("box-3d-stage")?.replaceChildren();
  if (boxEditorPreviousFocus?.isConnected) boxEditorPreviousFocus.focus();
}

function cancelBoxCustomizer() {
  if (boxEditorEntrySnapshot) {
    const current = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
    if (JSON.stringify(current) !== JSON.stringify(boxEditorEntrySnapshot)) {
      studioState.settings.boxTemplate = boxEditorEntrySnapshot;
      syncBoxAppearanceControls(boxEditorEntrySnapshot);
      renderBoxStampsEditor();
      render();
      message("Cancelled box customisation.");
    }
  }
  closeBoxCustomizer();
}

function applyBoxCustomizer() {
  boxEditorEntrySnapshot = null;
  recordDiscrete("customize box");
  render();
  closeBoxCustomizer();
}

function updatePreviewZoom(value) {
  previewZoom = Math.max(.5, Math.min(2, Math.round(value * 10) / 10));
  const desk = $("canvas-desk") || $("stage");
  if (!desk) return;
  const deskStyle = getComputedStyle(desk);
  const availableWidth = desk.clientWidth
    - Number.parseFloat(deskStyle.paddingLeft || "0")
    - Number.parseFloat(deskStyle.paddingRight || "0");
  if (availableWidth > 0) {
    const width = Math.min(availableWidth, 740) * previewZoom;
    $("sheets").style.width = `${width}px`;
    $("sheets").style.setProperty("--preview-sheet-width", `${width}px`);
  }
  $("zoom-value").textContent = `${Math.round(previewZoom * 100)}%`;
}

function getActiveExportTarget() {
  return {
    sheets: [...document.querySelectorAll("#sheets .sheet")],
    W: currentLayout.W,
    H: currentLayout.H,
    filename: "ticket-cards.pdf"
  };
}

function getZipExportSpec() {
  const sheetSize = $("csize")?.value || "ticket";
  const zipMode = $("export-zip-size")?.value || "current";
  const targetSize = zipMode === "pvc_ntag213" ? "pvc_ntag213" : sheetSize;
  const orientation = $("corient")?.value || "portrait";
  const base = SIZES[targetSize] || SIZES.ticket;
  const visiting = isVisitingSize(targetSize);
  const physW = visiting ? (orientation === "portrait" ? Math.min(base[0], base[1]) : Math.max(base[0], base[1])) : base[0];
  const physH = visiting ? (orientation === "portrait" ? Math.max(base[0], base[1]) : Math.min(base[0], base[1])) : base[1];
  const bleedMm = Math.max(0, Math.min(6, Number($("export-zip-bleed")?.value ?? 0) || 0));
  const includeBacks = $("export-zip-backs") ? Boolean($("export-zip-backs").checked) : true;
  const lockTicketRatio = $("export-zip-lock-ratio") ? Boolean($("export-zip-lock-ratio").checked) : Boolean(studioState.settings?.lockTicketRatio);
  const totalMmW = physW + 2 * bleedMm;
  const totalMmH = physH + 2 * bleedMm;
  const pxW = Math.round(totalMmW / 25.4 * 300);
  const pxH = Math.round(totalMmH / 25.4 * 300);
  return { targetSize, orientation, physW, physH, totalMmW, totalMmH, bleedMm, includeBacks, lockTicketRatio, pxW, pxH };
}

function syncZipExportSummary() {
  const el = $("export-zip-summary");
  if (!el) return;
  const spec = getZipExportSpec();
  const bleedTxt = spec.bleedMm > 0 ? `incl. +${spec.bleedMm} mm bleed` : "exact cut size, no border";
  const ratioTxt = spec.lockTicketRatio ? " · square Ticket ratio" : "";
  el.textContent = `${spec.pxW} × ${spec.pxH} px · ${spec.totalMmW.toFixed(1)} × ${spec.totalMmH.toFixed(1)} mm @ 300 dpi (${bleedTxt}${ratioTxt})`;
}

function cardNeedsPhotoRefresh(card, force = false) {
  if (!card) return false;
  const img = String(card.img || "").trim();
  const imgUrl = String(card.imgUrl || "").trim();
  if (img.startsWith("http://") || img.startsWith("https://")) return true;
  if (!img && (imgUrl.startsWith("http://") || imgUrl.startsWith("https://"))) return true;
  if (card.corsLimited && imgUrl.startsWith("http")) return true;
  if (force && (imgUrl.startsWith("http") || String(card.title || "").trim())) return true;
  return false;
}

async function refreshCardPhotos({ indices = null, quietIfNone = false, repairBroken = true, forceRequeryIfDead = false } = {}) {
  const targetIndices = Array.isArray(indices)
    ? indices.filter(i => i >= 0 && i < studioState.count)
    : Array.from({ length: studioState.count }, (_, i) => i);

  const candidates = targetIndices
    .map(idx => {
      const c = studioState.cards[idx];
      const rawUrl = String((String(c?.img || "").startsWith("http") ? c.img : c?.imgUrl) || "").trim();
      return { idx, card: c, rawUrl };
    })
    .filter(item => cardNeedsPhotoRefresh(item.card, Boolean(indices && repairBroken)));

  if (!candidates.length) {
    if (!quietIfNone) message("All card photos are already cached locally.");
    return { fixedCount: 0, repairedCount: 0, unresolvedCount: 0 };
  }

  if (!quietIfNone) message(`Refreshing & caching ${candidates.length} remote card photo${candidates.length === 1 ? "" : "s"}…`);

  const urls = [...new Set(candidates.map(item => item.rawUrl).filter(u => /^https?:\/\//i.test(u)))];
  const { cached } = await fetchServerCachedImageMap(urls);

  let fixedCount = 0;
  let repairedCount = 0;
  let unresolvedCount = 0;

  for (const { idx, card, rawUrl } of candidates) {
    let nextData = rawUrl && cached.has(rawUrl) ? cached.get(rawUrl) : null;

    if (!nextData && rawUrl && /^https?:\/\//i.test(rawUrl)) {
      try {
        const direct = await processImageUrl(rawUrl);
        if (direct && String(direct.img || "").startsWith("data:") && !direct.corsLimited) {
          nextData = direct;
        }
      } catch {
        // Fallback to provider re-query below if repairBroken is enabled
      }
    }

    if (!nextData && (repairBroken || forceRequeryIfDead) && String(card.title || "").trim()) {
      try {
        const q = String(card.title).trim();
        const searchRes = card.kind === "album"
          ? await searchOnlineAlbums(q, { provider: "itunes" })
          : await searchOnlineBands(q, { provider: "theaudiodb" });
        const freshUrl = String(searchRes?.results?.find(r => r?.photoUrl)?.photoUrl || "").trim();
        if (freshUrl && (freshUrl !== rawUrl || forceRequeryIfDead)) {
          const freshMap = await fetchServerCachedImageMap([freshUrl]);
          nextData = freshMap.cached.get(freshUrl) || null;
          if (!nextData) {
            try {
              const loaded = await processImageUrl(freshUrl);
              if (loaded?.img) nextData = loaded;
            } catch {
              // ignore
            }
          }
          if (nextData) repairedCount++;
        }
      } catch {
        // ignore provider errors during photo repair
      }
    }

    if (nextData) {
      const cur = studioState.cards[idx];
      if (!cur) continue;
      const keepAccent = cur.autoAccent === false && !Number.isFinite(nextData.h);
      const patch = {
        img: nextData.img,
        imgUrl: nextData.imgUrl || rawUrl,
        iw: nextData.iw,
        ih: nextData.ih,
        corsLimited: Boolean(nextData.corsLimited),
        ...(!keepAccent && Number.isFinite(nextData.h) ? { h: nextData.h, s: nextData.s } : {})
      };
      updateCard(idx, patch);
      fixedCount++;
    } else if (rawUrl && /^https?:\/\//i.test(rawUrl)) {
      unresolvedCount++;
    }
  }

  if (fixedCount > 0) {
    if (!quietIfNone && !batchImportInProgress) recordDiscrete("refresh card images");
    buildRows();
    render();
  }

  if (!quietIfNone) {
    const repairNote = repairedCount > 0 ? ` (${repairedCount} repaired from fresh AudioDB links)` : "";
    const warnNote = unresolvedCount > 0 ? ` ${unresolvedCount} could not be loaded.` : "";
    message(`Refreshed ${fixedCount} card image${fixedCount === 1 ? "" : "s"}${repairNote}.${warnNote}`);
  }
  return { fixedCount, repairedCount, unresolvedCount };
}

async function runCardPrinterZipExport() {
  await refreshCardPhotos({ quietIfNone: true, repairBroken: true });
  const spec = getZipExportSpec();
  const zipLayout = computeLayout($("paper")?.value || "a4", spec.targetSize, spec.orientation);
  const cfg = renderConfig(true, false);
  await exportCardPrinterZip({
    cards: studioState.cards,
    count: studioState.count,
    cfg,
    layout: zipLayout,
    cardSize: spec.targetSize,
    orientation: spec.orientation,
    pageThemes: studioState.pageThemes,
    themes: THEMES,
    bleedMm: spec.bleedMm,
    includeBacks: spec.includeBacks,
    lockTicketRatio: spec.lockTicketRatio,
    filename: "Card_Print_Images.zip",
    onStatus: message
  });
}

function downloadCardSvg() {
  const built = buildDesktopSingleExportDoc(previewIndex, "front", "pv-export-size");
  if (!built) return;
  const suffix = built.targetSize === "pvc_ntag213" ? "-nfc" : "";
  triggerDownload(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${built.doc.svg}`], { type: "image/svg+xml" }), `${cardExportSlug(previewIndex)}${suffix}.svg`);
}

function bindEvents() {
  $("count").addEventListener("change", event => setCount(event.target.value));
  $("crad").addEventListener("change", scheduleRender);
  $("page-select")?.addEventListener("change", event => {
    studioState.activePage = +event.target.value;
    $("page-theme").value = studioState.pageThemes[studioState.activePage] || "";
    $("page-count-label").textContent = `Page ${studioState.activePage + 1} of ${event.target.options.length}`;
    markActiveSheetClass(studioState.activePage);
    if (historyReady) history.refresh(captureSnapshot());
    scrollStageToPage(studioState.activePage);
  });
  $("stage")?.addEventListener("scroll", scheduleStagePageSync, { passive: true });
  $("canvas-desk")?.addEventListener("scroll", scheduleStagePageSync, { passive: true });
  window.addEventListener("scroll", scheduleStagePageSync, { passive: true });
  ["wheel", "touchstart", "pointerdown"].forEach(evtName => {
    $("stage")?.addEventListener(evtName, clearProgrammaticScrollGuard, { passive: true });
    $("canvas-desk")?.addEventListener(evtName, clearProgrammaticScrollGuard, { passive: true });
  });
  $("page-theme")?.addEventListener("change", event => {
    studioState.pageThemes = studioState.pageThemes.map((theme, page) =>
      page === studioState.activePage ? event.target.value : theme
    );
    recordDiscrete("change page theme");
    scheduleRender();
  });
  $("duplicate-page")?.addEventListener("click", () => duplicateActivePage(currentLayout.PER));
  $("delete-page")?.addEventListener("click", () => deleteActivePage(currentLayout.PER));
  $("pages-duplicate-btn")?.addEventListener("click", () => duplicateActivePage(currentLayout.PER));
  $("pages-delete-btn")?.addEventListener("click", () => deleteActivePage(currentLayout.PER));
  $("prev-page-btn")?.addEventListener("click", () => {
    if (studioState.activePage <= 0) return;
    studioState.activePage--;
    syncPageTools(Math.max(1, Math.ceil(studioState.count / (currentLayout?.PER || 9))));
    scrollStageToPage(studioState.activePage);
  });
  $("next-page-btn")?.addEventListener("click", () => {
    const pageCount = Math.max(1, Math.ceil(studioState.count / (currentLayout?.PER || 9)));
    if (studioState.activePage >= pageCount - 1) return;
    studioState.activePage++;
    syncPageTools(pageCount);
    scrollStageToPage(studioState.activePage);
  });
  $("add-card-btn")?.addEventListener("click", () => {
    if (studioState.count >= MAX_CARDS) {
      message(`Maximum ${MAX_CARDS} cards reached.`);
      return;
    }
    setCount(studioState.count + 1);
    selectCard(studioState.count - 1, true, true);
  });
  $("rows").addEventListener("click", event => {
    if (event.target.closest("[data-action='clear-search']")) {
      clearCardSearch(true);
      return;
    }
    const row = event.target.closest(".row");
    if (row) {
      const multiMode = (event.ctrlKey || event.metaKey) ? "toggle" : (event.shiftKey ? "range" : "single");
      selectCard(+row.dataset.index, false, true, { multiMode });
    }
  });
  $("card-search")?.addEventListener("input", event => {
    cardSearchQuery = event.target.value;
    const clearBtn = $("card-search-clear");
    if (clearBtn) clearBtn.hidden = !cardSearchQuery.length;
    debouncedCardSearch();
  });
  $("card-search")?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (cardSearchQuery || event.target.value) {
        event.preventDefault();
        event.stopPropagation();
        clearCardSearch(true);
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      debouncedCardSearch.flush();
      const firstMatch = filterCardIndices(studioState.cards, studioState.count, cardSearchQuery).matchedIndices[0];
      if (firstMatch !== undefined) selectCard(firstMatch, true, true);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      debouncedCardSearch.flush();
      const firstVisibleBtn = $("rows")?.querySelector(".row:not([hidden]) [data-action='select-card']");
      firstVisibleBtn?.focus();
    }
  });
  $("card-search-clear")?.addEventListener("click", () => clearCardSearch(true));
  document.querySelectorAll("[data-live]").forEach(input => input.addEventListener("input", scheduleRender));
  bindContinuousHistory($("box-target-cards"), "change target box deck count", "box:target-cards");
  bindContinuousHistory($("box-custom-depth"), "change measured stack height", "box:custom-depth");
  $("box-thickness-preset")?.addEventListener("change", () => {
    const next = readBoxTemplateSettings();
    syncBoxAppearanceControls(next);
    recordDiscrete("change box card thickness preset");
    render();
  });
  const handleBoxStyleChange = sourceEl => {
    const chosen = sourceEl?.value || "tuck";
    if ($("box-style")) $("box-style").value = chosen;
    if ($("box-modal-style")) $("box-modal-style").value = chosen;
    const current = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
    studioState.settings.boxTemplate = normalizeBoxTemplateSettings({ ...current, boxStyle: chosen });
    recordDiscrete(`switch box style to ${chosen}`);
    render();
  };
  $("box-style")?.addEventListener("change", () => handleBoxStyleChange($("box-style")));
  $("box-modal-style")?.addEventListener("change", () => handleBoxStyleChange($("box-modal-style")));
  $("box-use-gradient")?.addEventListener("change", () => {
    syncBoxAppearanceControls(readBoxTemplateSettings());
    recordDiscrete("toggle box panel gradients");
    scheduleRender();
  });
  $("box-same-colors")?.addEventListener("change", () => {
    enableLinkedBoxColors();
    render();
    recordDiscrete("toggle shared box colours");
  });
  $("box-front-color")?.addEventListener("input", event => {
    if (!$("box-same-colors")?.checked || !$("box-back-color")) return;
    $("box-back-color").value = event.target.value;
    syncColorHexFields($("box-back-color").parentElement?.parentElement || document);
  });
  $("box-gradient-angle")?.addEventListener("input", event => {
    if ($("box-gradient-angle-value")) $("box-gradient-angle-value").textContent = `${event.target.value}°`;
  });
  $("box-gradient-spread")?.addEventListener("input", event => {
    if ($("box-gradient-spread-value")) $("box-gradient-spread-value").textContent = `${event.target.value}%`;
  });
  ["front", "back"].forEach(panel => {
    const bar = $(`box-${panel}-gradient-slider`);
    bindGradientSliderBar(bar, {
      getModel: () => ensureBoxGradientDraft()[panel],
      setActiveIndex: index => { boxActiveGradientStops[panel] = index; },
      blendColors: blendHex,
      onSelect: () => renderBoxGradientSlider(panel),
      onChange: ({ action, rebuildSwatches, index }) => {
        if (action === "add") {
          const model = ensureBoxGradientDraft()[panel];
          syncLinkedBoxGradientStops(panel, action, index, model.stops[index]);
        }
        renderBoxGradientSlider(panel, { rebuildSwatches });
        scheduleRender();
        if (action === "add") recordDiscrete(`add ${panel} box gradient stop`);
        else recordContinuous(`adjust ${panel} box gradient`, `setting:box-${panel}-gradient-slider:${action === "midpoint" ? index : "position"}`);
      },
      onCommit: ({ action, index }) => {
        if (action !== "add") {
          finishContinuous(`adjust ${panel} box gradient`, `setting:box-${panel}-gradient-slider:${action === "midpoint" ? index : "position"}`);
        }
      }
    });
    $(`box-${panel}-gradient-stops`)?.addEventListener("input", event => {
      const input = event.target.closest?.("input[data-box-gradient-stop]");
      if (!input) return;
      const index = Number(input.dataset.stopIndex);
      const model = ensureBoxGradientDraft()[panel];
      if (!/^#[\da-f]{6}$/i.test(input.value) || !model.stops[index]) return;
      model.stops[index] = input.value.toLowerCase();
      syncLinkedBoxGradientStops(panel, "color", index, model.stops[index]);
      renderBoxGradientSlider(panel);
      scheduleRender();
      recordContinuous(`change ${panel} box gradient stop`, `setting:box-${panel}-gradient-stop:${index}`);
    });
    $(`box-${panel}-gradient-stops`)?.addEventListener("change", event => {
      const input = event.target.closest?.("input[data-box-gradient-stop]");
      if (!input) return;
      finishContinuous(`change ${panel} box gradient stop`, `setting:box-${panel}-gradient-stop:${input.dataset.stopIndex}`);
    });
    $(`box-${panel}-gradient-add`)?.addEventListener("click", () => {
      const model = ensureBoxGradientDraft()[panel];
      if (model.stops.length >= 4) return;
      const insertAfter = Math.max(0, Math.min(model.stops.length - 2, boxActiveGradientStops[panel]));
      const color = blendHex(model.stops[insertAfter], model.stops[insertAfter + 1], 0.5);
      const offset = Math.round((model.offsets[insertAfter] + model.offsets[insertAfter + 1]) / 2);
      model.stops.splice(insertAfter + 1, 0, color);
      model.offsets.splice(insertAfter + 1, 0, offset);
      syncLinkedBoxGradientStops(panel, "add", insertAfter + 1, color);
      boxActiveGradientStops[panel] = insertAfter + 1;
      renderBoxGradientSlider(panel, { rebuildSwatches: true });
      render();
      recordDiscrete(`add ${panel} box gradient stop`);
    });
    $(`box-${panel}-gradient-remove`)?.addEventListener("click", () => {
      const model = ensureBoxGradientDraft()[panel];
      if (model.stops.length <= 2) return;
      const index = Math.max(0, Math.min(model.stops.length - 1, boxActiveGradientStops[panel]));
      model.stops.splice(index, 1);
      model.offsets.splice(index, 1);
      syncLinkedBoxGradientStops(panel, "remove", index);
      boxActiveGradientStops[panel] = Math.max(0, Math.min(model.stops.length - 1, index));
      renderBoxGradientSlider(panel, { rebuildSwatches: true });
      render();
      recordDiscrete(`remove ${panel} box gradient stop`);
    });
  });
  $("box-gradient-mode")?.addEventListener("change", () => {
    renderBoxGradientSlider("front");
    renderBoxGradientSlider("back");
  });
  $("box-paper-pattern-opacity")?.addEventListener("input", event => {
    if ($("box-paper-pattern-opacity-value")) $("box-paper-pattern-opacity-value").textContent = `${event.target.value}%`;
  });
  ["marks", "bleed", "lock-ticket-ratio", "card-back", "nfc", "punch", "tpl", "box-template", "box-color-lids", "box-bleed-enabled", "box-text-font", "box-gradient-mode", "box-paper-pattern", "regmarks", "sauto", "corner-hw", "design-badge", "design-badge-washed", "design-tear", "design-notches", "design-filter", "design-center", "design-halftone", "nfc-platform", "grad-mode", "sfont", "paper-pattern", "paper-pattern-color-mode"].forEach(id => $(id)?.addEventListener("change", () => {
    syncCardVisualPickers("doc");
    scheduleRender();
  }));
  $("box-text-scale")?.addEventListener("input", event => {
    if ($("box-text-scale-value")) $("box-text-scale-value").textContent = `${event.target.value}%`;
  });
  $("paper-pattern-opacity")?.addEventListener("input", event => {
    if ($("paper-pattern-opacity-val")) $("paper-pattern-opacity-val").textContent = `${event.target.value}%`;
    scheduleRender();
  });
  $("paper-pattern-scale")?.addEventListener("input", event => {
    if ($("paper-pattern-scale-val")) $("paper-pattern-scale-val").textContent = `${event.target.value}%`;
    scheduleRender();
  });
  $("paper-pattern-color")?.addEventListener("input", () => {
    if ($("paper-pattern-color-mode")) $("paper-pattern-color-mode").value = "custom";
    syncCardVisualPickers("doc");
    scheduleRender();
  });
  if ($("paper-pattern-color")) bindContinuousHistory($("paper-pattern-color"), "change paper pattern colour", "doc:paper-pattern-color");
  mountWashSwatches("doc-pattern", {
    resetLabel: "Auto",
    resetTitle: "Use auto-contrast pattern colour",
    onPick: hex => {
      if ($("paper-pattern-color-mode")) $("paper-pattern-color-mode").value = "custom";
      if ($("paper-pattern-color")) $("paper-pattern-color").value = hex;
      syncCardVisualPickers("doc");
      readSettings();
      recordDiscrete("change sheet pattern colour");
      render();
    },
    onRainbow: () => {
      if ($("paper-pattern-color-mode")) $("paper-pattern-color-mode").value = "rainbow";
      syncCardVisualPickers("doc");
      readSettings();
      recordDiscrete("set sheet pattern colour to rainbow");
      render();
    },
    onMatchInk: () => {
      if ($("paper-pattern-color-mode")) $("paper-pattern-color-mode").value = "auto";
      syncCardVisualPickers("doc");
      readSettings();
      recordDiscrete("set sheet pattern colour to auto");
      render();
    }
  });
  $("paper-pattern-seed-btn")?.addEventListener("click", () => {
    studioState.paperPatternSeed = nextPatternSeed(studioState.paperPatternSeed);
    readSettings();
    recordDiscrete("randomise shared pattern seed");
    render();
  });
  $("card-back")?.addEventListener("change", () => {
    syncCardBackControls();
    if ($("card-back")?.checked) pendingSheetJumpSelector = "svg.sheet-back";
  });
  $("box-template")?.addEventListener("change", () => {
    if ($("box-template")?.checked) pendingSheetJumpSelector = "svg.box-template-page";
  });
  const attachDrawerSheetJump = (drawerId, selector) => {
    $(drawerId)?.addEventListener("click", event => {
      if (event.target.closest("button, a, input, select, textarea, label")) return;
      jumpToSheetSelector(selector);
    });
  };
  attachDrawerSheetJump("settings-sec-card-back", "svg.sheet-back");
  attachDrawerSheetJump("settings-sec-box", "svg.box-template-page");
  $("card-back-use-base-color")?.addEventListener("change", () => {
    if ($("card-back-bg-mode")) $("card-back-bg-mode").value = "theme";
    if (pvbEditScope === "card") commitPvbCardOverrides();
    syncCardBackControls();
    scheduleRender();
  });
  $("card-back-edit-btn")?.addEventListener("click", () => {
    const layout = currentLayout || layoutFromControls();
    const slotIdx = (studioState.activePage || 0) * Math.max(1, layout.PER);
    openBackPreview(slotIdx);
  });
  $("box-customize-btn")?.addEventListener("click", openBoxCustomizer);
  $("export-box-edit-btn")?.addEventListener("click", openBoxCustomizer);
  $("export-box-pdf-btn")?.addEventListener("click", () => exportBoxPagesOnly("pdf"));
  $("export-box-svg-btn")?.addEventListener("click", () => exportBoxPagesOnly("svg"));
  $("box-dl-pdf")?.addEventListener("click", () => exportBoxPagesOnly("pdf"));
  $("box-dl-svg")?.addEventListener("click", () => exportBoxPagesOnly("svg"));
  $("box-dl-png")?.addEventListener("click", () => exportBoxPagesOnly("png"));
  $("box-match-deck-btn")?.addEventListener("click", () => {
    const input = $("box-target-cards");
    if (!input) return;
    const maxAllowed = Number(input.max) || 500;
    input.value = String(Math.max(1, Math.min(maxAllowed, studioState.count)));
    recordDiscrete("match box deck count to sheet");
    render();
  });
  $("box-jump-btn")?.addEventListener("click", () => {
    if (!jumpToSheetSelector("svg.box-template-page")) {
      message("Enable Deck Box & Packaging to view it on the canvas.");
    }
  });
  $("box-match-sheet-theme")?.addEventListener("click", matchBoxToSheetTheme);
  $("box-editor-reset")?.addEventListener("click", resetBoxDesign);
  $("box-use-sheet-title")?.addEventListener("click", () => {
    const titleVal = ($("sheet-title")?.value || "").trim() || "Collector Deck";
    const sizeName = $("csize")?.selectedOptions?.[0]?.textContent?.split(" (")[0] || "Card";
    if ($("box-front-title")) $("box-front-title").value = titleVal;
    if ($("box-front-subtitle") && !$("box-front-subtitle").value.trim()) {
      $("box-front-subtitle").value = `${studioState.count} ${sizeName} Cards`;
    }
    if ($("box-spine-text") && !$("box-spine-text").value.trim()) {
      $("box-spine-text").value = `${titleVal} · ${studioState.count}`;
    }
    recordDiscrete("use sheet title for box");
    render();
  });
  $("box-view-dieline")?.addEventListener("click", () => setBoxPreviewView("dieline"));
  $("box-view-3d")?.addEventListener("click", () => setBoxPreviewView("3d"));
  document.querySelectorAll("[data-box-angle]").forEach(btn => {
    btn.addEventListener("click", () => {
      const presets = {
        iso: { rx: -18, ry: -28 },
        front: { rx: 0, ry: 0 },
        spine: { rx: 0, ry: 90 },
        back: { rx: 0, ry: 180 },
        top: { rx: -85, ry: 0 }
      };
      const preset = presets[btn.dataset.boxAngle];
      if (!preset) return;
      box3dRotation = { ...preset };
      updateBox3dTransform();
    });
  });
  const toggleBoxMoveStamps = () => {
    if (!studioState.settings.boxTemplate.appearance.stamps.length) return;
    if (boxPreviewViewMode === "3d") setBoxPreviewView("dieline");
    boxMoveStampsMode = !boxMoveStampsMode;
    refreshBoxCustomizerPreview();
  };
  $("box-move-stamps")?.addEventListener("click", toggleBoxMoveStamps);
  $("box-stamps-move-btn")?.addEventListener("click", toggleBoxMoveStamps);
  $("box-zoom-in")?.addEventListener("click", () => setBoxPreviewZoom(boxPreviewZoom + 0.25));
  $("box-zoom-out")?.addEventListener("click", () => setBoxPreviewZoom(boxPreviewZoom - 0.25));
  $("box-zoom-reset")?.addEventListener("click", () => setBoxPreviewZoom(1));
  $("box-editor-preview")?.addEventListener("wheel", event => {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.15 : 0.87;
    setBoxPreviewZoom(boxPreviewZoom * factor);
  }, { passive: false });
  $("pv-view-2d")?.addEventListener("click", () => setPvPreviewView("2d"));
  $("pv-view-3d")?.addEventListener("click", () => setPvPreviewView("3d"));
  document.querySelectorAll("[data-pv-angle]").forEach(btn => {
    btn.addEventListener("click", () => {
      const presets = {
        iso: { rx: -10, ry: -24 },
        front: { rx: 0, ry: 0 },
        back: { rx: 0, ry: 180 }
      };
      const preset = presets[btn.dataset.pvAngle];
      if (!preset) return;
      pv3dRotation = { ...preset };
      updatePv3dTransform();
    });
  });
  $("pv-3d-flip-btn")?.addEventListener("click", () => {
    pv3dRotation = { rx: pv3dRotation.rx, ry: pv3dRotation.ry + 180 };
    updatePv3dTransform();
  });
  $("pvb-view-2d")?.addEventListener("click", () => setPvbPreviewView("2d"));
  $("pvb-view-3d")?.addEventListener("click", () => setPvbPreviewView("3d"));
  document.querySelectorAll("[data-pvb-angle]").forEach(btn => {
    btn.addEventListener("click", () => {
      const presets = {
        iso: { rx: -10, ry: 156 },
        back: { rx: 0, ry: 180 },
        front: { rx: 0, ry: 0 }
      };
      const preset = presets[btn.dataset.pvbAngle];
      if (!preset) return;
      pvb3dRotation = { ...preset };
      updatePvb3dTransform();
    });
  });
  $("pvb-3d-flip-btn")?.addEventListener("click", () => {
    pvb3dRotation = { rx: pvb3dRotation.rx, ry: pvb3dRotation.ry + 180 };
    updatePvb3dTransform();
  });
  $("pvb-scope-sheet")?.addEventListener("click", () => setPvbEditScope("sheet"));
  $("pvb-scope-card")?.addEventListener("click", () => setPvbEditScope("card"));
  $("pvb-card-back-reset")?.addEventListener("click", () => {
    if (pvbEditScope === "card") resetBackSettings();
    else {
      const cur = studioState.cards[pvbSlotIndex];
      if (cur && "back" in cur) {
        const nextCard = { ...cur };
        delete nextCard.back;
        cardIds.set(nextCard, cardIdentity(cur));
        studioState.cards = studioState.cards.map((item, idx) => idx === pvbSlotIndex ? nextCard : item);
        recordDiscrete(`reset card #${pvbSlotIndex + 1} back to sheet`);
        buildRows();
        render();
        syncPvbScopeUi();
        refreshBackPreview();
      }
    }
  });
  ["csize", "corient", "vc-badge"].forEach(id => $(id)?.addEventListener("change", () => {
    syncCardBackControls();
    scheduleRender();
  }));
  $("card-kind")?.addEventListener("change", () => {
    studioState.settings.cardKind = $("card-kind")?.value || "ticket";
    buildRows();
    syncInspector();
    if (!$("pv")?.hidden) syncPreviewControls();
    recordDiscrete("change global card format");
    render();
  });
  $("apply-card-kind-all")?.addEventListener("click", () => {
    const nextKind = $("card-kind")?.value || "ticket";
    studioState.settings.cardKind = nextKind;
    studioState.cards = studioState.cards.map(c => {
      if (!c || c.kind === "visiting") return c;
      if (!("kind" in c)) return c;
      const { kind: _k, ...rest } = c;
      const clean = { ...rest };
      cardIds.set(clean, cardIdentity(c));
      return clean;
    });
    recordDiscrete(`apply ${nextKind} format to all cards`);
    buildRows();
    syncInspector();
    if (!$("pv")?.hidden) syncPreviewControls();
    render();
    const label = nextKind === "memory" ? "Memory Card (Polaroid)" : (nextKind === "album" ? "Album Card" : "Music Ticket");
    message(`Applied ${label} format to all ${studioState.count} cards.`);
    showUndoToast(`Applied ${label} format to all cards.`);
  });
  ["card-back-bg-mode", "card-back-grad-mode", "card-back-paper-pattern", "card-back-paper-color-mode", "card-back-border-style", "card-back-border-mode", "card-back-logo-mode", "card-back-stamp-shape", "card-back-stamp-fill", "card-back-stamp-wash-mode"].forEach(id => {
    $(id)?.addEventListener("change", () => {
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncCardBackControls();
      scheduleRender();
    });
  });
  ["card-back-bg-color", "card-back-grad-angle", "card-back-grad-spread", "card-back-paper-opacity", "card-back-paper-scale", "card-back-paper-color", "card-back-border-color", "card-back-logo-color", "card-back-stamp-text", "card-back-stamp-year", "card-back-stamp-scale", "card-back-stamp-rotation", "card-back-stamp-wear", "card-back-stamp-opacity", "card-back-stamp-wash-level", "card-back-stamp-wash-color"].forEach(id => {
    $(id)?.addEventListener("input", () => {
      if (id === "card-back-stamp-wash-color" && $("card-back-stamp-wash-mode")) {
        $("card-back-stamp-wash-mode").value = "custom";
      }
      if (id === "card-back-paper-color" && $("card-back-paper-color-mode")) {
        $("card-back-paper-color-mode").value = "custom";
      }
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncCardBackControls();
      scheduleRender();
    });
  });
  mountWashSwatches("back-pattern", {
    resetLabel: "Auto",
    resetTitle: "Use auto-contrast back pattern colour",
    onPick: hex => {
      if ($("card-back-paper-color-mode")) $("card-back-paper-color-mode").value = "custom";
      if ($("card-back-paper-color")) $("card-back-paper-color").value = hex;
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncCardBackControls();
      recordDiscrete("change card back pattern colour");
      render();
      refreshBackPreview();
    },
    onRainbow: () => {
      if ($("card-back-paper-color-mode")) $("card-back-paper-color-mode").value = "rainbow";
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncCardBackControls();
      recordDiscrete("set card back pattern colour to rainbow");
      render();
      refreshBackPreview();
    },
    onMatchInk: () => {
      if ($("card-back-paper-color-mode")) $("card-back-paper-color-mode").value = "auto";
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncCardBackControls();
      recordDiscrete("set card back pattern colour to auto");
      render();
      refreshBackPreview();
    }
  });
  $("card-back-paper-seed-btn")?.addEventListener("click", () => {
    if (pvbEditScope === "card") {
      const curSeed = pvbSeedCardDraft || studioState.cards[pvbSlotIndex]?.back?.cardBackPaperPatternSeed || studioState.cardBackPaperPatternSeed || 202;
      pvbSeedCardDraft = nextPatternSeed(curSeed);
      commitPvbCardOverrides();
    } else {
      studioState.cardBackPaperPatternSeed = nextPatternSeed(studioState.cardBackPaperPatternSeed);
      readSettings();
    }
    syncCardBackControls();
    recordDiscrete("randomise card back pattern seed");
    render();
    refreshBackPreview();
  });
  mountWashSwatches("card-back", {
    onPick: hex => {
      if ($("card-back-stamp-wash-mode")) $("card-back-stamp-wash-mode").value = "custom";
      if ($("card-back-stamp-wash-color")) $("card-back-stamp-wash-color").value = hex;
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncCardBackControls();
      recordDiscrete("change card back wash colour");
      render();
    },
    onMatchInk: () => {
      if ($("card-back-stamp-wash-mode")) $("card-back-stamp-wash-mode").value = "same";
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncCardBackControls();
      recordDiscrete("match card back wash colour to ink");
      render();
    }
  });
  $("card-back-grad-bar")?.addEventListener("pointerdown", event => {
    const bar = $("card-back-grad-bar");
    const { stops, offsets } = ensureBackGradState();
    const midBtn = event.target.closest?.("[data-back-grad-mid]");
    const thumb = event.target.closest?.("[data-back-grad-thumb]");
    const rect = bar.getBoundingClientRect();

    if (midBtn) {
      const mIdx = Number(midBtn.dataset.backGradMid);
      const startLeft = offsets[mIdx];
      const startRight = offsets[mIdx + 1];
      const initialMid = (startLeft + startRight) / 2;
      const updateMid = clientX => {
        const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * 100)));
        const delta = pct - initialMid;
        studioState.cardBackGradStopOffsets[mIdx] = Math.max(0, Math.min(100, Math.round(startLeft + delta)));
        studioState.cardBackGradStopOffsets[mIdx + 1] = Math.max(0, Math.min(100, Math.round(startRight + delta)));
        if (pvbEditScope === "card") commitPvbCardOverrides();
        syncBackGradSliderBar({ rebuildStops: false });
        scheduleRender();
      };
      bar.setPointerCapture?.(event.pointerId);
      const onMove = ev => updateMid(ev.clientX);
      const onUp = () => {
        bar.removeEventListener("pointermove", onMove);
        bar.removeEventListener("pointerup", onUp);
        bar.removeEventListener("pointercancel", onUp);
        recordDiscrete("adjust card back gradient midpoint");
      };
      bar.addEventListener("pointermove", onMove);
      bar.addEventListener("pointerup", onUp);
      bar.addEventListener("pointercancel", onUp);
      return;
    }

    if (!thumb && stops.length < 4) {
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
      studioState.cardBackGradStops.splice(insertAt, 0, newHex);
      studioState.cardBackGradStopOffsets.splice(insertAt, 0, clickPct);
      pvbActiveGradStop = insertAt;
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncBackGradSliderBar({ rebuildStops: true });
      recordDiscrete("add card back gradient colour");
      render();
      return;
    }

    let idx = thumb ? Number(thumb.dataset.backGradThumb) : 0;
    if (!thumb) {
      const clickPct = Math.max(0, Math.min(100, Math.round(((event.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
      let bestDist = Infinity;
      offsets.forEach((p, i) => {
        const d = Math.abs(p - clickPct);
        if (d < bestDist) { bestDist = d; idx = i; }
      });
    }
    pvbActiveGradStop = idx;
    const updatePos = clientX => {
      const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * 100)));
      studioState.cardBackGradStopOffsets[idx] = pct;
      if (pvbEditScope === "card") commitPvbCardOverrides();
      syncBackGradSliderBar({ rebuildStops: false });
      scheduleRender();
    };
    bar.setPointerCapture?.(event.pointerId);
    updatePos(event.clientX);
    const onMove = ev => updatePos(ev.clientX);
    const onUp = () => {
      bar.removeEventListener("pointermove", onMove);
      bar.removeEventListener("pointerup", onUp);
      bar.removeEventListener("pointercancel", onUp);
      recordDiscrete("adjust card back gradient stop");
    };
    bar.addEventListener("pointermove", onMove);
    bar.addEventListener("pointerup", onUp);
    bar.addEventListener("pointercancel", onUp);
  });
  $("card-back-grad-stops-row")?.addEventListener("input", event => {
    const input = event.target.closest?.("input[data-back-grad-stop]");
    if (!input) return;
    const idx = Number(input.dataset.backGradStop);
    ensureBackGradState();
    studioState.cardBackGradStops[idx] = toHex6(input.value, "#111111");
    pvbActiveGradStop = idx;
    if (pvbEditScope === "card") commitPvbCardOverrides();
    syncBackGradSliderBar({ rebuildStops: false });
    scheduleRender();
  });
  $("card-back-grad-add")?.addEventListener("click", () => {
    const { stops, offsets } = ensureBackGradState();
    if (stops.length >= 4) return;
    const mid = blendHex(stops[stops.length - 2] || stops[0], stops[stops.length - 1], 0.5);
    const newPct = Math.round(((offsets[offsets.length - 2] ?? 0) + (offsets[offsets.length - 1] ?? 100)) / 2);
    studioState.cardBackGradStops.splice(stops.length - 1, 0, mid);
    studioState.cardBackGradStopOffsets.splice(offsets.length - 1, 0, newPct);
    pvbActiveGradStop = studioState.cardBackGradStops.length - 2;
    if (pvbEditScope === "card") commitPvbCardOverrides();
    syncBackGradSliderBar({ rebuildStops: true });
    recordDiscrete("add card back gradient colour");
    render();
  });
  $("card-back-grad-remove")?.addEventListener("click", () => {
    const { stops } = ensureBackGradState();
    if (stops.length <= 2) return;
    const rmIdx = Math.max(0, Math.min(stops.length - 1, pvbActiveGradStop));
    studioState.cardBackGradStops.splice(rmIdx, 1);
    studioState.cardBackGradStopOffsets.splice(rmIdx, 1);
    pvbActiveGradStop = Math.max(0, Math.min(studioState.cardBackGradStops.length - 1, rmIdx));
    if (pvbEditScope === "card") commitPvbCardOverrides();
    syncBackGradSliderBar({ rebuildStops: true });
    recordDiscrete("remove card back gradient colour");
    render();
  });
  $("pvb-tabs")?.addEventListener("click", event => {
    const btn = event.target.closest?.("[data-pvb-tab]");
    if (btn) switchPvbTab(btn.dataset.pvbTab);
  });
  $("box-editor-tabs")?.addEventListener("click", event => {
    const btn = event.target.closest?.("[data-box-tab]");
    if (btn) switchBoxEditorTab(btn.dataset.boxTab);
  });
  $("box-editor-close")?.addEventListener("click", cancelBoxCustomizer);
  $("box-editor-cancel")?.addEventListener("click", cancelBoxCustomizer);
  $("box-editor-apply")?.addEventListener("click", applyBoxCustomizer);
  $("box-editor")?.addEventListener("click", event => {
    if (event.target === $("box-editor")) cancelBoxCustomizer();
  });
  $("pvbx")?.addEventListener("click", cancelBackPreview);
  $("pvb-cancel")?.addEventListener("click", cancelBackPreview);
  $("pvb-apply")?.addEventListener("click", applyBackPreview);
  $("pvb-reset")?.addEventListener("click", resetBackSettings);
  $("pvb")?.addEventListener("click", event => {
    if (event.target === $("pvb")) cancelBackPreview();
  });
  $("pvbsvg")?.addEventListener("click", () => {
    const built = buildDesktopSingleExportDoc(pvbSlotIndex, "back", "pvb-export-size");
    if (!built) return;
    triggerDownload(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${built.doc.svg}`], { type: "image/svg+xml" }), backExportFilename(pvbSlotIndex, "svg"));
  });
  $("pvbpng")?.addEventListener("click", async () => {
    try {
      const built = buildDesktopSingleExportDoc(pvbSlotIndex, "back", "pvb-export-size");
      if (!built) return;
      const { doc } = built;
      const canvas = await rasterizeSvg(doc.svg, doc.pxW, doc.pxH);
      await new Promise((resolve, reject) => canvas.toBlob(blob => {
        if (!blob) {
          reject(new Error("Canvas export failed."));
          return;
        }
        triggerDownload(blob, backExportFilename(pvbSlotIndex, "png"));
        resolve();
      }, "image/png"));
      message(`Saved back PNG (${doc.pxW}×${doc.pxH} px · ${doc.mmW.toFixed(1)}×${doc.mmH.toFixed(1)} mm @ 300 dpi, no border).`);
    } catch (error) { message("Card back PNG export failed: " + error.message); }
  });
  $("single-theme-select")?.addEventListener("change", event => {
    if (event.target.value) selectThemeKey(event.target.value);
  });
  $("grad-theme-select")?.addEventListener("change", event => {
    if (event.target.value) selectThemeKey(event.target.value);
  });
  $("grad-slider-bar")?.addEventListener("pointerdown", event => {
    const bar = $("grad-slider-bar");
    const themeKey = $("style")?.value || "cream";
    const theme = THEMES[themeKey] || THEMES.cream;
    const stops = resolveActiveThemeStops(theme, themeKey === "custom" ? CUSTOM : studioState.quickColors);
    if (!stops.length) return;
    const offsets = resolveEffectiveGradOffsets(stops.length);
    const midBtn = event.target.closest?.("[data-grad-mid]");
    const thumb = event.target.closest?.("[data-grad-thumb]");
    const rect = bar.getBoundingClientRect();

    if (midBtn) {
      const mIdx = Number(midBtn.dataset.gradMid);
      const startLeft = offsets[mIdx];
      const startRight = offsets[mIdx + 1];
      const initialMid = (startLeft + startRight) / 2;
      studioState.gradStopOffsets = offsets;
      const updateMid = clientX => {
        const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * 100)));
        const delta = pct - initialMid;
        studioState.gradStopOffsets[mIdx] = Math.max(0, Math.min(100, Math.round(startLeft + delta)));
        studioState.gradStopOffsets[mIdx + 1] = Math.max(0, Math.min(100, Math.round(startRight + delta)));
        syncGradSliderBar(stops);
        scheduleRender();
        recordContinuous("adjust gradient midpoint", "setting:grad-offset");
      };
      bar.setPointerCapture?.(event.pointerId);
      const onMove = ev => updateMid(ev.clientX);
      const onUp = () => {
        bar.removeEventListener("pointermove", onMove);
        bar.removeEventListener("pointerup", onUp);
        bar.removeEventListener("pointercancel", onUp);
        finishContinuous("adjust gradient midpoint", "setting:grad-offset");
      };
      bar.addEventListener("pointermove", onMove);
      bar.addEventListener("pointerup", onUp);
      bar.addEventListener("pointercancel", onUp);
      return;
    }

    if (!thumb && stops.length < 4) {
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
      const nextStops = stops.slice();
      const nextOffsets = offsets.slice();
      nextStops.splice(insertAt, 0, newHex);
      nextOffsets.splice(insertAt, 0, clickPct);
      activeGradientStopIndex = insertAt;
      studioState.gradStopOffsets = nextOffsets;
      if (themeKey === "custom") {
        studioState.settings = { ...studioState.settings, customTheme: { ...studioState.settings.customTheme, gradStops: nextStops } };
        Object.assign(CUSTOM, studioState.settings.customTheme);
        buildCustom();
      } else {
        studioState.quickColors = { ...(studioState.quickColors || {}), gradStops: nextStops };
      }
      syncQuickColorsControls({ rebuildStops: true });
      recordDiscrete("add gradient colour");
      render();
      return;
    }

    let idx = thumb ? Number(thumb.dataset.gradThumb) : 0;
    if (!thumb) {
      const clickPct = Math.max(0, Math.min(100, Math.round(((event.clientX - rect.left) / Math.max(1, rect.width)) * 100)));
      let bestDist = Infinity;
      offsets.forEach((p, i) => {
        const d = Math.abs(p - clickPct);
        if (d < bestDist) { bestDist = d; idx = i; }
      });
    }
    activeGradientStopIndex = idx;
    studioState.gradStopOffsets = offsets;
    syncGradSliderBar(stops);
    const updatePos = clientX => {
      const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * 100)));
      studioState.gradStopOffsets[idx] = pct;
      syncGradSliderBar(stops);
      scheduleRender();
      recordContinuous("adjust gradient stop position", "setting:grad-offset");
    };
    bar.setPointerCapture?.(event.pointerId);
    updatePos(event.clientX);
    const onMove = ev => updatePos(ev.clientX);
    const onUp = () => {
      bar.removeEventListener("pointermove", onMove);
      bar.removeEventListener("pointerup", onUp);
      bar.removeEventListener("pointercancel", onUp);
      finishContinuous("adjust gradient stop position", "setting:grad-offset");
    };
    bar.addEventListener("pointermove", onMove);
    bar.addEventListener("pointerup", onUp);
    bar.addEventListener("pointercancel", onUp);
  });
  $("style").addEventListener("change", () => {
    studioState.quickColors = undefined;
    studioState.gradStopOffsets = [];
    syncQuickColorsControls({ rebuildStops: true });
    syncThemeDropdown();
    scheduleRender();
  });
  $("theme-trigger")?.addEventListener("click", () => {
    if ($("theme-menu")?.hidden) openThemeMenu();
    else closeThemeMenu();
  });
  $("theme-filter")?.addEventListener("input", event => {
    buildThemeDropdown(event.target.value);
  });
  $("theme-menu-list")?.addEventListener("click", event => {
    const option = event.target.closest?.(".theme-option");
    if (option?.dataset.themeKey) selectThemeKey(option.dataset.themeKey);
  });
  $("theme-menu")?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeThemeMenu(true);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const options = [...$("theme-menu-list").querySelectorAll(".theme-option")];
      if (!options.length) return;
      event.preventDefault();
      const idx = options.indexOf(document.activeElement);
      const next = idx < 0
        ? (event.key === "ArrowDown" ? 0 : options.length - 1)
        : (idx + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
      options[next].focus();
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!$("theme-menu")?.hidden && !event.target.closest?.("#theme-dropdown")) {
      closeThemeMenu();
    }
    if (!event.target.closest?.(".visual-theme-dropdown")) {
      closeVisualThemeMenus(false);
    }
  });
  const syncDragPhotoMode = checked => {
    dragPhotoMode = Boolean(checked);
    if (dragPhotoMode && moveStampsMode) {
      moveStampsMode = false;
      message("Drag photo on (turned off Move stamps).");
    } else {
      message(dragPhotoMode ? "Drag photo on: drag or scroll/pinch photo inside this card preview." : "Drag photo off.");
    }
    render();
  };
  const toggleMoveStampsMode = () => {
    moveStampsMode = !moveStampsMode;
    if (moveStampsMode && dragPhotoMode) {
      dragPhotoMode = false;
      message("Move stamps on (turned off photo drag).");
    } else {
      message(moveStampsMode ? "Move stamps on: drag or use arrow keys on a stamp." : "Move stamps off.");
    }
    render();
  };
  $("move-stamps")?.addEventListener("click", toggleMoveStampsMode);
  $("pv-drag-photo")?.addEventListener("click", () => syncDragPhotoMode(!dragPhotoMode));
  $("pv-move-stamps")?.addEventListener("click", toggleMoveStampsMode);
  $("sidebar-toggle")?.addEventListener("click", () => {
    const isMobile = window.matchMedia("(max-width: 640px)").matches;
    if (isMobile) {
      const nextView = $("app")?.dataset.mobileView === "preview" ? "edit" : "preview";
      setMobileView(nextView);
      return;
    }
    const nextCollapsed = !$("app")?.classList.contains("is-sidebar-collapsed");
    setSidebarCollapsed(nextCollapsed);
  });
  $("sidebar-collapse")?.addEventListener("click", () => {
    if (window.matchMedia("(max-width: 640px)").matches) {
      setMobileView("preview");
      return;
    }
    setSidebarCollapsed(true);
  });
  $("sidebar-edge-open")?.addEventListener("click", () => {
    setSidebarCollapsed(false);
    $("ctrl-search")?.focus({ preventScroll: true });
  });
  $("pv-expand")?.addEventListener("click", () => {
    const pv = $("pv");
    if (!pv) return;
    const expanded = pv.classList.toggle("is-expanded");
    const btn = $("pv-expand");
    if (btn) {
      btn.setAttribute("aria-expanded", String(expanded));
      btn.textContent = expanded ? "Compact" : "Expand";
    }
  });
  $("extra-stamp-add")?.addEventListener("click", () => {
    if ((studioState.extraStamps?.length || 0) >= EXTRA_STAMP_MAX) return;
    const idx = studioState.extraStamps.length + 1;
    studioState.extraStamps = [
      ...studioState.extraStamps,
      normalizeExtraStamp({ id: `xs_${Date.now().toString(36)}`, text: idx === 1 ? "VIP" : `STAMP ${idx}`, shape: "rect", fillMode: "inherit", autoColor: true, scale: 85, r: 0 }, idx - 1)
    ];
    renderGlobalExtraStampsEditor();
    recordDiscrete("add extra stamp");
    render();
  });
  $("box-stamp-add")?.addEventListener("click", () => {
    const current = normalizeBoxTemplateSettings(studioState.settings.boxTemplate);
    if (current.appearance.stamps.length >= BOX_TEMPLATE_STAMP_MAX) return;
    const idx = current.appearance.stamps.length + 1;
    studioState.settings.boxTemplate = normalizeBoxTemplateSettings({
      ...current,
      appearance: {
        ...current.appearance,
        stamps: sanitizeBoxTemplateStamps([
          ...current.appearance.stamps,
          {
            id: `box_${Date.now().toString(36)}`,
            text: idx === 1 ? "VIP" : `STAMP ${idx}`,
            shape: "rect",
            fillMode: "outline",
            panel: "both",
            autoColor: true,
            scale: BOX_TEMPLATE_STAMP_DEFAULT_SCALE,
            r: 0
          }
        ])
      }
    });
    if (boxPreviewViewMode !== "3d") boxMoveStampsMode = true;
    renderBoxStampsEditor();
    recordDiscrete("add box stamp");
    render();
  });
  $("pv-extra-stamp-add")?.addEventListener("click", () => {
    if (previewIndex < 0) return;
    const card = studioState.cards[previewIndex];
    const base = Array.isArray(card?.extraStamps) && card.extraStamps.length
      ? card.extraStamps.slice()
      : (studioState.extraStamps || []).slice();
    if (base.length >= EXTRA_STAMP_MAX) return;
    const nextList = sanitizeExtraStamps([
      ...base,
      normalizeExtraStamp({ id: `cxs_${Date.now().toString(36)}`, text: base.length === 0 ? "VIP" : `STAMP ${base.length + 1}`, shape: "rect", fillMode: "inherit", autoColor: true, scale: 85, r: 0 }, base.length)
    ]);
    updateCard(previewIndex, { extraStamps: nextList });
    renderPvExtraStampsEditor();
    recordDiscrete("add card extra stamp");
    buildRows();
    render();
  });
  $("reset-all-stamps")?.addEventListener("click", () => {
    let changed = false;
    studioState.cards = studioState.cards.map(card => {
      if (!card.stampPos && !card.stamp2Pos) return card;
      changed = true;
      const { stampPos: _p1, stamp2Pos: _p2, ...rest } = card;
      const next = { ...rest };
      cardIds.set(next, cardIdentity(card));
      return next;
    });
    if (!changed) {
      message("All stamps are already using auto placement.");
      return;
    }
    recordDiscrete("reset all stamps");
    buildRows();
    render();
    showUndoToast("All stamp positions reset.");
  });
  ["ssize", "gspread", "tgr", "tew", "tsc", "tsc-rot", "bleed-mm", "sub-size", "nfc-scale"].forEach(id => $(id)?.addEventListener("input", scheduleRender));
  $("wear").addEventListener("input", () => {
    syncStampControls();
    scheduleRender();
  });
  $("bwear").addEventListener("input", () => {
    syncBorderControls();
    scheduleRender();
  });

  $("stamp-picker")?.addEventListener("click", event => {
    const swatch = event.target.closest("[data-stamp-shape]");
    if (swatch) selectStampShape(swatch.dataset.stampShape);
  });
  $("stamp-picker")?.addEventListener("keydown", event => {
    const buttons = [...$("stamp-picker").querySelectorAll("[data-stamp-shape]")];
    const current = buttons.indexOf(event.target.closest("[data-stamp-shape]"));
    if (current < 0) return;
    const step = { ArrowRight: 1, ArrowDown: 4, ArrowLeft: -1, ArrowUp: -4 }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      const nextIndex = (current + step + buttons.length) % buttons.length;
      const nextBtn = buttons[nextIndex];
      nextBtn.focus();
      selectStampShape(nextBtn.dataset.stampShape);
    }
  });

  for (const id of STAMP_CONTROL_IDS) {
    const el = $(id);
    if (!el) continue;
    const handler = () => {
      if (id === "st-wash-color" && $("st-wash-color-mode")) $("st-wash-color-mode").value = "custom";
      readStampControlsIntoState(id === "st-wear");
    };
    el.addEventListener("input", handler);
    el.addEventListener("change", handler);
  }
  mountWashSwatches("st", {
    onPick: hex => {
      if ($("st-wash-color-mode")) $("st-wash-color-mode").value = "custom";
      if ($("st-wash-color")) $("st-wash-color").value = hex;
      readStampControlsIntoState(false);
    },
    onMatchInk: () => {
      if ($("st-wash-color-mode")) $("st-wash-color-mode").value = "same";
      readStampControlsIntoState(false);
    }
  });

  $("st-apply-selected")?.addEventListener("click", () => {
    const index = studioState.selectedCard;
    const style = studioState.stampStyle ? { ...studioState.stampStyle } : undefined;
    const current = studioState.cards[index];
    if (!current) return;
    const { stampStyle: _old, ...rest } = current;
    const next = { ...rest, sk: studioState.stampShape, ...(style ? { stampStyle: style } : {}) };
    cardIds.set(next, cardIdentity(current));
    studioState.cards = studioState.cards.map((item, cardIndex) => cardIndex === index ? next : item);
    recordDiscrete("apply stamp to card");
    buildRows();
    render();
    message(`Applied stamp look to card #${index + 1}.`);
  });

  $("st-apply-all")?.addEventListener("click", () => {
    studioState.cards = studioState.cards.map(card => {
      if (!card.sk && !card.stampStyle) return card;
      const { stampStyle: _removed, ...rest } = card;
      const next = { ...rest, sk: "" };
      cardIds.set(next, cardIdentity(card));
      return next;
    });
    recordDiscrete("apply stamp to all cards");
    buildRows();
    render();
    message("Applied stamp look to all cards.");
  });

  $("st-reset-style")?.addEventListener("click", () => {
    studioState.stampStyle = undefined;
    syncStampControls();
    refreshStampSwatches();
    recordDiscrete("reset stamp customisation");
    render();
    message("Reset stamp customisations to defaults.");
  });

  $("st-preset-select")?.addEventListener("change", syncStampPresetButtons);
  $("st-preset-save")?.addEventListener("click", () => {
    const presets = getStampPresets();
    const rawName = $("st-preset-name").value;
    const name = uniqueStampPresetName(rawName || getStampShapeName(studioState.stampShape), presets.map(p => p.name));
    const id = `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const stamp = {
      shape: studioState.stampShape,
      ...(studioState.stampStyle ? { style: { ...studioState.stampStyle } } : {}),
      wear: Number($("wear").value)
    };
    const next = [...presets, { id, name, stamp }];
    if (!saveStampPresetsList(next)) {
      message("Could not save stamp preset.");
      return;
    }
    $("st-preset-name").value = "";
    populateStampPresets(id);
    message(`Saved stamp preset "${name}".`);
  });

  $("st-preset-apply")?.addEventListener("click", () => {
    const id = $("st-preset-select").value;
    const preset = getStampPresets().find(p => p.id === id);
    if (!preset) return;
    const shape = String(preset.stamp.shape || "round");
    studioState.stampShape = STAMP_OPTIONS.some(o => o.id === shape) ? shape : "round";
    if (preset.stamp.wear !== undefined) $("wear").value = String(preset.stamp.wear);
    studioState.stampStyle = compactStampStyle(preset.stamp.style);
    syncStampControls();
    refreshStampSwatches();
    recordDiscrete("apply stamp preset");
    render();
    message(`Applied preset "${preset.name}" to sheet.`);
  });

  $("st-preset-apply-card")?.addEventListener("click", () => {
    const id = $("st-preset-select").value;
    const preset = getStampPresets().find(p => p.id === id);
    if (!preset) return;
    const index = studioState.selectedCard;
    const current = studioState.cards[index];
    if (!current) return;
    const shape = String(preset.stamp.shape || "round");
    const style = compactStampStyle(preset.stamp.style);
    const { stampStyle: _old, ...rest } = current;
    const next = { ...rest, sk: shape, ...(style ? { stampStyle: style } : {}) };
    cardIds.set(next, cardIdentity(current));
    studioState.cards = studioState.cards.map((item, cardIndex) => cardIndex === index ? next : item);
    recordDiscrete("apply stamp preset to card");
    buildRows();
    render();
    message(`Applied preset "${preset.name}" to card #${index + 1}.`);
  });

  $("st-preset-delete")?.addEventListener("click", () => {
    const id = $("st-preset-select").value;
    const presets = getStampPresets();
    const preset = presets.find(p => p.id === id);
    if (!preset || !window.confirm(`Delete stamp preset "${preset.name}"?`)) return;
    saveStampPresetsList(presets.filter(p => p.id !== id));
    populateStampPresets();
    message(`Deleted stamp preset "${preset.name}".`);
  });

  $("border-picker")?.addEventListener("click", event => {
    const swatch = event.target.closest("[data-border-style]");
    if (swatch) selectBorderStyle(Number(swatch.dataset.borderStyle));
  });
  $("border-picker")?.addEventListener("keydown", event => {
    const buttons = [...$("border-picker").querySelectorAll("[data-border-style]")];
    const current = buttons.indexOf(event.target.closest("[data-border-style]"));
    if (current < 0) return;
    const step = { ArrowRight: 1, ArrowDown: 4, ArrowLeft: -1, ArrowUp: -4 }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      const nextIndex = (current + step + buttons.length) % buttons.length;
      const nextBtn = buttons[nextIndex];
      nextBtn.focus();
      selectBorderStyle(Number(nextBtn.dataset.borderStyle));
    }
  });

  for (const id of BORDER_CONTROL_IDS) {
    const el = $(id);
    if (!el) continue;
    const handler = () => readBorderControlsIntoState(id === "bd-wear");
    el.addEventListener("input", handler);
    el.addEventListener("change", handler);
  }

  $("bd-apply-selected")?.addEventListener("click", () => {
    const index = studioState.selectedCard;
    const patch = sanitizeBorderPatch({
      style: studioState.borderStyle,
      ...(studioState.borderConfig || {}),
      wear: Number($("bwear").value)
    });
    updateCard(index, { border: patch });
    recordDiscrete("apply border to card");
    buildRows();
    render();
    message(`Applied border to card #${index + 1}.`);
  });

  $("bd-apply-all")?.addEventListener("click", () => {
    studioState.cards = studioState.cards.map(card => {
      if (!card.border) return card;
      const { border: _removed, ...rest } = card;
      const next = { ...rest };
      cardIds.set(next, cardIdentity(card));
      return next;
    });
    recordDiscrete("apply border to all cards");
    buildRows();
    render();
    message("Applied border to all cards.");
  });

  $("bd-reset-style")?.addEventListener("click", () => {
    studioState.borderConfig = undefined;
    syncBorderControls();
    recordDiscrete("reset border customisation");
    render();
    message("Reset border customisations to style defaults.");
  });

  $("bd-preset-select")?.addEventListener("change", syncPresetButtons);
  $("bd-preset-save")?.addEventListener("click", () => {
    const presets = getBorderPresets();
    const rawName = $("bd-preset-name").value;
    const name = uniquePresetName(rawName || getBorderStyleMeta(studioState.borderStyle).name, presets.map(p => p.name));
    const id = `bp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const border = sanitizeBorderPatch({
      style: studioState.borderStyle,
      ...(studioState.borderConfig || {}),
      wear: Number($("bwear").value)
    });
    const next = [...presets, { id, name, border }];
    if (!saveBorderPresetsList(next)) {
      message("Could not save border preset.");
      return;
    }
    $("bd-preset-name").value = "";
    populateBorderPresets(id);
    message(`Saved border preset "${name}".`);
  });

  $("bd-preset-apply")?.addEventListener("click", () => {
    const id = $("bd-preset-select").value;
    const preset = getBorderPresets().find(p => p.id === id);
    if (!preset) return;
    const patch = sanitizeBorderPatch(preset.border) || {};
    studioState.borderStyle = patch.style ?? 0;
    if (patch.wear !== undefined) $("bwear").value = String(patch.wear);
    studioState.borderConfig = compactBorderOverrides(studioState.borderStyle, patch);
    syncBorderControls();
    recordDiscrete("apply border preset");
    render();
    message(`Applied preset "${preset.name}" to sheet.`);
  });

  $("bd-preset-apply-card")?.addEventListener("click", () => {
    const id = $("bd-preset-select").value;
    const preset = getBorderPresets().find(p => p.id === id);
    if (!preset) return;
    const index = studioState.selectedCard;
    updateCard(index, { border: sanitizeBorderPatch(preset.border) });
    recordDiscrete("apply border preset to card");
    buildRows();
    render();
    message(`Applied preset "${preset.name}" to card #${index + 1}.`);
  });

  $("bd-preset-delete")?.addEventListener("click", () => {
    const id = $("bd-preset-select").value;
    const presets = getBorderPresets();
    const preset = presets.find(p => p.id === id);
    if (!preset || !window.confirm(`Delete border preset "${preset.name}"?`)) return;
    saveBorderPresetsList(presets.filter(p => p.id !== id));
    populateBorderPresets();
    message(`Deleted border preset "${preset.name}".`);
  });
  ["gdoors", "gside", "gleft", "gadmit", "gpass", "gstamp", "gsyear"].forEach(id => $(id)?.addEventListener("input", scheduleRender));
  $("ct_grad")?.addEventListener("change", event => {
    const checked = Boolean(event.target.checked);
    if ($("style").value === "custom") {
      studioState.settings = {
        ...studioState.settings,
        customTheme: { ...studioState.settings.customTheme, grad: checked }
      };
      Object.assign(CUSTOM, studioState.settings.customTheme);
      buildCustom();
    } else {
      studioState.quickColors = { ...(studioState.quickColors || {}), grad: checked };
    }
    syncQuickColorsControls({ rebuildStops: true });
    recordDiscrete("toggle gradient background");
    render();
  });
  const quickMountInputs = [...document.querySelectorAll("[data-quick-mount]")];
  quickMountInputs.forEach(input => {
    input.addEventListener("change", () => {
      if (!applyMountCheckboxRule(quickMountInputs, input)) return;
      updateMountStatus();
      scheduleRender();
    });
  });
  document.querySelectorAll("[data-ct]").forEach(input => {
    const update = () => {
      const key = input.id.slice(3);
      const val = input.type === "checkbox" ? input.checked : input.value;
      if ($("style").value === "custom") {
        studioState.settings = {
          ...studioState.settings,
          customTheme: {
            ...studioState.settings.customTheme,
            [key]: val
          }
        };
        Object.assign(CUSTOM, studioState.settings.customTheme);
        buildCustom();
      } else {
        studioState.quickColors = {
          ...(studioState.quickColors || {}),
          [key]: val,
          ...(key === "acc" ? { pa: false } : {})
        };
        if (key === "acc" && $("ct_pa")) $("ct_pa").checked = false;
      }
      syncQuickColorsControls({ rebuildStops: false });
      scheduleRender();
    };
    input.addEventListener("input", update);
    input.addEventListener("change", update);
  });

  $("ct_reset")?.addEventListener("click", () => {
    if ($("style").value === "custom") {
      studioState.settings = { ...studioState.settings, customTheme: { ...DEFAULT_CUSTOM } };
      Object.assign(CUSTOM, DEFAULT_CUSTOM);
      buildCustom();
    } else {
      studioState.quickColors = undefined;
    }
    syncQuickColorsControls({ rebuildStops: true });
    recordDiscrete("reset quick colours");
    render();
    message("Reset theme colours to preset defaults.");
  });

  const updateGradStop = (idx, hex) => {
    const clean = toHex6(hex, "");
    if (!clean) return;
    const themeKey = $("style").value || "cream";
    const theme = THEMES[themeKey] || THEMES.cream;
    const currentStops = resolveActiveThemeStops(theme, themeKey === "custom" ? CUSTOM : studioState.quickColors);
    const nextStops = currentStops.slice();
    nextStops[idx] = clean;
    if (themeKey === "custom") {
      studioState.settings = {
        ...studioState.settings,
        customTheme: { ...studioState.settings.customTheme, gradStops: nextStops, gs: nextStops[0] }
      };
      Object.assign(CUSTOM, studioState.settings.customTheme);
      buildCustom();
    } else {
      studioState.quickColors = { ...(studioState.quickColors || {}), gradStops: nextStops };
    }
    syncQuickColorsControls({ rebuildStops: false });
    scheduleRender();
  };

  $("grad-stops-row")?.addEventListener("input", event => {
    const input = event.target.closest?.("input[data-grad-stop]");
    if (!input) return;
    updateGradStop(Number(input.dataset.gradStop), input.value);
    recordContinuous("change gradient colour", `setting:grad-stop:${input.dataset.gradStop}`);
  });
  $("grad-stops-row")?.addEventListener("change", event => {
    const input = event.target.closest?.("input[data-grad-stop]");
    if (!input) return;
    updateGradStop(Number(input.dataset.gradStop), input.value);
    finishContinuous("change gradient colour", `setting:grad-stop:${input.dataset.gradStop}`);
  });
  $("grad-stop-add")?.addEventListener("click", () => {
    const themeKey = $("style").value || "cream";
    const theme = THEMES[themeKey] || THEMES.cream;
    const stops = resolveActiveThemeStops(theme, themeKey === "custom" ? CUSTOM : studioState.quickColors);
    if (stops.length >= 4) return;
    const mid = blendHex(stops.at(-2) || stops[0], stops.at(-1), 0.5);
    const nextStops = [...stops.slice(0, -1), mid, stops.at(-1)];
    if (themeKey === "custom") {
      studioState.settings = { ...studioState.settings, customTheme: { ...studioState.settings.customTheme, gradStops: nextStops } };
      Object.assign(CUSTOM, studioState.settings.customTheme);
      buildCustom();
    } else {
      studioState.quickColors = { ...(studioState.quickColors || {}), gradStops: nextStops };
    }
    syncQuickColorsControls({ rebuildStops: true });
    recordDiscrete("add gradient colour");
    render();
  });
  $("grad-stop-remove")?.addEventListener("click", () => {
    const themeKey = $("style").value || "cream";
    const theme = THEMES[themeKey] || THEMES.cream;
    const stops = resolveActiveThemeStops(theme, themeKey === "custom" ? CUSTOM : studioState.quickColors);
    if (stops.length <= 2) return;
    const removeIdx = (activeGradientStopIndex >= 0 && activeGradientStopIndex < stops.length)
      ? activeGradientStopIndex
      : stops.length - 2;
    const nextStops = stops.filter((_, i) => i !== removeIdx);
    if (Array.isArray(studioState.gradStopOffsets) && studioState.gradStopOffsets.length === stops.length) {
      studioState.gradStopOffsets = studioState.gradStopOffsets.filter((_, i) => i !== removeIdx);
    }
    activeGradientStopIndex = Math.max(0, Math.min(nextStops.length - 1, removeIdx));
    if (themeKey === "custom") {
      studioState.settings = { ...studioState.settings, customTheme: { ...studioState.settings.customTheme, gradStops: nextStops, gs: nextStops[0] } };
      Object.assign(CUSTOM, studioState.settings.customTheme);
      buildCustom();
    } else {
      studioState.quickColors = { ...(studioState.quickColors || {}), gradStops: nextStops };
    }
    syncQuickColorsControls({ rebuildStops: true });
    recordDiscrete("remove gradient colour");
    render();
  });

  $("prev-style").addEventListener("click", () => cycleTheme(-1));
  $("next-style").addEventListener("click", () => cycleTheme(1));
  $("mobile-export")?.addEventListener("click", () => $("pdf")?.click());
  $("top-card-zip-btn")?.addEventListener("click", () => {
    document.querySelector(".export-menu")?.removeAttribute("open");
    runCardPrinterZipExport();
  });
  $("export-card-zip-btn")?.addEventListener("click", runCardPrinterZipExport);
  ["export-zip-size", "export-zip-bleed", "export-zip-backs", "export-zip-lock-ratio"].forEach(id => $(id)?.addEventListener("change", syncZipExportSummary));
  $("svg").addEventListener("click", () => {
    const target = getActiveExportTarget();
    exportAllSvgs(target.sheets, target.W, target.H, message);
  });
  $("png").addEventListener("click", async () => {
    await refreshCardPhotos({ quietIfNone: true, repairBroken: true });
    const target = getActiveExportTarget();
    exportAllPngs(target.sheets, target.W, target.H, message);
  });
  $("pdf").addEventListener("click", async () => {
    await refreshCardPhotos({ quietIfNone: true, repairBroken: true });
    const target = getActiveExportTarget();
    exportPdf(target.sheets, target.W, target.H, message, target.filename);
  });
  const populateSvgCodeDialog = () => {
    const list = $("svg-code-list");
    const summary = $("svg-code-summary");
    if (!list) return;
    const target = getActiveExportTarget();
    const sheets = target.sheets;
    const embedFonts = Boolean($("svg-code-fonts")?.checked);
    if (summary) summary.textContent = `${sheets.length} page${sheets.length === 1 ? "" : "s"}`;
    list.replaceChildren();
    sheets.forEach((sheetEl, idx) => {
      const code = serializeSheetSvg(sheetEl, undefined, undefined, { embedFonts });
      const rawName = sheetEl.dataset.name || `ticket-cards-p${idx + 1}`;
      const label = rawName === "cut-template"
        ? "Cut Template"
        : `Page ${idx + 1} (${rawName})`;
      const sizeKb = (code.length / 1024).toFixed(1);
      const card = document.createElement("section");
      card.className = "svg-code-card";
      card.innerHTML = `
        <div class="svg-code-head">
          <strong>${escapeHtml(label)}</strong>
          <span class="hint">${sizeKb} KB</span>
          <button class="g sm" type="button" data-copy-svg="${idx}">${iconMarkup("duplicate")} Copy SVG</button>
        </div>
        <textarea class="svg-code-textarea" readonly rows="6" aria-label="${escapeHtml(label)} SVG code"></textarea>`;
      const textarea = card.querySelector("textarea");
      textarea.value = code;
      const copyBtn = card.querySelector("[data-copy-svg]");
      copyBtn.addEventListener("click", async () => {
        try {
          if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(code);
          else {
            textarea.focus();
            textarea.select();
            document.execCommand?.("copy");
          }
          copyBtn.innerHTML = `${iconMarkup("duplicate")} Copied!`;
          message(`Copied ${label} SVG code (${sizeKb} KB).`);
          setTimeout(() => { copyBtn.innerHTML = `${iconMarkup("duplicate")} Copy SVG`; }, 1600);
        } catch {
          textarea.focus();
          textarea.select();
          message("Selected SVG text — press Ctrl+C to copy.");
        }
      });
      list.append(card);
    });
  };
  $("svg-code-open")?.addEventListener("click", () => {
    populateSvgCodeDialog();
    $("svg-code-dialog")?.showModal();
  });
  $("svg-code-fonts")?.addEventListener("change", populateSvgCodeDialog);
  $("svg-code-dialog")?.addEventListener("click", event => {
    if (event.target === $("svg-code-dialog")) $("svg-code-dialog").close();
  });
  $("cut").addEventListener("click", () => {
    triggerDownload(new Blob([cutSvg(currentLayout, $("crad").value, $("regmarks").checked, Boolean(studioState.settings?.lockTicketRatio))], { type: "image/svg+xml" }), "cutter-template.svg");
    message("Cutter SVG downloaded (red = cut, blue = punch).");
  });
  $("rnd").addEventListener("click", randomise);
  $("surprise-all")?.addEventListener("click", () => surpriseCards({ seed: generateSeed(), actionLabel: "surprise styling" }));
  $("surprise-tune")?.addEventListener("click", () => {
    syncSurpriseDialog();
    $("surprise-dialog")?.showModal();
    $("surprise-tune")?.setAttribute("aria-expanded", "true");
  });
  $("surprise-dialog")?.addEventListener("close", () => {
    $("surprise-tune")?.setAttribute("aria-expanded", "false");
  });
  $("surprise-dialog")?.addEventListener("click", event => {
    if (event.target === $("surprise-dialog")) $("surprise-dialog").close();
  });
  ["sp-colors", "sp-keep-theme", "sp-border", "sp-stamps", "sp-keep-moved", "sp-wear", "sp-font", "sp-strength"].forEach(id => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", readSurpriseDialogIntoPrefs);
    el.addEventListener("change", readSurpriseDialogIntoPrefs);
  });
  $("sp-apply-all")?.addEventListener("click", () => {
    readSurpriseDialogIntoPrefs();
    surpriseCards({ seed: generateSeed(), actionLabel: "surprise styling" });
    $("surprise-dialog")?.close();
  });
  $("sp-reshuffle")?.addEventListener("click", () => {
    readSurpriseDialogIntoPrefs();
    surpriseCards({ seed: generateSeed(), actionLabel: "shuffle card styling" });
  });
  $("sp-clear-all")?.addEventListener("click", () => {
    clearAllRandomStyling();
  });
  $("reset-all-cards")?.addEventListener("click", clearAllRandomStyling);
  $("tool-rail")?.addEventListener("click", event => {
    const btn = event.target.closest?.("[data-rail]");
    if (!btn) return;
    const key = btn.dataset.rail;
    if (key === activeRailPanel && !$("app")?.classList.contains("is-sidebar-collapsed") && !window.matchMedia("(max-width: 640px)").matches) {
      const app = $("app");
      app.classList.add("is-sidebar-collapsed");
      $("sidebar-toggle")?.setAttribute("aria-expanded", "false");
      if ($("sidebar-edge-open")) $("sidebar-edge-open").hidden = false;
      window.setTimeout(() => updatePreviewZoom(previewZoom), 220);
      return;
    }
    switchRailPanel(key);
  });
  $("tool-rail")?.addEventListener("keydown", event => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    const tabs = [...$("tool-rail").querySelectorAll("[data-rail]")];
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    event.preventDefault();
    const next = tabs[(idx + (event.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length];
    switchRailPanel(next.dataset.rail);
    next.focus();
  });
  $("inspector-toggle")?.addEventListener("click", () => {
    const app = $("app");
    if (!app) return;
    const collapsed = app.classList.toggle("is-inspector-collapsed");
    $("inspector-toggle")?.setAttribute("aria-expanded", String(!collapsed));
    window.setTimeout(() => updatePreviewZoom(previewZoom), 220);
  });
  document.querySelectorAll("[data-jump-doc]").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetKey = btn.dataset.jumpDoc;
      if (targetKey === "dimensions" || targetKey === "print") {
        switchRailPanel("settings");
        const sec = $(`settings-sec-${targetKey}`);
        if (sec) {
          sec.open = true;
          sec.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }
      clearCardSelection();
      if ($("app")?.classList.contains("is-inspector-collapsed")) {
        $("app").classList.remove("is-inspector-collapsed");
        $("inspector-toggle")?.setAttribute("aria-expanded", "true");
      }
      if (window.matchMedia("(max-width: 640px)").matches) {
        $("app").dataset.mobileView = "inspector";
        document.body.dataset.mobileView = "inspector";
      }
      const sec = $(`doc-sec-${targetKey}`);
      if (sec) {
        sec.open = true;
        sec.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
  $("card-tool-select")?.addEventListener("click", () => {
    if (moveStampsMode) $("move-stamps")?.click();
  });
  $("card-tool-move")?.addEventListener("click", () => $("move-stamps")?.click());
  $("card-tool-dup")?.addEventListener("click", () => $("insp-duplicate")?.click());
  $("card-tool-del")?.addEventListener("click", () => $("insp-delete")?.click());
  $("card-tool-crop")?.addEventListener("click", () => {
    if (studioState.selectedCard < 0) selectCard(0);
    if ($("app")?.classList.contains("is-inspector-collapsed")) {
      $("app").classList.remove("is-inspector-collapsed");
      $("inspector-toggle")?.setAttribute("aria-expanded", "true");
    }
    const contentSec = $("insp-card-panel")?.querySelector("details.insp-sec");
    if (contentSec) contentSec.open = true;
    $("insp-zm")?.focus();
  });
  $("card-tool-edit")?.addEventListener("click", () => {
    openPreview(studioState.selectedCard >= 0 ? studioState.selectedCard : 0);
  });
  $("sel-card-edit")?.addEventListener("click", () => {
    openPreview(studioState.selectedCard >= 0 ? studioState.selectedCard : 0);
  });
  $("sel-card-clear")?.addEventListener("click", () => clearCardSelection());
  $("doc-open-settings")?.addEventListener("click", () => switchRailPanel("settings"));
  $("tools-move-stamps")?.addEventListener("click", () => $("move-stamps")?.click());
  $("tools-reset-stamps")?.addEventListener("click", () => $("reset-all-stamps")?.click());
  $("tools-surprise")?.addEventListener("click", () => $("surprise-all")?.click());
  $("tools-surprise-opts")?.addEventListener("click", () => $("surprise-tune")?.click());
  $("tools-randomise")?.addEventListener("click", () => $("rnd")?.click());
  $("tools-batch-qr")?.addEventListener("click", () => batchAutoFillQr(null));
  $("tools-reset-cards")?.addEventListener("click", () => $("reset-all-cards")?.click());
  $("tools-refresh-photos")?.addEventListener("click", () => refreshCardPhotos({ quietIfNone: false, repairBroken: true }));
  $("tools-samples")?.addEventListener("click", () => $("smp")?.click());
  $("tools-visiting-samples")?.addEventListener("click", () => $("smp-visiting")?.click());
  $("settings-data-open")?.addEventListener("click", () => $("data-open")?.click());
  $("settings-rst")?.addEventListener("click", () => $("rst")?.click());
  $("export-pdf-btn")?.addEventListener("click", () => $("pdf")?.click());
  $("export-svg-btn")?.addEventListener("click", () => $("svg")?.click());
  $("export-svg-code-btn")?.addEventListener("click", () => $("svg-code-open")?.click());
  $("export-png-btn")?.addEventListener("click", () => $("png")?.click());
  $("export-cut-btn")?.addEventListener("click", () => $("cut")?.click());
  $("export-data-btn")?.addEventListener("click", () => $("data-open")?.click());
  $("top-sv-pill")?.addEventListener("click", () => $("data-open")?.click());
  $("studio-tabs")?.addEventListener("click", event => {
    const btn = event.target.closest?.("[data-tab]");
    if (btn) switchStudioTab(btn.dataset.tab);
  });
  $("studio-tabs")?.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const tabs = [...$("studio-tabs").querySelectorAll("[data-tab]")];
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    event.preventDefault();
    const next = tabs[(idx + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    switchStudioTab(next.dataset.tab);
    next.focus();
  });
  let currentCtrlMatches = [];
  const updateControlSearch = () => {
    currentCtrlMatches = renderControlSearchResults($("ctrl-search")?.value || "");
  };
  $("ctrl-search")?.addEventListener("input", updateControlSearch);
  $("ctrl-search")?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if ($("ctrl-search").value) {
        event.preventDefault();
        $("ctrl-search").value = "";
        updateControlSearch();
      }
    } else if (event.key === "Enter" && currentCtrlMatches.length) {
      event.preventDefault();
      jumpToControlEntry(currentCtrlMatches[0]);
    }
  });
  $("ctrl-search-clear")?.addEventListener("click", () => {
    if ($("ctrl-search")) {
      $("ctrl-search").value = "";
      updateControlSearch();
      $("ctrl-search").focus();
    }
  });
  $("ctrl-search-results")?.addEventListener("click", event => {
    const itemBtn = event.target.closest?.("[data-ctrl-idx]");
    if (!itemBtn) return;
    const match = currentCtrlMatches[Number(itemBtn.dataset.ctrlIdx)];
    if (match) jumpToControlEntry(match);
  });
  $("pv-tabs")?.addEventListener("click", event => {
    const btn = event.target.closest?.("[data-pv-tab]");
    if (btn) switchPvTab(btn.dataset.pvTab);
  });
  $("pv-tabs")?.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const tabs = [...$("pv-tabs").querySelectorAll("[data-pv-tab]")];
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    event.preventDefault();
    const next = tabs[(idx + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    switchPvTab(next.dataset.pvTab);
    next.focus();
  });
  document.querySelectorAll(".crumb-pills").forEach(pillBar => {
    pillBar.addEventListener("click", event => {
      const btn = event.target.closest?.("[data-crumb-for]");
      if (btn) switchCrumb(btn.dataset.crumbFor, btn.dataset.crumb);
    });
    pillBar.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const pills = [...pillBar.querySelectorAll("[data-crumb-for]")];
      const idx = pills.indexOf(document.activeElement);
      if (idx < 0) return;
      event.preventDefault();
      const next = pills[(idx + (event.key === "ArrowRight" ? 1 : -1) + pills.length) % pills.length];
      switchCrumb(next.dataset.crumbFor, next.dataset.crumb);
      next.focus();
    });
  });
  let currentPvCtrlMatches = [];
  const updatePvControlSearch = () => {
    currentPvCtrlMatches = renderPvControlSearchResults($("pv-ctrl-search")?.value || "");
  };
  $("pv-ctrl-search")?.addEventListener("input", updatePvControlSearch);
  $("pv-ctrl-search")?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if ($("pv-ctrl-search").value) {
        event.preventDefault();
        event.stopPropagation();
        $("pv-ctrl-search").value = "";
        updatePvControlSearch();
      }
    } else if (event.key === "Enter" && currentPvCtrlMatches.length) {
      event.preventDefault();
      jumpToPvControlEntry(currentPvCtrlMatches[0]);
    }
  });
  $("pv-ctrl-search-clear")?.addEventListener("click", () => {
    if ($("pv-ctrl-search")) {
      $("pv-ctrl-search").value = "";
      updatePvControlSearch();
      $("pv-ctrl-search").focus();
    }
  });
  $("pv-ctrl-search-results")?.addEventListener("click", event => {
    const itemBtn = event.target.closest?.("[data-pv-ctrl-idx]");
    if (!itemBtn) return;
    const match = currentPvCtrlMatches[Number(itemBtn.dataset.pvCtrlIdx)];
    if (match) jumpToPvControlEntry(match);
  });
  $("smp").addEventListener("click", loadSamples);
  $("smp-visiting")?.addEventListener("click", loadVisitingSamples);
  $("rst").addEventListener("click", async () => { await clearSession(); resetDefaults(); });
  $("exp").addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const result = await exportProjectJson(readSettings(), studioState.cards, studioState.count);
      if (result.externalCount) {
        const warning = result.warnings.length ? ` ${result.warnings.join(" ")}` : "";
        message(`JSON exported: ${result.embeddedCount} photo${result.embeddedCount === 1 ? "" : "s"} embedded; ${result.externalCount} remain external.${warning}`);
      } else if (result.embeddedCount) {
        message(`JSON exported with ${result.embeddedCount} photo${result.embeddedCount === 1 ? "" : "s"} embedded.`);
      } else {
        message("JSON exported.");
      }
    } catch (error) {
      message(`JSON export failed: ${error instanceof Error ? error.message : "Could not create the JSON file."}`);
    } finally {
      button.disabled = false;
    }
  });

  const projectSaveStore = createProjectSaveStore();
  let preferCustomFolder = false;

  function switchDataDialogTab(tabName) {
    const isLibrary = tabName !== "raw";
    const libTab = $("data-tab-library");
    const rawTab = $("data-tab-raw");
    const libPanel = $("data-panel-library");
    const rawPanel = $("data-panel-raw");
    if (libTab && rawTab && libPanel && rawPanel) {
      libTab.classList.toggle("is-active", isLibrary);
      rawTab.classList.toggle("is-active", !isLibrary);
      libTab.setAttribute("aria-selected", String(isLibrary));
      rawTab.setAttribute("aria-selected", String(!isLibrary));
      libPanel.hidden = !isLibrary;
      rawPanel.hidden = isLibrary;
    }
  }

  function formatSaveLayoutMeta(save) {
    const parts = [];
    const n = Number(save.cardCount) || 0;
    parts.push(`${n} card${n === 1 ? "" : "s"}`);
    if (save.cardSize) {
      const sizeLabel = SIZES[save.cardSize]?.name || save.cardSize;
      parts.push(sizeLabel);
    }
    if (save.cardOrientation) {
      parts.push(save.cardOrientation === "portrait" ? "Portrait" : "Landscape");
    }
    if (save.style && THEMES[save.style]?.name) {
      parts.push(THEMES[save.style].name);
    }
    if (save.updatedAt) {
      const d = new Date(save.updatedAt);
      if (!Number.isNaN(d.getTime())) {
        parts.push(d.toLocaleDateString(undefined, { month: "short", day: "numeric" }));
      }
    }
    return parts;
  }

  function renderSavesBackendStatus(status) {
    const pill = $("saves-backend-pill");
    const detail = $("saves-backend-detail");
    const reconnectBtn = $("saves-reconnect-btn");
    const pickBtn = $("saves-pick-folder-btn");
    const disconnectBtn = $("saves-disconnect-btn");
    if (!pill || !detail) return;

    pill.dataset.mode = status.mode;
    if (status.mode === "python") {
      pill.textContent = "Repo saves/ folder";
      detail.textContent = "Saving directly as .json files via local serve.py";
    } else if (status.mode === "fs") {
      pill.textContent = `Folder: ${status.folderName || "Connected"}`;
      detail.textContent = "Reading & writing real .json files in your chosen folder";
    } else if (status.mode === "fs-needs-permission") {
      pill.textContent = "Folder paused";
      detail.textContent = `Reconnect "${status.folderName || "saves folder"}" to read local .json files`;
    } else {
      pill.textContent = "Browser storage";
      detail.textContent = status.fsSupported
        ? "Saved in browser — or choose a local folder for .json files"
        : "Saved locally in this browser's IndexedDB";
    }

    if (reconnectBtn) reconnectBtn.hidden = status.mode !== "fs-needs-permission";
    if (pickBtn) pickBtn.hidden = !status.fsSupported;
    if (disconnectBtn) {
      disconnectBtn.hidden = !(status.mode === "fs" || status.mode === "fs-needs-permission");
      disconnectBtn.textContent = status.pythonAvailable ? "Use repo saves/" : "Use browser storage";
    }
  }

  function renderSavesList(saves) {
    const list = $("saves-list");
    const countEl = $("saves-count");
    if (!list) return;
    if (countEl) countEl.textContent = `${saves.length} saved`;
    list.replaceChildren();

    if (!saves.length) {
      const empty = document.createElement("div");
      empty.className = "saves-empty";
      empty.textContent = "No saved projects yet. Enter a name above and click Save JSON to keep a copy you can reopen in any layout.";
      list.appendChild(empty);
      return;
    }

    for (const save of saves) {
      const row = document.createElement("article");
      row.className = "save-row";
      row.dataset.saveFile = save.file;

      const main = document.createElement("div");
      main.className = "save-row-main";

      const titleLine = document.createElement("div");
      titleLine.className = "save-row-title-line";
      const title = document.createElement("strong");
      title.className = "save-row-title";
      title.textContent = save.name || save.file;
      const fileChip = document.createElement("span");
      fileChip.className = "save-row-file";
      fileChip.textContent = save.file;
      titleLine.append(title, fileChip);

      const meta = document.createElement("div");
      meta.className = "save-row-meta";
      const parts = formatSaveLayoutMeta(save);
      parts.forEach((part, idx) => {
        if (idx > 0) {
          const sep = document.createElement("span");
          sep.className = "save-meta-sep";
          sep.textContent = "·";
          meta.appendChild(sep);
        }
        const span = document.createElement("span");
        span.textContent = part;
        meta.appendChild(span);
      });

      main.append(titleLine, meta);

      const actions = document.createElement("div");
      actions.className = "save-row-actions";

      const openFullBtn = document.createElement("button");
      openFullBtn.type = "button";
      openFullBtn.className = "accent";
      openFullBtn.dataset.saveAction = "open-full";
      openFullBtn.dataset.saveFile = save.file;
      openFullBtn.dataset.saveName = save.name || save.file;
      openFullBtn.textContent = "Open Full";

      const cardsOnlyBtn = document.createElement("button");
      cardsOnlyBtn.type = "button";
      cardsOnlyBtn.className = "g";
      cardsOnlyBtn.dataset.saveAction = "cards-only";
      cardsOnlyBtn.dataset.saveFile = save.file;
      cardsOnlyBtn.dataset.saveName = save.name || save.file;
      cardsOnlyBtn.title = "Load only the cards & photos into your current sheet format";
      cardsOnlyBtn.textContent = "Cards Only";

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "danger";
      deleteBtn.dataset.saveAction = "delete";
      deleteBtn.dataset.saveFile = save.file;
      deleteBtn.dataset.saveName = save.name || save.file;
      deleteBtn.ariaLabel = `Delete ${save.name || save.file}`;
      deleteBtn.textContent = "Delete";

      actions.append(openFullBtn, cardsOnlyBtn, deleteBtn);
      row.append(main, actions);
      list.appendChild(row);
    }
  }

  async function refreshSaveLibrary() {
    try {
      const status = await projectSaveStore.detectBackend({ preferFolder: preferCustomFolder });
      renderSavesBackendStatus(status);
      const saves = await projectSaveStore.listSaves();
      renderSavesList(saves);
    } catch (error) {
      message("Could not refresh saved projects: " + error.message);
    }
  }

  async function openDataDialog() {
    switchDataDialogTab("library");
    const nameInput = $("save-project-name");
    if (nameInput && !nameInput.value.trim()) {
      const sizeName = SIZES[readSettings().cardSize]?.name || "Sheet";
      nameInput.value = `${sizeName} (${studioState.count} cards)`;
    }
    $("data-dialog").showModal();
    await refreshSaveLibrary();
  }

  $("data-open").addEventListener("click", openDataDialog);
  $("data-tab-library")?.addEventListener("click", () => switchDataDialogTab("library"));
  $("data-tab-raw")?.addEventListener("click", () => switchDataDialogTab("raw"));

  $("save-project-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const nameInput = $("save-project-name");
    const submitBtn = $("save-project-btn");
    const name = (nameInput?.value || "").trim() || `Sheet ${studioState.count} cards`;
    if (submitBtn) submitBtn.disabled = true;
    try {
      const payload = buildProjectPayload(readSettings(), studioState.cards, studioState.count, { name });
      const saved = await projectSaveStore.saveProject({ name, payload });
      if (nameInput && !nameInput.value.trim()) nameInput.value = name;
      await refreshSaveLibrary();
      message(`Saved "${saved?.name || name}" (${saved?.file || "project.json"}).`);
      showUndoToast("Project saved to Save Library.");
    } catch (error) {
      message("Save failed: " + error.message);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  $("saves-pick-folder-btn")?.addEventListener("click", async () => {
    try {
      preferCustomFolder = true;
      const status = await projectSaveStore.pickFolder();
      renderSavesBackendStatus(status);
      const saves = await projectSaveStore.listSaves();
      renderSavesList(saves);
      message(`Connected saves folder "${status.folderName}".`);
    } catch (error) {
      if (error?.name !== "AbortError") {
        message("Could not open folder: " + error.message);
      }
    }
  });

  $("saves-reconnect-btn")?.addEventListener("click", async () => {
    try {
      preferCustomFolder = true;
      const status = await projectSaveStore.reconnectFolder();
      renderSavesBackendStatus(status);
      const saves = await projectSaveStore.listSaves();
      renderSavesList(saves);
    } catch (error) {
      if (error?.name !== "AbortError") {
        message("Could not reconnect folder: " + error.message);
      }
    }
  });

  $("saves-disconnect-btn")?.addEventListener("click", async () => {
    preferCustomFolder = false;
    const status = await projectSaveStore.disconnectFolder();
    renderSavesBackendStatus(status);
    const saves = await projectSaveStore.listSaves();
    renderSavesList(saves);
  });

  $("saves-list")?.addEventListener("click", async event => {
    const btn = event.target.closest?.("button[data-save-action]");
    if (!btn) return;
    const action = btn.dataset.saveAction;
    const file = btn.dataset.saveFile;
    const name = btn.dataset.saveName || file;
    if (!file) return;

    btn.disabled = true;
    try {
      if (action === "open-full" || action === "cards-only") {
        const text = await projectSaveStore.readSaveText(file);
        const cardsOnly = action === "cards-only";
        const ok = await importJson(text, { cardsOnly });
        if (ok) {
          if (!cardsOnly && $("save-project-name")) {
            $("save-project-name").value = name;
          }
          $("data-dialog")?.close();
        }
      } else if (action === "delete") {
        await projectSaveStore.deleteSave(file);
        await refreshSaveLibrary();
        message(`Deleted saved project "${name}".`);
      }
    } catch (error) {
      message(`Save Library error: ${error.message}`);
    } finally {
      if (btn.isConnected) btn.disabled = false;
    }
  });
  document.querySelectorAll(".action-menu").forEach(menu => {
    menu.querySelectorAll("button").forEach(button => button.addEventListener("click", () => { menu.open = false; }));
  });
  function setMobileView(view) {
    $("app").dataset.mobileView = view;
    document.body.dataset.mobileView = view;
    document.querySelectorAll("[data-mobile-view]").forEach(toggle => {
      toggle.setAttribute("aria-pressed", String(toggle.dataset.mobileView === view));
    });
    const toggleBtn = $("sidebar-toggle");
    if (toggleBtn && window.matchMedia("(max-width: 640px)").matches) {
      const open = view !== "preview";
      toggleBtn.setAttribute("aria-expanded", String(open));
      toggleBtn.setAttribute("aria-label", open ? "Collapse sidebar drawer" : "Open sidebar drawer");
    }
    updatePreviewZoom(previewZoom);
  }
  function setSidebarCollapsed(collapsed) {
    const app = $("app");
    if (!app) return;
    app.classList.toggle("is-sidebar-collapsed", Boolean(collapsed));
    const toggleBtn = $("sidebar-toggle");
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", String(!collapsed));
      toggleBtn.setAttribute("aria-label", collapsed ? "Open sidebar drawer" : "Collapse sidebar drawer");
    }
    const edgeBtn = $("sidebar-edge-open");
    if (edgeBtn) edgeBtn.hidden = !collapsed;
    try { localStorage.setItem("ticket_sidebar_collapsed", collapsed ? "1" : "0"); } catch {}
    window.setTimeout(() => updatePreviewZoom(previewZoom), 240);
  }
  try {
    if (!window.matchMedia("(max-width: 640px)").matches && localStorage.getItem("ticket_sidebar_collapsed") === "1") {
      setSidebarCollapsed(true);
    }
  } catch {}
  document.querySelectorAll("[data-mobile-view]").forEach(button => button.addEventListener("click", () => {
    setMobileView(button.dataset.mobileView);
  }));
  $("zoom-out").addEventListener("click", () => updatePreviewZoom(previewZoom - .1));
  $("zoom-in").addEventListener("click", () => updatePreviewZoom(previewZoom + .1));
  $("zoom-fit").addEventListener("click", () => updatePreviewZoom(1));
  window.addEventListener("resize", () => updatePreviewZoom(previewZoom));
  $("imp").addEventListener("click", () => $("jf").click());
  $("jf").addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try { await importJson(await file.text()); }
    catch (error) { message("Could not read JSON file: " + error.message); }
    event.target.value = "";
  });
  $("jl").addEventListener("click", () => importJson($("jt").value));
  $("pvp").addEventListener("click", () => openPreview(previewIndex - 1));
  $("pvn").addEventListener("click", () => openPreview(previewIndex + 1));
  $("pvx").addEventListener("click", cancelPreview);
  $("pv-cancel")?.addEventListener("click", cancelPreview);
  $("pv-apply")?.addEventListener("click", applyPreview);
  $("pv").addEventListener("click", event => { if (event.target === $("pv")) cancelPreview(); });
  $("pve").addEventListener("click", () => {
    const index = previewIndex;
    closePreview();
    selectCard(index, true);
    getCardRowEl(index)?.querySelector("[data-field='title']")?.focus({ preventScroll: true });
  });
  [
    ["pv-title", "title", "change card name"],
    ["pv-genre", "genre", "change card genre"],
    ["pv-loc", "loc", "change card place"],
    ["pv-year", "year", "change card year"],
    ["pv-code", "code", "change card abbreviation"],
    ["pv-role", "role", "change card job title"],
    ["pv-company", "company", "change card company"],
    ["pv-phone", "phone", "change card phone"],
    ["pv-email", "email", "change card email"],
    ["pv-website", "website", "change card website"],
    ["pv-address", "address", "change card address"],
    ["pv-notes", "notes", "change card note"],
    ["pv-qrtext", "qrText", "change card QR value"],
    ["pv-stx", "stx", "change card stamp text"],
    ["pv-left-margin", "leftMargin", "change card left margin text"],
    ["pv-doors", "doors", "change card doors text"],
    ["pv-side", "side", "change card right margin text"],
    ["pv-admit", "admitText", "change card top-left badge text"],
    ["pv-pass", "passText", "change card pass label text"],
    ["pv-stamp-year", "stampYear", "change card stamp year"]
  ].forEach(([id, field, label]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      if (previewIndex < 0) return;
      updateCard(previewIndex, { [field]: el.value });
      syncSidebarRowValues(previewIndex);
      scheduleRender();
    });
    bindContinuousHistory(el, label, `pv:${field}`);
  });
  [
    ["pv-zm", "zm", "pv-zm-val", v => `${v}%`, v => Number(v) / 100, "change photo zoom"],
    ["pv-px", "px", "pv-px-val", v => String(v), v => Number(v), "change horizontal photo position"],
    ["pv-py", "py", "pv-py-val", v => String(v), v => Number(v), "change vertical photo position"]
  ].forEach(([id, field, outId, fmt, parseFn, label]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      if (previewIndex < 0) return;
      if ($(outId)) $(outId).textContent = fmt(el.value);
      updateCard(previewIndex, { [field]: parseFn(el.value) });
      syncSidebarRowValues(previewIndex);
      scheduleRender();
    });
    bindContinuousHistory(el, label, `pv:${field}`);
  });
  $("pv-photo-btn")?.addEventListener("click", () => {
    if (previewIndex < 0) return;
    pendingPhotoUploadIndex = previewIndex;
    ensureSharedPhotoInput().click();
  });
  $("pv-photo-remove")?.addEventListener("click", () => {
    if (previewIndex >= 0) removeCardPhoto(previewIndex);
  });
  $("pv-crop-reset")?.addEventListener("click", () => {
    if (previewIndex < 0) return;
    updateCard(previewIndex, { zm: 1, px: 0, py: 0 });
    recordDiscrete("reset photo crop");
    syncSidebarRowValues(previewIndex);
    render();
  });
  const applyPvImageUrl = async () => {
    if (previewIndex < 0) return;
    const url = $("pv-url-in")?.value?.trim();
    if (!url) return;
    await setImage(previewIndex, () => processImageUrl(url));
  };
  $("pv-url-load")?.addEventListener("click", applyPvImageUrl);
  $("pv-url-in")?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyPvImageUrl();
    }
  });
  $("pv-qr-generate")?.addEventListener("click", () => {
    if (previewIndex < 0) return;
    const raw = $("pv-qrtext")?.value || "";
    if (!raw.trim()) {
      message("Paste a link first, then click Generate QR.");
      $("pv-qrtext")?.focus();
      return;
    }
    applyCardQrAction(previewIndex, raw, { fromPreview: true });
  });
  $("pv-qr-clear")?.addEventListener("click", () => applyCardQrAction(previewIndex, "", { fromPreview: true }));
  $("pv-qrtext")?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyCardQrAction(previewIndex, $("pv-qrtext")?.value || "", { fromPreview: true });
    }
  });
  $("pv-accent")?.addEventListener("input", event => {
    if (previewIndex < 0) return;
    updateCard(previewIndex, { ...hexToHS(event.target.value), autoAccent: false });
    syncSidebarRowValues(previewIndex);
    scheduleRender();
  });
  if ($("pv-accent")) bindContinuousHistory($("pv-accent"), "change card accent colour", "pv:accent");
  [
    ["pv-theme", "theme", "change card theme"],
    ["pv-stamp", "sk", "change card stamp"],
    ["pv-paper-pattern", "paperPattern", "change card paper pattern"],
    ["pv-paper-pattern-color-mode", "paperPatternColorMode", "change card pattern colour source"],
    ["pv-hardware", "cornerHardware", "change card corner hardware"]
  ].forEach(([id, field, label]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("change", () => {
      if (previewIndex < 0) return;
      updateCard(previewIndex, { [field]: el.value });
      recordDiscrete(label);
      buildRows();
      render();
    });
  });
  const clearCardOverrideFields = (fields, label) => {
    if (previewIndex < 0) return;
    const current = studioState.cards[previewIndex];
    if (!current) return;
    const next = { ...current };
    let changed = false;
    for (const key of fields) {
      if (key in next) {
        delete next[key];
        changed = true;
      }
    }
    if (!changed) return;
    cardIds.set(next, cardIdentity(current));
    studioState.cards = studioState.cards.map((item, idx) => idx === previewIndex ? next : item);
    recordDiscrete(label);
    buildRows();
    render();
  };
  [
    ["pv-vc-badge", "vcBadge", "change card badge mode", v => v],
    ["pv-nfc-platform", "nfcStyle", "change card NFC platform", v => v],
    ["pv-title-font", "titleFont", "change card title font", v => v],
    ["pv-sub-font", "subFont", "change card subtitle font", v => v],
    ["pv-grad-mode", "gradMode", "change card gradient style", v => v],
    ["pv-photo-filter", "photoFilter", "change card photo filter", v => Number(v)],
    ["pv-year-badge", "yearBadge", "change card year badge", v => Number(v)],
    ["pv-tear-style", "tearStyle", "change card tear line", v => Number(v)]
  ].forEach(([id, field, label, parseFn]) => {
    $(id)?.addEventListener("change", event => {
      if (previewIndex < 0) return;
      const raw = event.target.value;
      if (raw === "") {
        clearCardOverrideFields([field], `reset ${field}`);
        return;
      }
      updateCard(previewIndex, { [field]: parseFn(raw) });
      recordDiscrete(label);
      buildRows();
      render();
    });
  });
  [
    ["pv-nfc", "nfc", "change card NFC visibility"],
    ["pv-punch", "punchHole", "change card punch hole"],
    ["pv-center-title", "centerTitle", "change card title alignment"],
    ["pv-badge-washed", "yearBadgeWashed", "change card washed year badge"],
    ["pv-tear-notches", "tearNotches", "change card tear notches"],
    ["pv-halftone", "halftone", "change card halftone"],
    ["pv-stamp-auto", "stampAuto", "change card stamp colour mode"]
  ].forEach(([id, field, label]) => {
    $(id)?.addEventListener("change", event => {
      if (previewIndex < 0) return;
      const raw = event.target.value;
      if (raw === "") {
        clearCardOverrideFields([field], `reset ${field}`);
        return;
      }
      updateCard(previewIndex, { [field]: raw === "1" });
      recordDiscrete(label);
      buildRows();
      render();
    });
  });
  const bindPvRangeSlider = (id, field, outId, fmt, parseFn, label, contKey) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      if (previewIndex < 0) return;
      const raw = Number(el.value);
      if ($(outId)) $(outId).textContent = fmt(raw);
      updateCard(previewIndex, { [field]: parseFn(raw) });
      syncSidebarRowValues(previewIndex);
      scheduleRender();
      recordContinuous(label, contKey);
    });
    el.addEventListener("change", () => finishContinuous(label, contKey));
  };
  bindPvRangeSlider("pv-nfc-scale", "nfcScale", "pv-nfc-scale-val", v => `${v}%`, v => v, "change card NFC size", "pv:nfc-scale");
  bindPvRangeSlider("pv-title-scale", "titleScale", "pv-title-scale-val", v => `${v}%`, v => Number((v / 100).toFixed(2)), "change card title size", "pv:title-scale");
  bindPvRangeSlider("pv-sub-scale", "subScale", "pv-sub-scale-val", v => `${v}%`, v => v, "change card subtitle size", "pv:sub-scale");
  bindPvRangeSlider("pv-grad-angle", "gradientAngle", "pv-grad-angle-val", v => `${v}°`, v => v, "change card gradient angle", "pv:grad-angle");
  bindPvRangeSlider("pv-grad-spread", "gradientSpread", "pv-grad-spread-val", v => `${v}%`, v => v, "change card gradient spread", "pv:grad-spread");
  bindPvRangeSlider("pv-grain", "grain", "pv-grain-val", v => `${v}%`, v => v, "change card paper grain", "pv:grain");
  bindPvRangeSlider("pv-edge-wear", "edgeWear", "pv-edge-wear-val", v => `${v}%`, v => v, "change card vignette", "pv:edge-wear");
  bindPvRangeSlider("pv-scuffs", "scuffs", "pv-scuffs-val", v => `${v}%`, v => v, "change card surface scuffs", "pv:scuffs");
  bindPvRangeSlider("pv-scuff-rot", "scuffRotation", "pv-scuff-rot-val", v => `${v}°`, v => v, "change card scuff rotation", "pv:scuff-rot");
  bindPvRangeSlider("pv-paper-pattern-opacity", "paperPatternOpacity", "pv-paper-pattern-opacity-val", v => `${v}%`, v => v, "change card paper pattern strength", "pv:paper-pattern-opacity");
  bindPvRangeSlider("pv-paper-pattern-scale", "paperPatternScale", "pv-paper-pattern-scale-val", v => `${v}%`, v => v, "change card paper pattern scale", "pv:paper-pattern-scale");
  $("pv-paper-pattern-color")?.addEventListener("input", event => {
    if (previewIndex < 0) return;
    updateCard(previewIndex, { paperPatternColor: event.target.value, paperPatternColorMode: "custom" });
    syncPreviewControls();
    syncCardVisualPickers("pv", previewIndex);
    scheduleRender();
  });
  if ($("pv-paper-pattern-color")) bindContinuousHistory($("pv-paper-pattern-color"), "change card pattern colour", "pv:paper-pattern-color");
  mountWashSwatches("pv-pattern", {
    resetLabel: "Auto",
    resetTitle: "Use auto-contrast pattern colour",
    onPick: hex => {
      if (previewIndex < 0) return;
      updateCard(previewIndex, { paperPatternColor: hex, paperPatternColorMode: "custom" });
      recordDiscrete("change card pattern colour");
      buildRows();
      render();
    },
    onRainbow: () => {
      if (previewIndex < 0) return;
      updateCard(previewIndex, { paperPatternColorMode: "rainbow" });
      recordDiscrete("set card pattern colour to rainbow");
      buildRows();
      render();
    },
    onMatchInk: () => {
      if (previewIndex < 0) return;
      updateCard(previewIndex, { paperPatternColorMode: "auto" });
      recordDiscrete("set card pattern colour to auto");
      buildRows();
      render();
    }
  });
  $("pv-paper-pattern-seed-btn")?.addEventListener("click", () => {
    if (previewIndex < 0) return;
    const curSeed = studioState.cards[previewIndex]?.paperPatternSeed || studioState.paperPatternSeed;
    updateCard(previewIndex, { paperPatternSeed: nextPatternSeed(curSeed) });
    recordDiscrete("randomise card pattern seed");
    buildRows();
    render();
  });
  $("pv-paper-pattern-seed-reset")?.addEventListener("click", () => {
    clearCardOverrideFields(["paperPatternSeed"], "use shared pattern seed");
  });
  bindPvRangeSlider("pv-stamp-wear", "stampWear", "pv-stamp-wear-val", v => `${v}%`, v => v, "change card stamp wear", "pv:stamp-wear");
  [
    ["pv-pal-bg", "bg", "change card paper colour", "pv:pal-bg"],
    ["pv-pal-ink", "ink", "change card text colour", "pv:pal-ink"]
  ].forEach(([id, palKey, label, contKey]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      if (previewIndex < 0) return;
      const cur = studioState.cards[previewIndex]?.palette || {};
      updateCard(previewIndex, { palette: { ...cur, [palKey]: el.value } });
      syncSidebarRowValues(previewIndex);
      scheduleRender();
    });
    bindContinuousHistory(el, label, contKey);
  });
  $("pv-pal-tape")?.addEventListener("input", event => {
    if (previewIndex < 0) return;
    updateCard(previewIndex, { tape: event.target.value });
    syncSidebarRowValues(previewIndex);
    scheduleRender();
  });
  if ($("pv-pal-tape")) bindContinuousHistory($("pv-pal-tape"), "change card tape colour", "pv:tape");
  $("pv-stamp-color")?.addEventListener("input", event => {
    if (previewIndex < 0) return;
    updateCard(previewIndex, { stampColor: event.target.value, stampAuto: false });
    syncSidebarRowValues(previewIndex);
    scheduleRender();
  });
  if ($("pv-stamp-color")) bindContinuousHistory($("pv-stamp-color"), "change card stamp colour", "pv:stamp-color");
  const applyPreviewStampStylePatch = (patch, label, continuousKey = "") => {
    patchCardStampStyle(previewIndex, patch, label, continuousKey, { syncModal: true });
  };
  mountWashSwatches("pv", {
    onPick: hex => applyPreviewStampStylePatch({ washColor: hex, washColorMode: "custom" }, "change card stamp wash colour"),
    onMatchInk: () => applyPreviewStampStylePatch({ washColorMode: "same" }, "match card stamp wash colour to ink")
  });
  $("pv-stamp-wash-level")?.addEventListener("input", event => {
    applyPreviewStampStylePatch({ washLevel: Number(event.target.value) }, "change card stamp wash level", "pv:stamp-wash-level");
  });
  if ($("pv-stamp-wash-level")) bindContinuousHistory($("pv-stamp-wash-level"), "change card stamp wash level", "pv:stamp-wash-level");
  $("pv-stamp-wash-color")?.addEventListener("input", event => {
    applyPreviewStampStylePatch({ washColor: event.target.value, washColorMode: "custom" }, "change card stamp wash colour", "pv:stamp-wash-color");
  });
  if ($("pv-stamp-wash-color")) bindContinuousHistory($("pv-stamp-wash-color"), "change card stamp wash colour", "pv:stamp-wash-color");
  [
    ["pv-stamp-fill", "fillMode", "change card stamp ink style", v => v],
    ["pv-stamp-pattern", "pattern", "change card stamp pattern", v => v],
    ["pv-stamp-wash-mode", "washColorMode", "change card stamp wash colour mode", v => v],
    ["pv-stamp-inner-ring", "innerRing", "change card stamp inner frame", v => v === "1"],
    ["pv-stamp-show-year", "showYear", "change card stamp year toggle", v => v === "1"]
  ].forEach(([id, key, label, parseFn]) => {
    $(id)?.addEventListener("change", event => {
      if (previewIndex < 0) return;
      const raw = event.target.value;
      if (raw === "") {
        const curStyle = { ...(studioState.cards[previewIndex]?.stampStyle || {}) };
        delete curStyle[key];
        const nextCompact = compactStampStyle(curStyle);
        if (nextCompact) {
          updateCard(previewIndex, { stampStyle: nextCompact });
          recordDiscrete(label);
          buildRows();
          render();
        } else {
          clearCardOverrideFields(["stampStyle"], label);
        }
        return;
      }
      applyPreviewStampStylePatch({ [key]: parseFn(raw) }, label);
    });
  });
  $("pv-ticket-reset")?.addEventListener("click", () => {
    clearCardOverrideFields(["leftMargin", "doors", "side", "admitText", "passText", "vcBadge", "nfc", "nfcStyle", "nfcScale", "punchHole"], "reset card ticket details");
  });
  $("pv-look-reset")?.addEventListener("click", () => {
    clearCardOverrideFields(["titleFont", "titleScale", "subFont", "subScale", "centerTitle", "photoFilter", "halftone", "yearBadge", "yearBadgeWashed", "tearStyle", "tearNotches"], "reset card look & typography");
  });
  $("pv-pal-reset")?.addEventListener("click", () => {
    clearCardOverrideFields(["palette", "tape", "gradMode", "gradientAngle", "gradientSpread"], "reset card palette");
  });
  $("pv-wear-reset")?.addEventListener("click", () => {
    clearCardOverrideFields(["grain", "edgeWear", "scuffs", "scuffRotation", "paperPattern", "paperPatternOpacity", "paperPatternScale", "paperPatternColorMode", "paperPatternColor", "paperPatternSeed"], "reset card paper wear");
  });
  $("pv-edit-back-btn")?.addEventListener("click", () => {
    const idx = previewIndex;
    if (idx < 0) return;
    if ($("card-back") && !$("card-back").checked) {
      $("card-back").checked = true;
      readSettings();
    }
    applyPreview();
    openBackPreview(idx, { scope: "card" });
  });
  $("pv-stamp-style-reset")?.addEventListener("click", () => {
    clearCardOverrideFields(["sk", "stx", "stampYear", "extraStamps", "stampAuto", "stampColor", "stampStyle", "stampWear"], "reset card stamp style");
  });
  const applyPreviewBorderPatch = (patch, label, { continuousKey = "" } = {}) => {
    if (previewIndex < 0) return;
    const card = studioState.cards[previewIndex];
    if (!card) return;
    const cfg = renderConfig();
    const page = Math.floor(previewIndex / (currentLayout?.PER || 9));
    const resolved = resolveBorderConfig({ ...cfg, style: studioState.pageThemes[page] || cfg.style }, card);
    const nextBorder = sanitizeBorderPatch({
      style: resolved.style,
      width: resolved.width,
      inset: resolved.inset,
      opacity: resolved.opacity,
      glow: resolved.glow,
      colorMode: resolved.colorMode,
      color: resolved.color,
      pattern: resolved.pattern,
      corner: resolved.corner,
      cornerSize: resolved.cornerSize,
      ornament: resolved.ornament,
      wear: resolved.wear,
      inner: resolved.inner,
      ...patch
    });
    updateCard(previewIndex, { border: nextBorder });
    syncSidebarRowValues(previewIndex);
    if (continuousKey) {
      scheduleRender();
      recordContinuous(label, continuousKey);
    } else {
      recordDiscrete(label);
      buildRows();
      render();
    }
  };
  $("pv-border-style")?.addEventListener("change", event => {
    if (previewIndex < 0) return;
    const raw = event.target.value;
    if (raw === "") {
      clearCardOverrideFields(["border"], "use sheet border");
      return;
    }
    const styleId = Number(raw);
    const meta = getBorderStyleMeta(styleId);
    const current = studioState.cards[previewIndex];
    const resolved = resolveBorderConfig(renderConfig(), current);
    applyPreviewBorderPatch({ ...meta.defaults, wear: resolved.wear, style: styleId }, "change card border");
  });
  $("pv-border-reset")?.addEventListener("click", () => {
    clearCardOverrideFields(["border"], "use sheet border");
  });
  [
    ["pv-border-color-mode", "colorMode", "change card border colour mode"],
    ["pv-border-pattern", "pattern", "change card border pattern"],
    ["pv-border-corner", "corner", "change card border corner"],
    ["pv-border-ornament", "ornament", "change card corner ornament"]
  ].forEach(([id, key, label]) => {
    $(id)?.addEventListener("change", event => {
      applyPreviewBorderPatch({ [key]: event.target.value }, label);
    });
  });
  $("pv-border-inner")?.addEventListener("change", event => {
    applyPreviewBorderPatch({ inner: event.target.checked }, "toggle card inner border");
  });
  $("pv-border-color")?.addEventListener("input", event => {
    applyPreviewBorderPatch({ colorMode: "custom", color: event.target.value }, "change card border colour", { continuousKey: "pv:border-color" });
  });
  if ($("pv-border-color")) bindContinuousHistory($("pv-border-color"), "change card border colour", "pv:border-color");
  [
    ["pv-border-width", "width", "pv-border-width-val", v => Number(v).toFixed(1), "change card border width", "pv:border-width"],
    ["pv-border-inset", "inset", "pv-border-inset-val", v => Number(v).toFixed(1), "change card border inset", "pv:border-inset"],
    ["pv-border-opacity", "opacity", "pv-border-opacity-val", v => `${Math.round(Number(v))}%`, "change card border opacity", "pv:border-opacity"],
    ["pv-border-glow", "glow", "pv-border-glow-val", v => `${Math.round(Number(v))}%`, "change card border glow", "pv:border-glow"],
    ["pv-border-corner-size", "cornerSize", "pv-border-corner-size-val", v => String(v), "change card corner size", "pv:border-corner-size"],
    ["pv-border-wear", "wear", "pv-border-wear-val", v => `${Math.round(Number(v))}%`, "change card border wear", "pv:border-wear"]
  ].forEach(([id, key, outId, fmt, label, contKey]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", event => {
      const val = Number(event.target.value);
      if ($(outId)) $(outId).textContent = fmt(val);
      applyPreviewBorderPatch({ [key]: val }, label, { continuousKey: contKey });
    });
    el.addEventListener("change", () => finishContinuous(label, contKey));
  });
  const pvMountInputs = [...document.querySelectorAll("[data-pv-mount]")];
  pvMountInputs.forEach(input => {
    input.addEventListener("change", () => {
      if (previewIndex < 0) return;
      const mounts = applyMountCheckboxRule(pvMountInputs, input);
      if (!mounts) return;
      updateCard(previewIndex, { photoMounts: mounts.length ? mounts : [3] });
      recordDiscrete("change card photo mounts");
      buildRows();
      render();
    });
  });
  $("pv-mounts-reset")?.addEventListener("click", () => {
    clearCardOverrideFields(["photoMounts"], "use sheet photo mounts");
  });
  const applyPreviewStampEdit = (patch, label) => {
    if (previewIndex < 0) return;
    const st = resolveCardStamp(previewIndex, 0);
    const current = studioState.cards[previewIndex]?.stampPos;
    const next = sanitizeStampOverride({
      x: current?.x ?? st.nx,
      y: current?.y ?? st.ny,
      r: current?.r ?? st.r,
      scale: current?.scale ?? st.mult,
      ...patch
    });
    updateCard(previewIndex, { stampPos: next });
    patchLiveStampDom(previewIndex, 0);
    syncSidebarRowValues(previewIndex);
    scheduleRender();
    recordContinuous(label, "pv:stamp-pos");
  };
  $("pv-srot")?.addEventListener("input", event => {
    const angle = normalizeAngle(Number(event.target.value));
    if ($("pv-srot-val")) $("pv-srot-val").textContent = `${angle}°`;
    applyPreviewStampEdit({ r: angle }, "rotate stamp");
  });
  $("pv-srot")?.addEventListener("change", () => finishContinuous("rotate stamp", "pv:stamp-pos"));
  $("pv-sscale")?.addEventListener("input", event => {
    const scale = clampStampScale(Number(event.target.value) / 100);
    if ($("pv-sscale-val")) $("pv-sscale-val").textContent = `${Math.round(scale * 100)}%`;
    applyPreviewStampEdit({ scale }, "scale stamp");
  });
  $("pv-sscale")?.addEventListener("change", () => finishContinuous("scale stamp", "pv:stamp-pos"));
  $("pv-surprise")?.addEventListener("click", () => {
    if (previewIndex < 0) return;
    surpriseCards({ seed: generateSeed(), onlyIndex: previewIndex, actionLabel: "surprise card styling" });
  });
  $("pv-lock")?.addEventListener("click", () => {
    if (previewIndex < 0) return;
    toggleCardLock(previewIndex);
    syncPreviewControls();
  });
  $("pv-reset-stamp")?.addEventListener("click", () => {
    if (previewIndex < 0) return;
    const current = studioState.cards[previewIndex];
    if (current && (current.stampPos || current.stamp2Pos)) {
      const { stampPos: _p1, stamp2Pos: _p2, ...rest } = current;
      const next = { ...rest };
      cardIds.set(next, cardIdentity(current));
      studioState.cards = studioState.cards.map((item, idx) => idx === previewIndex ? next : item);
      recordDiscrete("reset stamp position");
      buildRows();
      render();
    }
  });
  $("pv-reset-style")?.addEventListener("click", () => {
    if (previewIndex >= 0) resetSingleCardStyling(previewIndex);
  });
  $("pv-copy-style")?.addEventListener("click", () => {
    if (previewIndex >= 0) copyStyleFromCard(previewIndex);
  });
  $("pv-paste-style")?.addEventListener("click", () => {
    if (previewIndex >= 0) pasteStyleToCards([previewIndex]);
  });
  $("pv-kind")?.addEventListener("change", event => {
    if (previewIndex < 0) return;
    const nextKind = event.target.value;
    const patch = nextKind ? { kind: nextKind } : { kind: "" };
    updateCard(previewIndex, patch);
    if (!nextKind) {
      const cur = studioState.cards[previewIndex];
      if (cur && "kind" in cur) {
        const { kind: _k, ...rest } = cur;
        const clean = { ...rest };
        cardIds.set(clean, cardIdentity(cur));
        studioState.cards = studioState.cards.map((c, ci) => (ci === previewIndex ? clean : c));
      }
    }
    recordDiscrete("change card type");
    syncPreviewControls();
    buildRows();
    render();
  });
  $("pv-print-note")?.addEventListener("change", event => {
    if (previewIndex < 0) return;
    updateCard(previewIndex, { printMemoryNote: Boolean(event.target.checked) });
    recordDiscrete("toggle print memory note");
    render();
  });
  $("pvsvg").addEventListener("click", downloadCardSvg);
  $("pvpdf")?.addEventListener("click", () => exportSingleCardPdf(previewIndex));
  $("pvpng").addEventListener("click", () => exportSingleCardPng(previewIndex));
  $("sheets").addEventListener("click", event => {
    if (event.target.closest(".pp, .st-ui")) return;
    const backElement = event.target.closest(".card-back[data-bi]");
    if (backElement) {
      openBackPreview(+backElement.dataset.bi);
      return;
    }
    const boxPage = event.target.closest("svg.box-template-page");
    if (boxPage) {
      openBoxCustomizer();
      return;
    }
    const cardElement = event.target.closest("[data-ci]");
    if (cardElement) {
      const multiMode = (event.ctrlKey || event.metaKey) ? "toggle" : (event.shiftKey ? "range" : "single");
      selectCard(+cardElement.dataset.ci, false, false, { multiMode });
      return;
    }
    if (event.target === $("sheets") || event.target.closest("svg.sheet")) {
      clearCardSelection();
    }
  });
  $("sheets").addEventListener("dblclick", event => {
    if (event.target.closest(".pp, .st-ui")) return;
    const cardElement = event.target.closest("[data-ci]");
    if (cardElement) openPreview(+cardElement.dataset.ci);
  });
  $("canvas-desk")?.addEventListener("click", event => {
    if (event.target === $("canvas-desk")) clearCardSelection();
  });
  bindRightInspectorEvents();
  document.addEventListener("keydown", event => {
    if ($("box-editor") && !$("box-editor").hidden) {
      if (event.key === "Escape") cancelBoxCustomizer();
      return;
    }
    if ($("pvb") && !$("pvb").hidden) {
      if (event.key === "Escape") cancelBackPreview();
      return;
    }
    if ($("pv").hidden) return;
    if (event.key === "Escape") {
      if (closeVisualThemeMenus(true)) return;
      cancelPreview();
      return;
    }
    if (event.target?.closest?.("#pv-tabs") || event.target?.matches?.("#pv input, #pv select, #pv textarea") || event.target?.closest?.(".st-hit")) return;
    if (event.key === "ArrowLeft") openPreview(previewIndex - 1);
    else if (event.key === "ArrowRight") openPreview(previewIndex + 1);
  });
  document.addEventListener("keydown", event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || isTextEditingTarget(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === "z" && event.shiftKey && history.canRedo) {
      event.preventDefault();
      redo();
    } else if (key === "y" && !event.shiftKey && history.canRedo) {
      event.preventDefault();
      redo();
    } else if (key === "z" && !event.shiftKey && history.canUndo) {
      event.preventDefault();
      undo();
    }
  });
  $("undo").addEventListener("click", undo);
  $("redo").addEventListener("click", redo);
  $("undo-toast-action").addEventListener("click", undo);
  bindHistoryControlEvents();

  const dial = $("dial");
  const angleFromEvent = event => {
    const rect = dial.getBoundingClientRect();
    return Math.atan2(event.clientX - (rect.left + rect.width / 2), -(event.clientY - (rect.top + rect.height / 2))) * 180 / Math.PI;
  };
  dial.addEventListener("pointerdown", event => {
    if (dial.getAttribute("aria-disabled") === "true") return;
    dial.setPointerCapture(event.pointerId);
    dial.dataset.dragging = "true";
    setGradientAngle(angleFromEvent(event), !event.shiftKey);
    recordContinuous("change gradient angle", "setting:gradient-angle");
  });
  dial.addEventListener("pointermove", event => {
    if (dial.dataset.dragging) {
      setGradientAngle(angleFromEvent(event), !event.shiftKey);
      recordContinuous("change gradient angle", "setting:gradient-angle");
    }
  });
  ["pointerup", "pointercancel"].forEach(name => dial.addEventListener(name, () => {
    delete dial.dataset.dragging;
    finishContinuous("change gradient angle", "setting:gradient-angle");
  }));
  dial.addEventListener("keydown", event => {
    if (dial.getAttribute("aria-disabled") === "true") return;
    const step = event.shiftKey ? 15 : 5;
    const delta = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step }[event.key];
    if (delta !== undefined) {
      event.preventDefault();
      setGradientAngle(studioState.gradientAngle + delta, false);
      recordContinuous("change gradient angle", "setting:gradient-angle");
    } else if (event.key === "Home") {
      event.preventDefault();
      setGradientAngle(180, false);
      recordContinuous("change gradient angle", "setting:gradient-angle");
    }
  });
  $("grad-angle-reset")?.addEventListener("click", () => {
    setGradientAngle(180, false);
    recordDiscrete("reset gradient angle");
  });

  const bindCardStageInteractions = container => {
    if (!container) return;
    container.addEventListener("pointerdown", event => {
      const rotTarget = event.target.closest(".st-rot-hit");
      if (rotTarget && moveStampsMode) {
        event.preventDefault();
        const index = Number(rotTarget.dataset.ci);
        let si = Number(rotTarget.dataset.si) === 1 ? 1 : 0;
        const cardGroup = rotTarget.closest("g[data-ci]:not(.st-ui)");
        const ctm = cardGroup.getScreenCTM();
        const st = resolveCardStamp(index, si);
        const pt = new DOMPoint(st.x, st.y).matrixTransform(ctm);
        const uiGroup = rotTarget.closest(".st-ui");
        const knobPt = new DOMPoint(0, Number(rotTarget.getAttribute("cy")) || -32).matrixTransform(uiGroup.getScreenCTM());
        const dKnob = Math.hypot(event.clientX - knobPt.x, event.clientY - knobPt.y);
        const dCenter = Math.hypot(event.clientX - pt.x, event.clientY - pt.y);
        if (dCenter < dKnob) {
          if (cardHasExtraStamp(index)) {
            const s0 = resolveCardStamp(index, 0);
            const s1 = resolveCardStamp(index, 1);
            const p0 = new DOMPoint(s0.x, s0.y).matrixTransform(ctm);
            const p1 = new DOMPoint(s1.x, s1.y).matrixTransform(ctm);
            si = Math.hypot(event.clientX - p1.x, event.clientY - p1.y) < Math.hypot(event.clientX - p0.x, event.clientY - p0.y) ? 1 : 0;
          }
          selectedStampIndex = si;
          selectCard(index);
          const targetSt = resolveCardStamp(index, si);
          rotTarget.setPointerCapture?.(event.pointerId);
          stampDragState = {
            mode: "move",
            index,
            stampIndex: si,
            startX: event.clientX,
            startY: event.clientY,
            startNx: targetSt.nx,
            startNy: targetSt.ny,
            cardScale: ctm.a,
            moved: false
          };
          return;
        }
        selectedStampIndex = si;
        selectCard(index);
        rotTarget.setPointerCapture?.(event.pointerId);
        stampDragState = { mode: "rotate", index, stampIndex: si, cx: pt.x, cy: pt.y, moved: false };
        return;
      }

      const stTarget = event.target.closest(".st-hit");
      if (stTarget && moveStampsMode) {
        event.preventDefault();
        const index = Number(stTarget.dataset.ci);
        const cardGroup = stTarget.closest("g[data-ci]:not(.st-ui)");
        const ctm = cardGroup.getScreenCTM();
        let si = Number(stTarget.dataset.si) === 1 ? 1 : 0;
        if (cardHasExtraStamp(index)) {
          const s0 = resolveCardStamp(index, 0);
          const s1 = resolveCardStamp(index, 1);
          const p0 = new DOMPoint(s0.x, s0.y).matrixTransform(ctm);
          const p1 = new DOMPoint(s1.x, s1.y).matrixTransform(ctm);
          si = Math.hypot(event.clientX - p1.x, event.clientY - p1.y) < Math.hypot(event.clientX - p0.x, event.clientY - p0.y) ? 1 : 0;
        }
        selectedStampIndex = si;
        selectCard(index);
        const st = resolveCardStamp(index, si);
        stTarget.setPointerCapture?.(event.pointerId);
        stampDragState = {
          mode: "move",
          index,
          stampIndex: si,
          startX: event.clientX,
          startY: event.clientY,
          startNx: st.nx,
          startNy: st.ny,
          cardScale: ctm.a,
          moved: false
        };
        return;
      }

      const target = event.target.closest(".pp");
      if (!target) return;
      const index = +target.dataset.ci, card = studioState.cards[index];
      if (!card?.img || !card.iw) return;
      event.preventDefault();
      target.setPointerCapture?.(event.pointerId);
      const cardGroup = target.closest("g[data-ci]:not(.st-ui)");
      const cardScale = cardGroup?.getScreenCTM()?.a || target.ownerSVGElement.getScreenCTM().a;
      const geom = getCardPhotoGeometry(index);
      activePpPointers.set(event.pointerId, { x: event.clientX, y: event.clientY, index });
      const sameCard = [...activePpPointers.entries()].filter(([, p]) => p.index === index);
      if (sameCard.length >= 2) {
        dragState = null;
        const [idA, pA] = sameCard[0];
        const [idB, pB] = sameCard[1];
        pinchState = {
          index,
          idA,
          idB,
          startDist: Math.max(10, Math.hypot(pB.x - pA.x, pB.y - pA.y)),
          startZm: card.zm || 1,
          startPx: card.px || 0,
          startPy: card.py || 0,
          midX: (pA.x + pB.x) / 2,
          midY: (pA.y + pB.y) / 2,
          scale: cardScale,
          ...geom
        };
        return;
      }
      dragState = {
        index,
        x: event.clientX,
        y: event.clientY,
        px: card.px || 0,
        py: card.py || 0,
        scale: cardScale,
        ...geom
      };
    });
    container.addEventListener("wheel", event => {
      const target = event.target.closest(".pp");
      if (!target || !dragPhotoMode || container.id !== "pvi") return;
      const index = +target.dataset.ci, card = studioState.cards[index];
      if (!card?.img || !card.iw) return;
      event.preventDefault();
      const rawDelta = event.deltaMode === 1 ? event.deltaY * 16 : (event.deltaMode === 2 ? event.deltaY * 120 : event.deltaY);
      if (!rawDelta) return;
      const sensitivity = event.ctrlKey ? 0.008 : 0.0022;
      const nextZm = Math.max(1, Math.min(3, Math.round((card.zm || 1) * Math.exp(-rawDelta * sensitivity) * 1000) / 1000));
      const updated = updateCard(index, { zm: nextZm });
      const geom = getCardPhotoGeometry(index);
      const box = fitBox(updated, geom.CH, geom.PS, geom.PH);
      if (box) patchLivePhotoDom(index, updated.px || 0, updated.py || 0, box, geom.isPolaroid, true);
      const actionKey = `card:${index}:photo-zoom`;
      recordContinuous("zoom card photo", actionKey);
      const prevTimer = photoZoomWheelTimers.get(index);
      if (prevTimer) clearTimeout(prevTimer);
      photoZoomWheelTimers.set(index, setTimeout(() => {
        photoZoomWheelTimers.delete(index);
        finishContinuous("zoom card photo", actionKey);
        saveSoon();
      }, 180));
    }, { passive: false });
    container.addEventListener("keydown", event => {
      const target = event.target.closest(".st-hit");
      if (!target || !moveStampsMode) return;
      const step = event.shiftKey ? 10 : 2;
      const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      if (!delta) return;
      event.preventDefault();
      const index = Number(target.dataset.ci);
      const si = Number(target.dataset.si) === 1 ? 1 : 0;
      selectedStampIndex = si;
      const CH = currentLayout?.CH || 239;
      const st = resolveCardStamp(index, si);
      const current = studioState.cards[index]?.[stampKeyFor(si)];
      const bounds = { CW, CH, effScale: st.scale };
      const clamped = clampStampNorm(st.nx + delta[0] / CW, st.ny + delta[1] / CH, bounds);
      const next = sanitizeStampOverride({
        x: clamped.nx,
        y: clamped.ny,
        r: current?.r ?? st.r,
        scale: current?.scale ?? st.mult
      }, bounds);
      updateCard(index, { [stampKeyFor(si)]: next });
      patchLiveStampDom(index, si);
      const resetAllStampsBtn = $("reset-all-stamps");
      if (resetAllStampsBtn) resetAllStampsBtn.hidden = false;
      recordContinuous("nudge stamp", `card:${index}:stamp-nudge:${si}`);
      saveSoon();
    });
    container.addEventListener("focusout", event => {
      const target = event.target.closest(".st-hit");
      if (!target) return;
      const index = Number(target.dataset.ci);
      const si = Number(target.dataset.si) === 1 ? 1 : 0;
      finishContinuous("nudge stamp", `card:${index}:stamp-nudge:${si}`);
    });
  };

  $("box-editor-preview")?.addEventListener("pointerdown", event => {
    if (!boxMoveStampsMode) return;
    const rotateTarget = event.target.closest?.(".box-stamp-rot-hit");
    const moveTarget = event.target.closest?.(".box-stamp-hit");
    const handle = rotateTarget || moveTarget;
    const target = handle?.closest(".box-stamp-target");
    if (!target) return;
    const matrix = target.getScreenCTM();
    if (!matrix) return;
    event.preventDefault();
    const inverse = matrix.inverse();
    const pointer = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
    const panelWidth = Number(target.dataset.panelWidth);
    const panelHeight = Number(target.dataset.panelHeight);
    const panelX = Number(target.dataset.panelX);
    const panelY = Number(target.dataset.panelY);
    const centerX = panelX + Number(target.dataset.x) * panelWidth;
    const centerY = panelY + Number(target.dataset.y) * panelHeight;
    const center = new DOMPoint(centerX, centerY).matrixTransform(matrix);
    handle.setPointerCapture?.(event.pointerId);
    boxStampDragState = {
      pointerId: event.pointerId,
      index: Number(target.dataset.boxStampIndex),
      mode: rotateTarget ? "rotate" : "move",
      inverse,
      cx: center.x,
      cy: center.y,
      offsetX: centerX - pointer.x,
      offsetY: centerY - pointer.y,
      panelX,
      panelY,
      panelWidth,
      panelHeight,
      startX: event.clientX,
      startY: event.clientY,
      moved: false
    };
  });

  const bindOrbitalStageDown = (stageId, getRotation, setDragState) => {
    $(stageId)?.addEventListener("pointerdown", event => {
      event.preventDefault();
      $(stageId)?.setPointerCapture?.(event.pointerId);
      const rot = getRotation();
      setDragState({
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startRx: rot.rx,
        startRy: rot.ry
      });
    });
  };
  bindOrbitalStageDown("box-3d-stage", () => box3dRotation, state => { box3dDragState = state; });
  bindOrbitalStageDown("pv-3d-stage", () => pv3dRotation, state => { pv3dDragState = state; });
  bindOrbitalStageDown("pvb-3d-stage", () => pvb3dRotation, state => { pvb3dDragState = state; });

  bindCardStageInteractions($("sheets"));
  bindCardStageInteractions($("pvi"));

  window.addEventListener("pointermove", event => {
    const handleCardDrag = (dragState, rotation, updateFn) => {
      if (!dragState || event.pointerId !== dragState.pointerId) return false;
      const dx = event.clientX - dragState.startX;
      const dy = event.clientY - dragState.startY;
      rotation.ry = dragState.startRy + dx * 0.65;
      rotation.rx = Math.max(-85, Math.min(85, dragState.startRx - dy * 0.65));
      updateFn();
      return true;
    };
    if (handleCardDrag(pv3dDragState, pv3dRotation, updatePv3dTransform)) return;
    if (handleCardDrag(pvb3dDragState, pvb3dRotation, updatePvb3dTransform)) return;
    if (handleCardDrag(box3dDragState, box3dRotation, updateBox3dTransform)) return;
    if (activePpPointers.has(event.pointerId)) {
      const entry = activePpPointers.get(event.pointerId);
      entry.x = event.clientX;
      entry.y = event.clientY;
    }

    if (pinchState) {
      const pA = activePpPointers.get(pinchState.idA);
      const pB = activePpPointers.get(pinchState.idB);
      if (!pA || !pB) return;
      const curDist = Math.max(10, Math.hypot(pB.x - pA.x, pB.y - pA.y));
      const curMidX = (pA.x + pB.x) / 2;
      const curMidY = (pA.y + pB.y) / 2;
      const nextZm = Math.max(1, Math.min(3, Math.round(pinchState.startZm * (curDist / pinchState.startDist) * 1000) / 1000));
      const curCard = studioState.cards[pinchState.index];
      const box = curCard ? fitBox({ ...curCard, zm: nextZm }, pinchState.CH, pinchState.PS, pinchState.PH) : null;
      if (!box) return;
      const dx = (curMidX - pinchState.midX) / pinchState.scale;
      const dy = (curMidY - pinchState.midY) / pinchState.scale;
      const px = box.mx > 0 ? Math.max(-100, Math.min(100, pinchState.startPx + dx / box.mx * 100)) : 0;
      const py = box.my > 0 ? Math.max(-100, Math.min(100, pinchState.startPy + dy / box.my * 100)) : 0;
      updateCard(pinchState.index, { zm: nextZm, px, py });
      recordContinuous("zoom and pan card photo", `card:${pinchState.index}:photo-pinch`);
      patchLivePhotoDom(pinchState.index, px, py, box, pinchState.isPolaroid, true);
      return;
    }

    if (boxStampDragState) {
      if (event.pointerId !== boxStampDragState.pointerId) return;
      const state = boxStampDragState;
      const stamp = normalizeBoxTemplateSettings(studioState.settings.boxTemplate).appearance.stamps[state.index];
      if (!stamp) return;
      if (state.mode === "rotate") {
        if (!state.moved && Math.hypot(event.clientX - state.startX, event.clientY - state.startY) < 2) return;
        const rawAngle = Math.atan2(event.clientX - state.cx, -(event.clientY - state.cy)) * 180 / Math.PI;
        const angle = normalizeAngle(event.shiftKey ? Math.round(rawAngle / 15) * 15 : rawAngle);
        if (Math.abs(angle - stamp.r) >= 0.1) {
          updateBoxStampData(state.index, { r: angle });
          patchBoxStampPreview(state.index);
          state.moved = true;
        }
      } else {
        if (!state.moved && Math.hypot(event.clientX - state.startX, event.clientY - state.startY) < 2) return;
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(state.inverse);
        const position = clampBoxStampPosition(
          (point.x + state.offsetX - state.panelX) / state.panelWidth,
          (point.y + state.offsetY - state.panelY) / state.panelHeight,
          stamp.scale,
          state.panelWidth,
          state.panelHeight
        );
        if (Math.abs(position.x - stamp.x) >= 0.0001 || Math.abs(position.y - stamp.y) >= 0.0001) {
          updateBoxStampData(state.index, position);
          patchBoxStampPreview(state.index);
          state.moved = true;
        }
      }
      return;
    }

    if (stampDragState) {
      const { mode, index, stampIndex: si } = stampDragState;
      const st = resolveCardStamp(index, si);
      const current = studioState.cards[index]?.[stampKeyFor(si)];
      if (mode === "rotate") {
        const raw = Math.atan2(event.clientX - stampDragState.cx, -(event.clientY - stampDragState.cy)) * 180 / Math.PI;
        const angle = normalizeAngle(event.shiftKey ? Math.round(raw / 15) * 15 : raw);
        const next = sanitizeStampOverride({
          x: current?.x ?? st.nx,
          y: current?.y ?? st.ny,
          r: angle,
          scale: current?.scale ?? st.mult
        });
        updateCard(index, { [stampKeyFor(si)]: next });
        patchLiveStampDom(index, si);
        stampDragState.moved = true;
      } else {
        if (!stampDragState.moved && Math.hypot(event.clientX - stampDragState.startX, event.clientY - stampDragState.startY) < 2) return;
        const dx = (event.clientX - stampDragState.startX) / stampDragState.cardScale;
        const dy = (event.clientY - stampDragState.startY) / stampDragState.cardScale;
        const CH = currentLayout?.CH || 239;
        const bounds = { CW, CH, effScale: st.scale };
        const raw = clampStampNorm(stampDragState.startNx + dx / CW, stampDragState.startNy + dy / CH, bounds);
        const snapped = snapStampNorm(raw.nx, raw.ny, {
          CW,
          CH,
          effScale: st.scale,
          snapEnabled: $("stamp-snap")?.checked ?? true,
          bypass: event.altKey || event.shiftKey
        });
        const next = sanitizeStampOverride({
          x: snapped.nx,
          y: snapped.ny,
          r: current?.r ?? st.r,
          scale: current?.scale ?? st.mult
        }, bounds);
        updateCard(index, { [stampKeyFor(si)]: next });
        patchLiveStampDom(index, si, snapped);
        stampDragState.moved = true;
      }
      return;
    }

    if (!dragState) return;
    const card = studioState.cards[dragState.index];
    const box = fitBox(card, currentLayout.CH, dragState.PS, dragState.PH);
    if (!box) return;
    const dx = (event.clientX - dragState.x) / dragState.scale;
    const dy = (event.clientY - dragState.y) / dragState.scale;
    const px = box.mx > 0 ? Math.max(-100, Math.min(100, dragState.px + dx / box.mx * 100)) : 0;
    const py = box.my > 0 ? Math.max(-100, Math.min(100, dragState.py + dy / box.my * 100)) : 0;
    updateCard(dragState.index, { px, py });
    recordContinuous("reposition card photo", `card:${dragState.index}:photo-position`);
    patchLivePhotoDom(dragState.index, px, py, box, dragState.isPolaroid);
  });
  ["pointerup", "pointercancel"].forEach(name => window.addEventListener(name, event => {
    activePpPointers.delete(event.pointerId);
    if (pv3dDragState && event.pointerId === pv3dDragState.pointerId) {
      pv3dDragState = null;
      return;
    }
    if (pvb3dDragState && event.pointerId === pvb3dDragState.pointerId) {
      pvb3dDragState = null;
      return;
    }
    if (box3dDragState && event.pointerId === box3dDragState.pointerId) {
      box3dDragState = null;
      return;
    }
    if (pinchState && (event.pointerId === pinchState.idA || event.pointerId === pinchState.idB || activePpPointers.size < 2)) {
      finishContinuous("zoom and pan card photo", `card:${pinchState.index}:photo-pinch`);
      pinchState = null;
      render();
      return;
    }
    if (boxStampDragState && event.pointerId === boxStampDragState.pointerId) {
      const { index, mode, moved } = boxStampDragState;
      boxStampDragState = null;
      if (moved) {
        renderBoxStampsEditor();
        recordDiscrete(mode === "rotate" ? "rotate box stamp" : "move box stamp");
        render();
      }
      return;
    }
    if (stampDragState) {
      const { mode, moved } = stampDragState;
      stampDragState = null;
      [$("sheets"), $("pvi")].forEach(root => root?.querySelectorAll(".st-snap-guide").forEach(node => node.remove()));
      if (moved) {
        recordDiscrete(mode === "rotate" ? "rotate stamp" : "move stamp");
        render();
      }
    }
    if (!dragState) return;
    finishContinuous("reposition card photo", `card:${dragState.index}:photo-position`);
    dragState = null;
    render();
  }));
}

function cycleTheme(direction) {
  const select = $("style");
  const options = [...select.options];
  const current = options.findIndex(option => option.value === select.value);
  select.value = options[(current + direction + options.length) % options.length].value;
  studioState.quickColors = undefined;
  syncQuickColorsControls({ rebuildStops: true });
  syncThemeDropdown();
  recordDiscrete("change theme");
  render();
}

function populateInspectorSelects() {
  const themeOpts = `<option value="">Same as sheet</option>${getGroupedThemes().map(([lbl, entries]) =>
    `<optgroup label="${escapeHtml(lbl)}">${entries.map(([key, t]) => `<option value="${key}">${escapeHtml(t.n)}</option>`).join("")}</optgroup>`
  ).join("")}`;
  const stampOpts = [["", "Same as sheet"], ["none", "No stamp"], ...Object.keys(STAMPS).map(key => [key, STAMPS[key].name || (key[0].toUpperCase() + key.slice(1))]), ["mixed", "Mixed"]]
    .map(([v, n]) => `<option value="${v}">${escapeHtml(n)}</option>`).join("");
  const borderOpts = [["", "Same as sheet"], ...BORDER_STYLES.map(s => [String(s.id), s.name])]
    .map(([v, n]) => `<option value="${v}">${escapeHtml(n)}</option>`).join("");
  const tfontOpts = [...($("tfont")?.options || [])].map(opt => [opt.value, opt.textContent]);
  const fontOpts = [["", "Same as sheet"], ...tfontOpts]
    .map(([v, n]) => `<option value="${escapeHtml(v)}">${escapeHtml(n)}</option>`).join("");
  const sfontOpts = [["", "Same as sheet"], ...[...($("sfont")?.options || [])].map(opt => [opt.value, opt.textContent])]
    .map(([v, n]) => `<option value="${escapeHtml(v)}">${escapeHtml(n)}</option>`).join("");
  const patOpts = PAPER_PATTERNS.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join("");
  const inspPatOpts = `<option value="">Same as sheet</option>${patOpts}`;

  if ($("paper-pattern") && !$("paper-pattern").options.length) $("paper-pattern").innerHTML = patOpts;
  if ($("insp-paper-pattern") && !$("insp-paper-pattern").options.length) $("insp-paper-pattern").innerHTML = inspPatOpts;
  if ($("card-back-paper-pattern") && !$("card-back-paper-pattern").options.length) $("card-back-paper-pattern").innerHTML = inspPatOpts;
  if ($("box-paper-pattern") && !$("box-paper-pattern").options.length) $("box-paper-pattern").innerHTML = patOpts;
  if ($("card-back-border-style") && !$("card-back-border-style").options.length) $("card-back-border-style").innerHTML = borderOpts;
  if ($("card-back-stamp-shape") && !$("card-back-stamp-shape").options.length) {
    const backStampOpts = [["", "Same as sheet"], ["none", "No stamp"], ...Object.keys(STAMPS).map(key => [key, STAMPS[key].name || (key[0].toUpperCase() + key.slice(1))])]
      .map(([v, n]) => `<option value="${v}">${escapeHtml(n)}</option>`).join("");
    $("card-back-stamp-shape").innerHTML = backStampOpts;
  }
  if ($("insp-theme") && !$("insp-theme").options.length) $("insp-theme").innerHTML = themeOpts;
  if ($("insp-stamp") && !$("insp-stamp").options.length) $("insp-stamp").innerHTML = stampOpts;
  if ($("insp-border-style") && !$("insp-border-style").options.length) $("insp-border-style").innerHTML = borderOpts;
  if ($("insp-title-font") && !$("insp-title-font").options.length) $("insp-title-font").innerHTML = fontOpts;
  if ($("insp-sub-font") && !$("insp-sub-font").options.length) $("insp-sub-font").innerHTML = sfontOpts;

  const keepPrefix = `<option value="__keep__">Mixed / No change</option>`;
  if ($("multi-theme") && !$("multi-theme").options.length) $("multi-theme").innerHTML = keepPrefix + themeOpts;
  if ($("multi-border-style") && !$("multi-border-style").options.length) $("multi-border-style").innerHTML = keepPrefix + borderOpts;
  if ($("multi-stamp") && !$("multi-stamp").options.length) $("multi-stamp").innerHTML = keepPrefix + stampOpts;
  if ($("multi-title-font") && !$("multi-title-font").options.length) $("multi-title-font").innerHTML = keepPrefix + fontOpts;
}

function syncRightInspector() {
  const insp = $("studio-inspector");
  if (!insp) return;
  populateInspectorSelects();
  const cardPanel = $("insp-card-panel");
  const multiPanel = $("insp-multi-panel");
  const docPanel = $("insp-doc-panel");
  const kicker = $("insp-kicker");
  const titleEl = $("insp-title");
  const subEl = $("insp-subtitle");
  const openModalBtn = $("insp-open-modal");
  const toDocBtn = $("insp-to-doc");

  const active = document.activeElement;
  const setVal = (id, val) => {
    const el = $(id);
    if (!el || active === el) return;
    el.value = String(val);
  };
  const triState = val => val === undefined ? "" : (val ? "1" : "0");

  const syncFooterAndSummary = () => {
    const idx = studioState.selectedCard;
    const card = idx >= 0 && idx < studioState.count ? studioState.cards[idx] : null;
    const thumb = $("sel-card-thumb");
    const selKicker = $("sel-card-kicker");
    const selTitle = $("sel-card-title");
    const selEdit = $("sel-card-edit");
    const selClear = $("sel-card-clear");
    if (card) {
      const src = card.img || card.imgUrl;
      if (thumb) thumb.style.backgroundImage = src ? `url(${JSON.stringify(String(src))})` : "";
      if (selKicker) selKicker.textContent = `Card #${idx + 1}`;
      if (selTitle) selTitle.textContent = card.title || "Untitled card";
      if (selEdit) selEdit.disabled = false;
      if (selClear) selClear.hidden = false;
    } else {
      if (thumb) thumb.style.backgroundImage = "";
      if (selKicker) selKicker.textContent = "Sheet";
      if (selTitle) selTitle.textContent = "No card selected";
      if (selEdit) selEdit.disabled = true;
      if (selClear) selClear.hidden = true;
    }
    if ($("card-tool-dup")) $("card-tool-dup").disabled = !card || studioState.count >= MAX_CARDS;
    if ($("card-tool-del")) $("card-tool-del").disabled = !card || studioState.count <= 1;

    const docSummary = $("doc-setup-summary");
    if (docSummary) {
      const paperTxt = $("paper")?.selectedOptions?.[0]?.textContent?.split(" (")[0] || "A4";
      const cardTxt = $("csize")?.selectedOptions?.[0]?.textContent || "Ticket (60 × 84 mm)";
      docSummary.textContent = `${paperTxt} · ${cardTxt}`;
    }

    const footerNote = $("insp-footer-note");
    if (footerNote) {
      if (selectedCards.size > 1) {
        footerNote.textContent = `Changes apply to all ${selectedCards.size} selected cards.`;
      } else if (card) {
        footerNote.textContent = `Changes apply to Card #${idx + 1} only.`;
      } else {
        footerNote.textContent = "Changes apply as sheet-wide defaults.";
      }
    }
  };

  if (selectedCards.size > 1) {
    if (cardPanel) cardPanel.hidden = true;
    if (multiPanel) multiPanel.hidden = false;
    if (docPanel) docPanel.hidden = true;
    if (kicker) kicker.textContent = "Multi-selection";
    if (titleEl) titleEl.textContent = `${selectedCards.size} cards selected`;
    if (subEl) subEl.textContent = "Bulk edits apply to all selected cards";
    if ($("multi-sel-count")) $("multi-sel-count").textContent = `${selectedCards.size} cards selected`;
    if (openModalBtn) openModalBtn.hidden = true;
    if (toDocBtn) toDocBtn.hidden = false;
    ["multi-theme", "multi-photo-filter", "multi-halftone", "multi-border-style", "multi-stamp", "multi-title-font", "multi-hardware"]
      .forEach(id => { if ($(id)) $(id).value = "__keep__"; });
    syncCardVisualPickers("multi");
    syncFooterAndSummary();
    return;
  }

  const idx = studioState.selectedCard;
  const card = idx >= 0 && idx < studioState.count ? studioState.cards[idx] : null;

  if (!card) {
    if (cardPanel) cardPanel.hidden = true;
    if (multiPanel) multiPanel.hidden = true;
    if (docPanel) docPanel.hidden = false;
    const per = currentLayout?.PER || 9;
    const pageCount = Math.max(1, Math.ceil(studioState.count / per));
    if (kicker) kicker.textContent = "Document & Page";
    if (titleEl) titleEl.textContent = $("sheet-title")?.value?.trim() || "Sheet properties";
    if (subEl) subEl.textContent = `Page ${studioState.activePage + 1} of ${pageCount} · Global defaults`;
    if (openModalBtn) openModalBtn.hidden = true;
    if (toDocBtn) toDocBtn.hidden = true;
    syncCardVisualPickers("doc");
    syncFooterAndSummary();
    return;
  }

  if (cardPanel) cardPanel.hidden = false;
  if (multiPanel) multiPanel.hidden = true;
  if (docPanel) docPanel.hidden = true;

  const isCustom = hasCustomCardStyling(card);
  if (kicker) kicker.textContent = `Card #${idx + 1}`;
  if (titleEl) titleEl.textContent = card.title || "Untitled card";
  if (subEl) subEl.textContent = isCustom ? "Custom overrides active" : "Inherits sheet defaults";
  if (openModalBtn) openModalBtn.hidden = false;
  if (toDocBtn) toDocBtn.hidden = false;

  const lockBtn = $("insp-lock");
  if (lockBtn) {
    const locked = Boolean(card.locked);
    lockBtn.setAttribute("aria-pressed", String(locked));
    lockBtn.classList.toggle("is-locked", locked);
    lockBtn.innerHTML = `${iconMarkup("lock")} ${locked ? "Locked" : "Keep"}`;
  }
  if ($("insp-delete")) $("insp-delete").disabled = studioState.count <= 1;
  if ($("insp-duplicate")) $("insp-duplicate").disabled = studioState.count >= MAX_CARDS;

  const isVisitingMode = isVisitingSize($("csize")?.value);
  const isMemoryMode = !isVisitingMode && resolveCardKind(card, studioState.settings) === "memory";
  if ($("insp-kind")?.closest(".insp-kind-fld")) $("insp-kind").closest(".insp-kind-fld").hidden = isVisitingMode;
  setVal("insp-kind", card.kind === "ticket" || card.kind === "album" || card.kind === "memory" ? card.kind : "");
  if ($("insp-title-label")) $("insp-title-label").textContent = isVisitingMode ? "Full name" : (isMemoryMode ? "Memory title" : "Artist / band name");
  if ($("insp-genre-lbl")) $("insp-genre-lbl").textContent = isMemoryMode ? "Short front caption" : "Genre";
  if ($("insp-loc-lbl")) $("insp-loc-lbl").textContent = isMemoryMode ? "Trip / place" : "Origin / place";
  if ($("insp-year-lbl")) $("insp-year-lbl").textContent = isMemoryMode ? "Date" : "Year";
  cardPanel?.querySelectorAll(".insp-band-fld").forEach(el => { el.hidden = isVisitingMode; });
  cardPanel?.querySelectorAll(".insp-code-fld").forEach(el => { el.hidden = isVisitingMode || isMemoryMode; });
  cardPanel?.querySelectorAll(".insp-vc-fld").forEach(el => { el.hidden = !isVisitingMode; });

  setVal("insp-title-in", card.title || "");
  setVal("insp-genre-in", card.genre || "");
  setVal("insp-loc-in", card.loc || "");
  setVal("insp-year-in", card.year || "");
  setVal("insp-code-in", card.code || "");
  setVal("insp-notes-in", card.notes || "");
  setVal("insp-print-note", card.printMemoryNote !== false);
  if ($("insp-print-note-wrap")) $("insp-print-note-wrap").hidden = !isMemoryMode;
  if ($("insp-notes-lbl")) $("insp-notes-lbl").textContent = isMemoryMode ? "Memory note / story (prints on back)" : "Collector / memory note";
  syncStyleClipboardButtons();
  setVal("insp-role-in", card.role ?? "");
  setVal("insp-company-in", card.company ?? "");
  setVal("insp-phone-in", card.phone ?? "");
  setVal("insp-email-in", card.email ?? "");
  setVal("insp-website-in", card.website ?? "");
  setVal("insp-address-in", card.address ?? "");
  setVal("insp-qrtext-in", card.qrText ?? "");
  const cfg = renderConfig();
  if ($("insp-qr-label")) {
    $("insp-qr-label").textContent = isVisitingMode
      ? "QR code text / link"
      : (cfg.cardBack ? "QR code link (Card Back)" : "QR code link (Card Front)");
  }
  if ($("insp-qrtext-in")) {
    $("insp-qrtext-in").placeholder = isVisitingMode ? "Auto (website / email / phone)" : "https://… (music / ticket URL)";
  }
  if ($("insp-qr-clear")) $("insp-qr-clear").disabled = !String(card.qrText || "").trim();
  const imgUrl = card.imgUrl || (String(card.img || "").startsWith("http") ? card.img : "");
  setVal("insp-url-in", imgUrl);
  if ($("insp-photo-remove")) $("insp-photo-remove").disabled = !(card.img || card.imgUrl);
  if ($("insp-refresh-photo")) $("insp-refresh-photo").disabled = !(imgUrl || String(card.title || "").trim());

  const zmVal = Math.round((card.zm || 1) * 100);
  const pxVal = card.px || 0;
  const pyVal = card.py || 0;
  setVal("insp-zm", zmVal);
  setVal("insp-px", pxVal);
  setVal("insp-py", pyVal);
  if ($("insp-zm-val")) $("insp-zm-val").textContent = `${zmVal}%`;
  if ($("insp-px-val")) $("insp-px-val").textContent = String(pxVal);
  if ($("insp-py-val")) $("insp-py-val").textContent = String(pyVal);
  setVal("insp-accent", hslToHex(card));

  const page = Math.floor(idx / (currentLayout?.PER || 9));
  const pageCfg = { ...cfg, style: studioState.pageThemes[page] || cfg.style };
  const effTheme = THEMES[card.theme] || THEMES[pageCfg.style] || THEMES.cream || {};
  setVal("insp-theme", card.theme || "");
  setVal("insp-pal-bg", normalizeHex(card.palette?.bg || effTheme.bg, "#f2eadb"));
  setVal("insp-pal-ink", normalizeHex(card.palette?.ink || effTheme.ink, "#1b1a19"));
  setVal("insp-pal-tape", normalizeHex(card.tape || effTheme.tape, "#d8b46b"));
  setVal("insp-grad-mode", card.gradMode || "");
  const effAngle = card.gradientAngle ?? cfg.gradientAngle ?? 180;
  const effSpread = card.gradientSpread ?? cfg.gradientSpread ?? 32;
  setVal("insp-grad-angle", effAngle);
  setVal("insp-grad-spread", effSpread);
  if ($("insp-grad-angle-val")) $("insp-grad-angle-val").textContent = `${effAngle}°`;
  if ($("insp-grad-spread-val")) $("insp-grad-spread-val").textContent = `${effSpread}%`;
  setVal("insp-photo-filter", card.photoFilter !== undefined ? String(card.photoFilter) : "");
  setVal("insp-halftone", triState(card.halftone));
  if ($("insp-pal-reset")) {
    $("insp-pal-reset").hidden = !Boolean(card.palette || card.tape || card.gradMode || card.gradientAngle !== undefined || card.gradientSpread !== undefined);
  }

  const effGrain = card.grain ?? cfg.grain ?? 15;
  const effEw = card.edgeWear ?? cfg.edgeWear ?? 0;
  const effSc = card.scuffs ?? cfg.scuffs ?? 0;
  const effScRot = card.scuffRotation ?? cfg.scuffRotation ?? 0;
  const effPatOp = card.paperPatternOpacity ?? cfg.paperPatternOpacity ?? 24;
  setVal("insp-grain", effGrain);
  setVal("insp-edge-wear", effEw);
  setVal("insp-scuffs", effSc);
  setVal("insp-scuff-rot", effScRot);
  setVal("insp-paper-pattern", card.paperPattern || "");
  setVal("insp-paper-pattern-opacity", effPatOp);
  if ($("insp-grain-val")) $("insp-grain-val").textContent = `${effGrain}%`;
  if ($("insp-edge-wear-val")) $("insp-edge-wear-val").textContent = `${effEw}%`;
  if ($("insp-scuffs-val")) $("insp-scuffs-val").textContent = `${effSc}%`;
  if ($("insp-scuff-rot-val")) $("insp-scuff-rot-val").textContent = `${effScRot}°`;
  if ($("insp-paper-pattern-opacity-val")) $("insp-paper-pattern-opacity-val").textContent = `${effPatOp}%`;
  syncCardPatternControls("insp", card, cfg);
  if ($("insp-wear-reset")) {
    $("insp-wear-reset").hidden = !["grain", "edgeWear", "scuffs", "scuffRotation", "paperPattern", "paperPatternOpacity", "paperPatternScale", "paperPatternColorMode", "paperPatternColor", "paperPatternSeed"].some(k => card[k] !== undefined && card[k] !== "");
  }

  setVal("insp-title-font", card.titleFont || "");
  setVal("insp-sub-font", card.subFont || "");
  const effTitleScale = Math.round((card.titleScale ?? (cfg.titleScale || 85) / 100) * 100);
  setVal("insp-title-scale", effTitleScale);
  if ($("insp-title-scale-val")) $("insp-title-scale-val").textContent = `${effTitleScale}%`;
  const effSubScale = Math.round((card.subScale ?? cfg.subScale ?? 100) > 3
    ? (card.subScale ?? cfg.subScale ?? 100)
    : (card.subScale ?? 1) * 100);
  setVal("insp-sub-scale", effSubScale);
  if ($("insp-sub-scale-val")) $("insp-sub-scale-val").textContent = `${effSubScale}%`;
  setVal("insp-center-title", triState(card.centerTitle));
  setVal("insp-year-badge", card.yearBadge !== undefined ? String(card.yearBadge) : "");
  setVal("insp-badge-washed", triState(card.yearBadgeWashed));
  setVal("insp-tear-style", card.tearStyle !== undefined ? String(card.tearStyle) : "");
  setVal("insp-tear-notches", triState(card.tearNotches));
  if ($("insp-look-reset")) {
    $("insp-look-reset").hidden = !["titleFont", "titleScale", "subFont", "subScale", "centerTitle", "photoFilter", "halftone", "yearBadge", "yearBadgeWashed", "tearStyle", "tearNotches"]
      .some(k => card[k] !== undefined && card[k] !== "");
  }

  setVal("insp-left-margin", card.leftMargin ?? "");
  setVal("insp-side", card.side ?? "");
  setVal("insp-doors", card.doors ?? "");
  setVal("insp-admit", card.admitText ?? "");
  setVal("insp-pass", card.passText ?? "");
  setVal("insp-vc-badge", card.vcBadge || "");
  if ($("insp-ticket-reset")) {
    $("insp-ticket-reset").hidden = !["leftMargin", "doors", "side", "admitText", "passText", "vcBadge"]
      .some(k => card[k] !== undefined && card[k] !== "");
  }

  const hasCardBorder = Boolean(card.border && typeof card.border === "object");
  setVal("insp-border-style", hasCardBorder ? String(card.border.style ?? cfg.borderStyle ?? 0) : "");
  if ($("insp-border-reset")) $("insp-border-reset").hidden = !hasCardBorder;
  setVal("insp-hardware", card.cornerHardware || "");
  setVal("insp-punch", triState(card.punchHole));

  setVal("insp-stamp", card.sk || "");
  setVal("insp-stx", card.stx || "");
  setVal("insp-stamp-year", card.stampYear ?? "");
  setVal("insp-stamp-auto", triState(card.stampAuto));
  setVal("insp-stamp-color", normalizeHex(card.stampColor || cfg.stampColor, "#d9322f"));
  const inspResolvedStamp = resolveStampStyle(cfg, card);
  const inspEffFill = card.stampStyle?.fillMode || inspResolvedStamp.fillMode;
  const inspEffWashLevel = card.stampStyle?.washLevel ?? inspResolvedStamp.washLevel ?? 14;
  const inspEffWashMode = card.stampStyle?.washColorMode || "";
  const inspEffWashColor = normalizeHex(card.stampStyle?.washColor || inspResolvedStamp.washColor, "#d9322f");
  setVal("insp-stamp-fill", card.stampStyle?.fillMode || "");
  setVal("insp-stamp-wash-level", inspEffWashLevel);
  if ($("insp-stamp-wash-level-val")) $("insp-stamp-wash-level-val").textContent = `${Math.round(inspEffWashLevel)}%`;
  setVal("insp-stamp-wash-mode", inspEffWashMode);
  setVal("insp-stamp-wash-color", inspEffWashColor);
  if ($("insp-stamp-wash-controls")) $("insp-stamp-wash-controls").hidden = inspEffFill !== "tinted";
  syncWashSwatches("insp", (inspEffWashMode || inspResolvedStamp.washColorMode) === "custom", inspEffWashColor);
  const st = resolveCardStamp(idx, 0);
  const rotDeg = Math.round(st.r || 0);
  const scalePct = Math.round((st.mult || 1) * 100);
  setVal("insp-srot", rotDeg);
  setVal("insp-sscale", scalePct);
  if ($("insp-srot-val")) $("insp-srot-val").textContent = `${rotDeg}°`;
  if ($("insp-sscale-val")) $("insp-sscale-val").textContent = `${scalePct}%`;

  setVal("insp-nfc", triState(card.nfc));
  setVal("insp-nfc-platform", card.nfcStyle || "");
  const effNfcScale = card.nfcScale ?? cfg.nfcScale ?? 100;
  setVal("insp-nfc-scale", effNfcScale);
  if ($("insp-nfc-scale-val")) $("insp-nfc-scale-val").textContent = `${effNfcScale}%`;

  if ($("insp-reset-stamp")) $("insp-reset-stamp").disabled = !(card.stampPos || card.stamp2Pos);
  if ($("insp-stamp-style-reset")) {
    $("insp-stamp-style-reset").hidden = !["sk", "stx", "stampYear", "extraStamps", "stampAuto", "stampColor", "stampStyle", "stampWear"]
      .some(k => card[k] !== undefined && card[k] !== "" && (!Array.isArray(card[k]) || card[k].length));
  }
  if ($("insp-reset-style")) $("insp-reset-style").hidden = !isCustom;
  if (cardPanel && (!active?.classList?.contains("color-hex") || !cardPanel.contains(active))) {
    syncColorHexFields(cardPanel);
  }
  syncCardVisualPickers("insp", idx);
  syncFooterAndSummary();
}

function applyCardQrAction(idx, rawValue, { fromPreview = false } = {}) {
  if (idx < 0 || !studioState.cards[idx]) return;
  const clean = String(rawValue || "").trim();
  updateCard(idx, { qrText: clean });
  if ($("pv-qrtext")) $("pv-qrtext").value = clean;
  if ($("insp-qrtext-in")) $("insp-qrtext-in").value = clean;
  if ($("pv-qr-clear")) $("pv-qr-clear").disabled = !clean;
  if ($("insp-qr-clear")) $("insp-qr-clear").disabled = !clean;
  recordDiscrete(clean ? "generate card QR" : "clear card QR");
  syncSidebarRowValues(idx);
  render();
  if (!clean) {
    message("Removed QR code from card.");
    showUndoToast("Removed QR code from card.");
  } else if (isVisitingSize($("csize")?.value)) {
    message("QR code generated on card.");
    showUndoToast("QR code generated on card.");
  } else if (Boolean($("card-back")?.checked)) {
    message("QR code generated on Card Back.");
    showUndoToast("QR code generated on Card Back.");
  } else {
    message("QR code generated on Card Front.");
    showUndoToast("QR code generated on Card Front.");
  }
}

function bindRightInspectorEvents() {
  $("insp-to-doc")?.addEventListener("click", () => clearCardSelection());
  $("insp-copy-style")?.addEventListener("click", () => {
    if (studioState.selectedCard >= 0) copyStyleFromCard(studioState.selectedCard);
  });
  $("insp-paste-style")?.addEventListener("click", () => {
    if (studioState.selectedCard >= 0) pasteStyleToCards([studioState.selectedCard]);
  });
  $("insp-export-png")?.addEventListener("click", () => exportSingleCardPng(studioState.selectedCard));
  $("insp-export-pdf")?.addEventListener("click", () => exportSingleCardPdf(studioState.selectedCard));
  $("insp-kind")?.addEventListener("change", event => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    const nextKind = event.target.value;
    if (nextKind) {
      updateCard(idx, { kind: nextKind });
    } else {
      const cur = studioState.cards[idx];
      if (cur && "kind" in cur) {
        const { kind: _k, ...rest } = cur;
        const clean = { ...rest };
        cardIds.set(clean, cardIdentity(cur));
        studioState.cards = studioState.cards.map((c, ci) => (ci === idx ? clean : c));
      }
    }
    recordDiscrete("change card type");
    buildRows();
    render();
  });
  $("insp-print-note")?.addEventListener("change", event => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    updateCard(idx, { printMemoryNote: Boolean(event.target.checked) });
    recordDiscrete("toggle print memory note");
    render();
  });
  $("insp-open-modal")?.addEventListener("click", () => {
    if (studioState.selectedCard >= 0) openPreview(studioState.selectedCard);
  });
  $("insp-lock")?.addEventListener("click", () => {
    if (studioState.selectedCard >= 0) toggleCardLock(studioState.selectedCard);
  });
  $("insp-surprise")?.addEventListener("click", () => {
    if (studioState.selectedCard >= 0) {
      surpriseCards({ seed: generateSeed(), onlyIndex: studioState.selectedCard, actionLabel: "surprise card styling" });
    }
  });
  $("insp-duplicate")?.addEventListener("click", () => {
    const idx = studioState.selectedCard;
    if (idx < 0 || studioState.count >= MAX_CARDS) return;
    const duplicate = { ...studioState.cards[idx] };
    cardIds.set(duplicate, ++nextCardId);
    studioState.cards = [...studioState.cards.slice(0, idx + 1), duplicate, ...studioState.cards.slice(idx + 1)];
    studioState.count++;
    studioState.selectedCard = idx + 1;
    selectedCards = new Set([idx + 1]);
    $("count").value = studioState.count;
    recordDiscrete("duplicate card");
    buildRows();
    render();
  });
  $("insp-delete")?.addEventListener("click", () => {
    const idx = studioState.selectedCard;
    if (idx < 0 || studioState.count <= 1) return;
    studioState.cards = studioState.cards.filter((_, cardIndex) => cardIndex !== idx);
    studioState.count--;
    studioState.selectedCard = Math.min(idx, studioState.count - 1);
    selectedCards = new Set([studioState.selectedCard]);
    $("count").value = studioState.count;
    recordDiscrete("delete card");
    buildRows();
    render();
    showUndoToast("Card deleted.");
  });

  [
    ["insp-title-in", "title", "change card name"],
    ["insp-genre-in", "genre", "change card genre"],
    ["insp-loc-in", "loc", "change card place"],
    ["insp-year-in", "year", "change card year"],
    ["insp-code-in", "code", "change card abbreviation"],
    ["insp-role-in", "role", "change card job title"],
    ["insp-company-in", "company", "change card company"],
    ["insp-phone-in", "phone", "change card phone"],
    ["insp-email-in", "email", "change card email"],
    ["insp-website-in", "website", "change card website"],
    ["insp-address-in", "address", "change card address"],
    ["insp-notes-in", "notes", "change card note"],
    ["insp-qrtext-in", "qrText", "change card QR value"],
    ["insp-left-margin", "leftMargin", "change card left margin text"],
    ["insp-side", "side", "change card right margin text"],
    ["insp-doors", "doors", "change card doors text"],
    ["insp-admit", "admitText", "change card top-left badge text"],
    ["insp-pass", "passText", "change card pass label text"],
    ["insp-stx", "stx", "change card stamp text"],
    ["insp-stamp-year", "stampYear", "change card stamp year"]
  ].forEach(([id, field, label]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      updateCard(idx, { [field]: el.value });
      const row = getCardRowEl(idx);
      if (row && (field === "title" || field === "genre" || field === "year" || field === "role" || field === "company")) {
        syncSidebarRowValues(idx);
      }
      scheduleRender();
    });
    bindContinuousHistory(el, label, `insp:${field}`);
  });

  $("insp-photo-btn")?.addEventListener("click", () => {
    if (studioState.selectedCard < 0) return;
    pendingPhotoUploadIndex = studioState.selectedCard;
    ensureSharedPhotoInput().click();
  });
  $("insp-photo-remove")?.addEventListener("click", () => {
    if (studioState.selectedCard >= 0) removeCardPhoto(studioState.selectedCard);
  });
  $("insp-crop-reset")?.addEventListener("click", () => {
    if (studioState.selectedCard < 0) return;
    updateCard(studioState.selectedCard, { zm: 1, px: 0, py: 0 });
    recordDiscrete("reset photo crop");
    render();
  });
  $("card-back")?.addEventListener("change", () => {
    if (studioState.selectedCard >= 0) syncRightInspector();
  });
  $("insp-url-load")?.addEventListener("click", async () => {
    const idx = studioState.selectedCard;
    const url = $("insp-url-in")?.value?.trim();
    if (idx < 0 || !url) return;
    await setImage(idx, () => processImageUrl(url));
  });
  $("insp-qr-generate")?.addEventListener("click", () => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    const raw = $("insp-qrtext-in")?.value || "";
    if (!raw.trim()) {
      message("Paste a link first, then click Generate QR.");
      $("insp-qrtext-in")?.focus();
      return;
    }
    applyCardQrAction(idx, raw, { fromPreview: false });
  });
  $("insp-qr-clear")?.addEventListener("click", () => applyCardQrAction(studioState.selectedCard, "", { fromPreview: false }));
  $("insp-qrtext-in")?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyCardQrAction(studioState.selectedCard, $("insp-qrtext-in")?.value || "", { fromPreview: false });
    }
  });
  $("insp-refresh-photo")?.addEventListener("click", async () => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    await refreshCardPhotos({ indices: [idx], quietIfNone: false, repairBroken: true, forceRequeryIfDead: true });
  });

  [
    ["insp-zm", "zm", "insp-zm-val", v => `${v}%`, v => Number(v) / 100, "change photo zoom"],
    ["insp-px", "px", "insp-px-val", v => String(v), v => Number(v), "change horizontal photo position"],
    ["insp-py", "py", "insp-py-val", v => String(v), v => Number(v), "change vertical photo position"]
  ].forEach(([id, field, outId, fmt, parseFn, label]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      if (studioState.selectedCard < 0) return;
      if ($(outId)) $(outId).textContent = fmt(el.value);
      updateCard(studioState.selectedCard, { [field]: parseFn(el.value) });
      scheduleRender();
    });
    bindContinuousHistory(el, label, `insp:${field}`);
  });

  $("insp-accent")?.addEventListener("input", event => {
    if (studioState.selectedCard < 0) return;
    updateCard(studioState.selectedCard, { ...hexToHS(event.target.value), autoAccent: false });
    scheduleRender();
  });
  if ($("insp-accent")) bindContinuousHistory($("insp-accent"), "change card accent colour", "insp:accent");

  [
    ["insp-theme", "theme", "change card theme"],
    ["insp-stamp", "sk", "change card stamp"],
    ["insp-paper-pattern", "paperPattern", "change card paper pattern"],
    ["insp-paper-pattern-color-mode", "paperPatternColorMode", "change card pattern colour source"],
    ["insp-hardware", "cornerHardware", "change card corner hardware"]
  ].forEach(([id, field, label]) => {
    $(id)?.addEventListener("change", event => {
      if (studioState.selectedCard < 0) return;
      updateCard(studioState.selectedCard, { [field]: event.target.value });
      recordDiscrete(label);
      buildRows();
      render();
    });
  });

  [
    ["insp-pal-bg", "bg", "change card paper colour", "insp:pal-bg"],
    ["insp-pal-ink", "ink", "change card text colour", "insp:pal-ink"]
  ].forEach(([id, palKey, label, contKey]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      const cur = studioState.cards[idx]?.palette || {};
      updateCard(idx, { palette: { ...cur, [palKey]: el.value } });
      scheduleRender();
    });
    bindContinuousHistory(el, label, contKey);
  });

  $("insp-pal-tape")?.addEventListener("input", event => {
    if (studioState.selectedCard < 0) return;
    updateCard(studioState.selectedCard, { tape: event.target.value });
    scheduleRender();
  });
  if ($("insp-pal-tape")) bindContinuousHistory($("insp-pal-tape"), "change card tape colour", "insp:tape");

  $("insp-stamp-color")?.addEventListener("input", event => {
    if (studioState.selectedCard < 0) return;
    updateCard(studioState.selectedCard, { stampColor: event.target.value, stampAuto: false });
    scheduleRender();
  });
  if ($("insp-stamp-color")) bindContinuousHistory($("insp-stamp-color"), "change card stamp colour", "insp:stamp-color");
  mountWashSwatches("insp", {
    onPick: hex => patchCardStampStyle(studioState.selectedCard, { washColor: hex, washColorMode: "custom" }, "change card stamp wash colour"),
    onMatchInk: () => patchCardStampStyle(studioState.selectedCard, { washColorMode: "same" }, "match card stamp wash colour to ink")
  });
  $("insp-stamp-wash-level")?.addEventListener("input", event => {
    patchCardStampStyle(studioState.selectedCard, { washLevel: Number(event.target.value) }, "change card stamp wash level", "insp:stamp-wash-level");
  });
  if ($("insp-stamp-wash-level")) bindContinuousHistory($("insp-stamp-wash-level"), "change card stamp wash level", "insp:stamp-wash-level");
  $("insp-stamp-wash-color")?.addEventListener("input", event => {
    patchCardStampStyle(studioState.selectedCard, { washColor: event.target.value, washColorMode: "custom" }, "change card stamp wash colour", "insp:stamp-wash-color");
  });
  if ($("insp-stamp-wash-color")) bindContinuousHistory($("insp-stamp-wash-color"), "change card stamp wash colour", "insp:stamp-wash-color");
  [
    ["insp-stamp-fill", "fillMode", "change card stamp ink style"],
    ["insp-stamp-wash-mode", "washColorMode", "change card stamp wash colour mode"]
  ].forEach(([id, key, label]) => {
    $(id)?.addEventListener("change", event => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      const raw = event.target.value;
      if (raw === "") {
        const curStyle = { ...(studioState.cards[idx]?.stampStyle || {}) };
        delete curStyle[key];
        const nextCompact = compactStampStyle(curStyle);
        if (nextCompact) {
          updateCard(idx, { stampStyle: nextCompact });
          recordDiscrete(label);
          buildRows();
          render();
        } else {
          clearCardOverrideFields(["stampStyle"], label);
        }
        return;
      }
      patchCardStampStyle(idx, { [key]: raw }, label);
    });
  });

  [
    ["insp-vc-badge", "vcBadge", "change card badge mode", v => v],
    ["insp-nfc-platform", "nfcStyle", "change card NFC platform", v => v],
    ["insp-title-font", "titleFont", "change card title font", v => v],
    ["insp-sub-font", "subFont", "change card subtitle font", v => v],
    ["insp-grad-mode", "gradMode", "change card gradient style", v => v],
    ["insp-photo-filter", "photoFilter", "change card photo filter", v => Number(v)],
    ["insp-year-badge", "yearBadge", "change card year badge", v => Number(v)],
    ["insp-tear-style", "tearStyle", "change card tear line", v => Number(v)]
  ].forEach(([id, field, label, parseFn]) => {
    $(id)?.addEventListener("change", event => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      const raw = event.target.value;
      if (raw === "") {
        clearCardFieldsByIndex(idx, [field], `reset ${field}`);
        return;
      }
      updateCard(idx, { [field]: parseFn(raw) });
      recordDiscrete(label);
      buildRows();
      render();
    });
  });

  [
    ["insp-nfc", "nfc", "change card NFC visibility"],
    ["insp-punch", "punchHole", "change card punch hole"],
    ["insp-center-title", "centerTitle", "change card title alignment"],
    ["insp-badge-washed", "yearBadgeWashed", "change card washed year badge"],
    ["insp-tear-notches", "tearNotches", "change card tear notches"],
    ["insp-halftone", "halftone", "change card halftone"],
    ["insp-stamp-auto", "stampAuto", "change card stamp colour mode"]
  ].forEach(([id, field, label]) => {
    $(id)?.addEventListener("change", event => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      const raw = event.target.value;
      if (raw === "") {
        clearCardFieldsByIndex(idx, [field], `reset ${field}`);
        return;
      }
      updateCard(idx, { [field]: raw === "1" });
      recordDiscrete(label);
      buildRows();
      render();
    });
  });

  const bindInspRange = (id, field, outId, fmt, parseFn, label, contKey) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      const raw = Number(el.value);
      if ($(outId)) $(outId).textContent = fmt(raw);
      updateCard(idx, { [field]: parseFn(raw) });
      scheduleRender();
      recordContinuous(label, contKey);
    });
    el.addEventListener("change", () => finishContinuous(label, contKey));
  };
  bindInspRange("insp-nfc-scale", "nfcScale", "insp-nfc-scale-val", v => `${v}%`, v => v, "change card NFC size", "insp:nfc-scale");
  bindInspRange("insp-title-scale", "titleScale", "insp-title-scale-val", v => `${v}%`, v => Number((v / 100).toFixed(2)), "change card title size", "insp:title-scale");
  bindInspRange("insp-sub-scale", "subScale", "insp-sub-scale-val", v => `${v}%`, v => v, "change card subtitle size", "insp:sub-scale");
  bindInspRange("insp-grad-angle", "gradientAngle", "insp-grad-angle-val", v => `${v}°`, v => v, "change card gradient angle", "insp:grad-angle");
  bindInspRange("insp-grad-spread", "gradientSpread", "insp-grad-spread-val", v => `${v}%`, v => v, "change card gradient spread", "insp:grad-spread");
  bindInspRange("insp-grain", "grain", "insp-grain-val", v => `${v}%`, v => v, "change card paper grain", "insp:grain");
  bindInspRange("insp-edge-wear", "edgeWear", "insp-edge-wear-val", v => `${v}%`, v => v, "change card vignette", "insp:edge-wear");
  bindInspRange("insp-scuffs", "scuffs", "insp-scuffs-val", v => `${v}%`, v => v, "change card surface scuffs", "insp:scuffs");
  bindInspRange("insp-scuff-rot", "scuffRotation", "insp-scuff-rot-val", v => `${v}°`, v => v, "change card scuff rotation", "insp:scuff-rot");
  bindInspRange("insp-paper-pattern-opacity", "paperPatternOpacity", "insp-paper-pattern-opacity-val", v => `${v}%`, v => v, "change card paper pattern strength", "insp:paper-pattern-opacity");
  bindInspRange("insp-paper-pattern-scale", "paperPatternScale", "insp-paper-pattern-scale-val", v => `${v}%`, v => v, "change card paper pattern scale", "insp:paper-pattern-scale");
  $("insp-paper-pattern-color")?.addEventListener("input", event => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    updateCard(idx, { paperPatternColor: event.target.value, paperPatternColorMode: "custom" });
    syncRightInspector();
    syncCardVisualPickers("insp", idx);
    scheduleRender();
  });
  if ($("insp-paper-pattern-color")) bindContinuousHistory($("insp-paper-pattern-color"), "change card pattern colour", "insp:paper-pattern-color");
  mountWashSwatches("insp-pattern", {
    resetLabel: "Auto",
    resetTitle: "Use auto-contrast pattern colour",
    onPick: hex => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      updateCard(idx, { paperPatternColor: hex, paperPatternColorMode: "custom" });
      recordDiscrete("change card pattern colour");
      buildRows();
      render();
    },
    onRainbow: () => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      updateCard(idx, { paperPatternColorMode: "rainbow" });
      recordDiscrete("set card pattern colour to rainbow");
      buildRows();
      render();
    },
    onMatchInk: () => {
      const idx = studioState.selectedCard;
      if (idx < 0) return;
      updateCard(idx, { paperPatternColorMode: "auto" });
      recordDiscrete("set card pattern colour to auto");
      buildRows();
      render();
    }
  });
  $("insp-paper-pattern-seed-btn")?.addEventListener("click", () => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    const curSeed = studioState.cards[idx]?.paperPatternSeed || studioState.paperPatternSeed;
    updateCard(idx, { paperPatternSeed: nextPatternSeed(curSeed) });
    recordDiscrete("randomise card pattern seed");
    buildRows();
    render();
  });
  $("insp-paper-pattern-seed-reset")?.addEventListener("click", () => {
    clearCardFieldsByIndex(studioState.selectedCard, ["paperPatternSeed"], "use shared pattern seed");
  });

  $("insp-border-style")?.addEventListener("change", event => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    const raw = event.target.value;
    if (raw === "") {
      clearCardFieldsByIndex(idx, ["border"], "use sheet border");
      return;
    }
    const styleId = Number(raw);
    const meta = getBorderStyleMeta(styleId);
    const resolved = resolveBorderConfig(renderConfig(), studioState.cards[idx]);
    updateCard(idx, { border: sanitizeBorderPatch({ ...meta.defaults, wear: resolved.wear, style: styleId }) });
    recordDiscrete("change card border");
    buildRows();
    render();
  });

  const applyInspStampPos = (patch, label) => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    const st = resolveCardStamp(idx, 0);
    const current = studioState.cards[idx]?.stampPos;
    const next = sanitizeStampOverride({
      x: current?.x ?? st.nx,
      y: current?.y ?? st.ny,
      r: current?.r ?? st.r,
      scale: current?.scale ?? st.mult,
      ...patch
    });
    updateCard(idx, { stampPos: next });
    patchLiveStampDom(idx, 0);
    scheduleRender();
    recordContinuous(label, "insp:stamp-pos");
  };
  $("insp-srot")?.addEventListener("input", event => {
    const angle = normalizeAngle(Number(event.target.value));
    if ($("insp-srot-val")) $("insp-srot-val").textContent = `${angle}°`;
    applyInspStampPos({ r: angle }, "rotate stamp");
  });
  $("insp-srot")?.addEventListener("change", () => finishContinuous("rotate stamp", "insp:stamp-pos"));
  $("insp-sscale")?.addEventListener("input", event => {
    const scale = clampStampScale(Number(event.target.value) / 100);
    if ($("insp-sscale-val")) $("insp-sscale-val").textContent = `${Math.round(scale * 100)}%`;
    applyInspStampPos({ scale }, "scale stamp");
  });
  $("insp-sscale")?.addEventListener("change", () => finishContinuous("scale stamp", "insp:stamp-pos"));

  $("insp-pal-reset")?.addEventListener("click", () => {
    clearCardFieldsByIndex(studioState.selectedCard, ["palette", "tape", "gradMode", "gradientAngle", "gradientSpread"], "reset card palette");
  });
  $("insp-wear-reset")?.addEventListener("click", () => {
    clearCardFieldsByIndex(studioState.selectedCard, ["grain", "edgeWear", "scuffs", "scuffRotation", "paperPattern", "paperPatternOpacity", "paperPatternScale", "paperPatternColorMode", "paperPatternColor", "paperPatternSeed"], "reset card paper wear");
  });
  $("insp-look-reset")?.addEventListener("click", () => {
    clearCardFieldsByIndex(studioState.selectedCard, ["titleFont", "titleScale", "subFont", "subScale", "centerTitle", "photoFilter", "halftone", "yearBadge", "yearBadgeWashed", "tearStyle", "tearNotches"], "reset card look & typography");
  });
  $("insp-ticket-reset")?.addEventListener("click", () => {
    clearCardFieldsByIndex(studioState.selectedCard, ["leftMargin", "doors", "side", "admitText", "passText", "vcBadge"], "reset card labels");
  });
  $("insp-border-reset")?.addEventListener("click", () => {
    clearCardFieldsByIndex(studioState.selectedCard, ["border"], "use sheet border");
  });
  $("insp-stamp-style-reset")?.addEventListener("click", () => {
    clearCardFieldsByIndex(studioState.selectedCard, ["sk", "stx", "stampYear", "extraStamps", "stampAuto", "stampColor", "stampStyle", "stampWear"], "reset card stamp style");
  });
  $("insp-reset-stamp")?.addEventListener("click", () => {
    clearCardFieldsByIndex(studioState.selectedCard, ["stampPos", "stamp2Pos"], "reset stamp position");
  });
  $("insp-reset-style")?.addEventListener("click", () => {
    if (studioState.selectedCard >= 0) resetSingleCardStyling(studioState.selectedCard);
  });
  $("insp-edit-back-btn")?.addEventListener("click", () => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    if ($("card-back") && !$("card-back").checked) {
      $("card-back").checked = true;
      readSettings();
      render();
    }
    openBackPreview(idx, { scope: "card" });
  });
  $("insp-copy-stamp-page")?.addEventListener("click", () => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    const per = currentLayout?.PER || 9;
    const pageStart = Math.floor(idx / per) * per;
    const pageEnd = Math.min(studioState.count, pageStart + per);
    copyStampPlacement(idx, Array.from({ length: pageEnd - pageStart }, (_, k) => pageStart + k), "copy stamp placement to page");
    message(`Copied stamp placement to page ${Math.floor(idx / per) + 1}.`);
  });
  $("insp-copy-stamp-all")?.addEventListener("click", () => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    copyStampPlacement(idx, Array.from({ length: studioState.count }, (_, k) => k), "copy stamp placement to all cards");
    message("Copied stamp placement to all cards.");
  });
  $("insp-clear-card")?.addEventListener("click", () => {
    const idx = studioState.selectedCard;
    if (idx < 0) return;
    studioState.cards = studioState.cards.map((current, cardIndex) => cardIndex === idx ? blankCard() : current);
    recordDiscrete("clear card");
    buildRows();
    render();
  });

  // Multi-card batch events
  $("multi-clear-sel")?.addEventListener("click", () => clearCardSelection());
  const applyMultiUpdate = (buildChanges, label) => {
    const targets = [...selectedCards].filter(i => i >= 0 && i < studioState.count);
    if (!targets.length) return;
    targets.forEach(idx => {
      const patch = buildChanges(studioState.cards[idx], idx);
      if (patch) updateCard(idx, patch);
    });
    recordDiscrete(label);
    buildRows();
    render();
  };
  $("multi-theme")?.addEventListener("change", event => {
    const val = event.target.value;
    if (val === "__keep__") return;
    applyMultiUpdate(() => ({ theme: val }), `set theme on ${selectedCards.size} cards`);
  });
  $("multi-photo-filter")?.addEventListener("change", event => {
    const val = event.target.value;
    if (val === "__keep__") return;
    applyMultiUpdate(card => {
      if (val === "") { const next = { ...card }; delete next.photoFilter; return next; }
      return { photoFilter: Number(val) };
    }, `set photo filter on ${selectedCards.size} cards`);
  });
  $("multi-halftone")?.addEventListener("change", event => {
    const val = event.target.value;
    if (val === "__keep__") return;
    applyMultiUpdate(() => ({ halftone: val === "" ? undefined : val === "1" }), `set halftone on ${selectedCards.size} cards`);
  });
  $("multi-border-style")?.addEventListener("change", event => {
    const val = event.target.value;
    if (val === "__keep__") return;
    if (val === "") {
      const targets = new Set(selectedCards);
      studioState.cards = studioState.cards.map((c, idx) => {
        if (!targets.has(idx) || !c.border) return c;
        const { border: _r, ...rest } = c;
        const next = { ...rest };
        cardIds.set(next, cardIdentity(c));
        return next;
      });
      recordDiscrete(`reset border on ${targets.size} cards`);
      buildRows();
      render();
      return;
    }
    const styleId = Number(val);
    const meta = getBorderStyleMeta(styleId);
    const cfg = renderConfig();
    applyMultiUpdate(card => {
      const resolved = resolveBorderConfig(cfg, card);
      return { border: sanitizeBorderPatch({ ...meta.defaults, wear: resolved.wear, style: styleId }) };
    }, `set border on ${selectedCards.size} cards`);
  });
  $("multi-stamp")?.addEventListener("change", event => {
    const val = event.target.value;
    if (val === "__keep__") return;
    applyMultiUpdate(() => ({ sk: val }), `set stamp on ${selectedCards.size} cards`);
  });
  $("multi-title-font")?.addEventListener("change", event => {
    const val = event.target.value;
    if (val === "__keep__") return;
    applyMultiUpdate(() => ({ titleFont: val }), `set title font on ${selectedCards.size} cards`);
  });
  $("multi-hardware")?.addEventListener("change", event => {
    const val = event.target.value;
    if (val === "__keep__") return;
    applyMultiUpdate(() => ({ cornerHardware: val }), `set hardware on ${selectedCards.size} cards`);
  });
  $("multi-paste-style")?.addEventListener("click", () => {
    pasteStyleToCards([...selectedCards]);
  });
  $("multi-batch-qr")?.addEventListener("click", () => {
    batchAutoFillQr([...selectedCards]);
  });
  $("multi-surprise")?.addEventListener("click", () => {
    const targets = [...selectedCards].filter(i => i >= 0 && i < studioState.count);
    targets.forEach(idx => {
      surpriseCards({ seed: generateSeed(), onlyIndex: idx, actionLabel: "surprise selected cards" });
    });
  });
  $("multi-lock")?.addEventListener("click", () => {
    applyMultiUpdate(() => ({ locked: true }), `lock ${selectedCards.size} cards`);
  });
  $("multi-unlock")?.addEventListener("click", () => {
    applyMultiUpdate(() => ({ locked: false }), `unlock ${selectedCards.size} cards`);
  });
  $("multi-reset-style")?.addEventListener("click", () => {
    const targets = new Set(selectedCards);
    studioState.cards = studioState.cards.map((c, idx) => {
      if (!targets.has(idx)) return c;
      const cleared = clearCardStylingRecord(c);
      cardIds.set(cleared, cardIdentity(c));
      return cleared;
    });
    recordDiscrete(`reset styling on ${targets.size} cards`);
    buildRows();
    render();
  });
}

function renderPagesList(pageCount) {
  const listEl = $("pages-list");
  if (!listEl) return;
  const per = currentLayout?.PER || 9;
  const items = Array.from({ length: pageCount }, (_, page) => {
    const start = page * per + 1;
    const end = Math.min(studioState.count, (page + 1) * per);
    const themeKey = studioState.pageThemes[page] || "";
    const themeLabel = themeKey ? (THEMES[themeKey]?.n || themeKey) : "Global";
    const isActive = page === studioState.activePage;
    const frontRow = `<button type="button" class="page-list-item${isActive ? " is-active" : ""}" data-jump-page="${page}">
      <span class="page-list-meta">
        <span class="page-list-title">Page ${page + 1}</span>
        <span class="page-list-sub">Cards ${start}–${end}</span>
      </span>
      <span class="page-theme-pill">${escapeHtml(themeLabel)}</span>
    </button>`;
    const backRow = $("card-back")?.checked
      ? `<button type="button" class="page-list-item" data-jump-back="${page}">
          <span class="page-list-meta">
            <span class="page-list-title">Page ${page + 1} Back</span>
            <span class="page-list-sub">Mirrored cards ${start}–${end}</span>
          </span>
          <span class="page-theme-pill">Back</span>
        </button>`
      : "";
    return frontRow + backRow;
  }).join("");
  const boxPages = [...($("sheets")?.querySelectorAll("svg.box-template-page") || [])];
  const BOX_PAGE_LABELS = {
    "box-template-front": "Box Front Section",
    "box-template-back": "Box Back Section",
    "box-template-sleeve": "Slipcase Outer Sleeve",
    "box-template-drawer": "Slipcase Pull Drawer",
    "box-template-lid": "Two-Piece Cover Lid",
    "box-template-base": "Two-Piece Base Tray"
  };
  const boxItems = boxPages.map((el, idx) => {
    const label = BOX_PAGE_LABELS[el.dataset.name] || "Deck Box Template";
    return `<button type="button" class="page-list-item" data-jump-box="${idx}">
      <span class="page-list-meta">
        <span class="page-list-title">${escapeHtml(label)}</span>
        <span class="page-list-sub">Printable dieline</span>
      </span>
      <span class="page-theme-pill">Box</span>
    </button>`;
  }).join("");
  listEl.innerHTML = items + boxItems;
  listEl.querySelectorAll("[data-jump-page]").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = Number(btn.dataset.jumpPage);
      studioState.activePage = target;
      syncPageTools(pageCount);
      scrollStageToPage(target);
      if (historyReady) history.refresh(captureSnapshot());
    });
  });
  listEl.querySelectorAll("[data-jump-back]").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetEl = $("sheets")?.querySelector(`svg.sheet-back[data-page="${btn.dataset.jumpBack}-back"]`);
      if (targetEl) scrollStageToElement(targetEl);
    });
  });
  listEl.querySelectorAll("[data-jump-box]").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetEl = $("sheets")?.querySelectorAll("svg.box-template-page")?.[Number(btn.dataset.jumpBox)];
      if (targetEl) scrollStageToElement(targetEl);
    });
  });
}

function syncPageTools(pageCount) {
  const select = $("page-select");
  const themeSelect = $("page-theme");
  if (!select || !themeSelect) return;
  while (studioState.pageThemes.length < pageCount) studioState.pageThemes = [...studioState.pageThemes, ""];
  if (studioState.pageThemes.length > pageCount) studioState.pageThemes = studioState.pageThemes.slice(0, pageCount);
  studioState.activePage = Math.max(0, Math.min(studioState.activePage, pageCount - 1));
  if (select.options.length !== pageCount) {
    select.innerHTML = Array.from({ length: pageCount }, (_, page) =>
      `<option value="${page}"${page === studioState.activePage ? " selected" : ""}>Page ${page + 1} / ${pageCount}</option>`
    ).join("");
  } else if (select.value !== String(studioState.activePage)) {
    select.value = String(studioState.activePage);
  }
  $("page-count-label").textContent = `Page ${studioState.activePage + 1} of ${pageCount}`;
  if ($("prev-page-btn")) $("prev-page-btn").disabled = studioState.activePage <= 0;
  if ($("next-page-btn")) $("next-page-btn").disabled = studioState.activePage >= pageCount - 1;
  if (!themeSelect.options.length || themeSelect.options.length === 1) {
    themeSelect.innerHTML = `<option value="">Use global</option>${getGroupedThemes().map(([lbl, entries]) =>
      `<optgroup label="${escapeHtml(lbl)}">${entries.map(([key, theme]) => `<option value="${key}">${escapeHtml(theme.n)}</option>`).join("")}</optgroup>`
    ).join("")}`;
  }
  themeSelect.value = studioState.pageThemes[studioState.activePage] || "";
  const deletePageBtn = $("delete-page");
  if (deletePageBtn) {
    deletePageBtn.disabled = pageCount <= 1;
    deletePageBtn.setAttribute(
      "aria-label",
      pageCount <= 1 ? "Need at least 2 pages to delete a page" : `Delete page ${studioState.activePage + 1}`
    );
  }
  if ($("pages-delete-btn")) $("pages-delete-btn").disabled = pageCount <= 1;
  renderPagesList(pageCount);
  const expSummary = $("export-summary");
  if (expSummary) {
    const paperName = $("paper")?.value === "letter" ? "US Letter" : "A4";
    const backNote = $("card-back")?.checked ? " · Mirrored backs on" : "";
    expSummary.textContent = `${pageCount} card page${pageCount === 1 ? "" : "s"} (${paperName})${backNote}. Ready at 300 dpi.`;
  }
  syncZipExportSummary();
  markActiveSheetClass(studioState.activePage);
}

function deleteActivePage(perPage) {
  const pageCount = Math.ceil(studioState.count / perPage);
  if (pageCount <= 1) {
    message("Need at least 2 pages to delete a page.");
    return;
  }
  const targetPage = studioState.activePage;
  const start = targetPage * perPage;
  const end = Math.min(studioState.count, start + perPage);
  const removedCount = end - start;
  if (removedCount <= 0 || studioState.count - removedCount < 1) return;

  const remainingActive = [
    ...studioState.cards.slice(0, start),
    ...studioState.cards.slice(end, studioState.count)
  ];
  const trailingBuffer = studioState.cards.slice(studioState.count);
  studioState.cards = [...remainingActive, ...trailingBuffer];
  studioState.count = remainingActive.length;
  studioState.pageThemes = [
    ...studioState.pageThemes.slice(0, targetPage),
    ...studioState.pageThemes.slice(targetPage + 1)
  ];
  const nextPageCount = Math.ceil(studioState.count / perPage);
  studioState.activePage = Math.max(0, Math.min(targetPage, nextPageCount - 1));
  if (studioState.selectedCard >= 0) {
    studioState.selectedCard = Math.min(studioState.selectedCard, studioState.count - 1);
  }
  pruneSelectedCards();
  $("count").value = studioState.count;
  buildRows();
  recordDiscrete("delete page");
  render();
  message(`Deleted page ${targetPage + 1} (${removedCount} card${removedCount === 1 ? "" : "s"}).`);
  showUndoToast(`Deleted page ${targetPage + 1}.`);
}

function duplicateActivePage(perPage) {
  const start = studioState.activePage * perPage;
  const end = Math.min(studioState.cards.length, start + perPage);
  if (start >= studioState.cards.length) return;
  const sourcePage = studioState.activePage + 1;
  const pageCards = studioState.cards.slice(start, end).map(card => {
    const duplicate = { ...card };
    cardIds.set(duplicate, ++nextCardId);
    return duplicate;
  });
  if (studioState.cards.length + pageCards.length > MAX_CARDS) {
    message(`That would exceed the ${MAX_CARDS}-card limit. Remove or duplicate fewer cards first.`);
    return;
  }
  const insertAt = Math.min(studioState.cards.length, end);
  studioState.cards = [...studioState.cards.slice(0, insertAt), ...pageCards, ...studioState.cards.slice(insertAt)];
  studioState.count = Math.min(MAX_CARDS, studioState.cards.length);
  studioState.cards = studioState.cards.slice(0, studioState.count);
  studioState.pageThemes = [
    ...studioState.pageThemes.slice(0, studioState.activePage + 1),
    studioState.pageThemes[studioState.activePage] || "",
    ...studioState.pageThemes.slice(studioState.activePage + 1)
  ];
  studioState.activePage++;
  $("count").value = studioState.count;
  buildRows();
  recordDiscrete("duplicate page");
  render();
  message(`Duplicated page ${sourcePage} with ${pageCards.length} card${pageCards.length === 1 ? "" : "s"}.`);
}

async function init() {
  injectFonts();
  hydrateIcons();
  bindTapTooltips();
  attachColorHexFields();
  populateSubtitleFontSelect();
  populateThemeSelect($("style"));
  populateFilteredThemeSelects();
  populateInspectorSelects();
  syncPreviewSelects(true);
  initVisualSelectPickers();
  buildThemeDropdown();
  syncThemeDropdown();
  buildBorderPicker();
  populateBorderPresets();
  syncBorderControls();
  buildStampPicker();
  populateStampPresets();
  syncStampControls();
  renderGlobalExtraStampsEditor();
  renderBoxStampsEditor();
  syncCustomControls();
  updatePreviewZoom(1);
  const printStyle = document.createElement("style");
  printStyle.id = "print-page-style";
  document.head.append(printStyle);
  bindEvents();
  const saved = await loadSession();
  if (saved && Array.isArray(saved.cards) && saved.cards.length) {
    studioState.cards = saved.cards.slice(0, MAX_CARDS).map(card => ({ ...blankCard(), ...card }));
    studioState.count = Math.max(1, Math.min(MAX_CARDS, saved.count || studioState.cards.length));
    while (studioState.cards.length < studioState.count) studioState.cards = [...studioState.cards, blankCard()];
    $("count").value = studioState.count;
    applySettings(saved.settings || {});
    message("Restored your saved sheet.");
  }
  syncVisitingControlsUi();
  currentLayout = layoutFromControls();
  buildRows();
  render();
  historyReady = true;
  history.initialize(captureSnapshot());
  if (studioState.cards.slice(0, studioState.count).some(card => cardNeedsPhotoRefresh(card, false))) {
    refreshCardPhotos({ quietIfNone: true, repairBroken: false }).catch(() => {});
  }

  let lastCompanionSyncTs = 0;
  try {
    lastCompanionSyncTs = Number(localStorage.getItem("ticketStudioCompanionSyncTs") || 0) || 0;
  } catch {}
  let sheetSyncInFlight = false;
  const applyExternalCompanionSync = async incomingTs => {
    if (sheetSyncInFlight) return;
    let markerTs = Number(incomingTs || 0) || 0;
    if (!markerTs) {
      try { markerTs = Number(localStorage.getItem("ticketStudioCompanionSyncTs") || 0) || 0; } catch {}
    }
    if (!markerTs || markerTs <= lastCompanionSyncTs) return;
    sheetSyncInFlight = true;
    try {
      const latest = await loadSession();
      lastCompanionSyncTs = markerTs;
      if (latest && Array.isArray(latest.cards) && latest.cards.length) {
        studioState.cards = latest.cards.slice(0, MAX_CARDS).map(card => ({ ...blankCard(), ...card }));
        studioState.count = Math.max(1, Math.min(MAX_CARDS, latest.count || studioState.cards.length));
        while (studioState.cards.length < studioState.count) studioState.cards = [...studioState.cards, blankCard()];
        $("count").value = studioState.count;
        applySettings(latest.settings || {});
        syncVisitingControlsUi();
        currentLayout = layoutFromControls();
        buildRows();
        render();
        if (studioState.selectedCard >= 0) syncRightInspector();
        message("Synced edits from Card Binder.");
      }
    } catch {
      // Ignore transient storage sync read errors
    } finally {
      sheetSyncInFlight = false;
    }
  };
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("ticket-studio-sync");
      ch.addEventListener("message", event => {
        if (event.data?.type === "sheet-updated" && event.data?.from === "companion") {
          applyExternalCompanionSync(event.data.ts);
        }
      });
    }
  } catch {}
  window.addEventListener("storage", event => {
    if (event.key === "ticketStudioCompanionSyncTs" && event.newValue) {
      applyExternalCompanionSync(Number(event.newValue));
    }
  });
  window.addEventListener("focus", () => {
    applyExternalCompanionSync();
  });
}

init().catch(error => {
  console.error("Could not initialize Ticket Card Studio:", error);
  message("Could not restore the studio session. Reload the page to try again.");
});
