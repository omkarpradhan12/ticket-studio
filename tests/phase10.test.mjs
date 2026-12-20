import assert from "node:assert/strict";
import { encodeQrMatrix, renderQrSvgMarkup } from "../js/qr.mjs";
import { autoStampGeometry, resolveStampTransform, snapStampNorm } from "../js/stamps.mjs";
import { pickSafeStampNorm, surpriseSingleCard } from "../js/randomiser.mjs";
import { cardSearchHaystack, filterCardIndices } from "../js/search.mjs";
import { BORDER_STYLES, renderBorder } from "../js/borders.mjs";
import { clearCardStylingRecord, compactCardBackOverrides, hasCustomCardStyling, sanitizeCardBackOverrides, sanitizeCardStyleOverrides } from "../js/card-styles.mjs";
import { CORNER_HARDWARE_OPTIONS } from "../js/corners.mjs";
import { sanitizeExtraStamps } from "../js/stamps.mjs";
import { computeLayout, renderCard, renderCardBack } from "../js/svg-engine.js";
import { THEMES } from "../js/themes.js";
import { planCardZipEntries } from "../js/zip.mjs";

// 1. QR matrix structure, ISO format/data round-trip decoding, and SVG generation
{
  const decodeAndVerifyQr = (text) => {
    const mat = encodeQrMatrix(text);
    const n = mat.length;
    const version = (n - 17) / 4;
    // Check no unassigned modules
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        assert.ok(mat[r][c] === 0 || mat[r][c] === 1, `unassigned cell (${r},${c})=${mat[r][c]}`);
      }
    }
    // Check Dark Module (4*V + 9, 8) === 1
    assert.equal(mat[4 * version + 9][8], 1, "dark module must be 1");
    // Read both format strips per ISO/IEC 18004 Figure 25
    let fmtA = 0;
    let fmtB = 0;
    for (let i = 0; i < 15; i++) {
      const bitA = i < 6 ? mat[i][8] : (i === 6 ? mat[7][8] : (i === 7 ? mat[8][8] : (i === 8 ? mat[8][7] : mat[8][14 - i])));
      const bitB = i < 8 ? mat[8][n - 1 - i] : mat[n - 15 + i][8];
      fmtA |= (bitA << i);
      fmtB |= (bitB << i);
    }
    assert.equal(fmtA, fmtB, "format strips A and B must match");
    const rawFmt = fmtA ^ 0x5412;
    const eccLevel = (rawFmt >> 13) & 3;
    const maskId = (rawFmt >> 10) & 7;
    assert.equal(eccLevel, 0, "ECC Level M indicator must be 0b00");
    // Verify BCH(15,5) remainder is 0
    let chk = rawFmt;
    for (let b = 14; b >= 10; b--) if ((chk >> b) & 1) chk ^= 0x537 << (b - 10);
    assert.equal(chk, 0, "format BCH check must be 0");

    // Verify finder, timing, version info, and alignment function reservation when reading data stream
    const fn = Array.from({ length: n }, () => new Uint8Array(n));
    const reserveBox = (r0, c0, h, w) => {
      for (let dr = 0; dr < h; dr++) for (let dc = 0; dc < w; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r >= 0 && c >= 0 && r < n && c < n) fn[r][c] = 1;
      }
    };
    reserveBox(0, 0, 9, 9);
    reserveBox(0, n - 8, 9, 8);
    reserveBox(n - 8, 0, 8, 9);
    for (let i = 8; i < n - 8; i++) { fn[6][i] = 1; fn[i][6] = 1; }
    fn[8][8] = 1;
    fn[4 * version + 9][8] = 1;
    const alignMap = { 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46] };
    for (const r of alignMap[version] || []) {
      for (const c of alignMap[version] || []) {
        if ((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6)) continue;
        reserveBox(r - 2, c - 2, 5, 5);
      }
    }
    if (version >= 7) {
      reserveBox(0, n - 11, 6, 3);
      reserveBox(n - 11, 0, 3, 6);
    }
    const maskFns = [
      (r, c) => (r + c) % 2 === 0,
      r => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
      (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
      (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0
    ];
    const bits = [];
    let dir = -1;
    for (let col = n - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < n; step++) {
        const row = dir === -1 ? n - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (fn[row][c]) continue;
          bits.push(maskFns[maskId](row, c) ? (mat[row][c] ^ 1) : mat[row][c]);
        }
      }
      dir = -dir;
    }
    // Extract first data block (v1..v9 Byte mode header)
    const specs = {
      1: { g1: [1, 16], g2: [0, 0] }, 2: { g1: [1, 28], g2: [0, 0] }, 3: { g1: [1, 44], g2: [0, 0] },
      4: { g1: [2, 32], g2: [0, 0] }, 5: { g1: [2, 43], g2: [0, 0] }, 6: { g1: [4, 27], g2: [0, 0] },
      7: { g1: [4, 31], g2: [0, 0] }, 8: { g1: [2, 38], g2: [2, 39] }, 9: { g1: [3, 36], g2: [2, 37] }
    }[version];
    const codewords = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
      let w = 0;
      for (let k = 0; k < 8; k++) w = (w << 1) | bits[i + k];
      codewords.push(w);
    }
    const blocks = [
      ...Array.from({ length: specs.g1[0] }, () => []),
      ...Array.from({ length: specs.g2[0] }, () => [])
    ];
    let wi = 0;
    const maxLen = Math.max(specs.g1[1], specs.g2[1]);
    for (let i = 0; i < maxLen; i++) {
      for (let b = 0; b < blocks.length; b++) {
        const cap = b < specs.g1[0] ? specs.g1[1] : specs.g2[1];
        if (i < cap) blocks[b].push(codewords[wi++]);
      }
    }
    const stream = blocks.flat();
    const flatBits = [];
    for (const w of stream) for (let b = 7; b >= 0; b--) flatBits.push((w >> b) & 1);
    const readInt = (pos, len) => {
      let v = 0;
      for (let i = 0; i < len; i++) v = (v << 1) | flatBits[pos + i];
      return v;
    };
    assert.equal(readInt(0, 4), 0b0100, "mode must be Byte (0100)");
    const byteLen = readInt(4, 8);
    const outBytes = new Uint8Array(byteLen);
    for (let i = 0; i < byteLen; i++) outBytes[i] = readInt(12 + i * 8, 8);
    assert.equal(new TextDecoder().decode(outBytes), text);
    return mat;
  };

  for (const sampleUrl of [
    "https://northlightsound.co",
    "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
    "https://music.youtube.com/playlist?list=OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw&si=1p9BjXNF9b29Ls0_&shared=123"
  ]) {
    decodeAndVerifyQr(sampleUrl);
  }
  const mat = encodeQrMatrix("https://northlightsound.co");
  assert.ok(mat.length >= 25 && mat.length <= 41);
  assert.equal(mat[3][3], 1);
  assert.equal(mat[3][mat.length - 4], 1);
  assert.equal(mat[mat.length - 4][3], 1);
  const svg = renderQrSvgMarkup("https://northlightsound.co", { x: 11, y: 60, size: 24 });
  assert.ok(svg.includes('class="vc-qr"'));
  assert.ok(svg.includes('<path d="M'));
  assert.equal(svg.includes("NaN"), false);
}

