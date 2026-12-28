import { SIZES, isVisitingSize } from "./card-sizes.mjs?v=phase12c-fix3";
import { SAMPLE_CARDS, SET0, blankCard } from "./storage.js?v=phase12c-fix3";
import { BORDER_STYLES } from "./borders.mjs?v=phase12c-fix3";
import { STAMPS, sanitizeExtraStamps } from "./stamps.mjs?v=phase12c-fix3";
import { THEMES } from "./themes.js?v=phase12c-fix3";
import { CARD_STYLE_OVERRIDE_KEYS, hexToRgb, hslObjectToHex, normalizeHex as normalizeStyleHex, sanitizeCardStyleOverrides } from "./card-styles.mjs?v=phase12c-fix3";
import { abbr, hueOf } from "./svg-engine.js?v=phase12c-fix3";
import { buildProjectPayload } from "./export.js?v=phase12c-fix3";

export const CARD_WIDTH_UNITS = 170;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const KNOWN_ROOT_KEYS = new Set(["version", "name", "savedAt", "count", "settings", "cards"]);
const KNOWN_CARD_KEYS = new Set([
  "name", "title", "genre", "place", "location", "loc", "year",
  "abbreviation", "abbr", "code", "h", "s", "accent",
  "img", "photo", "imgUrl", "photoUrl", "image", "iw", "ih",
  "zm", "photoZoom", "px", "photoX", "py", "photoY", "corsLimited",
  "kind", "notes", "memoryNote", "printMemoryNote", "role", "company", "phone", "email", "website", "address", "qrText", "nfcUrl",
  "stampText", "stx", "stampShape", "sk", "borderStyle", "locked",
  ...Object.keys(blankCard()),
  ...CARD_STYLE_OVERRIDE_KEYS
]);

function extractExtraKeys(obj, knownSet) {
  const extras = {};
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return extras;
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_KEYS.has(k) || knownSet.has(k) || v === undefined) continue;
    try {
      extras[k] = typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v));
    } catch {
      // Skip non-serializable values
    }
  }
  return extras;
}

export function normalizeHex(raw, fallback = "#ff5a36") {
  return normalizeStyleHex(raw, fallback);
}

/**
 * Resolve the target URI to open or flash to an NTAG213 tag for a card.
 * Falls back from `nfcUrl` -> `qrText` -> `website` -> platform search URL.
 */
