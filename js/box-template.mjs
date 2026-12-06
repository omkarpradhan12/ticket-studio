import { SIZES, isVisitingSize } from "./card-sizes.mjs?v=phase12c-fix3";
import { normalizeExtraStamp, renderStampMarkup } from "./stamps.mjs?v=phase12c-fix3";
import { renderBoxPanelGradient } from "./gradient-renderer.mjs?v=phase12c-fix3";
import { PAPER_PATTERNS, renderPaperPatternMarkup } from "./paper-patterns.mjs?v=phase12c-fix3";

export const BOX_TEMPLATE_STAMP_MAX = 12;
export const BOX_TEMPLATE_STAMP_SCALE_MIN = 30;
export const BOX_TEMPLATE_STAMP_SCALE_MAX = 300;
export const BOX_TEMPLATE_STAMP_DEFAULT_SCALE = 100;

export const BOX_STYLES = Object.freeze({
  tuck: Object.freeze({ id: "tuck", label: "Classic Tuck Box" }),
  slipcase: Object.freeze({ id: "slipcase", label: "Slipcase + Pull Drawer" }),
  telescope: Object.freeze({ id: "telescope", label: "Two-Piece Lid & Base" }),
  caddy: Object.freeze({ id: "caddy", label: "Desktop Display Caddy" })
});

export const BOX_THICKNESS_PRESETS = Object.freeze({
  light: Object.freeze({ id: "light", label: "Light paper (~0.25 mm)", caliperMm: 0.25 }),
  standard: Object.freeze({ id: "standard", label: "Standard card stock (~0.35 mm)", caliperMm: 0.35 }),
  heavy: Object.freeze({ id: "heavy", label: "Heavy matte stock (~0.45 mm)", caliperMm: 0.45 }),
  sleeved: Object.freeze({ id: "sleeved", label: "Sleeved cards (~0.60 mm)", caliperMm: 0.60 }),
  custom: Object.freeze({ id: "custom", label: "Custom stack height (measure in mm)", caliperMm: 0.35 })
});

export const BOX_FONT_STACKS = Object.freeze({
  pirata: { f: "'Pirata One',Georgia,serif", w: 400 },
  playfair: { f: "'Playfair Display',Georgia,serif", w: 900 },
  georgia: { f: "Georgia,'Palatino Linotype','Times New Roman',serif", w: 700 },
  mont: { f: "Montserrat,Arial,sans-serif", w: 800 },
  trebuchet: { f: "'Trebuchet MS','Gill Sans','Segoe UI',sans-serif", w: 700 },
  bebas: { f: "'Bebas Neue',Impact,sans-serif", w: 400 },
  impact: { f: "'Oswald','Impact','Arial Narrow Bold',sans-serif", w: 700 },
  script: { f: "'Caveat','Segoe Script','Brush Script MT','Bradley Hand',cursive", w: 700 },
  scrawl: { f: "'Reenie Beanie','Covered By Your Grace','Ink Free','Segoe Print',cursive", w: 400 },
  rough: { f: "'Rock Salt','Ink Free','Comic Sans MS',cursive", w: 400 },
  calligraphy: { f: "'Great Vibes','Edwardian Script ITC','French Script MT','Lucida Calligraphy',cursive", w: 400 },
  brush: { f: "'Dancing Script','Brush Script MT','Lucida Handwriting','Segoe Script',cursive", w: 700 },
  marker: { f: "'Permanent Marker','Segoe Print','Ink Free','Comic Sans MS',cursive", w: 400 },
  type: { f: "'Special Elite','Courier New',monospace", w: 400 },
  courier: { f: "'Courier New',monospace", w: 700 },
  consolas: { f: "'Space Mono','Consolas','Lucida Console',monospace", w: 700 }
});

const BOX_PAPER_SPECS = Object.freeze({
  a4: Object.freeze({
    id: "a4",
    label: "A4",
    portrait: Object.freeze({ widthMm: 210, heightMm: 297, orientation: "portrait" }),
    landscape: Object.freeze({ widthMm: 297, heightMm: 210, orientation: "landscape" })
  }),
  letter: Object.freeze({
    id: "letter",
    label: "US Letter",
    portrait: Object.freeze({ widthMm: 215.9, heightMm: 279.4, orientation: "portrait" }),
    landscape: Object.freeze({ widthMm: 279.4, heightMm: 215.9, orientation: "landscape" })
  })
});

const BOX_TEMPLATE_APPEARANCE_DEFAULTS = Object.freeze({
  useGradient: false,
  samePanelColors: false,
  colorLids: true,
  bleedEnabled: true,
  frontColor: "#ffffff",
  frontGradientColor: "#f5a623",
  frontGradientStops: Object.freeze(["#ffffff", "#f5a623"]),
  frontGradientStopOffsets: Object.freeze([0, 100]),
  backColor: "#ffffff",
  backGradientColor: "#f5a623",
  backGradientStops: Object.freeze(["#ffffff", "#f5a623"]),
  backGradientStopOffsets: Object.freeze([0, 100]),
  gradientMode: "linear",
  gradientAngle: 0,
  gradientSpread: 100,
  paperPattern: "none",
  paperPatternOpacity: 24,
  borderColor: "#adb5bd",
  borderWidth: 0.2,
  stampColor: "#d9322f",
  stamps: Object.freeze([]),
  frontTitle: "",
  frontSubtitle: "",
  spineText: "",
  lidText: "",
  textFont: "pirata",
  textColor: "#1c1917",
  textScale: 100
});

export const BOX_TEMPLATE_DEFAULTS = Object.freeze({
  boxStyle: "tuck",
  paperSize: "a4",
  thicknessPreset: "standard",
  paperGsm: 300,
  customDepthMm: 18,
  targetCards: 48,
  appearance: BOX_TEMPLATE_APPEARANCE_DEFAULTS
});

const BOX_GLUE_TAB_MM = 12;
const BOX_FACE_WIDTH_CLEARANCE_MM = 6;
const BOX_FACE_HEIGHT_CLEARANCE_MM = 8;
const BOX_TUCK_MM = 15;
const BOX_JOIN_TAB_MM = 12;
const BOX_BLEED_MM = 1.5;
const BOX_PRINT_MARGIN_MM = 6;
const BOX_PAGE_HEADER_MM = 10;
const BOX_PAGE_FOOTER_MM = 14;
const MAX_BOX_TARGET_CARDS = 500;
const VALID_BOX_PATTERNS = new Set(PAPER_PATTERNS.map(pattern => pattern.id));
const VALID_BOX_FONTS = new Set(Object.keys(BOX_FONT_STACKS));
const BOX_STAMP_POSITIONS = [
  [0.5, 0.5], [0.28, 0.32], [0.72, 0.32], [0.28, 0.68],
  [0.72, 0.68], [0.5, 0.28], [0.5, 0.72], [0.28, 0.5],
  [0.72, 0.5], [0.4, 0.4], [0.6, 0.4], [0.4, 0.6]
];
const GSM_CALIPER_MM = [
  [100, 0.12],
  [200, 0.23],
  [300, 0.35],
  [400, 0.48],
  [500, 0.61],
  [600, 0.74],
  [700, 0.87]
];

function boxHex(value, fallback) {
  const hex = String(value || "").trim();
  return /^#[\da-f]{6}$/i.test(hex) ? hex.toLowerCase() : fallback;
}

function escapeXml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function boxTextField(value, maxLen = 80) {
  return String(value || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen);
}

function boxGradientStops(raw, fallback) {
  if (!Array.isArray(raw) || raw.length < 2) return fallback.slice();
  return raw.slice(0, 4).map((hex, index) => boxHex(hex, fallback[index] || fallback[fallback.length - 1]));
}

function boxGradientOffsets(raw, count) {
  if (!Array.isArray(raw) || raw.length !== count) {
    return Array.from({ length: count }, (_, index) => Math.round(index / (count - 1) * 100));
  }
  return raw.map(offset => {
    const number = Number(offset);
    return Number.isFinite(number) ? Math.round(Math.max(0, Math.min(100, number))) : 0;
  });
}

