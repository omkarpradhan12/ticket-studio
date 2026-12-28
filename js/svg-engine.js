// Core SVG Card, Stamp, Frame, Texture, Cut-Template & Cutter Renderer
import { THEMES, TF, lum, hslLum, mix } from "./themes.js?v=phase12c-fix3";
import { hsl } from "./image-utils.js?v=phase12c-fix3";
import { hasBorderOverrides, renderBorder, resolveBorderConfig } from "./borders.mjs?v=phase12c-fix3";
import { normalizeCornerHardware, renderCornerHardware } from "./corners.mjs?v=phase12c-fix3";
import { SKINDS, STAMPS, renderStampMarkup, resolveStampStyle, resolveStampTransform, sanitizeExtraStamps } from "./stamps.mjs?v=phase12c-fix3";
import { renderQrSvgMarkup } from "./qr.mjs?v=phase12c-fix3";
import { SIZES, isVisitingSize } from "./card-sizes.mjs?v=phase12c-fix3";
import { renderGradientDefinition, renderGradientWaveOverlay } from "./gradient-renderer.mjs?v=phase12c-fix3";
import { PAPER_PATTERNS, isIntermittentPattern, renderIntermittentPatternMarkup, renderPaperPatternMarkup, renderRainbowGradientDef } from "./paper-patterns.mjs?v=phase12c-fix3";

export { SKINDS, STAMPS };
export { SIZES, isVisitingSize };
export { PAPER_PATTERNS };

export const CW = 170;
const VALID_PAPER_PATTERNS = new Set(PAPER_PATTERNS.map(p => p.id));

function renderTiledPatternParts({
  patternId,
  patId,
  rbId,
  maskId,
  x = 0,
  y = 0,
  width,
  height,
  strokeCol = "#261b12",
  strokeScale = 1,
  patternScale = 1,
  opacity = ".65",
  isRainbow = false,
  pointerNone = false
}) {
  const ptr = pointerNone ? ' pointer-events="none"' : "";
  if (isRainbow) {
    const rbDef = renderRainbowGradientDef(rbId, width, height, x, y);
    const patDef = renderPaperPatternMarkup(patternId, patId, "#ffffff", strokeScale, patternScale);
    const maskDef = `<mask id="${maskId}"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${patId})"/></mask>`;
    return {
      def: `${rbDef}${patDef}${maskDef}`,
      overlay: `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${rbId})" mask="url(#${maskId})" opacity="${opacity}"${ptr}/>`
    };
  }
  return {
    def: renderPaperPatternMarkup(patternId, patId, strokeCol, strokeScale, patternScale),
    overlay: `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${patId})" opacity="${opacity}"${ptr}/>`
  };
}

export function renderPaperPatternSwatchSvg(patternId, theme = {}, scope = "sw", explicitColor = "") {
  const bg = theme.bg || "#f2eadb";
  const isDark = lum(bg) < 0.45;
  const isRainbow = String(explicitColor || "").trim().toLowerCase() === "rainbow";
  const pid = `pp-${scope}-${patternId}-${isDark ? "d" : "l"}`;
  const rbId = `${pid}-rb`;
  const rbDef = isRainbow ? renderRainbowGradientDef(rbId, 48, 34, 0, 0) : "";
  const strokeCol = isRainbow
    ? `url(#${rbId})`
    : (HEX6_RE.test(String(explicitColor || "").trim())
      ? String(explicitColor).trim().toLowerCase()
      : (isDark ? "#ffffff" : "#261b12"));
  if (patternId === "none" || !VALID_PAPER_PATTERNS.has(patternId)) {
    return `<svg viewBox="0 0 48 34" width="60" height="42" aria-hidden="true">${rbDef ? `<defs>${rbDef}</defs>` : ""}<rect width="48" height="34" rx="3" fill="${bg}"/><path d="M12 25L36 9" stroke="${strokeCol}" stroke-opacity=".45" stroke-width="1.4" stroke-dasharray="3 2.5"/></svg>`;
  }
  if (isIntermittentPattern(patternId)) {
    const scatter = renderIntermittentPatternMarkup(patternId, { width: 48, height: 34, strokeColor: strokeCol, strokeScale: 1.35, rainbow: isRainbow, swatch: true });
    return `<svg viewBox="0 0 48 34" width="60" height="42" aria-hidden="true"><rect width="48" height="34" rx="3" fill="${bg}"/><g opacity=".65">${scatter}</g></svg>`;
  }
  const tiled = renderTiledPatternParts({
    patternId,
    patId: pid,
    rbId,
    maskId: `${pid}-m`,
    width: 48,
    height: 34,
    strokeCol,
    strokeScale: 1.5,
    patternScale: 1,
    opacity: ".65",
    isRainbow
  });
  return `<svg viewBox="0 0 48 34" width="60" height="42" aria-hidden="true"><defs>${tiled.def}</defs><rect width="48" height="34" rx="3" fill="${bg}"/>${tiled.overlay}</svg>`;
}

export function resolvePatternStrokeColor({ mode = "auto", customColor = "", bgHex = "#f2eadb", accent = "" }) {
  if (mode === "rainbow") return "rainbow";
  if (mode === "custom" && HEX6_RE.test(String(customColor || "").trim())) {
    return String(customColor).trim().toLowerCase();
  }
  if (mode === "accent" && HEX6_RE.test(String(accent || "").trim())) {
    return String(accent).trim().toLowerCase();
  }
  return lum(bgHex) < 0.45 ? "#ffffff" : "#261b12";
}

function renderPaperPatternBg({
  uid, CW, CH, bl = 0, bgHex = "#f2eadb",
  paperPattern = "none", paperPatternOpacity = 24, paperPatternScale = 100,
  paperPatternColorMode = "auto", paperPatternColor = "", accent = "",
  paperPatternSeed = 101
}) {
  const pat = VALID_PAPER_PATTERNS.has(paperPattern) ? paperPattern : "none";
  const patOp = Math.max(0, Math.min(100, Number(paperPatternOpacity ?? 24) || 0));
  if (pat === "none" || patOp <= 0) return { def: "", overlay: "" };
  const patScale = Math.max(0.5, Math.min(2.5, (Number(paperPatternScale) || 100) / 100));
  const isRainbow = paperPatternColorMode === "rainbow";
  const patCol = isRainbow
    ? "#ffffff"
    : resolvePatternStrokeColor({ mode: paperPatternColorMode, customColor: paperPatternColor, bgHex, accent });
  const bx = -bl, by = -bl, bw = CW + 2 * bl, bh = CH + 2 * bl;
  const opStr = (patOp / 100 * 0.42).toFixed(2);
  if (isIntermittentPattern(pat)) {
    const scattered = renderIntermittentPatternMarkup(pat, {
      xOffset: bx,
      yOffset: by,
      width: bw,
      height: bh,
      strokeColor: patCol,
      strokeScale: 1,
      patternScale: patScale,
      seed: paperPatternSeed,
      rainbow: isRainbow
    });
    return {
      def: "",
      overlay: `<g opacity="${opStr}" pointer-events="none">${scattered}</g>`
    };
  }
  return renderTiledPatternParts({
    patternId: pat,
    patId: `ppat${uid}`,
    rbId: `pprb${uid}`,
    maskId: `ppm${uid}`,
    x: bx,
    y: by,
    width: bw,
    height: bh,
    strokeCol: patCol,
    strokeScale: 1,
    patternScale: patScale,
    opacity: opStr,
    isRainbow,
    pointerNone: true
  });
}

function renderPaperSurfaceFx({ uid, CW, CH, bgHex = "#f2eadb", grain = 0, edgeWear = 0, scuffs = 0, scuffRotation = 0, seedBase = 5 }) {
  if (!grain && !edgeWear && !scuffs) return "";

  const dkp = lum(bgHex) < 0.45;
  const tcol = dkp ? "#fff" : "#3a2a18";
  const tr = dkp ? 1 : 0.15, tg = dkp ? 1 : 0.1, tb = dkp ? 1 : 0.05;
  let texDefs = "";
  if (grain) texDefs += `<filter id="gr${uid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seedBase}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 ${tr} 0 0 0 0 ${tg} 0 0 0 0 ${tb} 1.6 0 0 0 -.45"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
  if (scuffs) texDefs += `<filter id="sc${uid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .7" numOctaves="2" seed="${seedBase + 4}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 ${tr} 0 0 0 0 ${tg} 0 0 0 0 ${tb} 7 0 0 0 -4.1"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
  if (edgeWear) texDefs += `<filter id="ew${uid}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>`;

  return `<g clip-path="url(#ck${uid})" pointer-events="none">${texDefs ? `<defs>${texDefs}</defs>` : ""}${grain ? `<rect width="${CW}" height="${CH}" fill="#000" filter="url(#gr${uid})" opacity="${(grain / 100 * 0.55).toFixed(2)}"/>` : ""}${edgeWear ? `<rect width="${CW}" height="${CH}" fill="none" stroke="${tcol}" stroke-width="12" filter="url(#ew${uid})" opacity="${(edgeWear / 100 * 0.55).toFixed(2)}"/>` : ""}${scuffs ? `<g transform="rotate(${scuffRotation} ${CW / 2} ${CH / 2})"><rect x="-60" y="-60" width="${CW + 120}" height="${CH + 120}" fill="#000" filter="url(#sc${uid})" opacity="${(scuffs / 100 * 0.7).toFixed(2)}"/></g>` : ""}</g>`;
}
export const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const U = t => esc(String(t).toUpperCase());
export const abbr = t => String(t || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase();
export const hueOf = t => [...String(t)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
export const fit = (t, max, w, k = 0.64) => Math.max(3.4, Math.min(max, w / (Math.max(t.length, 1) * k))).toFixed(1);
export const displayText = (t, n) => {
  t = String(t || "");
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
};

function wrapNoteLines(rawText, maxChars = 28, maxLines = 8) {
  const normalized = String(rawText || "").replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];
  const paragraphs = normalized.split("\n");
  const lines = [];
  let truncated = false;
  for (let p = 0; p < paragraphs.length; p++) {
    const words = paragraphs[p].trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      if (lines.length && lines.length < maxLines) lines.push("");
      continue;
    }
    let current = "";
    for (let w = 0; w < words.length; w++) {
      let word = words[w];
      if (word.length > maxChars) {
        word = word.slice(0, Math.max(1, maxChars - 1)) + "…";
      }
      const next = current ? `${current} ${word}` : word;
      if (next.length <= maxChars) {
        current = next;
      } else {
        if (lines.length >= maxLines - 1) {
          lines.push(current);
          truncated = true;
          break;
        }
        if (current) lines.push(current);
        current = word;
      }
    }
    if (truncated) break;
    if (current) {
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
      lines.push(current);
    }
  }
  if (truncated && lines.length) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = last.endsWith("…")
      ? last
      : `${last.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
  }
  return lines.slice(0, maxLines);
}

function wrapToTwoLines(clean, maxChars) {
  const words = clean.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  const pushWord = word => {
    if (!current) current = word;
    else if ((current + " " + word).length <= maxChars) current += " " + word;
    else {
      lines.push(current);
      current = word;
    }
  };
  words.forEach(word => {
    if (word.length <= maxChars) {
      pushWord(word);
      return;
    }
    if (current) {
      lines.push(current);
      current = "";
    }
    for (let index = 0; index < word.length; index += maxChars) {
      const chunk = word.slice(index, index + maxChars);
      if (index + maxChars < word.length) lines.push(chunk);
      else current = chunk;
    }
  });
  if (current) lines.push(current);
  return { lines, wrapped: lines.length > 1, twoLines: lines.length > 1 ? lines.slice(0, 2) : lines };
}

export function titleLayout(title, font, maxWidth = 136, scale = 1) {
  const clean = String(title || "Add name");
  const requestedScale = Number(scale);
  const boundedScale = Number.isFinite(requestedScale) ? Math.max(0.7, Math.min(1, requestedScale)) : 1;
  const scaledFont = { ...font, s: font.s * boundedScale };
  const singleSize = Number(fit(clean, scaledFont.s, maxWidth, scaledFont.k));
  if (singleSize >= scaledFont.s - 0.05) return { lines: [clean], size: singleSize, wrapped: false };

  const maxChars = Math.max(4, Math.floor(maxWidth / (scaledFont.s * scaledFont.k)));
  const { twoLines, wrapped } = wrapToTwoLines(clean, maxChars);
  const size = Math.max(3.4, Math.min(scaledFont.s,
    ...twoLines.map(line => Number(fit(line, scaledFont.s, maxWidth, scaledFont.k)))
  ));
  return { lines: twoLines, size, wrapped };
}

export function separateSubtitleLinesLayout(line1, line2, maxSize = 5.8, maxWidth = 96, k = 0.64) {
  const lines = [String(line1 || "").trim(), String(line2 || "").trim()].filter(Boolean);
  if (!lines.length) return { lines: [""], size: maxSize, wrapped: false };
  const size = Math.max(3.6, Math.min(maxSize, ...lines.map(l => Number(fit(l, maxSize, maxWidth, k)))));
  return { lines, size, wrapped: lines.length > 1 };
}

export function subtitleLayout(text, maxSize = 5.8, maxWidth = 96, k = 0.64) {
  const clean = String(text || "").trim();
  if (!clean) return { lines: [""], size: maxSize, wrapped: false };
  const singleSize = Number(fit(clean, maxSize, maxWidth, k));
  if (singleSize >= maxSize - 0.35) return { lines: [clean], size: singleSize, wrapped: false };

  const targetSize = Math.max(4.6, maxSize - 0.6);
  const maxChars = Math.max(10, Math.floor(maxWidth / (targetSize * k)));

  const { lines, twoLines, wrapped } = wrapToTwoLines(clean, maxChars);
  // If remainder truncated beyond 2 lines at targetChars, relax per-line char capacity evenly across 2 lines
  if (lines.length > 2) {
    const evenMax = Math.max(maxChars, Math.ceil(clean.length / 2) + 2);
    const balanced = wrapToTwoLines(clean, evenMax);
    const chosen = balanced.lines.length <= 2 ? balanced.twoLines : [clean.slice(0, Math.ceil(clean.length / 2)).trim(), clean.slice(Math.ceil(clean.length / 2)).trim()];
    const size = Math.max(3.6, Math.min(maxSize, ...chosen.map(l => Number(fit(l, maxSize, maxWidth, k)))));
    return { lines: chosen, size, wrapped: true };
  }
  const size = Math.max(3.6, Math.min(maxSize, ...twoLines.map(l => Number(fit(l, maxSize, maxWidth, k)))));
  return { lines: twoLines, size, wrapped };
}

const FT = 'font-family="Montserrat,Arial,sans-serif"';

export function computeLayout(paperVal = "a4", csizeVal = "ticket", orientation = "landscape") {
  const isLetter = paperVal === "letter";
  const P = isLetter ? [612, 792] : [595.276, 841.89];
  const W = P[0], H = P[1];
  const S = SIZES[csizeVal] || SIZES.ticket;
  const isVisiting = isVisitingSize(csizeVal);
  if (!isVisiting) {
    const K = S[0] * 2.83465 / CW;
    const CH = Math.max(204, Math.min(309, Math.round(S[1] * 2.83465 / K * 10) / 10));
    const CWp = CW * K, CHp = CH * K;
    const GX = 22, GY = 20;
    const COLS = Math.max(1, Math.floor((W - 28 + GX) / (CWp + GX)));
    const ROWS = Math.max(1, Math.floor((H - 28 + GY) / (CHp + GY)));
    const PER = COLS * ROWS;
    const MX = (W - COLS * CWp - (COLS - 1) * GX) / 2;
    const MY = (H - ROWS * CHp - (ROWS - 1) * GY) / 2;
    return { W, H, K, CH, CWp, CHp, GX, GY, COLS, ROWS, PER, MX, MY, isLetter, isVisiting: false, orientation: "portrait", physW: S[0], physH: S[1] };
  }

  const isPortrait = orientation === "portrait";
  const physW = isPortrait ? Math.min(S[0], S[1]) : Math.max(S[0], S[1]);
  const physH = isPortrait ? Math.max(S[0], S[1]) : Math.min(S[0], S[1]);
  const K = physW * 2.83465 / CW;
  const CH = Math.round(physH * 2.83465 / K * 10) / 10;
  const CWp = CW * K, CHp = CH * K;
  const GX = 22;
  let GY = 20;
  const COLS = Math.max(1, Math.floor((W - 28 + GX) / (CWp + GX)));
  const ROWS = Math.max(1, Math.floor((H - 28 + GY) / (CHp + GY)));
  let MY = (H - ROWS * CHp - (ROWS - 1) * GY) / 2;
  // Ensure 3 mm bleed + outer crop ticks clear top/bottom edges on dense portrait sheets (e.g. 55x85 US Letter)
  if (ROWS > 1 && MY < 16.5) {
    GY = 17.6;
    MY = (H - ROWS * CHp - (ROWS - 1) * GY) / 2;
  }
  const PER = COLS * ROWS;
  const MX = (W - COLS * CWp - (COLS - 1) * GX) / 2;

  return {
    W, H, K, CH, CWp, CHp, GX, GY, COLS, ROWS, PER, MX, MY, isLetter,
    isVisiting: true,
    orientation: isPortrait ? "portrait" : "landscape",
    physW,
    physH
  };
}

export function computeSquareCoreMetrics(CH = 239, lockTicketRatio = false, isVisiting = false) {
  const useSquareCore = Boolean(lockTicketRatio) && !isVisiting && CH > 239;
  if (!useSquareCore) {
    const D = CH - 239;
    return {
      useSquareCore: false,
      D,
      photoYOff: 0,
      footerY: D,
      footerScale: 1,
      headerY: 11.5,
      stampYOff: 0,
      coreH: CH
    };
  }
  const extra = CH - 239;
  // Keep header pinned to top border, square photo balanced in upper zone (tape clears ADMIT ONE),
  // and distribute remaining height gently across footer spacing with zero dead slabs or text distortion.
  const photoYOff = Number((extra * 0.28).toFixed(2));
  const footerY = Number((extra * 0.62).toFixed(2));
  const footerScale = Number(((CH - (161 + footerY)) / (239 - 161)).toFixed(4));
  return {
    useSquareCore: true,
    D: 0,
    photoYOff,
    footerY,
    footerScale,
    headerY: 11.5,
    stampYOff: photoYOff,
    coreH: 239
  };
}

export function getCardPhotoRect({ isPolaroid = false, isVisiting = false, orientation = "landscape", CH = 239, lockTicketRatio = false } = {}) {
  if (isVisiting) {
    if (orientation === "portrait") return { PX: 35, PY: 18, PS: 100, PH: 100 };
    return { PX: 10, PY: 11, PS: 38, PH: 38 };
  }
  const { useSquareCore, D, photoYOff } = computeSquareCoreMetrics(CH, lockTicketRatio, isVisiting);
  const photoD = useSquareCore ? 0 : D;
  if (isPolaroid) return { PX: 12, PY: Number((13 + photoYOff).toFixed(2)), PS: 146, PH: 146 + photoD };
  return { PX: 17, PY: Number((16 + photoYOff).toFixed(2)), PS: 136, PH: 136 + photoD };
}

export function fitBox(c, CH = 239, PS = 136, PH = 136 + CH - 239) {
  if (!c.iw || !c.ih) return null;
  const k = Math.max(PS / c.iw, PH / c.ih) * (c.zm || 1);
  const w = c.iw * k, h = c.ih * k;
  return { w, h, mx: (w - PS) / 2, my: (h - PH) / 2 };
}

const inkFilter = (id, seed, wear) => {
  if (wear <= 0) return "";
  return `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="${seed}" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="r"/><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${seed + 8}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 3.4 0 0 0 -${(0.15 + wear / 100 * 1.1).toFixed(2)}" result="g"/><feComposite in="r" in2="g" operator="in"/></filter>`;
};

