import assert from "node:assert/strict";
import {
  SKINDS,
  STAMP_OPTIONS,
  STAMPS,
  autoStampGeometry,
  clampStampNorm,
  clampStampScale,
  compactStampStyle,
  hasStampStyleOverrides,
  normalizeAngle,
  renderStampMarkup,
  renderStampSwatchSvg,
  resolveStampStyle,
  resolveStampTransform,
  sanitizeStampOverride,
  snapStampNorm,
  uniqueStampPresetName
} from "../js/stamps.mjs";
import { PAPER_PATTERNS, isIntermittentPattern, renderIntermittentPatternMarkup, renderPaperPatternMarkup } from "../js/paper-patterns.mjs";
import { computeLayout, renderCard, renderCardBack, renderPaperPatternSwatchSvg, resolvePatternStrokeColor } from "../js/svg-engine.js";
import { sanitizeCardStyleOverrides } from "../js/card-styles.mjs";

// 1. Auto placement matches legacy deterministic math
{
  const g0 = autoStampGeometry({ index: 0, stampIndex: 0, CH: 239, stampSize: 100 });
  const r0 = resolveStampTransform({ index: 0, stampIndex: 0, CW: 170, CH: 239, stampSize: 100, override: null });
  assert.equal(r0.isOverridden, false);
  assert.equal(r0.x, g0.x);
  assert.equal(r0.y, g0.y);
  assert.equal(r0.r, g0.r);
  assert.equal(r0.scale, g0.scale);
}

// 2. Card-relative normalization survives card size changes (Ticket -> Tarot)
{
  const override = { x: 0.5, y: 0.75, r: -15, scale: 1.25 };
  const ticket = resolveStampTransform({ index: 0, stampIndex: 0, CW: 170, CH: 239, stampSize: 100, override });
  const tarot = resolveStampTransform({ index: 0, stampIndex: 0, CW: 170, CH: 291.4, stampSize: 100, override });
  assert.equal(ticket.x, 85);
  assert.equal(tarot.x, 85);
  assert.ok(Math.abs(ticket.y / 239 - 0.75) < 1e-6);
  assert.ok(Math.abs(tarot.y / 291.4 - 0.75) < 1e-6);
  assert.equal(tarot.r, -15);
  assert.equal(tarot.scale, 1.25);
}

// 3. Clamping keeps stamps strictly inside the card boundary
{
  const clamped = clampStampNorm(-0.5, 2.5);
  assert.equal(clamped.nx, 0.04);
  assert.equal(clamped.ny, 0.96);
  const edge = resolveStampTransform({ index: 0, stampIndex: 0, CW: 170, CH: 239, stampSize: 100, override: { x: 0, y: 1 } });
  assert.ok(edge.x >= 18 && edge.x <= 152);
  assert.ok(edge.y >= 18 && edge.y <= 221);
  assert.equal(clampStampScale(0.1), 0.4);
  assert.equal(clampStampScale(4.0), 2.5);
  assert.equal(normalizeAngle(195), -165);
  assert.equal(normalizeAngle(-195), 165);
}

// 4. Snapping aligns within threshold and bypasses when requested
{
  const snapped = snapStampNorm(83.5 / 170, 118.5 / 239, { CW: 170, CH: 239, snapEnabled: true, bypass: false });
  assert.equal(snapped.snappedX, true);
  assert.equal(snapped.snappedY, true);
  assert.equal(snapped.snapPxX, 85);
  assert.equal(snapped.snapPxY, 119.5);

  const bypassed = snapStampNorm(83.5 / 170, 118.5 / 239, { CW: 170, CH: 239, snapEnabled: true, bypass: true });
  assert.equal(bypassed.snappedX, false);
  assert.equal(bypassed.snappedY, false);
}

// 5. Sanitization bounds and rejects invalid values
{
  assert.equal(sanitizeStampOverride(null), undefined);
  assert.deepEqual(
    sanitizeStampOverride({ x: 2, y: -1, r: 370, scale: 9 }),
    { x: 0.96, y: 0.04, r: 10, scale: 2.5 }
  );
}

