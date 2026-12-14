export const PAPER_PATTERNS = Object.freeze([
  { id: "none", name: "None" },
  { id: "wave", name: "Waves" },
  { id: "halftone", name: "Halftone" },
  { id: "hatching", name: "Hatching" },
  { id: "crosshatch", name: "Crosshatch" },
  { id: "linen", name: "Linen" },
  { id: "stripes", name: "Stripes" },
  { id: "grid", name: "Grid" },
  { id: "herringbone", name: "Chevron" },
  { id: "grooves", name: "Vinyl grooves" },
  { id: "stipple", name: "Paper stipple" },
  { id: "checker", name: "Micro check" },
  { id: "guilloche", name: "Security guilloche" },
  { id: "diag_rib", name: "Diagonal twill" },
  { id: "stars", name: "Starfield dots" },
  { id: "music_notes", name: "Notes & clefs" },
  { id: "hearts", name: "Hearts" }
]);

const INTERMITTENT_PATTERNS = new Set(["grooves", "music_notes"]);

export const RAINBOW_PATTERN_PALETTE = Object.freeze([
  "#ef4444",
  "#f97316",
  "#eab308",
  "#10b981",
  "#06b6d4",
  "#3b82f6",
  "#a855f7"
]);

export function renderRainbowGradientDef(id, width = 170, height = 239, xOffset = 0, yOffset = 0) {
  const x2 = (xOffset + width).toFixed(1);
  const y2 = (yOffset + height).toFixed(1);
  const stops = RAINBOW_PATTERN_PALETTE.map((hex, idx) => {
    const pct = Math.round((idx / (RAINBOW_PATTERN_PALETTE.length - 1)) * 100);
    return `<stop offset="${pct}%" stop-color="${hex}"/>`;
  }).join("");
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${xOffset.toFixed(1)}" y1="${yOffset.toFixed(1)}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`;
}

export function isIntermittentPattern(patternId) {
  return INTERMITTENT_PATTERNS.has(patternId);
}

function hashSeed(seed) {
  const s = String(seed ?? 11);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

function makePrng(seed) {
  let state = hashSeed(seed);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawVinylDiscSvg(cx, cy, radius, strokeColor, sw, opacity = 1) {
  const op = opacity < 0.99 ? ` opacity="${opacity.toFixed(2)}"` : "";
  const r2 = (radius * 0.85).toFixed(2);
  const r3 = (radius * 0.70).toFixed(2);
  const r4 = (radius * 0.55).toFixed(2);
  const r5 = (radius * 0.41).toFixed(2);
  const rl = (radius * 0.27).toFixed(2);
  const rh = radius * 0.78;
  const a1x = (cx - rh * 0.65).toFixed(2);
  const a1y = (cy - rh * 0.65).toFixed(2);
  const a2x = (cx + rh * 0.65).toFixed(2);
  const a2y = (cy + rh * 0.65).toFixed(2);
  const a3x = (cx + rh * 0.22).toFixed(2);
  const a3y = (cy - rh * 0.88).toFixed(2);
  const a4x = (cx - rh * 0.22).toFixed(2);
  const a4y = (cy + rh * 0.88).toFixed(2);
  return `<g${op}>`
    + `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="none" stroke="${strokeColor}" stroke-width="${sw(.52)}"/>`
    + `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r2}" fill="none" stroke="${strokeColor}" stroke-width="${sw(.28)}"/>`
    + `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r3}" fill="none" stroke="${strokeColor}" stroke-width="${sw(.28)}"/>`
    + `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r4}" fill="none" stroke="${strokeColor}" stroke-width="${sw(.28)}"/>`
    + `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r5}" fill="none" stroke="${strokeColor}" stroke-width="${sw(.34)}"/>`
    + `<path d="M${a1x} ${a1y}A${rh.toFixed(1)} ${rh.toFixed(1)} 0 0 1 ${a3x} ${a3y}M${a2x} ${a2y}A${rh.toFixed(1)} ${rh.toFixed(1)} 0 0 1 ${a4x} ${a4y}" fill="none" stroke="${strokeColor}" stroke-opacity=".55" stroke-width="${sw(.58)}" stroke-linecap="round"/>`
    + `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rl}" fill="none" stroke="${strokeColor}" stroke-width="${sw(.46)}"/>`
    + `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${Math.max(0.85, Number(sw(.95))).toFixed(2)}" fill="${strokeColor}"/>`
    + `</g>`;
}