function boxColorLuminance(hex) {
  const channels = [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function legacyPresetFromGsm(gsm) {
  if (!Number.isFinite(gsm)) return "standard";
  if (gsm <= 225) return "light";
  if (gsm <= 375) return "standard";
  if (gsm <= 525) return "heavy";
  return "sleeved";
}

export function estimateCardCaliperMm(paperGsmOrPreset = "standard") {
  if (typeof paperGsmOrPreset === "string" && BOX_THICKNESS_PRESETS[paperGsmOrPreset]) {
    return BOX_THICKNESS_PRESETS[paperGsmOrPreset].caliperMm;
  }
  const gsm = Math.max(100, Math.min(700, Number(paperGsmOrPreset) || BOX_TEMPLATE_DEFAULTS.paperGsm));
  for (let index = 1; index < GSM_CALIPER_MM.length; index++) {
    const [upperGsm, upperMm] = GSM_CALIPER_MM[index];
    if (gsm <= upperGsm) {
      const [lowerGsm, lowerMm] = GSM_CALIPER_MM[index - 1];
      const ratio = (gsm - lowerGsm) / (upperGsm - lowerGsm);
      return Math.round((lowerMm + (upperMm - lowerMm) * ratio) * 100) / 100;
    }
  }
  return GSM_CALIPER_MM.at(-1)[1];
}

export function estimateCardsInBox(depthMm, paperGsmOrPreset = "standard") {
  const depth = Number(depthMm);
  if (!Number.isFinite(depth) || depth <= 1) return 0;
  const caliper = estimateCardCaliperMm(paperGsmOrPreset);
  return Math.floor((depth - 1) / caliper + 1e-9);
}

export function sanitizeBoxTemplateStamps(rawList) {
  if (!Array.isArray(rawList)) return [];
  const stamps = [];
  for (let index = 0; index < rawList.length && stamps.length < BOX_TEMPLATE_STAMP_MAX; index++) {
    const stamp = normalizeExtraStamp(rawList[index], index);
    if (!stamp) continue;
    const [defaultX, defaultY] = BOX_STAMP_POSITIONS[stamps.length];
    const rawScale = rawList[index]?.scale;
    const parsedScale = Number(rawScale);
    const rawPanel = rawList[index]?.panel;
    stamps.push({
      ...stamp,
      panel: ["both", "front", "back"].includes(rawPanel) ? rawPanel : "both",
      fillMode: ["outline", "tinted", "solid"].includes(stamp.fillMode) ? stamp.fillMode : "outline",
      scale: rawScale != null && Number.isFinite(parsedScale)
        ? Math.round(Math.max(BOX_TEMPLATE_STAMP_SCALE_MIN, Math.min(BOX_TEMPLATE_STAMP_SCALE_MAX, parsedScale)))
        : stamp.scale,
      x: Math.max(0.1, Math.min(0.9, stamp.x ?? defaultX)),
      y: Math.max(0.1, Math.min(0.9, stamp.y ?? defaultY))
    });
  }
  return stamps;
}

export function clampBoxStampPosition(x, y, scale, panelWidth, panelHeight) {
  const halfStamp = Math.min(panelWidth, panelHeight) * 0.25 * (scale / 100) + 0.5;
  const clampAxis = (position, panelSize) => {
    const edge = Math.max(0.1, halfStamp / panelSize);
    if (edge >= 0.5) return 0.5;
    return Math.max(edge, Math.min(1 - edge, position));
  };
  return {
    x: Number(clampAxis(x, panelWidth).toFixed(4)),
    y: Number(clampAxis(y, panelHeight).toFixed(4))
  };
}

function normalizeBoxAppearance(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const angle = Number(source.gradientAngle);
  const spread = Number(source.gradientSpread);
  const width = Number(source.borderWidth);
  const gradientModes = ["linear", "radial", "diagonal", "wave", "top", "bottom"];
  const frontColor = boxHex(source.frontColor, BOX_TEMPLATE_APPEARANCE_DEFAULTS.frontColor);
  const frontGradientColor = boxHex(source.frontGradientColor, BOX_TEMPLATE_APPEARANCE_DEFAULTS.frontGradientColor);
  const backColor = boxHex(source.backColor, BOX_TEMPLATE_APPEARANCE_DEFAULTS.backColor);
  const backGradientColor = boxHex(source.backGradientColor, BOX_TEMPLATE_APPEARANCE_DEFAULTS.backGradientColor);
  const frontGradientStops = boxGradientStops(source.frontGradientStops, [frontColor, frontGradientColor]);
  const samePanelColors = source.samePanelColors === true;
  let backGradientStops = boxGradientStops(source.backGradientStops, [backColor, backGradientColor]);
  if (samePanelColors) backGradientStops = frontGradientStops.slice();
  const normalizedBackColor = samePanelColors ? frontColor : backColor;
  const normalizedBackGradientColor = samePanelColors ? frontGradientStops[frontGradientStops.length - 1] : backGradientColor;
  const patternOpacity = Number(source.paperPatternOpacity);
  const rawTextScale = Number(source.textScale);
  return {
    useGradient: source.useGradient === true,
    samePanelColors,
    colorLids: source.colorLids !== false,
    bleedEnabled: source.bleedEnabled !== false,
    frontColor,
    frontGradientColor,
    frontGradientStops,
    frontGradientStopOffsets: boxGradientOffsets(source.frontGradientStopOffsets, frontGradientStops.length),
    backColor: normalizedBackColor,
    backGradientColor: normalizedBackGradientColor,
    backGradientStops,
    backGradientStopOffsets: boxGradientOffsets(source.backGradientStopOffsets, backGradientStops.length),
    gradientMode: gradientModes.includes(source.gradientMode) ? source.gradientMode : BOX_TEMPLATE_APPEARANCE_DEFAULTS.gradientMode,
    gradientAngle: Number.isFinite(angle) ? Math.round(Math.max(0, Math.min(360, angle))) : BOX_TEMPLATE_APPEARANCE_DEFAULTS.gradientAngle,
    gradientSpread: Number.isFinite(spread) ? Math.round(Math.max(10, Math.min(100, spread))) : BOX_TEMPLATE_APPEARANCE_DEFAULTS.gradientSpread,
    paperPattern: VALID_BOX_PATTERNS.has(source.paperPattern) ? source.paperPattern : BOX_TEMPLATE_APPEARANCE_DEFAULTS.paperPattern,
    paperPatternOpacity: Number.isFinite(patternOpacity)
      ? Math.round(Math.max(0, Math.min(100, patternOpacity)))
      : BOX_TEMPLATE_APPEARANCE_DEFAULTS.paperPatternOpacity,
    borderColor: boxHex(source.borderColor, BOX_TEMPLATE_APPEARANCE_DEFAULTS.borderColor),
    borderWidth: Number.isFinite(width)
      ? Math.round(Math.max(0, Math.min(3, width)) * 10) / 10
      : BOX_TEMPLATE_APPEARANCE_DEFAULTS.borderWidth,
    stampColor: boxHex(source.stampColor, BOX_TEMPLATE_APPEARANCE_DEFAULTS.stampColor),
    stamps: sanitizeBoxTemplateStamps(source.stamps),
    frontTitle: boxTextField(source.frontTitle, 64),
    frontSubtitle: boxTextField(source.frontSubtitle, 80),
    spineText: boxTextField(source.spineText, 48),
    lidText: boxTextField(source.lidText, 48),
    textFont: VALID_BOX_FONTS.has(source.textFont) ? source.textFont : BOX_TEMPLATE_APPEARANCE_DEFAULTS.textFont,
    textColor: boxHex(source.textColor, BOX_TEMPLATE_APPEARANCE_DEFAULTS.textColor),
    textScale: Number.isFinite(rawTextScale) ? Math.round(Math.max(70, Math.min(130, rawTextScale))) : BOX_TEMPLATE_APPEARANCE_DEFAULTS.textScale
  };
}

export function normalizeBoxTemplateSettings(raw = {}) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const gsmNum = Number(source.paperGsm);
  const paperGsm = Number.isFinite(gsmNum)
    ? Math.max(100, Math.min(700, Math.round(gsmNum / 50) * 50))
    : BOX_TEMPLATE_DEFAULTS.paperGsm;
  const rawPreset = typeof source.thicknessPreset === "string" ? source.thicknessPreset.trim() : "";
  const thicknessPreset = BOX_THICKNESS_PRESETS[rawPreset]
    ? rawPreset
    : (source.paperGsm !== undefined && Number.isFinite(gsmNum) ? legacyPresetFromGsm(paperGsm) : BOX_TEMPLATE_DEFAULTS.thicknessPreset);
  const rawCustomDepth = Number(source.customDepthMm);
  const customDepthMm = Number.isFinite(rawCustomDepth)
    ? Math.round(Math.max(3, Math.min(80, rawCustomDepth)) * 2) / 2
    : BOX_TEMPLATE_DEFAULTS.customDepthMm;
  const targetCards = Number(source.targetCards);
  return {
    boxStyle: BOX_STYLES[source.boxStyle] ? source.boxStyle : BOX_TEMPLATE_DEFAULTS.boxStyle,
    paperSize: source.paperSize === "letter" ? "letter" : BOX_TEMPLATE_DEFAULTS.paperSize,
    thicknessPreset,
    paperGsm,
    customDepthMm,
    targetCards: Number.isFinite(targetCards)
      ? Math.max(1, Math.min(MAX_BOX_TARGET_CARDS, Math.round(targetCards)))
      : BOX_TEMPLATE_DEFAULTS.targetCards,
    appearance: normalizeBoxAppearance(source.appearance)
  };
}

function usableBounds(page) {
  return {
    w: page.widthMm - 2 * BOX_PRINT_MARGIN_MM,
    h: page.heightMm - BOX_PAGE_HEADER_MM - BOX_PAGE_FOOTER_MM
  };
}

function chooseSinglePage(widthMm, heightMm, paperSpec) {
  const port = usableBounds(paperSpec.portrait);
  const land = usableBounds(paperSpec.landscape);
  if (widthMm <= port.w && heightMm <= port.h) return paperSpec.portrait;
  if (widthMm <= land.w && heightMm <= land.h) return paperSpec.landscape;
  return null;
}

function computeStylePagePlan(boxStyle, faceWidthMm, faceHeightMm, depthMm, paperSpec) {
  const port = usableBounds(paperSpec.portrait);
  const land = usableBounds(paperSpec.landscape);

  if (boxStyle === "slipcase") {
    const sleeveW = faceWidthMm + 1.6;
    const sleeveH = faceHeightMm + 1.6;
    const sleeveD = depthMm + 1.2;
    const sleeveFlatW = BOX_GLUE_TAB_MM + (2 * sleeveD) + (2 * sleeveW);
    const trayFlatW = faceWidthMm + (2 * depthMm);
    const trayFlatH = faceHeightMm + (2 * depthMm);
    const gap = 8;
    // Stacked vertical or side-by-side on 1 page
    const stackedH = sleeveH + gap + trayFlatH;
    const stackedW = Math.max(sleeveFlatW, trayFlatW);
    const onePage = chooseSinglePage(stackedW, stackedH, paperSpec);
    if (onePage) {
      return { page: onePage, pageCount: 1, layoutMode: "single", flatWidthMm: stackedW, flatHeightMm: stackedH };
    }
    const sleevePage = chooseSinglePage(sleeveFlatW, sleeveH, paperSpec);
    const trayPage = chooseSinglePage(trayFlatW, trayFlatH, paperSpec);
    if (sleevePage && trayPage) {
      return {
        page: sleevePage,
        pageCount: 2,
        layoutMode: "split-parts",
        partPages: [sleevePage, trayPage],
        flatWidthMm: Math.max(sleeveFlatW, trayFlatW),
        flatHeightMm: Math.max(sleeveH, trayFlatH)
      };
    }
    return { page: paperSpec.portrait, pageCount: 0, layoutMode: "overflow", flatWidthMm: stackedW, flatHeightMm: stackedH };
  }

  if (boxStyle === "telescope") {
    const lidD = Math.min(depthMm, Math.max(10, Math.round(depthMm * 0.72 * 10) / 10));
    const lidFlatW = (faceWidthMm + 2) + (2 * lidD);
    const lidFlatH = (faceHeightMm + 2) + (2 * lidD);
    const baseFlatW = faceWidthMm + (2 * depthMm);
    const baseFlatH = faceHeightMm + (2 * depthMm);
    const gap = 8;
    const sideW = lidFlatW + gap + baseFlatW;
    const sideH = Math.max(lidFlatH, baseFlatH);
    const stackW = Math.max(lidFlatW, baseFlatW);
    const stackH = lidFlatH + gap + baseFlatH;
    const oneSide = chooseSinglePage(sideW, sideH, paperSpec);
    const oneStack = oneSide || chooseSinglePage(stackW, stackH, paperSpec);
    if (oneStack) {
      return {
        page: oneStack,
        pageCount: 1,
        layoutMode: oneSide ? "single-side" : "single-stack",
        flatWidthMm: oneSide ? sideW : stackW,
        flatHeightMm: oneSide ? sideH : stackH
      };
    }
    const lidPage = chooseSinglePage(lidFlatW, lidFlatH, paperSpec);
    const basePage = chooseSinglePage(baseFlatW, baseFlatH, paperSpec);
    if (lidPage && basePage) {
      return {
        page: lidPage,
        pageCount: 2,
        layoutMode: "split-parts",
        partPages: [lidPage, basePage],
        flatWidthMm: Math.max(lidFlatW, baseFlatW),
        flatHeightMm: Math.max(lidFlatH, baseFlatH)
      };
    }
    return { page: paperSpec.portrait, pageCount: 0, layoutMode: "overflow", flatWidthMm: baseFlatW, flatHeightMm: baseFlatH };
  }

  if (boxStyle === "caddy") {
    const flatW = BOX_GLUE_TAB_MM + (2 * depthMm) + (2 * faceWidthMm);
    const flatH = faceHeightMm + depthMm;
    const onePage = chooseSinglePage(flatW, flatH, paperSpec);
    if (onePage) {
      return { page: onePage, pageCount: 1, layoutMode: "single", flatWidthMm: flatW, flatHeightMm: flatH };
    }
    const frontSectionW = BOX_GLUE_TAB_MM + depthMm + faceWidthMm;
    const backSectionW = BOX_JOIN_TAB_MM + depthMm + faceWidthMm;
    const splitPage = chooseSinglePage(Math.max(frontSectionW, backSectionW), flatH, paperSpec);
    if (splitPage) {
      return {
        page: splitPage,
        pageCount: 2,
        layoutMode: "split-halves",
        partPages: [splitPage, splitPage],
        flatWidthMm: flatW,
        flatHeightMm: flatH,
        splitX: frontSectionW
      };
    }
    return { page: paperSpec.portrait, pageCount: 0, layoutMode: "overflow", flatWidthMm: flatW, flatHeightMm: flatH };
  }

  // Default: "tuck"
  const flatW = BOX_GLUE_TAB_MM + (2 * depthMm) + (2 * faceWidthMm);
  const flatH = faceHeightMm + (2 * (depthMm + BOX_TUCK_MM));
  const splitX = BOX_GLUE_TAB_MM + depthMm + faceWidthMm;
  const frontSectionWidthMm = splitX;
  const backSectionWidthMm = flatW - splitX + BOX_JOIN_TAB_MM;
  const fitsPortrait = flatW <= port.w && flatH <= port.h;
  const fitsLandscape = flatW <= land.w && flatH <= land.h;
  if (fitsPortrait || fitsLandscape) {
    return {
      page: fitsPortrait ? paperSpec.portrait : paperSpec.landscape,
      pageCount: 1,
      layoutMode: "single",
      flatWidthMm: flatW,
      flatHeightMm: flatH,
      splitX,
      frontSectionWidthMm,
      backSectionWidthMm
    };
  }
  const fitsTwoPortrait = Math.max(frontSectionWidthMm, backSectionWidthMm) <= port.w && flatH <= port.h;
  const fitsTwoLandscape = !fitsTwoPortrait && Math.max(frontSectionWidthMm, backSectionWidthMm) <= land.w && flatH <= land.h;
  if (fitsTwoPortrait || fitsTwoLandscape) {
    const splitPage = fitsTwoPortrait ? paperSpec.portrait : paperSpec.landscape;
    return {
      page: splitPage,
      pageCount: 2,
      layoutMode: "split-halves",
      partPages: [splitPage, splitPage],
      flatWidthMm: flatW,
      flatHeightMm: flatH,
      splitX,
      frontSectionWidthMm,
      backSectionWidthMm
    };
  }
  return {
    page: paperSpec.portrait,
    pageCount: 0,
    layoutMode: "overflow",
    flatWidthMm: flatW,
    flatHeightMm: flatH,
    splitX,
    frontSectionWidthMm,
    backSectionWidthMm
  };
}

function computeMaxDepthForStyle(boxStyle, faceWidthMm, faceHeightMm, paperSpec) {
  const port = usableBounds(paperSpec.portrait);
  const land = usableBounds(paperSpec.landscape);

  if (boxStyle === "slipcase") {
    const sleeveW = faceWidthMm + 1.6;
    const maxW = Math.max(port.w, land.w);
    const maxH = Math.max(port.h, land.h);
    return Math.max(2, Math.min(
      (maxW - BOX_GLUE_TAB_MM - 2 * sleeveW) / 2 - 1.2,
      (maxW - faceWidthMm) / 2,
      (maxH - faceHeightMm) / 2
    ));
  }
  if (boxStyle === "telescope") {
    const maxW = Math.max(port.w, land.w);
    const maxH = Math.max(port.h, land.h);
    return Math.max(2, Math.min((maxW - faceWidthMm) / 2, (maxH - faceHeightMm) / 2));
  }
  if (boxStyle === "caddy") {
    return Math.max(2, Math.min(
      port.w - BOX_GLUE_TAB_MM - faceWidthMm,
      land.w - BOX_GLUE_TAB_MM - faceWidthMm,
      Math.max(port.h, land.h) - faceHeightMm
    ));
  }

  // "tuck"
  const maxOne = [
    Math.min((port.w - BOX_GLUE_TAB_MM - 2 * faceWidthMm) / 2, (port.h - faceHeightMm) / 2 - BOX_TUCK_MM),
    Math.min((land.w - BOX_GLUE_TAB_MM - 2 * faceWidthMm) / 2, (land.h - faceHeightMm) / 2 - BOX_TUCK_MM)
  ];
  const maxTwo = [
    Math.min(port.w - BOX_GLUE_TAB_MM - faceWidthMm, (port.h - faceHeightMm) / 2 - BOX_TUCK_MM),
    Math.min(land.w - BOX_GLUE_TAB_MM - faceWidthMm, (land.h - faceHeightMm) / 2 - BOX_TUCK_MM)
  ];
  return Math.max(0, ...maxOne, ...maxTwo);
}

export function getBoxTemplateDimensions(cardSize = "ticket", orientation = "landscape", rawSettings = {}) {
  const dimensions = SIZES[cardSize] || SIZES.ticket;
  const [rawWidth, rawHeight] = dimensions;
  const visiting = isVisitingSize(cardSize);
  const cardWidthMm = visiting && orientation === "portrait"
    ? Math.min(rawWidth, rawHeight)
    : visiting ? Math.max(rawWidth, rawHeight) : rawWidth;
  const cardHeightMm = visiting && orientation === "portrait"
    ? Math.max(rawWidth, rawHeight)
    : visiting ? Math.min(rawWidth, rawHeight) : rawHeight;
  const settings = normalizeBoxTemplateSettings(rawSettings);
  const { boxStyle, paperSize, thicknessPreset, customDepthMm, targetCards, appearance } = settings;
  const paperSpec = BOX_PAPER_SPECS[paperSize] || BOX_PAPER_SPECS.a4;
  const cardCaliperMm = estimateCardCaliperMm(thicknessPreset === "custom" ? "standard" : thicknessPreset);
  const depthMm = thicknessPreset === "custom"
    ? Math.round((customDepthMm + 1) * 100) / 100
    : Math.round((targetCards * cardCaliperMm + 1) * 100) / 100;
  const faceWidthMm = cardWidthMm + BOX_FACE_WIDTH_CLEARANCE_MM;
  const faceHeightMm = cardHeightMm + BOX_FACE_HEIGHT_CLEARANCE_MM;
  const plan = computeStylePagePlan(boxStyle, faceWidthMm, faceHeightMm, depthMm, paperSpec);
  const maxDepthMm = computeMaxDepthForStyle(boxStyle, faceWidthMm, faceHeightMm, paperSpec);
  const maxCards = Math.min(
    MAX_BOX_TARGET_CARDS,
    Math.max(0, Math.floor((maxDepthMm - 1) / cardCaliperMm))
  );
  const resolvedCount = thicknessPreset === "custom"
    ? estimateCardsInBox(depthMm, "standard")
    : targetCards;

  return {
    boxStyle,
    styleLabel: BOX_STYLES[boxStyle]?.label || BOX_STYLES.tuck.label,
    paperSize: paperSpec.id,
    paperLabel: paperSpec.label,
    thicknessPreset,
    customDepthMm,
    cardWidthMm,
    cardHeightMm,
    faceWidthMm,
    faceHeightMm,
    depthMm,
    maxDepthMm: Math.round(maxDepthMm * 10) / 10,
    paperGsm: settings.paperGsm,
    targetCards: resolvedCount,
    appearance,
    cardCaliperMm,
    flatWidthMm: plan.flatWidthMm,
    flatHeightMm: plan.flatHeightMm,
    page: plan.page,
    pageCount: plan.pageCount,
    layoutMode: plan.layoutMode,
    partPages: plan.partPages || [plan.page],
    maxCards,
    splitX: plan.splitX || 0,
    frontSectionWidthMm: plan.frontSectionWidthMm || plan.flatWidthMm,
    backSectionWidthMm: plan.backSectionWidthMm || plan.flatWidthMm
  };
}

function line(x1, y1, x2, y2, className = "fold") {
  return `<line class="${className}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
}

function text(value, x, y, { rotate = null, size = 3.5, fill = "" } = {}) {
  const transform = rotate === null ? "" : ` transform="rotate(${rotate} ${x} ${y})"`;
  const fillStyle = fill ? `;fill:${fill}` : "";
  return `<text class="label"${transform} x="${x}" y="${y}" style="font-size:${size}px${fillStyle}">${value}</text>`;
}

function wrapBoxLines(rawText, maxCharsPerLine, maxLines = 3) {
  const words = String(rawText || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) current = word;
    else if ((current.length + 1 + word.length) <= maxCharsPerLine) current += " " + word;
    else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  const consumed = lines.join(" ").split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(consumed).join(" ");
  if (remaining && lines.length < maxLines) lines.push(remaining);
  return lines.slice(0, maxLines);
}

function renderBoxTypography({ appearance, frontCenter, faceWidthMm, faceHeightMm, bodyTop, leftSideCenter, rightSideCenter, depthMm, lidCenterY = null, frontTitleOffsetFactor = 0.52 }) {
  const scaleFactor = (Number(appearance.textScale) || 100) / 100;
  const fontSpec = BOX_FONT_STACKS[appearance.textFont] || BOX_FONT_STACKS.pirata;
  const fontFamily = escapeXml(fontSpec.f);
  const fontWeight = fontSpec.w;
  const color = appearance.textColor;
  const parts = [];

  if (appearance.frontTitle || appearance.frontSubtitle) {
    const titleSize = Math.max(3.6, Math.min(faceWidthMm * 0.145, 9.2) * scaleFactor);
    const subSize = Math.max(2.3, Math.min(faceWidthMm * 0.065, 4.2) * scaleFactor);
    const approxChars = Math.max(8, Math.floor((faceWidthMm * 0.84) / (titleSize * 0.56)));
    const titleLines = wrapBoxLines(appearance.frontTitle, approxChars, 2);
    const lineHeight = titleSize * 1.16;
    const totalBlockHeight = titleLines.length * lineHeight + (appearance.frontSubtitle ? subSize * 1.45 : 0);
    const blockCenterY = bodyTop + faceHeightMm * frontTitleOffsetFactor;
    let cursorY = blockCenterY - totalBlockHeight / 2 + titleSize * 0.48;

    titleLines.forEach(lineText => {
      parts.push(
        `<text x="${frontCenter.toFixed(2)}" y="${cursorY.toFixed(2)}" text-anchor="middle" dominant-baseline="middle" fill="${color}" style="font-family:${fontFamily};font-weight:${fontWeight};font-size:${titleSize.toFixed(2)}px">${escapeXml(lineText)}</text>`
      );
      cursorY += lineHeight;
    });

    if (appearance.frontSubtitle) {
      const subY = cursorY + subSize * 0.25;
      parts.push(
        `<text x="${frontCenter.toFixed(2)}" y="${subY.toFixed(2)}" text-anchor="middle" dominant-baseline="middle" fill="${color}" opacity="0.86" style="font-family:Montserrat,Arial,sans-serif;font-weight:700;font-size:${subSize.toFixed(2)}px;letter-spacing:0.08em">${escapeXml(appearance.frontSubtitle)}</text>`
      );
    }
  }

  if (appearance.spineText && depthMm >= 4.5) {
    const spineSize = Math.max(1.8, Math.min(depthMm * 0.56, 4.2) * Math.min(scaleFactor, 1.15));
    const midY = bodyTop + faceHeightMm / 2;
    const centers = [];
    if (leftSideCenter != null) centers.push([leftSideCenter, -90]);
    if (rightSideCenter != null) centers.push([rightSideCenter, 90]);
    for (const [cx, angle] of centers) {
      parts.push(
        `<text x="${cx.toFixed(2)}" y="${midY.toFixed(2)}" transform="rotate(${angle} ${cx.toFixed(2)} ${midY.toFixed(2)})" text-anchor="middle" dominant-baseline="middle" fill="${color}" style="font-family:${fontFamily};font-weight:${fontWeight};font-size:${spineSize.toFixed(2)}px;letter-spacing:0.06em">${escapeXml(appearance.spineText)}</text>`
      );
    }
  }

  if (appearance.lidText && lidCenterY != null && depthMm >= 4.5) {
    const lidSize = Math.max(1.9, Math.min(depthMm * 0.52, faceWidthMm * 0.085, 4.4) * Math.min(scaleFactor, 1.15));
    parts.push(
      `<text x="${frontCenter.toFixed(2)}" y="${lidCenterY.toFixed(2)}" text-anchor="middle" dominant-baseline="middle" fill="${color}" style="font-family:${fontFamily};font-weight:${fontWeight};font-size:${lidSize.toFixed(2)}px;letter-spacing:0.04em">${escapeXml(appearance.lidText)}</text>`
    );
  }

  return parts.join("");
}

function renderBoxPanelRect(x, y, faceWidthMm, faceHeightMm, appearance, panel, gradientId) {
  const color = appearance[`${panel}Color`];
  const gradient = appearance.useGradient;
  const unchanged = !gradient
    && color === BOX_TEMPLATE_APPEARANCE_DEFAULTS[`${panel}Color`]
    && appearance.borderColor === BOX_TEMPLATE_APPEARANCE_DEFAULTS.borderColor
    && appearance.borderWidth === BOX_TEMPLATE_APPEARANCE_DEFAULTS.borderWidth;
  if (unchanged) return `<rect class="panel" x="${x}" y="${y}" width="${faceWidthMm}" height="${faceHeightMm}"/>`;
  const fill = gradient ? `url(#${gradientId})` : color;
  return `<rect class="panel" x="${x}" y="${y}" width="${faceWidthMm}" height="${faceHeightMm}" style="fill:${fill};stroke:${appearance.borderColor};stroke-width:${appearance.borderWidth}"/>`;
}

function renderBoxSideRect(x, y, depthMm, faceHeightMm, appearance, panel, gradientId) {
  const color = appearance[`${panel}Color`];
  const fill = appearance.useGradient ? `url(#${gradientId})` : color;
  return `<rect class="panel side-panel" x="${x}" y="${y}" width="${depthMm}" height="${faceHeightMm}" style="fill:${fill};stroke:${appearance.borderColor};stroke-width:${appearance.borderWidth}"/>`;
}

function renderBoxPanelStamps({ stamps, panel, pageKey, panelX, bodyTop, faceWidthMm, faceHeightMm, appearance, interactive }) {
  const rendered = [];
  for (let index = 0; index < stamps.length; index++) {
    const stamp = stamps[index];
    const targetPanel = stamp.panel || "both";
    if (targetPanel !== "both" && targetPanel !== panel) continue;
    const scale = Math.min(faceWidthMm, faceHeightMm) * 0.5 * (stamp.scale / 100) / 40;
    const { x, y } = clampBoxStampPosition(stamp.x, stamp.y, stamp.scale, faceWidthMm, faceHeightMm);
    const color = stamp.autoColor ? appearance.stampColor : stamp.color;
    const panelColor = appearance[`${panel}Color`];
    const px = panelX + x * faceWidthMm;
    const py = bodyTop + y * faceHeightMm;
    const rotation = Number(stamp.r) || 0;
    const transform = `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${rotation.toFixed(1)}) scale(${scale})`;
    const artwork = renderStampMarkup({
      shapeKey: stamp.shape,
      text: stamp.text,
      year: stamp.year,
      scale,
      px,
      py,
      rotation,
      color,
      idAttr: `box-stamp-${pageKey}-${panel}-${index}`,
      style: {
        fillMode: stamp.fillMode,
        opacity: 95,
        innerRing: true,
        showYear: Boolean(stamp.year)
      },
      themeBg: panelColor
    });
    const handles = interactive
      ? `<g class="box-stamp-handles" transform="${transform}">
          <circle class="box-stamp-hit" cx="0" cy="0" r="22" aria-label="Move box stamp ${index + 1}"/>
          <path class="box-stamp-rotate-line" d="M0 -20V-34"/>
          <circle class="box-stamp-rot-hit" cx="0" cy="-34" r="5" aria-label="Rotate box stamp ${index + 1}"/>
        </g>`
      : "";
    rendered.push(`<g class="box-stamp-target" data-box-stamp-index="${index}" data-box-panel="${panel}" data-x="${x}" data-y="${y}" data-r="${rotation}" data-scale="${scale}" data-panel-x="${panelX}" data-panel-y="${bodyTop}" data-panel-width="${faceWidthMm}" data-panel-height="${faceHeightMm}"><g class="box-stamp-art">${artwork}</g>${handles}</g>`);
  }
  return rendered.join("");
}

function isBoxAppearanceCustomized(appearance) {
  return appearance.useGradient
    || appearance.frontColor !== BOX_TEMPLATE_APPEARANCE_DEFAULTS.frontColor
    || appearance.backColor !== BOX_TEMPLATE_APPEARANCE_DEFAULTS.backColor
    || (appearance.paperPattern !== "none" && appearance.paperPatternOpacity > 0)
    || appearance.borderColor !== BOX_TEMPLATE_APPEARANCE_DEFAULTS.borderColor
    || appearance.borderWidth !== BOX_TEMPLATE_APPEARANCE_DEFAULTS.borderWidth
    || appearance.stamps.length > 0
    || Boolean(appearance.frontTitle || appearance.frontSubtitle || appearance.spineText || appearance.lidText);
}

function wrapBoxPageShell({ dimensions, pageSpec, partName, heading, innerViewBox, innerW, innerH, defsMarkup, innerContent, footerNote = "", overflow = "hidden" }) {
  const offsetX = (pageSpec.widthMm - innerW) / 2;
  const offsetY = BOX_PAGE_HEADER_MM + Math.max(0, (pageSpec.heightMm - BOX_PAGE_HEADER_MM - BOX_PAGE_FOOTER_MM - innerH) / 2);
  const scaleY = pageSpec.heightMm - BOX_PAGE_FOOTER_MM;
  return `<svg class="sheet box-template-page box-template-page-${pageSpec.orientation}" data-name="${partName}" data-box-style="${dimensions.boxStyle}" data-page-orientation="${pageSpec.orientation}" data-paper-size="${dimensions.paperSize}" width="${pageSpec.widthMm}mm" height="${pageSpec.heightMm}mm" viewBox="0 0 ${pageSpec.widthMm} ${pageSpec.heightMm}" xmlns="http://www.w3.org/2000/svg">
  <style>
    .cut{fill:none;stroke:#d90429;stroke-width:.4;stroke-linecap:round;stroke-linejoin:round}
    .fold{fill:none;stroke:#0077b6;stroke-width:.35;stroke-dasharray:2 1.5}
    .guide{fill:#f8f9fa;stroke:#adb5bd;stroke-width:.2}
    .panel{fill:#fff;stroke:#adb5bd;stroke-width:.2}
    .label{font-family:Arial,sans-serif;font-size:3.5px;fill:#495057;text-anchor:middle;dominant-baseline:middle}
    .legend{font-family:Arial,sans-serif;font-size:3px;fill:#212529}
    .heading{font-family:Arial,sans-serif;font-size:4px;font-weight:700;fill:#212529}
  </style>
  <rect x="0" y="0" width="${pageSpec.widthMm}" height="${pageSpec.heightMm}" fill="#fff"/>
  <text class="heading" x="${pageSpec.widthMm / 2}" y="5" text-anchor="middle">${escapeXml(heading)}</text>
  <svg x="${offsetX.toFixed(2)}" y="${offsetY.toFixed(2)}" width="${innerW}" height="${innerH}" viewBox="${innerViewBox}" overflow="${overflow}">
  ${defsMarkup}<g>
    ${innerContent}
  </g>
  </svg>
  ${footerNote ? `<text class="legend" x="${(offsetX + innerW - 2).toFixed(2)}" y="${(offsetY + innerH / 2).toFixed(2)}" transform="rotate(-90 ${(offsetX + innerW - 2).toFixed(2)} ${(offsetY + innerH / 2).toFixed(2)})" text-anchor="middle">${escapeXml(footerNote)}</text>` : ""}
  <g transform="translate(15 ${scaleY})">
    <line class="cut" x1="0" y1="0" x2="12" y2="0"/>
    <text class="legend" x="15" y="1">Cut line</text>
    <line class="fold" x1="0" y1="5" x2="12" y2="5"/>
    <text class="legend" x="15" y="6">Fold / score line</text>
    <line x1="0" y1="12" x2="50" y2="12" stroke="#000" stroke-width=".4"/>
    <line x1="0" y1="10.5" x2="0" y2="13.5" stroke="#000" stroke-width=".4"/>
    <line x1="50" y1="10.5" x2="50" y2="13.5" stroke="#000" stroke-width=".4"/>
    <text class="legend" x="53" y="13">50 mm scale check — print at 100% / actual size</text>
  </g>
</svg>`;
}

function buildPatternOverlay({ appearance, clipId, clipPathD, patternId, x, y, width, height }) {
  const pattern = appearance.paperPattern;
  const opacity = Math.max(0, Math.min(100, Number(appearance.paperPatternOpacity) || 0));
  if (!VALID_BOX_PATTERNS.has(pattern) || pattern === "none" || opacity <= 0) {
    return { definitions: "", overlay: "" };
  }
  const frontBase = appearance.useGradient ? appearance.frontGradientStops[0] : appearance.frontColor;
  const backBase = appearance.useGradient ? appearance.backGradientStops[0] : appearance.backColor;
  const patternColor = (boxColorLuminance(frontBase) + boxColorLuminance(backBase)) / 2 < 0.45 ? "#ffffff" : "#261b12";
  const definitions = `${renderPaperPatternMarkup(pattern, patternId, patternColor)}<clipPath id="${clipId}" clipPathUnits="userSpaceOnUse">${clipPathD}</clipPath>`;
  const overlay = `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${patternId})" opacity="${(opacity / 100 * 0.42).toFixed(2)}" clip-path="url(#${clipId})" pointer-events="none"/>`;
  return { definitions, overlay };
}

function buildPanelGrad(id, width, height, x, y, appearance, panel) {
  if (!appearance.useGradient) return null;
  return renderBoxPanelGradient({
    id,
    width,
    height,
    x,
    y,
    mode: appearance.gradientMode,
    angle: appearance.gradientAngle + 90,
    spread: appearance.gradientSpread,
    stops: appearance[`${panel}GradientStops`],
    offsets: appearance[`${panel}GradientStopOffsets`]
  });
}

function tuckCutGeometry({ depthMm, faceWidthMm, faceHeightMm }) {
  const glueEnd = BOX_GLUE_TAB_MM;
  const frontStart = glueEnd + depthMm;
  const frontEnd = frontStart + faceWidthMm;
  const backStart = frontEnd + depthMm;
  const backEnd = backStart + faceWidthMm;
  const bodyTop = BOX_TUCK_MM + depthMm;
  const bodyBottom = bodyTop + faceHeightMm;
  const bottomLidEnd = bodyBottom + depthMm;
  const bottomEdge = bottomLidEnd + BOX_TUCK_MM;
  const dustTaper = Number(Math.min(3.2, Math.max(1.8, depthMm * 0.18)).toFixed(2));
  const relief = Number(Math.min(1.5, Math.max(0.8, depthMm * 0.08)).toFixed(2));
  const fullPath = [
    `M ${glueEnd} ${bodyTop}`,
    `L 0 ${bodyTop + 5}`,
    `L 0 ${bodyBottom - 5}`,
    `L ${glueEnd} ${bodyBottom}`,
    `L ${glueEnd} ${bottomLidEnd - dustTaper}`,
    `L ${glueEnd + dustTaper} ${bottomLidEnd}`,
    `L ${frontStart - relief} ${bottomLidEnd}`,
    `L ${frontStart} ${bottomLidEnd}`,
    `L ${frontStart} ${bottomEdge - 5}`,
    `Q ${frontStart} ${bottomEdge} ${frontStart + 5} ${bottomEdge}`,
    `L ${frontEnd - 5} ${bottomEdge}`,
    `Q ${frontEnd} ${bottomEdge} ${frontEnd} ${bottomEdge - 5}`,
    `L ${frontEnd} ${bottomLidEnd}`,
    `L ${frontEnd + relief} ${bottomLidEnd}`,
    `L ${backStart - dustTaper} ${bottomLidEnd}`,
    `L ${backStart} ${bottomLidEnd - dustTaper}`,
    `L ${backStart} ${bodyBottom}`,
    `L ${backEnd} ${bodyBottom}`,
    `L ${backEnd} ${bodyTop}`,
    `L ${backStart} ${bodyTop}`,
    `L ${backStart} ${BOX_TUCK_MM + dustTaper}`,
    `L ${backStart - dustTaper} ${BOX_TUCK_MM}`,
    `L ${frontEnd + relief} ${BOX_TUCK_MM}`,
    `L ${frontEnd} ${BOX_TUCK_MM}`,
    `L ${frontEnd} 5`,
    `Q ${frontEnd} 0 ${frontEnd - 5} 0`,
    `L ${frontStart + 5} 0`,
    `Q ${frontStart} 0 ${frontStart} 5`,
    `L ${frontStart} ${BOX_TUCK_MM}`,
    `L ${frontStart - relief} ${BOX_TUCK_MM}`,
    `L ${glueEnd + dustTaper} ${BOX_TUCK_MM}`,
    `L ${glueEnd} ${BOX_TUCK_MM + dustTaper}`,
    "Z"
  ].join(" ");

  // Isolated clean Front section path (0..frontEnd) with closed cut edge at x = frontEnd
  const frontSectionPath = [
    `M ${glueEnd} ${bodyTop}`,
    `L 0 ${bodyTop + 5}`,
    `L 0 ${bodyBottom - 5}`,
    `L ${glueEnd} ${bodyBottom}`,
    `L ${glueEnd} ${bottomLidEnd - dustTaper}`,
    `L ${glueEnd + dustTaper} ${bottomLidEnd}`,
    `L ${frontStart - relief} ${bottomLidEnd}`,
    `L ${frontStart} ${bottomLidEnd}`,
    `L ${frontStart} ${bottomEdge - 5}`,
    `Q ${frontStart} ${bottomEdge} ${frontStart + 5} ${bottomEdge}`,
    `L ${frontEnd - 5} ${bottomEdge}`,
    `Q ${frontEnd} ${bottomEdge} ${frontEnd} ${bottomEdge - 5}`,
    `L ${frontEnd} ${bottomLidEnd}`,
    `L ${frontEnd} 5`,
    `Q ${frontEnd} 0 ${frontEnd - 5} 0`,
    `L ${frontStart + 5} 0`,
    `Q ${frontStart} 0 ${frontStart} 5`,
    `L ${frontStart} ${BOX_TUCK_MM}`,
    `L ${frontStart - relief} ${BOX_TUCK_MM}`,
    `L ${glueEnd + dustTaper} ${BOX_TUCK_MM}`,
    `L ${glueEnd} ${BOX_TUCK_MM + dustTaper}`,
    "Z"
  ].join(" ");

  // Isolated clean Back section path (Join tab at frontEnd-12..frontEnd + Right Side + Dust flaps + Back Panel)
  const joinLeft = frontEnd - BOX_JOIN_TAB_MM;
  const backSectionPath = [
    `M ${frontEnd} ${bodyTop}`,
    `L ${joinLeft} ${bodyTop + 4}`,
    `L ${joinLeft} ${bodyBottom - 4}`,
    `L ${frontEnd} ${bodyBottom}`,
    `L ${frontEnd} ${bottomLidEnd}`,
    `L ${frontEnd + relief} ${bottomLidEnd}`,
    `L ${backStart - dustTaper} ${bottomLidEnd}`,
    `L ${backStart} ${bottomLidEnd - dustTaper}`,
    `L ${backStart} ${bodyBottom}`,
    `L ${backEnd} ${bodyBottom}`,
    `L ${backEnd} ${bodyTop}`,
    `L ${backStart} ${bodyTop}`,
    `L ${backStart} ${BOX_TUCK_MM + dustTaper}`,
    `L ${backStart - dustTaper} ${BOX_TUCK_MM}`,
    `L ${frontEnd + relief} ${BOX_TUCK_MM}`,
    `L ${frontEnd} ${BOX_TUCK_MM}`,
    "Z"
  ].join(" ");

  return {
    frontStart,
    frontEnd,
    backStart,
    backEnd,
    bodyTop,
    bodyBottom,
    bottomLidEnd,
    bottomEdge,
    fullPath,
    frontSectionPath,
    backSectionPath
  };
}

function renderTuckBoxPage(dimensions, part = {}, { interactive = false } = {}) {
  const { depthMm, faceWidthMm, faceHeightMm, flatWidthMm, flatHeightMm, cardWidthMm, cardHeightMm, appearance } = dimensions;
  const g = tuckCutGeometry({ depthMm, faceWidthMm, faceHeightMm });
  const isFront = part.section === "front";
  const isBack = part.section === "back";
  const pageSpec = isFront || isBack ? dimensions.partPages[isFront ? 0 : 1] : dimensions.page;
  const sectionW = isFront ? dimensions.frontSectionWidthMm : isBack ? dimensions.backSectionWidthMm : flatWidthMm;
  const viewBoxX = isBack ? dimensions.splitX - BOX_JOIN_TAB_MM : 0;
  const { frontStart, frontEnd, backStart, backEnd, bodyTop, bodyBottom, bottomLidEnd } = g;
  const pagePath = isFront ? g.frontSectionPath : isBack ? g.backSectionPath : g.fullPath;
  const leftSideStart = BOX_GLUE_TAB_MM;
  const rightSideStart = frontEnd;
  const frontCenter = (frontStart + frontEnd) / 2;
  const backCenter = (backStart + backEnd) / 2;
  const sideCenter = frontStart - depthMm / 2;
  const rightSideCenter = frontEnd + depthMm / 2;
  const sizeLabel = `${faceWidthMm.toFixed(1)} x ${faceHeightMm.toFixed(1)} mm`;
  const notchStartX = (backStart + faceWidthMm * .36).toFixed(2);
  const notchRadiusX = (faceWidthMm * .14).toFixed(2);
  const notchEndX = (backStart + faceWidthMm * .64).toFixed(2);
  const pageKey = part.section || "single";
  const appearanceCustomized = isBoxAppearanceCustomized(appearance);

  const frontGrad = !isBack ? buildPanelGrad(`box-${pageKey}-front-gradient`, faceWidthMm, faceHeightMm, frontStart, bodyTop, appearance, "front") : null;
  const backGrad = !isFront ? buildPanelGrad(`box-${pageKey}-back-gradient`, faceWidthMm, faceHeightMm, backStart, bodyTop, appearance, "back") : null;
  const frontSideGrad = !isBack ? buildPanelGrad(`box-${pageKey}-front-side-gradient`, depthMm, faceHeightMm, leftSideStart, bodyTop, appearance, "front") : null;
  const backSideGrad = !isFront ? buildPanelGrad(`box-${pageKey}-back-side-gradient`, depthMm, faceHeightMm, rightSideStart, bodyTop, appearance, "back") : null;

  const frontFill = frontGrad ? `url(#${frontGrad.id})` : appearance.frontColor;
  const backFill = backGrad ? `url(#${backGrad.id})` : appearance.backColor;
  const frontBaseHex = appearance.useGradient ? appearance.frontGradientStops[0] : appearance.frontColor;
  const backBaseHex = appearance.useGradient ? appearance.backGradientStops[0] : appearance.backColor;
  const lidLabelFill = boxColorLuminance(frontBaseHex) < 0.42 ? "#f1f3f5" : "";
  const sideLabelFill = boxColorLuminance(frontBaseHex) < 0.42 ? "#f1f3f5" : "";
  const rightSideLabelFill = boxColorLuminance(backBaseHex) < 0.42 ? "#f1f3f5" : "";
  const paintLids = appearanceCustomized && appearance.colorLids;
  const wave = appearance.useGradient && appearance.gradientMode === "wave";

  const glueHole = isBack
    ? `M ${frontEnd} ${bodyTop} L ${frontEnd - BOX_JOIN_TAB_MM} ${bodyTop + 4} L ${frontEnd - BOX_JOIN_TAB_MM} ${bodyBottom - 4} L ${frontEnd} ${bodyBottom} Z`
    : `M 0 ${bodyTop} L ${BOX_GLUE_TAB_MM} ${bodyTop} L ${BOX_GLUE_TAB_MM} ${bodyBottom} L 0 ${bodyBottom} Z`;
  const outerClipId = `box-${pageKey}-outer-shape-clip`;
  const pat = buildPatternOverlay({
    appearance,
    clipId: `box-${pageKey}-paper-clip`,
    clipPathD: `<path d="${pagePath} ${glueHole}" clip-rule="evenodd" fill-rule="evenodd"/>`,
    patternId: `box-${pageKey}-paper-pattern`,
    x: viewBoxX,
    y: 0,
    width: sectionW,
    height: flatHeightMm
  });

  const defsParts = [
    frontGrad?.definition || "",
    backGrad?.definition || "",
    frontSideGrad?.definition || "",
    backSideGrad?.definition || "",
    wave && !isBack ? `<clipPath id="box-${pageKey}-front-wave-clip"><rect width="${faceWidthMm}" height="${faceHeightMm}"/></clipPath><clipPath id="box-${pageKey}-front-side-wave-clip"><rect width="${depthMm}" height="${faceHeightMm}"/></clipPath>` : "",
    wave && !isFront ? `<clipPath id="box-${pageKey}-back-wave-clip"><rect width="${faceWidthMm}" height="${faceHeightMm}"/></clipPath><clipPath id="box-${pageKey}-back-side-wave-clip"><rect width="${depthMm}" height="${faceHeightMm}"/></clipPath>` : "",
    paintLids ? `<clipPath id="${outerClipId}" clipPathUnits="userSpaceOnUse"><path d="${pagePath}"/></clipPath>` : "",
    pat.definitions
  ].filter(Boolean).join("");
  const defsMarkup = defsParts ? `<defs>${defsParts}</defs>\n  ` : "";

  const lidPanels = [];
  if (paintLids) {
    lidPanels.push(`<g class="box-lid-fills" clip-path="url(#${outerClipId})">`);
    if (!isBack) {
      lidPanels.push(
        `<rect class="panel lid-panel" x="${leftSideStart}" y="${BOX_TUCK_MM}" width="${depthMm}" height="${depthMm}" style="fill:${frontBaseHex};stroke:none"/>`,
        `<rect class="panel lid-panel" x="${frontStart}" y="0" width="${faceWidthMm}" height="${bodyTop}" style="fill:${frontFill};stroke:none"/>`,
        `<rect class="panel lid-panel" x="${leftSideStart}" y="${bodyBottom}" width="${depthMm}" height="${depthMm}" style="fill:${frontBaseHex};stroke:none"/>`,
        `<rect class="panel lid-panel" x="${frontStart}" y="${bodyBottom}" width="${faceWidthMm}" height="${depthMm + BOX_TUCK_MM}" style="fill:${frontFill};stroke:none"/>`
      );
    }
    if (!isFront) {
      lidPanels.push(
        `<rect class="panel lid-panel" x="${rightSideStart}" y="${BOX_TUCK_MM}" width="${depthMm}" height="${depthMm}" style="fill:${backBaseHex};stroke:none"/>`,
        `<rect class="panel lid-panel" x="${rightSideStart}" y="${bodyBottom}" width="${depthMm}" height="${depthMm}" style="fill:${backBaseHex};stroke:none"/>`
      );
    }
    lidPanels.push(`</g>`);
    if (!isBack) {
      lidPanels.push(`<path class="guide glue-tab-mask" d="M ${BOX_GLUE_TAB_MM} ${bodyTop} L 0 ${bodyTop + 5} L 0 ${bodyBottom - 5} L ${BOX_GLUE_TAB_MM} ${bodyBottom} Z"/>`);
    } else {
      lidPanels.push(`<path class="guide glue-tab-mask" d="${glueHole}"/>`);
    }
  }

  const bleedUnderlay = appearanceCustomized && appearance.bleedEnabled
    ? `<path class="box-bleed-edge" d="${pagePath}" fill="none" stroke="${isBack ? backBaseHex : frontBaseHex}" stroke-width="${(BOX_BLEED_MM * 2).toFixed(1)}" stroke-linejoin="round" opacity="0.95"/>${(!isFront && !isBack) ? `<rect x="${frontEnd}" y="${bodyTop}" width="${backEnd - frontEnd + BOX_BLEED_MM}" height="${faceHeightMm}" fill="${backBaseHex}"/>` : ""}`
    : "";

  const panels = [
    ...(!isBack ? [renderBoxPanelRect(frontStart, bodyTop, faceWidthMm, faceHeightMm, appearance, "front", frontGrad?.id || "")] : []),
    ...(!isFront ? [renderBoxPanelRect(backStart, bodyTop, faceWidthMm, faceHeightMm, appearance, "back", backGrad?.id || "")] : []),
    ...(appearanceCustomized && !isBack ? [renderBoxSideRect(leftSideStart, bodyTop, depthMm, faceHeightMm, appearance, "front", frontSideGrad?.id || "")] : []),
    ...(appearanceCustomized && !isFront ? [renderBoxSideRect(rightSideStart, bodyTop, depthMm, faceHeightMm, appearance, "back", backSideGrad?.id || "")] : [])
  ].join("\n    ");

  const waveOverlays = wave
    ? [
      !isBack ? `<g transform="translate(${frontStart} ${bodyTop})" clip-path="url(#box-${pageKey}-front-wave-clip)">${frontGrad.wave}</g><g transform="translate(${leftSideStart} ${bodyTop})" clip-path="url(#box-${pageKey}-front-side-wave-clip)">${frontSideGrad.wave}</g>` : "",
      !isFront ? `<g transform="translate(${backStart} ${bodyTop})" clip-path="url(#box-${pageKey}-back-wave-clip)">${backGrad.wave}</g><g transform="translate(${rightSideStart} ${bodyTop})" clip-path="url(#box-${pageKey}-back-side-wave-clip)">${backSideGrad.wave}</g>` : ""
    ].join("")
    : "";

  const typography = appearanceCustomized
    ? renderBoxTypography({
      appearance: isFront
        ? appearance
        : isBack
          ? { ...appearance, frontTitle: "", frontSubtitle: "", lidText: "" }
          : appearance,
      frontCenter,
      faceWidthMm,
      faceHeightMm,
      bodyTop,
      leftSideCenter: !isBack ? sideCenter : null,
      rightSideCenter: !isFront ? rightSideCenter : null,
      depthMm,
      lidCenterY: BOX_TUCK_MM + depthMm / 2
    })
    : "";

  const stampsParts = [];
  if (appearance.stamps.length) {
    if (!isBack) stampsParts.push(renderBoxPanelStamps({ stamps: appearance.stamps, panel: "front", pageKey, panelX: frontStart, bodyTop, faceWidthMm, faceHeightMm, appearance, interactive }));
    if (!isFront) stampsParts.push(renderBoxPanelStamps({ stamps: appearance.stamps, panel: "back", pageKey, panelX: backStart, bodyTop, faceWidthMm, faceHeightMm, appearance, interactive }));
  }

  const foldsAndCuts = [
    // Horizontal body creases
    !isBack ? line(BOX_GLUE_TAB_MM, bodyTop, frontEnd, bodyTop) : line(frontEnd, bodyTop, backEnd, bodyTop),
    !isBack ? line(BOX_GLUE_TAB_MM, bodyBottom, frontEnd, bodyBottom) : line(frontEnd, bodyBottom, backEnd, bodyBottom),
    !isBack ? line(frontStart, BOX_TUCK_MM, frontEnd, BOX_TUCK_MM) : "",
    !isBack ? line(frontStart, bottomLidEnd, frontEnd, bottomLidEnd) : "",
    !isBack ? line(BOX_GLUE_TAB_MM, bodyTop, BOX_GLUE_TAB_MM, bodyBottom) : "",
    !isBack ? line(frontStart, BOX_TUCK_MM, frontStart, bottomLidEnd) : "",
    !isFront ? line(backStart, BOX_TUCK_MM, backStart, bottomLidEnd) : "",
    (!isFront && !isBack) ? line(frontEnd, BOX_TUCK_MM, frontEnd, bottomLidEnd) : "",
    isBack ? line(frontEnd, bodyTop, frontEnd, bodyBottom) : "",
    `<path class="cut" d="${pagePath}"/>`,
    !isBack ? line(frontStart, BOX_TUCK_MM, frontStart, bodyTop, "cut") : "",
    !isBack ? line(frontStart, bodyBottom, frontStart, bottomLidEnd, "cut") : "",
    (!isFront && !isBack) ? line(frontEnd, BOX_TUCK_MM, frontEnd, bodyTop, "cut") : "",
    (!isFront && !isBack) ? line(frontEnd, bodyBottom, frontEnd, bottomLidEnd, "cut") : "",
    isFront ? line(frontEnd, BOX_TUCK_MM, frontEnd, bottomLidEnd, "cut") : "",
    !isFront ? `<path class="cut" d="M ${notchStartX} ${bodyTop} A ${notchRadiusX} 7 0 0 0 ${notchEndX} ${bodyTop}"/>` : ""
  ].filter(Boolean).join("\n    ");

  const labels = [
    (!appearanceCustomized && !isBack) ? text(`Front panel (${sizeLabel})`, frontCenter, bodyTop + faceHeightMm / 2) : "",
    (!appearanceCustomized && !isFront) ? text(`Back panel (${sizeLabel})`, backCenter, bodyTop + faceHeightMm / 2) : "",
    !isBack ? text("Glue tab", BOX_GLUE_TAB_MM / 2, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 }) : "",
    isBack ? text("Glue tab", frontEnd - BOX_JOIN_TAB_MM / 2, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.4 }) : "",
    (!appearanceCustomized && !isBack) ? text(`Side (${depthMm} mm)`, sideCenter, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 }) : "",
    (!appearanceCustomized && !isFront) ? text(`Side (${depthMm} mm)`, rightSideCenter, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 }) : "",
    (!isBack && !appearance.lidText) ? text("Top lid", frontCenter, BOX_TUCK_MM + depthMm / 2, { fill: paintLids ? lidLabelFill : "" }) : "",
    !isBack ? text("Top tuck flap", frontCenter, BOX_TUCK_MM / 2, { size: 2.8, fill: paintLids ? lidLabelFill : "" }) : "",
    !isBack ? text("Bottom lid", frontCenter, bodyBottom + depthMm / 2, { fill: paintLids ? lidLabelFill : "" }) : "",
    !isBack ? text("Bottom tuck flap", frontCenter, bottomLidEnd + BOX_TUCK_MM / 2, { size: 2.8, fill: paintLids ? lidLabelFill : "" }) : "",
    !isBack ? text("Dust flap", sideCenter, bodyTop - depthMm / 2, { size: 2.6, fill: paintLids ? sideLabelFill : "" }) : "",
    !isBack ? text("Dust flap", sideCenter, bodyBottom + depthMm / 2, { size: 2.6, fill: paintLids ? sideLabelFill : "" }) : "",
    !isFront ? text("Dust flap", rightSideCenter, bodyTop - depthMm / 2, { size: 2.6, fill: paintLids ? rightSideLabelFill : "" }) : "",
    !isFront ? text("Dust flap", rightSideCenter, bodyBottom + depthMm / 2, { size: 2.6, fill: paintLids ? rightSideLabelFill : "" }) : ""
  ].filter(Boolean).join("\n    ");

  const titlePrefix = isFront ? "Box template — front section" : isBack ? "Box template — back section" : "Box template";
  const depthSummary = dimensions.thicknessPreset === "custom"
    ? `${depthMm.toFixed(1)} mm measured depth`
    : `${dimensions.targetCards} cards`;
  const heading = `${titlePrefix} — ${cardWidthMm.toFixed(1)} x ${cardHeightMm.toFixed(1)} mm cards · ${depthSummary} (${dimensions.paperLabel})`;

  return wrapBoxPageShell({
    dimensions,
    pageSpec,
    partName: `box-template${part.section ? `-${part.section}` : ""}`,
    heading,
    innerViewBox: `${viewBoxX} 0 ${sectionW} ${flatHeightMm}`,
    innerW: sectionW,
    innerH: flatHeightMm,
    defsMarkup,
    overflow: appearanceCustomized && appearance.bleedEnabled ? "visible" : "hidden",
    footerNote: isFront ? "Join to glue tab on back section" : "",
    innerContent: `${bleedUnderlay}<path class="guide" d="${pagePath}"/>${lidPanels.join("")}${panels}${waveOverlays}${pat.overlay}${typography}${stampsParts.length ? "\n    " + stampsParts.join("") : ""}\n    ${foldsAndCuts}\n    ${labels}`
  });
}