// 2. Landscape CH < 204 stamp auto-placement & snapping stays safely inside card
{
  for (const CH of [110.0, 97.4, 94.4]) {
    const st0 = autoStampGeometry({ index: 0, stampIndex: 0, CH, stampSize: 100 });
    const st1 = autoStampGeometry({ index: 1, stampIndex: 1, CH, stampSize: 100 });
    assert.ok(st0.x > 10 && st0.x < 160, `st0.x in bounds: ${st0.x}`);
    assert.ok(st0.y > 10 && st0.y < CH - 10, `st0.y in bounds at CH=${CH}: ${st0.y}`);
    assert.ok(st1.y > 10 && st1.y < CH - 10, `st1.y in bounds at CH=${CH}: ${st1.y}`);
    const snapped = snapStampNorm(0.5, 0.5, { CW: 170, CH, effScale: 1, snapEnabled: true });
    assert.equal(snapped.snappedX, true);
    assert.equal(snapped.snappedY, true);
    const resolved = resolveStampTransform({ index: 0, stampIndex: 0, CW: 170, CH, stampSize: 100, override: null });
    assert.ok(resolved.ny > 0.05 && resolved.ny < 0.95);
  }
}

// 3. Surprise me supports visiting landscape CH=110 & new border styles 16 & 17
{
  const result = surpriseSingleCard({
    card: { kind: "visiting", title: "Maya Linwood", role: "Creative Director", company: "Northlight" },
    index: 0,
    seed: 12345,
    CH: 110.0,
    CW: 170,
    prefs: { scope: { colors: true, border: true, stamps: true, wear: true, font: true }, strength: 2, keepTheme: false, keepMovedStamps: false }
  });
  assert.ok(result.card.stampPos.y > 0.1 && result.card.stampPos.y < 0.9);
  for (const styleId of [16, 17]) {
    const meta = BORDER_STYLES[styleId];
    const rendered = renderBorder({ index: 0, CW: 170, CH: 110.0, accent: "#ff5a36", border: { ...meta.defaults, style: styleId, wear: 0 } });
    assert.ok(rendered.markup.includes("<g"));
    assert.equal(rendered.markup.includes("NaN"), false);
  }
}

