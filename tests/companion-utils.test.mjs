import assert from "node:assert/strict";
import {
  buildSingleCardSvg,
  computeCompanionCardLayout,
  ensureCardBorderObject,
  ensureCardExtraStamps,
  parseCompanionProject,
  serializeCompanionProject,
  validateCompanionProjectInput
} from "../js/companion-utils.mjs";
import { buildProjectPayload } from "../js/export.js";
import { renderCard, renderCardBack, resolveCardKind } from "../js/svg-engine.js";
import { FONTCSS } from "../js/fonts.js";
import { SET0 } from "../js/storage.js";

const SAMPLE_DATA_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";

// Parses bare card array JSON cleanly without polluting missing fields with SAMPLE_CARDS
const legacyParsed = parseCompanionProject(JSON.stringify([
  { title: "Linkin Park", genre: "Nu Metal", loc: "California", year: "1996", code: "LP" },
  { name: "Daft Punk" }
]), "my-legacy-deck.json");
assert.equal(legacyParsed.name, "my-legacy-deck");
assert.equal(legacyParsed.count, 2);
assert.equal(legacyParsed.cards[0].title, "Linkin Park");
assert.equal(legacyParsed.cards[1].title, "Daft Punk");
assert.equal(legacyParsed.cards[1].loc, "");
assert.equal(legacyParsed.cards[1].code, "DAFT");

// Parses REAL Ticket Card Studio buildProjectPayload() export (name, place, abbreviation, photo, photoUrl, stampText, stampShape, accent)
const studioPayload = buildProjectPayload(
  { ...SET0, style: "dark", cardSize: "credit", borderStyle: 3, stamp: "VIP" },
  [
    {
      title: "Deftones",
      genre: "Alt Metal",
      loc: "Sacramento",
      year: "1988",
      code: "DFTN",
      accent: "#3b82f6",
      img: SAMPLE_DATA_PNG,
      imgUrl: "https://example.com/deftones.jpg",
      zm: 1.45,
      px: -12,
      py: 18,
      sk: "seal",
      stx: "WHITE PONY",
      theme: "crimson",
      border: { style: 5, width: 2.2 }
    },
    {
      title: "Chvrches",
      genre: "Synthpop",
      loc: "Glasgow",
      year: "2011",
      code: "",
      accent: "#e11d48",
      img: "https://example.com/chvrches.jpg",
      imgUrl: "https://example.com/chvrches.jpg"
    }
  ],
  2,
  { name: "Real Studio Export" }
);

const parsedReal = parseCompanionProject(JSON.stringify(studioPayload), "fallback.json");
assert.equal(parsedReal.name, "Real Studio Export");
assert.equal(parsedReal.count, 2);
assert.equal(parsedReal.cards[0].title, "Deftones");
assert.equal(parsedReal.cards[0].loc, "Sacramento");
assert.equal(parsedReal.cards[0].code, "DFTN");
assert.equal(parsedReal.cards[0].img, SAMPLE_DATA_PNG);
assert.equal(parsedReal.cards[0].imgUrl, "https://example.com/deftones.jpg");
assert.equal(parsedReal.cards[0].zm, 1.45);
assert.equal(parsedReal.cards[0].px, -12);
assert.equal(parsedReal.cards[0].py, 18);
assert.equal(parsedReal.cards[0].sk, "seal");
assert.equal(parsedReal.cards[0].stx, "WHITE PONY");
assert.equal(parsedReal.cards[0].theme, "crimson");
assert.equal(parsedReal.cards[0].accent, "#3b82f6");
assert.equal(parsedReal.cards[0].border?.style, 5);
assert.equal(parsedReal.cards[0].border?.width, 2.2);

assert.equal(parsedReal.cards[1].title, "Chvrches");
assert.equal(parsedReal.cards[1].img, null);
assert.equal(parsedReal.cards[1].imgUrl, "https://example.com/chvrches.jpg");

// Resolves card layout and renders standalone front & back SVG strings with embedded photo + real title
const lay = computeCompanionCardLayout({ cardSize: "credit", cardOrientation: "portrait" });
assert.equal(lay.mmW, 54);
assert.equal(lay.mmH, 85.6);