function renderTrayDielinePart({ offsetX = 0, offsetY = 0, innerW, innerH, wallDepth, panelName, appearance, panelKey, pageKey, fillBaseHex, fillExpr, borderStroke, extraMarkup = "", scoopTop = false, labelPrefix = "Tray" }) {
  const x0 = offsetX;
  const y0 = offsetY;
  const cx = x0 + wallDepth;
  const cy = y0 + wallDepth;
  const cw = innerW;
  const ch = innerH;
  const tab = Math.min(11, Math.max(6, Number((wallDepth * 0.8).toFixed(2))));
  const totalW = cw + 2 * wallDepth;
  const totalH = ch + 2 * wallDepth;
  const path = [
    `M ${cx} ${y0}`,
    ...(scoopTop
      ? [`L ${(cx + cw * 0.32).toFixed(2)} ${y0}`, `A ${(cw * 0.18).toFixed(2)} ${Math.min(7, wallDepth * 0.6).toFixed(2)} 0 0 0 ${(cx + cw * 0.68).toFixed(2)} ${y0}`]
      : []),
    `L ${cx + cw} ${y0}`,
    `L ${cx + cw} ${cy - 2}`,
    `L ${cx + cw + tab} ${cy}`,
    `L ${cx + cw + wallDepth} ${cy}`,
    `L ${cx + cw + wallDepth} ${cy + ch}`,
    `L ${cx + cw + tab} ${cy + ch}`,
    `L ${cx + cw} ${cy + ch + 2}`,
    `L ${cx + cw} ${cy + ch + wallDepth}`,
    `L ${cx} ${cy + ch + wallDepth}`,
    `L ${cx} ${cy + ch + 2}`,
    `L ${cx - tab} ${cy + ch}`,
    `L ${x0} ${cy + ch}`,
    `L ${x0} ${cy}`,
    `L ${cx - tab} ${cy}`,
    `L ${cx} ${cy - 2}`,
    "Z"
  ].join(" ");
  const customized = isBoxAppearanceCustomized(appearance);
  const labelInk = customized && boxColorLuminance(fillBaseHex) < 0.42 ? "#f1f3f5" : "";
  const cornerTabs = `
    <path class="guide" d="M ${x0} ${y0} L ${cx} ${y0} L ${cx} ${cy} L ${x0} ${cy} Z"/>
  `;
  const cleanPath = [
    // Corner glue tabs attached to top and bottom walls (x0..cx, y: y0..cy etc) — classic 4-corner tray
    `M ${cx} ${y0}`,
    ...(scoopTop
      ? [`L ${(cx + cw * 0.34).toFixed(2)} ${y0}`, `A ${(cw * 0.16).toFixed(2)} ${Math.min(6, wallDepth * 0.55).toFixed(2)} 0 0 0 ${(cx + cw * 0.66).toFixed(2)} ${y0}`]
      : []),
    `L ${cx + cw} ${y0}`,
    `L ${cx + cw + tab} ${y0 + 3}`,
    `L ${cx + cw + tab} ${cy - 2}`,
    `L ${cx + cw} ${cy}`,
    `L ${cx + cw + wallDepth} ${cy}`,
    `L ${cx + cw + wallDepth} ${cy + ch}`,
    `L ${cx + cw} ${cy + ch}`,
    `L ${cx + cw + tab} ${cy + ch + 2}`,
    `L ${cx + cw + tab} ${cy + ch + wallDepth - 3}`,
    `L ${cx + cw} ${cy + ch + wallDepth}`,
    `L ${cx} ${cy + ch + wallDepth}`,
    `L ${cx - tab} ${cy + ch + wallDepth - 3}`,
    `L ${cx - tab} ${cy + ch + 2}`,
    `L ${cx} ${cy + ch}`,
    `L ${x0} ${cy + ch}`,
    `L ${x0} ${cy}`,
    `L ${cx} ${cy}`,
    `L ${cx - tab} ${cy - 2}`,
    `L ${cx - tab} ${y0 + 3}`,
    "Z"
  ].join(" ");
  void path;
  void cornerTabs;

  const paintWalls = customized
    ? `<clipPath id="clip-${pageKey}-${panelKey}-tray" clipPathUnits="userSpaceOnUse"><path d="${cleanPath}"/></clipPath>`
    : "";
  const paintedFill = customized
    ? `<g clip-path="url(#clip-${pageKey}-${panelKey}-tray)">
        <rect x="${cx}" y="${y0}" width="${cw}" height="${totalH}" fill="${fillExpr}"/>
        <rect x="${x0}" y="${cy}" width="${totalW}" height="${ch}" fill="${fillExpr}"/>
      </g>`
    : `<rect class="panel" x="${cx}" y="${cy}" width="${cw}" height="${ch}"/>`;

  return {
    def: paintWalls,
    markup: `
      <path class="guide" d="${cleanPath}"/>
      ${paintedFill}
      ${extraMarkup}
      ${line(cx, cy, cx + cw, cy)}
      ${line(cx, cy + ch, cx + cw, cy + ch)}
      ${line(cx, cy, cx, cy + ch)}
      ${line(cx + cw, cy, cx + cw, cy + ch)}
      ${line(cx, y0, cx, cy)}
      ${line(cx + cw, y0, cx + cw, cy)}
      ${line(cx, cy + ch, cx, cy + ch + wallDepth)}
      ${line(cx + cw, cy + ch, cx + cw, cy + ch + wallDepth)}
      <path class="cut" d="${cleanPath}"/>
      ${line(cx, cy, cx - tab, cy, "cut")}
      ${line(cx + cw, cy, cx + cw + tab, cy, "cut")}
      ${line(cx, cy + ch, cx - tab, cy + ch, "cut")}
      ${line(cx + cw, cy + ch, cx + cw + tab, cy + ch, "cut")}
      ${!customized ? text(`${panelName} (${cw.toFixed(1)} x ${ch.toFixed(1)} mm)`, cx + cw / 2, cy + ch / 2, { fill: labelInk }) : ""}
      ${text(`${labelPrefix} wall`, cx + cw / 2, y0 + wallDepth / 2, { size: 2.6, fill: labelInk })}
      ${text(`${labelPrefix} wall`, cx + cw / 2, cy + ch + wallDepth / 2, { size: 2.6, fill: labelInk })}
      ${text("Tab", cx - tab / 2, y0 + wallDepth / 2, { size: 2.2 })}
      ${text("Tab", cx + cw + tab / 2, y0 + wallDepth / 2, { size: 2.2 })}
      ${text("Tab", cx - tab / 2, cy + ch + wallDepth / 2, { size: 2.2 })}
      ${text("Tab", cx + cw + tab / 2, cy + ch + wallDepth / 2, { size: 2.2 })}
    `,
    floorX: cx,
    floorY: cy,
    floorW: cw,
    floorH: ch,
    cleanPath
  };
}