// 4. Local search indexes visiting card metadata fields
{
  const cards = [
    { kind: "visiting", title: "Maya Linwood", role: "Creative Director", company: "Northlight Soundworks", phone: "+1 206 555 0148", email: "maya@northlight.co", website: "northlightsound.co", address: "Seattle" },
    { title: "Linkin Park", genre: "Nu Metal", loc: "California" }
  ];
  assert.ok(cardSearchHaystack(cards[0]).includes("seattle"));
  assert.deepEqual(filterCardIndices(cards, 2, "northlightsound.co").matchedIndices, [0]);
  assert.deepEqual(filterCardIndices(cards, 2, "creative director").matchedIndices, [0]);
  assert.deepEqual(filterCardIndices(cards, 2, "0148").matchedIndices, [0]);
}

// 5. Per-card border, corner hardware, mounts, extra stamps & ticket/NFC overrides round-trip and reset cleanly
{
  const overrides = sanitizeCardStyleOverrides({
    border: { style: 17, width: 2.2, corner: "notched", ornament: "diamond", wear: 15, inner: true, opacity: 80, glow: 25 },
    cornerHardware: "rivets",
    photoMounts: [4, 8],
    doors: "VIP 6PM",
    side: "Tour 26",
    leftMargin: "CUSTOM-01",
    subFont: "bebas",
    subScale: 1.15,
    yearBadgeWashed: true,
    tearNotches: false,
    scuffs: 30,
    scuffRotation: -35,
    gradMode: "wave",
    nfc: false,
    nfcStyle: "spotify",
    nfcScale: 130,
    punchHole: true,
    stampYear: "1999",
    extraStamps: [{ id: "xs_1", text: "VIP", shape: "wax", scale: 95, r: -12 }],
    vcBadge: "qr"
  });
  assert.equal(overrides.border.style, 17);
  assert.equal(overrides.border.corner, "notched");
  assert.equal(overrides.border.opacity, 80);
  assert.equal(overrides.cornerHardware, "rivets");
  assert.deepEqual(overrides.photoMounts, [4, 8]);
  assert.equal(overrides.doors, "VIP 6PM");
  assert.equal(overrides.leftMargin, "CUSTOM-01");
  assert.equal(overrides.subFont, "bebas");
  assert.equal(overrides.subScale, 1.15);
  assert.equal(overrides.yearBadgeWashed, true);
  assert.equal(overrides.tearNotches, false);
  assert.equal(overrides.scuffRotation, -35);
  assert.equal(overrides.gradMode, "wave");
  assert.equal(overrides.nfc, false);
  assert.equal(overrides.nfcStyle, "spotify");
  assert.equal(overrides.nfcScale, 130);
  assert.equal(overrides.extraStamps[0].shape, "wax");
  assert.equal(overrides.vcBadge, "qr");
  assert.equal(hasCustomCardStyling(overrides), true);
  const cleared = clearCardStylingRecord({ title: "Test Band", ...overrides });
  assert.equal(hasCustomCardStyling(cleared), false);
  assert.equal(cleared.title, "Test Band");
}

// 6. Corner hardware default option order & extra stamps sanitization
{
  assert.equal(CORNER_HARDWARE_OPTIONS[0].id, "none", "corner hardware defaults to none first");
  const xs = sanitizeExtraStamps([
    { text: "VIP", shape: "wax", scale: 95, r: 15, autoColor: false, color: "#123456" },
    { text: "BACKSTAGE", shape: "bad_shape", scale: 999, r: -200 }
  ]);
  assert.equal(xs.length, 2);
  assert.equal(xs[0].shape, "wax");
  assert.equal(xs[0].color, "#123456");
  assert.equal(xs[1].shape, "rect", "invalid extra stamp shape falls back cleanly to rect");
  assert.equal(xs[1].scale, 200, "extra stamp scale clamps to max 200");
}

