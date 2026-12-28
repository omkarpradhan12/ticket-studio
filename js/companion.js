import { bindTapTooltips, hydrateIcons, iconMarkup } from "./icons.mjs?v=phase12c-fix3";
import { createRouletteAudioController } from "./roulette-audio.mjs?v=phase12c-fix3";
import { createProjectSaveStore } from "./project-saves.mjs?v=phase12c-fix3";
import { BORDER_STYLES, COLOR_MODES, CORNER_KINDS, ORNAMENT_KINDS, PATTERN_KINDS } from "./borders.mjs?v=phase12c-fix3";
import { CORNER_HARDWARE_OPTIONS } from "./corners.mjs?v=phase12c-fix3";
import { rasterizeSvg, triggerDownload } from "./export.js?v=phase12c-fix3";
import { FONTCSS } from "./fonts.js?v=phase12c-fix3";
import { compressImageToCardData, hexToHS, hslToHex, processImageUrl } from "./image-utils.js?v=phase12c-fix3";
import { PAPER_PATTERNS, isIntermittentPattern } from "./paper-patterns.mjs?v=phase12c-fix3";
import { STAMPS, resolveStampStyle } from "./stamps.mjs?v=phase12c-fix3";
import { SAMPLE_CARDS, SET0, loadSession, persistSession } from "./storage.js?v=phase12c-fix3";
import { renderCard, renderCardBack, resolveCardKind } from "./svg-engine.js?v=phase12c-fix3";
import { THEMES, TF, populateThemeSelect } from "./themes.js?v=phase12c-fix3";
import { CARD_STYLE_OVERRIDE_KEYS, MAX_CARDS_LIMIT } from "./card-styles.mjs?v=phase12c-fix3";
import { History } from "./history.mjs?v=phase12c-fix3";
import { buildZipBlob, planCardZipEntries } from "./zip.mjs?v=phase12c-fix3";
import {
  buildSingleCardSvg,
  computeCompanionCardLayout,
  createSampleCompanionDeck,
  createSampleMemoriesDeck,
  ensureCardBorderObject,
  ensureCardExtraStamps,
  normalizeCompanionCard,
  normalizeHex,
  parseCompanionProject,
  scopeSvgIds,
  serializeCompanionProject,
  validateCompanionProjectInput
} from "./companion-utils.mjs?v=phase12c-fix3";

const $ = id => document.getElementById(id);
const COMPANION_STORAGE_KEY = "ticketStudioCompanionV1";
const COMPANION_MEMORIES_STORAGE_KEY = "ticketStudioCompanionMemoriesV1";
const COMPANION_BINDER_MODE_KEY = "ticketStudioCompanionModeV1";
const COMPANION_MEMORIES_THEME_KEY = "ticketStudioMemoriesThemeV1";
const COMPANION_LIBRARY_KEY = "ticketStudioCompanionLibraryV1";
const COMPANION_IDB_NAME = "ticketgen_companion_db";
const COMPANION_IDB_STORE = "decks";
const MAX_SHELF_DECKS = 12;

const state = {
  project: createSampleCompanionDeck(6),
  activeIndex: 0,
  flipped: false,
  includeBleed: false,
  exportTargetSize: "current",
  binderMode: "tickets", // "tickets" | "memories"
  memoriesTheme: "darkroom", // "darkroom" | "scrapbook"
  activeTab: "content",
  viewMode: "showcase", // "showcase" | "binder" | "collection"
  binderPage: 0,
  binderFlipAll: false,
  zenMode: false,
  zoomInspect: false,
  adjustMode: "none", // "none" | "photo" | "stamp"
  collectionSearch: "",
  collectionFilter: "all",
  collectionSort: "custom",
  selectMode: false,
  selectedIndices: [],
  copiedStyle: null,
  renderStamp: 0,
  batchExportBusy: false,
  isDirty: false,
  sourceLabel: "Sample Preview",
  projectGeneration: 0
};

const gridThumbCache = new WeakMap();
const binderThumbCache = new WeakMap();

const COPYABLE_STYLE_KEYS = Object.freeze([
  ...new Set([...CARD_STYLE_OVERRIDE_KEYS, "h", "s", "accent", "stx", "borderStyle"])
]);
const desktopSaveStore = createProjectSaveStore();
let gridDraggedIdx = -1;

const STYLE_RECIPES = Object.freeze({
  obsidian: {
    label: "Obsidian Brass",
    theme: "obsidian",
    accent: "#d4af37",
    border: { style: 22, width: 1.4, inset: 2.8, lineGap: 3.8, ornament: "diamond", ornamentSize: 5 },
    paperPattern: "guilloche",
    paperPatternOpacity: 20,
    sk: "crown",
    cornerHardware: "hex_nuts"
  },
  jade: {
    label: "Emerald Deco",
    theme: "jade",
    accent: "#d9b970",
    border: { style: 18, width: 1.25, inset: 2.8, ornament: "spark", ornamentSize: 5 },
    paperPattern: "stipple",
    paperPatternOpacity: 24,
    sk: "wreath",
    cornerHardware: "photo_corners"
  },
  acid: {
    label: "Acid Circuit",
    theme: "acid",
    accent: "#b7ff2a",
    border: { style: 20, width: 1.3, inset: 2.8, corner: "chamfered", ornament: "crosshair", ornamentSize: 5 },
    paperPattern: "diag_rib",
    paperPatternOpacity: 22,
    sk: "waveform",
    cornerHardware: "hex_nuts"
  },
  parchment: {
    label: "Wax Ledger",
    theme: "parchment",
    accent: "#9e4028",
    border: { style: 21, width: 1.2, inset: 3.0, corner: "rounded", ornament: "clover", ornamentSize: 5 },
    paperPattern: "stipple",
    paperPatternOpacity: 28,
    sk: "wax",
    cornerHardware: "wax_drops"
  },
  solar: {
    label: "Solar Stage",
    theme: "solar",
    accent: "#ff9e2c",
    border: { style: 19, width: 1.35, inset: 2.6, corner: "rounded", ornament: "star", ornamentSize: 5 },
    paperPattern: "grooves",
    paperPatternOpacity: 26,
    sk: "adapter45",
    cornerHardware: "rivets"
  },
  sakura: {
    label: "Sakura Foil",
    theme: "sakura",
    accent: "#c9386b",
    border: { style: 23, width: 1.2, inset: 3.0, ornament: "spark", ornamentSize: 5 },
    paperPattern: "stars",
    paperPatternOpacity: 26,
    sk: "film",
    cornerHardware: "photo_corners"
  }
});

function cloneSnapshotValue(value) {
  try {
    if (typeof structuredClone === "function") return structuredClone(value);
  } catch {}
  return JSON.parse(JSON.stringify(value));
}

function captureHistorySnapshot() {
  return {
    project: cloneSnapshotValue(state.project),
    activeIndex: state.activeIndex,
    includeBleed: state.includeBleed,
    isDirty: state.isDirty,
    sourceLabel: state.sourceLabel
  };
}

function syncHistoryButtons() {
  const undoBtn = $("mc-undo-btn");
  const redoBtn = $("mc-redo-btn");
  if (undoBtn) {
    undoBtn.disabled = !history.canUndo;
    undoBtn.title = history.canUndo ? `${history.undoLabel} (Ctrl+Z)` : "Nothing to undo";
  }
  if (redoBtn) {
    redoBtn.disabled = !history.canRedo;
    redoBtn.title = history.canRedo ? `${history.redoLabel} (Ctrl+Y)` : "Nothing to redo";
  }
}

const historiesByMode = {
  tickets: new History({ limit: 40, onChange: syncHistoryButtons }),
  memories: new History({ limit: 40, onChange: syncHistoryButtons })
};
let history = historiesByMode.tickets;
const modeSessions = { tickets: null, memories: null };

function getActiveStorageKey(mode = state.binderMode) {
  return mode === "memories" ? COMPANION_MEMORIES_STORAGE_KEY : COMPANION_STORAGE_KEY;
}

function syncBinderModeUi() {
  const isMem = state.binderMode === "memories";
  const shell = $("mc-shell");
  if (shell) {
    shell.dataset.mcBinderMode = state.binderMode;
    shell.dataset.mcMemTheme = state.memoriesTheme;
  }
  document.querySelectorAll("[data-mc-binder-mode]").forEach(btn => {
    const active = btn.dataset.mcBinderMode === state.binderMode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  const memSwitch = $("mc-mem-theme-switch");
  if (memSwitch) memSwitch.hidden = !isMem;
  document.querySelectorAll("[data-mc-mem-theme]").forEach(btn => {
    const active = btn.dataset.mcMemTheme === state.memoriesTheme;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  const storyCard = $("mc-memory-story-card");
  if (storyCard) storyCard.hidden = !isMem;
  if ($("mc-app-name")) $("mc-app-name").textContent = isMem ? "Memory Album" : "Card Binder";
}

function setMemoriesTheme(theme = "darkroom") {
  const next = theme === "scrapbook" ? "scrapbook" : "darkroom";
  state.memoriesTheme = next;
  try {
    localStorage.setItem(COMPANION_MEMORIES_THEME_KEY, next);
  } catch {}
  syncBinderModeUi();
  setStatus(`Memories aesthetic: ${next === "scrapbook" ? "Scrapbook" : "Darkroom"}`);
}

let alertDismissTimer = null;
function showAlertBanner(message, level = "error", autoHideMs = 0) {
  const banner = $("mc-alert-banner");
  const text = $("mc-alert-text");
  if (!banner || !text) return;
  clearTimeout(alertDismissTimer);
  banner.dataset.level = level;
  text.textContent = String(message || "");
  banner.hidden = false;
  if (autoHideMs > 0) {
    alertDismissTimer = setTimeout(() => {
      banner.hidden = true;
    }, autoHideMs);
  }
}

function hideAlertBanner() {
  clearTimeout(alertDismissTimer);
  const banner = $("mc-alert-banner");
  if (banner) banner.hidden = true;
}

let activeConfirmResolver = null;
function resolveConfirmModal(confirmed) {
  const modal = $("mc-confirm-modal");
  if (modal) modal.hidden = true;
  const resolve = activeConfirmResolver;
  activeConfirmResolver = null;
  if (resolve) resolve(Boolean(confirmed));
}

function confirmAction({
  title = "Confirm Action",
  message = "Are you sure?",
  confirmLabel = "Confirm",
  danger = false
} = {}) {
  const modal = $("mc-confirm-modal");
  if (!modal) return Promise.resolve(true);
  if (activeConfirmResolver) resolveConfirmModal(false);
  if ($("mc-confirm-title")) $("mc-confirm-title").textContent = title;
  if ($("mc-confirm-msg")) $("mc-confirm-msg").textContent = message;
  const okBtn = $("mc-confirm-ok");
  if (okBtn) {
    okBtn.textContent = confirmLabel;
    okBtn.className = danger ? "mc-btn mc-btn-danger" : "mc-btn mc-btn-accent";
  }
  modal.hidden = false;
  return new Promise(resolve => {
    activeConfirmResolver = resolve;
    okBtn?.focus();
  });
}

function syncStyleClipboardButtons() {
  const ready = Boolean(state.copiedStyle?.props);
  const hint = ready
    ? `Paste copied style from "${state.copiedStyle.sourceTitle}" without changing text or photo`
    : "Copy a card's visual style first";
  const btn = $("mc-paste-style-btn");
  if (btn) {
    btn.disabled = !ready;
    btn.classList.toggle("is-ready", ready);
    btn.title = hint;
  }
  const bulkBtn = $("mc-bulk-paste-style");
  if (bulkBtn) {
    bulkBtn.disabled = !ready || state.selectedIndices.length === 0;
    bulkBtn.classList.toggle("is-ready", ready && state.selectedIndices.length > 0);
    bulkBtn.title = hint;
  }
}

const SECTION_OVERRIDE_KEYS = Object.freeze({
  content: ["photoMounts", "photoFilter", "halftone", "doors", "side", "leftMargin", "admitText", "passText"],
  appearance: ["theme", "palette", "accent", "gradMode", "gradStops", "gradStopOffsets", "gradientAngle", "gradientSpread", "titleFont", "titleScale", "subFont", "subScale", "centerTitle", "yearBadge", "yearBadgeWashed"],
  decoration: ["border", "borderStyle", "cornerHardware", "paperPattern", "paperPatternOpacity", "paperPatternScale", "paperPatternColorMode", "paperPatternColor", "paperPatternSeed", "grain", "edgeWear", "scuffs", "scuffRotation", "tearStyle", "tearNotches", "sk", "stx", "stampYear", "stampStyle", "stampColor", "stampAuto", "stampSize", "stampWear", "stampPos", "stamp2", "stamp2Pos", "extraStamps", "tape"],
  production: ["nfc", "nfcStyle", "nfcWithYt", "nfcScale", "punchHole", "vcBadge", "back"]
});

function hasCardFieldOverride(card, key) {
  if (!card) return false;
  if (key === "zm") return Number.isFinite(Number(card.zm)) && Math.abs(Number(card.zm) - 1) > 0.001;
  if (key === "px" || key === "py") return Math.abs(Number(card[key]) || 0) > 0;
  const v = card[key];
  if (v === undefined || v === null || v === "") return false;
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

function getSectionOverrideCount(card, section) {
  if (!card) return 0;
  const keys = SECTION_OVERRIDE_KEYS[section] || [];
  let count = 0;
  for (const key of keys) {
    if (hasCardFieldOverride(card, key)) count += 1;
  }
  if (section === "content") {
    if (hasCardFieldOverride(card, "zm")) count += 1;
    if (hasCardFieldOverride(card, "px")) count += 1;
    if (hasCardFieldOverride(card, "py")) count += 1;
  }
  return count;
}

function updateSectionOverrideIndicators() {
  const { card } = getActiveCard();
  let total = 0;
  Object.keys(SECTION_OVERRIDE_KEYS).forEach(sec => {
    const count = getSectionOverrideCount(card, sec);
    total += count;
    const dot = document.querySelector(`[data-mc-tab-dot="${sec}"]`);
    if (dot) dot.hidden = count === 0;
    const badge = document.querySelector(`[data-mc-sec-badge="${sec}"]`);
    if (badge) {
      badge.hidden = count === 0;
      if (count > 0) badge.textContent = count === 1 ? "1 Override" : `${count} Overrides`;
    }
    const resetBtn = document.querySelector(`[data-mc-reset-section="${sec}"]`);
    if (resetBtn) resetBtn.disabled = count === 0;
  });
  const headerPill = $("mc-edit-override-pill");
  if (headerPill) {
    headerPill.hidden = total === 0;
    if (total > 0) headerPill.textContent = total === 1 ? "1 Custom Override" : `${total} Overrides`;
  }
  document.querySelectorAll("[data-mc-override-key]").forEach(el => {
    const key = el.dataset.mcOverrideKey;
    const active = hasCardFieldOverride(card, key);
    el.dataset.mcOverridden = active ? "true" : "false";
  });
}

function setActiveEditorTab(tabName) {
  const aliases = {
    info: "content",
    theme: "appearance",
    borders: "decoration",
    stamps: "decoration",
    back: "production"
  };
  const target = aliases[tabName] || (SECTION_OVERRIDE_KEYS[tabName] ? tabName : "content");
  state.activeTab = target;
  document.querySelectorAll("[data-mc-tab]").forEach(btn => {
    const active = btn.dataset.mcTab === target;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("[data-mc-panel]").forEach(panel => {
    panel.hidden = panel.dataset.mcPanel !== target;
  });
}

function setDirty(dirty) {
  state.isDirty = Boolean(dirty);
  if ($("mc-dirty-badge")) $("mc-dirty-badge").hidden = !state.isDirty;
  if ($("mc-export-json")) $("mc-export-json").classList.toggle("is-dirty", state.isDirty);
}

function setExportMenuOpen(open) {
  const menu = $("mc-export-menu");
  const btn = $("mc-export-menu-btn");
  if (!menu || !btn) return;
  const isOpen = Boolean(open);
  if (isOpen) {
    const selCount = state.selectedIndices.length;
    const totalCount = getActiveCards().length;
    if ($("mc-batch-export-label")) {
      $("mc-batch-export-label").textContent = selCount ? `Selection (${selCount})` : `Whole Deck (${totalCount})`;
    }
    if ($("mc-deck-zip-sub")) {
      $("mc-deck-zip-sub").textContent = selCount ? `${selCount} selected card PNGs` : `All ${totalCount} cards at 300 DPI`;
    }
    if ($("mc-deck-pdf-sub")) {
      $("mc-deck-pdf-sub").textContent = selCount ? `${selCount} selected card PDF` : `All ${totalCount} cards 300 DPI PDF`;
    }
  }
  menu.hidden = !isOpen;
  btn.setAttribute("aria-expanded", String(isOpen));
  btn.classList.toggle("is-active", isOpen);
}

function setEditorOpen(open) {
  const editor = $("mc-editor");
  const btn = $("mc-edit-btn");
  if (!editor) return;
  editor.hidden = !open;
  if (btn) {
    btn.classList.toggle("is-active", open);
    btn.setAttribute("aria-expanded", String(open));
  }
  if (open) {
    setActiveEditorTab(state.activeTab);
    syncEditorInputs();
  }
}

function isNativeCapacitor() {
  return Boolean(typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.());
}

function setStatus(msg) {
  if ($("mc-status")) $("mc-status").textContent = String(msg || "");
}

function getActiveCards() {
  const cards = Array.isArray(state.project.cards) ? state.project.cards : [];
  const lim = Number.isFinite(Number(state.project.count)) && Number(state.project.count) > 0
    ? Math.min(cards.length, Number(state.project.count))
    : cards.length;
  return cards.slice(0, Math.max(1, lim));
}

function getActiveCard() {
  const list = getActiveCards();
  if (state.activeIndex >= list.length) state.activeIndex = Math.max(0, list.length - 1);
  return { list, card: list[state.activeIndex] || list[0], index: state.activeIndex };
}

function companionIdbOp(mode, fn) {
  return new Promise((res, rej) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      return rej(new Error("No IndexedDB"));
    }
    const req = indexedDB.open(COMPANION_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(COMPANION_IDB_STORE)) {
        req.result.createObjectStore(COMPANION_IDB_STORE);
      }
    };
    req.onsuccess = () => {
      try {
        const tx = req.result.transaction(COMPANION_IDB_STORE, mode);
        const out = fn(tx.objectStore(COMPANION_IDB_STORE));
        tx.oncomplete = () => res(out?.result);
        tx.onerror = () => rej(tx.error);
      } catch (err) {
        rej(err);
      }
    };
    req.onerror = () => rej(req.error);
  });
}

const COMPANION_SYNC_CHANNEL = "ticket-studio-sync";
const COMPANION_SYNC_TS_KEY = "ticketStudioCompanionSyncTs";
let sheetSyncChannel = null;
try {
  if (typeof BroadcastChannel !== "undefined") {
    sheetSyncChannel = new BroadcastChannel(COMPANION_SYNC_CHANNEL);
  }
} catch {
  sheetSyncChannel = null;
}

function cloneCardsForSheet(cards = []) {
  return cards.map(c => {
    try {
      return typeof structuredClone === "function" ? structuredClone(c) : JSON.parse(JSON.stringify(c));
    } catch {
      return { ...c };
    }
  });
}

async function pushCompanionStateToSheet({ force = false, quiet = true } = {}) {
  if (isNativeCapacitor() || window.location?.protocol === "file:") return false;
  if (!force && state.sourceLabel !== "Sheet Editor") return false;
  try {
    const prev = await loadSession().catch(() => null);
    const cards = cloneCardsForSheet(getActiveCards());
    if (!cards.length) return false;
    const prevSettings = prev?.settings && typeof prev.settings === "object" ? prev.settings : {};
    const nextSettings = {
      ...SET0,
      ...prevSettings,
      ...(state.project.settings || {}),
      sheetTitle: String(state.project.name || prevSettings.sheetTitle || SET0.sheetTitle)
    };
    const result = await persistSession({
      v: 1,
      count: cards.length,
      settings: nextSettings,
      cards
    });
    const ts = Date.now();
    try {
      localStorage.setItem(COMPANION_SYNC_TS_KEY, String(ts));
    } catch {}
    try {
      sheetSyncChannel?.postMessage({ type: "sheet-updated", from: "companion", ts });
    } catch {}
    if (force) {
      state.sourceLabel = "Sheet Editor";
      setDirty(false);
    }
    if (!quiet) {
      setStatus(`Synced ${cards.length} card${cards.length === 1 ? "" : "s"} to Sheet Editor (${result}).`);
    }
    return true;
  } catch {
    if (!quiet) setStatus("Could not sync changes to Sheet Editor.");
    return false;
  }
}

async function persistLocalCompanionState({ syncSheet = true } = {}) {
  const storageKey = getActiveStorageKey();
  const payload = {
    project: state.project,
    activeIndex: state.activeIndex,
    includeBleed: state.includeBleed,
    isDirty: state.isDirty,
    sourceLabel: state.sourceLabel,
    savedAtMs: Date.now()
  };
  modeSessions[state.binderMode] = cloneSnapshotValue(payload);
  try {
    await companionIdbOp("readwrite", st => st.put(payload, storageKey));
  } catch {
    try {
      // Fallback to localStorage without bulky embedded data URIs if IDB is unavailable
      const lightCards = (payload.project?.cards || []).map(c => ({
        ...c,
        img: c.img && c.img.startsWith("data:") ? null : c.img
      }));
      localStorage.setItem(storageKey, JSON.stringify({
        ...payload,
        project: { ...payload.project, cards: lightCards }
      }));
    } catch {
      // Ignore quota overflow
    }
  }
  if (syncSheet && state.binderMode === "tickets" && state.sourceLabel === "Sheet Editor") {
    await pushCompanionStateToSheet({ force: false, quiet: true });
  }
}

async function loadSheetSessionIntoCompanion({ preserveIndex = false, notifyEmpty = false } = {}) {
  try {
    const session = await loadSession();
    if (!session || !Array.isArray(session.cards) || !session.cards.length) {
      if (notifyEmpty) {
        showAlertBanner("No saved Sheet Editor deck found yet — edit cards in Studio or Open JSON.", "info");
      }
      return false;
    }
    const count = Math.max(1, Math.min(session.cards.length, Number(session.count) || session.cards.length));
    const cards = session.cards.slice(0, count);
    const hasMeaningfulContent = cards.some(c =>
      Boolean(c && (c.title || c.img || c.imgUrl || c.genre || c.loc || c.role || c.company))
    );
    if (!hasMeaningfulContent && !notifyEmpty) {
      return false;
    }
    const rawSettings = session.settings && typeof session.settings === "object" ? session.settings : {};
    const deckTitle = String(rawSettings.sheetTitle || "").trim() || "Current Sheet";
    const check = validateCompanionProjectInput(
      {
        v: 1,
        name: deckTitle,
        count,
        settings: { ...SET0, ...rawSettings },
        cards
      },
      deckTitle
    );
    if (!check.ok) {
      if (notifyEmpty) showAlertBanner(`Could not load sheet cards: ${check.error}`, "warn");
      return false;
    }
    state.project = check.project;
    state.activeIndex = preserveIndex
      ? Math.max(0, Math.min(getActiveCards().length - 1, state.activeIndex))
      : 0;
    state.flipped = false;
    state.selectedIndices = [];
    state.selectMode = false;
    state.sourceLabel = "Sheet Editor";
    setDirty(false);
    return true;
  } catch {
    return false;
  }
}

async function loadLocalCompanionState(targetMode = state.binderMode) {
  const storageKey = getActiveStorageKey(targetMode);
  let raw = null;
  try {
    raw = await companionIdbOp("readonly", st => st.get(storageKey));
  } catch {}
  if (!raw) {
    try {
      raw = JSON.parse(localStorage.getItem(storageKey) || "null");
    } catch {}
  }

  if (targetMode === "memories") {
    if (raw && typeof raw === "object" && raw.project) {
      const check = validateCompanionProjectInput(raw.project, raw.project.name || "Memory Album");
      if (check.ok) {
        state.project = check.project;
        state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(raw.activeIndex) || 0));
        state.includeBleed = Boolean(raw.includeBleed);
        state.sourceLabel = String(raw.sourceLabel || "Memories Deck");
        setDirty(Boolean(raw.isDirty));
        return;
      }
    }
    state.project = createSampleMemoriesDeck();
    state.activeIndex = 0;
    state.includeBleed = false;
    state.sourceLabel = "Sample Memory Album";
    setDirty(false);
    return;
  }

  const preferDesktopSheet = !isNativeCapacitor() && window.location?.protocol !== "file:";
  if (preferDesktopSheet && !raw?.isDirty) {
    const loadedSheet = await loadSheetSessionIntoCompanion();
    if (loadedSheet) {
      if (Number.isFinite(Number(raw?.includeBleed)) || typeof raw?.includeBleed === "boolean") {
        state.includeBleed = Boolean(raw.includeBleed);
      }
      return;
    }
  }

  try {
    if (raw && typeof raw === "object" && raw.project) {
      const check = validateCompanionProjectInput(raw.project, raw.project.name || "Saved Companion Deck");
      if (!check.ok) {
        showAlertBanner(`Could not restore previous local session (${check.error}). Loaded sample deck instead.`, "warn");
        state.project = createSampleCompanionDeck(6);
        state.activeIndex = 0;
        state.sourceLabel = "Sample Preview";
        setDirty(false);
        return;
      }
      state.project = check.project;
      state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(raw.activeIndex) || 0));
      state.includeBleed = Boolean(raw.includeBleed);
      state.sourceLabel = String(raw.sourceLabel || "Local Session");
      setDirty(Boolean(raw.isDirty));
      if (raw.isDirty) {
        showAlertBanner(`Recovered unsaved local changes for "${state.project.name || "Deck"}".`, "info", 7000);
      }
      return;
    }
  } catch {
    // Keep clean sample deck on parse error
  }
  state.project = createSampleCompanionDeck(6);
  state.activeIndex = 0;
  state.sourceLabel = "Sample Preview";
  setDirty(false);
}