function renderSlipcaseBoxPages(dimensions, { interactive = false } = {}) {
  const { depthMm, faceWidthMm, faceHeightMm, cardWidthMm, cardHeightMm, appearance } = dimensions;
  const sleeveW = faceWidthMm + 1.6;
  const sleeveH = faceHeightMm + 1.6;
  const sleeveD = depthMm + 1.2;
  const sGlue = BOX_GLUE_TAB_MM;
  const sFrontX = sGlue + sleeveD;
  const sRightX = sFrontX + sleeveW;
  const sBackX = sRightX + sleeveD;
  const sleeveFlatW = sBackX + sleeveW;
  const notchR = Number((sleeveW * 0.14).toFixed(2));
  const sleevePath = [
    `M ${sGlue} 0`,
    `L ${sFrontX} 0`,
    `L ${(sFrontX + sleeveW * 0.36).toFixed(2)} 0`,
    `A ${notchR} 6 0 0 0 ${(sFrontX + sleeveW * 0.64).toFixed(2)} 0`,
    `L ${sBackX} 0`,
    `L ${(sBackX + sleeveW * 0.36).toFixed(2)} 0`,
    `A ${notchR} 6 0 0 0 ${(sBackX + sleeveW * 0.64).toFixed(2)} 0`,
    `L ${sleeveFlatW} 0`,
    `L ${sleeveFlatW} ${sleeveH}`,
    `L ${(sBackX + sleeveW * 0.64).toFixed(2)} ${sleeveH}`,
    `A ${notchR} 6 0 0 0 ${(sBackX + sleeveW * 0.36).toFixed(2)} ${sleeveH}`,
    `L ${sFrontX + sleeveW * 0.64} ${sleeveH}`,
    `A ${notchR} 6 0 0 0 ${(sFrontX + sleeveW * 0.36).toFixed(2)} ${sleeveH}`,
    `L ${sGlue} ${sleeveH}`,
    `L 0 ${sleeveH - 4}`,
    `L 0 4`,
    "Z"
  ].join(" ");

  const singlePage = dimensions.pageCount === 1;
  const customized = isBoxAppearanceCustomized(appearance);
  const frontGrad = buildPanelGrad("box-slip-front-grad", sleeveW, sleeveH, sFrontX, 0, appearance, "front");
  const backGrad = buildPanelGrad("box-slip-back-grad", sleeveW, sleeveH, sBackX, 0, appearance, "back");
  const frontBaseHex = appearance.useGradient ? appearance.frontGradientStops[0] : appearance.frontColor;
  const backBaseHex = appearance.useGradient ? appearance.backGradientStops[0] : appearance.backColor;
  const frontFill = frontGrad ? `url(#${frontGrad.id})` : appearance.frontColor;
  const backFill = backGrad ? `url(#${backGrad.id})` : appearance.backColor;

  const sleeveTypography = customized
    ? renderBoxTypography({
      appearance: { ...appearance, lidText: "" },
      frontCenter: sFrontX + sleeveW / 2,
      faceWidthMm: sleeveW,
      faceHeightMm: sleeveH,
      bodyTop: 0,
      leftSideCenter: sGlue + sleeveD / 2,
      rightSideCenter: sRightX + sleeveD / 2,
      depthMm: sleeveD
    })
    : "";
  const sleeveStamps = appearance.stamps.length
    ? `${renderBoxPanelStamps({ stamps: appearance.stamps, panel: "front", pageKey: "slip", panelX: sFrontX, bodyTop: 0, faceWidthMm: sleeveW, faceHeightMm: sleeveH, appearance, interactive })}${renderBoxPanelStamps({ stamps: appearance.stamps, panel: "back", pageKey: "slip", panelX: sBackX, bodyTop: 0, faceWidthMm: sleeveW, faceHeightMm: sleeveH, appearance, interactive })}`
    : "";

  const sleevePat = buildPatternOverlay({
    appearance,
    clipId: "box-slip-sleeve-clip",
    clipPathD: `<path d="${sleevePath} M 0 0 L ${sGlue} 0 L ${sGlue} ${sleeveH} L 0 ${sleeveH} Z" clip-rule="evenodd" fill-rule="evenodd"/>`,
    patternId: "box-slip-sleeve-pat",
    x: 0,
    y: 0,
    width: sleeveFlatW,
    height: sleeveH
  });

  const sleeveGroup = `
    <clipPath id="box-slip-outer-clip" clipPathUnits="userSpaceOnUse"><path d="${sleevePath}"/></clipPath>
    <path class="guide" d="${sleevePath}"/>
    <g clip-path="url(#box-slip-outer-clip)">
      ${renderBoxSideRect(sGlue, 0, sleeveD, sleeveH, appearance, "front", frontGrad?.id || "")}
      ${renderBoxPanelRect(sFrontX, 0, sleeveW, sleeveH, appearance, "front", frontGrad?.id || "")}
      ${renderBoxSideRect(sRightX, 0, sleeveD, sleeveH, appearance, "back", backGrad?.id || "")}
      ${renderBoxPanelRect(sBackX, 0, sleeveW, sleeveH, appearance, "back", backGrad?.id || "")}
    </g>
    <path class="guide glue-tab-mask" d="M ${sGlue} 0 L 0 4 L 0 ${sleeveH - 4} L ${sGlue} ${sleeveH} Z"/>
    ${sleevePat.overlay}${sleeveTypography}${sleeveStamps}
    ${line(sGlue, 0, sGlue, sleeveH)}
    ${line(sFrontX, 0, sFrontX, sleeveH)}
    ${line(sRightX, 0, sRightX, sleeveH)}
    ${line(sBackX, 0, sBackX, sleeveH)}
    <path class="cut" d="${sleevePath}"/>
    ${text("Glue tab", sGlue / 2, sleeveH / 2, { rotate: -90, size: 2.6 })}
    ${!customized ? text("Sleeve front", sFrontX + sleeveW / 2, sleeveH / 2) : ""}
    ${!customized ? text("Sleeve back", sBackX + sleeveW / 2, sleeveH / 2) : ""}
    ${!customized ? text(`Spine (${sleeveD.toFixed(1)} mm)`, sGlue + sleeveD / 2, sleeveH / 2, { rotate: -90, size: 2.6 }) : ""}
    ${!customized ? text(`Spine (${sleeveD.toFixed(1)} mm)`, sRightX + sleeveD / 2, sleeveH / 2, { rotate: -90, size: 2.6 }) : ""}
  `;

  const trayOffsetY = singlePage ? sleeveH + 8 : 0;
  const trayOffsetX = singlePage ? Math.max(0, (sleeveFlatW - (faceWidthMm + 2 * depthMm)) / 2) : 0;
  const trayData = renderTrayDielinePart({
    offsetX: trayOffsetX,
    offsetY: trayOffsetY,
    innerW: faceWidthMm,
    innerH: faceHeightMm,
    wallDepth: depthMm,
    panelName: "Pull drawer floor",
    appearance,
    panelKey: "tray",
    pageKey: "slip",
    fillBaseHex: frontBaseHex,
    fillExpr: frontFill,
    borderStroke: appearance.borderColor,
    scoopTop: true,
    labelPrefix: "Drawer"
  });

  const depthSummary = dimensions.thicknessPreset === "custom" ? `${depthMm.toFixed(1)} mm stack` : `${dimensions.targetCards} cards`;
  const headBase = `Slipcase + Pull Drawer — ${cardWidthMm.toFixed(1)} x ${cardHeightMm.toFixed(1)} mm cards · ${depthSummary} (${dimensions.paperLabel})`;

  if (singlePage) {
    const innerW = Math.max(sleeveFlatW, faceWidthMm + 2 * depthMm);
    const innerH = sleeveH + 8 + faceHeightMm + 2 * depthMm;
    const defs = `<defs>${frontGrad?.definition || ""}${backGrad?.definition || ""}${sleevePat.definitions}${trayData.def}</defs>`;
    return [wrapBoxPageShell({
      dimensions,
      pageSpec: dimensions.page,
      partName: "box-template",
      heading: headBase,
      innerViewBox: `0 0 ${innerW} ${innerH}`,
      innerW,
      innerH,
      defsMarkup: defs,
      innerContent: `${sleeveGroup}${trayData.markup}`
    })];
  }

  const sleevePage = wrapBoxPageShell({
    dimensions,
    pageSpec: dimensions.partPages[0],
    partName: "box-template-sleeve",
    heading: `${headBase} — Outer Sleeve`,
    innerViewBox: `0 0 ${sleeveFlatW} ${sleeveH}`,
    innerW: sleeveFlatW,
    innerH: sleeveH,
    defsMarkup: `<defs>${frontGrad?.definition || ""}${backGrad?.definition || ""}${sleevePat.definitions}</defs>`,
    innerContent: sleeveGroup
  });
  const trayW = faceWidthMm + 2 * depthMm;
  const trayH = faceHeightMm + 2 * depthMm;
  const trayPage = wrapBoxPageShell({
    dimensions,
    pageSpec: dimensions.partPages[1],
    partName: "box-template-drawer",
    heading: `${headBase} — Pull Drawer Tray`,
    innerViewBox: `0 0 ${trayW} ${trayH}`,
    innerW: trayW,
    innerH: trayH,
    defsMarkup: `<defs>${frontGrad?.definition || ""}${trayData.def}</defs>`,
    innerContent: trayData.markup
  });
  return [sleevePage, trayPage];
}