// 7. Full-URL QR encoding (Versions 7-9) and adaptive Front/Back QR placement on non-visiting cards
{
  const longMusicUrl = "https://music.youtube.com/playlist?list=OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw&si=1p9BjXNF9b29Ls0_&feature=shared_from_ticket_card_studio_long_link_test";
  const longMat = encodeQrMatrix(longMusicUrl);
  assert.ok(longMat.length >= 45 && longMat.length <= 53, `expected V7-V9 matrix, got ${longMat.length}`);
  assert.equal(longMat[3][3], 1);
  assert.equal(longMat[3][longMat.length - 4], 1);
  assert.equal(longMat[longMat.length - 4][3], 1);

  const lay = computeLayout("a4", "ticket", "portrait");
  const sampleCard = { title: "Radiohead", genre: "Alt-Rock", loc: "Oxford", year: "1991", code: "RADI", h: 12, s: 0.7, qrText: longMusicUrl };

  // Fronts only -> QR on Front (replacing NFC badge), NOT on synthetic back
  const frontOnlyCfg = { lay, one: true, style: "cream", cardBack: false, nfc: true };
  const frontWithQr = renderCard(sampleCard, 0, frontOnlyCfg);
  const backSuppressedQr = renderCardBack(0, { ...frontOnlyCfg, cardBack: true, qrBackAllowed: false }, sampleCard);
  assert.ok(frontWithQr.includes('class="card-qr card-qr-front"'), "fronts-only renders QR on front");
  assert.equal(frontWithQr.includes("nfc-badge"), false, "front QR replaces NFC badge cleanly");
  assert.equal(backSuppressedQr.includes("card-qr-back"), false, "synthetic flip back omits QR when backs are disabled");

  // With backs -> QR on Card Back, Front keeps clean artwork + NFC badge
  const duplexCfg = { lay, one: true, style: "cream", cardBack: true, nfc: true };
  const frontDuplex = renderCard(sampleCard, 0, duplexCfg);
  const backWithQr = renderCardBack(0, duplexCfg, sampleCard);
  assert.equal(frontDuplex.includes("card-qr-front"), false, "duplex card omits QR from front");
  assert.ok(frontDuplex.includes("nfc-badge"), "duplex front retains NFC badge");
  assert.ok(backWithQr.includes('class="card-qr card-qr-back"'), "duplex card renders QR on back");
  assert.equal(backWithQr.includes("NaN"), false);

  // Empty qrText renders no QR on front or back
  const noQrCard = { ...sampleCard, qrText: "" };
  assert.equal(renderCard(noQrCard, 0, frontOnlyCfg).includes("card-qr"), false);
  assert.equal(renderCardBack(0, duplexCfg, noQrCard).includes("card-qr"), false);

  // Polaroid & Minimal themes also render front QR cleanly without NaN when fronts-only
  const polaroidFront = renderCard(sampleCard, 0, { ...frontOnlyCfg, style: "polaroid" });
  const minimalFront = renderCard(sampleCard, 0, { ...frontOnlyCfg, style: "minimal" });
  assert.ok(polaroidFront.includes('class="card-qr card-qr-front"') && !polaroidFront.includes("NaN"));
  assert.ok(minimalFront.includes('class="card-qr card-qr-front"') && !minimalFront.includes("NaN"));
}