async function setBinderMode(nextMode = "tickets") {
  const resolved = nextMode === "memories" ? "memories" : "tickets";
  if (resolved === state.binderMode) return;
  stopDeckInertia({ snapToCenter: true });
  setZoomInspect(false);
  if (state.adjustMode !== "none") setAdjustMode("none");
  history.endCoalescing();

  // Save current mode session in-memory and to storage before switching
  await persistLocalCompanionState({ syncSheet: false });

  state.binderMode = resolved;
  try {
    localStorage.setItem(COMPANION_BINDER_MODE_KEY, resolved);
  } catch {}
  history = historiesByMode[resolved];
  state.selectedIndices = [];
  state.selectMode = false;
  state.flipped = false;
  state.projectGeneration += 1;
  const gen = state.projectGeneration;

  const cached = modeSessions[resolved];
  if (cached?.project) {
    state.project = cloneSnapshotValue(cached.project);
    state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(cached.activeIndex) || 0));
    state.includeBleed = Boolean(cached.includeBleed);
    state.sourceLabel = String(cached.sourceLabel || (resolved === "memories" ? "Memories Deck" : "Local Session"));
    setDirty(Boolean(cached.isDirty));
  } else {
    await loadLocalCompanionState(resolved);
    modeSessions[resolved] = {
      project: cloneSnapshotValue(state.project),
      activeIndex: state.activeIndex,
      includeBleed: state.includeBleed,
      isDirty: state.isDirty,
      sourceLabel: state.sourceLabel
    };
    history.initialize(captureHistorySnapshot());
  }

  state.renderStamp += 1;
  syncBinderModeUi();
  syncHistoryButtons();
  renderStage({ structural: true, resetTrack: true });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  hydrateProjectImages(gen);
  setStatus(resolved === "memories"
    ? `Switched to Memories Mode (${state.memoriesTheme === "scrapbook" ? "Scrapbook" : "Darkroom"})`
    : "Switched to Ticket Card Binder");
}

async function loadDeckShelf() {
  try {
    const raw = await companionIdbOp("readonly", st => st.get(COMPANION_LIBRARY_KEY));
    if (Array.isArray(raw)) return raw;
  } catch {}
  try {
    const ls = JSON.parse(localStorage.getItem(COMPANION_LIBRARY_KEY) || "[]");
    return Array.isArray(ls) ? ls : [];
  } catch {
    return [];
  }
}

async function saveDeckShelf(entries) {
  const clipped = (Array.isArray(entries) ? entries : []).slice(0, MAX_SHELF_DECKS);
  try {
    await companionIdbOp("readwrite", st => st.put(clipped, COMPANION_LIBRARY_KEY));
    return true;
  } catch {
    try {
      const light = clipped.map(e => ({
        ...e,
        project: {
          ...e.project,
          cards: (e.project?.cards || []).map(c => ({ ...c, img: c.img?.startsWith("data:") ? null : c.img }))
        }
      }));
      localStorage.setItem(COMPANION_LIBRARY_KEY, JSON.stringify(light));
      return true;
    } catch {
      return false;
    }
  }
}

async function upsertCurrentDeckToShelf(customName) {
  const shelf = await loadDeckShelf();
  const deckName = String(customName || state.project.name || "Untitled Deck").trim() || "Untitled Deck";
  const count = getActiveCards().length;
  const entry = {
    id: `deck-${deckName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${count}`,
    name: deckName,
    count,
    sourceLabel: state.sourceLabel || "Deck",
    updatedAt: new Date().toISOString(),
    project: cloneSnapshotValue(state.project)
  };
  const filtered = shelf.filter(item => item.name !== deckName);
  await saveDeckShelf([entry, ...filtered]);
  return entry;
}

async function renderDeckShelfModal() {
  const listEl = $("mc-library-list");
  if (!listEl) return;
  const shelf = await loadDeckShelf();
  let desktopRes = null;
  try {
    desktopRes = await desktopSaveStore.listSaves();
  } catch {
    desktopRes = null;
  }
  const hasDesktopSaves = desktopRes?.backend === "python" && Array.isArray(desktopRes.saves);
  if ($("mc-library-save-desktop")) $("mc-library-save-desktop").hidden = !(desktopRes?.backend === "python");

  listEl.replaceChildren();
  if (hasDesktopSaves) {
    const h = document.createElement("div");
    h.className = "mc-library-section-title";
    h.textContent = "Desktop Save Library (saves/)";
    listEl.append(h);
    if (!desktopRes.saves.length) {
      const emptyDesk = document.createElement("div");
      emptyDesk.className = "mc-collection-empty";
      emptyDesk.textContent = "No .json files inside Studio saves/ folder yet.";
      listEl.append(emptyDesk);
    } else {
      desktopRes.saves.forEach(meta => {
        const row = document.createElement("div");
        row.className = "mc-library-row";
        const when = meta.updatedAt ? new Date(meta.updatedAt).toLocaleDateString() : "";
        row.innerHTML = `
          <div class="mc-library-meta">
            <strong>${escapeHtml(meta.name || meta.file)}</strong>
            <span>${Number(meta.cardCount) || 0} card${meta.cardCount === 1 ? "" : "s"} · Studio Save${meta.style ? ` · ${escapeHtml(meta.style)}` : ""}${when ? ` · ${escapeHtml(when)}` : ""}</span>
          </div>
          <div class="mc-library-row-actions">
            <button class="mc-btn mc-btn-xs mc-btn-accent" type="button" data-desktop-load="${escapeHtml(meta.file)}">Load</button>
          </div>`;
        listEl.append(row);
      });
    }
    const h2 = document.createElement("div");
    h2.className = "mc-library-section-title";
    h2.textContent = "Offline Binder Shelf";
    listEl.append(h2);
  }

  if (!shelf.length) {
    const emptyShelf = document.createElement("div");
    emptyShelf.className = "mc-collection-empty";
    emptyShelf.textContent = 'No decks saved in shelf yet. Open a JSON file or tap "Save Current Deck to Shelf".';
    listEl.append(emptyShelf);
    return;
  }
  shelf.forEach(entry => {
    const row = document.createElement("div");
    row.className = "mc-library-row";
    const when = entry.updatedAt ? new Date(entry.updatedAt).toLocaleDateString() : "";
    row.innerHTML = `
      <div class="mc-library-meta">
        <strong>${escapeHtml(entry.name || "Untitled Deck")}</strong>
        <span>${Number(entry.count) || 0} card${entry.count === 1 ? "" : "s"} · ${escapeHtml(entry.sourceLabel || "Deck")}${when ? ` · ${escapeHtml(when)}` : ""}</span>
      </div>
      <div class="mc-library-row-actions">
        <button class="mc-btn mc-btn-xs mc-btn-accent" type="button" data-shelf-load="${escapeHtml(entry.id)}">Load</button>
        <button class="mc-btn mc-btn-xs mc-btn-danger" type="button" data-shelf-del="${escapeHtml(entry.id)}" aria-label="Remove deck">✕</button>
      </div>`;
    listEl.append(row);
  });
}

function openDeckShelfModal() {
  const modal = $("mc-library-modal");
  if (!modal) return;
  renderDeckShelfModal();
  modal.hidden = false;
}

function closeDeckShelfModal() {
  const modal = $("mc-library-modal");
  if (modal) modal.hidden = true;
}

function hydrateCardImageDimensions(card, expectedSrc) {
  return new Promise(resolve => {
    const im = new Image();
    im.referrerPolicy = "no-referrer";
    im.onload = () => resolve({
      ok: true,
      iw: im.naturalWidth || 0,
      ih: im.naturalHeight || 0
    });
    im.onerror = () => resolve({ ok: false, iw: 0, ih: 0 });
    im.src = expectedSrc;
  });
}

async function hydrateProjectImages(expectedGen = state.projectGeneration) {
  const cards = getActiveCards();
  const tasks = [];
  let remoteFailed = 0;

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const src = card.img || card.imgUrl || "";
    if (!src || (card.iw > 0 && card.ih > 0)) continue;
    tasks.push((async () => {
      const res = await hydrateCardImageDimensions(card, src);
      if (state.projectGeneration !== expectedGen) return;
      if (res.ok && res.iw > 0 && res.ih > 0) {
        if ((card.img || card.imgUrl || "") === src) {
          card.iw = res.iw;
          card.ih = res.ih;
          if (i === state.activeIndex) renderStage({ structural: false });
        }
      } else if ((!card.img || /^https?:\/\//i.test(card.img)) && card.imgUrl) {
        remoteFailed++;
      }
    })());
  }

  if (!tasks.length) return { remoteFailed: 0 };
  await Promise.all(tasks);
  if (state.projectGeneration === expectedGen) {
    renderStage({ structural: false, refreshAllVisible: true });
    persistLocalCompanionState();
  }
  return { remoteFailed };
}

function uint8ToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function ensureAndroidSavePermission(filesystem) {
  try {
    if (typeof filesystem.checkPermissions === "function") {
      const status = await filesystem.checkPermissions();
      if (status?.publicStorage === "granted") return true;
    }
    if (typeof filesystem.requestPermissions === "function") {
      const req = await filesystem.requestPermissions();
      if (req?.publicStorage && req.publicStorage !== "granted") {
        return false;
      }
    }
  } catch {
    // Ignore permission check quirks on newer scoped-storage Android versions
  }
  return true;
}

function makeUniqueFilename(safeName) {
  const dot = safeName.lastIndexOf(".");
  const stamp = Date.now().toString(36);
  if (dot > 0) return `${safeName.slice(0, dot)}_${stamp}${safeName.slice(dot)}`;
  return `${safeName}_${stamp}`;
}

async function deliverExportBlob(blob, filename, shareTitle = "Ticket Card", { mode = "save" } = {}) {
  const safeName = String(filename || "ticket-card").replace(/[^\w.-]+/g, "_");
  const plugins = window.Capacitor?.Plugins;

  if (mode === "share") {
    if (isNativeCapacitor() && plugins?.Filesystem && plugins?.Share) {
      try {
        const base64Data = uint8ToBase64(new Uint8Array(await blob.arrayBuffer()));
        const written = await plugins.Filesystem.writeFile({
          path: safeName,
          data: base64Data,
          directory: "CACHE"
        });
        await plugins.Share.share({
          title: shareTitle,
          files: [written.uri]
        });
        setStatus(`Shared ${safeName}`);
        return;
      } catch (err) {
        if (String(err?.message || "").toLowerCase().includes("cancel")) {
          setStatus("Share cancelled.");
          return;
        }
      }
    }

    if (navigator.canShare && typeof File !== "undefined") {
      try {
        const file = new File([blob], safeName, { type: blob.type || "application/octet-stream" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: shareTitle, files: [file] });
          setStatus(`Shared ${safeName}`);
          return;
        }
      } catch (err) {
        if (err?.name === "AbortError") {
          setStatus("Share cancelled.");
          return;
        }
      }
    }
  }

  if (isNativeCapacitor() && plugins?.Filesystem) {
    const allowed = await ensureAndroidSavePermission(plugins.Filesystem);
    if (!allowed) {
      throw new Error("Storage permission denied — allow storage access to save files.");
    }
    const base64Data = uint8ToBase64(new Uint8Array(await blob.arrayBuffer()));
    let savedName = safeName;
    try {
      await plugins.Filesystem.writeFile({
        path: `TicketCardStudio/${savedName}`,
        data: base64Data,
        directory: "DOCUMENTS",
        recursive: true
      });
    } catch {
      savedName = makeUniqueFilename(safeName);
      await plugins.Filesystem.writeFile({
        path: `TicketCardStudio/${savedName}`,
        data: base64Data,
        directory: "DOCUMENTS",
        recursive: true
      });
    }
    setStatus(`Saved to Documents/TicketCardStudio/${savedName}`);
    return;
  }

  triggerDownload(blob, safeName);
  setStatus(`Saved ${safeName}`);
}

function escapeHtml(text) {
  return String(text || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function getCoverflowWindow(activeIdx, total) {
  if (total <= 0) return [];
  if (total <= 6) {
    const out = [];
    for (let i = 0; i < total; i++) {
      const rel = i - activeIdx;
      if (Math.abs(rel) <= 3) out.push({ index: i, rel });
    }
    return out;
  }
  const seen = new Set();
  const out = [];
  for (const rel of [-3, -2, -1, 0, 1, 2, 3]) {
    const index = ((activeIdx + rel) % total + total) % total;
    if (!seen.has(index)) {
      seen.add(index);
      out.push({ index, rel });
    }
  }
  return out;
}

const deckMotion = {
  offset: 0,
  fanBlend: 0,
  velocity: 0,
  rafId: 0,
  lastTs: 0,
  spinning: false,
  settling: false,
  hadSpin: false,
  crossedCards: 0,
  isRouletteDraw: false
};

function setAdjustMode(mode = "none") {
  const next = mode === "photo" || mode === "stamp" ? mode : "none";
  const toggled = state.adjustMode === next && next !== "none" ? "none" : next;
  if (toggled !== "none" && state.viewMode !== "showcase") {
    setViewMode("showcase");
  }
  state.adjustMode = toggled;
  if ($("mc-stage")) $("mc-stage").dataset.adjustMode = state.adjustMode;
  const hud = $("mc-adjust-hud");
  if (hud) hud.hidden = state.adjustMode === "none";
  if ($("mc-adjust-hud-label")) {
    $("mc-adjust-hud-label").textContent = state.adjustMode === "stamp"
      ? "Drag on card to move main stamp"
      : "Drag on card to pan photo crop (scroll to zoom)";
  }
  if ($("mc-drag-photo-btn")) {
    const active = state.adjustMode === "photo";
    $("mc-drag-photo-btn").classList.toggle("is-ready", active);
    $("mc-drag-photo-btn").setAttribute("aria-pressed", String(active));
  }
  if ($("mc-drag-stamp-btn")) {
    const active = state.adjustMode === "stamp";
    $("mc-drag-stamp-btn").classList.toggle("is-ready", active);
    $("mc-drag-stamp-btn").setAttribute("aria-pressed", String(active));
  }
  if (state.adjustMode !== "none") {
    stopDeckInertia({ snapToCenter: true });
    if (typeof window !== "undefined" && window.innerWidth < 900) {
      setEditorOpen(false);
    }
  }
}

function launchRouletteSpin() {
  const list = getActiveCards();
  if (list.length <= 1) {
    setStatus("Add at least 2 cards to spin the roulette!");
    return;
  }
  setAdjustMode("none");
  setZoomInspect(false);
  if (state.viewMode !== "showcase") setViewMode("showcase");
  rouletteAudio.unlock();
  const dir = Math.random() < 0.5 ? -1 : 1;
  const vel = dir * (16 + Math.random() * 12);
  deckMotion.isRouletteDraw = true;
  startDeckSpin({ velocity: vel, settleOnly: false });
  setStatus("Spinning roulette… tap the deck anytime to stop!");
}

const rouletteAudio = createRouletteAudioController();

function syncSoundToggleButton() {
  const btn = $("mc-sound-btn");
  if (!btn) return;
  const on = rouletteAudio.isEnabled();
  btn.setAttribute("aria-pressed", String(on));
  btn.classList.toggle("is-active", on);
  const iconWrap = btn.querySelector(".mc-sound-icon");
  if (iconWrap) {
    iconWrap.innerHTML = iconMarkup(on ? "volumeOn" : "volumeOff");
  }
  const lbl = $("mc-sound-lbl");
  if (lbl) lbl.textContent = on ? "Sound" : "Muted";
}

function lerpValue(a, b, t) {
  return a + (b - a) * t;
}

const slidePool = new Map();

function clearSlidePool() {
  slidePool.clear();
  const track = $("mc-coverflow");
  if (track) track.replaceChildren();
}

function getPooledSlide(idx, lay) {
  let slide = slidePool.get(idx);
  if (!slide) {
    slide = createCoverflowSlideElement(idx, lay);
    slidePool.set(idx, slide);
    if (slidePool.size > 28) {
      const oldestKey = slidePool.keys().next().value;
      if (oldestKey !== undefined && oldestKey !== idx) {
        const oldEl = slidePool.get(oldestKey);
        slidePool.delete(oldestKey);
        if (oldEl && !oldEl.classList.contains("is-active")) oldEl.remove();
      }
    }
  }
  return slide;
}

function applyCoverflowSlidePose(slideEl, pos, fanBlend = deckMotion.fanBlend) {
  const blend = Math.max(0, Math.min(1, Number(fanBlend) || 0));
  const d = Math.abs(pos);

  // Pose A (blend = 0): Classic resting 3D Coverflow
  const cfD = Math.min(2.8, d);
  const cfTx = pos * 57 - Math.sign(pos) * Math.max(0, d - 1) * 14;
  const cfTz = -cfD * 92;
  const cfRotY = Math.max(-38, Math.min(38, -pos * 23));
  const cfScale = Math.max(0.46, 1 - cfD * 0.21);
  const cfOpacity = d >= 2.35 ? 0 : (d <= 1 ? (1 - d * 0.26) : Math.max(0, 0.74 - (d - 1) * 0.48));

  // Pose B (blend = 1): Swiped / Spinning Curved Card Fan (pure GPU compositor props: transform + opacity)
  const fanD = Math.min(3.6, d);
  const fanTx = pos * 34 - Math.sign(pos) * Math.max(0, d - 1) * 4.5;
  const peelLift = d < 0.75 ? Math.sin((d / 0.75) * Math.PI) * 2.2 : 0;
  const fanTy = Math.pow(fanD, 1.38) * 5.2 - peelLift;
  const fanTz = -fanD * 44;
  const fanRotZ = Math.max(-34, Math.min(34, pos * 10.5));
  const fanRotY = Math.max(-14, Math.min(14, -pos * 4.5));
  const fanScale = Math.max(0.68, 1 - fanD * 0.075);
  const fanOpacity = d >= 3.25 ? 0 : (d <= 1.2 ? 1 - d * 0.08 : Math.max(0, 0.9 - (d - 1.2) * 0.45));

  const txPct = lerpValue(cfTx, fanTx, blend);
  const tyPct = lerpValue(0, fanTy, blend);
  const tzPx = lerpValue(cfTz, fanTz, blend);
  const rotZ = lerpValue(0, fanRotZ, blend);
  const rotY = lerpValue(cfRotY, fanRotY, blend);
  const scale = lerpValue(cfScale, fanScale, blend);
  const opacity = lerpValue(cfOpacity, fanOpacity, blend);

  slideEl.style.zIndex = String(Math.round(40 - Math.min(3.6, d) * 10));
  slideEl.style.transform = `translate(-50%, -50%) translate3d(${txPct.toFixed(2)}%, ${tyPct.toFixed(2)}%, ${tzPx.toFixed(1)}px) rotateZ(${rotZ.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
  slideEl.style.opacity = opacity.toFixed(3);
}

function setMotionActiveAttr(active) {
  const shell = $("mc-shell");
  if (!shell) return;
  if (active) shell.dataset.motion = "active";
  else delete shell.dataset.motion;
}

function updateCoverflowDrag(dragNorm = deckMotion.offset, fanBlend = deckMotion.fanBlend) {
  const track = $("mc-coverflow");
  if (!track) return;
  track.querySelectorAll(".mc-cf-slide").forEach(slideEl => {
    if (slideEl.hidden || slideEl.classList.contains("is-exiting")) return;
    const rel = Number(slideEl.dataset.cfRel ?? 0);
    applyCoverflowSlidePose(slideEl, rel + dragNorm, fanBlend);
  });
}

function stepActiveCardDuringMotion(delta, { speed = Math.abs(deckMotion.velocity) } = {}) {
  const list = getActiveCards();
  if (list.length <= 1 || !delta) return;
  state.activeIndex = ((state.activeIndex + delta) % list.length + list.length) % list.length;
  state.flipped = false;
  deckMotion.crossedCards += 1;
  rouletteAudio.playTick(speed);
  syncTrackWindowLightweight();
}

function syncTrackWindowLightweight() {
  const { list, index } = getActiveCard();
  const track = $("mc-coverflow");
  if (!track || !list.length) return;
  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const win = getCoverflowWindow(index, list.length);
  const keepMap = new Map(win.map(w => [w.index, w.rel]));

  track.querySelectorAll(".mc-cf-slide").forEach(slide => {
    const sIdx = Number(slide.dataset.cardIndex);
    if (!keepMap.has(sIdx)) {
      slide.hidden = true;
      slide.classList.remove("is-exiting");
      assignActiveSlideIds(slide, false);
    }
  });

  for (const { index: cIdx, rel } of win) {
    const slide = getPooledSlide(cIdx, lay);
    slide.hidden = false;
    slide.classList.remove("is-exiting");
    slide.dataset.cfRel = String(rel);
    if (slide.parentElement !== track) {
      slide.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
      track.append(slide);
    }
    const frontWrap = slide.querySelector(".mc-card-front .mc-card-svg-wrap");
    const frontRenderKey = `${state.renderStamp}|${cIdx}`;
    if (frontWrap && frontWrap.dataset.renderedKey !== frontRenderKey) {
      const frontDoc = buildSingleCardSvg({
        card: list[cIdx],
        cardIndex: cIdx,
        settings,
        side: "front",
        includeBleed: false,
        fontCss: FONTCSS,
        renderFront: renderCard,
        renderBack: renderCardBack
      });
      frontWrap.innerHTML = frontDoc.svg;
      frontWrap.dataset.renderedKey = frontRenderKey;
    }
    assignActiveSlideIds(slide, rel === 0);
    applyCoverflowSlidePose(slide, rel + deckMotion.offset, deckMotion.fanBlend);
  }

  if ($("mc-index-pill")) $("mc-index-pill").textContent = `${index + 1} / ${list.length}`;
  if ($("mc-zen-index")) $("mc-zen-index").textContent = `${index + 1} / ${list.length}`;
}

function stopDeckInertia({ snapToCenter = false } = {}) {
  if (deckMotion.rafId) {
    cancelAnimationFrame(deckMotion.rafId);
    deckMotion.rafId = 0;
  }
  deckMotion.spinning = false;
  deckMotion.settling = false;
  deckMotion.velocity = 0;
  if (snapToCenter) {
    deckMotion.offset = 0;
    deckMotion.fanBlend = 0;
    deckMotion.hadSpin = false;
    deckMotion.crossedCards = 0;
    deckMotion.isRouletteDraw = false;
    setMotionActiveAttr(false);
    const track = $("mc-coverflow");
    if (track) delete track.dataset.dragging;
    updateCoverflowDrag(0, 0);
  }
}

function startDeckSpin({ velocity = 0, settleOnly = false } = {}) {
  const preservedCrossed = deckMotion.crossedCards;
  const preservedRoulette = deckMotion.isRouletteDraw;
  stopDeckInertia({ snapToCenter: false });
  const track = $("mc-coverflow");
  if (track) track.dataset.dragging = "true";
  setMotionActiveAttr(true);
  deckMotion.velocity = velocity;
  deckMotion.spinning = true;
  deckMotion.settling = Boolean(settleOnly);
  deckMotion.hadSpin = !settleOnly || preservedCrossed > 0;
  deckMotion.isRouletteDraw = preservedRoulette;
  deckMotion.lastTs = performance.now();

  const tick = now => {
    if (!deckMotion.spinning) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - deckMotion.lastTs) / 1000));
    deckMotion.lastTs = now;

    if (!deckMotion.settling) {
      deckMotion.offset += deckMotion.velocity * dt;
      // Smooth viscous deceleration: hard swipes coast cleanly across multiple cards
      deckMotion.velocity *= Math.pow(0.22, dt);

      while (deckMotion.offset <= -0.5) {
        deckMotion.offset += 1;
        stepActiveCardDuringMotion(1);
      }
      while (deckMotion.offset >= 0.5) {
        deckMotion.offset -= 1;
        stepActiveCardDuringMotion(-1);
      }

      const speed = Math.abs(deckMotion.velocity);
      const targetFan = Math.min(1, speed / 2.2 + Math.min(0.65, Math.abs(deckMotion.offset) * 1.2));
      deckMotion.fanBlend += (targetFan - deckMotion.fanBlend) * Math.min(1, dt * 11);

      if (speed < 0.85) {
        deckMotion.settling = true;
        deckMotion.velocity = 0;
      }
    } else {
      // Smooth spring back to resting Coverflow center
      deckMotion.offset *= Math.pow(0.0015, dt);
      deckMotion.fanBlend *= Math.pow(0.008, dt);
      if (Math.abs(deckMotion.offset) < 0.004 && deckMotion.fanBlend < 0.012) {
        const shouldPlaySettle = deckMotion.hadSpin;
        const wasRoulette = deckMotion.isRouletteDraw;
        stopDeckInertia({ snapToCenter: true });
        if (shouldPlaySettle) rouletteAudio.playSettle();
        renderStage({ structural: true, moveDir: 0 });
        if (wasRoulette) {
          const { card: winCard, index: winIdx } = getActiveCard();
          const winSlide = $("mc-coverflow")?.querySelector(".mc-cf-slide.is-active");
          if (winSlide) {
            winSlide.classList.add("is-roulette-winner");
            setTimeout(() => winSlide.classList.remove("is-roulette-winner"), 1600);
          }
          if (winCard) {
            setStatus(`Roulette landed on #${winIdx + 1}: ${winCard.title || `Card #${winIdx + 1}`}!`);
          }
        }
        if (!$("mc-editor")?.hidden) syncEditorInputs();
        persistLocalCompanionState();
        return;
      }
    }

    updateCoverflowDrag(deckMotion.offset, deckMotion.fanBlend);
    deckMotion.rafId = requestAnimationFrame(tick);
  };

  deckMotion.rafId = requestAnimationFrame(tick);
}

