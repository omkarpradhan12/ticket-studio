import { SIZES, isVisitingSize } from "./card-sizes.mjs?v=phase12c-fix3";
import { normalizeExtraStamp, renderStampMarkup } from "./stamps.mjs?v=phase12c-fix3";
import { renderBoxPanelGradient } from "./gradient-renderer.mjs?v=phase12c-fix3";
import { PAPER_PATTERNS, renderPaperPatternMarkup } from "./paper-patterns.mjs?v=phase12c-fix3";

export const BOX_TEMPLATE_STAMP_MAX = 12;
export const BOX_TEMPLATE_STAMP_SCALE_MIN = 30;
export const BOX_TEMPLATE_STAMP_SCALE_MAX = 300;
export const BOX_TEMPLATE_STAMP_DEFAULT_SCALE = 100;

const BOX_TEMPLATE_APPEARANCE_DEFAULTS = Object.freeze({
  useGradient: false,
  samePanelColors: false,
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
  stamps: Object.freeze([])
});

export const BOX_TEMPLATE_DEFAULTS = Object.freeze({
  paperGsm: 300,
  targetCards: 48,
  appearance: BOX_TEMPLATE_APPEARANCE_DEFAULTS
});

const BOX_GLUE_TAB_MM = 12;
const BOX_FACE_WIDTH_CLEARANCE_MM = 6;
const BOX_FACE_HEIGHT_CLEARANCE_MM = 8;
const BOX_TUCK_MM = 15;
const BOX_JOIN_TAB_MM = 12;
const BOX_PAGE_HEADER_MM = 10;
const BOX_PAGE_FOOTER_MM = 14;
const MAX_BOX_TARGET_CARDS = 500;
const VALID_BOX_PATTERNS = new Set(PAPER_PATTERNS.map(pattern => pattern.id));
const BOX_PAGE_LANDSCAPE = Object.freeze({ widthMm: 297, heightMm: 210, orientation: "landscape" });
const BOX_PAGE_PORTRAIT = Object.freeze({ widthMm: 210, heightMm: 297, orientation: "portrait" });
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