function renderTelescopeBoxPages(dimensions, { interactive = false } = {}) {
  const { depthMm, faceWidthMm, faceHeightMm, cardWidthMm, cardHeightMm, appearance } = dimensions;
  const lidD = Math.min(depthMm, Math.max(10, Math.round(depthMm * 0.72 * 10) / 10));
  const lidW = faceWidthMm + 2;
  const lidH = faceHeightMm + 2;
  const lidTotalW = lidW + 2 * lidD;
  const lidTotalH = lidH + 2 * lidD;
  const baseTotalW = faceWidthMm + 2 * depthMm;
  const baseTotalH = faceHeightMm + 2 * depthMm;
  const gap = 8;
  const sideMode = dimensions.layoutMode === "single-side";
  const stackMode = dimensions.layoutMode === "single-stack";
  const singlePage = sideMode || stackMode;

  const frontGrad = buildPanelGrad("box-tele-lid-grad", lidW, lidH, lidD, lidD, appearance, "front");
  const backGrad = buildPanelGrad("box-tele-base-grad", faceWidthMm, faceHeightMm, depthMm, depthMm, appearance, "back");
  const frontBaseHex = appearance.useGradient ? appearance.frontGradientStops[0] : appearance.frontColor;
  const backBaseHex = appearance.useGradient ? appearance.backGradientStops[0] : appearance.backColor;
  const frontFill = frontGrad ? `url(#${frontGrad.id})` : appearance.frontColor;
  const backFill = backGrad ? `url(#${backGrad.id})` : appearance.backColor;
  const customized = isBoxAppearanceCustomized(appearance);

  const lidTypo = customized
    ? renderBoxTypography({
      appearance,
      frontCenter: lidD + lidW / 2,
      faceWidthMm: lidW,
      faceHeightMm: lidH,
      bodyTop: lidD,
      leftSideCenter: lidD / 2,
      rightSideCenter: lidD + lidW + lidD / 2,
      depthMm: lidD,
      lidCenterY: lidD / 2
    })
    : "";
  const lidStamps = appearance.stamps.length
    ? renderBoxPanelStamps({ stamps: appearance.stamps, panel: "front", pageKey: "tele-lid", panelX: lidD, bodyTop: lidD, faceWidthMm: lidW, faceHeightMm: lidH, appearance, interactive })
    : "";

  const lidTray = renderTrayDielinePart({
    offsetX: 0,
    offsetY: 0,
    innerW: lidW,
    innerH: lidH,
    wallDepth: lidD,
    panelName: "Outer Cover Lid",
    appearance,
    panelKey: "lid",
    pageKey: "tele",
    fillBaseHex: frontBaseHex,
    fillExpr: frontFill,
    borderStroke: appearance.borderColor,
    extraMarkup: `${lidTypo}${lidStamps}`,
    labelPrefix: "Lid"
  });

  const baseOffX = sideMode ? lidTotalW + gap : (stackMode ? Math.max(0, (lidTotalW - baseTotalW) / 2) : 0);
  const baseOffY = stackMode ? lidTotalH + gap : (sideMode ? Math.max(0, (lidTotalH - baseTotalH) / 2) : 0);
  const baseStamps = appearance.stamps.length
    ? renderBoxPanelStamps({ stamps: appearance.stamps, panel: "back", pageKey: "tele-base", panelX: baseOffX + depthMm, bodyTop: baseOffY + depthMm, faceWidthMm, faceHeightMm, appearance, interactive })
    : "";
  const baseTray = renderTrayDielinePart({
    offsetX: baseOffX,
    offsetY: baseOffY,
    innerW: faceWidthMm,
    innerH: faceHeightMm,
    wallDepth: depthMm,
    panelName: "Inner Base Tray",
    appearance,
    panelKey: "base",
    pageKey: "tele",
    fillBaseHex: backBaseHex,
    fillExpr: backFill,
    borderStroke: appearance.borderColor,
    extraMarkup: baseStamps,
    labelPrefix: "Base"
  });

  const patLid = buildPatternOverlay({
    appearance,
    clipId: "box-tele-lid-pat-clip",
    clipPathD: `<path d="${lidTray.cleanPath}"/>`,
    patternId: "box-tele-lid-pat",
    x: 0,
    y: 0,
    width: lidTotalW,
    height: lidTotalH
  });
  const patBase = buildPatternOverlay({
    appearance,
    clipId: "box-tele-base-pat-clip",
    clipPathD: `<path d="${baseTray.cleanPath}"/>`,
    patternId: "box-tele-base-pat",
    x: baseOffX,
    y: baseOffY,
    width: baseTotalW,
    height: baseTotalH
  });

  const depthSummary = dimensions.thicknessPreset === "custom" ? `${depthMm.toFixed(1)} mm stack` : `${dimensions.targetCards} cards`;
  const heading = `Two-Piece Lid & Base — ${cardWidthMm.toFixed(1)} x ${cardHeightMm.toFixed(1)} mm cards · ${depthSummary} (${dimensions.paperLabel})`;

  if (singlePage) {
    return [wrapBoxPageShell({
      dimensions,
      pageSpec: dimensions.page,
      partName: "box-template",
      heading,
      innerViewBox: `0 0 ${dimensions.flatWidthMm} ${dimensions.flatHeightMm}`,
      innerW: dimensions.flatWidthMm,
      innerH: dimensions.flatHeightMm,
      defsMarkup: `<defs>${frontGrad?.definition || ""}${backGrad?.definition || ""}${lidTray.def}${baseTray.def}${patLid.definitions}${patBase.definitions}</defs>`,
      innerContent: `${lidTray.markup}${patLid.overlay}${baseTray.markup}${patBase.overlay}`
    })];
  }

  return [
    wrapBoxPageShell({
      dimensions,
      pageSpec: dimensions.partPages[0],
      partName: "box-template-lid",
      heading: `${heading} — Outer Cover Lid`,
      innerViewBox: `0 0 ${lidTotalW} ${lidTotalH}`,
      innerW: lidTotalW,
      innerH: lidTotalH,
      defsMarkup: `<defs>${frontGrad?.definition || ""}${lidTray.def}${patLid.definitions}</defs>`,
      innerContent: `${lidTray.markup}${patLid.overlay}`
    }),
    wrapBoxPageShell({
      dimensions,
      pageSpec: dimensions.partPages[1],
      partName: "box-template-base",
      heading: `${heading} — Inner Base Tray`,
      innerViewBox: `0 0 ${baseTotalW} ${baseTotalH}`,
      innerW: baseTotalW,
      innerH: baseTotalH,
      defsMarkup: `<defs>${backGrad?.definition || ""}${baseTray.def}${patBase.definitions}</defs>`,
      innerContent: `${baseTray.markup}${patBase.overlay}`
    })
  ];
}