// 6. Stamp shapes (owner catalog + mixed + none) & swatch rendering
{
  assert.equal(SKINDS.length, 42);
  assert.equal(STAMP_OPTIONS.length, 44);
  for (const key of ["vinyl", "pick", "octagon", "banner", "badge", "bolt", "spotify", "ytmusic", "clef", "cassette", "adapter45", "crown", "wreath", "waveform", "mic", "film", "ticketdiag"]) {
    assert.ok(STAMPS[key], `missing stamp shape ${key}`);
  }
  const vinylSvg = renderStampMarkup({ shapeKey: "vinyl", text: "LIVE", year: "2026" });
  assert.ok(vinylSvg.includes('<circle r="10.8"'), "vinyl should include center record label ring");
  assert.ok(vinylSvg.includes('<circle r="2"'), "vinyl should include center spindle hole");
  for (const standaloneKey of ["spotify", "ytmusic", "clef"]) {
    const standaloneSvg = renderStampMarkup({ shapeKey: standaloneKey, text: "LIVE", year: "2026" });
    assert.equal(standaloneSvg.includes('<circle r="18"'), false, `${standaloneKey} must be standalone without outer ring`);
  }
  const solidSpotify = renderStampMarkup({
    shapeKey: "spotify",
    text: "LIVE",
    year: "2026",
    color: "#1db954",
    style: resolveStampStyle({ stampStyle: { fillMode: "solid" } }),
    themeBg: "#141211"
  });
  assert.ok(solidSpotify.includes('fill="#1db954" stroke="none"'), "open-emblem solid stamp keeps label ink color");
  for (const opt of STAMP_OPTIONS) {
    const svg = renderStampSwatchSvg(opt.id, "#ff5a36", { bg: "#141211", ink: "#ffffff" });
    assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"));
    assert.equal(svg.includes("NaN"), false);
  }
  for (const key of ["vinyl", "spotify", "ytmusic", "clef"]) {
    for (const fillMode of ["outline", "tinted", "solid"]) {
      const m = renderStampMarkup({
        shapeKey: key,
        text: "LIVE",
        year: "2026",
        color: "#112233",
        style: resolveStampStyle({ stampStyle: { fillMode } }),
        themeBg: "#f2eadb"
      });
      assert.equal(m.includes("NaN"), false);
    }
  }
}

// 7. Exact legacy stamp markup when style has no overrides
{
  const legacyRound = `<g filter="url(#ink0)" transform="translate(85.0 152.0) rotate(12.5) scale(1)" fill="none" stroke="#d9322f" opacity=".95"><circle r="17" stroke-width="1"/><circle r="14.5" stroke-width=".5"/><text y="-5" text-anchor="middle" fill="#d9322f" stroke="none" font-size="4" font-weight="700" font-family="Montserrat,Arial,sans-serif">2026</text><text y="3" text-anchor="middle" fill="#d9322f" stroke="none" font-size="5.4" font-weight="800" font-family="Montserrat,Arial,sans-serif">SOUL</text><path d="M-7 7h14" stroke-width=".5"/></g>`;
  const rendered = renderStampMarkup({
    shapeKey: "round",
    text: "Soul",
    year: "2026",
    scale: 1,
    px: 85,
    py: 152,
    rotation: 12.5,
    color: "#d9322f",
    wear: 35,
    filterId: "ink0",
    style: resolveStampStyle({}, null)
  });
  assert.equal(rendered, legacyRound);
}

// 8. Stamp Customise modes (solid, tinted, dashed, weight, opacity, innerRing, showYear) & compacting
{
  assert.equal(compactStampStyle({ fillMode: "outline", weight: 1, pattern: "solid", opacity: 95, innerRing: true, showYear: true }), undefined);
  const custom = resolveStampStyle({ stampStyle: { fillMode: "solid", weight: 1.5, pattern: "dashed", opacity: 80, innerRing: false, showYear: false } });
  assert.equal(hasStampStyleOverrides(custom), true);
  const markup = renderStampMarkup({
    shapeKey: "vinyl",
    text: "LIVE",
    year: "2026",
    scale: 1,
    px: 85,
    py: 152,
    rotation: 0,
    color: "#112233",
    style: custom,
    themeBg: "#f2eadb"
  });
  assert.ok(markup.includes('fill="#112233"'));
  assert.ok(markup.includes('stroke-dasharray="3.2 2.2"'));
  assert.ok(markup.includes('stroke-width="1.5"'));
  assert.ok(markup.includes('opacity=".80"'));
  assert.equal(markup.includes("2026"), false);
  assert.equal(uniqueStampPresetName("Badge", ["badge"]), "Badge (2)");

  // Tinted wash level & alternate color
  const defaultTinted = renderStampMarkup({
    shapeKey: "round",
    text: "LIVE",
    year: "2026",
    color: "#112233",
    style: resolveStampStyle({ stampStyle: { fillMode: "tinted" } })
  });
  assert.ok(defaultTinted.includes('<g fill="#112233" fill-opacity=".14" stroke="none">'));
  const altWash = renderStampMarkup({
    shapeKey: "round",
    text: "LIVE",
    year: "2026",
    color: "#112233",
    style: resolveStampStyle({ stampStyle: { fillMode: "tinted", washLevel: 42, washColorMode: "custom", washColor: "#ff9900" } })
  });
  assert.ok(altWash.includes('<g fill="#ff9900" fill-opacity=".42" stroke="none">'));
  assert.ok(altWash.includes('stroke="#112233"'));
}

