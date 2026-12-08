import { SIZES, isVisitingSize } from "./card-sizes.mjs?v=phase12c-fix3";
import { SAMPLE_CARDS, SET0, blankCard } from "./storage.js?v=phase12c-fix3";
import { BORDER_STYLES } from "./borders.mjs?v=phase12c-fix3";
import { STAMPS, sanitizeExtraStamps } from "./stamps.mjs?v=phase12c-fix3";
import { THEMES } from "./themes.js?v=phase12c-fix3";
import { hexToRgb, hslObjectToHex, normalizeHex as normalizeStyleHex, sanitizeCardStyleOverrides } from "./card-styles.mjs?v=phase12c-fix3";
import { abbr, hueOf } from "./svg-engine.js?v=phase12c-fix3";
import { buildProjectPayload } from "./export.js?v=phase12c-fix3";

export const CARD_WIDTH_UNITS = 170;

export function normalizeHex(raw, fallback = "#ff5a36") {
  return normalizeStyleHex(raw, fallback);
}

export function hexToHslComponents(raw) {
  const clean = normalizeStyleHex(raw, "");
  const rgb = hexToRgb(clean);
  if (!rgb) return null;
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const df = mx - mn;
  const l = (mx + mn) / 2;
  if (!df) return { h: 0, s: 0, accent: clean };
  const h = mx === r ? ((g - b) / df) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4;
  const denom = 1 - Math.abs(2 * l - 1) || 1;
  return {
    h: Math.round((h * 60 + 360) % 360),
    s: Number(Math.max(0, Math.min(1, df / denom)).toFixed(3)),
    accent: clean
  };
}