function renderCaddyBoxPages(dimensions, part = {}, { interactive = false } = {}) {
  const { depthMm, faceWidthMm, faceHeightMm, cardWidthMm, cardHeightMm, appearance } = dimensions;
  const gEnd = BOX_GLUE_TAB_MM;
  const backX = gEnd + depthMm;
  const rightX = backX + faceWidthMm;
  const frontX = rightX + depthMm;
  const frontEnd = frontX + faceWidthMm;
  const backH = faceHeightMm;
  const lipH = Math.max(18, Math.round(faceHeightMm * 0.48 * 10) / 10);
  const lipTop = backH - lipH;
  const bottomEnd = backH + depthMm;
  const flatW = frontEnd;
  const flatH = bottomEnd;
  const isLeftHalf = part.section === "front";
  const isRightHalf = part.section === "back";
  const pageSpec = isLeftHalf || isRightHalf ? dimensions.partPages[isLeftHalf ? 0 : 1] : dimensions.page;
  const viewBoxX = isRightHalf ? rightX - BOX_JOIN_TAB_MM : 0;
  const sectionW = isLeftHalf ? rightX : (isRightHalf ? (flatW - rightX + BOX_JOIN_TAB_MM) : flatW);
  const tab = Math.min(10, Math.max(6, Number((depthMm * 0.7).toFixed(2))));

  const fullPath = [
    `M ${gEnd} ${lipTop}`,
    `L 0 ${lipTop + 4}`,
    `L 0 ${backH - 4}`,
    `L ${gEnd} ${backH}`,
    `L ${gEnd} ${backH + tab}`,
    `L ${backX - 2} ${backH + tab}`,
    `L ${backX} ${backH}`,
    `L ${backX} ${bottomEnd}`,
    `L ${rightX} ${bottomEnd}`,
    `L ${rightX} ${backH}`,
    `L ${rightX + 2} ${backH + tab}`,
    `L ${frontX} ${backH + tab}`,
    `L ${frontX} ${backH}`,
    `L ${frontEnd} ${backH}`,
    `L ${frontEnd} ${lipTop}`,
    `L ${(frontX + faceWidthMm * 0.68).toFixed(2)} ${lipTop}`,
    `A ${(faceWidthMm * 0.18).toFixed(2)} ${Math.min(10, lipH * 0.35).toFixed(2)} 0 0 1 ${(frontX + faceWidthMm * 0.32).toFixed(2)} ${lipTop}`,
    `L ${frontX} ${lipTop}`,
    `L ${rightX} 0`,
    `L ${backX} 0`,
    "Z"
  ].join(" ");

  const frontHalfPath = [
    `M ${gEnd} ${lipTop}`,
    `L 0 ${lipTop + 4}`,
    `L 0 ${backH - 4}`,
    `L ${gEnd} ${backH}`,
    `L ${gEnd} ${backH + tab}`,
    `L ${backX - 2} ${backH + tab}`,
    `L ${backX} ${backH}`,
    `L ${backX} ${bottomEnd}`,
    `L ${rightX} ${bottomEnd}`,
    `L ${rightX} 0`,
    `L ${backX} 0`,
    "Z"
  ].join(" ");

  const backHalfPath = [
    `M ${rightX} ${0}`,
    `L ${rightX - BOX_JOIN_TAB_MM} 4`,
    `L ${rightX - BOX_JOIN_TAB_MM} ${backH - 4}`,
    `L ${rightX} ${backH}`,
    `L ${rightX + 2} ${backH + tab}`,
    `L ${frontX} ${backH + tab}`,
    `L ${frontX} ${backH}`,
    `L ${frontEnd} ${backH}`,
    `L ${frontEnd} ${lipTop}`,
    `L ${(frontX + faceWidthMm * 0.68).toFixed(2)} ${lipTop}`,
    `A ${(faceWidthMm * 0.18).toFixed(2)} ${Math.min(10, lipH * 0.35).toFixed(2)} 0 0 1 ${(frontX + faceWidthMm * 0.32).toFixed(2)} ${lipTop}`,
    `L ${frontX} ${lipTop}`,
    "Z"
  ].join(" ");

  const pagePath = isLeftHalf ? frontHalfPath : isRightHalf ? backHalfPath : fullPath;
  const pageKey = `caddy-${part.section || "single"}`;
  const customized = isBoxAppearanceCustomized(appearance);
  const backGrad = !isRightHalf ? buildPanelGrad(`${pageKey}-back-grad`, faceWidthMm, backH, backX, 0, appearance, "back") : null;
  const frontGrad = !isLeftHalf ? buildPanelGrad(`${pageKey}-front-grad`, faceWidthMm, lipH, frontX, lipTop, appearance, "front") : null;
  const frontBaseHex = appearance.useGradient ? appearance.frontGradientStops[0] : appearance.frontColor;
  const backBaseHex = appearance.useGradient ? appearance.backGradientStops[0] : appearance.backColor;
  const frontFill = frontGrad ? `url(#${frontGrad.id})` : appearance.frontColor;
  const backFill = backGrad ? `url(#${backGrad.id})` : appearance.backColor;

  const pat = buildPatternOverlay({
    appearance,
    clipId: `${pageKey}-pat-clip`,
    clipPathD: `<path d="${pagePath}"/>`,
    patternId: `${pageKey}-pat`,
    x: viewBoxX,
    y: 0,
    width: sectionW,
    height: flatH
  });

  const typo = customized
    ? [
      !isLeftHalf ? renderBoxTypography({
        appearance: { ...appearance, spineText: "", lidText: "" },
        frontCenter: frontX + faceWidthMm / 2,
        faceWidthMm,
        faceHeightMm: lipH,
        bodyTop: lipTop,
        leftSideCenter: null,
        rightSideCenter: null,
        depthMm,
        frontTitleOffsetFactor: 0.62
      }) : "",
      !isRightHalf ? renderBoxTypography({
        appearance: { ...appearance, frontTitle: "", frontSubtitle: "", lidText: "" },
        frontCenter: backX + faceWidthMm / 2,
        faceWidthMm,
        faceHeightMm: lipH,
        bodyTop: lipTop,
        leftSideCenter: gEnd + depthMm / 2,
        rightSideCenter: null,
        depthMm
      }) : "",
      !isLeftHalf && appearance.spineText ? renderBoxTypography({
        appearance: { ...appearance, frontTitle: "", frontSubtitle: "", lidText: "" },
        frontCenter: frontX + faceWidthMm / 2,
        faceWidthMm,
        faceHeightMm: lipH,
        bodyTop: lipTop,
        leftSideCenter: null,
        rightSideCenter: rightX + depthMm / 2,
        depthMm
      }) : ""
    ].join("")
    : "";

  const stamps = appearance.stamps.length
    ? [
      !isLeftHalf ? renderBoxPanelStamps({ stamps: appearance.stamps, panel: "front", pageKey, panelX: frontX, bodyTop: lipTop, faceWidthMm, faceHeightMm: lipH, appearance, interactive }) : "",
      !isRightHalf ? renderBoxPanelStamps({ stamps: appearance.stamps, panel: "back", pageKey, panelX: backX, bodyTop: 0, faceWidthMm, faceHeightMm: backH, appearance, interactive }) : ""
    ].join("")
    : "";

  const panelFills = customized
    ? `<clipPath id="${pageKey}-shape-clip" clipPathUnits="userSpaceOnUse"><path d="${pagePath}"/></clipPath>
       <g clip-path="url(#${pageKey}-shape-clip)">
         ${!isRightHalf ? `<rect x="${gEnd}" y="0" width="${depthMm}" height="${backH}" fill="${backBaseHex}"/><rect x="${backX}" y="0" width="${faceWidthMm}" height="${backH + depthMm}" fill="${backFill}"/>` : ""}
         ${!isLeftHalf ? `<rect x="${rightX}" y="0" width="${depthMm}" height="${backH}" fill="${frontBaseHex}"/><rect x="${frontX}" y="${lipTop}" width="${faceWidthMm}" height="${lipH}" fill="${frontFill}"/>` : ""}
       </g>
       ${!isRightHalf ? `<path class="guide glue-tab-mask" d="M ${gEnd} ${lipTop} L 0 ${lipTop + 4} L 0 ${backH - 4} L ${gEnd} ${backH} Z"/>` : `<path class="guide glue-tab-mask" d="M ${rightX} 0 L ${rightX - BOX_JOIN_TAB_MM} 4 L ${rightX - BOX_JOIN_TAB_MM} ${backH - 4} L ${rightX} ${backH} Z"/>`}`
    : [
      !isRightHalf ? `<rect class="panel" x="${backX}" y="0" width="${faceWidthMm}" height="${backH}"/>` : "",
      !isLeftHalf ? `<rect class="panel" x="${frontX}" y="${lipTop}" width="${faceWidthMm}" height="${lipH}"/>` : ""
    ].join("");

  const folds = [
    !isRightHalf ? line(gEnd, lipTop, gEnd, backH) : "",
    !isRightHalf ? line(backX, 0, backX, backH) : "",
    !isRightHalf ? line(backX, backH, rightX, backH) : "",
    !isRightHalf ? line(gEnd, backH, backX, backH) : "",
    line(rightX, 0, rightX, backH),
    !isLeftHalf ? line(frontX, lipTop, frontX, backH) : "",
    !isLeftHalf ? line(rightX, backH, frontX, backH) : ""
  ].filter(Boolean).join("\n    ");

  const depthSummary = dimensions.thicknessPreset === "custom" ? `${depthMm.toFixed(1)} mm stack` : `${dimensions.targetCards} cards`;
  const heading = `Desktop Display Caddy${isLeftHalf ? " — Back & Base" : isRightHalf ? " — Front Lip" : ""} — ${cardWidthMm.toFixed(1)} x ${cardHeightMm.toFixed(1)} mm cards · ${depthSummary} (${dimensions.paperLabel})`;

  return wrapBoxPageShell({
    dimensions,
    pageSpec,
    partName: `box-template${part.section ? `-${part.section}` : ""}`,
    heading,
    innerViewBox: `${viewBoxX} 0 ${sectionW} ${flatH}`,
    innerW: sectionW,
    innerH: flatH,
    defsMarkup: `<defs>${frontGrad?.definition || ""}${backGrad?.definition || ""}${pat.definitions}</defs>`,
    footerNote: isLeftHalf ? "Join to glue tab on front section" : "",
    innerContent: `
      <path class="guide" d="${pagePath}"/>
      ${panelFills}${pat.overlay}${typo}${stamps}
      ${folds}
      <path class="cut" d="${pagePath}"/>
      ${!isRightHalf ? text("Glue tab", gEnd / 2, lipTop + lipH / 2, { rotate: -90, size: 2.5 }) : text("Glue tab", rightX - BOX_JOIN_TAB_MM / 2, backH / 2, { rotate: -90, size: 2.5 })}
      ${(!customized && !isRightHalf) ? text("Back Display Wall", backX + faceWidthMm / 2, backH / 2) : ""}
      ${!isRightHalf ? text("Base Floor", backX + faceWidthMm / 2, backH + depthMm / 2, { size: 2.8 }) : ""}
      ${(!customized && !isLeftHalf) ? text("Front Cutaway Lip", frontX + faceWidthMm / 2, lipTop + lipH / 2) : ""}
    `
  });
}