// 7. Paper patterns: intermittent scattered Vinyl grooves + Music notes & clefs + Hearts
{
  assert.ok(PAPER_PATTERNS.some(p => p.id === "music_notes"));
  assert.ok(PAPER_PATTERNS.some(p => p.id === "hearts"));
  assert.equal(isIntermittentPattern("grooves"), true);
  assert.equal(isIntermittentPattern("music_notes"), true);
  assert.equal(isIntermittentPattern("linen"), false);
  const vinylA = renderIntermittentPatternMarkup("grooves", { width: 170, height: 239, strokeColor: "#ffffff", seed: 0 });
  const vinylB = renderIntermittentPatternMarkup("grooves", { width: 170, height: 239, strokeColor: "#ffffff", seed: 1 });
  assert.notEqual(vinylA, vinylB, "vinyl scatter varies organically by card index");
  assert.ok(vinylA.includes("<circle") && vinylA.includes("<path"), "vinyl scatter renders multi-ring discs");
  const vinylPat = renderPaperPatternMarkup("grooves", "p-grooves", "#ffffff", 1);
  assert.ok(vinylPat.includes('width="150" height="190"'), "vinyl fallback pattern uses large non-grid cell");
  const notes = renderIntermittentPatternMarkup("music_notes", { width: 170, height: 239, strokeColor: "#111111", seed: 2 });
  assert.ok(notes.includes("<ellipse") && notes.includes("<path"), "music_notes scatter renders geometric clef + notes");
  const hearts = renderPaperPatternMarkup("hearts", "p-hearts", "#d9322f", 1);
  assert.ok(hearts.includes("<path"), "hearts pattern renders SVG hearts");
  for (const pat of PAPER_PATTERNS) {
    const sw = renderPaperPatternSwatchSvg(pat.id, { bg: "#181412" }, "test", pat.id === "hearts" ? "#10b981" : "");
    assert.ok(sw.startsWith("<svg ") && !sw.includes("NaN"), `pattern swatch valid for ${pat.id}`);
    if (pat.id === "hearts") assert.ok(sw.includes('stroke="#10b981"'), "pattern swatch honours explicit colour");
  }

  // Full-card bleed-extended coverage across margins & corners
  for (const patId of ["grooves", "music_notes"]) {
    const fullScatter = renderIntermittentPatternMarkup(patId, {
      xOffset: -8, yOffset: -8, width: 186, height: 255, strokeColor: "#10b981", seed: 101
    });
    const re = patId === "grooves"
      ? /cx="([-\d.]+)" cy="([-\d.]+)"/g
      : /translate\(([-\d.]+)\s+([-\d.]+)\)/g;
    const coords = [...fullScatter.matchAll(re)].map(m => [Number(m[1]), Number(m[2])]);
    assert.ok(coords.some(([x]) => x < 30), `${patId} reaches left edge (min x < 30)`);
    assert.ok(coords.some(([x]) => x > 135), `${patId} reaches right edge (max x > 135)`);
    assert.ok(coords.some(([, y]) => y < 35), `${patId} reaches top edge (min y < 35)`);
    assert.ok(coords.some(([, y]) => y > 195), `${patId} reaches bottom edge (max y > 195)`);
  }

  // Shared sheet seed vs per-card seed override + pattern colour resolution
  assert.equal(resolvePatternStrokeColor({ mode: "auto", bgHex: "#111111" }), "#ffffff");
  assert.equal(resolvePatternStrokeColor({ mode: "accent", accent: "#06b6d4", bgHex: "#f2eadb" }), "#06b6d4");
  assert.equal(resolvePatternStrokeColor({ mode: "custom", customColor: "#10b981", bgHex: "#f2eadb" }), "#10b981");

  const sanitizedPatternOverrides = sanitizeCardStyleOverrides({
    paperPatternColorMode: "rainbow",
    paperPatternColor: "#10b981",
    paperPatternScale: 175,
    paperPatternSeed: 4321
  });
  assert.deepEqual(sanitizedPatternOverrides, {
    paperPatternColorMode: "rainbow",
    paperPatternColor: "#10b981",
    paperPatternScale: 175,
    paperPatternSeed: 4321
  });

  // Scale modifier & Rainbow colour mode across tiled & intermittent patterns
  const scaledTiled = renderPaperPatternMarkup("hearts", "p-scale-hearts", "#111111", 1, 1.8);
  assert.ok(scaledTiled.includes('patternTransform="scale(1.80)"'), "tiled pattern injects patternTransform scale");
  const rotatedScaled = renderPaperPatternMarkup("hatching", "p-scale-hatch", "#111111", 1, 1.5);
  assert.ok(rotatedScaled.includes('patternTransform="rotate(45) scale(1.50)"'), "rotated pattern composes scale transform");

  const smallGrooves = renderIntermittentPatternMarkup("grooves", { width: 170, height: 239, patternScale: 0.6, seed: 101 });
  const largeGrooves = renderIntermittentPatternMarkup("grooves", { width: 170, height: 239, patternScale: 2.0, seed: 101 });
  const maxR = svg => Math.max(...[...svg.matchAll(/ r="([\d.]+)"/g)].map(m => Number(m[1])));
  assert.ok(maxR(largeGrooves) > maxR(smallGrooves) * 1.8, "grooves scale modifier scales vinyl disc radii");

  const rainbowNotes = renderIntermittentPatternMarkup("music_notes", { width: 170, height: 239, rainbow: true, seed: 101 });
  const uniqueRainbowHexes = new Set([...rainbowNotes.matchAll(/(?:stroke|fill)="(#[0-9a-f]{6})"/gi)].map(m => m[1].toLowerCase()));
  assert.ok(uniqueRainbowHexes.size >= 4, "rainbow music_notes uses multiple spectrum colours");

  const rainbowSwatch = renderPaperPatternSwatchSvg("hearts", { bg: "#181412" }, "rb-test", "rainbow");
  assert.ok(rainbowSwatch.includes("<linearGradient") && rainbowSwatch.includes("mask=\"url(#pp-rb-test-hearts-d-m)\"") && rainbowSwatch.includes("fill=\"url(#pp-rb-test-hearts-d-rb)\""), "swatch renders masked rainbow gradient across full tile");
  assert.equal(resolvePatternStrokeColor({ mode: "rainbow", bgHex: "#111111" }), "rainbow");

  const lay = computeLayout("a4", "ticket", "portrait");
  const extractPatternTranslates = svg => {
    const match = svg.match(/<g opacity="[\d.]+" pointer-events="none">([\s\S]*?)<\/g>(?=<\/g>)/);
    return match ? (match[1].match(/translate\([-\d.]+\s+[-\d.]+\)\s*rotate\(/g) || []) : [];
  };
  const sharedCfgA = {
    lay, style: "cream", one: true,
    paperPattern: "music_notes", paperPatternOpacity: 32,
    paperPatternColorMode: "custom", paperPatternColor: "#10b981",
    paperPatternSeed: 101,
    cardBack: true, cardBackPaperPattern: "grooves", cardBackPaperPatternOpacity: 28,
    cardBackPaperPatternColorMode: "custom", cardBackPaperPatternColor: "#3b82f6",
    cardBackPaperPatternSeed: 202
  };
  const card0SvgA = renderCard({ title: "Artist A", genre: "Rock", loc: "NYC", year: "2026" }, 0, sharedCfgA);
  const card1SvgA = renderCard({ title: "Artist B", genre: "Jazz", loc: "LA", year: "2026" }, 1, sharedCfgA);
  assert.ok(card0SvgA.includes('stroke="#10b981"'), "front card renders custom pattern stroke colour");
  assert.ok(extractPatternTranslates(card0SvgA).length >= 12, "renders full-card scattered music notes");
  assert.deepEqual(
    extractPatternTranslates(card0SvgA),
    extractPatternTranslates(card1SvgA),
    "uncustomised cards share exact intermittent layout from sheet seed"
  );

  const sharedCfgB = { ...sharedCfgA, paperPatternSeed: 777 };
  const card0SvgB = renderCard({ title: "Artist A", genre: "Rock", loc: "NYC", year: "2026" }, 0, sharedCfgB);
  const card1SvgB = renderCard({ title: "Artist B", genre: "Jazz", loc: "LA", year: "2026" }, 1, sharedCfgB);
  assert.deepEqual(extractPatternTranslates(card0SvgB), extractPatternTranslates(card1SvgB));
  assert.notDeepEqual(extractPatternTranslates(card0SvgA), extractPatternTranslates(card0SvgB), "sheet randomise updates uncustomised cards together");

  const card1CustomSvg = renderCard({ title: "Artist B", genre: "Jazz", loc: "LA", year: "2026", paperPatternSeed: 555 }, 1, sharedCfgA);
  assert.notDeepEqual(extractPatternTranslates(card0SvgA), extractPatternTranslates(card1CustomSvg), "card seed override diverges only that card");

  const backSvg = renderCardBack(0, sharedCfgA, { title: "Artist A" });
  assert.ok(backSvg.includes('stroke="#3b82f6"'), "card back renders custom pattern stroke colour");

  const rainbowTiledFront = renderCard({ title: "Rainbow Tiled", paperPattern: "waves" in {} ? "waves" : "wave", paperPatternColorMode: "rainbow", paperPatternScale: 165, paperPatternOpacity: 40 }, 0, sharedCfgA);
  assert.ok(rainbowTiledFront.includes("<linearGradient id=\"pprb0\"") && rainbowTiledFront.includes('patternTransform="scale(1.65)"'), "front card renders scaled rainbow gradient pattern");
}

console.log("Stamp module tests passed.");