const front = buildSingleCardSvg({
  card: parsedReal.cards[0],
  cardIndex: 0,
  settings: parsedReal.settings,
  side: "front",
  fontCss: FONTCSS,
  renderFront: renderCard,
  renderBack: renderCardBack
});
assert.ok(front.svg.includes("DEFTONES"));
assert.ok(front.svg.includes("WHITE PONY"));
assert.ok(front.svg.includes(SAMPLE_DATA_PNG));
assert.ok(!front.svg.includes("Three Days Grace"));
assert.ok(front.pxW > 500 && front.pxH > 800);

const back = buildSingleCardSvg({
  card: parsedReal.cards[0],
  cardIndex: 0,
  settings: { ...parsedReal.settings, cardBack: true },
  side: "back",
  fontCss: FONTCSS,
  renderFront: renderCard,
  renderBack: renderCardBack
});
assert.ok(back.svg.includes('class="card-back"'));

// Border and extraStamps helpers preserve overrides cleanly
const bObj = ensureCardBorderObject(parsedReal.cards[0], parsedReal.settings);
assert.equal(bObj.style, 5);
assert.equal(bObj.width, 2.2);

const extras = ensureCardExtraStamps({ extraStamps: [{ text: "FIRST PRESS", shape: "rect" }] }, parsedReal.settings);
assert.equal(extras.length, 1);
assert.equal(extras[0].text, "FIRST PRESS");

// Round-trip serialization produces canonical Studio payload keys (photo, name, place, stampText, stampShape)
const jsonOut = serializeCompanionProject(parsedReal);
const rawRoundTrip = JSON.parse(jsonOut);
assert.equal(rawRoundTrip.name, "Real Studio Export");
assert.equal(rawRoundTrip.cards[0].name, "Deftones");
assert.equal(rawRoundTrip.cards[0].place, "Sacramento");
assert.equal(rawRoundTrip.cards[0].photo, SAMPLE_DATA_PNG);
assert.equal(rawRoundTrip.cards[0].photoUrl, "https://example.com/deftones.jpg");
assert.equal(rawRoundTrip.cards[0].stampText, "WHITE PONY");
assert.equal(rawRoundTrip.cards[0].stampShape, "seal");

const reparsed = parseCompanionProject(jsonOut);
assert.equal(reparsed.cards[0].title, "Deftones");
assert.equal(reparsed.cards[0].stx, "WHITE PONY");
assert.equal(reparsed.cards[0].img, SAMPLE_DATA_PNG);

// Unsupported/custom root and card properties survive parse -> serialize round-trips intact
const withExtras = {
  ...studioPayload,
  companionAuthor: "Omkar",
  cards: [
    { ...studioPayload.cards[0], customTag: "signed-first-press", playCount: 42 },
    studioPayload.cards[1]
  ]
};
const extrasRes = validateCompanionProjectInput(JSON.stringify(withExtras));
assert.equal(extrasRes.ok, true);
assert.equal(extrasRes.project.companionAuthor, "Omkar");
assert.equal(extrasRes.project.cards[0].customTag, "signed-first-press");
assert.equal(extrasRes.project.cards[0].playCount, 42);
const extrasOut = JSON.parse(serializeCompanionProject(extrasRes.project));
assert.equal(extrasOut.companionAuthor, "Omkar");
assert.equal(extrasOut.cards[0].customTag, "signed-first-press");
assert.equal(extrasOut.cards[0].playCount, 42);

// Validation errors & partial warnings
assert.equal(validateCompanionProjectInput("{bad json").ok, false);
assert.equal(validateCompanionProjectInput(JSON.stringify({ cards: [] })).ok, false);
const partialRes = validateCompanionProjectInput(JSON.stringify({ cards: ["invalid", { name: "Paramore" }] }));
assert.equal(partialRes.ok, true);
assert.equal(partialRes.project.cards.length, 1);
assert.ok(partialRes.warnings.length >= 1);