function renderSingle3dFaceSvg({ width, height, fill, gradientDef, waveOverlay, patternId, patternOpacity, patternDef, borderColor, borderWidth, extraMarkup = "", clipShapeD = "", outlineColor = "rgba(0,0,0,0.28)" }) {
  const defs = [
    gradientDef || "",
    patternDef || "",
    clipShapeD ? `<clipPath id="face-shape-clip"><path d="${clipShapeD}"/></clipPath>` : ""
  ].filter(Boolean).join("");
  const patternRect = patternId && patternOpacity > 0
    ? `<rect x="0" y="0" width="${width}" height="${height}" fill="url(#${patternId})" opacity="${(patternOpacity / 100 * 0.42).toFixed(2)}"/>`
    : "";
  const strokeWidth = Math.max(0.25, Number(borderWidth) || 0.25);
  const body = clipShapeD
    ? `<g clip-path="url(#face-shape-clip)"><rect x="0" y="0" width="${width}" height="${height}" fill="${fill}"/>${waveOverlay || ""}${patternRect}${extraMarkup}</g><path d="${clipShapeD}" fill="none" stroke="${outlineColor}" stroke-width="${Math.max(0.45, strokeWidth).toFixed(2)}" stroke-linejoin="round"/>`
    : `<rect x="0" y="0" width="${width}" height="${height}" fill="${fill}" stroke="${borderColor}" stroke-width="${strokeWidth}"/>${waveOverlay || ""}${patternRect}${extraMarkup}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="none">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;
}

function buildDeckStack3dPart({ width, height, depth, txMm = 0, tyMm = 0, tzMm = 0, accentColor = "#b45309", inkColor = "#292118" }) {
  const lineStep = Math.max(0.75, depth / Math.max(5, Math.min(18, Math.round(depth / 1.1))));
  const vLines = [];
  for (let x = lineStep; x < depth - 0.35; x += lineStep) {
    vLines.push(`<line x1="${x.toFixed(2)}" y1="0.4" x2="${x.toFixed(2)}" y2="${(height - 0.4).toFixed(2)}" stroke="#cbbba4" stroke-width="0.22"/>`);
  }
  const hLines = [];
  for (let y = lineStep; y < depth - 0.35; y += lineStep) {
    hLines.push(`<line x1="0.4" y1="${y.toFixed(2)}" x2="${(width - 0.4).toFixed(2)}" y2="${y.toFixed(2)}" stroke="#cbbba4" stroke-width="0.22"/>`);
  }
  const cardFront = `
    <rect x="1.8" y="1.8" width="${Math.max(4, width - 3.6).toFixed(2)}" height="${Math.max(4, height - 3.6).toFixed(2)}" rx="1.6" fill="none" stroke="${accentColor}" stroke-width="0.5" opacity="0.65"/>
    <circle cx="${(width / 2).toFixed(2)}" cy="${(height * 0.44).toFixed(2)}" r="${Math.min(width, height) * 0.14}" fill="none" stroke="${accentColor}" stroke-width="0.45" opacity="0.5"/>
    <line x1="${(width * 0.28).toFixed(2)}" y1="${(height * 0.68).toFixed(2)}" x2="${(width * 0.72).toFixed(2)}" y2="${(height * 0.68).toFixed(2)}" stroke="${inkColor}" stroke-width="0.45" opacity="0.4"/>
  `;
  const sideSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${depth} ${height}" width="100%" height="100%" preserveAspectRatio="none"><rect x="0" y="0" width="${depth}" height="${height}" fill="#ebe1d1" stroke="#b5a58d" stroke-width="0.35"/>${vLines.join("")}</svg>`;
  const topSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${depth}" width="100%" height="100%" preserveAspectRatio="none"><rect x="0" y="0" width="${width}" height="${depth}" fill="#f0e7d8" stroke="#b5a58d" stroke-width="0.35"/>${hLines.join("")}</svg>`;
  const faceSvg = renderSingle3dFaceSvg({
    width,
    height,
    fill: "#faf5eb",
    borderColor: "#b5a58d",
    borderWidth: 0.4,
    extraMarkup: cardFront
  });
  return {
    id: "deck",
    wMm: width,
    hMm: height,
    dMm: depth,
    txMm,
    tyMm,
    tzMm,
    shapedFaces: {},
    faces: {
      front: faceSvg,
      back: faceSvg,
      left: sideSvg,
      right: sideSvg,
      top: topSvg,
      bottom: topSvg
    }
  };
}