function renderBoxPatternLayer({ appearance, path, pageKey, viewBoxX, sectionWidthMm, flatHeightMm, bodyTop, bodyBottom, frontEnd, isBackSection }) {
  const pattern = appearance.paperPattern;
  const opacity = Math.max(0, Math.min(100, Number(appearance.paperPatternOpacity) || 0));
  if (!VALID_BOX_PATTERNS.has(pattern) || pattern === "none" || opacity <= 0) return { definitions: "", overlay: "" };

  const frontBase = appearance.useGradient ? appearance.frontGradientStops[0] : appearance.frontColor;
  const backBase = appearance.useGradient ? appearance.backGradientStops[0] : appearance.backColor;
  const patternColor = (boxColorLuminance(frontBase) + boxColorLuminance(backBase)) / 2 < 0.45
    ? "#ffffff"
    : "#261b12";
  const patternId = `box-${pageKey}-paper-pattern`;
  const clipId = `box-${pageKey}-printable-faces`;
  const glueTabHole = `M 0 ${bodyTop} L ${BOX_GLUE_TAB_MM} ${bodyTop} L ${BOX_GLUE_TAB_MM} ${bodyBottom} L 0 ${bodyBottom} Z`;
  const joinTabHole = isBackSection
    ? `M ${frontEnd} ${bodyTop} L ${frontEnd - BOX_JOIN_TAB_MM} ${bodyTop + 4} L ${frontEnd - BOX_JOIN_TAB_MM} ${bodyBottom - 4} L ${frontEnd} ${bodyBottom} Z`
    : "";
  const definitions = `${renderPaperPatternMarkup(pattern, patternId, patternColor)}<clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><path d="${path} ${glueTabHole} ${joinTabHole}" clip-rule="evenodd" fill-rule="evenodd"/></clipPath>`;
  const overlay = `<rect x="${viewBoxX}" y="0" width="${sectionWidthMm}" height="${flatHeightMm}" fill="url(#${patternId})" opacity="${(opacity / 100 * 0.42).toFixed(2)}" clip-path="url(#${clipId})" pointer-events="none"/>`;
  return { definitions, overlay };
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
    stamps.push({
      ...stamp,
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
  return {
    useGradient: source.useGradient === true,
    samePanelColors,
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
    stamps: sanitizeBoxTemplateStamps(source.stamps)
  };
}

export function normalizeBoxTemplateSettings(raw = {}) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const gsm = Number(source.paperGsm);
  const targetCards = Number(source.targetCards);
  return {
    paperGsm: Number.isFinite(gsm) ? Math.max(100, Math.min(700, Math.round(gsm / 50) * 50)) : BOX_TEMPLATE_DEFAULTS.paperGsm,
    targetCards: Number.isFinite(targetCards)
      ? Math.max(1, Math.min(MAX_BOX_TARGET_CARDS, Math.round(targetCards)))
      : BOX_TEMPLATE_DEFAULTS.targetCards,
    appearance: normalizeBoxAppearance(source.appearance)
  };
}

export function estimateCardCaliperMm(paperGsm) {
  const gsm = Math.max(100, Math.min(700, Number(paperGsm) || BOX_TEMPLATE_DEFAULTS.paperGsm));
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

export function estimateCardsInBox(depthMm, paperGsm) {
  const depth = Number(depthMm);
  if (!Number.isFinite(depth) || depth <= 1) return 0;
  const caliper = estimateCardCaliperMm(paperGsm);
  return Math.floor((depth - 1) / caliper + 1e-9);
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
  const { paperGsm, targetCards, appearance } = normalizeBoxTemplateSettings(rawSettings);
  const cardCaliperMm = estimateCardCaliperMm(paperGsm);
  const depthMm = Math.round((targetCards * cardCaliperMm + 1) * 100) / 100;
  const faceWidthMm = cardWidthMm + BOX_FACE_WIDTH_CLEARANCE_MM;
  const faceHeightMm = cardHeightMm + BOX_FACE_HEIGHT_CLEARANCE_MM;
  const flatWidthMm = BOX_GLUE_TAB_MM + (2 * depthMm) + (2 * faceWidthMm);
  const flatHeightMm = faceHeightMm + (2 * (depthMm + BOX_TUCK_MM));
  const frontStart = BOX_GLUE_TAB_MM + depthMm;
  const splitX = frontStart + faceWidthMm;
  const frontSectionWidthMm = splitX;
  const backSectionWidthMm = flatWidthMm - splitX + BOX_JOIN_TAB_MM;
  const pageHeightAvailable = BOX_PAGE_PORTRAIT.heightMm - BOX_PAGE_HEADER_MM - BOX_PAGE_FOOTER_MM;
  const fitsPortrait = flatWidthMm <= BOX_PAGE_PORTRAIT.widthMm
    && flatHeightMm <= pageHeightAvailable;
  const fitsLandscape = flatWidthMm <= BOX_PAGE_LANDSCAPE.widthMm
    && flatHeightMm <= BOX_PAGE_LANDSCAPE.heightMm - BOX_PAGE_HEADER_MM - BOX_PAGE_FOOTER_MM;
  const fitsTwoPortraitPages = Math.max(frontSectionWidthMm, backSectionWidthMm) <= BOX_PAGE_PORTRAIT.widthMm
    && flatHeightMm <= pageHeightAvailable;
  const page = fitsPortrait
    ? BOX_PAGE_PORTRAIT
    : fitsLandscape ? BOX_PAGE_LANDSCAPE : BOX_PAGE_PORTRAIT;
  const pageCount = fitsPortrait || fitsLandscape ? 1 : fitsTwoPortraitPages ? 2 : 0;
  const maxDepthOnePage = [
    Math.min(
      (BOX_PAGE_PORTRAIT.widthMm - BOX_GLUE_TAB_MM - (2 * faceWidthMm)) / 2,
      (pageHeightAvailable - faceHeightMm) / 2 - BOX_TUCK_MM
    ),
    Math.min(
      (BOX_PAGE_LANDSCAPE.widthMm - BOX_GLUE_TAB_MM - (2 * faceWidthMm)) / 2,
      (BOX_PAGE_LANDSCAPE.heightMm - BOX_PAGE_HEADER_MM - BOX_PAGE_FOOTER_MM - faceHeightMm) / 2 - BOX_TUCK_MM
    )
  ];
  const maxDepthTwoPages = Math.min(
    BOX_PAGE_PORTRAIT.widthMm - BOX_GLUE_TAB_MM - faceWidthMm,
    (pageHeightAvailable - faceHeightMm) / 2 - BOX_TUCK_MM
  );
  const maxDepthMm = Math.max(...maxDepthOnePage, maxDepthTwoPages);
  const maxCards = Math.min(
    MAX_BOX_TARGET_CARDS,
    Math.max(0, Math.floor((maxDepthMm - 1) / cardCaliperMm))
  );
  return {
    cardWidthMm,
    cardHeightMm,
    faceWidthMm,
    faceHeightMm,
    depthMm,
    paperGsm,
    targetCards,
    appearance,
    cardCaliperMm,
    flatWidthMm,
    flatHeightMm,
    page,
    pageCount,
    maxCards,
    splitX,
    frontSectionWidthMm,
    backSectionWidthMm
  };
}

function boxCutPath({ depthMm, faceWidthMm, faceHeightMm }) {
  const glueEnd = BOX_GLUE_TAB_MM;
  const frontStart = glueEnd + depthMm;
  const frontEnd = frontStart + faceWidthMm;
  const backStart = frontEnd + depthMm;
  const backEnd = backStart + faceWidthMm;
  const bodyTop = BOX_TUCK_MM + depthMm;
  const bodyBottom = bodyTop + faceHeightMm;
  const bottomLidEnd = bodyBottom + depthMm;
  const bottomEdge = bottomLidEnd + BOX_TUCK_MM;
  return {
    frontStart,
    frontEnd,
    backStart,
    backEnd,
    bodyTop,
    bodyBottom,
    bottomLidEnd,
    bottomEdge,
    path: [
      `M ${glueEnd} ${bodyTop}`,
      `L 0 ${bodyTop + 5}`,
      `L 0 ${bodyBottom - 5}`,
      `L ${glueEnd} ${bodyBottom}`,
      `L ${glueEnd} ${bottomLidEnd - 2}`,
      `L ${glueEnd + depthMm - 2} ${bottomLidEnd}`,
      `L ${frontStart} ${bottomLidEnd}`,
      `L ${frontStart} ${bottomEdge - 5}`,
      `Q ${frontStart} ${bottomEdge} ${frontStart + 5} ${bottomEdge}`,
      `L ${frontEnd - 5} ${bottomEdge}`,
      `Q ${frontEnd} ${bottomEdge} ${frontEnd} ${bottomEdge - 5}`,
      `L ${frontEnd} ${bottomLidEnd}`,
      `L ${frontEnd + 2} ${bottomLidEnd}`,
      `L ${backStart - 2} ${bottomLidEnd}`,
      `L ${backStart} ${bodyBottom}`,
      `L ${backEnd} ${bodyBottom}`,
      `L ${backEnd} ${bodyTop}`,
      `L ${backStart} ${bodyTop}`,
      `L ${backStart} ${BOX_TUCK_MM + 2}`,
      `L ${backStart - 2} ${BOX_TUCK_MM}`,
      `L ${frontEnd + 2} ${BOX_TUCK_MM}`,
      `L ${frontEnd} ${BOX_TUCK_MM}`,
      `L ${frontEnd} 5`,
      `Q ${frontEnd} 0 ${frontEnd - 5} 0`,
      `L ${frontStart + 5} 0`,
      `Q ${frontStart} 0 ${frontStart} 5`,
      `L ${frontStart} ${BOX_TUCK_MM}`,
      `L ${frontStart - 2} ${BOX_TUCK_MM}`,
      `L ${glueEnd + 2} ${BOX_TUCK_MM}`,
      `L ${glueEnd} ${BOX_TUCK_MM + 2}`,
      "Z"
    ].join(" ")
  };
}

function line(x1, y1, x2, y2, className = "fold") {
  return `<line class="${className}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
}

function text(value, x, y, { rotate = null, size = 3.5 } = {}) {
  const transform = rotate === null ? "" : ` transform="rotate(${rotate} ${x} ${y})"`;
  return `<text class="label"${transform} x="${x}" y="${y}" style="font-size:${size}px">${value}</text>`;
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
  return stamps.map((stamp, index) => {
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
    return `<g class="box-stamp-target" data-box-stamp-index="${index}" data-box-panel="${panel}" data-x="${x}" data-y="${y}" data-r="${rotation}" data-scale="${scale}" data-panel-x="${panelX}" data-panel-y="${bodyTop}" data-panel-width="${faceWidthMm}" data-panel-height="${faceHeightMm}"><g class="box-stamp-art">${artwork}</g>${handles}</g>`;
  }).join("");
}

function renderBoxNet(dimensions, part = {}, { interactive = false } = {}) {
  const {
    depthMm,
    faceWidthMm,
    faceHeightMm,
    flatWidthMm,
    flatHeightMm,
    cardWidthMm,
    cardHeightMm,
    appearance
  } = dimensions;
  const geometry = boxCutPath({ depthMm, faceWidthMm, faceHeightMm });
  const isFrontSection = part.section === "front";
  const isBackSection = part.section === "back";
  const sectionWidthMm = isFrontSection
    ? dimensions.frontSectionWidthMm
    : isBackSection ? dimensions.backSectionWidthMm : flatWidthMm;
  const viewBoxX = isBackSection ? dimensions.splitX - BOX_JOIN_TAB_MM : 0;
  const offsetX = (dimensions.page.widthMm - sectionWidthMm) / 2;
  const offsetY = BOX_PAGE_HEADER_MM
    + Math.max(0, (dimensions.page.heightMm - BOX_PAGE_HEADER_MM - BOX_PAGE_FOOTER_MM - flatHeightMm) / 2);
  const { frontStart, frontEnd, backStart, backEnd, bodyTop, bodyBottom, bottomLidEnd, path } = geometry;
  const leftSideStart = BOX_GLUE_TAB_MM;
  const rightSideStart = frontEnd;
  const frontCenter = (frontStart + frontEnd) / 2;
  const backCenter = (backStart + backEnd) / 2;
  const sideCenter = frontStart - depthMm / 2;
  const rightSideCenter = frontEnd + depthMm / 2;
  const title = isFrontSection
    ? "Box template — front section"
    : isBackSection ? "Box template — back section" : "Box template";
  const panelLabel = "Front panel";
  const backLabel = "Back panel";
  const sizeLabel = `${faceWidthMm.toFixed(1)} x ${faceHeightMm.toFixed(1)} mm`;
  const scaleY = dimensions.page.heightMm - BOX_PAGE_FOOTER_MM;
  const notchStartX = (backStart + faceWidthMm * .36).toFixed(2);
  const notchRadiusX = (faceWidthMm * .14).toFixed(2);
  const notchEndX = (backStart + faceWidthMm * .64).toFixed(2);
  const pageKey = part.section || "single";
  const appearanceCustomized = appearance.useGradient
    || appearance.frontColor !== BOX_TEMPLATE_APPEARANCE_DEFAULTS.frontColor
    || appearance.backColor !== BOX_TEMPLATE_APPEARANCE_DEFAULTS.backColor
    || (appearance.paperPattern !== "none" && appearance.paperPatternOpacity > 0)
    || appearance.borderColor !== BOX_TEMPLATE_APPEARANCE_DEFAULTS.borderColor
    || appearance.borderWidth !== BOX_TEMPLATE_APPEARANCE_DEFAULTS.borderWidth
    || appearance.stamps.length > 0;
  const frontGradient = appearance.useGradient
    ? renderBoxPanelGradient({
      id: `box-${pageKey}-front-gradient`,
      width: faceWidthMm,
      height: faceHeightMm,
      x: frontStart,
      y: bodyTop,
      mode: appearance.gradientMode,
      angle: appearance.gradientAngle + 90,
      spread: appearance.gradientSpread,
      stops: appearance.frontGradientStops,
      offsets: appearance.frontGradientStopOffsets
    })
    : null;
  const backGradient = appearance.useGradient
    ? renderBoxPanelGradient({
      id: `box-${pageKey}-back-gradient`,
      width: faceWidthMm,
      height: faceHeightMm,
      x: backStart,
      y: bodyTop,
      mode: appearance.gradientMode,
      angle: appearance.gradientAngle + 90,
      spread: appearance.gradientSpread,
      stops: appearance.backGradientStops,
      offsets: appearance.backGradientStopOffsets
    })
    : null;
  const frontSideGradient = appearance.useGradient
    ? renderBoxPanelGradient({
      id: `box-${pageKey}-front-side-gradient`,
      width: depthMm,
      height: faceHeightMm,
      x: leftSideStart,
      y: bodyTop,
      mode: appearance.gradientMode,
      angle: appearance.gradientAngle + 90,
      spread: appearance.gradientSpread,
      stops: appearance.frontGradientStops,
      offsets: appearance.frontGradientStopOffsets
    })
    : null;
  const backSideGradient = appearance.useGradient
    ? renderBoxPanelGradient({
      id: `box-${pageKey}-back-side-gradient`,
      width: depthMm,
      height: faceHeightMm,
      x: rightSideStart,
      y: bodyTop,
      mode: appearance.gradientMode,
      angle: appearance.gradientAngle + 90,
      spread: appearance.gradientSpread,
      stops: appearance.backGradientStops,
      offsets: appearance.backGradientStopOffsets
    })
    : null;
  const frontGradientId = frontGradient?.id || "";
  const backGradientId = backGradient?.id || "";
  const frontSideGradientId = frontSideGradient?.id || "";
  const backSideGradientId = backSideGradient?.id || "";
  const wave = appearance.useGradient && appearance.gradientMode === "wave";
  const frontWaveClipId = `box-${pageKey}-front-wave-clip`;
  const backWaveClipId = `box-${pageKey}-back-wave-clip`;
  const frontSideWaveClipId = `box-${pageKey}-front-side-wave-clip`;
  const backSideWaveClipId = `box-${pageKey}-back-side-wave-clip`;
  const paperPattern = renderBoxPatternLayer({
    appearance,
    path,
    pageKey,
    viewBoxX,
    sectionWidthMm,
    flatHeightMm,
    bodyTop,
    bodyBottom,
    frontEnd,
    isBackSection
  });
  const defsMarkup = appearance.useGradient || paperPattern.definitions
    ? `<defs>${frontGradient?.definition || ""}${backGradient?.definition || ""}${frontSideGradient?.definition || ""}${backSideGradient?.definition || ""}${wave
      ? `<clipPath id="${frontWaveClipId}"><rect width="${faceWidthMm}" height="${faceHeightMm}"/></clipPath><clipPath id="${backWaveClipId}"><rect width="${faceWidthMm}" height="${faceHeightMm}"/></clipPath><clipPath id="${frontSideWaveClipId}"><rect width="${depthMm}" height="${faceHeightMm}"/></clipPath><clipPath id="${backSideWaveClipId}"><rect width="${depthMm}" height="${faceHeightMm}"/></clipPath>`
      : ""}${paperPattern.definitions}</defs>\n  `
    : "";
  const panels = [
    renderBoxPanelRect(frontStart, bodyTop, faceWidthMm, faceHeightMm, appearance, "front", frontGradientId),
    renderBoxPanelRect(backStart, bodyTop, faceWidthMm, faceHeightMm, appearance, "back", backGradientId),
    ...(appearanceCustomized
      ? [
        renderBoxSideRect(leftSideStart, bodyTop, depthMm, faceHeightMm, appearance, "front", frontSideGradientId),
        renderBoxSideRect(rightSideStart, bodyTop, depthMm, faceHeightMm, appearance, "back", backSideGradientId)
      ]
      : [])
  ].join("\n    ");
  const waveOverlays = wave
    ? `<g transform="translate(${frontStart} ${bodyTop})" clip-path="url(#${frontWaveClipId})">${frontGradient.wave}</g><g transform="translate(${backStart} ${bodyTop})" clip-path="url(#${backWaveClipId})">${backGradient.wave}</g><g transform="translate(${leftSideStart} ${bodyTop})" clip-path="url(#${frontSideWaveClipId})">${frontSideGradient.wave}</g><g transform="translate(${rightSideStart} ${bodyTop})" clip-path="url(#${backSideWaveClipId})">${backSideGradient.wave}</g>`
    : "";
  const stamps = appearance.stamps.length
    ? `\n    ${renderBoxPanelStamps({ stamps: appearance.stamps, panel: "front", pageKey, panelX: frontStart, bodyTop, faceWidthMm, faceHeightMm, appearance, interactive })}${renderBoxPanelStamps({ stamps: appearance.stamps, panel: "back", pageKey, panelX: backStart, bodyTop, faceWidthMm, faceHeightMm, appearance, interactive })}`
    : "";
  const svg = `<svg class="sheet box-template-page box-template-page-${dimensions.page.orientation}" data-name="box-template${part.section ? `-${part.section}` : ""}" data-page-orientation="${dimensions.page.orientation}" width="${dimensions.page.widthMm}mm" height="${dimensions.page.heightMm}mm" viewBox="0 0 ${dimensions.page.widthMm} ${dimensions.page.heightMm}" xmlns="http://www.w3.org/2000/svg">
  <style>
    .cut{fill:none;stroke:#d90429;stroke-width:.4;stroke-linecap:round;stroke-linejoin:round}
    .fold{fill:none;stroke:#0077b6;stroke-width:.35;stroke-dasharray:2 1.5}
    .guide{fill:#f8f9fa;stroke:#adb5bd;stroke-width:.2}
    .panel{fill:#fff;stroke:#adb5bd;stroke-width:.2}
    .label{font-family:Arial,sans-serif;font-size:3.5px;fill:#495057;text-anchor:middle;dominant-baseline:middle}
    .legend{font-family:Arial,sans-serif;font-size:3px;fill:#212529}
    .heading{font-family:Arial,sans-serif;font-size:4px;font-weight:700;fill:#212529}
  </style>
  <rect x="0" y="0" width="${dimensions.page.widthMm}" height="${dimensions.page.heightMm}" fill="#fff"/>
  <text class="heading" x="${dimensions.page.widthMm / 2}" y="5" text-anchor="middle">${title} — ${cardWidthMm.toFixed(1)} x ${cardHeightMm.toFixed(1)} mm cards · ${dimensions.targetCards} cards @ ${dimensions.paperGsm} gsm</text>
  <svg x="${offsetX.toFixed(2)}" y="${offsetY.toFixed(2)}" width="${sectionWidthMm}" height="${flatHeightMm}" viewBox="${viewBoxX} 0 ${sectionWidthMm} ${flatHeightMm}" overflow="hidden">
  ${defsMarkup}<g>
    <path class="guide" d="${path}"/>
    ${panels}${waveOverlays}${paperPattern.overlay}${stamps}
    ${line(BOX_GLUE_TAB_MM, bodyTop, backEnd, bodyTop)}
    ${line(BOX_GLUE_TAB_MM, bodyBottom, backEnd, bodyBottom)}
    ${line(frontStart, BOX_TUCK_MM, frontEnd, BOX_TUCK_MM)}
    ${line(frontStart, bottomLidEnd, frontEnd, bottomLidEnd)}
    ${line(BOX_GLUE_TAB_MM, bodyTop, BOX_GLUE_TAB_MM, bodyBottom)}
    ${line(frontStart, BOX_TUCK_MM, frontStart, bodyBottom + depthMm)}
    ${line(frontEnd, BOX_TUCK_MM, frontEnd, bodyBottom + depthMm)}
    ${line(backStart, BOX_TUCK_MM, backStart, bodyBottom + depthMm)}
    <path class="cut" d="${path}"/>
    ${line(frontStart, BOX_TUCK_MM, frontStart, bodyTop, "cut")}
    ${line(frontEnd, BOX_TUCK_MM, frontEnd, bodyTop, "cut")}
    ${line(frontStart, bodyBottom, frontStart, bottomLidEnd, "cut")}
    ${line(frontEnd, bodyBottom, frontEnd, bottomLidEnd, "cut")}
    ${isFrontSection ? line(frontEnd, bodyTop, frontEnd, bodyBottom, "cut") : ""}
    ${isBackSection ? `<path class="guide" d="M ${frontEnd} ${bodyTop} L ${frontEnd - BOX_JOIN_TAB_MM} ${bodyTop + 4} L ${frontEnd - BOX_JOIN_TAB_MM} ${bodyBottom - 4} L ${frontEnd} ${bodyBottom} Z"/><path class="cut" d="M ${frontEnd} ${bodyTop} L ${frontEnd - BOX_JOIN_TAB_MM} ${bodyTop + 4} L ${frontEnd - BOX_JOIN_TAB_MM} ${bodyBottom - 4} L ${frontEnd} ${bodyBottom} Z"/>${line(frontEnd, bodyTop, frontEnd, bodyBottom)}${text("Glue tab", frontEnd - BOX_JOIN_TAB_MM / 2, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.4 })}` : ""}
    <path class="cut" d="M ${notchStartX} ${bodyTop} A ${notchRadiusX} 7 0 0 0 ${notchEndX} ${bodyTop}"/>
    ${appearanceCustomized ? "" : text(`${panelLabel} (${sizeLabel})`, frontCenter, bodyTop + faceHeightMm / 2)}
    ${appearanceCustomized ? "" : text(`${backLabel} (${sizeLabel})`, backCenter, bodyTop + faceHeightMm / 2)}
    ${text("Glue tab", BOX_GLUE_TAB_MM / 2, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 })}
    ${appearanceCustomized ? "" : text(`Side (${depthMm} mm)`, sideCenter, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 })}
    ${appearanceCustomized ? "" : text(`Side (${depthMm} mm)`, rightSideCenter, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 })}
    ${text("Top lid", frontCenter, BOX_TUCK_MM + depthMm / 2)}
    ${text("Top tuck flap", frontCenter, BOX_TUCK_MM / 2, { size: 2.8 })}
    ${text("Bottom lid", frontCenter, bodyBottom + depthMm / 2)}
    ${text("Bottom tuck flap", frontCenter, bottomLidEnd + BOX_TUCK_MM / 2, { size: 2.8 })}
    ${text("Dust flap", sideCenter, bodyTop - depthMm / 2, { size: 2.6 })}
    ${text("Dust flap", rightSideCenter, bodyTop - depthMm / 2, { size: 2.6 })}
    ${text("Dust flap", sideCenter, bodyBottom + depthMm / 2, { size: 2.6 })}
    ${text("Dust flap", rightSideCenter, bodyBottom + depthMm / 2, { size: 2.6 })}
  </g>
  </svg>
  ${isFrontSection ? `<text class="legend" x="${offsetX + sectionWidthMm - 2}" y="${offsetY + bodyTop + faceHeightMm / 2}" transform="rotate(-90 ${offsetX + sectionWidthMm - 2} ${offsetY + bodyTop + faceHeightMm / 2})" text-anchor="end">Join to glue tab on back section</text>` : ""}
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
  return svg;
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
  return {
    dimensions,
    pages: dimensions.pageCount === 1
      ? [renderBoxNet(dimensions, {}, options)]
      : [renderBoxNet(dimensions, { section: "front" }, options), renderBoxNet(dimensions, { section: "back" }, options)],
    capacity: estimateCardsInBox(dimensions.depthMm, settings.paperGsm),
    cardCaliperMm: dimensions.cardCaliperMm
  };
}