function createCoverflowSlideElement(idx, lay) {
  const slide = document.createElement("div");
  slide.className = "mc-cf-slide";
  slide.dataset.cardIndex = String(idx);
  slide.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
  slide.innerHTML = `
    <div class="mc-card-3d" data-flipped="false">
      <div class="mc-card-face mc-card-front">
        <div class="mc-card-svg-wrap"></div>
        <div class="mc-card-glint" aria-hidden="true"></div>
      </div>
      <div class="mc-card-face mc-card-back">
        <div class="mc-card-svg-wrap"></div>
      </div>
    </div>`;
  return slide;
}

function assignActiveSlideIds(slide, isActive) {
  const card3d = slide.querySelector(".mc-card-3d");
  const frontWrap = slide.querySelector(".mc-card-front .mc-card-svg-wrap");
  const backWrap = slide.querySelector(".mc-card-back .mc-card-svg-wrap");
  const glint = slide.querySelector(".mc-card-glint");
  slide.classList.toggle("is-active", isActive);
  if (isActive) {
    if (card3d) {
      card3d.id = "mc-card-3d";
      card3d.dataset.flipped = String(state.flipped);
    }
    if (frontWrap) frontWrap.id = "mc-front-svg";
    if (backWrap) backWrap.id = "mc-back-svg";
    if (glint) {
      glint.id = "mc-card-glint";
      glint.hidden = false;
    }
  } else {
    if (card3d) {
      if (card3d.id === "mc-card-3d") card3d.removeAttribute("id");
      card3d.dataset.flipped = "false";
      card3d.dataset.tilting = "false";
      card3d.style.removeProperty("--mc-rx");
      card3d.style.removeProperty("--mc-ry");
    }
    if (frontWrap && frontWrap.id === "mc-front-svg") frontWrap.removeAttribute("id");
    if (backWrap) {
      if (backWrap.id === "mc-back-svg") backWrap.removeAttribute("id");
      backWrap.textContent = "";
    }
    if (glint) {
      if (glint.id === "mc-card-glint") glint.removeAttribute("id");
      glint.hidden = true;
    }
  }
}

function renderStage({ structural = true, moveDir = 0, resetTrack = false, refreshAllVisible = false } = {}) {
  const { list, card, index } = getActiveCard();
  if (!card) return;
  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const track = $("mc-coverflow");

  if (track) {
    if (resetTrack) {
      clearSlidePool();
    }

    const win = getCoverflowWindow(index, list.length);
    const keepMap = new Map(win.map(w => [w.index, w.rel]));
    const existingByIndex = new Map();

    track.querySelectorAll(".mc-cf-slide").forEach(slide => {
      const sIdx = Number(slide.dataset.cardIndex);
      if (keepMap.has(sIdx)) {
        if (slide._exitTimer) {
          clearTimeout(slide._exitTimer);
          slide._exitTimer = null;
        }
        slide.hidden = false;
        slide.classList.remove("is-exiting");
        existingByIndex.set(sIdx, slide);
      } else if (structural && moveDir !== 0 && !slide.classList.contains("is-exiting")) {
        const oldRel = Number(slide.dataset.cfRel ?? 0);
        assignActiveSlideIds(slide, false);
        slide.classList.add("is-exiting");
        applyCoverflowSlidePose(slide, oldRel - (moveDir || Math.sign(oldRel) || 1));
        slide._exitTimer = setTimeout(() => { slide.hidden = true; slide.classList.remove("is-exiting"); }, 420);
      } else {
        slide.hidden = true;
        slide.classList.remove("is-exiting");
        assignActiveSlideIds(slide, false);
      }
    });

    const newlyEntered = [];
    for (const { index: cIdx, rel } of win) {
      const cItem = list[cIdx];
      const isActive = rel === 0;
      let slide = existingByIndex.get(cIdx) || slidePool.get(cIdx);
      const isNew = !slide;
      if (!slide) {
        slide = getPooledSlide(cIdx, lay);
        if (structural && moveDir !== 0) {
          const entryPos = rel + (moveDir > 0 ? 1 : -1);
          applyCoverflowSlidePose(slide, entryPos);
          slide.style.opacity = "0";
          newlyEntered.push({ slide, rel });
        }
        track.append(slide);
      } else {
        if (slide._exitTimer) {
          clearTimeout(slide._exitTimer);
          slide._exitTimer = null;
        }
        slide.hidden = false;
        slide.classList.remove("is-exiting");
        if (slide.parentElement !== track) track.append(slide);
      }

      slide.dataset.cfRel = String(rel);
      slide.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
      assignActiveSlideIds(slide, isActive);

      const frontWrap = slide.querySelector(".mc-card-front .mc-card-svg-wrap");
      const frontRenderKey = `${state.renderStamp}|${cIdx}`;
      const alreadyFreshDuringMotion = deckMotion.spinning || track.dataset.dragging === "true";
      const shouldRenderFront = (!alreadyFreshDuringMotion && (structural || isNew || isActive || refreshAllVisible)) ||
        (frontWrap && frontWrap.dataset.renderedKey !== frontRenderKey);
      if (frontWrap && shouldRenderFront) {
        const frontDoc = buildSingleCardSvg({
          card: cItem,
          cardIndex: cIdx,
          settings,
          side: "front",
          includeBleed: false,
          fontCss: FONTCSS,
          renderFront: renderCard,
          renderBack: renderCardBack
        });
        frontWrap.innerHTML = frontDoc.svg;
        frontWrap.dataset.renderedKey = frontRenderKey;
      }

      if (isActive && !alreadyFreshDuringMotion) {
        const backWrap = slide.querySelector(".mc-card-back .mc-card-svg-wrap");
        if (backWrap) {
          const backDoc = buildSingleCardSvg({
            card: cItem,
            cardIndex: cIdx,
            settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
            side: "back",
            includeBleed: false,
            fontCss: FONTCSS,
            renderFront: renderCard,
            renderBack: renderCardBack
          });
          backWrap.innerHTML = backDoc.svg;
        }
      }

      if (!newlyEntered.some(item => item.slide === slide)) {
        applyCoverflowSlidePose(slide, rel + deckMotion.offset, deckMotion.fanBlend);
      }
    }

    if (newlyEntered.length) {
      void track.offsetWidth;
      for (const item of newlyEntered) {
        applyCoverflowSlidePose(item.slide, item.rel);
      }
    }
  }

  const themeKey = card.theme && THEMES[card.theme] ? card.theme : (settings.style || "cream");
  const themeName = THEMES[themeKey]?.n || themeKey;
  const accentHex = hslToHex(card);

  if ($("mc-stage-glow")) {
    $("mc-stage-glow").style.setProperty("--mc-glow", `${accentHex}2a`);
  }
  if ($("mc-deck-name")) $("mc-deck-name").textContent = state.project.name || "Trading Card Binder";
  if ($("mc-deck-count")) $("mc-deck-count").textContent = `${list.length} card${list.length === 1 ? "" : "s"}`;
  if ($("mc-deck-meta")) $("mc-deck-meta").textContent = `${lay.cardSize} · ${state.sourceLabel}`;
  if ($("mc-index-pill")) $("mc-index-pill").textContent = `${index + 1} / ${list.length}`;
  if ($("mc-zen-index")) $("mc-zen-index").textContent = `${index + 1} / ${list.length}`;
  if (state.viewMode === "binder") renderBinderSheet();
  if ($("mc-card-label")) $("mc-card-label").textContent = card.title || `Card #${index + 1}`;
  if ($("mc-card-subline")) {
    const effKind = resolveCardKind(card, settings);
    const subTag = effKind === "memory"
      ? ([card.loc, card.year, themeName].filter(Boolean).join(" · "))
      : `${themeName} · ${card.stx || settings.stamp || "Stamp"}`;
    $("mc-card-subline").textContent = subTag;
  }
  const notesPrev = $("mc-card-notes-preview");
  const isMemMode = state.binderMode === "memories";
  if (notesPrev) {
    const noteTxt = String(card.notes || "").trim();
    notesPrev.hidden = isMemMode || !noteTxt;
    notesPrev.textContent = (!isMemMode && noteTxt) ? `“${noteTxt}”` : "";
  }
  const storyCard = $("mc-memory-story-card");
  if (storyCard) {
    storyCard.hidden = !isMemMode;
    if (isMemMode) {
      const metaParts = [card.loc, card.year, card.genre].map(v => String(v || "").trim()).filter(Boolean);
      if ($("mc-memory-story-meta")) {
        $("mc-memory-story-meta").textContent = metaParts.join(" · ") || "Polaroid Memory";
      }
      if ($("mc-memory-story-text")) {
        const story = String(card.notes || "").trim();
        $("mc-memory-story-text").textContent = story || "Tap Edit Story to write the memory behind this photo…";
      }
    }
  }

  if ($("mc-prev-card")) $("mc-prev-card").disabled = list.length <= 1;
  if ($("mc-next-card")) $("mc-next-card").disabled = list.length <= 1;
  if ($("mc-del-card-btn")) $("mc-del-card-btn").disabled = list.length <= 1;

  if (structural || resetTrack) {
    const dots = $("mc-pager-dots");
    if (dots) {
      dots.replaceChildren();
      dots.hidden = state.viewMode !== "showcase" || list.length > 24;
      list.forEach((cItem, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `mc-pager-dot${i === index ? " is-active" : ""}`;
        btn.title = cItem.title || `Card ${i + 1}`;
        btn.setAttribute("aria-label", `View ${cItem.title || `Card ${i + 1}`}`);
        btn.addEventListener("click", () => selectCard(i));
        dots.append(btn);
      });
    }
  }

  if (state.viewMode === "collection") {
    renderCollectionGrid();
  }
}

function getCardCategory(card, settings = state.project.settings, lay = computeCompanionCardLayout(settings)) {
  if (card?.kind === "visiting" || lay.isVisiting) return "visiting";
  return resolveCardKind(card, settings);
}

function getFilteredSortedCards() {
  const list = getActiveCards();
  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const tokens = String(state.collectionSearch || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filterType = String(state.collectionFilter || "all");
  const sortMode = String(state.collectionSort || "custom");

  const matches = [];
  list.forEach((card, idx) => {
    const category = getCardCategory(card, settings, lay);
    if (filterType !== "all" && category !== filterType) return;
    if (tokens.length) {
      const hay = [card.title, card.genre, card.loc, card.code, card.year, card.theme, card.role, card.company, card.stx]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!tokens.every(t => hay.includes(t))) return;
    }
    matches.push({ card, idx, category });
  });

  if (sortMode === "title-asc") {
    matches.sort((a, b) => String(a.card.title || "").localeCompare(String(b.card.title || "")) || a.idx - b.idx);
  } else if (sortMode === "title-desc") {
    matches.sort((a, b) => String(b.card.title || "").localeCompare(String(a.card.title || "")) || a.idx - b.idx);
  } else if (sortMode === "type") {
    matches.sort((a, b) => a.category.localeCompare(b.category) || String(a.card.title || "").localeCompare(String(b.card.title || "")) || a.idx - b.idx);
  }
  return { matches, total: list.length, hasFilter: Boolean(tokens.length || filterType !== "all") };
}

function syncCollectionBulkBar() {
  const list = getActiveCards();
  const validSet = new Set();
  state.selectedIndices.forEach(i => {
    if (Number.isInteger(i) && i >= 0 && i < list.length) validSet.add(i);
  });
  state.selectedIndices = [...validSet].sort((a, b) => a - b);
  const count = state.selectedIndices.length;

  const view = $("mc-collection-view");
  if (view) view.dataset.selectMode = state.selectMode ? "true" : "false";
  const toggleBtn = $("mc-select-mode-btn");
  if (toggleBtn) {
    toggleBtn.classList.toggle("is-active", state.selectMode);
    toggleBtn.setAttribute("aria-pressed", String(state.selectMode));
  }
  const bulkBar = $("mc-bulk-bar");
  if (bulkBar) bulkBar.hidden = !state.selectMode && count === 0;
  if ($("mc-bulk-count")) $("mc-bulk-count").textContent = `${count} selected`;
  if ($("mc-bulk-clear")) $("mc-bulk-clear").disabled = count === 0;
  if ($("mc-bulk-dup")) $("mc-bulk-dup").disabled = count === 0;
  if ($("mc-bulk-print")) $("mc-bulk-print").disabled = count === 0;
  if ($("mc-bulk-pdf")) $("mc-bulk-pdf").disabled = count === 0;
  if ($("mc-bulk-zip")) $("mc-bulk-zip").disabled = count === 0;
  if ($("mc-bulk-json")) $("mc-bulk-json").disabled = count === 0;
  if ($("mc-bulk-del")) $("mc-bulk-del").disabled = count === 0 || count >= list.length;
  syncStyleClipboardButtons();
}

function syncGridSelectionDom() {
  const selectedSet = new Set(state.selectedIndices);
  document.querySelectorAll("#mc-collection-grid [data-mc-grid-idx]").forEach(tile => {
    const idx = Number(tile.dataset.mcGridIdx);
    const isSelected = selectedSet.has(idx);
    tile.classList.toggle("is-selected", isSelected);
    const check = tile.querySelector("[data-mc-select-idx]");
    if (check) check.setAttribute("aria-checked", String(isSelected));
  });
}

function toggleCardSelection(idx) {
  const list = getActiveCards();
  if (!Number.isInteger(idx) || idx < 0 || idx >= list.length) return;
  const set = new Set(state.selectedIndices);
  if (set.has(idx)) set.delete(idx);
  else set.add(idx);
  state.selectedIndices = [...set].sort((a, b) => a - b);
  syncCollectionBulkBar();
  syncGridSelectionDom();
}

function renderCollectionGrid() {
  const grid = $("mc-collection-grid");
  if (!grid) return;
  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const { matches, total, hasFilter } = getFilteredSortedCards();
  const selectedSet = new Set(state.selectedIndices);

  syncCollectionBulkBar();

  if ($("mc-collection-count")) {
    $("mc-collection-count").textContent = hasFilter
      ? `${matches.length} / ${total} matching`
      : `${total} card${total === 1 ? "" : "s"}`;
  }

  grid.replaceChildren();
  if (!matches.length) {
    grid.innerHTML = `<div class="mc-collection-empty">No cards match the current search or filter.</div>`;
    return;
  }

  const allowDragReorder = !hasFilter && String(state.collectionSort || "custom") === "custom" && list.length > 1;
  matches.forEach(({ card, idx }) => {
    const isSelected = selectedSet.has(idx);
    const tile = document.createElement("div");
    tile.className = `mc-grid-card${idx === state.activeIndex ? " is-active" : ""}${isSelected ? " is-selected" : ""}`;
    tile.dataset.mcGridIdx = String(idx);
    tile.setAttribute("role", "listitem");
    tile.tabIndex = 0;
    tile.draggable = allowDragReorder;
    tile.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);

    const cacheKey = `${idx}|${card.kind || ""}|${settings.cardKind || ""}|${card.theme || settings.style || ""}|${settings.cardSize || ""}|${settings.bleedMm || 0}|${state.renderStamp}`;
    const cached = gridThumbCache.get(card);
    let frontSvg;
    if (cached && cached.key === cacheKey) {
      frontSvg = cached.svg;
    } else {
      frontSvg = buildSingleCardSvg({
        card,
        cardIndex: idx,
        settings,
        side: "front",
        includeBleed: false,
        fontCss: FONTCSS,
        renderFront: renderCard,
        renderBack: renderCardBack
      }).svg;
      gridThumbCache.set(card, { key: cacheKey, svg: frontSvg });
    }
    const themeKey = card.theme && THEMES[card.theme] ? card.theme : (settings.style || "cream");
    const themeLabel = THEMES[themeKey]?.n || themeKey;
    const subParts = [card.genre || card.role, themeLabel].filter(Boolean).join(" · ");

    tile.innerHTML = `
      <span class="mc-grid-check" data-mc-select-idx="${idx}" role="checkbox" aria-checked="${isSelected ? "true" : "false"}" title="Select card #${idx + 1}">✓</span>
      <div class="mc-grid-thumb">${frontSvg}</div>
      <div class="mc-grid-meta">
        <div class="mc-grid-meta-top">
          <strong>${escapeHtml(card.title || `Card #${idx + 1}`)}</strong>
          <span class="mc-grid-num">#${idx + 1}</span>
        </div>
        <span class="mc-grid-sub">${escapeHtml(subParts || "Trading Card")}</span>
      </div>`;
    if (allowDragReorder) {
      tile.addEventListener("dragstart", ev => {
        gridDraggedIdx = idx;
        tile.classList.add("is-dragging");
        if (ev.dataTransfer) {
          ev.dataTransfer.effectAllowed = "move";
          ev.dataTransfer.setData("text/x-mc-grid-idx", String(idx));
        }
      });
      tile.addEventListener("dragend", () => {
        gridDraggedIdx = -1;
        grid.querySelectorAll(".mc-grid-card").forEach(el => el.classList.remove("is-dragging", "is-drop-before", "is-drop-after"));
      });
      tile.addEventListener("dragover", ev => {
        if (gridDraggedIdx < 0 || gridDraggedIdx === idx) return;
        ev.preventDefault();
        const rect = tile.getBoundingClientRect();
        const after = ev.clientX > rect.left + rect.width / 2;
        tile.classList.toggle("is-drop-before", !after);
        tile.classList.toggle("is-drop-after", after);
      });
      tile.addEventListener("dragleave", () => {
        tile.classList.remove("is-drop-before", "is-drop-after");
      });
      tile.addEventListener("drop", ev => {
        ev.preventDefault();
        const rect = tile.getBoundingClientRect();
        const after = ev.clientX > rect.left + rect.width / 2;
        tile.classList.remove("is-drop-before", "is-drop-after");
        const from = gridDraggedIdx;
        gridDraggedIdx = -1;
        if (from < 0 || from >= list.length || from === idx) return;
        let to = after ? idx + 1 : idx;
        if (from < to) to -= 1;
        if (from === to) return;
        history.endCoalescing();
        const nextCards = state.project.cards.slice();
        const [moved] = nextCards.splice(from, 1);
        nextCards.splice(to, 0, moved);
        state.project.cards = nextCards;
        state.activeIndex = to;
        state.renderStamp += 1;
        setDirty(true);
        renderStage({ structural: true, resetTrack: true });
        history.record(captureHistorySnapshot(), "Reorder cards in grid");
        persistLocalCompanionState();
        setStatus(`Moved "${moved?.title || `Card #${from + 1}`}" to slot #${to + 1}.`);
      });
    }
    grid.append(tile);
  });
}

function undoLastChange() {
  const res = history.undo();
  if (!res?.snapshot) return;
  const snap = res.snapshot;
  state.project = cloneSnapshotValue(snap.project);
  state.renderStamp += 1;
  state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(snap.activeIndex) || 0));
  state.includeBleed = Boolean(snap.includeBleed);
  state.sourceLabel = String(snap.sourceLabel || state.sourceLabel);
  state.selectedIndices = [];
  setDirty(Boolean(snap.isDirty));
  renderStage({ structural: true, resetTrack: true });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  persistLocalCompanionState();
  setStatus(`Undid: ${res.label}`);
}

function redoLastChange() {
  const res = history.redo();
  if (!res?.snapshot) return;
  const snap = res.snapshot;
  state.project = cloneSnapshotValue(snap.project);
  state.renderStamp += 1;
  state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(snap.activeIndex) || 0));
  state.includeBleed = Boolean(snap.includeBleed);
  state.sourceLabel = String(snap.sourceLabel || state.sourceLabel);
  state.selectedIndices = [];
  setDirty(Boolean(snap.isDirty));
  renderStage({ structural: true, resetTrack: true });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  persistLocalCompanionState();
  setStatus(`Redid: ${res.label}`);
}

function copyActiveCardStyle() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const props = {};
  COPYABLE_STYLE_KEYS.forEach(key => {
    if (card[key] !== undefined) props[key] = cloneSnapshotValue(card[key]);
  });
  const sourceTitle = card.title || `Card #${index + 1}`;
  state.copiedStyle = { sourceTitle, props };
  syncStyleClipboardButtons();
  setStatus(`Copied style from "${sourceTitle}" (theme, colors, typography, borders, paper & stamps).`);
}

function applyCopiedStyleToIndices(indices, label = "Paste style") {
  if (!state.copiedStyle?.props) {
    setStatus("Copy a card style first before pasting.");
    return;
  }
  const cards = getActiveCards();
  const valid = indices.filter(i => Number.isInteger(i) && i >= 0 && i < cards.length);
  if (!valid.length) return;

  history.endCoalescing();
  state.renderStamp += 1;
  valid.forEach(idx => {
    const target = cards[idx];
    COPYABLE_STYLE_KEYS.forEach(key => { delete target[key]; });
    Object.entries(state.copiedStyle.props).forEach(([key, val]) => {
      target[key] = cloneSnapshotValue(val);
    });
  });

  if (valid.length > 1 || valid[0] === state.activeIndex) {
    renderStage({ structural: state.viewMode === "collection", refreshAllVisible: true });
  } else {
    renderStage({ structural: true, refreshAllVisible: true });
  }
  setDirty(true);
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  history.record(captureHistorySnapshot(), label);
  persistLocalCompanionState();
  setStatus(`Applied "${state.copiedStyle.sourceTitle}" style to ${valid.length} card${valid.length === 1 ? "" : "s"} (kept original text & photos).`);
}