// 8. Per-card back overrides (`card.back`) isolation & named ZIP export
{
  const lay = computeLayout("a4", "ticket", "portrait");
  const sheetDefaults = {
    cardBackPaperPattern: "none",
    cardBackPaperPatternOpacity: 24,
    cardBackPaperPatternScale: 100,
    cardBackPaperPatternColorMode: "",
    cardBackStampText: "Soul Fuel"
  };
  const backOv = compactCardBackOverrides({
    ...sheetDefaults,
    cardBackPaperPattern: "hearts",
    cardBackPaperPatternColorMode: "rainbow",
    cardBackPaperPatternScale: 150,
    cardBackStampText: "FOR YOU"
  }, sheetDefaults);
  assert.deepEqual(backOv, {
    cardBackPaperPattern: "hearts",
    cardBackPaperPatternScale: 150,
    cardBackPaperPatternColorMode: "rainbow",
    cardBackStampText: "FOR YOU"
  });
  const sanitizedCard = sanitizeCardStyleOverrides({ back: { ...backOv, cardBackPaperPatternScale: 999 } });
  assert.equal(sanitizedCard.back.cardBackPaperPatternScale, 250, "card.back clamps scale cleanly");
  assert.equal(hasCustomCardStyling(sanitizedCard), true, "card.back marks card as custom styled");

  const regularCardA = { title: "Standard Alpha", genre: "Rock", loc: "NYC", year: "2026", h: 35, s: 0.72 };
  const specialCard = { title: "Special Gift", genre: "Indie", loc: "LA", year: "2026", h: 35, s: 0.72, back: backOv };
  const regularCardB = { title: "Standard Beta", genre: "Jazz", loc: "CHI", year: "2026", h: 35, s: 0.72 };
  const cfg = { lay, one: true, style: "cream", cardBack: true, paperPattern: "none", cardBackPaperPattern: "none" };

  const regularBackMarkup = renderCardBack(0, cfg, regularCardA);
  const specialBackMarkup = renderCardBack(1, cfg, specialCard);
  assert.equal(regularBackMarkup.includes("patternTransform=\"scale(1.50)\""), false);
  assert.ok(specialBackMarkup.includes("patternTransform=\"scale(1.50)\""), "only special card renders custom back scale & pattern");
  assert.ok(specialBackMarkup.includes("FOR YOU"), "only special card renders custom back stamp text");
  assert.equal(regularBackMarkup.includes("FOR YOU"), false, "sheet cards retain default back stamp");

  const zipPlan = planCardZipEntries({
    cards: [regularCardA, specialCard, regularCardB],
    count: 3,
    cfg: { style: "cream", paper: "a4", cardSize: "ticket", cardOrientation: "portrait", paperPattern: "none", cardBackPaperPattern: "none" },
    layout: lay,
    cardSize: "ticket",
    themes: THEMES,
    bleedMm: 0,
    includeBacks: true,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  const paths = zipPlan.items.map(item => `${item.role}:${item.path}`);
  assert.ok(paths.includes("custom-back:Customs/cust_2_Special_Gift_back.png"), "customised back exports under Customs/ with card name");
  assert.ok(paths.includes("custom-front:Customs/cust_2_Special_Gift.png"), "customised front exports alongside custom back with card name");
  assert.ok(paths.some(p => p.startsWith("common-back:") && p.endsWith("/cream_common_back.png")), "uncustomised cards continue sharing common back");
  assert.equal(paths.filter(p => p.startsWith("custom-back:")).length, 1, "only the customised card gets a separate custom back");
}

// 9. Polaroid Memory Cards (`kind: "memory"`, back notes) & Offline Decorative Fonts
import { FONTCSS, injectFonts } from "../js/fonts.js";
assert.equal(typeof injectFonts, "function", "fonts.js exports injectFonts() for Studio init");
{
  const lay = computeLayout("a4", "ticket", "portrait");
  const memCard = {
    kind: "memory",
    title: "Palolem Sunset",
    genre: "Golden hour by the boats",
    loc: "Goa",
    year: "Dec 2026",
    notes: "Watched the fishing boats come back in while listening to the acoustic playlist on the beach.",
    h: 28,
    s: 0.72
  };
  const cfg = { lay, one: true, style: "cream", cardBack: true, nfc: true, stampShape: "round", stamp: "Soul Fuel" };
  const memFront = renderCard(memCard, 0, cfg);
  assert.ok(memFront.includes('data-kind="memory"'), "memory card marks data-kind=memory");
  assert.ok(memFront.includes("Palolem Sunset"), "memory front shows title");
  assert.ok(memFront.includes("GOA · DEC 2026"), "memory front shows place & date subtitle");
  assert.equal(memFront.includes("AUDIO PASS"), false, "memory front omits ticket AUDIO PASS header");
  assert.equal(memFront.includes("EST."), false, "memory front omits EST. stub badge");
  assert.equal(memFront.includes("nfc-badge"), false, "memory front hides NFC unless explicitly enabled");
  assert.equal(memFront.includes("Soul Fuel"), false, "memory front omits default ticket stamp");

  const memBack = renderCardBack(0, cfg, memCard);
  assert.ok(memBack.includes('class="card-memory-note-back"'), "memory back renders wrapped postcard note");
  assert.ok(memBack.includes("fishing boats"), "memory back contains note text");

  const memBackOptOut = renderCardBack(0, cfg, { ...memCard, printMemoryNote: false });
  assert.equal(memBackOptOut.includes("card-memory-note-back"), false, "printMemoryNote=false keeps note Companion-only");

  for (const family of ["Caveat", "Oswald", "Dancing Script", "Great Vibes", "Permanent Marker", "Rock Salt", "Reenie Beanie", "Covered By Your Grace", "Space Mono"]) {
    assert.ok(FONTCSS.includes(`'${family}'`), `FONTCSS embeds offline ${family}`);
  }
}

console.log("Phase 10 visiting card, QR, borders 16-17, and card back prep tests passed.");
