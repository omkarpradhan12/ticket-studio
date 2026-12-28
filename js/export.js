// Vector SVG, 300 DPI PNG, 300 DPI Raster PDF, Cutter SVG, ZIP & JSON Export Helpers
import { FONTCSS } from "./fonts.js?v=phase12c-fix3";
import { hslToHex } from "./image-utils.js?v=phase12c-fix3";
import { CW, abbr, renderCard, renderCardBack } from "./svg-engine.js?v=phase12c-fix3";
import { sanitizeCardBackOverrides } from "./card-styles.mjs?v=phase12c-fix3";
import { embedRemotePhotos, serializeJsonWithinLimit } from "./remote-images.mjs?v=phase12c-fix3";
import { buildZipBlob, planCardZipEntries } from "./zip.mjs?v=phase12c-fix3";

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function svgLengthToPoints(value) {
  const match = String(value || "").trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*(mm|cm|in|pt|px)?$/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = (match[2] || "px").toLowerCase();
  const factor = { mm: 72 / 25.4, cm: 72 / 2.54, in: 72, pt: 1, px: 72 / 96 }[unit];
  return amount * factor;
}

function getSheetDimensions(el, fallbackW, fallbackH) {
  if (!el.classList?.contains("box-template-page")) {
    return { W: fallbackW, H: fallbackH };
  }
  return {
    W: svgLengthToPoints(el.getAttribute("width")) || fallbackW,
    H: svgLengthToPoints(el.getAttribute("height")) || fallbackH
  };
}