// New preset themes, stamps, paper patterns, corner hardware, border styles & photo filters render cleanly
const curatedRes = parseCompanionProject(JSON.stringify({
  settings: { ...SET0, cardBack: true },
  cards: [
    {
      name: "Museum Edition",
      theme: "obsidian",
      border: { style: 22, ornament: "spark" },
      sk: "crown",
      stx: "LIMITED",
      paperPattern: "guilloche",
      cornerHardware: "hex_nuts",
      photoFilter: 5,
      photo: SAMPLE_DATA_PNG
    },
    {
      name: "Stage Night",
      theme: "solar",
      border: { style: 19, ornament: "crosshair" },
      sk: "cassette",
      stx: "TAPE",
      paperPattern: "grooves",
      cornerHardware: "photo_corners",
      photoFilter: 4,
      photo: SAMPLE_DATA_PNG
    }
  ]
}));
assert.equal(curatedRes.cards[0].theme, "obsidian");
assert.equal(curatedRes.cards[0].paperPattern, "guilloche");
assert.equal(curatedRes.cards[0].photoFilter, 5);
assert.equal(curatedRes.cards[1].sk, "cassette");
assert.equal(curatedRes.cards[1].cornerHardware, "photo_corners");
const svg0 = buildSingleCardSvg({ card: curatedRes.cards[0], cardIndex: 0, settings: curatedRes.settings, side: "front", fontCss: FONTCSS, renderFront: renderCard, renderBack: renderCardBack });
const svg1 = buildSingleCardSvg({ card: curatedRes.cards[1], cardIndex: 1, settings: curatedRes.settings, side: "front", fontCss: FONTCSS, renderFront: renderCard, renderBack: renderCardBack });
assert.ok(!svg0.svg.replace(FONTCSS, "").includes("NaN") && svg0.svg.includes("LIMITED"));
assert.ok(!svg1.svg.replace(FONTCSS, "").includes("NaN") && svg1.svg.includes("TAPE"));

// NFC link preservation & resolution
import { resolveCardNfcUrl } from "../js/companion-utils.mjs";
const nfcDeck = validateCompanionProjectInput({
  name: "NFC Deck",
  cards: [
    { name: "Linkin Park", genre: "Nu Metal", nfcUrl: "https://music.youtube.com/watch?v=eVTXPUF4Oz4" },
    { name: "Daft Punk", genre: "Electronic", nfcStyle: "spotify" }
  ]
});
assert.equal(nfcDeck.ok, true);
assert.equal(resolveCardNfcUrl(nfcDeck.project.cards[0]), "https://music.youtube.com/watch?v=eVTXPUF4Oz4");
assert.ok(resolveCardNfcUrl(nfcDeck.project.cards[1]).startsWith("https://open.spotify.com/search/Daft%20Punk"));

// Roulette audio controller: unlock, peg tick rate-limiting, catch/settle cues, and storage mute persistence
import { createRouletteAudioController, ROULETTE_SOUND_STORAGE_KEY } from "../js/roulette-audio.mjs";
{
  let clockMs = 1000;
  let resumeCalls = 0;
  let bufferStarts = 0;
  let oscStarts = 0;
  const memStore = new Map();
  const mockStorage = {
    getItem: k => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v))
  };
  const makeParam = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const mockCtx = {
    state: "suspended",
    sampleRate: 44100,
    currentTime: 1.5,
    destination: {},
    resume() {
      resumeCalls += 1;
      mockCtx.state = "running";
      return Promise.resolve();
    },
    createGain: () => ({ gain: makeParam(), connect() {}, disconnect() {} }),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({
      buffer: null,
      connect() {},
      disconnect() {},
      start() { bufferStarts += 1; },
      stop() {}
    }),
    createBiquadFilter: () => ({ type: "bandpass", frequency: makeParam(), Q: makeParam(), connect() {}, disconnect() {} }),
    createOscillator: () => ({
      type: "triangle",
      frequency: makeParam(),
      connect() {},
      disconnect() {},
      start() { oscStarts += 1; },
      stop() {}
    })
  };

  const audio = createRouletteAudioController({
    audioContextFactory: () => mockCtx,
    storage: mockStorage,
    now: () => clockMs,
    minTickIntervalMs: 26
  });
  assert.equal(audio.isEnabled(), true);
  assert.equal(audio.unlock(), true);
  assert.equal(resumeCalls, 1);

  assert.equal(audio.playTick(12), true);
  assert.equal(bufferStarts, 1);
  assert.equal(oscStarts, 1);

  // Within cooldown -> suppressed
  clockMs += 10;
  assert.equal(audio.playTick(12), false);
  assert.equal(bufferStarts, 1);

  // Past cooldown -> fires cleanly
  clockMs += 20;
  assert.equal(audio.playTick(4), true);
  assert.equal(bufferStarts, 2);

  assert.equal(audio.playCatch(), true);
  assert.equal(audio.playSettle(), true);
  assert.equal(bufferStarts, 4);
  assert.equal(oscStarts, 4);

  // Mute persists and suppresses further sound triggers
  assert.equal(audio.setEnabled(false), false);
  assert.equal(memStore.get(ROULETTE_SOUND_STORAGE_KEY), "off");
  clockMs += 50;
  assert.equal(audio.playTick(5), false);
  assert.equal(audio.playCatch(), false);
  clockMs += 100;
  assert.equal(audio.playSettle(), false);
  assert.equal(bufferStarts, 4);

  const audioReloaded = createRouletteAudioController({
    audioContextFactory: () => mockCtx,
    storage: mockStorage,
    now: () => clockMs
  });
  assert.equal(audioReloaded.isEnabled(), false);
}