export function renderBox3dFaces(cardSize, orientation, rawSettings, { playMode = false } = {}) {
  const settings = normalizeBoxTemplateSettings(rawSettings);
  const dims = getBoxTemplateDimensions(cardSize, orientation, settings);
  const { boxStyle, faceWidthMm, faceHeightMm, depthMm, appearance } = dims;
  const frontGrad = buildPanelGrad("box3d-front-grad", faceWidthMm, faceHeightMm, 0, 0, appearance, "front");
  const backGrad = buildPanelGrad("box3d-back-grad", faceWidthMm, faceHeightMm, 0, 0, appearance, "back");
  const sideGrad = buildPanelGrad("box3d-side-grad", depthMm, faceHeightMm, 0, 0, appearance, "front");

  const frontFill = appearance.useGradient ? `url(#${frontGrad.id})` : appearance.frontColor;
  const backFill = appearance.useGradient ? `url(#${backGrad.id})` : appearance.backColor;
  const sideFill = appearance.useGradient ? `url(#${sideGrad.id})` : appearance.frontColor;
  const rightSideFill = appearance.useGradient ? `url(#${backGrad.id})` : appearance.backColor;
  const lidBase = appearance.colorLids ? frontFill : "#f8f9fa";
  const frontBaseHex = appearance.useGradient ? appearance.frontGradientStops[0] : appearance.frontColor;
  const backBaseHex = appearance.useGradient ? appearance.backGradientStops[0] : appearance.backColor;
  const patternOpacity = VALID_BOX_PATTERNS.has(appearance.paperPattern) && appearance.paperPattern !== "none"
    ? appearance.paperPatternOpacity
    : 0;
  const makePattern = (id, baseHex) => patternOpacity > 0
    ? { id, def: renderPaperPatternMarkup(appearance.paperPattern, id, boxColorLuminance(baseHex) < 0.45 ? "#ffffff" : "#261b12") }
    : { id: "", def: "" };

  const frontPat = makePattern("box3d-pat-front", frontBaseHex);
  const backPat = makePattern("box3d-pat-back", backBaseHex);
  const fontSpec = BOX_FONT_STACKS[appearance.textFont] || BOX_FONT_STACKS.pirata;
  const scaleFactor = (Number(appearance.textScale) || 100) / 100;

  const lipH = Math.max(18, Math.round(faceHeightMm * 0.48 * 10) / 10);
  const lipTop = faceHeightMm - lipH;

  const frontTypeSvg = renderBoxTypography({
    appearance: { ...appearance, spineText: "", lidText: "" },
    frontCenter: faceWidthMm / 2,
    faceWidthMm,
    faceHeightMm: boxStyle === "caddy" ? lipH : faceHeightMm,
    bodyTop: boxStyle === "caddy" ? lipTop : 0,
    leftSideCenter: null,
    rightSideCenter: null,
    depthMm,
    frontTitleOffsetFactor: boxStyle === "caddy" ? 0.62 : 0.52
  });
  const frontStampsSvg = renderBoxPanelStamps({
    stamps: appearance.stamps,
    panel: "front",
    pageKey: "3d",
    panelX: 0,
    bodyTop: boxStyle === "caddy" ? lipTop : 0,
    faceWidthMm,
    faceHeightMm: boxStyle === "caddy" ? lipH : faceHeightMm,
    appearance,
    interactive: false
  });
  const backStampsSvg = renderBoxPanelStamps({ stamps: appearance.stamps, panel: "back", pageKey: "3d", panelX: 0, bodyTop: 0, faceWidthMm, faceHeightMm, appearance, interactive: false });

  const notchStartX = (faceWidthMm * 0.36).toFixed(2);
  const notchRadiusX = (faceWidthMm * 0.14).toFixed(2);
  const notchEndX = (faceWidthMm * 0.64).toFixed(2);
  const tuckNotchPath = `M 0 0 L ${notchStartX} 0 A ${notchRadiusX} 6.5 0 0 0 ${notchEndX} 0 L ${faceWidthMm} 0 L ${faceWidthMm} ${faceHeightMm} L 0 ${faceHeightMm} Z`;
  const tuckLidExtra = appearance.lidText && depthMm >= 4.5
    ? `<text x="${(faceWidthMm / 2).toFixed(2)}" y="${(depthMm / 2).toFixed(2)}" text-anchor="middle" dominant-baseline="middle" fill="${appearance.textColor}" style="font-family:${escapeXml(fontSpec.f)};font-weight:${fontSpec.w};font-size:${Math.max(1.9, Math.min(depthMm * 0.52, faceWidthMm * 0.085, 4.4) * Math.min(scaleFactor, 1.15)).toFixed(2)}px;letter-spacing:0.04em">${escapeXml(appearance.lidText)}</text>`
    : "";
  const tuckLidSeam = `<path d="M 0 ${depthMm} L ${faceWidthMm} ${depthMm} M ${(faceWidthMm * 0.25).toFixed(2)} ${(depthMm - 0.6).toFixed(2)} Q ${(faceWidthMm / 2).toFixed(2)} ${(depthMm - 3.2).toFixed(2)} ${(faceWidthMm * 0.75).toFixed(2)} ${(depthMm - 0.6).toFixed(2)}" fill="none" stroke="${appearance.borderColor}" stroke-width="0.45" stroke-dasharray="1.6 1" opacity="0.55"/>`;

  const spineCenterY = boxStyle === "caddy" ? lipTop + lipH / 2 : faceHeightMm / 2;
  const spineTextMaxH = boxStyle === "caddy" ? lipH * 0.85 : faceHeightMm * 0.86;
  const spineLabel = appearance.spineText && depthMm >= 4.5
    ? `<text x="${(depthMm / 2).toFixed(2)}" y="${spineCenterY.toFixed(2)}" transform="rotate(-90 ${(depthMm / 2).toFixed(2)} ${spineCenterY.toFixed(2)})" text-anchor="middle" dominant-baseline="middle" fill="${appearance.textColor}" style="font-family:${escapeXml(fontSpec.f)};font-weight:${fontSpec.w};font-size:${Math.max(1.8, Math.min(depthMm * 0.54, spineTextMaxH * 0.14, 4.2) * Math.min(scaleFactor, 1.15)).toFixed(2)}px;letter-spacing:0.06em">${escapeXml(appearance.spineText)}</text>`
    : "";

  const defaultFrontFace = renderSingle3dFaceSvg({
    width: faceWidthMm, height: faceHeightMm, fill: frontFill,
    gradientDef: frontGrad?.definition,
    waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? frontGrad?.wave : "",
    patternId: frontPat.id, patternDef: frontPat.def, patternOpacity,
    borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
    extraMarkup: `${frontTypeSvg}${frontStampsSvg}`
  });
  const defaultBackFace = renderSingle3dFaceSvg({
    width: faceWidthMm, height: faceHeightMm, fill: backFill,
    gradientDef: backGrad?.definition,
    waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? backGrad?.wave : "",
    patternId: backPat.id, patternDef: backPat.def, patternOpacity,
    borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
    extraMarkup: `${backStampsSvg}`,
    clipShapeD: boxStyle === "tuck" ? tuckNotchPath : ""
  });
  const defaultLeftFace = renderSingle3dFaceSvg({
    width: depthMm, height: faceHeightMm, fill: sideFill,
    gradientDef: sideGrad?.definition,
    waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? sideGrad?.wave : "",
    patternId: frontPat.id, patternDef: frontPat.def, patternOpacity,
    borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
    extraMarkup: spineLabel
  });
  const defaultRightFace = renderSingle3dFaceSvg({
    width: depthMm, height: faceHeightMm, fill: rightSideFill,
    gradientDef: backGrad?.definition,
    patternId: backPat.id, patternDef: backPat.def, patternOpacity,
    borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
    extraMarkup: spineLabel
  });
  const defaultTopFace = renderSingle3dFaceSvg({
    width: faceWidthMm, height: depthMm, fill: lidBase,
    gradientDef: appearance.colorLids ? frontGrad?.definition : "",
    patternId: appearance.colorLids ? frontPat.id : "",
    patternDef: appearance.colorLids ? frontPat.def : "",
    patternOpacity: appearance.colorLids ? patternOpacity : 0,
    borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
    extraMarkup: `${tuckLidSeam}${tuckLidExtra}`
  });
  const defaultBottomFace = renderSingle3dFaceSvg({
    width: faceWidthMm, height: depthMm, fill: lidBase,
    gradientDef: appearance.colorLids ? frontGrad?.definition : "",
    patternId: appearance.colorLids ? frontPat.id : "",
    patternDef: appearance.colorLids ? frontPat.def : "",
    patternOpacity: appearance.colorLids ? patternOpacity : 0,
    borderColor: appearance.borderColor, borderWidth: appearance.borderWidth
  });

  const baseDeckPart = buildDeckStack3dPart({
    width: Math.max(8, faceWidthMm - 3.2),
    height: Math.max(12, faceHeightMm - 4),
    depth: Math.max(3, depthMm - 3.2),
    accentColor: appearance.borderColor,
    inkColor: appearance.textColor
  });

  let model = {
    style: "tuck",
    boundsMm: { w: faceWidthMm, h: faceHeightMm, d: depthMm },
    parts: playMode
      ? [
          {
            ...baseDeckPart,
            tyMm: 1,
            tzMm: 0,
            closedPose: { txMm: 0, tyMm: 1, tzMm: 0, rxDeg: 0 },
            openPose: { txMm: 0, tyMm: -faceHeightMm * 0.34, tzMm: 0.6, rxDeg: 0 }
          },
          {
            id: "tuck",
            wMm: faceWidthMm,
            hMm: faceHeightMm,
            dMm: depthMm,
            txMm: 0,
            tyMm: 0,
            tzMm: 0,
            closedPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
            openPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
            shapedFaces: { back: true },
            faces: {
              front: defaultFrontFace,
              back: defaultBackFace,
              left: defaultLeftFace,
              right: defaultRightFace,
              bottom: defaultBottomFace
            }
          },
          {
            id: "tuck-lid",
            wMm: faceWidthMm,
            hMm: depthMm,
            dMm: 0.4,
            isTopLidFlap: true,
            hingeMm: { y: -faceHeightMm / 2, z: -depthMm / 2 },
            closedPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
            openPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 112 },
            shapedFaces: {},
            faces: { top: defaultTopFace }
          }
        ]
      : [
          {
            id: "tuck",
            wMm: faceWidthMm,
            hMm: faceHeightMm,
            dMm: depthMm,
            txMm: 0,
            tyMm: 0,
            tzMm: 0,
            shapedFaces: { back: true },
            faces: {
              front: defaultFrontFace,
              back: defaultBackFace,
              left: defaultLeftFace,
              right: defaultRightFace,
              top: defaultTopFace,
              bottom: defaultBottomFace
            }
          }
        ]
  };

  if (boxStyle === "caddy") {
    const caddyFrontShape = [
      `M 0 ${lipTop}`,
      `L ${(faceWidthMm * 0.32).toFixed(2)} ${lipTop}`,
      `A ${(faceWidthMm * 0.18).toFixed(2)} ${Math.min(10, lipH * 0.35).toFixed(2)} 0 0 0 ${(faceWidthMm * 0.68).toFixed(2)} ${lipTop}`,
      `L ${faceWidthMm} ${lipTop}`,
      `L ${faceWidthMm} ${faceHeightMm}`,
      `L 0 ${faceHeightMm}`,
      "Z"
    ].join(" ");
    const caddyLeftShape = `M 0 0 L ${depthMm} ${lipTop} L ${depthMm} ${faceHeightMm} L 0 ${faceHeightMm} Z`;
    const caddyRightShape = `M 0 ${lipTop} L ${depthMm} 0 L ${depthMm} ${faceHeightMm} L 0 ${faceHeightMm} Z`;

    const caddyFrontFace = renderSingle3dFaceSvg({
      width: faceWidthMm, height: faceHeightMm, fill: frontFill,
      gradientDef: frontGrad?.definition,
      waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? frontGrad?.wave : "",
      patternId: frontPat.id, patternDef: frontPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      clipShapeD: caddyFrontShape,
      extraMarkup: `${frontTypeSvg}${frontStampsSvg}`
    });
    const caddyLeftFace = renderSingle3dFaceSvg({
      width: depthMm, height: faceHeightMm, fill: sideFill,
      gradientDef: sideGrad?.definition,
      waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? sideGrad?.wave : "",
      patternId: frontPat.id, patternDef: frontPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      clipShapeD: caddyLeftShape,
      extraMarkup: spineLabel
    });
    const caddyRightFace = renderSingle3dFaceSvg({
      width: depthMm, height: faceHeightMm, fill: rightSideFill,
      gradientDef: backGrad?.definition,
      patternId: backPat.id, patternDef: backPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      clipShapeD: caddyRightShape,
      extraMarkup: spineLabel
    });
    const caddyBackFace = renderSingle3dFaceSvg({
      width: faceWidthMm, height: faceHeightMm, fill: backFill,
      gradientDef: backGrad?.definition,
      waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? backGrad?.wave : "",
      patternId: backPat.id, patternDef: backPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      extraMarkup: backStampsSvg
    });

    model = {
      style: "caddy",
      boundsMm: { w: faceWidthMm, h: faceHeightMm, d: depthMm },
      parts: [
        {
          ...baseDeckPart,
          tyMm: 1.5,
          tzMm: 0,
          closedPose: { txMm: 0, tyMm: 1.5, tzMm: 0, rxDeg: 0 },
          openPose: { txMm: 0, tyMm: -faceHeightMm * 0.28, tzMm: 1.8, rxDeg: -6 }
        },
        {
          id: "caddy",
          wMm: faceWidthMm,
          hMm: faceHeightMm,
          dMm: depthMm,
          txMm: 0,
          tyMm: 0,
          tzMm: 0,
          closedPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
          openPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
          shapedFaces: { front: true, left: true, right: true },
          faces: {
            front: caddyFrontFace,
            back: caddyBackFace,
            left: caddyLeftFace,
            right: caddyRightFace,
            bottom: defaultBottomFace
          }
        }
      ]
    };
  } else if (boxStyle === "slipcase") {
    const sleeveW = faceWidthMm + 1.6;
    const sleeveH = faceHeightMm + 1.6;
    const sleeveD = depthMm + 1.2;
    const sNotchR = (sleeveW * 0.14).toFixed(2);
    const sleeveShape = [
      `M 0 0 L ${(sleeveW * 0.36).toFixed(2)} 0`,
      `A ${sNotchR} 6 0 0 0 ${(sleeveW * 0.64).toFixed(2)} 0`,
      `L ${sleeveW} 0 L ${sleeveW} ${sleeveH}`,
      `L ${(sleeveW * 0.64).toFixed(2)} ${sleeveH}`,
      `A ${sNotchR} 6 0 0 0 ${(sleeveW * 0.36).toFixed(2)} ${sleeveH}`,
      `L 0 ${sleeveH} Z`
    ].join(" ");
    const drawerBackShape = [
      `M 0 0 L ${(faceWidthMm * 0.34).toFixed(2)} 0`,
      `A ${(faceWidthMm * 0.16).toFixed(2)} 6 0 0 0 ${(faceWidthMm * 0.66).toFixed(2)} 0`,
      `L ${faceWidthMm} 0 L ${faceWidthMm} ${faceHeightMm} L 0 ${faceHeightMm} Z`
    ].join(" ");
    const pullMm = faceHeightMm * 0.38;
    const sleeveShiftY = pullMm * 0.35;
    const drawerShiftY = -pullMm * 0.55;

    const sleeveFrontFace = renderSingle3dFaceSvg({
      width: sleeveW, height: sleeveH, fill: frontFill,
      gradientDef: frontGrad?.definition,
      waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? frontGrad?.wave : "",
      patternId: frontPat.id, patternDef: frontPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      clipShapeD: sleeveShape,
      extraMarkup: `${frontTypeSvg}${frontStampsSvg}`
    });
    const sleeveBackFace = renderSingle3dFaceSvg({
      width: sleeveW, height: sleeveH, fill: backFill,
      gradientDef: backGrad?.definition,
      waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? backGrad?.wave : "",
      patternId: backPat.id, patternDef: backPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      clipShapeD: sleeveShape,
      extraMarkup: backStampsSvg
    });
    const drawerFloorFace = renderSingle3dFaceSvg({
      width: faceWidthMm, height: faceHeightMm, fill: frontBaseHex,
      gradientDef: frontGrad?.definition,
      patternId: frontPat.id, patternDef: frontPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      clipShapeD: drawerBackShape
    });
    const drawerSideFace = renderSingle3dFaceSvg({
      width: depthMm, height: faceHeightMm, fill: sideFill,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      extraMarkup: `<rect x="0" y="0" width="${depthMm}" height="${faceHeightMm}" fill="rgba(0,0,0,0.08)"/>`
    });
    const drawerTopBottomFace = renderSingle3dFaceSvg({
      width: faceWidthMm, height: depthMm, fill: sideFill,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth
    });

    model = {
      style: "slipcase",
      boundsMm: { w: sleeveW, h: sleeveH + pullMm * 0.9, d: sleeveD },
      parts: [
        {
          ...baseDeckPart,
          tyMm: drawerShiftY + 1,
          tzMm: 0.4,
          closedPose: { txMm: 0, tyMm: 0, tzMm: 0.4, rxDeg: 0 },
          openPose: { txMm: 0, tyMm: -faceHeightMm * 0.56, tzMm: 0.4, rxDeg: 0 }
        },
        {
          id: "drawer",
          wMm: faceWidthMm,
          hMm: faceHeightMm,
          dMm: depthMm,
          txMm: 0,
          tyMm: drawerShiftY,
          tzMm: 0,
          closedPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
          openPose: { txMm: 0, tyMm: -faceHeightMm * 0.56, tzMm: 0, rxDeg: 0 },
          shapedFaces: { back: true },
          faces: {
            back: drawerFloorFace,
            left: drawerSideFace,
            right: drawerSideFace,
            top: drawerTopBottomFace,
            bottom: drawerTopBottomFace
          }
        },
        {
          id: "sleeve",
          wMm: sleeveW,
          hMm: sleeveH,
          dMm: sleeveD,
          txMm: 0,
          tyMm: sleeveShiftY,
          tzMm: 0,
          closedPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
          openPose: { txMm: 0, tyMm: sleeveShiftY * 1.1, tzMm: 0, rxDeg: 0 },
          shapedFaces: { front: true, back: true },
          faces: {
            front: sleeveFrontFace,
            back: sleeveBackFace,
            left: defaultLeftFace,
            right: defaultRightFace
          }
        }
      ]
    };
  } else if (boxStyle === "telescope") {
    const lidD = Math.min(depthMm, Math.max(10, Math.round(depthMm * 0.72 * 10) / 10));
    const lidW = faceWidthMm + 2;
    const lidH = faceHeightMm + 2;
    const lidShiftZ = depthMm * 0.56 + 4;
    const baseShiftZ = -(lidD * 0.36 + 2);
    const baseWallTB = renderSingle3dFaceSvg({
      width: faceWidthMm, height: depthMm, fill: backFill,
      gradientDef: backGrad?.definition,
      patternId: backPat.id, patternDef: backPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth
    });
    const baseWallLR = renderSingle3dFaceSvg({
      width: depthMm, height: faceHeightMm, fill: rightSideFill,
      gradientDef: backGrad?.definition,
      patternId: backPat.id, patternDef: backPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth
    });
    const lidWallTB = renderSingle3dFaceSvg({
      width: lidW, height: lidD, fill: lidBase,
      gradientDef: appearance.colorLids ? frontGrad?.definition : "",
      patternId: appearance.colorLids ? frontPat.id : "",
      patternDef: appearance.colorLids ? frontPat.def : "",
      patternOpacity: appearance.colorLids ? patternOpacity : 0,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      extraMarkup: tuckLidExtra
    });
    const lidWallLR = renderSingle3dFaceSvg({
      width: lidD, height: lidH, fill: sideFill,
      gradientDef: sideGrad?.definition,
      patternId: frontPat.id, patternDef: frontPat.def, patternOpacity,
      borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
      extraMarkup: spineLabel
    });

    model = {
      style: "telescope",
      boundsMm: { w: lidW, h: lidH, d: depthMm + lidD + 6 },
      parts: [
        {
          id: "base",
          wMm: faceWidthMm,
          hMm: faceHeightMm,
          dMm: depthMm,
          txMm: 0,
          tyMm: 0,
          tzMm: baseShiftZ,
          closedPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
          openPose: { txMm: 0, tyMm: 0, tzMm: -(depthMm * 0.45 + 2), rxDeg: 0 },
          shapedFaces: {},
          faces: {
            back: renderSingle3dFaceSvg({
              width: faceWidthMm, height: faceHeightMm, fill: backFill,
              gradientDef: backGrad?.definition,
              waveOverlay: appearance.useGradient && appearance.gradientMode === "wave" ? backGrad?.wave : "",
              patternId: backPat.id, patternDef: backPat.def, patternOpacity,
              borderColor: appearance.borderColor, borderWidth: appearance.borderWidth,
              extraMarkup: backStampsSvg
            }),
            left: baseWallLR,
            right: baseWallLR,
            top: baseWallTB,
            bottom: baseWallTB
          }
        },
        {
          ...baseDeckPart,
          tyMm: 0,
          tzMm: baseShiftZ + 2,
          closedPose: { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 },
          openPose: { txMm: 0, tyMm: 0, tzMm: -(depthMm * 0.45) + 2, rxDeg: 0 }
        },
        {
          id: "lid",
          wMm: lidW,
          hMm: lidH,
          dMm: lidD,
          txMm: 0,
          tyMm: 0,
          tzMm: lidShiftZ,
          closedPose: { txMm: 0, tyMm: 0, tzMm: depthMm * 0.14, rxDeg: 0 },
          openPose: { txMm: 0, tyMm: 0, tzMm: depthMm * 0.72 + 5, rxDeg: 0 },
          shapedFaces: {},
          faces: {
            front: defaultFrontFace,
            left: lidWallLR,
            right: lidWallLR,
            top: lidWallTB,
            bottom: lidWallTB
          }
        }
      ]
    };
  }

  return {
    dimensions: dims,
    faces: {
      front: model.parts[model.parts.length - 1]?.faces?.front || defaultFrontFace,
      back: model.parts[0]?.faces?.back || defaultBackFace,
      left: model.parts[model.parts.length - 1]?.faces?.left || defaultLeftFace,
      right: model.parts[model.parts.length - 1]?.faces?.right || defaultRightFace,
      top: model.parts[model.parts.length - 1]?.faces?.top || defaultTopFace,
      bottom: model.parts[model.parts.length - 1]?.faces?.bottom || defaultBottomFace
    },
    model
  };
}

export function createBoxTemplatePages(cardSize, orientation, rawSettings, options = {}) {
  const settings = normalizeBoxTemplateSettings(rawSettings);
  const dimensions = getBoxTemplateDimensions(cardSize, orientation, settings);
  if (!dimensions.pageCount) {
    return {
      dimensions,
      pages: [],
      capacity: 0,
      cardCaliperMm: dimensions.cardCaliperMm
    };
  }
  let pages = [];
  if (dimensions.boxStyle === "slipcase") {
    pages = renderSlipcaseBoxPages(dimensions, options);
  } else if (dimensions.boxStyle === "telescope") {
    pages = renderTelescopeBoxPages(dimensions, options);
  } else if (dimensions.boxStyle === "caddy") {
    pages = dimensions.pageCount === 1
      ? [renderCaddyBoxPages(dimensions, {}, options)]
      : [renderCaddyBoxPages(dimensions, { section: "front" }, options), renderCaddyBoxPages(dimensions, { section: "back" }, options)];
  } else {
    pages = dimensions.pageCount === 1
      ? [renderTuckBoxPage(dimensions, {}, options)]
      : [renderTuckBoxPage(dimensions, { section: "front" }, options), renderTuckBoxPage(dimensions, { section: "back" }, options)];
  }
  return {
    dimensions,
    pages,
    capacity: estimateCardsInBox(dimensions.depthMm, settings.thicknessPreset === "custom" ? "standard" : settings.thicknessPreset),
    cardCaliperMm: dimensions.cardCaliperMm
  };
}
