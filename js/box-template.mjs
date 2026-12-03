import { SIZES, isVisitingSize } from "./card-sizes.mjs?v=phase12a";

export const BOX_TEMPLATE_DEFAULTS = Object.freeze({
  paperGsm: 300
});

const BOX_GLUE_TAB_MM = 12;
const BOX_FACE_WIDTH_CLEARANCE_MM = 6;
const BOX_FACE_HEIGHT_CLEARANCE_MM = 8;
const BOX_TUCK_MM = 15;
const BOX_DEPTH_MM = 18;
const BOX_PAGE_LANDSCAPE = Object.freeze({ widthMm: 297, heightMm: 210, orientation: "landscape" });
const BOX_PAGE_PORTRAIT = Object.freeze({ widthMm: 210, heightMm: 297, orientation: "portrait" });
const GSM_CALIPER_MM = [
  [100, 0.12],
  [200, 0.23],
  [300, 0.35],
  [400, 0.48],
  [500, 0.61],
  [600, 0.74],
  [700, 0.87]
];

export function normalizeBoxTemplateSettings(raw = {}) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const gsm = Number(source.paperGsm);
  return {
    paperGsm: Number.isFinite(gsm) ? Math.max(100, Math.min(700, Math.round(gsm / 50) * 50)) : BOX_TEMPLATE_DEFAULTS.paperGsm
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
  return Math.floor((depth - 1) / caliper);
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
  const { paperGsm } = normalizeBoxTemplateSettings(rawSettings);
  const depthMm = BOX_DEPTH_MM;
  const faceWidthMm = cardWidthMm + BOX_FACE_WIDTH_CLEARANCE_MM;
  const faceHeightMm = cardHeightMm + BOX_FACE_HEIGHT_CLEARANCE_MM;
  const flatWidthMm = BOX_GLUE_TAB_MM + (2 * depthMm) + (2 * faceWidthMm);
  const flatHeightMm = faceHeightMm + (2 * (depthMm + BOX_TUCK_MM));
  const page = flatWidthMm >= flatHeightMm ? BOX_PAGE_LANDSCAPE : BOX_PAGE_PORTRAIT;
  return {
    cardWidthMm,
    cardHeightMm,
    faceWidthMm,
    faceHeightMm,
    depthMm,
    paperGsm,
    flatWidthMm,
    flatHeightMm,
    page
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

function renderBoxNet(dimensions, side) {
  const {
    depthMm,
    faceWidthMm,
    faceHeightMm,
    flatWidthMm,
    flatHeightMm,
    cardWidthMm,
    cardHeightMm
  } = dimensions;
  const geometry = boxCutPath({ depthMm, faceWidthMm, faceHeightMm });
  const offsetX = (dimensions.page.widthMm - flatWidthMm) / 2;
  const footerHeightMm = 14;
  const offsetY = Math.max(0, (dimensions.page.heightMm - footerHeightMm - flatHeightMm) / 2);
  const { frontStart, frontEnd, backStart, backEnd, bodyTop, bodyBottom, bottomLidEnd, path } = geometry;
  const frontCenter = (frontStart + frontEnd) / 2;
  const backCenter = (backStart + backEnd) / 2;
  const sideCenter = frontStart - depthMm / 2;
  const rightSideCenter = frontEnd + depthMm / 2;
  const title = side === "outside" ? "Outside / front" : "Inside / reverse";
  const panelLabel = side === "outside" ? "Front panel" : "Inside of front panel";
  const backLabel = side === "outside" ? "Back panel" : "Inside of back panel";
  const sizeLabel = `${faceWidthMm.toFixed(1)} x ${faceHeightMm.toFixed(1)} mm`;
  const lineEnd = 15 + 50;
  const scaleY = dimensions.page.heightMm - footerHeightMm;
  const svg = `<svg class="sheet box-sheet" data-name="box-template-${side}" data-box-side="${side}" width="${dimensions.page.widthMm}mm" height="${dimensions.page.heightMm}mm" viewBox="0 0 ${dimensions.page.widthMm} ${dimensions.page.heightMm}" xmlns="http://www.w3.org/2000/svg">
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
  <text class="heading" transform="rotate(-90 8 ${dimensions.page.heightMm / 2})" x="8" y="${dimensions.page.heightMm / 2}">${title} — ${cardWidthMm.toFixed(1)} x ${cardHeightMm.toFixed(1)} mm cards</text>
  <g transform="translate(${offsetX.toFixed(2)} ${offsetY.toFixed(2)})">
    <path class="guide" d="${path}"/>
    <rect class="panel" x="${frontStart}" y="${bodyTop}" width="${faceWidthMm}" height="${faceHeightMm}"/>
    <rect class="panel" x="${backStart}" y="${bodyTop}" width="${faceWidthMm}" height="${faceHeightMm}"/>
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
    <path class="cut" d="M ${backStart + faceWidthMm * .36} ${bodyTop} A ${faceWidthMm * .14} 7 0 0 ${backStart + faceWidthMm * .64} ${bodyTop}"/>
    ${text(`${panelLabel} (${sizeLabel})`, frontCenter, bodyTop + faceHeightMm / 2)}
    ${text(`${backLabel} (${sizeLabel})`, backCenter, bodyTop + faceHeightMm / 2)}
    ${text("Glue tab", BOX_GLUE_TAB_MM / 2, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 })}
    ${text(`Side (${depthMm} mm)`, sideCenter, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 })}
    ${text(`Side (${depthMm} mm)`, rightSideCenter, bodyTop + faceHeightMm / 2, { rotate: -90, size: 2.8 })}
    ${text("Top lid", frontCenter, BOX_TUCK_MM + depthMm / 2)}
    ${text("Top tuck flap", frontCenter, BOX_TUCK_MM / 2, { size: 2.8 })}
    ${text("Bottom lid", frontCenter, bodyBottom + depthMm / 2)}
    ${text("Bottom tuck flap", frontCenter, bottomLidEnd + BOX_TUCK_MM / 2, { size: 2.8 })}
    ${text("Dust flap", sideCenter, bodyTop - depthMm / 2, { size: 2.6 })}
    ${text("Dust flap", rightSideCenter, bodyTop - depthMm / 2, { size: 2.6 })}
    ${text("Dust flap", sideCenter, bodyBottom + depthMm / 2, { size: 2.6 })}
    ${text("Dust flap", rightSideCenter, bodyBottom + depthMm / 2, { size: 2.6 })}
  </g>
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

export function createBoxTemplatePages(cardSize, orientation, rawSettings) {
  const settings = normalizeBoxTemplateSettings(rawSettings);
  const dimensions = getBoxTemplateDimensions(cardSize, orientation, settings);
  return {
    dimensions,
    pages: [
      renderBoxNet(dimensions, "outside"),
      renderBoxNet(dimensions, "inside")
    ],
    capacity: estimateCardsInBox(BOX_DEPTH_MM, settings.paperGsm),
    cardCaliperMm: estimateCardCaliperMm(settings.paperGsm)
  };
}
