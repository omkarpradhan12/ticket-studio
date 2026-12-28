// Minimal zero-dependency Store-mode ZIP archive builder (IEEE 802.3 CRC-32, UTF-8 names)
import { SIZES, isVisitingSize } from "./card-sizes.mjs?v=phase12c-fix3";

const UTF8_ENCODER = new TextEncoder();

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date = new Date()) {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);
  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

function toUint8Array(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (typeof data === "string") return UTF8_ENCODER.encode(data);
  throw new TypeError("ZIP entry data must be Uint8Array, ArrayBuffer, typed view, or string");
}

/**
 * Builds a Store-mode ZIP archive from `{ name, data, date? }` entries.
 * Suitable for already-compressed payloads like PNGs, plus small metadata files.
 */
export function buildZipUint8Array(entries = []) {
  const normalized = [];
  const seen = new Set();
  const now = new Date();

  for (const entry of entries) {
    if (!entry || !entry.name) continue;
    const cleanName = String(entry.name).replace(/^\/+/, "");
    if (!cleanName || seen.has(cleanName)) continue;
    seen.add(cleanName);
    const nameBytes = UTF8_ENCODER.encode(cleanName);
    const dataBytes = toUint8Array(entry.data ?? new Uint8Array(0));
    const { dosTime, dosDate } = toDosTimeDate(entry.date instanceof Date ? entry.date : now);
    normalized.push({
      nameBytes,
      dataBytes,
      crc: crc32(dataBytes),
      dosTime,
      dosDate
    });
  }

  let localTotal = 0;
  let cdTotal = 0;
  for (const item of normalized) {
    item.offset = localTotal;
    localTotal += 30 + item.nameBytes.length + item.dataBytes.length;
    cdTotal += 46 + item.nameBytes.length;
  }

  const out = new Uint8Array(localTotal + cdTotal + 22);
  const view = new DataView(out.buffer);
  let ptr = 0;

  for (const item of normalized) {
    view.setUint32(ptr, 0x04034b50, true);
    view.setUint16(ptr + 4, 20, true);
    view.setUint16(ptr + 6, 0x0800, true);
    view.setUint16(ptr + 8, 0, true);
    view.setUint16(ptr + 10, item.dosTime, true);
    view.setUint16(ptr + 12, item.dosDate, true);
    view.setUint32(ptr + 14, item.crc, true);
    view.setUint32(ptr + 18, item.dataBytes.length, true);
    view.setUint32(ptr + 22, item.dataBytes.length, true);
    view.setUint16(ptr + 26, item.nameBytes.length, true);
    view.setUint16(ptr + 28, 0, true);
    out.set(item.nameBytes, ptr + 30);
    out.set(item.dataBytes, ptr + 30 + item.nameBytes.length);
    ptr += 30 + item.nameBytes.length + item.dataBytes.length;
  }

  const cdOffset = ptr;
  for (const item of normalized) {
    view.setUint32(ptr, 0x02014b50, true);
    view.setUint16(ptr + 4, 20, true);
    view.setUint16(ptr + 6, 20, true);
    view.setUint16(ptr + 8, 0x0800, true);
    view.setUint16(ptr + 10, 0, true);
    view.setUint16(ptr + 12, item.dosTime, true);
    view.setUint16(ptr + 14, item.dosDate, true);
    view.setUint32(ptr + 16, item.crc, true);
    view.setUint32(ptr + 20, item.dataBytes.length, true);
    view.setUint32(ptr + 24, item.dataBytes.length, true);
    view.setUint16(ptr + 28, item.nameBytes.length, true);
    view.setUint16(ptr + 30, 0, true);
    view.setUint16(ptr + 32, 0, true);
    view.setUint16(ptr + 34, 0, true);
    view.setUint16(ptr + 36, 0, true);
    view.setUint32(ptr + 38, 0, true);
    view.setUint32(ptr + 42, item.offset, true);
    out.set(item.nameBytes, ptr + 46);
    ptr += 46 + item.nameBytes.length;
  }

  view.setUint32(ptr, 0x06054b50, true);
  view.setUint16(ptr + 4, 0, true);
  view.setUint16(ptr + 6, 0, true);
  view.setUint16(ptr + 8, normalized.length, true);
  view.setUint16(ptr + 10, normalized.length, true);
  view.setUint32(ptr + 12, cdTotal, true);
  view.setUint32(ptr + 16, cdOffset, true);
  view.setUint16(ptr + 20, 0, true);

  return out;
}

export function buildZipBlob(entries = []) {
  return new Blob([buildZipUint8Array(entries)], { type: "application/zip" });
}

export function sanitizeZipSegment(raw, fallback = "item") {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.-]+|[_.-]+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