// Memory Card (`kind: "memory"`, `notes`, `printMemoryNote`) round-trip serialization
{
  const memDeck = validateCompanionProjectInput(JSON.stringify({
    name: "Trip Memories",
    settings: { ...SET0, cardBack: true },
    cards: [
      {
        kind: "memory",
        name: "Tokyo Station Night",
        genre: "Rainy walk back to Marunouchi",
        place: "Tokyo",
        year: "Nov 2026",
        notes: "Picked up two jazz vinyls near Shimokitazawa before heading back in the rain.",
        printMemoryNote: false
      }
    ]
  }));
  assert.equal(memDeck.ok, true);
  assert.equal(memDeck.project.cards[0].kind, "memory");
  assert.equal(memDeck.project.cards[0].printMemoryNote, false);
  const serialized = JSON.parse(serializeCompanionProject(memDeck.project));
  assert.equal(serialized.cards[0].kind, "memory");
  assert.equal(serialized.cards[0].printMemoryNote, false);
  assert.ok(serialized.cards[0].notes.includes("Shimokitazawa"));
}

// Companion Sample Memories Album (`createSampleMemoriesDeck`)
import { createSampleMemoriesDeck } from "../js/companion-utils.mjs";
{
  const memAlbum = createSampleMemoriesDeck();
  assert.equal(memAlbum.name, "Sample Memory Album");
  assert.ok(memAlbum.cards.length >= 4);
  assert.equal(memAlbum.settings.style, "polaroid");
  assert.equal(memAlbum.settings.cardBack, true);
  assert.equal(memAlbum.cards[0].kind, "memory");
  assert.ok(memAlbum.cards[0].notes && memAlbum.cards[0].notes.length > 10);
  const memFrontSvg = buildSingleCardSvg({
    card: memAlbum.cards[0],
    cardIndex: 0,
    settings: memAlbum.settings,
    side: "front",
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  assert.ok(memFrontSvg.svg.includes('data-kind="memory"') && !memFrontSvg.svg.includes("AUDIO PASS"));

  // SVG ID scoping prevents DOM collisions across Showcase / 9-Pocket / Grid views
  const memFrontSecondCall = buildSingleCardSvg({
    card: memAlbum.cards[0],
    cardIndex: 0,
    settings: memAlbum.settings,
    side: "front",
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  const idsA = [...memFrontSvg.svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const idsB = [...memFrontSecondCall.svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.ok(idsA.length > 0 && idsB.length > 0);
  const overlap = idsA.filter(id => idsB.includes(id));
  assert.deepEqual(overlap, []);
  const firstClipMatch = memFrontSvg.svg.match(/clip-path="url\(#([^)]+)\)"/);
  assert.ok(firstClipMatch && idsA.includes(firstClipMatch[1]));

  // Global cardKind applies to cards without explicit kind overrides
  assert.equal(resolveCardKind({ title: "Trip" }, { cardKind: "memory" }), "memory");
  assert.equal(resolveCardKind({ title: "Trip", kind: "ticket" }, { cardKind: "memory" }), "ticket");
  const inheritedMemoryFront = buildSingleCardSvg({
    card: { title: "Sunrise Point", genre: "Tea & mist", loc: "Munnar", year: "2026", notes: "Early morning drive." },
    cardIndex: 0,
    settings: { ...SET0, cardKind: "memory", cardBack: true },
    side: "front",
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  assert.ok(inheritedMemoryFront.svg.includes('data-kind="memory"'));
  const inheritedMemoryBack = buildSingleCardSvg({
    card: { title: "Sunrise Point", loc: "Munnar", year: "2026", notes: "Early morning drive." },
    cardIndex: 0,
    settings: { ...SET0, cardKind: "memory", cardBack: true },
    side: "back",
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  assert.ok(inheritedMemoryBack.svg.includes("card-memory-note-back"));
}

console.log("companion-utils tests passed.");