function tape(x, y, r, sd, T) {
  let q = ((sd + 3) * 7919) % 233280;
  const R = () => (q = (q * 9301 + 49297) % 233280) / 233280;
  const L = 13 + R() * 2.5, E = 13 + R() * 2.5, h = 4.6, n = 11, P = [];
  for (let k = 0; k <= 3; k++) P.push([-L + (L + E) * k / 3, -h + (R() - 0.5) * 0.5]);
  for (let k = 1; k < n; k++) P.push([E + (k % 2 ? -(0.8 + R() * 1.9) : (0.3 + R() * 1.1)), -h + 2 * h * k / n + (R() - 0.5) * 0.5]);
  for (let k = 3; k >= 0; k--) P.push([-L + (L + E) * k / 3, h + (R() - 0.5) * 0.5]);
  for (let k = n - 1; k > 0; k--) P.push([-L + (k % 2 ? (0.8 + R() * 1.9) : -(0.3 + R() * 1.1)), -h + 2 * h * k / n + (R() - 0.5) * 0.5]);
  const pts = P.map(v => v[0].toFixed(2) + "," + v[1].toFixed(2)).join(" ");
  return `<g transform="translate(${x} ${y}) rotate(${r})"><polygon points="${pts}" fill="${T.tape}" fill-opacity=".86" stroke="${T.te}" stroke-width=".3" stroke-opacity=".7" stroke-linejoin="round"/><path d="M${(-L + 3).toFixed(1)} -1.4H${(E - 3).toFixed(1)}" stroke="#fff" stroke-opacity=".2" stroke-width="1.3" stroke-linecap="round"/><path d="M${(-L + 4).toFixed(1)} 1.8h5M${(E - 9).toFixed(1)} 2.4h4" stroke="${T.te}" stroke-opacity=".35" stroke-width=".3"/></g>`;
}

function renderGradDef(T, i, CH, angle, spread, hue, sat, explicitEnd, isCustomSat, gradMode = "", customStops = null, customOffsets = null, width = CW) {
  return renderGradientDefinition(T, i, CH, angle, spread, hue, sat, explicitEnd, isCustomSat, gradMode, customStops, customOffsets, width, { hsl, lum, mix });
}

function renderWaveOverlay(T, gradMode, CH, bl, accent, width = CW) {
  return renderGradientWaveOverlay(T, gradMode, CH, bl, accent, width);
}

export function renderBoxPanelGradient({ id, width, height, mode, angle, spread, startColor, endColor }) {
  const gradientMode = mode === "linear" ? "" : mode;
  const theme = {
    grad: 1,
    gradType: gradientMode,
    gradStops: [startColor, endColor],
    gs: startColor,
    gl: 0.5,
    fixed: endColor
  };
  return {
    id: `bgg${id}`,
    definition: renderGradDef(theme, id, height, angle, spread, 35, 0.72, endColor, true, gradientMode, [startColor, endColor], null, width),
    wave: renderWaveOverlay(theme, gradientMode, height, 0, endColor, width)
  };
}

function mount(tt, PX, PY, PS, PB, odd, i, A, T) {
  if (Array.isArray(T.mounts)) {
    return T.mounts.slice(0, 2).map((mountType, mountIndex) =>
      mountSingle(mountType, PX, PY, PS, PB, odd ^ (mountIndex === 1), i + mountIndex * 11, A, T)
    ).join("");
  }
  return mountSingle(tt, PX, PY, PS, PB, odd, i, A, T);
}

function mountSingle(tt, PX, PY, PS, PB, odd, i, A, T) {
  if (tt === 3) return "";
  if (tt === 1) {
    return [[PX + 5, PY + 5], [PX + PS - 5, PY + 5]].map(([a, b]) =>
      `<g><circle cx="${a + 0.6}" cy="${b + 1}" r="3.4" fill="#000" opacity=".3"/><circle cx="${a}" cy="${b}" r="3.4" fill="${A}" stroke="#000" stroke-opacity=".35" stroke-width=".4"/><circle cx="${a - 0.8}" cy="${b - 0.9}" r="1.1" fill="#fff" opacity=".6"/></g>`
    ).join("");
  }
  if (tt === 2) {
    return [[PX, PY, 1, 1], [PX + PS, PY, -1, 1], [PX, PB, 1, -1], [PX + PS, PB, -1, -1]].map(([a, b, dx, dy]) =>
      `<path d="M${a} ${b}h${dx * 14}l${-dx * 14} ${dy * 14}z" fill="${T.tape}" stroke="${T.te}" stroke-width=".4"/>`
    ).join("");
  }
  if (tt === 4) {
    const strips = odd ? [[PX + PS - 2, PY + 2, 34], [PX + 2, PB - 2, 34]] : [[PX + 2, PY + 2, -34], [PX + PS - 2, PB - 2, -34]];
    return strips.map(([wx, wy, wr]) =>
      `<g transform="translate(${wx} ${wy}) rotate(${wr})"><rect x="-12" y="-3.8" width="24" height="7.6" rx=".6" fill="${T.tape}" fill-opacity=".75" stroke="${T.te}" stroke-width=".3"/><path d="M-9 -3.8L-6 3.8M-3 -3.8L0 3.8M3 -3.8L6 3.8M9 -3.8L11.5 2.4" stroke="${A}" stroke-width="1.3" stroke-opacity=".55"/></g>`
    ).join("");
  }
  if (tt === 5) {
    return [[PX + 4.5, PY + 4.5], [PX + PS - 4.5, PY + 4.5], [PX + 4.5, PB - 4.5], [PX + PS - 4.5, PB - 4.5]].map(([bx, by], k) =>
      `<g transform="translate(${bx} ${by}) rotate(${(i * 37 + k * 53) % 180})"><circle cx=".3" cy=".5" r="2.6" fill="#000" opacity=".28"/><circle r="2.6" fill="${T.mt}" stroke="${T.dk}" stroke-width=".35"/><circle r="1.8" fill="none" stroke="${T.hi}" stroke-width=".3" opacity=".75"/><path d="M-1.5 0H1.5" stroke="${T.dk}" stroke-width=".45"/></g>`
    ).join("");
  }
  if (tt === 6) {
    const cx = odd ? PX + PS - 22 : PX + 22;
    return `<g transform="translate(${cx} ${PY})"><path d="M-3 12V-2.5A3.2 3.2 0 0 1 3.4-2.5V14.5A2.2 2.2 0 0 1-1 14.5V1.5A1.2 1.2 0 0 1 1.4 1.5V11" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.4" stroke-linecap="round" transform="translate(.6 .8)"/><path d="M-3 12V-2.5A3.2 3.2 0 0 1 3.4-2.5V14.5A2.2 2.2 0 0 1-1 14.5V1.5A1.2 1.2 0 0 1 1.4 1.5V11" fill="none" stroke="${T.hi}" stroke-width="1.15" stroke-linecap="round"/><path d="M-3 12V-2.5A3.2 3.2 0 0 1 3.4-2.5V14.5" fill="none" stroke="${T.mt}" stroke-width=".45" stroke-linecap="round"/></g>`;
  }
  if (tt === 7) {
    return [[PX + 9, PY + 5, -35], [PX + PS - 9, PY + 5, 35]].map(([sx, sy, sr]) =>
      `<g transform="translate(${sx} ${sy}) rotate(${sr})"><circle cx="-4.2" cy=".4" r=".7" fill="#000" opacity=".4"/><circle cx="4.2" cy=".4" r=".7" fill="#000" opacity=".4"/><path d="M-4.2 .4H4.2" stroke="#000" stroke-opacity=".35" stroke-width="1.1" stroke-linecap="round" transform="translate(.4 .6)"/><path d="M-4.2 0H4.2" stroke="${T.hi}" stroke-width="1.05" stroke-linecap="round"/><path d="M-3.4 -.2H3.4" stroke="#fff" stroke-opacity=".5" stroke-width=".35" stroke-linecap="round"/></g>`
    ).join("");
  }
  if (tt === 8) {
    const wx = odd ? PX + 11 : PX + PS - 11, wy = PB - 10;
    return `<g transform="translate(${wx} ${wy})"><circle cx=".8" cy="1" r="6.8" fill="#000" opacity=".28"/><path d="M0 -7.2Q4.2 -7.4 6.5 -3.6Q7.8 .5 5.4 4.8Q2 7.5 -2.8 6.4Q-7 4.4 -6.8 -0.6Q-6.2 -5.8 0 -7.2Z" fill="${A}" stroke="#000" stroke-opacity=".35" stroke-width=".45"/><circle r="4.5" fill="none" stroke="#000" stroke-opacity=".28" stroke-width=".55"/><circle r="4.1" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width=".35"/></g>`;
  }
  return odd
    ? tape(PX + PS - 2, PY + 2, 35, i * 2, T) + tape(PX + 2, PB - 2, 35, i * 2 + 1, T)
    : tape(PX + 2, PY + 2, -35, i * 2, T) + tape(PX + PS - 2, PB - 2, -35, i * 2 + 1, T);
}