function createNewCard() {
  const cards = Array.isArray(state.project.cards) ? state.project.cards : (state.project.cards = []);
  if (cards.length >= MAX_CARDS_LIMIT) {
    showAlertBanner(`Deck limit is ${MAX_CARDS_LIMIT} cards — delete a card before adding another.`, "warn");
    return;
  }

  stopDeckInertia({ snapToCenter: true });
  history.endCoalescing();

  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const nextNum = cards.length + 1;
  const isMemMode = state.binderMode === "memories";
  const freshCard = normalizeCompanionCard(
    isMemMode
      ? {
          kind: "memory",
          title: `Memory #${nextNum}`,
          year: String(new Date().getFullYear()),
          theme: "polaroid",
          nfc: false,
          printMemoryNote: true
        }
      : {
          title: `New Card ${nextNum}`,
          year: String(new Date().getFullYear()),
          ...(lay.isVisiting ? { kind: "visiting" } : {})
        },
    cards.length
  );

  const insertPos = cards.length ? Math.min(cards.length, state.activeIndex + 1) : 0;
  cards.splice(insertPos, 0, freshCard);
  state.project.count = cards.length;
  state.renderStamp += 1;
  state.activeIndex = insertPos;
  state.flipped = false;
  state.selectedIndices = [];
  state.selectMode = false;
  setDirty(true);

  if (state.viewMode !== "showcase") {
    setViewMode("showcase");
  } else {
    renderStage({ structural: true, resetTrack: true });
  }
  setEditorOpen(true);
  setActiveEditorTab("content");
  syncEditorInputs();
  history.record(captureHistorySnapshot(), "Create new card");
  persistLocalCompanionState();
  setStatus(`Created card #${insertPos + 1} (${cards.length} total).`);
  setTimeout(() => {
    $("mc-in-title")?.focus();
    $("mc-in-title")?.select?.();
  }, 40);
}

function duplicateCardsAtIndices(indices) {
  const cards = Array.isArray(state.project.cards) ? state.project.cards : [];
  const valid = [...new Set(indices)].filter(i => Number.isInteger(i) && i >= 0 && i < cards.length).sort((a, b) => a - b);
  if (!valid.length) return;
  if (cards.length + valid.length > MAX_CARDS_LIMIT) {
    showAlertBanner(`Deck limit is ${MAX_CARDS_LIMIT} cards — cannot duplicate ${valid.length} card(s).`, "warn");
    return;
  }

  history.endCoalescing();
  const clones = valid.map(i => {
    const copy = cloneSnapshotValue(cards[i]);
    copy.title = copy.title ? `${copy.title} (Copy)` : `Card #${i + 1} (Copy)`;
    return copy;
  });
  const insertPos = valid[valid.length - 1] + 1;
  state.project.cards.splice(insertPos, 0, ...clones);
  state.project.count = state.project.cards.length;
  state.renderStamp += 1;
  state.activeIndex = insertPos;
  state.flipped = false;
  state.selectedIndices = [];
  setDirty(true);
  renderStage({ structural: true, resetTrack: true });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  history.record(captureHistorySnapshot(), clones.length === 1 ? "Duplicate card" : `Duplicate ${clones.length} cards`);
  persistLocalCompanionState();
  setStatus(`Duplicated ${clones.length} card${clones.length === 1 ? "" : "s"} into deck (${state.project.cards.length} total).`);
}

async function deleteCardsAtIndices(indices) {
  const cards = getActiveCards();
  const valid = [...new Set(indices)].filter(i => Number.isInteger(i) && i >= 0 && i < cards.length).sort((a, b) => a - b);
  if (!valid.length) return;
  if (valid.length >= cards.length) {
    showAlertBanner("At least 1 card must remain in the deck.", "warn");
    setStatus("Cannot delete all cards.");
    return;
  }

  const label = valid.length === 1
    ? `"${cards[valid[0]].title || `Card #${valid[0] + 1}`}"`
    : `${valid.length} selected cards`;
  const confirmed = await confirmAction({
    title: valid.length === 1 ? "Delete Card?" : "Delete Selected Cards?",
    message: `Remove ${label} from this deck? You can still reverse this with Undo.`,
    confirmLabel: "Delete",
    danger: true
  });
  if (!confirmed) return;

  history.endCoalescing();
  const delSet = new Set(valid);
  state.project.cards = state.project.cards.filter((_, i) => !delSet.has(i));
  state.project.count = state.project.cards.length;
  state.renderStamp += 1;
  state.activeIndex = Math.max(0, Math.min(state.project.cards.length - 1, state.activeIndex));
  state.flipped = false;
  state.selectedIndices = [];
  setDirty(true);
  renderStage({ structural: true, resetTrack: true });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  history.record(captureHistorySnapshot(), valid.length === 1 ? "Delete card" : `Delete ${valid.length} cards`);
  persistLocalCompanionState();
  setStatus(`Removed ${label} (${state.project.cards.length} remaining).`);
}

function setZoomInspect(enabled) {
  state.zoomInspect = Boolean(enabled) && state.viewMode === "showcase";
  if ($("mc-stage")) $("mc-stage").dataset.zoomed = state.zoomInspect ? "true" : "false";
  ["mc-zoom-btn", "mc-zen-zoom"].forEach(id => {
    const btn = $(id);
    if (!btn) return;
    btn.classList.toggle("is-ready", state.zoomInspect);
    btn.setAttribute("aria-pressed", String(state.zoomInspect));
  });
  if (state.zoomInspect) stopDeckInertia({ snapToCenter: true });
}

function setZenMode(enabled) {
  state.zenMode = Boolean(enabled);
  if (state.zenMode && state.viewMode !== "showcase") {
    setViewMode("showcase");
  }
  const shell = $("mc-shell");
  if (shell) shell.dataset.zen = state.zenMode ? "true" : "false";
  if ($("mc-zen-hud")) $("mc-zen-hud").hidden = !state.zenMode;
  if ($("mc-zen-btn")) {
    $("mc-zen-btn").classList.toggle("is-ready", state.zenMode);
    $("mc-zen-btn").setAttribute("aria-pressed", String(state.zenMode));
  }
  if (state.zenMode) setEditorOpen(false);
}

function renderBinderSheet({ turnDir = 0 } = {}) {
  const sheetEl = $("mc-binder-sheet");
  const stageEl = $("mc-binder-stage");
  if (!sheetEl) return;

  let turnGhost = null;
  if (stageEl) {
    stageEl.querySelectorAll(".mc-binder-sheet-ghost").forEach(el => el.remove());
    sheetEl.classList.remove("is-turning-in-next", "is-turning-in-prev");
    if (turnDir !== 0 && sheetEl.childElementCount > 0) {
      turnGhost = sheetEl.cloneNode(true);
      turnGhost.removeAttribute("id");
      turnGhost.setAttribute("aria-hidden", "true");
      turnGhost.querySelectorAll("svg").forEach((svgEl, gi) => {
        svgEl.innerHTML = scopeSvgIds(svgEl.innerHTML, `ghost-${gi}-`);
      });
      turnGhost.classList.add("mc-binder-sheet-ghost", turnDir > 0 ? "is-turn-out-next" : "is-turn-out-prev");
      stageEl.append(turnGhost);
    }
  }

  const list = getActiveCards();
  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const perPage = 9;
  const totalPages = Math.max(1, Math.ceil(list.length / perPage));
  state.binderPage = Math.max(0, Math.min(totalPages - 1, Number(state.binderPage) || 0));

  if ($("mc-binder-page-info")) {
    $("mc-binder-page-info").textContent = `Page ${state.binderPage + 1} of ${totalPages} · ${list.length} card${list.length === 1 ? "" : "s"}`;
  }
  if ($("mc-binder-prev")) $("mc-binder-prev").disabled = state.binderPage <= 0;
  if ($("mc-binder-next")) $("mc-binder-next").disabled = state.binderPage >= totalPages - 1;
  if ($("mc-binder-flip-page")) {
    $("mc-binder-flip-page").classList.toggle("is-active", state.binderFlipAll);
    $("mc-binder-flip-page").setAttribute("aria-pressed", String(state.binderFlipAll));
  }

  const start = state.binderPage * perPage;
  sheetEl.replaceChildren();
  const showBack = Boolean(state.binderFlipAll && settings.cardBack);

  for (let slot = 0; slot < perPage; slot++) {
    const cardIdx = start + slot;
    const pocket = document.createElement("div");
    pocket.className = "mc-binder-pocket";
    pocket.setAttribute("role", "listitem");
    pocket.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);

    if (cardIdx >= list.length) {
      pocket.classList.add("is-empty");
      pocket.innerHTML = `<span class="mc-pocket-empty">Empty Slot</span>`;
      sheetEl.append(pocket);
      continue;
    }

    const card = list[cardIdx];
    const isActive = cardIdx === state.activeIndex;
    pocket.classList.toggle("is-active", isActive);
    pocket.tabIndex = 0;
    pocket.dataset.mcBinderIdx = String(cardIdx);
    const cacheKey = `${cardIdx}|${showBack ? "b" : "f"}|${card.kind || ""}|${settings.cardKind || ""}|${card.theme || settings.style || ""}|${settings.cardSize || ""}|${state.renderStamp}`;
    let svgMarkup;
    if (!showBack) {
      const cached = binderThumbCache.get(card);
      if (cached && cached.key === cacheKey) svgMarkup = cached.svg;
    }
    if (!svgMarkup) {
      svgMarkup = buildSingleCardSvg({
        card,
        cardIndex: cardIdx,
        settings: showBack ? { ...settings, cardBack: true } : settings,
        side: showBack ? "back" : "front",
        includeBleed: false,
        fontCss: FONTCSS,
        renderFront: renderCard,
        renderBack: renderCardBack
      }).svg;
      if (!showBack) binderThumbCache.set(card, { key: cacheKey, svg: svgMarkup });
    }

    pocket.innerHTML = `
      <div class="mc-pocket-card">${svgMarkup}</div>
      <div class="mc-pocket-glare" aria-hidden="true"></div>
      <span class="mc-pocket-label">#${cardIdx + 1} ${escapeHtml(card.title || `Card ${cardIdx + 1}`)}</span>`;
    sheetEl.append(pocket);
  }

  if (turnDir !== 0) {
    void sheetEl.offsetWidth;
    sheetEl.classList.add(turnDir > 0 ? "is-turning-in-next" : "is-turning-in-prev");
    const timerTarget = turnGhost;
    setTimeout(() => {
      sheetEl.classList.remove("is-turning-in-next", "is-turning-in-prev");
      if (timerTarget?.parentNode) timerTarget.remove();
    }, 480);
  }
}

function turnBinderPage(delta) {
  const totalPages = Math.max(1, Math.ceil(getActiveCards().length / 9));
  const nextPage = Math.max(0, Math.min(totalPages - 1, state.binderPage + delta));
  if (nextPage === state.binderPage) return;
  const dir = nextPage > state.binderPage ? 1 : -1;
  state.binderPage = nextPage;
  renderBinderSheet({ turnDir: dir });
}