export function planCardZipEntries({
  cards = [],
  count = cards.length,
  cfg = {},
  layout,
  cardSize = "ticket",
  orientation = "portrait",
  pageThemes = [],
  themes = {},
  bleedMm = 0,
  includeBacks = true,
  lockTicketRatio,
  cardWidthUnits = 170,
  fontCss = "",
  renderFront,
  renderBack
}) {
  const baseSize = SIZES[cardSize] || SIZES.ticket;
  const visiting = isVisitingSize(cardSize);
  const physW = visiting
    ? (orientation === "portrait" ? Math.min(baseSize[0], baseSize[1]) : Math.max(baseSize[0], baseSize[1]))
    : baseSize[0];
  const physH = visiting
    ? (orientation === "portrait" ? Math.max(baseSize[0], baseSize[1]) : Math.min(baseSize[0], baseSize[1]))
    : baseSize[1];
  const safeBleedMm = Number.isFinite(Number(bleedMm)) ? Math.max(0, Math.min(6, Number(bleedMm))) : 0;
  const totalMmW = physW + 2 * safeBleedMm;
  const totalMmH = physH + 2 * safeBleedMm;
  const pxW = Math.max(64, Math.round(totalMmW / 25.4 * 300));
  const pxH = Math.max(64, Math.round(totalMmH / 25.4 * 300));
  const bl = safeBleedMm > 0 ? (safeBleedMm * 2.83465 / layout.K) : 0;
  const vbX = (-bl).toFixed(4);
  const vbY = (-bl).toFixed(4);
  const vbW = (cardWidthUnits + 2 * bl).toFixed(4);
  const vbH = (layout.CH + 2 * bl).toFixed(4);
  const wrapSvg = inner => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${totalMmW.toFixed(2)}mm" height="${totalMmH.toFixed(2)}mm"><defs><style>${fontCss}</style></defs>${inner}</svg>`;

  const safeCount = Math.max(0, Math.min(cards.length, Number(count) || 0));
  const per = Math.max(1, layout.PER || 9);
  const usedPaths = new Set();
  const reservePath = (folder, stem, ext = "png") => {
    let candidate = `${folder}/${stem}.${ext}`;
    let n = 2;
    while (usedPaths.has(candidate)) {
      candidate = `${folder}/${stem}_${n}.${ext}`;
      n += 1;
    }
    usedPaths.add(candidate);
    return candidate;
  };

  const emittedThemeBacks = new Set();
  const canonicalBackCache = new Map();
  const items = [];

  for (let i = 0; i < safeCount; i++) {
    const card = cards[i] || {};
    const page = Math.floor(i / per);
    const pageTheme = pageThemes[page] || "";
    const themeKey = card.theme && themes[card.theme]
      ? card.theme
      : (pageTheme && themes[pageTheme] ? pageTheme : (cfg.style || "cream"));
    const themeFolder = sanitizeZipSegment(themes[themeKey]?.n || themeKey, "Theme");
    const themeSlug = sanitizeZipSegment(themeKey, "theme").toLowerCase();
    const titleSlug = sanitizeZipSegment(card.title || `card_${i + 1}`, `card_${i + 1}`);

    const effLockRatio = lockTicketRatio !== undefined ? Boolean(lockTicketRatio) : Boolean(cfg.lockTicketRatio);
    const slotCfg = {
      ...cfg,
      lockTicketRatio: effLockRatio,
      lay: layout,
      one: true,
      interactive: false,
      cropMarks: false,
      bleed: safeBleedMm > 0,
      bleedMm: safeBleedMm,
      allowSingleBleed: safeBleedMm > 0,
      ...(pageTheme ? { style: pageTheme, themeForce: pageTheme } : {})
    };

    const hasExplicitCardOrPageTheme = Boolean((card.theme && themes[card.theme]) || (pageTheme && themes[pageTheme]));
    const cacheKey = `${themeKey}|${hasExplicitCardOrPageTheme ? "explicit" : "global"}`;
    if (!canonicalBackCache.has(cacheKey)) {
      const themeCfg = {
        ...cfg,
        lay: layout,
        one: true,
        interactive: false,
        cropMarks: false,
        bleed: safeBleedMm > 0,
        bleedMm: safeBleedMm,
        allowSingleBleed: safeBleedMm > 0,
        style: themeKey
      };
      delete themeCfg.themeForce;
      if (pageTheme && themes[pageTheme] && !card.theme) themeCfg.themeForce = pageTheme;
      const canonicalSample = hasExplicitCardOrPageTheme ? { theme: card.theme ? themeKey : undefined, h: 35, s: 0.72 } : { h: 35, s: 0.72 };
      canonicalBackCache.set(cacheKey, renderBack(0, themeCfg, canonicalSample));
    }

    const canonicalBackMarkup = canonicalBackCache.get(cacheKey);
    const actualBackMarkup = renderBack(0, slotCfg, card);
    const isCustomBack = includeBacks && actualBackMarkup !== canonicalBackMarkup;

    const frontMarkup = renderFront(card, i, slotCfg);
    if (isCustomBack) {
      items.push({
        path: reservePath("Customs", `cust_${i + 1}_${titleSlug}`),
        svg: wrapSvg(frontMarkup),
        role: "custom-front",
        cardIndex: i
      });
      items.push({
        path: reservePath("Customs", `cust_${i + 1}_${titleSlug}_back`),
        svg: wrapSvg(actualBackMarkup),
        role: "custom-back",
        cardIndex: i
      });
    } else {
      items.push({
        path: reservePath(themeFolder, `front_${i + 1}_${titleSlug}`),
        svg: wrapSvg(frontMarkup),
        role: "front",
        cardIndex: i
      });
      if (includeBacks && !emittedThemeBacks.has(themeKey)) {
        emittedThemeBacks.add(themeKey);
        items.push({
          path: reservePath(themeFolder, `${themeSlug}_common_back`),
          svg: wrapSvg(canonicalBackMarkup),
          role: "common-back",
          themeKey
        });
      }
    }
  }

  return {
    items,
    pxW,
    pxH,
    physW,
    physH,
    bleedMm: safeBleedMm,
    totalMmW,
    totalMmH
  };
}