const HEX6_RE = /^#[\da-f]{6}$/i;

export function resolveCardRenderOptions(c0 = {}, cfg = {}) {
  // Card override wins over page theme (cfg.themeForce), which wins over sheet theme (cfg.style)
  const rawTheme = cfg.themeObj
    || (c0.theme && THEMES[c0.theme])
    || (cfg.themeForce && THEMES[cfg.themeForce])
    || THEMES[cfg.style]
    || THEMES.cream;
  const qc = !c0.theme && !cfg.themeForce && cfg.quickColors && typeof cfg.quickColors === "object"
    ? cfg.quickColors
    : null;
  let baseTheme = rawTheme;
  if (qc) {
    const qcStops = Array.isArray(qc.gradStops)
      ? qc.gradStops.map(s => String(s || "").trim().toLowerCase()).filter(s => HEX6_RE.test(s)).slice(0, 4)
      : null;
    baseTheme = { ...rawTheme };
    if (HEX6_RE.test(String(qc.bg || "").trim())) {
      baseTheme.bg = String(qc.bg).trim().toLowerCase();
      baseTheme.ph = mix(baseTheme.bg, baseTheme.ink, 0.12);
      if (baseTheme.grad && !qcStops) {
        baseTheme.gs = baseTheme.bg;
        if (Array.isArray(baseTheme.gradStops)) {
          baseTheme.gradStops = [baseTheme.bg, ...baseTheme.gradStops.slice(1)];
        }
      }
    }
    if (HEX6_RE.test(String(qc.ink || "").trim())) {
      baseTheme.ink = String(qc.ink).trim().toLowerCase();
      baseTheme.mute = mix(baseTheme.ink, baseTheme.bg, 0.25);
      baseTheme.hi = mix(baseTheme.ink, "#ffffff", 0.4);
    }
    if (HEX6_RE.test(String(qc.tape || "").trim())) {
      baseTheme.tape = String(qc.tape).trim().toLowerCase();
      baseTheme.te = mix(baseTheme.tape, "#000000", 0.25);
    }
    if (qc.pa === true) {
      delete baseTheme.fixed;
      delete baseTheme.bt;
    } else if (HEX6_RE.test(String(qc.acc || "").trim())) {
      const qAcc = String(qc.acc).trim().toLowerCase();
      baseTheme.fixed = qAcc;
      baseTheme.bt = lum(qAcc) > 0.52 ? "#111" : "#fff";
    }
    if (qc.grad !== undefined) {
      baseTheme.grad = qc.grad ? 1 : 0;
      if (qc.grad && !baseTheme.gs) baseTheme.gs = baseTheme.bg || "#0b0b10";
      if (qc.grad && !baseTheme.gl) baseTheme.gl = lum(baseTheme.gs) < 0.45 ? 0.45 : 0.72;
    }
    if (qcStops && qcStops.length >= 2) {
      baseTheme.grad = 1;
      baseTheme.gradStops = qcStops;
      baseTheme.gs = qcStops[0];
      if (baseTheme.gradType !== "radial") {
        baseTheme.gradType = qcStops.length >= 4 ? "multi" : (qcStops.length === 3 ? "triple" : "");
      }
    }
  }
  const pal = c0.palette && typeof c0.palette === "object" ? c0.palette : null;
  const tapeHex = typeof c0.tape === "string" && HEX6_RE.test(c0.tape.trim()) ? c0.tape.trim().toLowerCase() : "";
  let theme = baseTheme;
  if (pal || tapeHex) {
    const accHex = HEX6_RE.test(String(pal?.acc || "").trim())
      ? String(pal.acc).trim().toLowerCase()
      : (HEX6_RE.test(String(pal?.fixed || "").trim()) ? String(pal.fixed).trim().toLowerCase() : baseTheme.fixed);
    theme = {
      ...baseTheme,
      ...(HEX6_RE.test(String(pal?.bg || "").trim()) ? { bg: String(pal.bg).trim().toLowerCase() } : {}),
      ...(HEX6_RE.test(String(pal?.ink || "").trim()) ? { ink: String(pal.ink).trim().toLowerCase() } : {}),
      ...(HEX6_RE.test(String(pal?.mute || "").trim()) ? { mute: String(pal.mute).trim().toLowerCase() } : {}),
      ...(HEX6_RE.test(String(pal?.ph || "").trim()) ? { ph: String(pal.ph).trim().toLowerCase() } : {}),
      ...(HEX6_RE.test(String(pal?.frame || "").trim()) ? { frame: String(pal.frame).trim().toLowerCase() } : {}),
      ...(HEX6_RE.test(String(pal?.bt || "").trim()) ? { bt: String(pal.bt).trim().toLowerCase() } : {}),
      ...(pal?.grad !== undefined ? { grad: pal.grad ? 1 : 0 } : {}),
      ...(HEX6_RE.test(String(pal?.gs || "").trim()) ? { gs: String(pal.gs).trim().toLowerCase() } : {}),
      ...(pal?.gl !== undefined && Number.isFinite(Number(pal.gl)) ? { gl: Number(pal.gl) } : {}),
      ...(accHex ? { fixed: accHex } : {}),
      ...(tapeHex ? { tape: tapeHex, te: mix(tapeHex, "#000000", 0.25) } : {})
    };
    if (pal?.bg && !pal?.ph) theme.ph = mix(theme.bg, theme.ink, 0.12);
    if ((pal?.acc || pal?.fixed) && !pal?.bt && theme.fixed) theme.bt = lum(theme.fixed) > 0.52 ? "#111" : "#fff";
  }

  const resolvedBorder = resolveBorderConfig(cfg, c0);
  const resolvedStampStyle = resolveStampStyle(cfg, c0);
  const design = {
    borderStyle: resolvedBorder.style,
    photoMounts: Array.isArray(c0.photoMounts) && c0.photoMounts.length
      ? c0.photoMounts.slice(0, 2)
      : (Array.isArray(cfg.photoMounts) ? cfg.photoMounts.slice(0, 2) : [0]),
    yearBadge: c0.yearBadge ?? cfg.yearBadge ?? 0,
    yearBadgeWashed: c0.yearBadgeWashed !== undefined ? Boolean(c0.yearBadgeWashed) : Boolean(cfg.yearBadgeWashed),
    tearStyle: c0.tearStyle ?? cfg.tearStyle ?? 0,
    tearNotches: c0.tearNotches !== undefined ? Boolean(c0.tearNotches) : cfg.tearNotches,
    centerTitle: c0.centerTitle !== undefined ? Boolean(c0.centerTitle) : Boolean(cfg.centerTitle),
    photoFilter: c0.photoFilter ?? cfg.photoFilter ?? 0,
    halftone: c0.halftone !== undefined ? Boolean(c0.halftone) : Boolean(cfg.halftone)
  };

  const titleFontKey = c0.titleFont || cfg.titleFont;
  const subFontKey = c0.subFont || cfg.subFont || "mont";
  const defaultFont = theme.polaroid ? TF.scrawl : (theme.min ? TF.mont : TF.pirata);
  const subScaleRaw = Number(c0.subScale ?? cfg.subScale ?? 100);
  const subScale = Number.isFinite(subScaleRaw)
    ? Math.max(0.65, Math.min(1.35, subScaleRaw > 3 ? subScaleRaw / 100 : subScaleRaw))
    : 1;
  const customStops = Array.isArray(c0.gradStops) && c0.gradStops.length >= 2
    ? c0.gradStops.map(s => String(s || "").trim().toLowerCase()).filter(s => HEX6_RE.test(s)).slice(0, 4)
    : (Array.isArray(cfg.quickColors?.gradStops) && cfg.quickColors.gradStops.length >= 2 ? cfg.quickColors.gradStops : null);
  const gradOffsetsRaw = Array.isArray(c0.gradStopOffsets) && c0.gradStopOffsets.length >= 2
    ? c0.gradStopOffsets
    : (Array.isArray(cfg.gradStopOffsets) && cfg.gradStopOffsets.length >= 2
      ? cfg.gradStopOffsets
      : (Array.isArray(theme?.gradStopOffsets) && theme.gradStopOffsets.length >= 2 ? theme.gradStopOffsets : null));
  return {
    theme,
    resolvedBorder,
    resolvedStampStyle,
    design,
    stampSize: c0.stampSize ?? cfg.stampSize ?? 100,
    stampAuto: c0.stampAuto !== undefined ? Boolean(c0.stampAuto) : Boolean(cfg.stampAuto),
    stampColor: HEX6_RE.test(String(c0.stampColor || "").trim()) ? String(c0.stampColor).trim().toLowerCase() : (cfg.stampColor || "#d9322f"),
    stampWear: c0.stampWear ?? c0.stampStyle?.wear ?? cfg.stampWear ?? 0,
    borderWear: c0.border?.wear !== undefined ? resolvedBorder.wear : (cfg.borderWear || 0),
    titleFont: TF[titleFontKey] || defaultFont,
    titleScale: c0.titleScale ?? cfg.titleScale ?? 0.85,
    subFont: TF[subFontKey] || { f: "Montserrat,Arial,sans-serif", w: 700, k: 0.64 },
    subScale,
    gradMode: String(c0.gradMode || cfg.gradMode || theme.gradType || ""),
    gradStops: customStops && customStops.length >= 2 ? customStops : null,
    gradStopOffsets: gradOffsetsRaw,
    gradientAngle: c0.gradientAngle ?? cfg.gradientAngle ?? 180,
    gradientSpread: c0.gradientSpread ?? cfg.gradientSpread ?? 32,
    gradEnd: HEX6_RE.test(String(pal?.gradEnd || "").trim()) ? String(pal.gradEnd).trim().toLowerCase() : "",
    grain: c0.grain ?? cfg.grain ?? 0,
    edgeWear: c0.edgeWear ?? cfg.edgeWear ?? 0,
    scuffs: c0.scuffs ?? cfg.scuffs ?? 0,
    scuffRotation: c0.scuffRotation !== undefined && c0.scuffRotation !== "" && Number.isFinite(Number(c0.scuffRotation))
      ? Number(c0.scuffRotation)
      : (cfg.scuffRotation !== undefined && cfg.scuffRotation !== "" && Number.isFinite(Number(cfg.scuffRotation)) ? Number(cfg.scuffRotation) : null),
    paperPattern: VALID_PAPER_PATTERNS.has(c0.paperPattern) ? c0.paperPattern : (VALID_PAPER_PATTERNS.has(cfg.paperPattern) ? cfg.paperPattern : "none"),
    paperPatternOpacity: c0.paperPatternOpacity ?? cfg.paperPatternOpacity ?? 24,
    paperPatternScale: Math.max(50, Math.min(250, Number(c0.paperPatternScale ?? cfg.paperPatternScale ?? 100) || 100)),
    paperPatternColorMode: ["auto", "accent", "custom", "rainbow"].includes(c0.paperPatternColorMode)
      ? c0.paperPatternColorMode
      : (["auto", "accent", "custom", "rainbow"].includes(cfg.paperPatternColorMode) ? cfg.paperPatternColorMode : "auto"),
    paperPatternColor: HEX6_RE.test(String(c0.paperPatternColor || "").trim())
      ? String(c0.paperPatternColor).trim().toLowerCase()
      : (HEX6_RE.test(String(cfg.paperPatternColor || "").trim()) ? String(cfg.paperPatternColor).trim().toLowerCase() : "#ff5a36"),
    paperPatternSeed: (Number.isFinite(Number(c0.paperPatternSeed)) && Number(c0.paperPatternSeed) > 0)
      ? Math.round(Number(c0.paperPatternSeed))
      : ((Number.isFinite(Number(cfg.paperPatternSeed)) && Number(cfg.paperPatternSeed) > 0) ? Math.round(Number(cfg.paperPatternSeed)) : 101),
    cornerHardware: normalizeCornerHardware(c0.cornerHardware || cfg.cornerHardware || "none", "none")
  };
}