function setViewMode(mode = "showcase") {
  stopDeckInertia({ snapToCenter: true });
  setZoomInspect(false);
  if (state.adjustMode !== "none") setAdjustMode("none");
  if (mode === "binder") state.viewMode = "binder";
  else if (mode === "collection") state.viewMode = "collection";
  else state.viewMode = "showcase";

  const isShowcase = state.viewMode === "showcase";
  const isBinder = state.viewMode === "binder";
  const isCollection = state.viewMode === "collection";
  if ($("mc-stage")) $("mc-stage").dataset.mcView = state.viewMode;
  if ($("mc-showcase-view")) $("mc-showcase-view").hidden = !isShowcase;
  if ($("mc-binder-view")) $("mc-binder-view").hidden = !isBinder;
  if ($("mc-collection-view")) $("mc-collection-view").hidden = !isCollection;
  if ($("mc-pager-dots")) {
    $("mc-pager-dots").hidden = !isShowcase || getActiveCards().length > 24;
  }
  document.querySelectorAll("[data-mc-view-btn]").forEach(btn => {
    const active = btn.dataset.mcViewBtn === state.viewMode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  if (isCollection) {
    renderCollectionGrid();
  } else if (isBinder) {
    state.binderPage = Math.floor(state.activeIndex / 9);
    renderBinderSheet();
  } else {
    renderStage({ structural: true, refreshAllVisible: true });
  }
}

function selectCard(idx, explicitDir = 0) {
  stopDeckInertia({ snapToCenter: false });
  setZoomInspect(false);
  deckMotion.offset = 0;
  deckMotion.fanBlend = 0;
  const track = $("mc-coverflow");
  if (track) delete track.dataset.dragging;
  const list = getActiveCards();
  if (!list.length) return;
  history.endCoalescing();
  const prevIdx = state.activeIndex;
  const wrapped = ((idx % list.length) + list.length) % list.length;
  let moveDir = explicitDir;
  if (!moveDir && prevIdx !== wrapped) {
    if (list.length >= 5) {
      const fwd = (wrapped - prevIdx + list.length) % list.length;
      const bwd = (prevIdx - wrapped + list.length) % list.length;
      moveDir = fwd <= bwd ? 1 : -1;
    } else {
      moveDir = wrapped > prevIdx ? 1 : -1;
    }
  }
  state.activeIndex = wrapped;
  state.flipped = false;
  renderStage({ structural: true, moveDir });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  persistLocalCompanionState();
}

function populateEditorSelects() {
  populateThemeSelect($("mc-in-theme"), true);

  const tfEntries = Object.entries(TF);
  const titleFontOpts = '<option value="">Theme Default</option>' + tfEntries.map(([k, v]) => `<option value="${k}">${escapeHtml(k)} — ${escapeHtml(v.f.split(",")[0].replace(/'/g, ""))}</option>`).join("");
  if ($("mc-in-title-font")) $("mc-in-title-font").innerHTML = titleFontOpts;
  if ($("mc-in-sub-font")) $("mc-in-sub-font").innerHTML = titleFontOpts;

  if ($("mc-in-border-style")) {
    $("mc-in-border-style").innerHTML = BORDER_STYLES.map(b => `<option value="${b.id}">${b.id + 1}. ${escapeHtml(b.name)}</option>`).join("");
  }
  if ($("mc-in-border-pattern")) {
    $("mc-in-border-pattern").innerHTML = PATTERN_KINDS.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  }
  if ($("mc-in-border-corner")) {
    $("mc-in-border-corner").innerHTML = CORNER_KINDS.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  }
  if ($("mc-in-border-ornament")) {
    $("mc-in-border-ornament").innerHTML = ORNAMENT_KINDS.map(o => `<option value="${o.id}">${escapeHtml(o.name)}</option>`).join("");
  }
  if ($("mc-in-border-cmode")) {
    $("mc-in-border-cmode").innerHTML = COLOR_MODES.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join("");
  }
  if ($("mc-in-corner-hw")) {
    $("mc-in-corner-hw").innerHTML = CORNER_HARDWARE_OPTIONS.map(h => `<option value="${h.id}">${escapeHtml(h.name)}</option>`).join("");
  }
  if ($("mc-in-paper-pat")) {
    $("mc-in-paper-pat").innerHTML = PAPER_PATTERNS.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  }
  if ($("mc-in-back-pat")) {
    $("mc-in-back-pat").innerHTML = `<option value="">Same as sheet back</option>` + PAPER_PATTERNS.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  }
  if ($("mc-in-stamp-shape")) {
    const shapes = '<option value="none">None</option>' + Object.entries(STAMPS).map(([k, v]) => `<option value="${k}">${escapeHtml(v.name || k)}</option>`).join("");
    $("mc-in-stamp-shape").innerHTML = shapes;
    if ($("mc-in-back-stamp-shape")) {
      $("mc-in-back-stamp-shape").innerHTML = `<option value="">Same as sheet back</option>${shapes}`;
    }
  }
}

function renderExtraStampsEditor() {
  const container = $("mc-extra-stamps-list");
  if (!container) return;
  const { card } = getActiveCard();
  if (!card) return;
  const settings = state.project.settings || {};
  const list = ensureCardExtraStamps(card, settings);
  container.replaceChildren();

  if (!list.length) {
    container.innerHTML = `<span class="mc-muted">No extra stamps on this card. Tap "+ Add Stamp" above.</span>`;
    return;
  }

  const shapeOpts = Object.entries(STAMPS).map(([k, v]) => `<option value="${k}">${escapeHtml(v.name || k)}</option>`).join("");
  list.forEach((xs, idx) => {
    const item = document.createElement("div");
    item.className = "mc-extra-item";
    item.innerHTML = `
      <div class="mc-extra-item-head">
        <span>Extra Stamp #${idx + 1}</span>
        <button class="mc-btn mc-icon-btn" type="button" data-xs-del="${idx}" aria-label="Delete extra stamp">✕</button>
      </div>
      <div class="mc-grid-2">
        <label class="mc-fld"><span>Text</span><input type="text" data-xs-field="text" data-xs-idx="${idx}" value="${escapeHtml(xs.text || "")}"></label>
        <label class="mc-fld"><span>Shape</span><select data-xs-field="shape" data-xs-idx="${idx}">${shapeOpts}</select></label>
        <label class="mc-fld"><span>Year</span><input type="text" data-xs-field="year" data-xs-idx="${idx}" value="${escapeHtml(xs.year || "")}"></label>
        <label class="mc-fld mc-slider-fld"><span class="mc-slider-top"><span>Rotation</span><strong class="mc-slider-val" data-xs-val="r">${Math.round(xs.r || 0)}°</strong></span><input type="range" min="-60" max="60" step="2" data-xs-field="r" data-xs-idx="${idx}" value="${Number(xs.r) || 0}"></label>
        <label class="mc-fld mc-slider-fld"><span class="mc-slider-top"><span>Scale</span><strong class="mc-slider-val" data-xs-val="scale">${Math.round(xs.scale || 85)}%</strong></span><input type="range" min="40" max="180" step="5" data-xs-field="scale" data-xs-idx="${idx}" value="${Number(xs.scale) || 85}"></label>
        <label class="mc-fld"><span>Color</span><input type="color" data-xs-field="color" data-xs-idx="${idx}" value="${xs.color || "#d9322f"}"></label>
      </div>`;
    item.querySelector(`select[data-xs-idx="${idx}"]`).value = xs.shape || "rect";
    container.append(item);
  });
}

const COMPANION_COLOR_SWATCHES = Object.freeze([
  ["#d9322f", "Crimson"],
  ["#ff5a36", "Ember"],
  ["#eab308", "Gold"],
  ["#10b981", "Emerald"],
  ["#06b6d4", "Cyan"],
  ["#3b82f6", "Cobalt"],
  ["#a855f7", "Violet"],
  ["#18181b", "Ink Black"]
]);

function syncCompanionSwatchGroup(containerId, modeOrCustom, hexValue) {
  const wrap = $(containerId);
  if (!wrap) return;
  const isCustom = modeOrCustom === true || modeOrCustom === "custom";
  const isRainbow = modeOrCustom === "rainbow";
  const cleanHex = normalizeHex(hexValue, "").toLowerCase();
  wrap.querySelectorAll(".mc-wash-swatch").forEach(btn => {
    const special = btn.dataset.washSpecial || "";
    const act = special === "rainbow"
      ? isRainbow
      : (Boolean(isCustom) && String(btn.dataset.washHex || "").toLowerCase() === cleanHex);
    btn.classList.toggle("is-active", act);
    btn.setAttribute("aria-pressed", String(act));
  });
  const resetBtn = wrap.querySelector(".wash-match-btn");
  if (resetBtn) {
    const isResetActive = !isCustom && !isRainbow;
    resetBtn.classList.toggle("is-active", isResetActive);
    resetBtn.setAttribute("aria-pressed", String(isResetActive));
  }
}

function mountCompanionSwatchGroup(containerId, { resetLabel = "Auto", resetTitle = "Use automatic colour", onPick, onRainbow, onReset }) {
  const swWrap = $(containerId);
  if (!swWrap || swWrap.childElementCount) return;
  for (const [hex, label] of COMPANION_COLOR_SWATCHES) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mc-wash-swatch";
    b.dataset.washHex = hex;
    b.style.background = hex;
    b.title = `${label} (${hex})`;
    b.setAttribute("aria-label", `Use ${label} colour`);
    b.addEventListener("click", () => onPick(hex, label));
    swWrap.append(b);
  }
  if (typeof onRainbow === "function") {
    const rb = document.createElement("button");
    rb.type = "button";
    rb.className = "mc-wash-swatch wash-swatch-rainbow";
    rb.dataset.washSpecial = "rainbow";
    rb.title = "Use Rainbow colours";
    rb.setAttribute("aria-label", "Use Rainbow pattern colours");
    rb.addEventListener("click", () => onRainbow());
    swWrap.append(rb);
  }
  const mb = document.createElement("button");
  mb.type = "button";
  mb.className = "mc-btn mc-btn-xs wash-match-btn";
  mb.textContent = resetLabel;
  mb.title = resetTitle;
  mb.addEventListener("click", () => onReset());
  swWrap.append(mb);
}

function syncEditorInputs() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const isVisiting = lay.isVisiting || card.kind === "visiting";
  const effKind = resolveCardKind(card, settings);
  const isMemory = !isVisiting && effKind === "memory";

  if ($("mc-edit-subtitle")) $("mc-edit-subtitle").textContent = `Card #${index + 1} — edits apply to this card only`;
  if ($("mc-kind-fld")) $("mc-kind-fld").hidden = lay.isVisiting;
  if ($("mc-deck-kind-fld")) $("mc-deck-kind-fld").hidden = lay.isVisiting;
  if ($("mc-in-kind")) $("mc-in-kind").value = (card.kind === "ticket" || card.kind === "album" || card.kind === "memory") ? card.kind : "";
  if ($("mc-in-deck-kind")) $("mc-in-deck-kind").value = (settings.cardKind === "album" || settings.cardKind === "memory") ? settings.cardKind : "ticket";
  if ($("mc-code-fld")) $("mc-code-fld").hidden = isMemory;
  if ($("mc-visiting-extra")) $("mc-visiting-extra").hidden = !isVisiting;
  if ($("mc-lbl-title")) $("mc-lbl-title").textContent = isVisiting ? "Full Name" : (isMemory ? "Memory Title" : "Artist / Title");
  if ($("mc-lbl-genre")) $("mc-lbl-genre").textContent = isVisiting ? "Role / Title" : (isMemory ? "Front Caption" : "Genre");
  if ($("mc-lbl-loc")) $("mc-lbl-loc").textContent = isVisiting ? "Company" : (isMemory ? "Trip / Place" : "Location");
  if ($("mc-lbl-year")) $("mc-lbl-year").textContent = isVisiting ? "Phone" : (isMemory ? "Date" : "Year");
  if ($("mc-lbl-code")) $("mc-lbl-code").textContent = isVisiting ? "Website" : "Code Badge";
  if ($("mc-lbl-notes")) $("mc-lbl-notes").textContent = isMemory ? "Memory Story (prints on back)" : "Collector / Memory Note";
  if ($("mc-print-note-wrap")) $("mc-print-note-wrap").hidden = !isMemory;

  $("mc-in-title").value = card.title || "";
  $("mc-in-genre").value = (isVisiting ? card.role : card.genre) || card.genre || "";
  $("mc-in-loc").value = (isVisiting ? card.company : card.loc) || card.loc || "";
  $("mc-in-year").value = (isVisiting ? card.phone : card.year) || card.year || "";
  $("mc-in-code").value = (isVisiting ? card.website : card.code) || card.code || "";
  if ($("mc-in-notes") && document.activeElement !== $("mc-in-notes")) $("mc-in-notes").value = card.notes || "";
  if ($("mc-in-print-note")) $("mc-in-print-note").checked = card.printMemoryNote !== false;
  $("mc-in-email").value = card.email || "";
  $("mc-in-qr").value = card.qrText || "";
  $("mc-in-address").value = card.address || "";
  if ($("mc-lbl-qr")) {
    $("mc-lbl-qr").textContent = isVisiting
      ? "QR Link / Text"
      : (settings.cardBack ? "QR Code Link (Card Back)" : "QR Code Link (Card Front)");
  }
  if ($("mc-in-qr")) {
    $("mc-in-qr").placeholder = isVisiting ? "https://..." : "https://… (Spotify / YT Music / link)";
  }
  if ($("mc-qr-clear")) $("mc-qr-clear").disabled = !String(card.qrText || "").trim();

  $("mc-in-zm").value = String(card.zm || 1);
  $("mc-val-zm").textContent = `${Number(card.zm || 1).toFixed(2)}×`;
  if ($("mc-in-photo-url")) {
    $("mc-in-photo-url").value = card.imgUrl || (String(card.img || "").startsWith("http") ? card.img : "");
  }
  $("mc-in-px").value = String(card.px || 0);
  if ($("mc-val-px")) $("mc-val-px").textContent = String(Math.round(card.px || 0));
  $("mc-in-py").value = String(card.py || 0);
  if ($("mc-val-py")) $("mc-val-py").textContent = String(Math.round(card.py || 0));
  $("mc-in-photo-filter").value = String(card.photoFilter ?? settings.photoFilter ?? 0);
  const mounts = Array.isArray(card.photoMounts) && card.photoMounts.length ? card.photoMounts : (settings.photoMounts || [0]);
  $("mc-in-mount").value = String(mounts[0] ?? 0);
  $("mc-in-halftone").checked = Boolean(card.halftone ?? settings.halftone);

  $("mc-in-doors").value = card.doors ?? settings.doors ?? "";
  $("mc-in-side").value = card.side ?? settings.side ?? "";
  $("mc-in-admit").value = card.admitText ?? settings.admitText ?? "";
  $("mc-in-pass").value = card.passText ?? settings.passText ?? "";

  $("mc-in-theme").value = card.theme || "";
  $("mc-in-h").value = String(Math.round(card.h ?? 35));
  $("mc-val-h").textContent = String(Math.round(card.h ?? 35));
  const satPct = Math.round((card.s ?? 0.75) * 100);
  $("mc-in-s").value = String(satPct);
  $("mc-val-s").textContent = String(satPct);
  $("mc-in-accent-picker").value = hslToHex(card);
  $("mc-in-grad-mode").value = card.gradMode ?? settings.gradMode ?? "";
  $("mc-in-title-font").value = card.titleFont || "";
  $("mc-in-sub-font").value = card.subFont || "";
  const tsVal = Math.round((Number(card.titleScale ?? settings.titleScale ?? 0.85) || 0.85) <= 2 ? (Number(card.titleScale ?? settings.titleScale ?? 0.85) * 100) : Number(card.titleScale ?? settings.titleScale ?? 85));
  $("mc-in-title-scale").value = String(tsVal);
  $("mc-val-ts").textContent = String(tsVal);
  $("mc-in-center-title").checked = Boolean(card.centerTitle ?? settings.centerTitle);

  const b = ensureCardBorderObject(card, settings);
  $("mc-in-border-style").value = String(b.style ?? 0);
  $("mc-in-border-width").value = String(b.width ?? 1.5);
  $("mc-val-bw").textContent = String(b.width ?? 1.5);
  $("mc-in-border-inset").value = String(b.inset ?? 2.5);
  $("mc-val-bi").textContent = String(b.inset ?? 2.5);
  $("mc-in-border-pattern").value = b.pattern || "solid";
  $("mc-in-border-corner").value = b.corner || "square";
  $("mc-in-border-ornament").value = b.ornament || "none";
  $("mc-in-border-cmode").value = b.colorMode || "accent";
  $("mc-in-border-color").value = b.color || "#ff5a36";
  $("mc-in-border-wear").value = String(b.wear ?? 0);
  $("mc-val-bwear").textContent = String(b.wear ?? 0);
  $("mc-in-border-inner").checked = Boolean(b.inner);
  $("mc-in-corner-hw").value = card.cornerHardware || settings.cornerHardware || "none";
  const effPat = card.paperPattern || settings.paperPattern || "none";
  $("mc-in-paper-pat").value = effPat;
  const ppOp = card.paperPatternOpacity ?? settings.paperPatternOpacity ?? 24;
  $("mc-in-paper-op").value = String(ppOp);
  $("mc-val-ppop").textContent = String(ppOp);
  const ppScale = Math.max(50, Math.min(250, Number(card.paperPatternScale ?? settings.paperPatternScale ?? 100) || 100));
  if ($("mc-in-paper-scale")) $("mc-in-paper-scale").value = String(ppScale);
  if ($("mc-val-ppscale")) $("mc-val-ppscale").textContent = String(Math.round(ppScale));
  const ppColorMode = card.paperPatternColorMode || settings.paperPatternColorMode || "auto";
  const ppColor = normalizeHex(card.paperPatternColor || settings.paperPatternColor, "#ff5a36");
  if ($("mc-in-paper-color-mode")) $("mc-in-paper-color-mode").value = ppColorMode;
  if ($("mc-in-paper-color")) $("mc-in-paper-color").value = ppColor;
  if ($("mc-in-paper-hex") && document.activeElement !== $("mc-in-paper-hex")) {
    $("mc-in-paper-hex").value = ppColor;
  }
  syncCompanionSwatchGroup("mc-paper-swatches", ppColorMode, ppColor);
  const sheetSeed = Math.max(1, Math.round(Number(settings.paperPatternSeed) || 101));
  const hasCustomSeed = Number.isFinite(Number(card.paperPatternSeed)) && Number(card.paperPatternSeed) > 0;
  const effSeed = hasCustomSeed ? Math.round(Number(card.paperPatternSeed)) : sheetSeed;
  if ($("mc-paper-seed-wrap")) $("mc-paper-seed-wrap").hidden = !isIntermittentPattern(effPat);
  if ($("mc-paper-seed-val")) $("mc-paper-seed-val").textContent = hasCustomSeed ? `Card #${effSeed}` : `Shared #${effSeed}`;
  if ($("mc-paper-seed-reset")) $("mc-paper-seed-reset").hidden = !hasCustomSeed;
  const grainVal = card.grain ?? settings.grain ?? 0;
  $("mc-in-grain").value = String(grainVal);
  if ($("mc-val-grain")) $("mc-val-grain").textContent = String(grainVal);
  const edgeVal = card.edgeWear ?? settings.edgeWear ?? 0;
  $("mc-in-edge-wear").value = String(edgeVal);
  if ($("mc-val-edgewear")) $("mc-val-edgewear").textContent = String(edgeVal);
  const scuffVal = card.scuffs ?? settings.scuffs ?? 0;
  $("mc-in-scuffs").value = String(scuffVal);
  if ($("mc-val-scuffs")) $("mc-val-scuffs").textContent = String(scuffVal);
  $("mc-in-tear").value = String(card.tearStyle ?? settings.tearStyle ?? 0);

  $("mc-in-stamp-shape").value = card.sk || settings.stampShape || "round";
  $("mc-in-stamp-text").value = card.stx ?? settings.stamp ?? "Soul Fuel";
  $("mc-in-stamp-year").value = card.stampYear ?? settings.stampYear ?? "2026";
  const resolvedStamp = resolveStampStyle(settings, card);
  const effFill = card.stampStyle?.fillMode || settings.stampStyle?.fillMode || "ink";
  $("mc-in-stamp-fill").value = effFill === "outline" ? "ink" : effFill;
  const effWashLevel = card.stampStyle?.washLevel ?? resolvedStamp.washLevel ?? 14;
  const effWashMode = card.stampStyle?.washColorMode || resolvedStamp.washColorMode || "same";
  const effWashColor = normalizeHex(card.stampStyle?.washColor || resolvedStamp.washColor, "#d9322f");
  if ($("mc-stamp-wash-controls")) $("mc-stamp-wash-controls").hidden = effFill !== "tinted";
  if ($("mc-in-stamp-wash-level")) $("mc-in-stamp-wash-level").value = String(effWashLevel);
  if ($("mc-val-stwl")) $("mc-val-stwl").textContent = String(Math.round(effWashLevel));
  if ($("mc-in-stamp-wash-mode")) $("mc-in-stamp-wash-mode").value = effWashMode;
  if ($("mc-in-stamp-wash-color")) $("mc-in-stamp-wash-color").value = effWashColor;
  if ($("mc-in-stamp-wash-hex") && document.activeElement !== $("mc-in-stamp-wash-hex")) {
    $("mc-in-stamp-wash-hex").value = effWashColor;
  }
  syncCompanionSwatchGroup("mc-stamp-wash-swatches", effWashMode === "custom", effWashColor);
  const stSz = card.stampSize ?? settings.stampSize ?? 100;
  $("mc-in-stamp-size").value = String(stSz);
  $("mc-val-stsz").textContent = String(stSz);
  const stW = card.stampWear ?? settings.stampWear ?? 35;
  $("mc-in-stamp-wear").value = String(stW);
  $("mc-val-stw").textContent = String(stW);
  $("mc-in-stamp-auto").checked = card.stampAuto !== undefined ? Boolean(card.stampAuto) : Boolean(settings.stampAuto);
  $("mc-in-stamp-color").value = card.stampColor || settings.stampColor || "#d9322f";

  const sxPct = Math.round(((card.stampPos?.x ?? 0.82) * 100));
  const syPct = Math.round(((card.stampPos?.y ?? 0.76) * 100));
  const srDeg = Math.round(card.stampPos?.r ?? -14);
  $("mc-in-st-x").value = String(sxPct);
  $("mc-val-stx").textContent = String(sxPct);
  $("mc-in-st-y").value = String(syPct);
  $("mc-val-sty").textContent = String(syPct);
  $("mc-in-st-rot").value = String(srDeg);
  $("mc-val-str").textContent = String(srDeg);
  renderExtraStampsEditor();

  $("mc-in-cardback").checked = Boolean(settings.cardBack);
  const backOv = card.back && typeof card.back === "object" ? card.back : {};
  const hasCustomBack = Object.keys(backOv).length > 0;
  if ($("mc-back-custom-meta")) {
    $("mc-back-custom-meta").textContent = hasCustomBack ? "Customised for this card" : "Same as sheet back";
  }
  if ($("mc-reset-card-back")) $("mc-reset-card-back").hidden = !hasCustomBack;
  const effBackPat = backOv.cardBackPaperPattern ?? "";
  const effBackPatResolved = effBackPat || settings.cardBackPaperPattern || card.paperPattern || settings.paperPattern || "none";
  if ($("mc-in-back-pat")) $("mc-in-back-pat").value = effBackPat;
  const bOp = backOv.cardBackPaperPatternOpacity ?? settings.cardBackPaperPatternOpacity ?? 24;
  if ($("mc-in-back-op")) $("mc-in-back-op").value = String(bOp);
  if ($("mc-val-backppop")) $("mc-val-backppop").textContent = String(Math.round(bOp));
  const bScale = Math.max(50, Math.min(250, Number(backOv.cardBackPaperPatternScale ?? settings.cardBackPaperPatternScale ?? 100) || 100));
  if ($("mc-in-back-scale")) $("mc-in-back-scale").value = String(bScale);
  if ($("mc-val-backppscale")) $("mc-val-backppscale").textContent = String(Math.round(bScale));
  const bColorMode = backOv.cardBackPaperPatternColorMode ?? "";
  const bResolvedMode = bColorMode || settings.cardBackPaperPatternColorMode || "auto";
  const bColor = normalizeHex(backOv.cardBackPaperPatternColor || settings.cardBackPaperPatternColor, "#ff5a36");
  if ($("mc-in-back-color-mode")) $("mc-in-back-color-mode").value = bColorMode;
  if ($("mc-in-back-color")) $("mc-in-back-color").value = bColor;
  if ($("mc-in-back-hex") && document.activeElement !== $("mc-in-back-hex")) {
    $("mc-in-back-hex").value = bColor;
  }
  syncCompanionSwatchGroup("mc-back-swatches", bResolvedMode, bColor);
  if ($("mc-back-seed-wrap")) $("mc-back-seed-wrap").hidden = !isIntermittentPattern(effBackPatResolved);
  const bSeed = backOv.cardBackPaperPatternSeed || settings.cardBackPaperPatternSeed || 202;
  if ($("mc-back-seed-val")) $("mc-back-seed-val").textContent = backOv.cardBackPaperPatternSeed ? `Card #${bSeed}` : `Shared #${bSeed}`;
  if ($("mc-in-back-stamp-shape")) $("mc-in-back-stamp-shape").value = backOv.cardBackStampShape || "";
  if ($("mc-in-back-stamp-text") && document.activeElement !== $("mc-in-back-stamp-text")) {
    $("mc-in-back-stamp-text").value = backOv.cardBackStampText ?? "";
  }
  $("mc-in-nfc").checked = card.nfc !== undefined ? Boolean(card.nfc) : Boolean(settings.nfc);
  $("mc-in-nfc-style").value = card.nfcStyle || settings.nfcStyle || "ytmusic";
  $("mc-in-card-size").value = settings.cardSize || "ticket";
  if ($("mc-in-lock-ratio")) $("mc-in-lock-ratio").checked = settings.lockTicketRatio !== false;
  $("mc-in-bleed").checked = Boolean(state.includeBleed);
  $("mc-in-punch").checked = card.punchHole !== undefined ? Boolean(card.punchHole) : Boolean(settings.punchHole);
  updateSectionOverrideIndicators();
}

function commitEdit(label = "Edit card", coalesceKey = null) {
  state.renderStamp += 1;
  setDirty(true);
  updateSectionOverrideIndicators();
  renderStage({ structural: false });
  history.record(captureHistorySnapshot(), label, coalesceKey);
  persistLocalCompanionState();
}

function resolveCompanionExportSpec() {
  const settings = state.project.settings || {};
  const mode = state.exportTargetSize || "current";
  const targetSize = mode === "pvc_ntag213" ? "pvc_ntag213" : (settings.cardSize || "ticket");
  const lockTicketRatio = mode === "pvc_ntag213" ? true : (settings.lockTicketRatio !== false);
  return {
    mode,
    targetSize,
    lockTicketRatio,
    suffix: mode === "pvc_ntag213" ? "_nfc" : "",
    exportSettings: { ...settings, cardSize: targetSize, lockTicketRatio }
  };
}

async function exportSinglePng(mode = "save") {
  const { card, index } = getActiveCard();
  if (!card) return;
  const side = state.flipped ? "back" : "front";
  const exp = resolveCompanionExportSpec();
  const doc = buildSingleCardSvg({
    card,
    cardIndex: index,
    settings: { ...exp.exportSettings, ...(side === "back" ? { cardBack: true, qrBackAllowed: Boolean(exp.exportSettings.cardBack) } : {}) },
    side,
    cardSize: exp.targetSize,
    lockTicketRatio: exp.lockTicketRatio,
    includeBleed: state.includeBleed,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  const ctxExportError = (c, err) => {
    if (!c.img && c.imgUrl) {
      return "External URL image blocked CORS during raster export — re-export JSON from desktop Studio with embedded photos or replace photo on device.";
    }
    return err?.message || String(err);
  };
  try {
    setStatus(`Rendering 300 DPI PNG (${doc.pxW}×${doc.pxH}px)…`);
    const canvas = await rasterizeSvg(doc.svg, doc.pxW, doc.pxH);
    const blob = await new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error("Canvas tainted"))), "image/png"));
    const slug = String(card.title || `card_${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `card_${index + 1}`;
    const hasCustomBack = side === "back" && Boolean(card.back && Object.keys(card.back).length);
    const sideName = hasCustomBack ? "custom_back" : side;
    await deliverExportBlob(blob, `${slug}_${sideName}${exp.suffix}.png`, `${card.title || "Card"} (${hasCustomBack ? "custom back" : side})`, { mode });
  } catch (err) {
    throw new Error(ctxExportError(card, err));
  }
}

async function exportSingleSvg() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const side = state.flipped ? "back" : "front";
  const exp = resolveCompanionExportSpec();
  const doc = buildSingleCardSvg({
    card,
    cardIndex: index,
    settings: { ...exp.exportSettings, ...(side === "back" ? { cardBack: true, qrBackAllowed: Boolean(exp.exportSettings.cardBack) } : {}) },
    side,
    cardSize: exp.targetSize,
    lockTicketRatio: exp.lockTicketRatio,
    includeBleed: state.includeBleed,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  const slug = String(card.title || `card_${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `card_${index + 1}`;
  const hasCustomBack = side === "back" && Boolean(card.back && Object.keys(card.back).length);
  const sideName = hasCustomBack ? "custom_back" : side;
  const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${doc.svg}`], { type: "image/svg+xml" });
  await deliverExportBlob(blob, `${slug}_${sideName}${exp.suffix}.svg`, `${card.title || "Card"} SVG`);
}

async function exportSinglePdf() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) {
    setStatus("Offline jsPDF missing — use SVG or PNG export.");
    return;
  }
  const exp = resolveCompanionExportSpec();
  const settings = exp.exportSettings;
  const sides = settings.cardBack ? ["front", "back"] : [state.flipped ? "back" : "front"];
  setStatus("Rendering 300 DPI PDF…");
  const firstDoc = buildSingleCardSvg({
    card,
    cardIndex: index,
    settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
    side: sides[0],
    cardSize: exp.targetSize,
    lockTicketRatio: exp.lockTicketRatio,
    includeBleed: state.includeBleed,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  const pdf = new J({
    unit: "pt",
    format: [firstDoc.ptW, firstDoc.ptH],
    orientation: firstDoc.ptW > firstDoc.ptH ? "landscape" : "portrait"
  });
  for (let s = 0; s < sides.length; s++) {
    const d = s === 0 ? firstDoc : buildSingleCardSvg({
      card,
      cardIndex: index,
      settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
      side: sides[s],
      cardSize: exp.targetSize,
      lockTicketRatio: exp.lockTicketRatio,
      includeBleed: state.includeBleed,
      fontCss: FONTCSS,
      renderFront: renderCard,
      renderBack: renderCardBack
    });
    const c = await rasterizeSvg(d.svg, d.pxW, d.pxH);
    if (s > 0) pdf.addPage([d.ptW, d.ptH], d.ptW > d.ptH ? "landscape" : "portrait");
    pdf.addImage(c.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, d.ptW, d.ptH);
  }
  const blob = pdf.output("blob");
  const slug = String(card.title || `card_${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `card_${index + 1}`;
  await deliverExportBlob(blob, `${slug}_card.pdf`, `${card.title || "Card"} PDF`);
}

function getBatchTargetIndices() {
  const list = getActiveCards();
  if (state.selectedIndices.length) {
    return state.selectedIndices.filter(i => Number.isInteger(i) && i >= 0 && i < list.length);
  }
  return list.map((_, i) => i);
}

function getPrintPlanItems(scope = "active", sidesMode = "both") {
  const list = getActiveCards();
  const settings = state.project.settings || {};
  let indices = [state.activeIndex];
  if (scope === "selected" && state.selectedIndices.length) {
    indices = state.selectedIndices.filter(i => i >= 0 && i < list.length);
  } else if (scope === "deck") {
    indices = list.map((_, i) => i);
  }
  const sides = sidesMode === "both"
    ? (settings.cardBack ? ["front", "back"] : ["front"])
    : (sidesMode === "back" ? ["back"] : ["front"]);

  const items = [];
  indices.forEach(idx => {
    const card = list[idx];
    if (!card) return;
    sides.forEach(side => {
      const exp = resolveCompanionExportSpec();
      const doc = buildSingleCardSvg({
        card,
        cardIndex: idx,
        settings: { ...exp.exportSettings, cardBack: true, qrBackAllowed: Boolean(exp.exportSettings.cardBack) },
        side,
        cardSize: exp.targetSize,
        lockTicketRatio: exp.lockTicketRatio,
        includeBleed: state.includeBleed,
        fontCss: FONTCSS,
        renderFront: renderCard,
        renderBack: renderCardBack
      });
      items.push({
        idx,
        side,
        title: card.title || `Card #${idx + 1}`,
        doc
      });
    });
  });
  return items;
}

function renderPrintPreviewSheet() {
  const previewEl = $("mc-print-preview-sheet");
  const specEl = $("mc-print-spec");
  if (!previewEl) return [];
  const scope = $("mc-print-scope")?.value || "active";
  const sides = $("mc-print-sides")?.value || "both";
  const items = getPrintPlanItems(scope, sides);

  previewEl.replaceChildren();
  items.forEach(({ title, side, idx, doc }) => {
    const tile = document.createElement("div");
    tile.className = "mc-print-tile";
    tile.innerHTML = `
      <div class="mc-print-tile-frame" data-bleed="${state.includeBleed ? "true" : "false"}">${doc.svg}</div>
      <span class="mc-print-tile-label">#${idx + 1} ${escapeHtml(title)} (${side})</span>`;
    previewEl.append(tile);
  });

  if (specEl) {
    const first = items[0]?.doc;
    const dims = first ? `${first.mmW.toFixed(1)} × ${first.mmH.toFixed(1)} mm` : "";
    const bleedNote = state.includeBleed ? " (+3mm bleed)" : "";
    specEl.textContent = `${dims}${bleedNote} · ${items.length} sheet slot${items.length === 1 ? "" : "s"}`;
  }
  return items;
}

function openPrintPreviewModal() {
  const modal = $("mc-print-modal");
  if (!modal) {
    printSingleCard();
    return;
  }
  const settings = state.project.settings || {};
  const scopeSel = $("mc-print-scope");
  if (scopeSel) {
    const selOpt = scopeSel.querySelector('option[value="selected"]');
    if (selOpt) {
      selOpt.disabled = state.selectedIndices.length === 0;
      selOpt.textContent = state.selectedIndices.length ? `Selected Cards (${state.selectedIndices.length})` : "Selected Cards (none)";
    }
    const deckOpt = scopeSel.querySelector('option[value="deck"]');
    if (deckOpt) deckOpt.textContent = `Whole Deck (${getActiveCards().length})`;
    if (state.selectedIndices.length > 0 && state.viewMode === "collection") {
      scopeSel.value = "selected";
    } else if (scopeSel.value === "selected" && state.selectedIndices.length === 0) {
      scopeSel.value = "active";
    }
  }
  const sidesSel = $("mc-print-sides");
  if (sidesSel) {
    const bothOpt = sidesSel.querySelector('option[value="both"]');
    if (bothOpt) {
      bothOpt.textContent = settings.cardBack ? "Front & Back" : "Front Only (Back disabled)";
    }
  }
  if ($("mc-print-bleed")) $("mc-print-bleed").checked = Boolean(state.includeBleed);
  if ($("mc-print-size")) $("mc-print-size").value = state.exportTargetSize || "current";
  renderPrintPreviewSheet();
  modal.hidden = false;
  $("mc-print-now")?.focus();
}

function closePrintPreviewModal() {
  const modal = $("mc-print-modal");
  if (modal) modal.hidden = true;
  $("mc-print-btn")?.focus();
}

function printCurrentPreviewSheet() {
  const sheet = $("mc-print-sheet");
  if (!sheet) return;
  const items = renderPrintPreviewSheet();
  if (!items.length) return;
  sheet.innerHTML = items.map(item => item.doc.svg).join("");
  window.print();
}

async function exportBatchPdf(indices = getBatchTargetIndices(), sidesMode = "auto") {
  if (state.batchExportBusy) return;
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) {
    showAlertBanner("Offline jsPDF library is unavailable — use SVG or Batch ZIP PNG export.", "warn");
    setStatus("Offline jsPDF missing.");
    return;
  }
  const cards = getActiveCards();
  const settings = state.project.settings || {};
  const validIndices = indices.filter(i => i >= 0 && i < cards.length);
  if (!validIndices.length) return;

  const sides = sidesMode === "auto"
    ? (settings.cardBack ? ["front", "back"] : ["front"])
    : (sidesMode === "both" ? (settings.cardBack ? ["front", "back"] : ["front"]) : [sidesMode]);

  const docs = [];
  const exp = resolveCompanionExportSpec();
  validIndices.forEach(idx => {
    const card = cards[idx];
    sides.forEach(side => {
      docs.push(buildSingleCardSvg({
        card,
        cardIndex: idx,
        settings: { ...exp.exportSettings, cardBack: true, qrBackAllowed: Boolean(exp.exportSettings.cardBack) },
        side,
        cardSize: exp.targetSize,
        lockTicketRatio: exp.lockTicketRatio,
        includeBleed: state.includeBleed,
        fontCss: FONTCSS,
        renderFront: renderCard,
        renderBack: renderCardBack
      }));
    });
  });
  if (!docs.length) return;

  state.batchExportBusy = true;
  $("mc-stage")?.setAttribute("aria-busy", "true");
  try {
    const firstDoc = docs[0];
    const pdf = new J({
      unit: "pt",
      format: [firstDoc.ptW, firstDoc.ptH],
      orientation: firstDoc.ptW > firstDoc.ptH ? "landscape" : "portrait"
    });
    for (let i = 0; i < docs.length; i++) {
      setStatus(`Rendering PDF page ${i + 1}/${docs.length}…`);
      const d = docs[i];
      const canvas = await rasterizeSvg(d.svg, d.pxW, d.pxH);
      if (i > 0) pdf.addPage([d.ptW, d.ptH], d.ptW > d.ptH ? "landscape" : "portrait");
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.93), "JPEG", 0, 0, d.ptW, d.ptH);
    }
    const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
    const suffix = validIndices.length === 1 ? `card_${validIndices[0] + 1}` : `${validIndices.length}cards`;
    await deliverExportBlob(pdf.output("blob"), `${slug}_${suffix}.pdf`, `${state.project.name || "Deck"} Print PDF`);
  } catch (err) {
    showAlertBanner(`Batch PDF export failed: ${err?.message || err}`, "error");
    setStatus(`Batch PDF failed: ${err?.message || err}`);
  } finally {
    state.batchExportBusy = false;
    $("mc-stage")?.removeAttribute("aria-busy");
  }
}