function drawMusicMotifSvg(kind, cx, cy, scale, rotDeg, strokeColor, sw, opacity = 1) {
  const xform = `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rotDeg.toFixed(1)}) scale(${scale.toFixed(2)})`;
  const op = opacity < 0.99 ? ` opacity="${opacity.toFixed(2)}"` : "";
  if (kind === 0) {
    return `<g transform="${xform}"${op}><path d="M-1.2 10.2c-1.8 0-3-1.1-3-2.5 0-1.2.9-2.1 2.1-2.1 1 0 1.8.7 1.8 1.6 0 .8-.5 1.4-1.2 1.5V-8.7c0-1.5 1-2.6 2.1-2.6 1.2 0 1.9 1.1 1.6 2.6-.5 2.4-4.7 4.7-4.7 8.4 0 2.6 1.9 4.5 4.4 4.5 2.1 0 3.7-1.5 3.7-3.4 0-1.8-1.4-3.1-3.1-3.1-1.4 0-2.5.9-2.7 2.2" fill="none" stroke="${strokeColor}" stroke-width="${sw(.72)}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  if (kind === 1) {
    return `<g transform="${xform}"${op}><ellipse cx="-4.2" cy="4.2" rx="2.0" ry="1.4" transform="rotate(-22 -4.2 4.2)" fill="${strokeColor}"/><ellipse cx="3.2" cy="2.8" rx="2.0" ry="1.4" transform="rotate(-22 3.2 2.8)" fill="${strokeColor}"/><path d="M-2.5 3.7V-3.8L4.9-5.2V2.3" fill="none" stroke="${strokeColor}" stroke-width="${sw(.62)}" stroke-linecap="round" stroke-linejoin="round"/><path d="M-2.5-3.1L4.9-4.5" fill="none" stroke="${strokeColor}" stroke-width="${sw(1.25)}" stroke-linecap="round"/></g>`;
  }
  if (kind === 2) {
    return `<g transform="${xform}"${op}><ellipse cx="-1.1" cy="4.4" rx="2.0" ry="1.4" transform="rotate(-22 -1.1 4.4)" fill="${strokeColor}"/><path d="M0.6 3.9V-4.6C2.8-3.5 3.6-1.8 2.6 0.1" fill="none" stroke="${strokeColor}" stroke-width="${sw(.65)}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  return `<g transform="${xform}"${op}><ellipse cx="-0.6" cy="4.2" rx="2.0" ry="1.4" transform="rotate(-22 -0.6 4.2)" fill="${strokeColor}"/><path d="M1.1 3.7V-4.8" fill="none" stroke="${strokeColor}" stroke-width="${sw(.65)}" stroke-linecap="round"/></g>`;
}

export function renderIntermittentPatternMarkup(patternId, { xOffset = 0, yOffset = 0, width = 170, height = 239, strokeColor = "#261b12", strokeScale = 1, patternScale = 1, seed = 101, rainbow = false, swatch = false } = {}) {
  const sc = Math.max(0.5, Math.min(2.5, Number(patternScale) || 1));
  const effStrokeScale = swatch ? strokeScale : strokeScale * Math.max(0.85, Math.min(1.4, Math.sqrt(sc)));
  const sw = w => (w * effStrokeScale).toFixed(2);
  const pickRainbow = idx => RAINBOW_PATTERN_PALETTE[Math.abs(idx) % RAINBOW_PATTERN_PALETTE.length];
  if (patternId === "grooves") {
    if (swatch) {
      return drawVinylDiscSvg(15, 16, 13, rainbow ? pickRainbow(0) : strokeColor, sw, 0.95)
        + drawVinylDiscSvg(39, 10, 9.5, rainbow ? pickRainbow(2) : strokeColor, sw, 0.72)
        + drawVinylDiscSvg(34, 29, 10.5, rainbow ? pickRainbow(5) : strokeColor, sw, 0.8);
    }
    const rnd = makePrng(`grooves:${seed}:${Math.round(width)}x${Math.round(height)}`);
    const spacingScale = Math.max(0.65, Math.min(1.85, sc));
    const cols = Math.max(2, Math.round(width / (54 * spacingScale)));
    const rows = Math.max(2, Math.round(height / (58 * spacingScale)));
    const cw = (width + 16) / cols;
    const ch = (height + 16) / rows;
    const placed = [];
    let markup = "";
    let colorIdx = Math.floor(rnd() * RAINBOW_PATTERN_PALETTE.length);
    for (let ry = 0; ry < rows; ry++) {
      for (let cxIdx = 0; cxIdx < cols; cxIdx++) {
        if (rnd() < 0.08 && placed.length > 0) continue;
        const r = (13 + rnd() * 17) * sc;
        const cx = xOffset - 8 + (cxIdx + 0.16 + rnd() * 0.68) * cw;
        const cy = yOffset - 8 + (ry + 0.16 + rnd() * 0.68) * ch;
        const overlaps = placed.some(p => Math.hypot(p.cx - cx, p.cy - cy) < (p.r + r) * 0.78);
        if (overlaps) continue;
        placed.push({ cx, cy, r });
        const motifCol = rainbow ? pickRainbow(colorIdx++ + Math.floor(rnd() * 2)) : strokeColor;
        markup += drawVinylDiscSvg(cx, cy, r, motifCol, sw, 0.56 + rnd() * 0.40);
      }
    }
    return markup;
  }

  if (patternId === "music_notes") {
    if (swatch) {
      return drawMusicMotifSvg(0, 11, 17, 0.88, -10, rainbow ? pickRainbow(0) : strokeColor, sw, 0.95)
        + drawMusicMotifSvg(1, 29, 11, 0.85, 8, rainbow ? pickRainbow(3) : strokeColor, sw, 0.88)
        + drawMusicMotifSvg(2, 37, 25, 0.85, -14, rainbow ? pickRainbow(5) : strokeColor, sw, 0.78);
    }
    const rnd = makePrng(`notes:${seed}:${Math.round(width)}x${Math.round(height)}`);
    const spacingScale = Math.max(0.68, Math.min(1.8, sc));
    const cols = Math.max(2, Math.round(width / (42 * spacingScale)));
    const rows = Math.max(2, Math.round(height / (44 * spacingScale)));
    const cw = (width + 8) / cols;
    const ch = (height + 8) / rows;
    let markup = "";
    let idx = 0;
    for (let ry = 0; ry < rows; ry++) {
      for (let cxIdx = 0; cxIdx < cols; cxIdx++) {
        if (rnd() < 0.10) continue;
        const cx = xOffset - 4 + (cxIdx + 0.18 + rnd() * 0.64) * cw;
        const cy = yOffset - 4 + (ry + 0.18 + rnd() * 0.64) * ch;
        const kind = (idx + Math.floor(rnd() * 3)) % 4;
        idx++;
        const scale = (0.76 + rnd() * 0.50) * sc;
        const rot = (rnd() - 0.5) * 48;
        const op = 0.54 + rnd() * 0.42;
        const motifCol = rainbow ? pickRainbow(idx + Math.floor(rnd() * 3)) : strokeColor;
        markup += drawMusicMotifSvg(kind, cx, cy, scale, rot, motifCol, sw, op);
      }
    }
    return markup;
  }

  return "";
}

function withPatternScale(markup, patternScale = 1) {
  const sc = Math.max(0.5, Math.min(2.5, Number(patternScale) || 1));
  if (!markup || Math.abs(sc - 1) < 0.01) return markup;
  const scStr = sc.toFixed(2);
  if (/patternTransform="/.test(markup)) {
    return markup.replace(/patternTransform="([^"]*)"/, (_, existing) => `patternTransform="${existing} scale(${scStr})"`);
  }
  return markup.replace(/<pattern /, `<pattern patternTransform="scale(${scStr})" `);
}