export function renderNfcBadge({ CW, D = 0, accent, theme = {}, style = "", withYt = true, scale = 1, anchorY = null }) {
  const sc = Math.max(0.5, Math.min(2, Number(scale) || 1));
  const anchorX = CW - 20;
  const resolvedY = anchorY !== null ? anchorY : (209 + D);
  const scaleAttr = sc !== 1 ? ` scale(${sc.toFixed(2)})` : "";
  const mode = ["nfc", "ytmusic", "spotify", "applemusic"].includes(style)
    ? style
    : (withYt ? "ytmusic" : "nfc");

  // Open circular ring + 3 contactless wave arcs matching the NFC reference mark.
  // Outer ring R=8.0 centered at (0, 0); 3 waves centered at (-2.0, 0) sweeping +-44deg.
  const waveArcs = [
    "M-0.20 -1.74A2.5 2.5 0 0 1 -0.20 1.74",
    "M1.24 -3.13A4.5 4.5 0 0 1 1.24 3.13",
    "M2.68 -4.52A6.5 6.5 0 0 1 2.68 4.52"
  ].map(d => `<path d="${d}" fill="none" stroke="${accent}" stroke-width=".92" stroke-linecap="round"/>`).join("");

  const outerArc = mode === "nfc"
    ? "M-6.30 -4.93A8.0 8.0 0 1 1 -6.30 4.93"
    : "M-5.14 -6.13A8.0 8.0 0 1 1 -5.14 6.13";
  const ringMarkup = `<path d="${outerArc}" fill="none" stroke="${accent}" stroke-width=".96" stroke-linecap="round"/>${waveArcs}`;

  let leftMark = "";
  if (mode === "ytmusic") {
    leftMark = `<g transform="translate(-7.2 0)"><circle r="4.0" fill="${theme.nc || "#d9322f"}"/><circle r="2.82" fill="none" stroke="${theme.np || "#fff"}" stroke-width=".58"/><path d="M-.88 -1.42L1.52 0L-.88 1.42Z" fill="${theme.np || "#fff"}"/></g>`;
  } else if (mode === "spotify") {
    leftMark = `<g transform="translate(-7.2 0)"><circle r="4.0" fill="#1db954"/><path d="M-1.95 -1.08Q.1 -1.92 2.05 -.7" fill="none" stroke="#fff" stroke-width=".8" stroke-linecap="round"/><path d="M-1.62 .14Q.1 -.56 1.75 .44" fill="none" stroke="#fff" stroke-width=".68" stroke-linecap="round"/><path d="M-1.26 1.28Q.1 .72 1.42 1.5" fill="none" stroke="#fff" stroke-width=".58" stroke-linecap="round"/></g>`;
  } else if (mode === "applemusic") {
    leftMark = `<g transform="translate(-7.2 0)"><rect x="-3.9" y="-3.9" width="7.8" height="7.8" rx="1.9" fill="#fa243c"/><path d="M-.8 1.55V-1.5L1.82 -2.0V1.05" fill="none" stroke="#fff" stroke-width=".78" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="-1.38" cy="1.6" rx=".92" ry=".68" fill="#fff"/><ellipse cx="1.22" cy="1.1" rx=".92" ry=".68" fill="#fff"/></g>`;
  } else {
    leftMark = `<text x="-1.8" y="1.8" text-anchor="end" fill="${accent}" stroke="none" font-size="5.2" font-weight="800" letter-spacing=".22" ${FT}>NFC</text>`;
  }

  const cls = mode === "nfc" ? "nfc-only" : `nfc-${mode}`;
  return `<g class="nfc-badge ${cls}" transform="translate(${(anchorX - 8.0).toFixed(2)} ${resolvedY})${scaleAttr}">${ringMarkup}${leftMark}</g>`;
}

function cropMarksSvg({ CW, CH, bl, isVisiting = false, MX = 24, MY = 24 }) {
  const tick = isVisiting && Math.min(MX, MY) < 18
    ? Math.max(4, Math.floor(Math.min(MX, MY) - bl - 2))
    : 7;
  let mk = "";
  [[0, 0, -1, -1], [CW, 0, 1, -1], [0, CH, -1, 1], [CW, CH, 1, 1]].forEach(([mx, my, dx, dy]) => {
    const o = bl + 2;
    mk += `<path d="M${mx + dx * o} ${my}h${dx * tick}M${mx} ${my + dy * o}v${dy * tick}" stroke="#000" stroke-width=".4" fill="none"/>`;
  });
  return mk;
}

/**
 * Renders a single SVG <g> card element
 * @param {Object} c0 - Card data
 * @param {Number} i - Card index
 * @param {Object} cfg - Global rendering settings & layout
 */
export function resolveCardQrPlacement(c0 = {}, cfg = {}) {
  const qrText = String(c0?.qrText || "").trim();
  if (!qrText) return { qrText: "", side: "none" };
  const hasBacks = cfg.qrBackAllowed !== undefined ? Boolean(cfg.qrBackAllowed) : Boolean(cfg.cardBack);
  return { qrText, side: hasBacks ? "back" : "front" };
}

export function resolveCardKind(c0 = {}, cfg = {}) {
  const rawCard = String(c0?.kind || "").trim().toLowerCase();
  if (rawCard === "ticket" || rawCard === "album" || rawCard === "memory" || rawCard === "visiting") {
    return rawCard;
  }
  const rawSheet = String(cfg?.cardKind || "").trim().toLowerCase();
  if (rawSheet === "album" || rawSheet === "memory") return rawSheet;
  return "ticket";
}