async function exportBatchZip(indices = getBatchTargetIndices()) {
  if (state.batchExportBusy) return;
  const list = getActiveCards();
  const validIndices = indices.filter(i => i >= 0 && i < list.length);
  if (!validIndices.length) return;
  const batchCards = validIndices.map(i => list[i]);
  const exp = resolveCompanionExportSpec();
  const settings = exp.exportSettings;
  const lay = computeCompanionCardLayout(settings);
  const bleedMm = state.includeBleed ? (Number(settings.bleedMm ?? 3) || 3) : 0;

  const plan = planCardZipEntries({
    cards: batchCards,
    count: batchCards.length,
    cfg: settings,
    layout: lay,
    cardSize: lay.cardSize,
    orientation: lay.orientation,
    themes: THEMES,
    bleedMm,
    includeBacks: Boolean(settings.cardBack),
    lockTicketRatio: exp.lockTicketRatio,
    cardWidthUnits: lay.CW,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  if (!plan.items.length) {
    setStatus("No cards to package into ZIP.");
    return;
  }

  state.batchExportBusy = true;
  $("mc-stage")?.setAttribute("aria-busy", "true");
  try {
    const zipEntries = [];
    for (let i = 0; i < plan.items.length; i++) {
      const item = plan.items[i];
      setStatus(`Rendering ZIP ${i + 1}/${plan.items.length}: ${item.path}…`);
      const canvas = await rasterizeSvg(item.svg, plan.pxW, plan.pxH);
      const pngBytes = await new Promise((res, rej) => {
        canvas.toBlob(async blob => {
          if (!blob) return rej(new Error("Canvas tainted by external CORS image"));
          res(new Uint8Array(await blob.arrayBuffer()));
        }, "image/png");
      });
      zipEntries.push({ name: item.path, data: pngBytes });
    }
    const zipBlob = buildZipBlob(zipEntries);
    const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
    await deliverExportBlob(zipBlob, `${slug}_cards_300dpi.zip`, `${state.project.name || "Deck"} PNG Archive`);
    setStatus(`Saved ${zipEntries.length} card PNGs (${plan.pxW}×${plan.pxH}px) to ZIP.`);
  } catch (err) {
    showAlertBanner(`ZIP export failed: ${err?.message || err}`, "error");
    setStatus(`ZIP export failed: ${err?.message || err}`);
  } finally {
    state.batchExportBusy = false;
    $("mc-stage")?.removeAttribute("aria-busy");
  }
}

function printSingleCard() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const sheet = $("mc-print-sheet");
  if (!sheet) return;
  const exp = resolveCompanionExportSpec();
  const settings = exp.exportSettings;
  const sides = settings.cardBack ? ["front", "back"] : [state.flipped ? "back" : "front"];
  sheet.innerHTML = sides.map(side => buildSingleCardSvg({
    card,
    cardIndex: index,
    settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
    side,
    cardSize: exp.targetSize,
    lockTicketRatio: exp.lockTicketRatio,
    includeBleed: state.includeBleed,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  }).svg).join("");
  window.print();
}

function bindEvents() {
  const isMobileRuntime = isNativeCapacitor() || window.location?.protocol === "file:";
  document.documentElement.dataset.mcPlatform = isMobileRuntime ? "mobile" : "desktop";
  if (isMobileRuntime && $("mc-studio-link")) {
    $("mc-studio-link").hidden = true;
  }
  if (isMobileRuntime && $("mc-sync-sheet")) {
    $("mc-sync-sheet").hidden = true;
  }
  if (isMobileRuntime && $("mc-push-sheet")) {
    $("mc-push-sheet").hidden = true;
  }

  $("mc-sync-sheet")?.addEventListener("click", async () => {
    hideAlertBanner();
    const gen = ++state.projectGeneration;
    const loaded = await loadSheetSessionIntoCompanion({ notifyEmpty: true });
    if (!loaded) return;
    renderStage({ structural: true, resetTrack: true });
    if (!$("mc-editor")?.hidden) syncEditorInputs();
    history.initialize(captureHistorySnapshot());
    await persistLocalCompanionState({ syncSheet: false });
    setStatus(`Loaded ${getActiveCards().length} cards from Sheet Editor.`);
    await hydrateProjectImages(gen);
  });

  $("mc-push-sheet")?.addEventListener("click", async () => {
    hideAlertBanner();
    const ok = await pushCompanionStateToSheet({ force: true, quiet: false });
    if (ok) {
      renderStage({ structural: false });
      await persistLocalCompanionState({ syncSheet: false });
    }
  });
  const shareSupported = Boolean(
    (isNativeCapacitor() && window.Capacitor?.Plugins?.Share) ||
    (typeof navigator !== "undefined" && typeof navigator.share === "function")
  );
  if ($("mc-share-btn")) {
    $("mc-share-btn").hidden = !shareSupported;
  }

  document.addEventListener("click", event => {
    document.querySelectorAll(".mc-nav-dropdown[open]").forEach(el => {
      if (!event.target.closest?.(".mc-nav-dropdown")) el.open = false;
    });
  });

  document.querySelectorAll("[data-mc-view-btn]").forEach(btn => {
    btn.addEventListener("click", () => setViewMode(btn.dataset.mcViewBtn));
  });

  $("mc-alert-close")?.addEventListener("click", hideAlertBanner);
  $("mc-confirm-cancel")?.addEventListener("click", () => resolveConfirmModal(false));
  $("mc-confirm-ok")?.addEventListener("click", () => resolveConfirmModal(true));
  $("mc-confirm-modal")?.addEventListener("click", e => {
    if (e.target === $("mc-confirm-modal")) resolveConfirmModal(false);
  });

  $("mc-print-close")?.addEventListener("click", closePrintPreviewModal);
  $("mc-print-modal")?.addEventListener("click", e => {
    if (e.target === $("mc-print-modal")) closePrintPreviewModal();
  });
  $("mc-print-scope")?.addEventListener("change", renderPrintPreviewSheet);
  $("mc-print-sides")?.addEventListener("change", renderPrintPreviewSheet);
  const syncExportTargetSize = value => {
    state.exportTargetSize = value === "pvc_ntag213" ? "pvc_ntag213" : "current";
    if ($("mc-export-size")) $("mc-export-size").value = state.exportTargetSize;
    if ($("mc-print-size")) $("mc-print-size").value = state.exportTargetSize;
  };
  $("mc-export-size")?.addEventListener("change", e => {
    e.stopPropagation();
    syncExportTargetSize(e.target.value);
  });
  $("mc-export-size")?.addEventListener("click", e => e.stopPropagation());
  $("mc-print-size")?.addEventListener("change", e => {
    syncExportTargetSize(e.target.value);
    renderPrintPreviewSheet();
  });
  $("mc-print-bleed")?.addEventListener("change", e => {
    state.includeBleed = Boolean(e.target.checked);
    if ($("mc-in-bleed")) $("mc-in-bleed").checked = state.includeBleed;
    setDirty(true);
    renderPrintPreviewSheet();
    persistLocalCompanionState();
  });
  $("mc-print-now")?.addEventListener("click", printCurrentPreviewSheet);
  $("mc-print-save-pdf")?.addEventListener("click", () => {
    const scope = $("mc-print-scope")?.value || "active";
    const sides = $("mc-print-sides")?.value || "both";
    const list = getActiveCards();
    const indices = scope === "selected" && state.selectedIndices.length
      ? state.selectedIndices
      : (scope === "deck" ? list.map((_, i) => i) : [state.activeIndex]);
    exportBatchPdf(indices, sides);
  });

  $("mc-undo-btn")?.addEventListener("click", undoLastChange);
  $("mc-redo-btn")?.addEventListener("click", redoLastChange);
  $("mc-copy-style-btn")?.addEventListener("click", copyActiveCardStyle);
  $("mc-paste-style-btn")?.addEventListener("click", () => applyCopiedStyleToIndices([state.activeIndex], "Paste style to card"));
  $("mc-new-card-btn")?.addEventListener("click", createNewCard);
  $("mc-grid-new-btn")?.addEventListener("click", createNewCard);
  $("mc-dup-card-btn")?.addEventListener("click", () => duplicateCardsAtIndices([state.activeIndex]));
  $("mc-del-card-btn")?.addEventListener("click", () => deleteCardsAtIndices([state.activeIndex]));

  $("mc-collection-search")?.addEventListener("input", e => {
    state.collectionSearch = String(e.target.value || "");
    renderCollectionGrid();
  });
  $("mc-collection-filter")?.addEventListener("change", e => {
    state.collectionFilter = String(e.target.value || "all");
    renderCollectionGrid();
  });
  $("mc-collection-sort")?.addEventListener("change", e => {
    state.collectionSort = String(e.target.value || "custom");
    renderCollectionGrid();
  });
  $("mc-select-mode-btn")?.addEventListener("click", () => {
    state.selectMode = !state.selectMode;
    syncCollectionBulkBar();
  });

  $("mc-bulk-all")?.addEventListener("click", () => {
    const { matches } = getFilteredSortedCards();
    state.selectedIndices = matches.map(m => m.idx);
    syncCollectionBulkBar();
    syncGridSelectionDom();
  });
  $("mc-bulk-clear")?.addEventListener("click", () => {
    state.selectedIndices = [];
    state.selectMode = false;
    syncCollectionBulkBar();
    syncGridSelectionDom();
  });
  $("mc-bulk-paste-style")?.addEventListener("click", () => {
    applyCopiedStyleToIndices(state.selectedIndices, `Paste style to ${state.selectedIndices.length} cards`);
  });
  $("mc-bulk-dup")?.addEventListener("click", () => {
    duplicateCardsAtIndices(state.selectedIndices);
  });
  $("mc-bulk-print")?.addEventListener("click", () => {
    if (!state.selectedIndices.length) return;
    openPrintPreviewModal();
  });
  $("mc-bulk-pdf")?.addEventListener("click", () => {
    if (!state.selectedIndices.length) return;
    exportBatchPdf(state.selectedIndices);
  });
  $("mc-bulk-zip")?.addEventListener("click", () => {
    if (!state.selectedIndices.length) return;
    exportBatchZip(state.selectedIndices);
  });
  $("mc-bulk-json")?.addEventListener("click", async () => {
    const list = getActiveCards();
    const selectedCards = state.selectedIndices
      .filter(i => Number.isInteger(i) && i >= 0 && i < list.length)
      .map(i => cloneSnapshotValue(list[i]));
    if (!selectedCards.length) return;
    const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
    const baseName = `${slug}-selected-${selectedCards.length}.json`;
    const subsetProject = {
      ...state.project,
      name: `${state.project.name || "Deck"} (Selected ${selectedCards.length})`,
      count: selectedCards.length,
      cards: selectedCards
    };
    const jsonText = serializeCompanionProject(subsetProject);
    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
    setStatus(`Exporting ${selectedCards.length} selected cards JSON…`);
    const outcome = await deliverExportBlob(blob, baseName, subsetProject.name, { mode: "save" });
    setStatus(outcome.savedLabel ? `Saved ${selectedCards.length} selected cards to ${outcome.savedLabel}` : `Saved ${baseName}`);
  });
  $("mc-bulk-del")?.addEventListener("click", () => {
    deleteCardsAtIndices(state.selectedIndices);
  });

  const handleGridActivate = (target, forceSelectToggle = false) => {
    const check = target.closest("[data-mc-select-idx]");
    if (check) {
      const idx = Number(check.dataset.mcSelectIdx);
      toggleCardSelection(idx);
      return;
    }
    const tile = target.closest("[data-mc-grid-idx]");
    if (!tile) return;
    const idx = Number(tile.dataset.mcGridIdx);
    if (!Number.isInteger(idx)) return;
    if (forceSelectToggle || state.selectMode) {
      toggleCardSelection(idx);
      return;
    }
    selectCard(idx);
    setViewMode("showcase");
  };

  $("mc-collection-grid")?.addEventListener("click", e => {
    handleGridActivate(e.target, e.ctrlKey || e.metaKey);
  });
  $("mc-collection-grid")?.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const tile = e.target.closest("[data-mc-grid-idx]");
    if (!tile) return;
    e.preventDefault();
    handleGridActivate(tile, e.key === " " || state.selectMode);
  });

  $("mc-export-menu-btn")?.addEventListener("click", e => {
    e.stopPropagation();
    const menu = $("mc-export-menu");
    setExportMenuOpen(Boolean(menu?.hidden));
  });

  document.addEventListener("click", e => {
    if (!e.target.closest(".mc-export-anchor")) {
      setExportMenuOpen(false);
    }
  });

  $("mc-library-btn")?.addEventListener("click", openDeckShelfModal);
  $("mc-library-close")?.addEventListener("click", closeDeckShelfModal);
  $("mc-library-modal")?.addEventListener("click", e => {
    if (e.target === $("mc-library-modal")) closeDeckShelfModal();
  });
  $("mc-library-save-current")?.addEventListener("click", async () => {
    const entry = await upsertCurrentDeckToShelf();
    setStatus(`Saved "${entry.name}" (${entry.count} cards) to offline shelf.`);
    await renderDeckShelfModal();
  });
  $("mc-library-save-desktop")?.addEventListener("click", async () => {
    try {
      const payload = JSON.parse(serializeCompanionProject(state.project));
      const res = await desktopSaveStore.writeSave({ name: state.project.name || "Ticket Card Deck", payload });
      setDirty(false);
      setStatus(`Saved "${res.meta?.name || state.project.name}" to Studio saves/ (${res.file}).`);
      await renderDeckShelfModal();
    } catch (err) {
      setStatus(`Could not save to Studio folder: ${err?.message || err}`);
    }
  });
  $("mc-library-list")?.addEventListener("click", async e => {
    const deskFile = e.target.closest("[data-desktop-load]")?.dataset?.desktopLoad;
    if (deskFile) {
      if (state.isDirty) {
        const ok = await confirmAction({
          title: "Replace Unsaved Deck?",
          message: `You have unsaved edits in "${state.project.name || "this deck"}". Loading "${deskFile}" will replace them unless you save first.`,
          confirmLabel: "Load Studio Save",
          danger: true
        });
        if (!ok) return;
      }
      try {
        const loaded = await desktopSaveStore.readSave(deskFile);
        const check = validateCompanionProjectInput(loaded?.data, deskFile);
        if (!check.ok) {
          showAlertBanner(`Could not load "${deskFile}": ${check.error}`, "error");
          return;
        }
        state.projectGeneration += 1;
        const gen = state.projectGeneration;
        state.project = check.project;
        state.activeIndex = 0;
        state.flipped = false;
        state.selectedIndices = [];
        state.sourceLabel = `Studio Save · ${deskFile}`;
        setDirty(false);
        closeDeckShelfModal();
        renderStage({ structural: true, resetTrack: true });
        if (!$("mc-editor")?.hidden) syncEditorInputs();
        history.initialize(captureHistorySnapshot());
        persistLocalCompanionState();
        setStatus(`Loaded "${check.project.name}" (${getActiveCards().length} cards) from Studio saves/.`);
        hydrateProjectImages(gen);
      } catch (err) {
        showAlertBanner(`Could not read "${deskFile}": ${err?.message || err}`, "error");
      }
      return;
    }
    const loadId = e.target.closest("[data-shelf-load]")?.dataset?.shelfLoad;
    const delId = e.target.closest("[data-shelf-del]")?.dataset?.shelfDel;
    const shelf = await loadDeckShelf();
    if (delId) {
      await saveDeckShelf(shelf.filter(d => d.id !== delId));
      await renderDeckShelfModal();
      return;
    }
    if (loadId) {
      const target = shelf.find(d => d.id === loadId);
      if (!target?.project) return;
      if (state.isDirty) {
        const ok = await showConfirmModal({
          title: "Switch Deck?",
          message: `Replace current unsaved edits with "${target.name}"?`,
          confirmLabel: "Switch Deck",
          danger: true
        });
        if (!ok) return;
      }
      const check = validateCompanionProjectInput(target.project, target.name);
      if (!check.ok) {
        showAlertBanner(`Could not load "${target.name}": ${check.error}`, "error");
        return;
      }
      const gen = ++state.projectGeneration;
      state.project = check.project;
      state.activeIndex = 0;
      state.flipped = false;
      state.selectedIndices = [];
      state.selectMode = false;
      state.sourceLabel = "Saved Shelf";
      setDirty(false);
      closeDeckShelfModal();
      renderStage({ structural: true, resetTrack: true });
      if (!$("mc-editor")?.hidden) syncEditorInputs();
      history.initialize(captureHistorySnapshot());
      persistLocalCompanionState();
      setStatus(`Loaded "${check.project.name}" (${getActiveCards().length} cards) from shelf.`);
      hydrateProjectImages(gen);
    }
  });
  $("mc-prev-card")?.addEventListener("click", () => selectCard(state.activeIndex - 1, -1));
  $("mc-next-card")?.addEventListener("click", () => selectCard(state.activeIndex + 1, 1));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (activeConfirmResolver) {
        resolveConfirmModal(false);
        return;
      }
      if ($("mc-library-modal") && !$("mc-library-modal").hidden) {
        closeDeckShelfModal();
        return;
      }
      if ($("mc-print-modal") && !$("mc-print-modal").hidden) {
        closePrintPreviewModal();
        return;
      }
      if (state.adjustMode !== "none") {
        setAdjustMode("none");
        return;
      }
      if (state.zoomInspect) {
        setZoomInspect(false);
        return;
      }
      if (state.zenMode) {
        setZenMode(false);
        return;
      }
      setExportMenuOpen(false);
    }
    const mod = e.ctrlKey || e.metaKey;
    const tag = e.target?.tagName;
    const editingField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (mod && !editingField) {
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undoLastChange();
        return;
      }
      if (k === "y" || (k === "z" && e.shiftKey)) {
        e.preventDefault();
        redoLastChange();
        return;
      }
    }
    if (editingField) return;
    if (state.viewMode === "showcase") {
      if (e.key === "ArrowLeft") selectCard(state.activeIndex - 1, -1);
      else if (e.key === "ArrowRight") selectCard(state.activeIndex + 1, 1);
    } else if (state.viewMode === "binder") {
      if (e.key === "ArrowLeft") turnBinderPage(-1);
      else if (e.key === "ArrowRight") turnBinderPage(1);
    }
  });
  $("mc-flip-btn")?.addEventListener("click", () => {
    state.flipped = !state.flipped;
    if ($("mc-card-3d")) $("mc-card-3d").dataset.flipped = String(state.flipped);
  });
  $("mc-zen-flip")?.addEventListener("click", () => $("mc-flip-btn")?.click());
  $("mc-zoom-btn")?.addEventListener("click", () => setZoomInspect(!state.zoomInspect));
  $("mc-zen-zoom")?.addEventListener("click", () => setZoomInspect(!state.zoomInspect));
  $("mc-zen-btn")?.addEventListener("click", () => setZenMode(!state.zenMode));
  $("mc-zen-exit")?.addEventListener("click", () => setZenMode(false));
  $("mc-spin-roulette-btn")?.addEventListener("click", launchRouletteSpin);
  $("mc-zen-spin")?.addEventListener("click", launchRouletteSpin);
  $("mc-drag-photo-btn")?.addEventListener("click", () => setAdjustMode("photo"));
  $("mc-drag-stamp-btn")?.addEventListener("click", () => setAdjustMode("stamp"));
  $("mc-adjust-done")?.addEventListener("click", () => setAdjustMode("none"));
  $("mc-sound-btn")?.addEventListener("click", () => {
    const next = rouletteAudio.setEnabled(!rouletteAudio.isEnabled());
    syncSoundToggleButton();
    if (next) rouletteAudio.playTick(4);
    setStatus(next ? "Roulette spin sound enabled." : "Roulette spin sound muted.");
  });

  // 9-Pocket Binder Sheet controls + Page Swipe
  $("mc-binder-prev")?.addEventListener("click", () => turnBinderPage(-1));
  $("mc-binder-next")?.addEventListener("click", () => turnBinderPage(1));
  $("mc-binder-flip-page")?.addEventListener("click", () => {
    state.binderFlipAll = !state.binderFlipAll;
    renderBinderSheet();
  });
  let binderSwipeStart = null;
  let suppressBinderClickUntil = 0;
  $("mc-binder-stage")?.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    binderSwipeStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  $("mc-binder-stage")?.addEventListener("pointerup", e => {
    if (!binderSwipeStart || (e.pointerId && e.pointerId !== binderSwipeStart.id)) return;
    const dx = e.clientX - binderSwipeStart.x;
    const dy = e.clientY - binderSwipeStart.y;
    binderSwipeStart = null;
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      suppressBinderClickUntil = Date.now() + 200;
      turnBinderPage(dx < 0 ? 1 : -1);
    }
  });
  $("mc-binder-stage")?.addEventListener("pointercancel", () => { binderSwipeStart = null; });
  $("mc-binder-sheet")?.addEventListener("click", e => {
    if (Date.now() < suppressBinderClickUntil) return;
    const pocket = e.target.closest("[data-mc-binder-idx]");
    if (!pocket) return;
    const idx = Number(pocket.dataset.mcBinderIdx);
    if (!Number.isInteger(idx)) return;
    selectCard(idx);
    setViewMode("showcase");
  });
  $("mc-binder-sheet")?.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const pocket = e.target.closest("[data-mc-binder-idx]");
    if (!pocket) return;
    e.preventDefault();
    const idx = Number(pocket.dataset.mcBinderIdx);
    if (!Number.isInteger(idx)) return;
    selectCard(idx);
    setViewMode("showcase");
  });

  // Mobile Gyroscope Foil Shimmer + Double-Click Zoom Inspect
  let gyroBase = null;
  let lastPointerTiltAt = 0;
  $("mc-card-touch-zone")?.addEventListener("pointermove", () => {
    lastPointerTiltAt = Date.now();
  }, { passive: true });
  $("mc-card-touch-zone")?.addEventListener("dblclick", e => {
    if (!e.target.closest(".mc-cf-slide.is-active") && state.viewMode === "showcase") return;
    setZoomInspect(!state.zoomInspect);
  });
  if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
    window.addEventListener("deviceorientation", event => {
      if (state.viewMode !== "showcase" || deckMotion.spinning || state.zoomInspect) return;
      if (Date.now() - lastPointerTiltAt < 1200) return;
      if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
      if (!gyroBase) gyroBase = { beta: event.beta, gamma: event.gamma };
      const card3d = $("mc-card-3d");
      if (!card3d || card3d.dataset.tilting === "true") return;
      const nx = Math.max(-1, Math.min(1, (event.gamma - gyroBase.gamma) / 26));
      const ny = Math.max(-1, Math.min(1, (event.beta - gyroBase.beta) / 26));
      card3d.style.setProperty("--mc-ry", `${(nx * 11).toFixed(2)}deg`);
      card3d.style.setProperty("--mc-rx", `${(-ny * 9).toFixed(2)}deg`);
      card3d.style.setProperty("--mc-gx", `${Math.round((nx + 1) * 50)}%`);
      card3d.style.setProperty("--mc-gy", `${Math.round((ny + 1) * 50)}%`);
    }, { passive: true });
  }

  $("mc-edit-btn")?.addEventListener("click", () => {
    const editor = $("mc-editor");
    if (!editor) return;
    setEditorOpen(Boolean(editor.hidden));
  });
  $("mc-close-editor")?.addEventListener("click", () => setEditorOpen(false));

  $("mc-edit-story-btn")?.addEventListener("click", () => {
    setEditorOpen(true);
    setActiveEditorTab("content");
    setTimeout(() => {
      $("mc-in-notes")?.focus();
    }, 40);
  });

  document.querySelectorAll("[data-mc-binder-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      setBinderMode(btn.dataset.mcBinderMode);
    });
  });

  document.querySelectorAll("[data-mc-mem-theme]").forEach(btn => {
    btn.addEventListener("click", () => {
      setMemoriesTheme(btn.dataset.mcMemTheme);
    });
  });

  document.querySelectorAll("[data-mc-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      setActiveEditorTab(btn.dataset.mcTab);
    });
  });

  document.querySelectorAll("[data-mc-reset-section]").forEach(btn => {
    btn.addEventListener("click", () => {
      const section = btn.dataset.mcResetSection;
      const keys = SECTION_OVERRIDE_KEYS[section];
      const { card } = getActiveCard();
      if (!card || !keys) return;
      history.endCoalescing();
      keys.forEach(k => { delete card[k]; });
      if (section === "content") {
        delete card.zm;
        delete card.px;
        delete card.py;
      }
      syncEditorInputs();
      const label = section.charAt(0).toUpperCase() + section.slice(1);
      commitEdit(`Reset ${label} overrides`);
      setStatus(`Reset ${label} overrides for this card.`);
    });
  });

  document.querySelectorAll("[data-mc-recipe]").forEach(btn => {
    btn.addEventListener("click", () => {
      const recipe = STYLE_RECIPES[btn.dataset.mcRecipe];
      const { card } = getActiveCard();
      if (!card || !recipe) return;
      history.endCoalescing();
      card.theme = recipe.theme;
      const hs = hexToHS(recipe.accent);
      card.accent = hs.accent || recipe.accent;
      card.h = hs.h;
      card.s = hs.s;
      card.border = ensureCardBorderObject({ ...card, border: { ...recipe.border } }, state.project.settings);
      card.borderStyle = recipe.border.style;
      card.paperPattern = recipe.paperPattern;
      card.paperPatternOpacity = recipe.paperPatternOpacity;
      card.sk = recipe.sk;
      card.cornerHardware = recipe.cornerHardware;
      syncEditorInputs();
      commitEdit(`Apply ${recipe.label} recipe`);
      setStatus(`Applied ${recipe.label} recipe to card.`);
    });
  });

  // Hybrid Resting Coverflow -> Drag/Flick Card Fan Inertia + Hold-to-Stop
  const touchZone = $("mc-card-touch-zone");
  const coverflow = $("mc-coverflow");
  let pointerStart = null;
  let suppressSlideClickUntil = 0;
  let adjustDragState = null;

  touchZone?.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (state.adjustMode !== "none" && state.viewMode === "showcase") {
      const { card } = getActiveCard();
      const card3d = $("mc-card-3d");
      const rect = card3d?.getBoundingClientRect();
      if (card && rect?.width && rect?.height) {
        e.preventDefault();
        try { touchZone.setPointerCapture?.(e.pointerId); } catch {}
        adjustDragState = {
          id: e.pointerId,
          mode: state.adjustMode,
          startX: e.clientX,
          startY: e.clientY,
          rect,
          basePx: Number(card.px) || 0,
          basePy: Number(card.py) || 0,
          baseSx: Number(card.stampPos?.x ?? 0.82),
          baseSy: Number(card.stampPos?.y ?? 0.76),
          moved: false
        };
        return;
      }
    }
    rouletteAudio.unlock();
    const wasSpinning = deckMotion.spinning || Math.abs(deckMotion.offset) > 0.01;
    if (wasSpinning) {
      // Grab & hold the deck mid-spin: freeze momentum immediately
      const playHoldCue = deckMotion.spinning;
      stopDeckInertia({ snapToCenter: false });
      if (playHoldCue) rouletteAudio.playCatch();
      suppressSlideClickUntil = Date.now() + 180;
    }
    const now = performance.now();
    pointerStart = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: now,
      baseOffset: deckMotion.offset,
      dragActive: wasSpinning,
      caughtFromSpin: wasSpinning,
      samples: [{ x: e.clientX, t: now }]
    };
    const card3d = $("mc-card-3d");
    if (card3d) card3d.dataset.tilting = wasSpinning ? "false" : "true";
  });

  touchZone?.addEventListener("pointermove", e => {
    if (adjustDragState && e.pointerId === adjustDragState.id) {
      const { card } = getActiveCard();
      if (!card) return;
      const dx = e.clientX - adjustDragState.startX;
      const dy = e.clientY - adjustDragState.startY;
      if (Math.hypot(dx, dy) > 2) adjustDragState.moved = true;
      if (adjustDragState.mode === "photo") {
        const spanW = Math.max(80, adjustDragState.rect.width * 0.45);
        const spanH = Math.max(80, adjustDragState.rect.height * 0.45);
        card.px = Math.max(-100, Math.min(100, Math.round(adjustDragState.basePx + (dx / spanW) * 100)));
        card.py = Math.max(-100, Math.min(100, Math.round(adjustDragState.basePy + (dy / spanH) * 100)));
      } else if (adjustDragState.mode === "stamp") {
        const nx = Math.max(0.10, Math.min(0.92, adjustDragState.baseSx + dx / adjustDragState.rect.width));
        const ny = Math.max(0.10, Math.min(0.92, adjustDragState.baseSy + dy / adjustDragState.rect.height));
        card.stampPos = {
          ...(card.stampPos || {}),
          x: Number(nx.toFixed(3)),
          y: Number(ny.toFixed(3)),
          r: Number(card.stampPos?.r ?? -14)
        };
      }
      state.renderStamp += 1;
      renderStage({ structural: false });
      if (!$("mc-editor")?.hidden) syncEditorInputs();
      return;
    }
    if (pointerStart && e.pointerId === pointerStart.id && getActiveCards().length > 1) {
      const dx = e.clientX - pointerStart.x;
      const dy = e.clientY - pointerStart.y;
      if (!pointerStart.dragActive && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.1) {
        pointerStart.dragActive = true;
        setMotionActiveAttr(true);
        if (coverflow) coverflow.dataset.dragging = "true";
        const card3d = $("mc-card-3d");
        if (card3d) {
          card3d.dataset.tilting = "false";
          card3d.style.setProperty("--mc-rx", "0deg");
          card3d.style.setProperty("--mc-ry", "0deg");
        }
        try {
          touchZone.setPointerCapture?.(e.pointerId);
        } catch {}
      }
      if (pointerStart.dragActive) {
        const now = performance.now();
        pointerStart.samples.push({ x: e.clientX, t: now });
        const cutoff = now - 110;
        while (pointerStart.samples.length > 2 && pointerStart.samples[0].t < cutoff) {
          pointerStart.samples.shift();
        }
        // Full-card drag travel: keep active card locked until release or a full 1-card sweep
        const stepPx = Math.max(175, (touchZone.clientWidth || 320) * 0.62);
        const s0 = pointerStart.samples[0];
        const sN = pointerStart.samples[pointerStart.samples.length - 1];
        const dragSpan = Math.max(0.016, ((sN?.t || now) - (s0?.t || now)) / 1000);
        const dragSpeed = pointerStart.samples.length >= 2 ? Math.abs(((sN.x - s0.x) / dragSpan) / stepPx) : 3.5;
        let nextOffset = pointerStart.baseOffset + dx / stepPx;
        while (nextOffset <= -1.0) {
          nextOffset += 1;
          pointerStart.baseOffset += 1;
          stepActiveCardDuringMotion(1, { speed: dragSpeed });
        }
        while (nextOffset >= 1.0) {
          nextOffset -= 1;
          pointerStart.baseOffset -= 1;
          stepActiveCardDuringMotion(-1, { speed: dragSpeed });
        }
        deckMotion.offset = nextOffset;
        const dragDist = Math.abs(dx);
        deckMotion.fanBlend = Math.max(
          deckMotion.fanBlend * 0.92,
          Math.min(1, dragDist / 52 + (pointerStart.caughtFromSpin ? 0.35 : 0.25))
        );
        updateCoverflowDrag(deckMotion.offset, deckMotion.fanBlend);
        return;
      }
    }

    const card3d = $("mc-card-3d");
    if (!card3d || pointerStart?.dragActive) return;
    const rect = card3d.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    card3d.style.setProperty("--mc-ry", `${(nx * 11).toFixed(2)}deg`);
    card3d.style.setProperty("--mc-rx", `${(-ny * 9).toFixed(2)}deg`);
    card3d.style.setProperty("--mc-gx", `${Math.round((nx + 1) * 50)}%`);
    card3d.style.setProperty("--mc-gy", `${Math.round((ny + 1) * 50)}%`);
  });

  const resetTilt = e => {
    if (adjustDragState && (!e.pointerId || e.pointerId === adjustDragState.id)) {
      const moved = adjustDragState.moved;
      const mode = adjustDragState.mode;
      try { if (e.pointerId) touchZone.releasePointerCapture?.(e.pointerId); } catch {}
      adjustDragState = null;
      if (moved) {
        commitEdit(mode === "stamp" ? "Move stamp on card" : "Adjust photo crop");
      }
      return;
    }
    const card3d = $("mc-card-3d");
    if (card3d) {
      card3d.dataset.tilting = "false";
      card3d.style.setProperty("--mc-rx", "0deg");
      card3d.style.setProperty("--mc-ry", "0deg");
    }
    if (pointerStart && (!e.pointerId || e.pointerId === pointerStart.id)) {
      const ps = pointerStart;
      const wasDragging = ps.dragActive;
      const dx = (e.clientX ?? ps.x) - ps.x;
      const now = performance.now();
      const dt = now - ps.t;
      pointerStart = null;

      if (wasDragging) {
        try {
          if (e.pointerId) touchZone.releasePointerCapture?.(e.pointerId);
        } catch {}
        suppressSlideClickUntil = Date.now() + 180;

        const stepPx = Math.max(175, (touchZone.clientWidth || 320) * 0.62);
        const samples = ps.samples || [];
        let vx = 0;
        if (samples.length >= 2) {
          const first = samples[0];
          const last = samples[samples.length - 1];
          const spanSec = Math.max(0.012, (last.t - first.t) / 1000);
          if (now - last.t < 90) {
            vx = (last.x - first.x) / spanSec;
          }
        } else if (dt > 0 && dt < 180) {
          vx = dx / Math.max(0.02, dt / 1000);
        }
        const rawCardsPerSec = vx / stepPx;

        if (Math.abs(rawCardsPerSec) >= 1.8) {
          const launchVel = Math.sign(rawCardsPerSec) * Math.min(26, Math.abs(rawCardsPerSec) * 1.65);
          startDeckSpin({ velocity: launchVel, settleOnly: false });
        } else if (!ps.caughtFromSpin && (Math.abs(deckMotion.offset) >= 0.34 || (Math.abs(dx) >= 34 && dt < 280))) {
          // Gentle swipe across >= 34% or quick tap-flick: complete transition to the target card cleanly
          const dir = deckMotion.offset !== 0 ? Math.sign(deckMotion.offset) : Math.sign(dx);
          startDeckSpin({ velocity: dir * 3.8, settleOnly: false });
        } else {
          // Snap cleanly to whichever card is closest to center
          if (deckMotion.offset <= -0.5) {
            deckMotion.offset += 1;
            stepActiveCardDuringMotion(1);
          } else if (deckMotion.offset >= 0.5) {
            deckMotion.offset -= 1;
            stepActiveCardDuringMotion(-1);
          }
          startDeckSpin({ velocity: 0, settleOnly: true });
        }
      }
    }
  };
  touchZone?.addEventListener("pointerup", resetTilt);
  touchZone?.addEventListener("pointerleave", resetTilt);
  touchZone?.addEventListener("pointercancel", resetTilt);
  touchZone?.addEventListener("wheel", e => {
    if (state.adjustMode !== "photo" || state.viewMode !== "showcase") return;
    const { card } = getActiveCard();
    if (!card) return;
    e.preventDefault();
    const curZm = Number(card.zm) || 1;
    const nextZm = Math.max(1, Math.min(2.5, Number((curZm + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2))));
    if (nextZm === curZm) return;
    card.zm = nextZm;
    if (!$("mc-editor")?.hidden) syncEditorInputs();
    commitEdit("Zoom card photo", "wheel:zm");
  }, { passive: false });

  coverflow?.addEventListener("click", e => {
    if (Date.now() < suppressSlideClickUntil) return;
    const slide = e.target.closest(".mc-cf-slide");
    if (!slide || slide.classList.contains("is-active")) return;
    const idx = Number(slide.dataset.cardIndex);
    const rel = Number(slide.dataset.cfRel || 0);
    if (Number.isInteger(idx)) {
      selectCard(idx, rel > 0 ? 1 : -1);
    }
  });

  // Import & Save JSON
  $("mc-import-btn")?.addEventListener("click", async () => {
    if (state.isDirty) {
      const ok = await confirmAction({
        title: "Replace Unsaved Deck?",
        message: `You have unsaved changes in "${state.project.name || "this deck"}". Opening another JSON file will discard those changes unless you save JSON first.`,
        confirmLabel: "Open JSON",
        danger: true
      });
      if (!ok) return;
    }
    $("mc-import-file")?.click();
  });
  $("mc-import-file")?.addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    hideAlertBanner();
    try {
      const text = await file.text();
      const validation = validateCompanionProjectInput(text, file.name);
      if (!validation.ok) {
        showAlertBanner(`Could not open "${file.name}": ${validation.error}`, "error");
        setStatus(`Invalid JSON: ${validation.error}`);
        return;
      }
      state.projectGeneration += 1;
      const gen = state.projectGeneration;
      state.project = validation.project;
      state.activeIndex = 0;
      state.flipped = false;
      state.selectedIndices = [];
      state.selectMode = false;
      state.sourceLabel = file.name;
      setDirty(false);
      await upsertCurrentDeckToShelf(state.project.name || file.name.replace(/\.json$/i, ""));
      renderStage({ structural: true, resetTrack: true });
      if (!$("mc-editor")?.hidden) syncEditorInputs();
      history.initialize(captureHistorySnapshot());
      persistLocalCompanionState();
      const activeCount = getActiveCards().length;
      const withPhotos = getActiveCards().filter(c => c.img || c.imgUrl).length;
      setStatus(`Loaded ${activeCount} cards${withPhotos ? ` (${withPhotos} with photos)` : ""} from ${file.name}`);
      if (validation.warnings?.length) {
        showAlertBanner(`Loaded "${file.name}" with notes: ${validation.warnings.join(" ")}`, "warn", 8000);
      }
      const { remoteFailed } = await hydrateProjectImages(gen);
      if (remoteFailed > 0 && state.projectGeneration === gen) {
        setStatus(`Loaded ${activeCount} cards (${remoteFailed} remote URL photo${remoteFailed === 1 ? "" : "s"} could not load — try embedded JSON).`);
      }
    } catch (err) {
      const msg = err?.message || String(err);
      showAlertBanner(`Failed reading "${file.name}": ${msg}`, "error");
      setStatus(`Could not load JSON: ${msg}`);
    } finally {
      e.target.value = "";
    }
  });

  $("mc-export-json")?.addEventListener("click", () => {
    const jsonText = serializeCompanionProject(state.project);
    const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
    deliverExportBlob(new Blob([jsonText], { type: "application/json" }), `${slug}.json`, state.project.name || "Ticket Card Deck JSON", { mode: "save" })
      .then(() => { setDirty(false); })
      .catch(err => setStatus(`Save JSON failed: ${err.message || err}`));
  });

  $("mc-png-btn")?.addEventListener("click", () => {
    setExportMenuOpen(false);
    exportSinglePng("save").catch(err => setStatus(`PNG failed: ${err.message || err}`));
  });
  $("mc-svg-btn")?.addEventListener("click", () => {
    setExportMenuOpen(false);
    exportSingleSvg().catch(err => setStatus(`SVG failed: ${err.message || err}`));
  });
  $("mc-pdf-btn")?.addEventListener("click", () => {
    setExportMenuOpen(false);
    exportSinglePdf().catch(err => setStatus(`PDF failed: ${err.message || err}`));
  });
  $("mc-deck-zip-btn")?.addEventListener("click", () => {
    setExportMenuOpen(false);
    exportBatchZip().catch(err => setStatus(`ZIP failed: ${err?.message || err}`));
  });
  $("mc-deck-pdf-btn")?.addEventListener("click", () => {
    setExportMenuOpen(false);
    exportBatchPdf().catch(err => setStatus(`Batch PDF failed: ${err?.message || err}`));
  });
  $("mc-share-btn")?.addEventListener("click", () => exportSinglePng("share").catch(err => setStatus(`Share failed: ${err.message || err}`)));
  $("mc-print-btn")?.addEventListener("click", openPrintPreviewModal);

  // Bind Editor Field Mutations cleanly onto Active Card
  const bindVal = (id, fn) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener("input", e => {
      const { card } = getActiveCard();
      if (!card) return;
      fn(card, e.target);
      commitEdit("Edit card field", `input:${id}:${state.activeIndex}`);
    });
    el.addEventListener("change", () => history.endCoalescing(`input:${id}:${state.activeIndex}`));
  };
  const bindChange = (id, fn) => $(id)?.addEventListener("change", e => {
    const { card } = getActiveCard();
    if (!card) return;
    history.endCoalescing();
    fn(card, e.target);
    commitEdit("Update card option");
  });

  $("mc-merge-json-btn")?.addEventListener("click", () => $("mc-merge-file")?.click());
  $("mc-merge-file")?.addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const validation = validateCompanionProjectInput(text, file.name);
      if (!validation.ok) {
        showAlertBanner(`Could not merge "${file.name}": ${validation.error}`, "error");
        return;
      }
      const existingCards = getActiveCards();
      const incoming = validation.project.cards || [];
      const room = Math.max(0, MAX_CARDS_LIMIT - existingCards.length);
      if (!room) {
        showAlertBanner(`Deck is already at the ${MAX_CARDS_LIMIT}-card limit.`, "warn");
        return;
      }
      const mergedSlice = incoming.slice(0, room).map(c => cloneSnapshotValue(c));
      if (!mergedSlice.length) return;
      history.endCoalescing();
      const firstNewIdx = existingCards.length;
      state.project.cards = [...existingCards, ...mergedSlice];
      state.project.count = state.project.cards.length;
      state.renderStamp += 1;
      state.activeIndex = firstNewIdx;
      setDirty(true);
      renderStage({ structural: true, resetTrack: true });
      if (!$("mc-editor")?.hidden) syncEditorInputs();
      history.record(captureHistorySnapshot(), `Merge ${mergedSlice.length} cards`);
      persistLocalCompanionState();
      setStatus(`Merged ${mergedSlice.length} card${mergedSlice.length === 1 ? "" : "s"} from ${file.name} (${state.project.cards.length} total).`);
      hydrateProjectImages(state.projectGeneration);
    } catch (err) {
      showAlertBanner(`Failed merging "${file.name}": ${err?.message || err}`, "error");
    } finally {
      e.target.value = "";
    }
  });

  bindChange("mc-in-kind", (c, el) => {
    if (el.value) c.kind = el.value;
    else delete c.kind;
    syncEditorInputs();
  });
  bindVal("mc-in-title", (c, el) => { c.title = el.value; });
  bindVal("mc-in-genre", (c, el) => {
    if (computeCompanionCardLayout(state.project.settings).isVisiting || c.kind === "visiting") c.role = el.value;
    c.genre = el.value;
  });
  bindVal("mc-in-loc", (c, el) => {
    if (computeCompanionCardLayout(state.project.settings).isVisiting || c.kind === "visiting") c.company = el.value;
    c.loc = el.value;
  });
  bindVal("mc-in-year", (c, el) => {
    if (computeCompanionCardLayout(state.project.settings).isVisiting || c.kind === "visiting") c.phone = el.value;
    c.year = el.value;
  });
  bindVal("mc-in-code", (c, el) => {
    if (computeCompanionCardLayout(state.project.settings).isVisiting || c.kind === "visiting") c.website = el.value;
    c.code = el.value;
  });
  bindVal("mc-in-email", (c, el) => { c.email = el.value; });
  bindVal("mc-in-notes", (c, el) => { c.notes = el.value; });
  bindChange("mc-in-print-note", (c, el) => { c.printMemoryNote = Boolean(el.checked); });
  bindVal("mc-in-qr", (c, el) => { c.qrText = el.value; });
  bindVal("mc-in-address", (c, el) => { c.address = el.value; });

  bindVal("mc-in-zm", (c, el) => { c.zm = Number(el.value) || 1; $("mc-val-zm").textContent = `${c.zm.toFixed(2)}×`; });
  bindVal("mc-in-px", (c, el) => { c.px = Number(el.value) || 0; if ($("mc-val-px")) $("mc-val-px").textContent = String(Math.round(c.px)); });
  bindVal("mc-in-py", (c, el) => { c.py = Number(el.value) || 0; if ($("mc-val-py")) $("mc-val-py").textContent = String(Math.round(c.py)); });
  bindChange("mc-in-photo-filter", (c, el) => { c.photoFilter = Number(el.value) || 0; });
  bindChange("mc-in-mount", (c, el) => { c.photoMounts = [Number(el.value) || 0]; });
  bindChange("mc-in-halftone", (c, el) => { c.halftone = Boolean(el.checked); });

  $("mc-pick-photo")?.addEventListener("click", () => $("mc-photo-file")?.click());
  $("mc-clear-photo")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    delete card.img;
    delete card.imgUrl;
    delete card.iw;
    delete card.ih;
    if ($("mc-in-photo-url")) $("mc-in-photo-url").value = "";
    commitEdit();
    setStatus("Removed card photo.");
  });
  $("mc-photo-file")?.addEventListener("change", e => {
    const file = e.target.files?.[0];
    const { card } = getActiveCard();
    if (!file || !card) return;
    const reader = new FileReader();
    reader.onload = () => {
      const im = new Image();
      im.onload = () => {
        delete card.accent;
        Object.assign(card, compressImageToCardData(im, "", false));
        syncEditorInputs();
        commitEdit();
        setStatus("Updated card photo.");
      };
      im.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });

  const loadPhotoFromUrl = async () => {
    const { card } = getActiveCard();
    const rawUrl = $("mc-in-photo-url")?.value?.trim();
    if (!card) return;
    if (!rawUrl) {
      setStatus("Enter an https:// image URL first.");
      return;
    }
    const loadBtn = $("mc-load-photo-url");
    if (loadBtn) loadBtn.disabled = true;
    setStatus("Loading photo from URL…");
    try {
      const data = await processImageUrl(rawUrl);
      if (data.h !== undefined) delete card.accent;
      Object.assign(card, data);
      syncEditorInputs();
      commitEdit();
      setStatus(data.corsLimited ? "Loaded remote photo (CORS limits PNG/PDF raster export)." : "Loaded and cached photo from URL.");
    } catch (err) {
      setStatus(err?.message || "Could not load image URL.");
    } finally {
      if (loadBtn) loadBtn.disabled = false;
    }
  };
  $("mc-load-photo-url")?.addEventListener("click", loadPhotoFromUrl);
  $("mc-in-photo-url")?.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      loadPhotoFromUrl();
    }
  });

  const applyQrFromInput = (clear = false) => {
    const { card } = getActiveCard();
    if (!card) return;
    const input = $("mc-in-qr");
    const clean = clear ? "" : String(input?.value || "").trim();
    if (!clear && !clean) {
      setStatus("Paste a link first, then tap Generate QR.");
      input?.focus();
      return;
    }
    history.endCoalescing();
    card.qrText = clean;
    if (input) input.value = clean;
    const settings = state.project.settings || {};
    const isVisiting = computeCompanionCardLayout(settings).isVisiting || card.kind === "visiting";
    const hasBacks = !isVisiting && Boolean(settings.cardBack);
    state.flipped = clean ? hasBacks : false;
    if (state.viewMode === "binder") state.binderFlipAll = Boolean(clean && hasBacks);
    syncEditorInputs();
    commitEdit(clean ? "Generate card QR" : "Clear card QR");
    if ($("mc-card-3d")) $("mc-card-3d").dataset.flipped = String(state.flipped);
    setStatus(!clean ? "Removed QR code from card." : (hasBacks ? "QR code generated on Card Back." : "QR code generated on Card Front."));
  };
  $("mc-qr-generate")?.addEventListener("click", () => applyQrFromInput(false));
  $("mc-qr-clear")?.addEventListener("click", () => applyQrFromInput(true));
  $("mc-in-qr")?.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyQrFromInput(false);
    }
  });

  bindVal("mc-in-doors", (c, el) => { c.doors = el.value; });
  bindVal("mc-in-side", (c, el) => { c.side = el.value; });
  bindVal("mc-in-admit", (c, el) => { c.admitText = el.value; });
  bindVal("mc-in-pass", (c, el) => { c.passText = el.value; });

  bindChange("mc-in-theme", (c, el) => {
    if (el.value) c.theme = el.value;
    else delete c.theme;
  });
  bindVal("mc-in-h", (c, el) => {
    c.h = Number(el.value) || 0;
    delete c.accent;
    $("mc-val-h").textContent = String(Math.round(c.h));
    $("mc-in-accent-picker").value = hslToHex(c);
  });
  bindVal("mc-in-s", (c, el) => {
    c.s = Math.max(0, Math.min(1, Number(el.value) / 100));
    delete c.accent;
    $("mc-val-s").textContent = el.value;
    $("mc-in-accent-picker").value = hslToHex(c);
  });
  bindVal("mc-in-accent-picker", (c, el) => {
    const hs = hexToHS(el.value);
    c.accent = hs.accent || el.value;
    c.h = hs.h;
    c.s = hs.s;
  });
  $("mc-clear-accent")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    delete card.accent;
    $("mc-in-accent-picker").value = hslToHex(card);
    commitEdit();
  });
  bindChange("mc-in-grad-mode", (c, el) => { c.gradMode = el.value; });
  bindChange("mc-in-title-font", (c, el) => { c.titleFont = el.value; });
  bindChange("mc-in-sub-font", (c, el) => { c.subFont = el.value; });
  bindVal("mc-in-title-scale", (c, el) => { c.titleScale = Number(el.value) / 100; $("mc-val-ts").textContent = el.value; });
  bindChange("mc-in-center-title", (c, el) => { c.centerTitle = Boolean(el.checked); });

  const mutateBorder = (c, fn) => {
    c.border = ensureCardBorderObject(c, state.project.settings);
    fn(c.border);
  };
  bindChange("mc-in-border-style", (c, el) => {
    const id = Number(el.value) || 0;
    delete c.border;
    c.borderStyle = id;
    c.border = ensureCardBorderObject(c, state.project.settings);
    syncEditorInputs();
  });
  bindVal("mc-in-border-width", (c, el) => mutateBorder(c, b => { b.width = Number(el.value); $("mc-val-bw").textContent = el.value; }));
  bindVal("mc-in-border-inset", (c, el) => mutateBorder(c, b => { b.inset = Number(el.value); $("mc-val-bi").textContent = el.value; }));
  bindChange("mc-in-border-pattern", (c, el) => mutateBorder(c, b => { b.pattern = el.value; }));
  bindChange("mc-in-border-corner", (c, el) => mutateBorder(c, b => { b.corner = el.value; }));
  bindChange("mc-in-border-ornament", (c, el) => mutateBorder(c, b => { b.ornament = el.value; }));
  bindChange("mc-in-border-cmode", (c, el) => mutateBorder(c, b => { b.colorMode = el.value; }));
  bindVal("mc-in-border-color", (c, el) => mutateBorder(c, b => { b.colorMode = "custom"; b.color = el.value; $("mc-in-border-cmode").value = "custom"; }));
  bindVal("mc-in-border-wear", (c, el) => mutateBorder(c, b => { b.wear = Number(el.value); $("mc-val-bwear").textContent = el.value; }));
  bindChange("mc-in-border-inner", (c, el) => mutateBorder(c, b => { b.inner = Boolean(el.checked); }));
  bindChange("mc-in-corner-hw", (c, el) => { c.cornerHardware = el.value; });
  bindChange("mc-in-paper-pat", (c, el) => { c.paperPattern = el.value; syncEditorInputs(); });
  bindVal("mc-in-paper-op", (c, el) => { c.paperPatternOpacity = Number(el.value); $("mc-val-ppop").textContent = el.value; });
  bindVal("mc-in-paper-scale", (c, el) => {
    c.paperPatternScale = Number(el.value) || 100;
    if ($("mc-val-ppscale")) $("mc-val-ppscale").textContent = String(c.paperPatternScale);
  });
  bindChange("mc-in-paper-color-mode", (c, el) => { c.paperPatternColorMode = el.value; syncEditorInputs(); });
  bindVal("mc-in-paper-color", (c, el) => {
    c.paperPatternColorMode = "custom";
    c.paperPatternColor = el.value;
    if ($("mc-in-paper-color-mode")) $("mc-in-paper-color-mode").value = "custom";
    if ($("mc-in-paper-hex")) $("mc-in-paper-hex").value = el.value.toLowerCase();
    syncEditorInputs();
  });
  $("mc-in-paper-hex")?.addEventListener("input", e => {
    const clean = normalizeHex(e.target.value, "");
    if (!clean) return;
    const { card } = getActiveCard();
    if (!card) return;
    card.paperPatternColorMode = "custom";
    card.paperPatternColor = clean;
    if ($("mc-in-paper-color")) $("mc-in-paper-color").value = clean;
    if ($("mc-in-paper-color-mode")) $("mc-in-paper-color-mode").value = "custom";
    syncEditorInputs();
    commitEdit("Change pattern colour", "mc-in-paper-hex");
  });
  const nextCompanionPatternSeed = cur => {
    let n = 101;
    for (let i = 0; i < 8; i++) {
      n = 1000 + Math.floor(Math.random() * 9000);
      if (n !== Number(cur)) break;
    }
    return n;
  };
  mountCompanionSwatchGroup("mc-paper-swatches", {
    resetLabel: "Auto",
    resetTitle: "Use auto-contrast pattern colour",
    onPick: (hex, label) => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      card.paperPatternColorMode = "custom";
      card.paperPatternColor = hex;
      syncEditorInputs();
      commitEdit(`Set pattern colour ${label}`);
    },
    onRainbow: () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      card.paperPatternColorMode = "rainbow";
      syncEditorInputs();
      commitEdit("Set pattern colour to rainbow");
    },
    onReset: () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      card.paperPatternColorMode = "auto";
      syncEditorInputs();
      commitEdit("Reset pattern colour to auto");
    }
  });
  $("mc-paper-seed-btn")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    history.endCoalescing();
    card.paperPatternSeed = nextCompanionPatternSeed(card.paperPatternSeed || state.project.settings?.paperPatternSeed || 101);
    syncEditorInputs();
    commitEdit("Randomise card pattern layout");
    setStatus(`Randomised layout seed for this card (#${card.paperPatternSeed}).`);
  });
  $("mc-paper-sheet-seed-btn")?.addEventListener("click", () => {
    history.endCoalescing();
    state.project.settings = state.project.settings || {};
    state.project.settings.paperPatternSeed = nextCompanionPatternSeed(state.project.settings.paperPatternSeed || 101);
    syncEditorInputs();
    commitEdit("Randomise shared pattern layout");
    setStatus(`Updated shared pattern layout seed (#${state.project.settings.paperPatternSeed}).`);
  });
  $("mc-paper-seed-reset")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    history.endCoalescing();
    delete card.paperPatternSeed;
    syncEditorInputs();
    commitEdit("Use shared pattern seed");
    setStatus("Restored shared sheet pattern layout.");
  });
  bindVal("mc-in-grain", (c, el) => { c.grain = Number(el.value); if ($("mc-val-grain")) $("mc-val-grain").textContent = el.value; });
  bindVal("mc-in-edge-wear", (c, el) => { c.edgeWear = Number(el.value); if ($("mc-val-edgewear")) $("mc-val-edgewear").textContent = el.value; });
  bindVal("mc-in-scuffs", (c, el) => { c.scuffs = Number(el.value); if ($("mc-val-scuffs")) $("mc-val-scuffs").textContent = el.value; });
  bindChange("mc-in-tear", (c, el) => { c.tearStyle = Number(el.value) || 0; });

  // Stamps tab
  bindChange("mc-in-stamp-shape", (c, el) => { c.sk = el.value; });
  bindVal("mc-in-stamp-text", (c, el) => { c.stx = el.value; });
  bindVal("mc-in-stamp-year", (c, el) => { c.stampYear = el.value; });
  bindChange("mc-in-stamp-fill", (c, el) => {
    c.stampStyle = { ...(c.stampStyle || {}), fillMode: el.value };
    syncEditorInputs();
  });
  const mutateCompanionStampWash = (c, patch) => {
    c.stampStyle = { ...(c.stampStyle || {}), fillMode: c.stampStyle?.fillMode || "tinted", ...patch };
  };
  bindVal("mc-in-stamp-wash-level", (c, el) => {
    mutateCompanionStampWash(c, { washLevel: Number(el.value) || 14 });
    if ($("mc-val-stwl")) $("mc-val-stwl").textContent = String(Math.round(Number(el.value) || 14));
  });
  bindChange("mc-in-stamp-wash-mode", (c, el) => {
    mutateCompanionStampWash(c, { washColorMode: el.value });
    syncEditorInputs();
  });
  bindVal("mc-in-stamp-wash-color", (c, el) => {
    mutateCompanionStampWash(c, { washColorMode: "custom", washColor: el.value });
    if ($("mc-in-stamp-wash-mode")) $("mc-in-stamp-wash-mode").value = "custom";
    if ($("mc-in-stamp-wash-hex")) $("mc-in-stamp-wash-hex").value = el.value.toLowerCase();
    syncEditorInputs();
  });
  $("mc-in-stamp-wash-hex")?.addEventListener("input", e => {
    const clean = normalizeHex(e.target.value, "");
    if (!clean) return;
    const { card } = getActiveCard();
    if (!card) return;
    mutateCompanionStampWash(card, { washColorMode: "custom", washColor: clean });
    if ($("mc-in-stamp-wash-color")) $("mc-in-stamp-wash-color").value = clean;
    if ($("mc-in-stamp-wash-mode")) $("mc-in-stamp-wash-mode").value = "custom";
    syncEditorInputs();
    commitEdit("Change stamp wash color", "mc-in-stamp-wash-hex");
  });
  mountCompanionSwatchGroup("mc-stamp-wash-swatches", {
    resetLabel: "Match ink",
    resetTitle: "Match wash colour to stamp ink",
    onPick: (hex, label) => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      mutateCompanionStampWash(card, { washColorMode: "custom", washColor: hex });
      syncEditorInputs();
      commitEdit(`Set stamp wash ${label}`);
    },
    onReset: () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      mutateCompanionStampWash(card, { washColorMode: "same" });
      syncEditorInputs();
      commitEdit("Match stamp wash to ink");
    }
  });
  bindVal("mc-in-stamp-size", (c, el) => { c.stampSize = Number(el.value); $("mc-val-stsz").textContent = el.value; });
  bindVal("mc-in-stamp-wear", (c, el) => { c.stampWear = Number(el.value); $("mc-val-stw").textContent = el.value; });
  bindChange("mc-in-stamp-auto", (c, el) => { c.stampAuto = Boolean(el.checked); });
  bindVal("mc-in-stamp-color", (c, el) => {
    c.stampAuto = false;
    c.stampColor = el.value;
    $("mc-in-stamp-auto").checked = false;
  });

  const mutateStampPos = (c, fn) => {
    c.stampPos = {
      x: c.stampPos?.x ?? 0.82,
      y: c.stampPos?.y ?? 0.76,
      r: c.stampPos?.r ?? -14,
      scale: c.stampPos?.scale ?? 1
    };
    fn(c.stampPos);
  };
  bindVal("mc-in-st-x", (c, el) => mutateStampPos(c, p => { p.x = Number(el.value) / 100; $("mc-val-stx").textContent = el.value; }));
  bindVal("mc-in-st-y", (c, el) => mutateStampPos(c, p => { p.y = Number(el.value) / 100; $("mc-val-sty").textContent = el.value; }));
  bindVal("mc-in-st-rot", (c, el) => mutateStampPos(c, p => { p.r = Number(el.value); $("mc-val-str").textContent = el.value; }));

  $("mc-add-extra-stamp")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    const list = ensureCardExtraStamps(card, state.project.settings);
    if (list.length >= 6) {
      setStatus("Maximum 6 extra stamps per card.");
      return;
    }
    list.push({ id: `xs_${Date.now().toString(36)}`, text: "LIMITED", shape: "rect", year: "2026", scale: 85, r: -10, autoColor: true, fillMode: "inherit" });
    card.extraStamps = list;
    renderExtraStampsEditor();
    commitEdit();
  });

  $("mc-extra-stamps-list")?.addEventListener("input", e => {
    const { card } = getActiveCard();
    const idx = Number(e.target.dataset.xsIdx);
    const field = e.target.dataset.xsField;
    if (!card || !field || !Number.isInteger(idx)) return;
    const list = ensureCardExtraStamps(card, state.project.settings);
    const entry = list[idx];
    if (!entry) return;
    if (field === "r" || field === "scale") {
      entry[field] = Number(e.target.value);
      const valEl = e.target.closest(".mc-slider-fld")?.querySelector(`[data-xs-val="${field}"]`);
      if (valEl) valEl.textContent = `${Math.round(entry[field])}${field === "r" ? "°" : "%"}`;
    } else if (field === "color") { entry.color = e.target.value; entry.autoColor = false; }
    else entry[field] = e.target.value;
    card.extraStamps = list;
    commitEdit();
  });

  $("mc-extra-stamps-list")?.addEventListener("click", e => {
    const delBtn = e.target.closest("[data-xs-del]");
    if (!delBtn) return;
    const { card } = getActiveCard();
    if (!card) return;
    const idx = Number(delBtn.dataset.xsDel);
    const list = ensureCardExtraStamps(card, state.project.settings);
    list.splice(idx, 1);
    card.extraStamps = list;
    renderExtraStampsEditor();
    commitEdit();
  });

  // Back / Size / Reset
  $("mc-in-cardback")?.addEventListener("change", e => {
    state.project.settings.cardBack = Boolean(e.target.checked);
    syncEditorInputs();
    commitEdit();
  });
  const mutateCompanionCardBack = (card, patch) => {
    state.project.settings = state.project.settings || {};
    state.project.settings.cardBack = true;
    const nextBack = { ...(card.back || {}), ...patch };
    for (const [k, v] of Object.entries(nextBack)) {
      if (v === "" || v === undefined || v === null) delete nextBack[k];
    }
    if (Object.keys(nextBack).length) card.back = nextBack;
    else delete card.back;
    if (!state.flipped) {
      state.flipped = true;
      if ($("mc-card-3d")) $("mc-card-3d").dataset.flipped = "true";
    }
  };
  $("mc-in-back-pat")?.addEventListener("change", e => {
    const { card } = getActiveCard();
    if (!card) return;
    history.endCoalescing();
    mutateCompanionCardBack(card, { cardBackPaperPattern: e.target.value });
    syncEditorInputs();
    commitEdit("Customise card back pattern");
  });
  $("mc-in-back-op")?.addEventListener("input", e => {
    const { card } = getActiveCard();
    if (!card) return;
    const val = Number(e.target.value);
    if ($("mc-val-backppop")) $("mc-val-backppop").textContent = String(val);
    mutateCompanionCardBack(card, { cardBackPaperPatternOpacity: val });
    syncEditorInputs();
    commitEdit("Change card back pattern opacity", "mc-in-back-op");
  });
  $("mc-in-back-scale")?.addEventListener("input", e => {
    const { card } = getActiveCard();
    if (!card) return;
    const val = Number(e.target.value) || 100;
    if ($("mc-val-backppscale")) $("mc-val-backppscale").textContent = String(val);
    mutateCompanionCardBack(card, { cardBackPaperPatternScale: val });
    syncEditorInputs();
    commitEdit("Change card back pattern scale", "mc-in-back-scale");
  });
  $("mc-in-back-color-mode")?.addEventListener("change", e => {
    const { card } = getActiveCard();
    if (!card) return;
    history.endCoalescing();
    mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: e.target.value });
    syncEditorInputs();
    commitEdit("Change card back pattern colour");
  });
  $("mc-in-back-color")?.addEventListener("input", e => {
    const { card } = getActiveCard();
    if (!card) return;
    mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "custom", cardBackPaperPatternColor: e.target.value });
    syncEditorInputs();
    commitEdit("Change card back pattern colour", "mc-in-back-color");
  });
  $("mc-in-back-hex")?.addEventListener("input", e => {
    const clean = normalizeHex(e.target.value, "");
    const { card } = getActiveCard();
    if (!clean || !card) return;
    mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "custom", cardBackPaperPatternColor: clean });
    syncEditorInputs();
    commitEdit("Change card back pattern hex", "mc-in-back-hex");
  });
  mountCompanionSwatchGroup("mc-back-swatches", {
    resetLabel: "Auto",
    resetTitle: "Use auto-contrast back pattern colour",
    onPick: (hex, label) => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "custom", cardBackPaperPatternColor: hex });
      syncEditorInputs();
      commitEdit(`Set card back pattern colour ${label}`);
    },
    onRainbow: () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "rainbow" });
      syncEditorInputs();
      commitEdit("Set card back pattern to rainbow");
    },
    onReset: () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "auto" });
      syncEditorInputs();
      commitEdit("Set card back pattern colour to auto");
    }
  });
  $("mc-back-seed-btn")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    history.endCoalescing();
    const curSeed = card.back?.cardBackPaperPatternSeed || state.project.settings?.cardBackPaperPatternSeed || 202;
    let next = 202;
    for (let i = 0; i < 8; i++) {
      next = 1000 + Math.floor(Math.random() * 9000);
      if (next !== Number(curSeed)) break;
    }
    mutateCompanionCardBack(card, { cardBackPaperPatternSeed: next });
    syncEditorInputs();
    commitEdit("Randomise card back pattern layout");
  });
  $("mc-in-back-stamp-shape")?.addEventListener("change", e => {
    const { card } = getActiveCard();
    if (!card) return;
    history.endCoalescing();
    mutateCompanionCardBack(card, { cardBackStampShape: e.target.value });
    syncEditorInputs();
    commitEdit("Customise card back stamp shape");
  });
  $("mc-in-back-stamp-text")?.addEventListener("input", e => {
    const { card } = getActiveCard();
    if (!card) return;
    mutateCompanionCardBack(card, { cardBackStampText: e.target.value });
    syncEditorInputs();
    commitEdit("Customise card back stamp text", "mc-in-back-stamp-text");
  });
  $("mc-reset-card-back")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card || !card.back) return;
    history.endCoalescing();
    delete card.back;
    syncEditorInputs();
    commitEdit("Reset card back overrides");
    setStatus("Reset this card's back to sheet defaults.");
  });
  bindChange("mc-in-nfc", (c, el) => { c.nfc = Boolean(el.checked); });
  bindChange("mc-in-nfc-style", (c, el) => { c.nfcStyle = el.value; });
  $("mc-in-deck-kind")?.addEventListener("change", e => {
    history.endCoalescing();
    state.project.settings.cardKind = e.target.value || "ticket";
    state.renderStamp += 1;
    setDirty(true);
    syncEditorInputs();
    renderStage({ structural: true });
    history.record(captureHistorySnapshot(), "Change global card format");
    persistLocalCompanionState();
  });
  $("mc-apply-deck-kind")?.addEventListener("click", () => {
    const nextKind = $("mc-in-deck-kind")?.value || "ticket";
    history.endCoalescing();
    state.project.settings.cardKind = nextKind;
    (state.project.cards || []).forEach(c => {
      if (c && c.kind !== "visiting") delete c.kind;
    });
    state.renderStamp += 1;
    setDirty(true);
    syncEditorInputs();
    renderStage({ structural: true });
    history.record(captureHistorySnapshot(), `Apply ${nextKind} format to all cards`);
    persistLocalCompanionState();
    const label = nextKind === "memory" ? "Memory Card (Polaroid)" : (nextKind === "album" ? "Album Card" : "Music Ticket");
    setStatus(`Applied ${label} format to all ${(state.project.cards || []).length} cards.`);
  });
  $("mc-in-card-size")?.addEventListener("change", e => {
    history.endCoalescing();
    state.project.settings.cardSize = e.target.value;
    setDirty(true);
    renderStage({ structural: true, resetTrack: true });
    history.record(captureHistorySnapshot(), "Change card format");
    persistLocalCompanionState();
  });
  $("mc-in-lock-ratio")?.addEventListener("change", e => {
    history.endCoalescing();
    state.project.settings.lockTicketRatio = Boolean(e.target.checked);
    setDirty(true);
    renderStage({ structural: true, resetTrack: true });
    history.record(captureHistorySnapshot(), "Toggle square Ticket ratio");
    persistLocalCompanionState();
  });
  $("mc-in-bleed")?.addEventListener("change", e => {
    history.endCoalescing();
    state.includeBleed = Boolean(e.target.checked);
    setDirty(true);
    history.record(captureHistorySnapshot(), "Toggle print bleed");
    persistLocalCompanionState();
  });
  bindChange("mc-in-punch", (c, el) => { c.punchHole = Boolean(el.checked); });

  $("mc-reset-card")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    history.endCoalescing();
    CARD_STYLE_OVERRIDE_KEYS.forEach(k => { delete card[k]; });
    delete card.accent;
    delete card.stx;
    delete card.borderStyle;
    delete card.zm;
    delete card.px;
    delete card.py;
    syncEditorInputs();
    commitEdit("Reset card style overrides");
    setStatus("Reset card style overrides to deck defaults.");
  });
}

async function init() {
  try {
    const savedMemTheme = localStorage.getItem(COMPANION_MEMORIES_THEME_KEY);
    if (savedMemTheme === "scrapbook" || savedMemTheme === "darkroom") {
      state.memoriesTheme = savedMemTheme;
    }
    const savedMode = localStorage.getItem(COMPANION_BINDER_MODE_KEY);
    if (savedMode === "memories" || savedMode === "tickets") {
      state.binderMode = savedMode;
    }
  } catch {}
  history = historiesByMode[state.binderMode];

  hydrateIcons();
  syncSoundToggleButton();
  syncBinderModeUi();
  bindTapTooltips();
  populateEditorSelects();
  bindEvents();
  await loadLocalCompanionState(state.binderMode);
  modeSessions[state.binderMode] = {
    project: cloneSnapshotValue(state.project),
    activeIndex: state.activeIndex,
    includeBleed: state.includeBleed,
    isDirty: state.isDirty,
    sourceLabel: state.sourceLabel
  };
  history.initialize(captureHistorySnapshot());
  syncHistoryButtons();
  syncStyleClipboardButtons();
  state.projectGeneration += 1;
  renderStage({ structural: true, resetTrack: true });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  hydrateProjectImages(state.projectGeneration);
}

init();