export function renderPaperPatternMarkup(patternId, id, strokeColor, strokeScale = 1, patternScale = 1) {
  const sw = width => (width * strokeScale).toFixed(2);
  let raw = "";
  switch (patternId) {
    case "wave":
      raw = `<pattern id="${id}" width="18" height="8" patternUnits="userSpaceOnUse"><path d="M0 4Q4.5 1 9 4T18 4" fill="none" stroke="${strokeColor}" stroke-width="${sw(.45)}"/></pattern>`;
      break;
    case "halftone":
      raw = `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="${sw(.72)}" fill="${strokeColor}"/><circle cx="4.5" cy="4.5" r="${sw(.72)}" fill="${strokeColor}"/></pattern>`;
      break;
    case "hatching":
      raw = `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 3H6" stroke="${strokeColor}" stroke-width="${sw(.42)}" fill="none"/></pattern>`;
      break;
    case "crosshatch":
      raw = `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 3.5H7M3.5 0V7" stroke="${strokeColor}" stroke-width="${sw(.38)}" fill="none"/></pattern>`;
      break;
    case "linen":
      raw = `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 2H4M4 6H8M2 4V8M6 0V4" stroke="${strokeColor}" stroke-width="${sw(.45)}" fill="none" stroke-linecap="square"/></pattern>`;
      break;
    case "stripes":
      raw = `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M2.5 0V5" stroke="${strokeColor}" stroke-width="${sw(.42)}" fill="none"/></pattern>`;
      break;
    case "grid":
      raw = `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" stroke="${strokeColor}" stroke-width="${sw(.35)}" fill="none"/></pattern>`;
      break;
    case "herringbone":
      raw = `<pattern id="${id}" width="10" height="8" patternUnits="userSpaceOnUse"><path d="M0 6L5 2L10 6" stroke="${strokeColor}" stroke-width="${sw(.45)}" fill="none" stroke-linejoin="round"/></pattern>`;
      break;
    case "grooves":
      return `<pattern id="${id}" width="150" height="190" patternUnits="userSpaceOnUse">${renderIntermittentPatternMarkup("grooves", { width: 150, height: 190, strokeColor, strokeScale, patternScale, seed: id })}</pattern>`;
    case "stipple":
      raw = `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r="${sw(.42)}" fill="${strokeColor}"/><circle cx="7.5" cy="2" r="${sw(.35)}" fill="${strokeColor}"/><circle cx="5" cy="7" r="${sw(.46)}" fill="${strokeColor}"/><circle cx="8.5" cy="8.2" r="${sw(.32)}" fill="${strokeColor}"/></pattern>`;
      break;
    case "checker":
      raw = `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="3" height="3" fill="${strokeColor}" fill-opacity=".42"/><rect x="3" y="3" width="3" height="3" fill="${strokeColor}" fill-opacity=".42"/></pattern>`;
      break;
    case "guilloche":
      raw = `<pattern id="${id}" width="16" height="10" patternUnits="userSpaceOnUse"><path d="M0 5C4 1 12 9 16 5M0 5C4 9 12 1 16 5" fill="none" stroke="${strokeColor}" stroke-width="${sw(.38)}"/></pattern>`;
      break;
    case "diag_rib":
      raw = `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 2H8M0 6H8" stroke="${strokeColor}" stroke-width="${sw(.5)}" stroke-dasharray="3 1" fill="none"/></pattern>`;
      break;
    case "stars":
      raw = `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M4 1.5V6.5M1.5 4H6.5" stroke="${strokeColor}" stroke-width="${sw(.42)}" stroke-linecap="round"/><circle cx="11" cy="10.5" r="${sw(.55)}" fill="${strokeColor}"/></pattern>`;
      break;
    case "music_notes":
      return `<pattern id="${id}" width="150" height="190" patternUnits="userSpaceOnUse">${renderIntermittentPatternMarkup("music_notes", { width: 150, height: 190, strokeColor, strokeScale, patternScale, seed: id })}</pattern>`;
    case "hearts":
      raw = `<pattern id="${id}" width="24" height="22" patternUnits="userSpaceOnUse"><path d="M7.5 12.6C7.5 12.6 3.1 9.5 3.1 6.5C3.1 4.9 4.3 3.7 5.8 3.7C6.7 3.7 7.2 4.2 7.5 4.8C7.8 4.2 8.3 3.7 9.2 3.7C10.7 3.7 11.9 4.9 11.9 6.5C11.9 9.5 7.5 12.6 7.5 12.6Z" fill="none" stroke="${strokeColor}" stroke-width="${sw(.58)}" stroke-linejoin="round"/><path d="M18.5 19.8C18.5 19.8 15.6 17.7 15.6 15.7C15.6 14.6 16.4 13.8 17.4 13.8C18 13.8 18.3 14.1 18.5 14.5C18.7 14.1 19 13.8 19.6 13.8C20.6 13.8 21.4 14.6 21.4 15.7C21.4 17.7 18.5 19.8 18.5 19.8Z" fill="${strokeColor}" fill-opacity=".35" stroke="${strokeColor}" stroke-width="${sw(.44)}" stroke-linejoin="round" transform="rotate(-12 18.5 16.8)"/></pattern>`;
      break;
    default:
      return "";
  }
  return withPatternScale(raw, patternScale);
}
