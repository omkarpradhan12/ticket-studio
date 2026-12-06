import assert from "node:assert/strict";
import { crc32, buildZipUint8Array, planCardZipEntries, sanitizeZipSegment } from "../js/zip.mjs";
import { SIZES } from "../js/card-sizes.mjs";

const MOCK_THEMES = {
  ocean: { n: "Ocean", fixed: "#3ad1ff" },
  sunset: { n: "Sunset", fixed: "#ff8a3d" },
  cream: { n: "Cream" }
};

const mockLayout = { K: 54 * 2.83465 / 170, CH: 269.5, PER: 9 };
const mockRenderFront = (card, i, cfg) => `<g data-ci="${i}" data-theme="${cfg.style}" data-bleed="${cfg.bleedMm}">${card.title || ""}</g>`;
const mockRenderBack = (_slot, cfg, card) => `<g data-theme="${card?.theme || cfg.style}" data-pal="${card?.palette?.bg || "none"}" data-bleed="${cfg.bleedMm}"/>`;

// 1. CRC-32 standard check & binary ZIP builder
{
  const ascii = new TextEncoder().encode("123456789");
  assert.equal(crc32(ascii), 0xcbf43926);
  assert.equal(sanitizeZipSegment("In / Rainbows: Pt 1?"), "In_Rainbows_Pt_1");

  const bytes = buildZipUint8Array([
    { name: "ThemeA/front.txt", data: "hello card" },
    { name: "Customs/back.bin", data: new Uint8Array([1, 2, 3, 4]) }
  ]);
  const view = new DataView(bytes.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50); // Local file header signature
  assert.equal(view.getUint32(bytes.length - 22, true), 0x06054b50); // EOCD signature
  assert.equal(view.getUint16(bytes.length - 12, true), 2); // Total entries
}

// 2. PVC NTAG213 size & pixel math (0 mm exact vs 1.5 mm bleed)
{
  assert.deepEqual(SIZES.pvc_ntag213, [54, 85.6]);
  const exact = planCardZipEntries({
    cards: [{ title: "Track One", theme: "ocean" }],
    count: 1,
    cfg: { style: "cream" },
    layout: mockLayout,
    cardSize: "pvc_ntag213",
    orientation: "portrait",
    themes: MOCK_THEMES,
    bleedMm: 0,
    includeBacks: true,
    renderFront: mockRenderFront,
    renderBack: mockRenderBack
  });
  assert.equal(exact.pxW, 638);
  assert.equal(exact.pxH, 1011);

  const withBleed = planCardZipEntries({
    cards: [{ title: "Track One", theme: "ocean" }],
    count: 1,
    cfg: { style: "cream" },
    layout: mockLayout,
    cardSize: "pvc_ntag213",
    orientation: "portrait",
    themes: MOCK_THEMES,
    bleedMm: 1.5,
    includeBacks: true,
    renderFront: mockRenderFront,
    renderBack: mockRenderBack
  });
  assert.equal(withBleed.pxW, 673);
  assert.equal(withBleed.pxH, 1046);
  assert.match(withBleed.items[0].svg, /width="57\.00mm" height="88\.60mm"/);
}

// 3. Theme folder grouping + shared back deduplication + Customs folder separation
{
  const cards = [
    { title: "Blue in Green", theme: "ocean" },
    { title: "So What", theme: "ocean" },
    { title: "All Blues", theme: "sunset" },
    { title: "My Custom Card", theme: "ocean", palette: { bg: "#121212" } }
  ];
  const plan = planCardZipEntries({
    cards,
    count: cards.length,
    cfg: { style: "ocean" },
    layout: mockLayout,
    cardSize: "pvc_ntag213",
    orientation: "portrait",
    themes: MOCK_THEMES,
    bleedMm: 1.5,
    includeBacks: true,
    renderFront: mockRenderFront,
    renderBack: mockRenderBack
  });
  const paths = plan.items.map(it => it.path);
  assert.deepEqual(paths, [
    "Ocean/front_1_Blue_in_Green.png",
    "Ocean/ocean_common_back.png",
    "Ocean/front_2_So_What.png",
    "Sunset/front_3_All_Blues.png",
    "Sunset/sunset_common_back.png",
    "Customs/cust_4_My_Custom_Card.png",
    "Customs/cust_4_My_Custom_Card_back.png"
  ]);
}

console.log("ZIP export tests passed.");
