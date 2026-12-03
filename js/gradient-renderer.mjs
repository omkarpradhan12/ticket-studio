export function gradientDirection(angle, spread, height, mode = "", width = 170) {
  if (mode === "top") {
    const h = Math.max(24, height * Math.max(0.2, Math.min(1, spread / 100)));
    return `x1="${(width / 2).toFixed(1)}" y1="0" x2="${(width / 2).toFixed(1)}" y2="${h.toFixed(1)}"`;
  }
  if (mode === "bottom") {
    const h = height * (1 - Math.max(0.2, Math.min(1, spread / 100)));
    return `x1="${(width / 2).toFixed(1)}" y1="${height.toFixed(1)}" x2="${(width / 2).toFixed(1)}" y2="${Math.max(0, Math.min(height - 24, h)).toFixed(1)}"`;
  }
  const effAngle = mode === "diagonal" && angle === 180 ? 135 : angle;
  const t = effAngle * Math.PI / 180;
  const dx = Math.sin(t);
  const dy = -Math.cos(t);
  const extent = (Math.abs(dx) * width + Math.abs(dy) * height) / 2;
  const length = 2 * extent * spread / 100;
  const x2 = width / 2 + dx * extent;
  const y2 = height / 2 + dy * extent;
  return `x1="${(x2 - dx * length).toFixed(1)}" y1="${(y2 - dy * length).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"`;
}

export function renderGradientDefinition(T, index, height, angle, spread, hue, saturation, explicitEnd, isCustomSat, gradMode = "", customStops = null, customOffsets = null, width = 170, colorFns = {}) {
  if (!T.grad) return "";
  const id = `bgg${index}`;
  const mode = gradMode || T.gradType || "";
  const endSat = isCustomSat ? Math.min(1, saturation) : Math.min(1, Math.max(0.5, saturation));
  const computedEnd = explicitEnd || colorFns.hsl(hue, endSat, T.gl);

  const hasCustomOffsets = Array.isArray(customOffsets) && customOffsets.length >= 2;
  const formatStops = stops => stops.map((color, stopIndex) => {
    const rawPct = hasCustomOffsets && customOffsets[stopIndex] !== undefined
      ? Math.max(0, Math.min(1, Number(customOffsets[stopIndex]) / 100))
      : (stopIndex / Math.max(1, stops.length - 1));
    return `<stop offset="${rawPct.toFixed(2)}" stop-color="${color}"/>`;
  }).join("");

  if (!mode && !Array.isArray(T.gradStops) && !Array.isArray(customStops) && !hasCustomOffsets) {
    return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${gradientDirection(angle, spread, height, "", width)}><stop offset="0" stop-color="${T.gs}"/><stop offset="1" stop-color="${computedEnd}"/></linearGradient>`;
  }

  if (mode === "radial") {
    const t = angle * Math.PI / 180;
    const cx = (width / 2 + Math.sin(t) * width * 0.16).toFixed(1);
    const cy = (height / 2 - Math.cos(t) * height * 0.16).toFixed(1);
    const r = (Math.max(width, height) * (0.36 + (Math.max(10, Math.min(100, spread)) / 100) * 0.62)).toFixed(1);
    let stops;
    if (Array.isArray(customStops) && customStops.length >= 2) {
      stops = customStops;
    } else if (Array.isArray(T.gradStops) && T.gradStops.length >= 2) {
      stops = T.gradStops;
    } else if (colorFns.lum(T.gs) < 0.45) {
      const midHex = explicitEnd ? colorFns.mix(explicitEnd, T.gs, 0.55) : colorFns.hsl(hue, isCustomSat ? endSat : Math.max(0.42, saturation * 0.8), Math.max(0.14, T.gl * 0.55));
      stops = [computedEnd, midHex, T.gs];
    } else {
      const mid = explicitEnd ? colorFns.mix(T.gs, explicitEnd, 0.48) : colorFns.hsl(hue, isCustomSat ? endSat : Math.max(0.4, saturation * 0.75), Math.min(0.95, T.gl + (0.98 - T.gl) * 0.48));
      stops = [T.gs, mid, computedEnd];
    }
    return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" fx="${cx}" fy="${cy}" r="${r}">${formatStops(stops)}</radialGradient>`;
  }

  let stops;
  if (Array.isArray(customStops) && customStops.length >= 2) {
    stops = customStops;
  } else if (Array.isArray(T.gradStops) && T.gradStops.length >= 2) {
    stops = explicitEnd ? [...T.gradStops.slice(0, -1), explicitEnd] : T.gradStops;
  } else {
    const startLum = colorFns.lum(T.gs);
    const mid = explicitEnd
      ? colorFns.mix(T.gs, explicitEnd, 0.52)
      : colorFns.hsl(hue, isCustomSat ? endSat : Math.max(0.38, saturation * 0.78), Number(((startLum < 0.45 ? 0.18 : 0.88) + T.gl) / 2));
    stops = [T.gs, mid, computedEnd];
  }
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${gradientDirection(angle, spread, height, mode, width)}>${formatStops(stops)}</linearGradient>`;
}

export function renderGradientWaveOverlay(T, mode, height, bleed, accent, width = 170) {
  if (mode !== "wave" || !T.grad) return "";
  const waveFill = T.fixed || accent || (T.gradStops && T.gradStops[1]) || "#ff5a36";
  const endColor = (T.gradStops && T.gradStops[T.gradStops.length - 1]) || waveFill;
  return `<g opacity=".22" pointer-events="none">`
    + `<path d="M${(-bleed - 2).toFixed(1)} ${(height * 0.56).toFixed(1)}C${(width * 0.28).toFixed(1)} ${(height * 0.40).toFixed(1)},${(width * 0.70).toFixed(1)} ${(height * 0.72).toFixed(1)},${(width + bleed + 2).toFixed(1)} ${(height * 0.52).toFixed(1)}V${(height + bleed + 2).toFixed(1)}H${(-bleed - 2).toFixed(1)}Z" fill="${waveFill}"/>`
    + `<path d="M${(-bleed - 2).toFixed(1)} ${(height * 0.74).toFixed(1)}C${(width * 0.36).toFixed(1)} ${(height * 0.86).toFixed(1)},${(width * 0.66).toFixed(1)} ${(height * 0.60).toFixed(1)},${(width + bleed + 2).toFixed(1)} ${(height * 0.76).toFixed(1)}V${(height + bleed + 2).toFixed(1)}H${(-bleed - 2).toFixed(1)}Z" fill="${endColor}" opacity=".75"/>`
    + `</g>`;
}

export function renderBoxPanelGradient({ id, width, height, x = 0, y = 0, mode, angle, spread, startColor, endColor, stops, offsets }) {
  const gradientMode = mode === "linear" ? "" : mode;
  const gradientStops = Array.isArray(stops) && stops.length >= 2 ? stops : [startColor, endColor];
  const theme = {
    grad: 1,
    gradType: gradientMode,
    gradStops: gradientStops,
    gs: gradientStops[0],
    gl: 0.5,
    fixed: gradientStops[gradientStops.length - 1]
  };
  const transform = ` gradientTransform="translate(${x} ${y})"`;
  const definition = renderGradientDefinition(
    theme,
    id,
    height,
    angle,
    spread,
    35,
    0.72,
    gradientStops[gradientStops.length - 1],
    true,
    gradientMode,
    gradientStops,
    offsets,
    width
  ).replace(/(\bid="[^"]+")/, `$1${transform}`);
  return {
    id: `bgg${id}`,
    definition,
    wave: renderGradientWaveOverlay(theme, gradientMode, height, 0, theme.fixed, width)
  };
}