export function renderCard(c0, i, cfg) {
  const { K = 1, CH = 239, COLS = 3, PER = 9, GX = 22, GY = 20, MX = 0, MY = 0, CWp = 170, CHp = 239, isVisiting = false, orientation = "landscape" } = cfg.lay || {};
  const c = {
    ...c0,
    title: c0.title || "Add name",
    genre: c0.genre || "Genre",
    loc: c0.loc || "Place",
    year: c0.year || "Year"
  };

  const li = i % PER, col = li % COLS, row = Math.floor(li / COLS);
  const x = cfg.one ? 0 : MX + col * (CWp + GX);
  const y = cfg.one ? 0 : MY + row * (CHp + GY);
  const bleedMm = Number.isFinite(Number(cfg.bleedMm)) ? Math.max(0, Math.min(6, Number(cfg.bleedMm))) : 3;
  const bl = cfg.allowSingleBleed
    ? (cfg.bleed ? (bleedMm * 2.83465 / K) : 0)
    : (cfg.one ? 0 : (cfg.bleed ? (bleedMm * 2.83465 / K) : 0));
  const metrics = computeSquareCoreMetrics(CH, cfg.lockTicketRatio, isVisiting);
  const { useSquareCore, photoYOff, footerY, footerScale, headerY, stampYOff, coreH } = metrics;
  const contentY = footerY;
  const fOff = rel => Number((161 + rel * footerScale).toFixed(2));
  const yOff = stampYOff;

  const resolved = resolveCardRenderOptions(c0, cfg);
  const T = resolved.theme;
  const design = resolved.design;
  const customAccent = HEX6_RE.test(String(c0.accent || "").trim()) ? String(c0.accent).trim().toLowerCase() : "";
  const effS = Math.min(1, Math.max(customAccent ? 0 : (T.sm || 0), c.s ?? 0.75));
  const effL = T.l || 0.52;
  const A = T.fixed || customAccent || hsl(c.h ?? 35, effS, effL);
  const bgF = T.grad ? `url(#bgg${i})` : T.bg;
  const ink = T.ink, mute = T.mute;

  const accLum = (T.fixed || customAccent) ? lum(T.fixed || customAccent) : hslLum(c.h ?? 35, effS, effL);
  const bt = T.bt || (accLum > 0.52 ? "#111" : "#fff");

  const effectiveKind = resolveCardKind(c0, cfg);
  const isMemory = !isVisiting && effectiveKind === "memory";
  const isPolaroid = !isVisiting && ((Boolean(T.polaroid) && cfg.minimalLayout !== true) || isMemory);
  const odd = i % 2;
  const { PX, PY, PS, PH } = getCardPhotoRect({ isPolaroid, isVisiting, orientation, CH, lockTicketRatio: useSquareCore });
  const PB = PY + PH, PM = PX + PS / 2, PMY = PY + PH / 2;

  const photoSrc = c.img || c.imgUrl || "";
  const b = photoSrc && fitBox(c, CH, PS, PH);
  const emptyPhotoSize = isVisiting && orientation === "landscape" ? 5.5 : 9;
  const emptyPhotoLabel = isVisiting ? "Logo / photo" : "Add photo";
  const ph = photoSrc
    ? `<g clip-path="url(#cc${i})"><image id="photo${i}" href="${esc(photoSrc)}" referrerpolicy="no-referrer" ${b ? `x="${(PX + PS / 2 - b.w / 2 + (c.px || 0) / 100 * b.mx).toFixed(2)}" y="${(PMY - b.h / 2 + (c.py || 0) / 100 * b.my).toFixed(2)}" width="${b.w.toFixed(2)}" height="${b.h.toFixed(2)}" preserveAspectRatio="xMidYMid slice"` : `x="${PX}" y="${PY}" width="${PS}" height="${PH}" preserveAspectRatio="xMidYMid slice"`}${design.photoFilter ? ` filter="url(#np${i})"` : ""}/></g>`
    : `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="${T.ph}"/><text x="${PM}" y="${PMY}" text-anchor="middle" fill="${isPolaroid ? (T.hi || "#ffffff") : A}"${isPolaroid ? ' opacity=".65"' : ""} font-size="${emptyPhotoSize}" ${FT}>${emptyPhotoLabel}</text>`;

  const tp = isVisiting
    ? (design.photoMounts?.includes(3) ? "" : mount(0, PX, PY, PS, PB, odd, i, A, { ...T, mounts: design.photoMounts }))
    : mount(0, PX, PY, PS, PB, odd, i, A, { ...T, mounts: design.photoMounts });
  const ss = (resolved.stampSize || 100) / 100;
  const rn = k => { const v = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

  const skw = c0.sk || (isMemory ? "none" : (cfg.stampShape || "round"));
  const sk = skw === "mixed" ? SKINDS[Math.floor(rn(4) * SKINDS.length)] : skw;
  const sco = resolved.stampAuto ? A : resolved.stampColor;
  const resolvedStampStyle = resolved.resolvedStampStyle;

  const st0Raw = resolveStampTransform({ index: i, stampIndex: 0, CW, CH: coreH, stampSize: resolved.stampSize || 100, override: c0.stampPos });
  const st0 = yOff ? { ...st0Raw, y: st0Raw.y + yOff } : st0Raw;
  const st0Scale = st0.isOverridden ? Number(st0.scale.toFixed(3)) : ss;

  const cardStampYear = c0.stampYear !== undefined ? String(c0.stampYear) : (cfg.stampYear || "2026");
  const cardStamp2 = c0.stamp2 !== undefined ? String(c0.stamp2) : (cfg.stamp2 || "");
  const cardNfc = c0.nfc !== undefined ? Boolean(c0.nfc) : (isMemory ? false : Boolean(cfg.nfc));
  const cardNfcStyle = c0.nfcStyle || cfg.nfcStyle || "";
  const cardNfcWithYt = c0.nfcWithYt !== undefined ? Boolean(c0.nfcWithYt) : cfg.nfcWithYt !== false;
  const cardNfcScale = c0.nfcScale !== undefined ? (Number(c0.nfcScale) || 100) : (Number(cfg.nfcScale ?? 100) || 100);
  const cardPunchHole = c0.punchHole !== undefined ? Boolean(c0.punchHole) : Boolean(cfg.punchHole);
  const cardDoors = c0.doors !== undefined ? String(c0.doors) : (cfg.doors || "Doors 7PM");
  const cardSide = c0.side !== undefined ? String(c0.side) : (cfg.side || "Dope-Amine");
  const cardAdmit = c0.admitText !== undefined ? String(c0.admitText) : (cfg.admitText !== undefined ? String(cfg.admitText) : "★ ADMIT ONE");
  const cardPass = c0.passText !== undefined ? String(c0.passText) : (cfg.passText !== undefined ? String(cfg.passText) : "");

  const stamp = skw === "none" ? "" : renderStampMarkup({
    shapeKey: sk,
    text: c0.stx || cfg.stamp || "Soul Fuel",
    year: cardStampYear,
    scale: st0Scale,
    px: st0.x,
    py: st0.y,
    rotation: st0.r,
    color: sco,
    wear: resolved.stampWear,
    filterId: `ink${i}`,
    idAttr: cfg.moveStamps && (!cfg.one || cfg.interactive) ? `st0-${i}` : "",
    style: resolvedStampStyle,
    themeBg: T.bg
  });

  const rawExtra = Array.isArray(c0.extraStamps) && c0.extraStamps.length
    ? sanitizeExtraStamps(c0.extraStamps)
    : (Array.isArray(cfg.extraStamps) && cfg.extraStamps.length
        ? sanitizeExtraStamps(cfg.extraStamps)
        : (cardStamp2 ? [{ id: "xs_legacy", text: cardStamp2, shape: "rect", year: "", fillMode: "inherit", autoColor: true, scale: 85, r: 0 }] : []));

  const st1Raw = resolveStampTransform({
    index: i,
    stampIndex: 1,
    CW,
    CH: coreH,
    stampSize: resolved.stampSize || 100,
    override: c0.stamp2Pos || (rawExtra[0]?.x !== undefined ? { x: rawExtra[0].x, y: rawExtra[0].y, r: rawExtra[0].r, scale: (rawExtra[0].scale || 85) / 85 } : null)
  });
  const st1 = yOff ? { ...st1Raw, y: st1Raw.y + yOff } : st1Raw;

  const extraStampsMarkup = rawExtra.map((xs, idx) => {
    if (!String(xs.text || "").trim()) return "";
    const xsOverride = idx === 0 && c0.stamp2Pos
      ? c0.stamp2Pos
      : (xs.x !== undefined ? { x: xs.x, y: xs.y, r: xs.r, scale: (xs.scale || 85) / 85 } : null);
    const xformRaw = resolveStampTransform({
      index: i,
      stampIndex: idx + 1,
      CW,
      CH: coreH,
      stampSize: resolved.stampSize || 100,
      override: xsOverride
    });
    const xform = yOff ? { ...xformRaw, y: xformRaw.y + yOff } : xformRaw;
    const effScale = xform.isOverridden ? Number(xform.scale.toFixed(3)) : ss * ((xs.scale || 85) / 100);
    const effRot = xsOverride ? xform.r : (xform.r + (Number(xs.r) || 0));
    const xsStyle = xs.fillMode && xs.fillMode !== "inherit"
      ? { ...resolvedStampStyle, fillMode: xs.fillMode }
      : resolvedStampStyle;
    const xsColor = xs.autoColor === false && xs.color ? xs.color : sco;
    return renderStampMarkup({
      shapeKey: xs.shape || "rect",
      text: xs.text,
      year: xs.year || "",
      scale: effScale,
      px: xform.x,
      py: xform.y,
      rotation: effRot,
      color: xsColor,
      wear: resolved.stampWear,
      filterId: `ink${i}`,
      idAttr: idx === 0 && cfg.moveStamps && (!cfg.one || cfg.interactive) ? `st1-${i}` : "",
      style: xsStyle,
      themeBg: T.bg
    });
  }).join("");

  const mkStUi = (si, st, sz) => {
    const bw = Math.max(28, 42 * sz);
    const bh = Math.max(28, 36 * sz);
    const hw = Math.max(116, bw + 16);
    const hh = Math.max(116, bh + 16);
    const rotY = -bh / 2 - 18;
    const isSel = cfg.selectedCard === i && (cfg.selectedStamp ?? 0) === si;
    const label = `Card ${i + 1} ${si === 0 ? "primary" : "second"} stamp position`;
    const vText = `${Math.round(st.nx * 100)}% across, ${Math.round(st.ny * 100)}% down, ${Math.round(st.r)} degrees`;
    return `<g class="st-ui${isSel ? " is-selected" : ""}" data-ci="${i}" data-si="${si}" transform="translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) rotate(${st.r.toFixed(1)})"><rect class="st-outline" x="${(-bw / 2).toFixed(1)}" y="${(-bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3"/><line class="st-rot-stem" x1="0" y1="${(-bh / 2).toFixed(1)}" x2="0" y2="${rotY.toFixed(1)}"/><rect class="st-hit" data-ci="${i}" data-si="${si}" tabindex="0" role="slider" aria-label="${label}" aria-valuetext="${vText}" x="${(-hw / 2).toFixed(1)}" y="${(-hh / 2).toFixed(1)}" width="${hw.toFixed(1)}" height="${hh.toFixed(1)}" fill="transparent"/><circle class="st-rot-hit" data-ci="${i}" data-si="${si}" cx="0" cy="${rotY.toFixed(1)}" r="56" fill="transparent"/><circle class="st-rot-knob" cx="0" cy="${rotY.toFixed(1)}" r="4.8"/></g>`;
  };
  const firstExtraHasText = Boolean(rawExtra[0] && String(rawExtra[0].text || "").trim());
  const st1Scale = st1.isOverridden ? Number(st1.scale.toFixed(3)) : ss * ((rawExtra[0]?.scale || 85) / 100);
  const stampUi = cfg.moveStamps && (!cfg.one || cfg.interactive)
    ? `${skw === "none" ? "" : mkStUi(0, st0, st0Scale)}${firstExtraHasText ? mkStUi(1, st1, st1Scale) : ""}`
    : "";

  const memTitleFont = (isMemory && !c0.titleFont && (!cfg.titleFont || cfg.titleFont === "theme") && !T.polaroid)
    ? TF.script
    : resolved.titleFont;
  const tf = memTitleFont;
  const sf = resolved.subFont;
  const subScale = resolved.subScale || 1;
  const grVal = resolved.grain, ewVal = resolved.edgeWear, scVal = resolved.scuffs;
  const scAngle = resolved.scuffRotation !== null ? resolved.scuffRotation : Math.round(rn(5) * 60 - 30);
  const paperPat = renderPaperPatternBg({
    uid: i,
    CW,
    CH,
    bl,
    bgHex: T.bg,
    paperPattern: resolved.paperPattern,
    paperPatternOpacity: resolved.paperPatternOpacity,
    paperPatternScale: resolved.paperPatternScale,
    paperPatternColorMode: resolved.paperPatternColorMode,
    paperPatternColor: resolved.paperPatternColor,
    accent: A,
    paperPatternSeed: resolved.paperPatternSeed
  });
  const tex = renderPaperSurfaceFx({
    uid: i,
    CW,
    CH,
    bgHex: T.bg,
    grain: grVal,
    edgeWear: ewVal,
    scuffs: scVal,
    scuffRotation: scAngle,
    seedBase: i + 5
  });

  const qrPlan = isVisiting ? { qrText: "", side: "none" } : resolveCardQrPlacement(c0, cfg);
  const showFrontQr = qrPlan.side === "front";
  let nfc = (cardNfc && !showFrontQr)
    ? renderNfcBadge({
        CW,
        D: useSquareCore ? Number((fOff(48) + footerY - 209).toFixed(2)) : contentY,
        accent: A,
        theme: T,
        style: cardNfcStyle,
        withYt: cardNfcWithYt,
        scale: cardNfcScale / 100,
        anchorY: isVisiting ? (CH - 15) : null
      })
    : "";
  if (cardPunchHole) {
    nfc += `<g aria-label="NFC punch hole" transform="translate(${CW / 2} ${PMY})"><circle r="3.4" fill="#fff" stroke="${T.frame}" stroke-width=".6"/><circle r="1.7" fill="#e7e4dc" stroke="${A}" stroke-width=".35"/></g>`;
  }

  const mk = (cfg.cropMarks && !cfg.one)
    ? cropMarksSvg({ CW, CH, bl, isVisiting, MX, MY })
    : "";

  const isAlbum = effectiveKind === "album";
  const gl = isAlbum
    ? (String(c0.loc || "").trim() || String(c0.genre || "").trim() || "Artist")
    : `${c.genre} · ${c.loc}`;
  const defaultLeftMargin = `${c0.year || "0000"}-${c0.code || abbr(isAlbum ? (c0.loc || c0.title) : c0.title) || "XXXX"}`;
  const customLeft = c0.leftMargin !== undefined ? String(c0.leftMargin) : (cfg.leftMargin !== undefined ? String(cfg.leftMargin) : "");
  const leftMarginText = customLeft.trim() ? customLeft.trim() : defaultLeftMargin;

  const sc = renderCornerHardware({ style: resolved.cornerHardware, index: i, CW, CH, accent: A, theme: T });

  const bw = `EST. ${c.year}`.length * 4.5, bdg = design.yearBadge, pf = design.tearStyle, tcn = design.centerTitle ? 1 : 0;
  const washed = Boolean(design.yearBadgeWashed);
  const tx = tcn ? CW / 2 : 17, ta = tcn ? ' text-anchor="middle"' : "";
  const badgeFill = bdg === 2 ? "none" : (washed ? A : A);
  const badgeFillOp = washed && bdg !== 2 ? ' fill-opacity=".22"' : "";
  const badgeStroke = (bdg === 2 || washed) ? ` stroke="${A}" stroke-width="${washed ? ".7" : ".8"}"${washed ? ' stroke-opacity=".62"' : ""}` : "";
  const badgeTextFill = (bdg === 2 || washed) ? A : bt;
  const badgeGroupOp = washed ? ' opacity=".85"' : "";
  const badgeY = useSquareCore ? fOff(7) : 168;
  const passY = Number((badgeY + 7.2).toFixed(2));
  const badge = `<g${badgeGroupOp}><rect x="17" y="${badgeY}" width="${(bw + 9).toFixed(1)}" height="10" rx="${bdg === 1 ? 5 : 0}" fill="${badgeFill}"${badgeFillOp}${badgeStroke}/><text x="21.5" y="${passY}" fill="${badgeTextFill}" font-size="6" font-weight="800" textLength="${bw.toFixed(1)}" lengthAdjust="spacingAndGlyphs" ${FT}>EST. ${esc(c.year)}</text></g>`;

  const showNotches = design.tearNotches !== undefined ? Boolean(design.tearNotches) : (pf !== 2);
  const perf = `<path d="M9 161H${CW - 9}" stroke="${mute}" stroke-width="${pf === 1 ? 1.3 : 0.6}"${pf === 0 ? ' stroke-dasharray="2 2"' : pf === 1 ? ' stroke-dasharray="0.1 3" stroke-linecap="round"' : ""}/>` + (showNotches ? `<circle cx="0" cy="161" r="3.6" fill="#fff"/><circle cx="${CW}" cy="161" r="3.6" fill="#fff"/>` : "");
  const drag = cfg.drag && (!cfg.one || cfg.interactive) ? `<rect class="pp" data-ci="${i}" x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="transparent"/>` : "";

  const cleanTitle = String(c.title || "Add name");
  const titleLayoutResult = titleLayout(cleanTitle, tf, 136, resolved.titleScale);
  const titleLines = titleLayoutResult.lines;
  const titleSize = titleLayoutResult.size;
  const titleMarkup = titleLayoutResult.wrapped
    ? titleLines.map((line, lineIndex) =>
        `<text x="${tx}" y="${((useSquareCore ? fOff(30) : 191) + lineIndex * 11).toFixed(1)}"${ta} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${titleSize.toFixed(1)}" letter-spacing=".6">${U(line)}</text>`
      ).join("")
    : `<text x="${tx}" y="${useSquareCore ? fOff(38) : 199}"${ta} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${titleSize.toFixed(1)}" letter-spacing=".6">${U(titleLines[0])}</text>`;

  const resolvedBorder = resolved.resolvedBorder;
  const borderRendered = renderBorder({
    index: i,
    CW,
    CH,
    accent: A,
    theme: T,
    border: resolvedBorder,
    scope: cfg.borderScope || "",
    seed: i + 21
  });

  const gradDef = renderGradDef(T, i, CH, resolved.gradientAngle, resolved.gradientSpread, c.h ?? 35, c.s ?? 0.75, resolved.gradEnd, Boolean(customAccent), resolved.gradMode, resolved.gradStops, resolved.gradStopOffsets);
  const waveMarkup = renderWaveOverlay(T, resolved.gradMode, CH, bl, A);
  let grayDef = "";
  if (design.photoFilter) {
    const fId = Number(design.photoFilter);
    let innerFilter = `<feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.3" intercept="-.12"/><feFuncG type="linear" slope="1.3" intercept="-.12"/><feFuncB type="linear" slope="1.3" intercept="-.12"/></feComponentTransfer>`;
    if (fId === 2) {
      innerFilter = `<feColorMatrix type="matrix" values="0.393 0.769 0.189 0 0 0.349 0.686 0.168 0 0 0.272 0.534 0.131 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="1.25" intercept="-.10"/><feFuncG type="linear" slope="1.25" intercept="-.10"/><feFuncB type="linear" slope="1.25" intercept="-.10"/></feComponentTransfer>`;
    } else if (fId === 3) {
      innerFilter = `<feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.85" intercept="-.35"/><feFuncG type="linear" slope="1.85" intercept="-.35"/><feFuncB type="linear" slope="1.85" intercept="-.35"/></feComponentTransfer>`;
    } else if (fId === 4) {
      innerFilter = `<feColorMatrix type="saturate" values="0" result="bw"/><feColorMatrix in="bw" type="matrix" values="0.18 0 0 0 0.03 0.48 0 0 0 0.09 0.88 0 0 0 0.22 0 0 0 1 0"/>`;
    } else if (fId === 5) {
      const nHex = parseInt(String(A || "#ff5a36").replace("#", ""), 16) || 0;
      const ar = ((nHex >> 16) & 255) / 255;
      const ag = ((nHex >> 8) & 255) / 255;
      const ab = (nHex & 255) / 255;
      innerFilter = `<feColorMatrix type="saturate" values="0" result="bw"/><feComponentTransfer in="bw"><feFuncR type="table" tableValues="${(ar * 0.38).toFixed(2)} ${Math.min(1, ar * 0.75 + 0.25).toFixed(2)} 1"/><feFuncG type="table" tableValues="${(ag * 0.38).toFixed(2)} ${Math.min(1, ag * 0.75 + 0.25).toFixed(2)} 1"/><feFuncB type="table" tableValues="${(ab * 0.38).toFixed(2)} ${Math.min(1, ab * 0.75 + 0.25).toFixed(2)} 1"/></feComponentTransfer>`;
    }
    grayDef = `<filter id="np${i}" color-interpolation-filters="sRGB">${innerFilter}</filter>`;
  }
  const halftoneDef = design.halftone ? `<pattern id="ht${i}" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="1.2" cy="1.2" r=".6" fill="#000" opacity=".3"/></pattern>` : "";
  const borderDefs = borderRendered.isLegacy ? inkFilter("bd" + i, i + 21, resolved.borderWear) : borderRendered.defs;

  if (isVisiting) {
    const vcName = String(c0.title || "Your Name");
    const vcRole = String(c0.role !== undefined ? c0.role : (c0.genre || "")).trim();
    const vcCompany = String(c0.company !== undefined ? c0.company : (c0.loc || "")).trim();
    const vcPhone = String(c0.phone || "").trim();
    const vcEmail = String(c0.email || "").trim();
    const vcWebsite = String(c0.website || "").trim();
    const vcAddress = String(c0.address || "").trim();
    const vcBadge = c0.vcBadge || cfg.vcBadge || "qr-nfc";
    const showQr = vcBadge === "qr-nfc" || vcBadge === "qr";
    const showNfc = cardNfc && (vcBadge === "qr-nfc" || vcBadge === "nfc");
    const vcNfc = showNfc
      ? renderNfcBadge({
          CW,
          D: 0,
          accent: A,
          theme: T,
          style: cardNfcStyle,
          withYt: cardNfcWithYt,
          scale: cardNfcScale / 100,
          anchorY: CH - 15
        })
      : "";
    const qrPayload = String(c0.qrText || vcWebsite || (vcEmail ? `mailto:${vcEmail}` : "") || vcPhone || vcName).trim();
    const isPort = orientation === "portrait";
    const qrSize = isPort ? 26 : 24;
    const qrX = isPort ? 16 : 11;
    const qrY = isPort ? CH - 37 : CH - 34;
    const vcQr = showQr && qrPayload
      ? renderQrSvgMarkup(qrPayload, { x: qrX, y: qrY, size: qrSize, fg: ink, bg: "#ffffff", radius: 1.5 })
      : "";

    const contacts = [
      vcPhone && ["P", vcPhone],
      vcEmail && ["E", vcEmail],
      vcWebsite && ["W", vcWebsite],
      vcAddress && ["A", vcAddress]
    ].filter(Boolean);

    let vcTextMarkup = "";
    if (!isPort) {
      const colX = design.centerTitle ? 108 : 57;
      const colTa = design.centerTitle ? ' text-anchor="middle"' : "";
      const colW = 100;
      const nameLayout = titleLayout(vcName, tf, colW, Math.min(resolved.titleScale, 0.85));
      const nameSz = Math.min(11.5, nameLayout.size);
      const nameMarkup = nameLayout.wrapped
        ? nameLayout.lines.map((line, idx) =>
            `<text x="${colX}" y="${(18.5 + idx * 10.5).toFixed(1)}"${colTa} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${nameSz.toFixed(1)}" letter-spacing=".4">${esc(line)}</text>`
          ).join("")
        : `<text x="${colX}" y="22.5"${colTa} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${nameSz.toFixed(1)}" letter-spacing=".4">${esc(nameLayout.lines[0])}</text>`;
      const roleStr = [vcRole, vcCompany].filter(Boolean).join(" · ");
      const subBaseY = nameLayout.wrapped ? 38.5 : 33;
      const roleLayout = subtitleLayout(roleStr, 5.2, colW);
      const roleMarkup = roleStr
        ? (roleLayout.wrapped
            ? roleLayout.lines.map((line, li) => `<text x="${colX}" y="${(subBaseY + li * 6.8).toFixed(1)}"${colTa} fill="${li === 0 ? A : mute}" font-size="${roleLayout.size.toFixed(1)}" font-weight="700" letter-spacing=".3" ${FT}>${esc(line)}</text>`).join("")
            : `<text x="${colX}" y="${subBaseY}"${colTa} fill="${A}" font-size="${fit(roleStr, 5.2, colW)}" font-weight="700" letter-spacing=".3" ${FT}>${esc(roleStr)}</text>`)
        : "";
      const divY = Math.min(50, (roleLayout.wrapped ? subBaseY + 11 : subBaseY + 6.5));
      const divX1 = design.centerTitle ? colX - 18 : colX;
      const divLine = `<path d="M${divX1} ${divY.toFixed(1)}h36" stroke="${A}" stroke-width=".9" stroke-opacity=".8" fill="none"/>`;
      const cStart = divY + 8;
      const cAvail = Math.max(20, (CH - 10) - cStart);
      const cStep = contacts.length > 1 ? Math.min(8.2, cAvail / contacts.length) : 8.2;
      const contactMarkup = contacts.map(([tag, val], idx) => {
        const cy = cStart + idx * cStep;
        const maxRowW = (showNfc && cy >= CH - 25) ? 74 : colW;
        const label = `${tag}: ${val}`;
        const fSz = fit(label, 4.7, maxRowW);
        return `<text x="${colX}" y="${cy.toFixed(1)}"${colTa} fill="${mute}" font-size="${fSz}" font-weight="500" ${FT}><tspan fill="${A}" font-weight="800">${tag} </tspan>${esc(val)}</text>`;
      }).join("");
      vcTextMarkup = `${nameMarkup}${roleMarkup}${divLine}${contactMarkup}`;
    } else {
      const txP = design.centerTitle ? CW / 2 : 16;
      const taP = design.centerTitle ? ' text-anchor="middle"' : "";
      const nameLayout = titleLayout(vcName, tf, 136, resolved.titleScale);
      const nameSz = Math.min(13.5, nameLayout.size);
      const nameMarkup = nameLayout.wrapped
        ? nameLayout.lines.map((line, idx) =>
            `<text x="${txP}" y="${(136 + idx * 12).toFixed(1)}"${taP} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${nameSz.toFixed(1)}" letter-spacing=".5">${esc(line)}</text>`
          ).join("")
        : `<text x="${txP}" y="139"${taP} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${nameSz.toFixed(1)}" letter-spacing=".5">${esc(nameLayout.lines[0])}</text>`;
      const roleStr = [vcRole, vcCompany].filter(Boolean).join(" · ");
      const subBaseY = nameLayout.wrapped ? 158 : 151;
      const roleLayout = subtitleLayout(roleStr, 5.5, 136);
      const roleMarkup = roleStr
        ? (roleLayout.wrapped
            ? roleLayout.lines.map((line, li) => `<text x="${txP}" y="${(subBaseY + li * 7.5).toFixed(1)}"${taP} fill="${li === 0 ? A : mute}" font-size="${roleLayout.size.toFixed(1)}" font-weight="700" letter-spacing=".3" ${FT}>${esc(line)}</text>`).join("")
            : `<text x="${txP}" y="${subBaseY}"${taP} fill="${A}" font-size="${fit(roleStr, 5.5, 136)}" font-weight="700" letter-spacing=".3" ${FT}>${esc(roleStr)}</text>`)
        : "";
      const divY = roleLayout.wrapped ? subBaseY + 13 : subBaseY + 8;
      const divLine = `<path d="M${design.centerTitle ? CW / 2 - 18 : 16} ${divY.toFixed(1)}h36" stroke="${A}" stroke-width=".9" stroke-opacity=".8" fill="none"/>`;
      const cStart = divY + 10;
      const cAvail = Math.max(36, (CH - 44) - cStart);
      const cStep = contacts.length > 1 ? Math.min(10.5, cAvail / contacts.length) : 10.5;
      const contactMarkup = contacts.map(([tag, val], idx) => {
        const cy = cStart + idx * cStep;
        const label = `${tag}: ${val}`;
        const fSz = fit(label, 5.1, 136);
        return `<text x="${txP}" y="${cy.toFixed(1)}"${taP} fill="${mute}" font-size="${fSz}" font-weight="500" ${FT}><tspan fill="${A}" font-weight="800">${tag} </tspan>${esc(val)}</text>`;
      }).join("");
      vcTextMarkup = `${nameMarkup}${roleMarkup}${divLine}${contactMarkup}`;
    }

    const vcPhotoBorder = c.img || !T.min
      ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="none" stroke="${T.frame}" stroke-width=".85"/>`
      : "";
    return `<g data-ci="${i}" data-kind="visiting" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})">
     <defs>${gradDef}${paperPat.def}${inkFilter("ink" + i, i + 3, resolved.stampWear)}${borderDefs}${grayDef}${halftoneDef}
     <clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath>
     <clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs>
     <g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>
     ${borderRendered.markup}${sc}${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}${vcPhotoBorder}${tp}
     ${vcTextMarkup}${vcQr}${vcNfc}${tex}${stamp}${extraStampsMarkup}${drag}${mk}${stampUi}</g>`;
  }

  const isMinimal = cfg.minimalLayout === true || Boolean(T.min);
  const frontQrSize = isPolaroid ? 22 : 23;
  const frontQrX = Number((CW - (isPolaroid ? 12 : 14) - frontQrSize).toFixed(2));
  const frontQrY = Number((CH - (isPolaroid ? 10 : 11) - frontQrSize).toFixed(2));
  const frontQrMarkup = showFrontQr
    ? `<g class="card-qr card-qr-front">${renderQrSvgMarkup(qrPlan.qrText, { x: frontQrX, y: frontQrY, size: frontQrSize, fg: "#111111", bg: "#ffffff", radius: 1.5 })}<rect x="${frontQrX.toFixed(1)}" y="${frontQrY.toFixed(1)}" width="${frontQrSize.toFixed(1)}" height="${frontQrSize.toFixed(1)}" rx="1.5" fill="none" stroke="${T.frame}" stroke-opacity=".28" stroke-width=".45"/></g>`
    : "";

  if (isMinimal) {
    const useCustomMinimalBorder = resolvedBorder.style !== 0 || hasBorderOverrides(resolvedBorder);
    const minimalBorderDefs = useCustomMinimalBorder ? borderDefs : "";
    const minimalBorderMarkup = useCustomMinimalBorder
      ? borderRendered.markup
      : `<rect x=".25" y=".25" width="${CW - 0.5}" height="${CH - 0.5}" fill="none" stroke="${T.frame}" stroke-width=".5"/>`;
    const minimalTitleMarkup = titleLayoutResult.wrapped
      ? titleLines.map((line, lineIndex) => `<text x="${tx}" y="${(185 + lineIndex * 12 + contentY).toFixed(1)}"${ta} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${titleSize.toFixed(1)}">${esc(line)}</text>`).join("")
      : `<text x="${tx}" y="${187 + contentY}"${ta} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${titleSize.toFixed(1)}">${esc(titleLines[0])}</text>`;
    const minimalSubY = titleLayoutResult.wrapped ? 210 + contentY : 200 + contentY;
    const minSubMaxW = showFrontQr ? (tcn ? 88 : 104) : (tcn ? 120 : 136);
    const minSubLayout = isAlbum
      ? subtitleLayout(gl, 5.4 * subScale, minSubMaxW, sf.k || 0.64)
      : separateSubtitleLinesLayout(c.genre, c.loc, 5.4 * subScale, minSubMaxW, sf.k || 0.64);
    const minimalSubMarkup = minSubLayout.wrapped
      ? minSubLayout.lines.map((line, li) => `<text x="${tx}" y="${(minimalSubY + li * 7.5).toFixed(1)}"${ta} fill="${mute}" font-family="${sf.f}" font-size="${minSubLayout.size.toFixed(1)}" font-weight="${sf.w || 500}" letter-spacing=".3">${esc(line)}</text>`).join("")
      : `<text x="${tx}" y="${minimalSubY}"${ta} fill="${mute}" font-family="${sf.f}" font-size="${minSubLayout.size.toFixed(1)}" font-weight="${sf.w || 500}" letter-spacing=".3">${esc(minSubLayout.lines[0])}</text>`;
    const minimalAccentLine = `<path d="M${tcn ? CW / 2 - 10 : 17} ${169 + contentY}h20" stroke="${ink}" stroke-opacity=".28" stroke-width=".6" fill="none"/>`;
    const minimalCornerHw = c0.cornerHardware ? renderCornerHardware({ style: c0.cornerHardware, index: i, CW, CH, accent: A, theme: T }) : "";
    return `<g data-ci="${i}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})"><defs>${gradDef}${paperPat.def}${minimalBorderDefs}${grayDef}${halftoneDef}<clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath><clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs><g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>${minimalBorderMarkup}${minimalCornerHw}${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}${minimalAccentLine}${minimalTitleMarkup}${minimalSubMarkup}<text x="${tx}" y="${CH - 14}"${ta} fill="${mute}" font-size="5" font-weight="500" letter-spacing=".6" ${FT}>${esc(c.year)}</text>${nfc}${tex}${frontQrMarkup}${drag}${mk}</g>`;
  }

  if (isPolaroid) {
    const useCustomPolaroidBorder = resolvedBorder.style !== 0 || hasBorderOverrides(resolvedBorder);
    const polaroidBorderDefs = useCustomPolaroidBorder ? borderDefs : "";
    const polaroidBorderMarkup = useCustomPolaroidBorder
      ? borderRendered.markup
      : `<rect x=".3" y=".3" width="${CW - 0.6}" height="${CH - 0.6}" fill="none" stroke="${T.frame}" stroke-width=".6"/>`;
    const polaroidCornerHw = c0.cornerHardware ? renderCornerHardware({ style: c0.cornerHardware, index: i, CW, CH, accent: A, theme: T }) : "";
    if (isMemory) {
      const memTitleText = String(c0.title || "Untitled Memory");
      const memMaxW = (showFrontQr || cardNfc) ? 114 : 138;
      const memCx = (showFrontQr || cardNfc) ? 73 : CW / 2;
      const memTitleLayout = titleLayout(memTitleText, tf, memMaxW, resolved.titleScale);
      const memTitleMarkup = memTitleLayout.wrapped
        ? memTitleLayout.lines.map((line, lineIndex) =>
            `<text x="${memCx}" y="${(182 + lineIndex * 13 + contentY).toFixed(1)}" text-anchor="middle" fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${memTitleLayout.size.toFixed(1)}" letter-spacing=".3">${esc(line)}</text>`
          ).join("")
        : `<text x="${memCx}" y="${(188 + contentY).toFixed(1)}" text-anchor="middle" fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${memTitleLayout.size.toFixed(1)}" letter-spacing=".3">${esc(memTitleLayout.lines[0])}</text>`;
      const memLoc = String(c0.loc || "").trim();
      const memDate = String(c0.year || "").trim();
      const memMetaText = [memLoc, memDate].filter(Boolean).join(" · ");
      const memMetaY = memTitleLayout.wrapped ? (206 + contentY) : (201 + contentY);
      const memMetaMarkup = memMetaText
        ? `<text x="${memCx}" y="${memMetaY.toFixed(1)}" text-anchor="middle" fill="${A}" font-family="${sf.f || tf.f}" font-weight="700" font-size="${(5.8 * subScale).toFixed(1)}" letter-spacing=".7">${esc(memMetaText.toUpperCase())}</text>`
        : "";
      const memCaption = String(c0.genre || "").trim();
      const memCapLines = memCaption ? wrapNoteLines(memCaption, (showFrontQr || cardNfc) ? 24 : 32, 2) : [];
      const memCapStartY = memMetaText ? memMetaY + 10.5 : (memTitleLayout.wrapped ? 208 + contentY : 202 + contentY);
      const memCaptionMarkup = memCapLines.map((line, idx) =>
        `<text x="${memCx}" y="${(memCapStartY + idx * 8).toFixed(1)}" text-anchor="middle" fill="${mute}" opacity=".9" font-family="${sf.f || tf.f}" font-weight="500" font-size="${(5.4 * subScale).toFixed(1)}">${esc(line)}</text>`
      ).join("");
      const memMounts = Array.isArray(c0.photoMounts) && c0.photoMounts.length ? tp : "";
      return `<g data-ci="${i}" data-kind="memory" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})"><defs>${gradDef}${paperPat.def}${inkFilter("ink" + i, i + 3, resolved.stampWear)}${polaroidBorderDefs}${grayDef}${halftoneDef}<clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath><clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs><g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>${polaroidBorderMarkup}${polaroidCornerHw}${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="none" stroke="${T.frame}" stroke-width=".75"/><path d="M${PX + 0.5} ${PB - 0.5}V${PY + 0.5}H${PX + PS - 0.5}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.1"/>${memMounts}${memTitleMarkup}${memMetaMarkup}${memCaptionMarkup}${nfc}${tex}${frontQrMarkup}${stamp}${extraStampsMarkup}${drag}${mk}${stampUi}</g>`;
    }
    const polaroidTitleLayout = titleLayout(cleanTitle, tf, 138, resolved.titleScale);
    const polaroidLines = polaroidTitleLayout.lines;
    const polaroidSize = polaroidTitleLayout.size;
    const polaroidTitleMarkup = polaroidTitleLayout.wrapped
      ? polaroidLines.map((line, lineIndex) =>
          `<text x="${CW / 2}" y="${(188 + lineIndex * 14 + contentY).toFixed(1)}" text-anchor="middle" fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${polaroidSize.toFixed(1)}" letter-spacing=".4">${esc(line)}</text>`
        ).join("")
      : `<text x="${CW / 2}" y="${(195 + contentY).toFixed(1)}" text-anchor="middle" fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${polaroidSize.toFixed(1)}" letter-spacing=".4">${esc(polaroidLines[0])}</text>`;
    const yearY = (polaroidTitleLayout.wrapped ? 219 + contentY : 214 + contentY).toFixed(1);
    const albumArtist = isAlbum ? String(c0.loc || "").trim() : "";
    const polaroidBottomText = isAlbum && albumArtist
      ? `${albumArtist}${c0.year === "" ? "" : ` · ${c.year}`}`
      : (c0.year === "" ? "" : String(c.year));
    const yearMarkup = polaroidBottomText ? `<text x="${CW / 2}" y="${yearY}" text-anchor="middle" fill="${mute}" opacity=".85" font-family="${sf.f || tf.f}" font-weight="${sf.w || tf.w}" font-size="${((tf.ys || 8) * subScale).toFixed(1)}" letter-spacing="1.2">${esc(polaroidBottomText)}</text>` : "";
    return `<g data-ci="${i}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})"><defs>${gradDef}${paperPat.def}${polaroidBorderDefs}${grayDef}${halftoneDef}<clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath><clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs><g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>${polaroidBorderMarkup}${polaroidCornerHw}${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="none" stroke="${T.frame}" stroke-width=".7"/><path d="M${PX + 0.5} ${PB - 0.5}V${PY + 0.5}H${PX + PS - 0.5}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.1"/>${polaroidTitleMarkup}${yearMarkup}${nfc}${tex}${frontQrMarkup}${drag}${mk}</g>`;
  }

  const subLayout = isAlbum
    ? subtitleLayout(gl, 5.8 * subScale, tcn ? 72 : 96, sf.k || 0.64)
    : separateSubtitleLinesLayout(c.genre, c.loc, 5.8 * subScale, tcn ? 72 : 96, sf.k || 0.64);
  const subMarkup = subLayout.wrapped
    ? subLayout.lines.map((line, li) => `<text x="${tx}" y="${((useSquareCore ? fOff(52) : 213) + li * (useSquareCore ? 8.5 : 8)).toFixed(1)}"${ta} fill="${mute}" font-family="${sf.f}" font-size="${subLayout.size.toFixed(1)}" font-weight="${sf.w || 700}" letter-spacing=".4">${U(line)}</text>`).join("")
    : `<text x="${tx}" y="${useSquareCore ? fOff(53) : 214}"${ta} fill="${mute}" font-family="${sf.f}" font-size="${subLayout.size.toFixed(1)}" font-weight="${sf.w || 700}" letter-spacing=".4">${U(subLayout.lines[0])}</text>`;

  const passLabel = cardPass.trim() ? cardPass.trim() : (isAlbum ? "ALBUM PASS" : "AUDIO PASS");

  return `<g data-ci="${i}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})">
   <defs>${gradDef}${paperPat.def}${inkFilter("ink" + i, i + 3, resolved.stampWear)}${borderDefs}${grayDef}${halftoneDef}
   <clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath>
   <clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs>
   <g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>
   ${borderRendered.markup}${sc}
   <text x="17" y="${headerY}" fill="${A}" font-size="5.2" font-weight="800" letter-spacing=".5" ${FT}>${U(cardAdmit)}</text>
   <text x="${CW - 17}" y="${headerY}" text-anchor="end" fill="${ink}" font-size="5.2" font-weight="800" letter-spacing=".4" ${FT}>${U(cardDoors)}</text>
   <text transform="translate(13 ${PMY}) rotate(-90)" text-anchor="middle" fill="${mute}" font-size="4.4" font-weight="700" letter-spacing=".6" ${FT}>${U(leftMarginText)}</text>
   <text transform="translate(${CW - 13} ${PMY}) rotate(90)" text-anchor="middle" fill="${A}" font-size="4.4" font-weight="700" letter-spacing=".6" ${FT}>${U(cardSide)}</text>
   ${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="none" stroke="${T.frame}" stroke-width="1"/>${tp}
   <g transform="translate(0 ${contentY.toFixed(2)})">${perf}
   ${badge}
   <text x="${CW - 17}" y="${passY}" text-anchor="end" fill="${A}" font-size="5.2" font-weight="800" letter-spacing=".5" ${FT}>${U(passLabel)}</text>
   ${titleMarkup}
   ${subMarkup}
   </g>${nfc}${tex}${frontQrMarkup}${stamp}${extraStampsMarkup}${drag}${mk}${stampUi}</g>`;
}