export function cleanImageSource(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (/^data:image\//i.test(trimmed)) return trimmed;
  return /^https?:\/\//i.test(trimmed) ? trimmed : "";
}

function resolveCardImages(base) {
  const candidates = [
    cleanImageSource(base.img),
    cleanImageSource(base.photo),
    cleanImageSource(base.imgUrl),
    cleanImageSource(base.photoUrl),
    cleanImageSource(base.image)
  ].filter(Boolean);
  return {
    img: candidates.find(src => src.startsWith("data:")) || null,
    imgUrl: candidates.find(src => /^https?:\/\//i.test(src)) || ""
  };
}

export function createSampleCompanionDeck(limit = 6) {
  const cards = SAMPLE_CARDS.slice(0, Math.max(1, limit)).map((c, i) => normalizeCompanionCard(c, i, { fallbackSample: true }));
  return {
    version: 1,
    name: "Sample Trading Deck",
    savedAt: new Date().toISOString(),
    count: cards.length,
    settings: { ...SET0, cardBack: true },
    cards
  };
}

/**
 * Normalizes a card from either Ticket Card Studio's export schema (`name`, `place`,
 * `abbreviation`, `photo`, `photoUrl`, `photoZoom`, `photoX`, `photoY`, `stampShape`,
 * `stampText`) or internal storage schema (`title`, `loc`, `code`, `img`, `sk`, `stx`).
 */
export function normalizeCompanionCard(rawCard, idx = 0, { fallbackSample = false } = {}) {
  const base = rawCard && typeof rawCard === "object" ? rawCard : {};
  const fallback = fallbackSample ? (SAMPLE_CARDS[idx % SAMPLE_CARDS.length] || blankCard()) : blankCard();

  const rawTitle = (base.name !== undefined && base.name !== "")
    ? base.name
    : (base.title !== undefined ? base.title : fallback.title);
  const title = String(rawTitle ?? "");
  const genre = String(base.genre ?? fallback.genre ?? "");
  const loc = String(base.place ?? base.location ?? base.loc ?? fallback.loc ?? "");
  const year = String(base.year ?? fallback.year ?? "");

  const rawCode = base.abbreviation ?? base.abbr ?? base.code;
  const code = rawCode !== undefined
    ? String(rawCode)
    : (fallbackSample
      ? String(fallback.code || "")
      : abbr(base.kind === "album" ? (loc || title) : title));

  const parsedAccent = hexToHslComponents(base.accent);
  const hasExplicitHue = base.h !== undefined && base.h !== null && base.h !== "" && Number.isFinite(Number(base.h));
  const hasExplicitSat = base.s !== undefined && base.s !== null && base.s !== "" && Number.isFinite(Number(base.s));
  const h = hasExplicitHue
    ? ((Number(base.h) % 360) + 360) % 360
    : (parsedAccent ? parsedAccent.h : (fallbackSample ? (fallback.h ?? 35) : hueOf(title)));
  const s = hasExplicitSat
    ? Math.max(0, Math.min(1, Number(base.s)))
    : (parsedAccent ? parsedAccent.s : (fallback.s ?? 0.75));

  const { img, imgUrl } = resolveCardImages(base);
  const styleOverrides = sanitizeCardStyleOverrides(base, THEMES, STAMPS);
  const stxRaw = base.stampText ?? base.stx;
  const iw = Number(base.iw);
  const ih = Number(base.ih);
  const hasDims = Number.isFinite(iw) && iw > 0 && Number.isFinite(ih) && ih > 0;
  const borderStyleRaw = !styleOverrides.border && base.borderStyle !== undefined ? Number(base.borderStyle) : undefined;

  return {
    ...blankCard(),
    title,
    genre,
    loc,
    year,
    code,
    h,
    s,
    img,
    imgUrl,
    ...(hasDims ? { iw: Math.round(iw), ih: Math.round(ih) } : {}),
    zm: Math.max(1, Math.min(3, Number(base.photoZoom ?? base.zm) || 1)),
    px: Math.max(-100, Math.min(100, Number(base.photoX ?? base.px) || 0)),
    py: Math.max(-100, Math.min(100, Number(base.photoY ?? base.py) || 0)),
    corsLimited: Boolean(base.corsLimited),
    ...(base.kind === "album" || base.kind === "visiting" ? { kind: base.kind } : {}),
    ...(base.role ? { role: String(base.role) } : {}),
    ...(base.company ? { company: String(base.company) } : {}),
    ...(base.phone ? { phone: String(base.phone) } : {}),
    ...(base.email ? { email: String(base.email) } : {}),
    ...(base.website ? { website: String(base.website) } : {}),
    ...(base.address ? { address: String(base.address) } : {}),
    ...(base.qrText ? { qrText: String(base.qrText) } : {}),
    ...styleOverrides,
    ...(borderStyleRaw !== undefined && Number.isFinite(borderStyleRaw) ? { borderStyle: borderStyleRaw } : {}),
    ...(stxRaw !== undefined && String(stxRaw) !== "" ? { stx: String(stxRaw) } : {}),
    ...(parsedAccent?.accent ? { accent: parsedAccent.accent } : {})
  };
}

export function parseCompanionProject(rawInput, fallbackName = "Imported Deck") {
  const data = typeof rawInput === "string" ? JSON.parse(rawInput) : rawInput;
  if (Array.isArray(data)) {
    const cards = data.map((c, i) => normalizeCompanionCard(c, i));
    if (!cards.length) {
      throw new Error("JSON array does not contain any cards.");
    }
    return {
      version: 1,
      name: String(fallbackName || "Imported Deck").replace(/\.json$/i, "") || "Imported Deck",
      savedAt: new Date().toISOString(),
      count: cards.length,
      settings: { ...SET0 },
      cards
    };
  }
  if (!data || typeof data !== "object") {
    throw new Error("Expected a Ticket Card Studio JSON object or array.");
  }
  const rawCards = Array.isArray(data.cards) ? data.cards : [];
  if (!rawCards.length) {
    throw new Error("JSON file does not contain any cards.");
  }
  const rawSettings = data.settings && typeof data.settings === "object" ? data.settings : {};
  const settings = { ...SET0, ...rawSettings };
  const safeCount = Number.isFinite(Number(data.count)) && Number(data.count) > 0
    ? Math.min(rawCards.length, Math.round(Number(data.count)))
    : rawCards.length;

  return {
    version: Number(data.version) || 1,
    name: String(data.name || settings.sheetTitle || fallbackName || "Ticket Card Deck").trim().replace(/\.json$/i, "") || "Ticket Card Deck",
    savedAt: String(data.savedAt || new Date().toISOString()),
    count: safeCount,
    settings,
    cards: rawCards.map((c, i) => normalizeCompanionCard(c, i))
  };
}

/**
 * Serializes companion deck state using Ticket Card Studio's canonical `buildProjectPayload()`
 * format so saved JSONs round-trip seamlessly back into Desktop/Browser Studio AND Companion.
 */
export function serializeCompanionProject(project) {
  const safe = project && typeof project === "object" ? project : {};
  const rawCards = Array.isArray(safe.cards) ? safe.cards : [];
  const count = Number.isFinite(Number(safe.count)) && Number(safe.count) > 0
    ? Math.min(rawCards.length, Math.round(Number(safe.count)))
    : rawCards.length;
  const settings = { ...SET0, ...(safe.settings || {}) };

  const preparedCards = rawCards.map((c, i) => {
    const normalized = normalizeCompanionCard(c, i);
    const accent = normalizeStyleHex(normalized.accent, "") || hslObjectToHex({ h: normalized.h, s: normalized.s, l: 0.52 });
    const border = (!normalized.border && normalized.borderStyle !== undefined)
      ? ensureCardBorderObject(normalized, settings)
      : normalized.border;
    return {
      ...normalized,
      accent,
      ...(border ? { border } : {})
    };
  });

  const payload = buildProjectPayload(settings, preparedCards, count, {
    name: String(safe.name || "Ticket Card Deck"),
    savedAt: new Date().toISOString()
  });
  payload.count = payload.cards.length;
  return JSON.stringify(payload, null, 2);
}

export function computeCompanionCardLayout(settings = {}) {
  const cardSize = String(settings.cardSize || "ticket");
  const baseSize = SIZES[cardSize] || SIZES.ticket;
  const isVisiting = isVisitingSize(cardSize);
  const orientation = String(settings.cardOrientation || (isVisiting ? "landscape" : "portrait"));

  const mmW = isVisiting
    ? (orientation === "portrait" ? Math.min(baseSize[0], baseSize[1]) : Math.max(baseSize[0], baseSize[1]))
    : baseSize[0];
  const mmH = isVisiting
    ? (orientation === "portrait" ? Math.max(baseSize[0], baseSize[1]) : Math.min(baseSize[0], baseSize[1]))
    : baseSize[1];

  const CW = CARD_WIDTH_UNITS;
  const CWp = mmW * 2.83465;
  const CHp = mmH * 2.83465;
  const K = CWp / CW;
  const CH = Number((CHp / K).toFixed(2));
  const pxW = Math.max(120, Math.round(mmW / 25.4 * 300));
  const pxH = Math.max(120, Math.round(mmH / 25.4 * 300));

  return {
    cardSize,
    isVisiting,
    orientation,
    mmW,
    mmH,
    CW,
    CH,
    CWp,
    CHp,
    K,
    pxW,
    pxH,
    COLS: 1,
    PER: 1,
    GX: 0,
    GY: 0,
    MX: 0,
    MY: 0
  };
}

export function buildSingleCardSvg({
  card,
  cardIndex = 0,
  settings = {},
  side = "front",
  includeBleed = false,
  fontCss = "",
  renderFront,
  renderBack
}) {
  const lay = computeCompanionCardLayout(settings);
  const bleedMm = includeBleed
    ? Math.max(0, Math.min(6, Number(settings.bleedMm ?? 3) || 3))
    : 0;
  const bl = bleedMm > 0 ? (bleedMm * 2.83465 / lay.K) : 0;
  const totalMmW = lay.mmW + 2 * bleedMm;
  const totalMmH = lay.mmH + 2 * bleedMm;
  const pxW = Math.max(120, Math.round(totalMmW / 25.4 * 300));
  const pxH = Math.max(120, Math.round(totalMmH / 25.4 * 300));

  const slotCfg = {
    ...SET0,
    ...settings,
    lay,
    one: true,
    interactive: false,
    cropMarks: false,
    bleed: bleedMm > 0,
    bleedMm,
    allowSingleBleed: bleedMm > 0
  };

  const inner = side === "back"
    ? renderBack(cardIndex, slotCfg, card)
    : renderFront(card, cardIndex, slotCfg);

  const vbX = (-bl).toFixed(4);
  const vbY = (-bl).toFixed(4);
  const vbW = (lay.CW + 2 * bl).toFixed(4);
  const vbH = (lay.CH + 2 * bl).toFixed(4);
  const styleBlock = fontCss ? `<defs><style>${fontCss}</style></defs>` : "";

  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${totalMmW.toFixed(2)}mm" height="${totalMmH.toFixed(2)}mm">${styleBlock}${inner}</svg>`,
    mmW: totalMmW,
    mmH: totalMmH,
    pxW,
    pxH,
    ptW: totalMmW * 2.83465,
    ptH: totalMmH * 2.83465
  };
}

export function getBorderPresetDefaults(styleId) {
  const entry = BORDER_STYLES.find(b => b.id === Number(styleId));
  return entry ? { style: entry.id, ...entry.defaults } : { style: 0 };
}

export function ensureCardBorderObject(card, settings = {}) {
  if (card.border && typeof card.border === "object") {
    return { ...getBorderPresetDefaults(card.border.style ?? settings.borderStyle ?? 0), ...card.border };
  }
  const styleId = Number(card.borderStyle ?? settings.borderStyle ?? 0) || 0;
  return {
    ...getBorderPresetDefaults(styleId),
    wear: card.border?.wear ?? settings.borderWear ?? 0
  };
}

export function ensureCardExtraStamps(card, settings = {}) {
  if (Array.isArray(card.extraStamps)) {
    return sanitizeExtraStamps(card.extraStamps);
  }
  if (Array.isArray(settings.extraStamps) && settings.extraStamps.length) {
    return sanitizeExtraStamps(settings.extraStamps);
  }
  const legacyText = card.stamp2 !== undefined ? card.stamp2 : settings.stamp2;
  if (legacyText && String(legacyText).trim()) {
    return sanitizeExtraStamps([{ id: "xs_1", text: String(legacyText), shape: "rect", year: "", scale: 85, r: 0, autoColor: true, fillMode: "inherit" }]);
  }
  return [];
}