export function resolveCardNfcUrl(card = {}, settings = {}) {
  const candidates = [card?.nfcUrl, card?.qrText, card?.website];
  for (const raw of candidates) {
    const clean = String(raw || "").trim();
    if (/^https?:\/\//i.test(clean)) return clean;
  }
  const title = String(card?.title || card?.name || "").trim();
  if (!title) return "";
  const queryText = [title, card?.genre, card?.loc].filter(Boolean).slice(0, 2).join(" ");
  const encoded = encodeURIComponent(queryText || title);
  const style = String(card?.nfcStyle || settings?.nfcStyle || "ytmusic").toLowerCase();
  if (style === "spotify") return `https://open.spotify.com/search/${encoded}`;
  if (style === "applemusic") return `https://music.apple.com/search?term=${encoded}`;
  return `https://music.youtube.com/search?q=${encoded}`;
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

export function createSampleMemoriesDeck() {
  const starter = [
    {
      kind: "memory",
      title: "Evening at Palolem",
      genre: "Golden hour by the boats",
      loc: "Goa",
      year: "Dec 2026",
      theme: "polaroid",
      nfc: false,
      h: 26,
      s: 0.72,
      notes: "Stayed past sunset listening to waves roll in while boats drifted back to shore.",
      printMemoryNote: true
    },
    {
      kind: "memory",
      title: "Tokyo Station Rain",
      genre: "Neon reflections on brick",
      loc: "Tokyo",
      year: "Nov 2026",
      theme: "polaroid",
      nfc: false,
      h: 212,
      s: 0.65,
      notes: "Two crates deep in Shimokitazawa records before catching the last Yamanote train back.",
      printMemoryNote: true
    },
    {
      kind: "memory",
      title: "Hilltop Coffee Stop",
      genre: "Pine mist & warm ceramic mugs",
      loc: "Manali",
      year: "Aug 2026",
      theme: "polaroid",
      nfc: false,
      h: 36,
      s: 0.7,
      notes: "Pulled off the pass road just as the fog cleared across the valley.",
      printMemoryNote: true
    },
    {
      kind: "memory",
      title: "Midnight Coastal Drive",
      genre: "Windows down, cassette playing",
      loc: "Konkan",
      year: "Oct 2026",
      theme: "polaroid",
      nfc: false,
      h: 344,
      s: 0.68,
      notes: "Stopped halfway for masala chai under empty streetlights.",
      printMemoryNote: true
    }
  ];
  const cards = starter.map((c, i) => normalizeCompanionCard(c, i));
  return {
    version: 1,
    name: "Sample Memory Album",
    savedAt: new Date().toISOString(),
    count: cards.length,
    settings: { ...SET0, style: "polaroid", cardBack: true, nfc: false },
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
  const unknownCardProps = extractExtraKeys(base, KNOWN_CARD_KEYS);

  return {
    ...unknownCardProps,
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
    ...(base.kind === "ticket" || base.kind === "album" || base.kind === "visiting" || base.kind === "memory" ? { kind: base.kind } : {}),
    ...(base.notes !== undefined && String(base.notes).trim()
      ? { notes: String(base.notes) }
      : (base.memoryNote !== undefined && String(base.memoryNote).trim() ? { notes: String(base.memoryNote) } : {})),
    ...(base.printMemoryNote !== undefined ? { printMemoryNote: Boolean(base.printMemoryNote) } : {}),
    ...(base.role ? { role: String(base.role) } : {}),
    ...(base.company ? { company: String(base.company) } : {}),
    ...(base.phone ? { phone: String(base.phone) } : {}),
    ...(base.email ? { email: String(base.email) } : {}),
    ...(base.website ? { website: String(base.website) } : {}),
    ...(base.address ? { address: String(base.address) } : {}),
    ...(base.qrText ? { qrText: String(base.qrText) } : {}),
    ...(base.nfcUrl ? { nfcUrl: String(base.nfcUrl).trim() } : {}),
    ...styleOverrides,
    ...(borderStyleRaw !== undefined && Number.isFinite(borderStyleRaw) ? { borderStyle: borderStyleRaw } : {}),
    ...(stxRaw !== undefined && String(stxRaw) !== "" ? { stx: String(stxRaw) } : {}),
    ...(parsedAccent?.accent ? { accent: parsedAccent.accent } : {})
  };
}

export function validateCompanionProjectInput(rawInput, fallbackName = "Imported Deck") {
  const warnings = [];
  let data;
  if (typeof rawInput === "string") {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { ok: false, error: "File is empty." };
    }
    try {
      data = JSON.parse(trimmed);
    } catch (err) {
      return { ok: false, error: `Invalid JSON syntax: ${err.message || err}` };
    }
  } else {
    data = rawInput;
  }

  if (Array.isArray(data)) {
    const validRaw = data.filter(item => item && typeof item === "object" && !Array.isArray(item));
    const skipped = data.length - validRaw.length;
    if (skipped > 0) warnings.push(`Skipped ${skipped} invalid card entr${skipped === 1 ? "y" : "ies"}.`);
    if (!validRaw.length) {
      return { ok: false, error: "JSON array does not contain any valid card objects." };
    }
    const cards = validRaw.map((c, i) => normalizeCompanionCard(c, i));
    return {
      ok: true,
      warnings,
      project: {
        version: 1,
        name: String(fallbackName || "Imported Deck").replace(/\.json$/i, "") || "Imported Deck",
        savedAt: new Date().toISOString(),
        count: cards.length,
        settings: { ...SET0 },
        cards
      }
    };
  }

  if (!data || typeof data !== "object") {
    return { ok: false, error: "Expected a Ticket Card Studio JSON object or card array." };
  }
  if (data.cards !== undefined && !Array.isArray(data.cards)) {
    return { ok: false, error: "Invalid deck format: \"cards\" must be an array." };
  }
  const rawList = Array.isArray(data.cards) ? data.cards : [];
  const validRaw = rawList.filter(item => item && typeof item === "object" && !Array.isArray(item));
  const skipped = rawList.length - validRaw.length;
  if (skipped > 0) warnings.push(`Skipped ${skipped} invalid card entr${skipped === 1 ? "y" : "ies"}.`);
  if (!validRaw.length) {
    return { ok: false, error: "JSON file does not contain any valid cards." };
  }
  if (data.settings !== undefined && (!data.settings || typeof data.settings !== "object" || Array.isArray(data.settings))) {
    warnings.push("Ignored invalid deck settings block; restored defaults.");
  }
  const rawSettings = data.settings && typeof data.settings === "object" && !Array.isArray(data.settings) ? data.settings : {};
  const settings = { ...SET0, ...rawSettings };
  const safeCount = Number.isFinite(Number(data.count)) && Number(data.count) > 0
    ? Math.min(validRaw.length, Math.round(Number(data.count)))
    : validRaw.length;
  const unknownRootProps = extractExtraKeys(data, KNOWN_ROOT_KEYS);

  return {
    ok: true,
    warnings,
    project: {
      ...unknownRootProps,
      version: Number(data.version) || 1,
      name: String(data.name || settings.sheetTitle || fallbackName || "Ticket Card Deck").trim().replace(/\.json$/i, "") || "Ticket Card Deck",
      savedAt: String(data.savedAt || new Date().toISOString()),
      count: safeCount,
      settings,
      cards: validRaw.map((c, i) => normalizeCompanionCard(c, i))
    }
  };
}

export function parseCompanionProject(rawInput, fallbackName = "Imported Deck") {
  const res = validateCompanionProjectInput(rawInput, fallbackName);
  if (!res.ok) {
    throw new Error(res.error);
  }
  return res.project;
}

/**
 * Serializes companion deck state using Ticket Card Studio's canonical `buildProjectPayload()`
 * format while preserving any custom/unsupported card or root properties across round-trips.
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

  const unknownRootProps = extractExtraKeys(safe, KNOWN_ROOT_KEYS);
  Object.assign(payload, unknownRootProps);
  payload.cards = payload.cards.map((exportedCard, i) => {
    const srcCard = preparedCards[i];
    const extras = extractExtraKeys(srcCard, KNOWN_CARD_KEYS);
    return Object.keys(extras).length ? { ...extras, ...exportedCard } : exportedCard;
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

let svgScopeSeq = 0;

/**
 * Prefixes inline SVG resource IDs and url(#...) / href="#..." references so
 * multiple cards rendered across Showcase, 9-Pocket, and Grid never collide in DOM.
 */
export function scopeSvgIds(markup, prefix = "") {
  if (!markup || !prefix) return String(markup || "");
  return String(markup)
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${prefix}${id}"`)
    .replace(/\burl\((['"]?)#([^)"']+)\1\)/g, (_, q, id) => `url(${q}#${prefix}${id}${q})`)
    .replace(/\b(xlink:href|href)="#([^"]+)"/g, (_, attr, id) => `${attr}="#${prefix}${id}"`);
}

export function buildSingleCardSvg({
  card,
  cardIndex = 0,
  settings = {},
  side = "front",
  includeBleed = false,
  bleedMm: bleedMmOverride,
  cardSize: targetCardSize,
  lockTicketRatio,
  fontCss = "",
  renderFront,
  renderBack,
  idPrefix
}) {
  const effectiveSettings = targetCardSize
    ? { ...settings, cardSize: targetCardSize }
    : settings;
  const lay = computeCompanionCardLayout(effectiveSettings);
  const bleedMm = bleedMmOverride !== undefined
    ? Math.max(0, Math.min(6, Number(bleedMmOverride) || 0))
    : (includeBleed
      ? Math.max(0, Math.min(6, Number(effectiveSettings.bleedMm ?? 3) || 3))
      : 0);
  const bl = bleedMm > 0 ? (bleedMm * 2.83465 / lay.K) : 0;
  const totalMmW = lay.mmW + 2 * bleedMm;
  const totalMmH = lay.mmH + 2 * bleedMm;
  const pxW = Math.max(120, Math.round(totalMmW / 25.4 * 300));
  const pxH = Math.max(120, Math.round(totalMmH / 25.4 * 300));

  const slotCfg = {
    ...SET0,
    ...effectiveSettings,
    ...(lockTicketRatio !== undefined ? { lockTicketRatio: Boolean(lockTicketRatio) } : {}),
    lay,
    one: true,
    interactive: false,
    cropMarks: false,
    bleed: bleedMm > 0,
    bleedMm,
    allowSingleBleed: bleedMm > 0
  };

  const rawInner = side === "back"
    ? renderBack(cardIndex, slotCfg, card)
    : renderFront(card, cardIndex, slotCfg);
  const scopePrefix = idPrefix !== undefined ? String(idPrefix) : `mc${++svgScopeSeq}-`;
  const inner = scopePrefix ? scopeSvgIds(rawInner, scopePrefix) : rawInner;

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