/**
 * Renders a mirrored back with its matching card's theme and border styling.
 */
export function renderCardBack(slotIndex, cfg, card = null) {
  const { K = 1, CH = 239, COLS = 3, PER = 9, GX = 22, GY = 20, MX = 0, MY = 0, CWp = 170, CHp = 239, isVisiting = false } = cfg.lay || {};
  const li = slotIndex % PER, col = li % COLS, row = Math.floor(li / COLS);
  const mirroredCol = (COLS - 1) - col;
  const x = cfg.one ? 0 : MX + mirroredCol * (CWp + GX);
  const y = cfg.one ? 0 : MY + row * (CHp + GY);
  const bleedMm = Number.isFinite(Number(cfg.bleedMm)) ? Math.max(0, Math.min(6, Number(cfg.bleedMm))) : 3;
  const bl = cfg.allowSingleBleed
    ? (cfg.bleed ? (bleedMm * 2.83465 / K) : 0)
    : (cfg.one ? 0 : (cfg.bleed ? (bleedMm * 2.83465 / K) : 0));

  const cardBackOverride = card?.back && typeof card.back === "object" && !Array.isArray(card.back) ? card.back : null;
  const backCfg = cardBackOverride ? { ...cfg, ...cardBackOverride } : cfg;
  const styleCard = card
    ? {
        theme: card.theme,
        palette: card.palette,
        gradMode: card.gradMode,
        gradStops: card.gradStops,
        gradStopOffsets: card.gradStopOffsets,
        gradientAngle: card.gradientAngle,
        gradientSpread: card.gradientSpread
      }
    : { h: 35, s: 0.72 };
  const resolved = resolveCardRenderOptions(styleCard, { ...backCfg, cornerHardware: backCfg.cornerHardware || "none" });
  const T = resolved.theme;
  const U = T.fixed || T.frame || T.ink;
  const uid = `bk${slotIndex}`;

  // Keep old custom back fills readable; the new toggle selects the card's own solid base colour.
  const backBgMode = backCfg.cardBackBgMode || "theme";
  const useCardBaseColor = Boolean(backCfg.cardBackUseBaseColor);
  const customBgHex = HEX6_RE.test(String(backCfg.cardBackBgColor || "").trim())
    ? String(backCfg.cardBackBgColor).trim().toLowerCase()
    : T.bg;
  const backGradStops = Array.isArray(backCfg.cardBackGradStops) && backCfg.cardBackGradStops.length >= 2
    ? backCfg.cardBackGradStops.map(s => String(s || "").trim().toLowerCase()).filter(s => HEX6_RE.test(s)).slice(0, 4)
    : [];
  const validBackStops = backGradStops.length >= 2 ? backGradStops : [T.gs || "#0b0b10", U || "#ff5a36"];
  const backGradOffsets = Array.isArray(backCfg.cardBackGradStopOffsets) && backCfg.cardBackGradStopOffsets.length === validBackStops.length
    ? backCfg.cardBackGradStopOffsets
    : null;
  const backGradMode = backCfg.cardBackGradMode || "linear";
  const backGradAngle = backCfg.cardBackGradAngle ?? resolved.gradientAngle ?? 180;
  const backGradSpread = backCfg.cardBackGradSpread ?? resolved.gradientSpread ?? 32;

  const useCustomBg = !useCardBaseColor && backBgMode === "custom";
  const useCustomGrad = !useCardBaseColor && backBgMode === "gradient";
  const cardTheme = useCardBaseColor ? { ...T, grad: 0, gradStops: undefined, gradType: "" } : T;
  const effectivePaperHex = useCustomBg ? customBgHex : (useCustomGrad ? validBackStops[0] : cardTheme.bg);
  const effectiveBackTheme = useCustomBg
    ? { ...cardTheme, bg: customBgHex }
    : (useCustomGrad ? { ...cardTheme, bg: validBackStops[0], grad: 1, gradStops: validBackStops, gs: validBackStops[0], gradType: backGradMode === "linear" ? "" : backGradMode } : cardTheme);
  const bgF = useCustomBg ? customBgHex : ((useCustomGrad || cardTheme.grad) ? `url(#bgg${uid})` : cardTheme.bg);
  const gradDef = useCustomGrad
    ? renderGradDef(effectiveBackTheme, uid, CH, backGradAngle, backGradSpread, 35, 0.72, "", true, backGradMode === "linear" ? "" : backGradMode, validBackStops, backGradOffsets)
    : ((!useCustomBg && cardTheme.grad)
      ? renderGradDef(cardTheme, uid, CH, resolved.gradientAngle, resolved.gradientSpread, 35, 0.72, resolved.gradEnd, true, resolved.gradMode, resolved.gradStops, resolved.gradStopOffsets)
      : "");
  const waveMarkup = (useCustomBg || useCardBaseColor) ? "" : renderWaveOverlay(effectiveBackTheme, useCustomGrad ? backGradMode : resolved.gradMode, CH, bl, U);

  const cardAccent = T.fixed
    || (HEX6_RE.test(String(card?.accent || "").trim()) ? String(card.accent).trim().toLowerCase() : "")
    || hsl(card?.h ?? 35, card?.s ?? 0.75, T.l || 0.52);

  const resolveBackModeColor = (mode, customVal, fallback) => {
    const cleanCustom = HEX6_RE.test(String(customVal || "").trim())
      ? String(customVal).trim().toLowerCase()
      : fallback;
    const stampInkFallback = HEX6_RE.test(String(backCfg.stampColor || "").trim())
      ? String(backCfg.stampColor).trim().toLowerCase()
      : U;
    const stampModeColor = backCfg.stampAuto ? (T.fixed || stampInkFallback) : stampInkFallback;
    if (mode === "custom") return cleanCustom;
    if (mode === "ink") return T.ink || U;
    if (mode === "frame") return T.frame || U;
    if (mode === "mute") return T.mute || U;
    if (mode === "stamp") return stampModeColor;
    return U;
  };

  // Back stamp colour & independent back border colour
  const backStampColor = resolveBackModeColor(backCfg.cardBackLogoColorMode || "theme", backCfg.cardBackLogoColor, U);
  const borderMode = backCfg.cardBackBorderColorMode || "";
  const baseBorder = resolveBorderConfig(backCfg, card);
  const backBorderOverride = backCfg.cardBackBorderStyle !== undefined && backCfg.cardBackBorderStyle !== "" && Number.isFinite(Number(backCfg.cardBackBorderStyle))
    ? { style: Number(backCfg.cardBackBorderStyle) }
    : {};
  const uniformBorder = { ...baseBorder, ...backBorderOverride };
  const backThemeKey = card?.theme && THEMES[card.theme]
    ? card.theme
    : (backCfg.themeForce && THEMES[backCfg.themeForce] ? backCfg.themeForce : (THEMES[backCfg.style] ? backCfg.style : "cream"));
  const themeBorderColor = backCfg.cardBackBorderColorsByTheme?.[backThemeKey];
  if (!cardBackOverride?.cardBackBorderColorMode && HEX6_RE.test(String(themeBorderColor || "").trim())) {
    uniformBorder.colorMode = "custom";
    uniformBorder.color = String(themeBorderColor).trim().toLowerCase();
    uniformBorder.innerColorMode = "custom";
    uniformBorder.innerColor = String(themeBorderColor).trim().toLowerCase();
  } else if (borderMode) {
    const backBorderColor = resolveBackModeColor(borderMode, backCfg.cardBackBorderColor, backStampColor);
    uniformBorder.colorMode = "custom";
    uniformBorder.color = backBorderColor;
    uniformBorder.innerColorMode = "custom";
    uniformBorder.innerColor = backBorderColor;
  }
  const borderRendered = renderBorder({
    index: slotIndex,
    CW,
    CH,
    accent: cardAccent,
    theme: effectiveBackTheme,
    border: uniformBorder,
    scope: "bk",
    seed: 42
  });
  const borderDefs = borderRendered.defs || "";

  // Fixed seed paper texture/wear & surface pattern
  const rn = k => { const v = Math.sin(43 * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const scAngle = resolved.scuffRotation !== null ? resolved.scuffRotation : Math.round(rn(5) * 60 - 30);
  const backPat = VALID_PAPER_PATTERNS.has(backCfg.cardBackPaperPattern) ? backCfg.cardBackPaperPattern : resolved.paperPattern;
  const backPatOp = (backCfg.cardBackPaperPattern && backCfg.cardBackPaperPattern !== "none" && backCfg.cardBackPaperPatternOpacity !== undefined && backCfg.cardBackPaperPatternOpacity !== null)
    ? backCfg.cardBackPaperPatternOpacity
    : resolved.paperPatternOpacity;
  const backPatScale = (backCfg.cardBackPaperPatternScale !== undefined && backCfg.cardBackPaperPatternScale !== "" && (Number(backCfg.cardBackPaperPatternScale) !== 100 || (backCfg.cardBackPaperPattern && backCfg.cardBackPaperPattern !== "none")))
    ? Math.max(50, Math.min(250, Number(backCfg.cardBackPaperPatternScale) || 100))
    : resolved.paperPatternScale;
  const hasOwnBackSeed = Number.isFinite(Number(backCfg.cardBackPaperPatternSeed)) && Number(backCfg.cardBackPaperPatternSeed) > 0;
  const backPatSeed = hasOwnBackSeed ? Math.round(Number(backCfg.cardBackPaperPatternSeed)) : resolved.paperPatternSeed;
  const backPatColorMode = ["auto", "accent", "custom", "rainbow"].includes(backCfg.cardBackPaperPatternColorMode)
    ? backCfg.cardBackPaperPatternColorMode
    : resolved.paperPatternColorMode;
  const backPatColor = HEX6_RE.test(String(backCfg.cardBackPaperPatternColor || "").trim())
    ? String(backCfg.cardBackPaperPatternColor).trim().toLowerCase()
    : resolved.paperPatternColor;
  const backPaperPat = renderPaperPatternBg({
    uid,
    CW,
    CH,
    bl,
    bgHex: effectivePaperHex,
    paperPattern: backPat,
    paperPatternOpacity: backPatOp,
    paperPatternScale: backPatScale,
    paperPatternColorMode: backPatColorMode,
    paperPatternColor: backPatColor,
    accent: cardAccent,
    paperPatternSeed: backPatSeed
  });
  const tex = renderPaperSurfaceFx({
    uid,
    CW,
    CH,
    bgHex: effectivePaperHex,
    grain: resolved.grain,
    edgeWear: resolved.edgeWear,
    scuffs: resolved.scuffs,
    scuffRotation: scAngle,
    seedBase: 47
  });

  // Always centered stamp logo: rotatable, resizable, with configurable ink wash/wear & style
  const rawShape = backCfg.cardBackStampShape || backCfg.stampShape || "round";
  const sk = rawShape === "mixed" ? "round" : rawShape;
  const baseCenterScale = Math.max(1.45, Math.min(2.85, Math.min(CW, CH) * 0.0162));
  const scaleMult = Math.max(0.5, Math.min(2, (Number(backCfg.cardBackStampScale ?? 100) || 100) / 100));
  const centerScale = Number((baseCenterScale * scaleMult).toFixed(2));
  const stampRot = Number.isFinite(Number(backCfg.cardBackStampRotation)) ? Number(backCfg.cardBackStampRotation) : -14;
  const stampWear = Math.max(0, Math.min(100, Number(backCfg.cardBackStampWear ?? 0) || 0));
  const stampOpacity = Math.max(20, Math.min(100, Number(backCfg.cardBackStampOpacity ?? 100) || 100));
  const resolvedStyle = resolveStampStyle(backCfg, null);
  const effBackFill = backCfg.cardBackStampFill || resolvedStyle.fillMode;
  const cleanStyle = {
    ...resolvedStyle,
    ...(backCfg.cardBackStampFill ? { fillMode: backCfg.cardBackStampFill } : {}),
    ...(effBackFill === "tinted"
      ? {
          ...(backCfg.cardBackStampWashLevel !== undefined ? { washLevel: Number(backCfg.cardBackStampWashLevel) } : {}),
          ...(backCfg.cardBackStampWashMode ? { washColorMode: backCfg.cardBackStampWashMode } : {}),
          ...(backCfg.cardBackStampWashColor ? { washColor: backCfg.cardBackStampWashColor } : {})
        }
      : {}),
    wear: stampWear,
    opacity: stampOpacity
  };
  const backStampText = (backCfg.cardBackStampText !== undefined && backCfg.cardBackStampText !== "") ? backCfg.cardBackStampText : (backCfg.stamp || "Soul Fuel");
  const backStampYear = (backCfg.cardBackStampYear !== undefined && backCfg.cardBackStampYear !== "") ? backCfg.cardBackStampYear : (backCfg.stampYear || "2026");
  const stampWearFilterId = stampWear > 0 ? `bsw${uid}` : "";
  const stampWearFilterDef = stampWear > 0
    ? `<filter id="${stampWearFilterId}" x="-12%" y="-12%" width="124%" height="124%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="42" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${(stampWear / 100 * 1.4).toFixed(2)}"/></filter>`
    : "";
  const qrPlan = isVisiting ? { qrText: "", side: "none" } : resolveCardQrPlacement(card || {}, cfg);
  const showBackQr = qrPlan.side === "back";
  const rawMemoryNote = String(card?.notes || "").trim();
  const isMemoryNoteBack = resolveCardKind(card || {}, cfg) === "memory" && Boolean(rawMemoryNote) && card?.printMemoryNote !== false;

  const backQrSize = Math.max(30, Math.min(40, Math.round(Math.min(CW, CH) * 0.225)));
  const backQrX = Number(((CW - backQrSize) / 2).toFixed(2));
  const backQrY = Number((CH - 15 - backQrSize).toFixed(2));
  const backQrMarkup = showBackQr
    ? `<g class="card-qr card-qr-back">${renderQrSvgMarkup(qrPlan.qrText, { x: backQrX, y: backQrY, size: backQrSize, fg: "#111111", bg: "#ffffff", radius: 1.5, quiet: 3 })}<rect x="${backQrX.toFixed(1)}" y="${backQrY.toFixed(1)}" width="${backQrSize.toFixed(1)}" height="${backQrSize.toFixed(1)}" rx="1.5" fill="none" stroke="${T.frame}" stroke-opacity=".28" stroke-width=".5"/></g>`
    : "";

  let centerStamp = "";
  let memoryBackMarkup = "";
  if (isMemoryNoteBack) {
    const noteInk = lum(effectivePaperHex) < 0.45 ? "#f5efe5" : "#1e1b18";
    const noteHeader = [card?.title, card?.loc, card?.year].map(v => String(v || "").trim()).filter(Boolean).join(" · ") || "MEMORY KEEPSAKE";
    const noteHeaderW = CW - 34;
    const noteHeaderSize = fit(noteHeader, 6.4, noteHeaderW, 0.56);
    const hasCustomPostmark = sk !== "none" && Boolean(cardBackOverride?.cardBackStampShape || card?.sk);
    if (hasCustomPostmark) {
      const postmarkStyle = { ...cleanStyle, opacity: Math.min(34, cleanStyle.opacity || 100) };
      centerStamp = renderStampMarkup({
        shapeKey: sk,
        text: backStampText,
        year: backStampYear,
        scale: Number((centerScale * 0.44).toFixed(2)),
        px: CW - 32,
        py: 30,
        rotation: stampRot,
        color: backStampColor,
        wear: stampWear,
        filterId: stampWearFilterId,
        idAttr: "",
        style: postmarkStyle,
        themeBg: effectivePaperHex
      });
    }
    const maxNoteLines = showBackQr ? Math.max(4, Math.floor((backQrY - 52) / 14.5)) : Math.max(6, Math.floor((CH - 58) / 14.5));
    const maxCharsPerLine = Math.max(18, Math.round((CW - 32) / 4.2));
    const noteLines = wrapNoteLines(rawMemoryNote, maxCharsPerLine, maxNoteLines);
    const noteFont = TF.script?.f || "Caveat,cursive,sans-serif";
    let ruleLines = "";
    let textLines = "";
    for (let li = 0; li < noteLines.length; li++) {
      const ly = 54 + li * 14.5;
      ruleLines += `<line x1="16" y1="${(ly + 2.8).toFixed(1)}" x2="${CW - 16}" y2="${(ly + 2.8).toFixed(1)}" stroke="${noteInk}" stroke-opacity=".16" stroke-width=".45"/>`;
      if (noteLines[li]) {
        textLines += `<text x="17" y="${ly.toFixed(1)}" fill="${noteInk}" font-family="${noteFont}" font-weight="700" font-size="9.6" letter-spacing=".2">${esc(noteLines[li])}</text>`;
      }
    }
    memoryBackMarkup = `<g class="card-memory-note-back"><text x="${CW / 2}" y="27" text-anchor="middle" fill="${cardAccent}" font-size="${noteHeaderSize}" font-weight="800" letter-spacing=".6" ${FT}>${esc(noteHeader.toUpperCase())}</text><line x1="16" y1="33.5" x2="${CW - 16}" y2="33.5" stroke="${cardAccent}" stroke-opacity=".38" stroke-width=".65"/>${ruleLines}${textLines}</g>`;
  } else {
    const stampPy = (showBackQr && sk !== "none") ? Number((CH * 0.40).toFixed(1)) : CH / 2;
    centerStamp = sk === "none"
      ? ""
      : renderStampMarkup({
          shapeKey: sk,
          text: backStampText,
          year: backStampYear,
          scale: centerScale,
          px: CW / 2,
          py: stampPy,
          rotation: stampRot,
          color: backStampColor,
          wear: stampWear,
          filterId: stampWearFilterId,
          idAttr: "",
          style: cleanStyle,
          themeBg: effectivePaperHex
        });
  }

  const mk = (cfg.cropMarks && !cfg.one)
    ? cropMarksSvg({ CW, CH, bl, isVisiting, MX, MY })
    : "";

  return `<g class="card-back" data-bi="${slotIndex}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})">
   <defs>${gradDef}${backPaperPat.def}${borderDefs}${stampWearFilterDef}<clipPath id="ck${uid}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs>
   <g clip-path="url(#ck${uid})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${backPaperPat.overlay}</g>
   ${borderRendered.markup}${centerStamp}${memoryBackMarkup}${tex}${backQrMarkup}${mk}</g>`;
}

export function regMarksSvg(W, H, enabled) {
  if (!enabled) return "";
  const m = 14, len = 28;
  return `<g stroke="#000" stroke-width="1.2" fill="none">
    <rect x="${m}" y="${m}" width="12" height="12" fill="#000"/>
    <path d="M${W - m - len} ${m}H${W - m}V${m + len}"/>
    <path d="M${m} ${H - m - len}V${H - m}H${m + len}"/>
    <path d="M${W - m - len} ${H - m}H${W - m}V${H - m - len}"/>
  </g>`;
}

export function tplSvg(lay, regEnabled = false, lockTicketRatio = false) {
  const { W, H, K, CH, COLS, PER, GX, GY, MX, MY, CWp, CHp, isVisiting = false, orientation = "landscape" } = lay;
  let o = "";
  const { PX, PY, PS, PH } = getCardPhotoRect({ isVisiting, orientation, CH, lockTicketRatio });
  for (let j = 0; j < PER; j++) {
    const x = (MX + (j % COLS) * (CWp + GX)).toFixed(2);
    const y = (MY + Math.floor(j / COLS) * (CHp + GY)).toFixed(2);
    const cx = PX + PS / 2, cy = PY + PH / 2;
    o += `<g transform="translate(${x} ${y}) scale(${K})"><rect width="${CW}" height="${CH}" fill="none" stroke="#000" stroke-width=".6"/><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="none" stroke="#555" stroke-width=".5" stroke-dasharray="3 2"/><path d="M${cx - 4.5} ${cy}h9M${cx} ${cy - 4.5}v9" stroke="#d9322f" stroke-width=".6"/><text x="${cx}" y="${cy + 9}" text-anchor="middle" fill="#d9322f" font-size="4.2" font-weight="800" ${FT}>POKE ME</text></g>`;
  }
  return `<svg class="sheet" data-name="cut-template" width="${(W / 2.83465).toFixed(2)}mm" height="${(H / 2.83465).toFixed(2)}mm" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="#fff"/>${regMarksSvg(W, H, regEnabled)}${o}</svg>`;
}

export function cutSvg(lay, cornerRadiusMm = 0, regEnabled = false, lockTicketRatio = false) {
  const { W, H, K, CH, COLS, PER, GX, GY, MX, MY, CWp, CHp, isVisiting = false, orientation = "landscape" } = lay;
  const rx = (+cornerRadiusMm) * 2.83465;
  const { PX, PY, PS, PH } = getCardPhotoRect({ isVisiting, orientation, CH, lockTicketRatio });
  let c = "", p = "";
  for (let j = 0; j < PER; j++) {
    const x = MX + (j % COLS) * (CWp + GX), y = MY + Math.floor(j / COLS) * (CHp + GY);
    c += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${CWp.toFixed(2)}" height="${CHp.toFixed(2)}" rx="${rx}"/>`;
    if (!isVisiting) p += `<circle cx="${(x + 85 * K).toFixed(2)}" cy="${(y + (PY + PH / 2) * K).toFixed(2)}" r="1.4"/>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${(W / 2.83465).toFixed(2)}mm" height="${(H / 2.83465).toFixed(2)}mm">${regMarksSvg(W, H, regEnabled)}<g id="cut" fill="none" stroke="#ff0000" stroke-width=".25">${c}</g><g id="punch" fill="none" stroke="#0000ff" stroke-width=".25">${p}</g></svg>`;
}