export function serializeSheetSvg(el, W, H, { embedFonts = true } = {}) {
  const t = el.cloneNode(true);
  t.querySelectorAll(".pp, .st-ui, .st-snap-guide, .box-stamp-handles").forEach(n => n.remove());
  if (Number.isFinite(W)) t.setAttribute("width", (W / 2.83465).toFixed(2) + "mm");
  if (Number.isFinite(H)) t.setAttribute("height", (H / 2.83465).toFixed(2) + "mm");
  if (embedFonts) {
    const st = document.createElementNS("http://www.w3.org/2000/svg", "style");
    st.textContent = FONTCSS;
    t.insertBefore(st, t.firstChild);
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(t);
}

export function rasterizeSvg(svgStr, w, h) {
  return new Promise((res, rej) => {
    const im = new Image();
    const u = URL.createObjectURL(new Blob([svgStr], { type: "image/svg+xml" }));
    im.onload = () => setTimeout(() => {
      try {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const x = c.getContext("2d");
        if (!x) {
          URL.revokeObjectURL(u);
          return rej(new Error("Canvas context unavailable"));
        }
        x.fillStyle = "#fff";
        x.fillRect(0, 0, w, h);
        x.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(u);
        res(c);
      } catch (err) {
        URL.revokeObjectURL(u);
        rej(err);
      }
    }, 180);
    im.onerror = () => {
      URL.revokeObjectURL(u);
      rej(new Error("SVG rasterization failed (external URL may block CORS)"));
    };
    im.src = u;
  });
}

export function exportAllSvgs(sheets, W, H, onStatus) {
  sheets.forEach((el, p) => {
    const name = (el.dataset.name || `ticket-cards-p${p + 1}`) + ".svg";
    const size = getSheetDimensions(el, W, H);
    setTimeout(() => triggerDownload(new Blob([serializeSheetSvg(el, size.W, size.H)], { type: "image/svg+xml" }), name), p * 400);
  });
  if (onStatus) onStatus(`Downloading ${sheets.length} vector SVG page(s)…`);
}

export async function exportAllPngs(sheets, W, H, onStatus) {
  try {
    for (let p = 0; p < sheets.length; p++) {
      if (onStatus) onStatus(`Rendering PNG ${p + 1}/${sheets.length}…`);
      const size = getSheetDimensions(sheets[p], W, H);
      const c = await rasterizeSvg(serializeSheetSvg(sheets[p], size.W, size.H), Math.round(size.W / 72 * 300), Math.round(size.H / 72 * 300));
      const name = (sheets[p].dataset.name || `ticket-cards-p${p + 1}`) + ".png";
      await new Promise((r, rej) => c.toBlob(b => b ? (triggerDownload(b, name), r()) : rej(new Error("Canvas tainted by CORS image"))));
      await new Promise(r => setTimeout(r, 350));
    }
    if (onStatus) onStatus("PNG export done (300 dpi)");
  } catch (e) {
    if (onStatus) onStatus("PNG export failed: " + e.message + " — try Vector SVG or Export PDF.");
  }
}

export async function exportPdf(sheets, W, H, onStatus, filename = "ticket-cards.pdf") {
  try {
    const J = window.jspdf && window.jspdf.jsPDF;
    if (!J) {
      if (onStatus) onStatus("PDF library offline. Use Vector SVG or Card Print ZIP.");
      return;
    }
    const firstSize = getSheetDimensions(sheets[0], W, H);
    const firstOrientation = firstSize.W > firstSize.H ? "landscape" : "portrait";
    const d = new J({ unit: "pt", format: [firstSize.W, firstSize.H], orientation: firstOrientation });
    for (let p = 0; p < sheets.length; p++) {
      if (onStatus) onStatus(`Rendering PDF page ${p + 1}/${sheets.length}…`);
      const size = getSheetDimensions(sheets[p], W, H);
      const orientation = size.W > size.H ? "landscape" : "portrait";
      const c = await rasterizeSvg(serializeSheetSvg(sheets[p], size.W, size.H), Math.round(size.W / 72 * 300), Math.round(size.H / 72 * 300));
      if (p) d.addPage([size.W, size.H], orientation);
      d.addImage(c.toDataURL("image/jpeg", 0.93), "JPEG", 0, 0, size.W, size.H);
    }
    d.save(filename);
    if (onStatus) onStatus("PDF saved (300 dpi).");
  } catch (e) {
    if (onStatus) onStatus("PDF export failed: " + e.message);
  }
}

export { planCardZipEntries };

export async function exportCardPrinterZip({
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
  filename = "Card_Print_Images.zip",
  onStatus = null
}) {
  const plan = planCardZipEntries({
    cards,
    count,
    cfg,
    layout,
    cardSize,
    orientation,
    pageThemes,
    themes,
    bleedMm,
    includeBacks,
    lockTicketRatio,
    cardWidthUnits: CW,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  if (!plan.items.length) {
    if (onStatus) onStatus("No cards to export.");
    return plan;
  }
  const zipEntries = [];
  for (let i = 0; i < plan.items.length; i++) {
    const item = plan.items[i];
    if (onStatus) onStatus(`Rendering ${i + 1}/${plan.items.length}: ${item.path}…`);
    const canvas = await rasterizeSvg(item.svg, plan.pxW, plan.pxH);
    const pngBytes = await new Promise((res, rej) => {
      canvas.toBlob(async blob => {
        if (!blob) return rej(new Error("Canvas tainted by external image"));
        res(new Uint8Array(await blob.arrayBuffer()));
      }, "image/png");
    });
    zipEntries.push({ name: item.path, data: pngBytes });
  }
  const zipBlob = buildZipBlob(zipEntries);
  triggerDownload(zipBlob, filename);
  if (onStatus) {
    const bleedNote = plan.bleedMm > 0 ? ` with +${plan.bleedMm} mm bleed` : "";
    onStatus(`Downloaded ${filename} (${zipEntries.length} PNGs @ ${plan.pxW}×${plan.pxH} px${bleedNote}).`);
  }
  return plan;
}

export function buildProjectPayload(settings, cards, count, meta = {}) {
  const payload = {
    version: 1,
    ...(meta?.name ? { name: String(meta.name).trim() } : {}),
    ...(meta?.savedAt ? { savedAt: String(meta.savedAt) } : {}),
    settings,
    cards: cards.slice(0, count).map(c => {
      const r = {
        name: c.title,
        year: c.year,
        genre: c.genre,
        place: c.loc,
        abbreviation: c.code || abbr(c.kind === "album" ? (c.loc || c.title) : c.title),
        accent: hslToHex(c)
      };
      if (c.kind === "ticket" || c.kind === "album" || c.kind === "visiting" || c.kind === "memory") r.kind = c.kind;
      if (c.notes !== undefined && String(c.notes).trim()) r.notes = String(c.notes);
      if (c.printMemoryNote !== undefined) r.printMemoryNote = Boolean(c.printMemoryNote);
      if (c.role) r.role = c.role;
      if (c.company) r.company = c.company;
      if (c.phone) r.phone = c.phone;
      if (c.email) r.email = c.email;
      if (c.website) r.website = c.website;
      if (c.address) r.address = c.address;
      if (c.qrText) r.qrText = c.qrText;
      if (c.img || c.imgUrl) {
        r.photo = c.img || c.imgUrl;
        if (c.imgUrl && r.photo !== c.imgUrl) r.photoUrl = c.imgUrl;
        if (c.zm && c.zm !== 1) r.photoZoom = +c.zm.toFixed(2);
        if (c.px) r.photoX = Math.round(c.px);
        if (c.py) r.photoY = Math.round(c.py);
      }
      if (c.theme) r.theme = c.theme;
      if (c.palette && typeof c.palette === "object") r.palette = c.palette;
      if (c.tape) r.tape = c.tape;
      if (c.sk) r.stampShape = c.sk;
      if (c.stx) r.stampText = c.stx;
      if (c.stampStyle && typeof c.stampStyle === "object") r.stampStyle = c.stampStyle;
      if (c.stampColor) r.stampColor = c.stampColor;
      if (c.stampAuto !== undefined) r.stampAuto = Boolean(c.stampAuto);
      if (c.stampSize !== undefined) r.stampSize = c.stampSize;
      if (c.stampWear !== undefined) r.stampWear = c.stampWear;
      if (c.border && typeof c.border === "object") r.border = c.border;
      if (c.stampPos && typeof c.stampPos === "object") r.stampPos = c.stampPos;
      if (c.stamp2Pos && typeof c.stamp2Pos === "object") r.stamp2Pos = c.stamp2Pos;
      if (Array.isArray(c.photoMounts) && c.photoMounts.length) r.photoMounts = c.photoMounts;
      if (c.titleFont) r.titleFont = c.titleFont;
      if (c.titleScale !== undefined) r.titleScale = c.titleScale;
      if (c.subFont) r.subFont = c.subFont;
      if (c.subScale !== undefined) r.subScale = c.subScale;
      if (c.centerTitle !== undefined) r.centerTitle = Boolean(c.centerTitle);
      if (c.yearBadge !== undefined) r.yearBadge = c.yearBadge;
      if (c.yearBadgeWashed !== undefined) r.yearBadgeWashed = Boolean(c.yearBadgeWashed);
      if (c.tearStyle !== undefined) r.tearStyle = c.tearStyle;
      if (c.tearNotches !== undefined) r.tearNotches = Boolean(c.tearNotches);
      if (c.doors !== undefined) r.doors = c.doors;
      if (c.side !== undefined) r.side = c.side;
      if (c.leftMargin !== undefined) r.leftMargin = c.leftMargin;
      if (c.admitText !== undefined) r.admitText = c.admitText;
      if (c.passText !== undefined) r.passText = c.passText;
      if (c.stampYear !== undefined) r.stampYear = c.stampYear;
      if (c.stamp2 !== undefined) r.stamp2 = c.stamp2;
      if (Array.isArray(c.extraStamps) && c.extraStamps.length) r.extraStamps = c.extraStamps;
      if (c.nfc !== undefined) r.nfc = Boolean(c.nfc);
      if (c.nfcStyle) r.nfcStyle = c.nfcStyle;
      if (c.nfcScale !== undefined) r.nfcScale = c.nfcScale;
      if (c.punchHole !== undefined) r.punchHole = Boolean(c.punchHole);
      if (c.vcBadge) r.vcBadge = c.vcBadge;
      if (c.grain !== undefined) r.grain = c.grain;
      if (c.edgeWear !== undefined) r.edgeWear = c.edgeWear;
      if (c.scuffs !== undefined) r.scuffs = c.scuffs;
      if (c.scuffRotation !== undefined) r.scuffRotation = c.scuffRotation;
      if (c.paperPattern) r.paperPattern = c.paperPattern;
      if (c.paperPatternOpacity !== undefined) r.paperPatternOpacity = c.paperPatternOpacity;
      if (c.paperPatternScale !== undefined) r.paperPatternScale = c.paperPatternScale;
      if (c.paperPatternColorMode) r.paperPatternColorMode = c.paperPatternColorMode;
      if (c.paperPatternColor) r.paperPatternColor = c.paperPatternColor;
      if (c.paperPatternSeed !== undefined) r.paperPatternSeed = c.paperPatternSeed;
      const cleanBack = sanitizeCardBackOverrides(c.back);
      if (cleanBack) r.back = cleanBack;
      if (c.photoFilter !== undefined) r.photoFilter = c.photoFilter;
      if (c.halftone !== undefined) r.halftone = Boolean(c.halftone);
      if (c.gradMode) r.gradMode = c.gradMode;
      if (Array.isArray(c.gradStops) && c.gradStops.length >= 2) r.gradStops = c.gradStops;
      if (Array.isArray(c.gradStopOffsets) && c.gradStopOffsets.length >= 2) r.gradStopOffsets = c.gradStopOffsets;
      if (c.gradientAngle !== undefined) r.gradientAngle = c.gradientAngle;
      if (c.gradientSpread !== undefined) r.gradientSpread = c.gradientSpread;
      if (c.cornerHardware) r.cornerHardware = c.cornerHardware;
      if (c.locked) r.locked = true;
      return r;
    })
  };
  return payload;
}

export async function exportProjectJson(settings, cards, count, filename = "ticket-cards.json") {
  const payload = buildProjectPayload(settings, cards, count);
  const embedding = await embedRemotePhotos(payload, cards, count);
  const json = serializeJsonWithinLimit(payload);
  triggerDownload(new Blob([json], { type: "application/json" }), filename);
  return embedding;
}
