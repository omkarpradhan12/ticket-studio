import assert from "node:assert/strict";
import {
  BOX_TEMPLATE_STAMP_MAX,
  BOX_TEMPLATE_STAMP_SCALE_MAX,
  BOX_TEMPLATE_STAMP_SCALE_MIN,
  BOX_TEMPLATE_DEFAULTS,
  clampBoxStampPosition,
  createBoxTemplatePages,
  estimateCardCaliperMm,
  estimateCardsInBox,
  getBoxTemplateDimensions,
  normalizeBoxTemplateSettings,
  sanitizeBoxTemplateStamps
} from "../js/box-template.mjs";
import { SIZES } from "../js/card-sizes.mjs";

assert.deepEqual(normalizeBoxTemplateSettings(), BOX_TEMPLATE_DEFAULTS);
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: 125 }), { ...BOX_TEMPLATE_DEFAULTS, paperGsm: 150 });
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: 900 }), { ...BOX_TEMPLATE_DEFAULTS, paperGsm: 700 });
assert.deepEqual(normalizeBoxTemplateSettings({ targetCards: 52.3 }), { ...BOX_TEMPLATE_DEFAULTS, targetCards: 52 });
assert.deepEqual(normalizeBoxTemplateSettings({ targetCards: 900 }), { ...BOX_TEMPLATE_DEFAULTS, targetCards: 500 });
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: "invalid" }), BOX_TEMPLATE_DEFAULTS);
assert.deepEqual(normalizeBoxTemplateSettings({ appearance: { frontColor: "bad", borderWidth: 9 } }).appearance, {
  ...BOX_TEMPLATE_DEFAULTS.appearance,
  borderWidth: 3
});
assert.deepEqual(
  normalizeBoxTemplateSettings({ appearance: { frontColor: "#123456", frontGradientColor: "#abcdef" } }).appearance.frontGradientStops,
  ["#123456", "#abcdef"]
);
assert.deepEqual(
  normalizeBoxTemplateSettings({
    appearance: {
      frontGradientStops: ["#112233", "#445566", "#778899"],
      frontGradientStopOffsets: [-10, 45, 200],
      backGradientStops: ["bad"]
    }
  }).appearance,
  {
    ...BOX_TEMPLATE_DEFAULTS.appearance,
    frontGradientStops: ["#112233", "#445566", "#778899"],
    frontGradientStopOffsets: [0, 45, 100]
  }
);
assert.equal(normalizeBoxTemplateSettings({ appearance: { useGradient: "false" } }).appearance.useGradient, false);
assert.equal(normalizeBoxTemplateSettings({ appearance: { gradientMode: "unknown", gradientSpread: 200 } }).appearance.gradientMode, "linear");
assert.equal(normalizeBoxTemplateSettings({ appearance: { gradientSpread: 200 } }).appearance.gradientSpread, 100);

const sanitizedBoxStamps = sanitizeBoxTemplateStamps(Array.from({ length: 15 }, (_, index) => ({
  id: `stamp-${index}`,
  text: `Stamp ${index}`,
  shape: "not-a-shape",
  fillMode: "inherit",
  scale: 180,
  x: 0.98,
  y: 0.02
})));
assert.equal(sanitizedBoxStamps.length, BOX_TEMPLATE_STAMP_MAX);
assert.equal(sanitizedBoxStamps[0].shape, "rect");
assert.equal(sanitizedBoxStamps[0].fillMode, "outline");
assert.equal(sanitizedBoxStamps[0].scale, 180);
assert.deepEqual([sanitizedBoxStamps[0].x, sanitizedBoxStamps[0].y], [0.9, 0.1]);

assert.deepEqual([BOX_TEMPLATE_STAMP_SCALE_MIN, BOX_TEMPLATE_STAMP_SCALE_MAX], [30, 300]);
assert.deepEqual(
  sanitizeBoxTemplateStamps([{ scale: 29 }, { scale: 300 }, { scale: 301 }]).map(stamp => stamp.scale),
  [30, 300, 300]
);
assert.deepEqual(clampBoxStampPosition(0.25, 0.75, 300, 66, 92.3), { x: 0.5, y: 0.5 });

assert.equal(estimateCardCaliperMm(100), 0.12);
assert.equal(estimateCardCaliperMm(700), 0.87);
assert.equal(estimateCardsInBox(18, 100), 141);
assert.equal(estimateCardsInBox(18, 700), 19);
assert.equal(estimateCardsInBox(0, 300), 0);

const ticket = getBoxTemplateDimensions("ticket", "landscape");
assert.equal(ticket.cardWidthMm, SIZES.ticket[0]);
assert.equal(ticket.cardHeightMm, SIZES.ticket[1]);
assert.ok(Math.abs(ticket.depthMm - 17.8) < 0.001);
assert.equal(ticket.pageCount, 1);
assert.equal(ticket.page.orientation, "portrait");

const visitingLandscape = getBoxTemplateDimensions("vc_eu", "landscape");
const visitingPortrait = getBoxTemplateDimensions("vc_eu", "portrait");
assert.deepEqual(
  [visitingLandscape.cardWidthMm, visitingLandscape.cardHeightMm],
  [85, 55]
);
assert.deepEqual(
  [visitingPortrait.cardWidthMm, visitingPortrait.cardHeightMm],
  [55, 85]
);

const wideVisitingBox = createBoxTemplatePages("vc_90", "landscape", { paperGsm: 300, targetCards: 49 });
assert.equal(wideVisitingBox.pages.length, 1);
assert.match(wideVisitingBox.pages[0], /A \d+(?:\.\d+)? 7 0 0 0 \d+(?:\.\d+)?/);

for (const cardSize of Object.keys(SIZES)) {
  for (const orientation of ["landscape", "portrait"]) {
    const dimensions = getBoxTemplateDimensions(cardSize, orientation);
    assert.ok(dimensions.pageCount === 1 || dimensions.pageCount === 2, `${cardSize} ${orientation} fits at most two pages`);
    if (dimensions.pageCount === 2) {
      assert.ok(dimensions.frontSectionWidthMm <= 210, `${cardSize} ${orientation} front section fits A4 width`);
      assert.ok(dimensions.backSectionWidthMm <= 210, `${cardSize} ${orientation} back section fits A4 width`);
      assert.ok(dimensions.flatHeightMm + 24 <= 297, `${cardSize} ${orientation} split sections fit A4 height`);
    } else {
      assert.ok(dimensions.flatWidthMm <= dimensions.page.widthMm, `${cardSize} ${orientation} fits A4 width`);
      assert.ok(dimensions.flatHeightMm + 24 <= dimensions.page.heightMm, `${cardSize} ${orientation} fits A4 height`);
    }
  }
}

const smallDeck = createBoxTemplatePages("mini", "landscape", { paperGsm: 300, targetCards: 78 });
assert.equal(smallDeck.pages.length, 1);
assert.ok(smallDeck.dimensions.depthMm > 18);
assert.equal(smallDeck.capacity, 78);

const decorated = createBoxTemplatePages("mini", "landscape", {
  paperGsm: 300,
  targetCards: 48,
  appearance: {
    useGradient: true,
    frontColor: "#123456",
    frontGradientColor: "#abcdef",
    backColor: "#234567",
    backGradientColor: "#fedcba",
    gradientMode: "linear",
    gradientAngle: 135,
    gradientSpread: 32,
    borderColor: "#112233",
    borderWidth: 1.5,
    stampColor: "#654321",
    stamps: [{ id: "vip", text: "VIP", shape: "seal", fillMode: "tinted", autoColor: true, scale: 65, x: 0.5, y: 0.5 }]
  }
});
assert.equal(decorated.pages.length, 1);
assert.match(decorated.pages[0], /id="bggbox-single-front-gradient"/);
assert.match(decorated.pages[0], /id="bggbox-single-back-gradient"/);
assert.match(decorated.pages[0], /style="fill:url\(#bggbox-single-front-gradient\);stroke:#112233;stroke-width:1\.5"/);
assert.match(decorated.pages[0], /style="fill:url\(#bggbox-single-back-gradient\);stroke:#112233;stroke-width:1\.5"/);
assert.match(decorated.pages[0], /id="box-stamp-single-front-0"/);
assert.match(decorated.pages[0], /id="box-stamp-single-back-0"/);
assert.match(decorated.pages[0], /x1="-?\d+\.\d" y1="-?\d+\.\d" x2="-?\d+\.\d" y2="-?\d+\.\d"/);
assert.match(decorated.pages[0], /stroke="#654321"/);
assert.doesNotMatch(decorated.pages[0], /Front panel \(|Back panel \(|Side \(/);
assert.match(decorated.pages[0], /Top lid/);

for (const [mode, pattern] of [
  ["linear", /<linearGradient id="bggbox-single-front-gradient"/],
  ["radial", /<radialGradient id="bggbox-single-front-gradient"/],
  ["diagonal", /<linearGradient id="bggbox-single-front-gradient"/],
  ["wave", /clipPath id="box-single-front-wave-clip"/],
  ["top", /<linearGradient id="bggbox-single-front-gradient"/],
  ["bottom", /<linearGradient id="bggbox-single-front-gradient"/]
]) {
  const gradient = createBoxTemplatePages("mini", "landscape", {
    appearance: { useGradient: true, gradientMode: mode, gradientSpread: 74 }
  });
  assert.match(gradient.pages[0], pattern, `${mode} gradient renders`);
  assert.match(gradient.pages[0], /gradientUnits="userSpaceOnUse"/);
}

const interactiveStamps = createBoxTemplatePages("mini", "landscape", {
  appearance: { stamps: [{ id: "drag", text: "Drag me", shape: "seal" }] }
}, { interactive: true });
assert.match(interactiveStamps.pages[0], /class="box-stamp-hit"/);
assert.match(interactiveStamps.pages[0], /class="box-stamp-rot-hit"/);

const solidPanels = createBoxTemplatePages("mini", "landscape", {
  appearance: {
    frontColor: "#123456",
    backColor: "#abcdef",
    borderColor: "#112233",
    borderWidth: 0.8
  }
});
assert.match(solidPanels.pages[0], /style="fill:#123456;stroke:#112233;stroke-width:0\.8"/);
assert.match(solidPanels.pages[0], /style="fill:#abcdef;stroke:#112233;stroke-width:0\.8"/);
assert.match(solidPanels.pages[0], /class="panel side-panel" x="12" y="\d+(?:\.\d+)?" width="\d+(?:\.\d+)?" height="\d+(?:\.\d+)?" style="fill:#123456;stroke:#112233;stroke-width:0\.8"/);
assert.match(solidPanels.pages[0], /class="panel side-panel" x="\d+(?:\.\d+)?" y="\d+(?:\.\d+)?" width="\d+(?:\.\d+)?" height="\d+(?:\.\d+)?" style="fill:#abcdef;stroke:#112233;stroke-width:0\.8"/);

const independentGradients = createBoxTemplatePages("mini", "landscape", {
  appearance: {
    useGradient: true,
    frontGradientStops: ["#110000", "#220000", "#330000"],
    frontGradientStopOffsets: [0, 35, 100],
    backGradientStops: ["#001100", "#002200", "#003300", "#004400"],
    backGradientStopOffsets: [0, 25, 70, 100]
  }
});
assert.match(independentGradients.pages[0], /<linearGradient id="bggbox-single-front-gradient"[^>]*gradientTransform="translate\(\d+(?:\.\d+)? \d+(?:\.\d+)?\)"[^>]*><stop offset="0\.00" stop-color="#110000"\/><stop offset="0\.35" stop-color="#220000"\/><stop offset="1\.00" stop-color="#330000"\/><\/linearGradient>/);
assert.match(independentGradients.pages[0], /<linearGradient id="bggbox-single-back-gradient"[^>]*><stop offset="0\.00" stop-color="#001100"\/><stop offset="0\.25" stop-color="#002200"\/><stop offset="0\.70" stop-color="#003300"\/><stop offset="1\.00" stop-color="#004400"\/><\/linearGradient>/);
assert.match(independentGradients.pages[0], /id="bggbox-single-front-side-gradient"/);
assert.match(independentGradients.pages[0], /id="bggbox-single-back-side-gradient"/);

const plainBox = createBoxTemplatePages("mini", "landscape");
assert.match(plainBox.pages[0], /Front panel \(/);
assert.match(plainBox.pages[0], /Back panel \(/);
assert.match(plainBox.pages[0], /Side \(/);
assert.doesNotMatch(plainBox.pages[0], /class="panel side-panel"/);

const generated = createBoxTemplatePages("tarot", "landscape", { paperGsm: 300, targetCards: 78 });
assert.equal(generated.pages.length, 2);
assert.equal(generated.capacity, 78);
assert.equal(generated.dimensions.page.orientation, "portrait");
assert.match(generated.pages[0], /data-name="box-template-front"/);
assert.match(generated.pages[0], /Join to glue tab on back section/);
assert.match(generated.pages[1], /data-name="box-template-back"/);
assert.match(generated.pages[1], /Glue tab/);
for (const page of generated.pages) {
  assert.match(page, /width="210mm" height="297mm"/);
  assert.match(page, /class="cut"/);
  assert.match(page, /class="fold"/);
  assert.match(page, /50 mm scale check/);
}

const splitDecorated = createBoxTemplatePages("tarot", "landscape", {
  paperGsm: 300,
  targetCards: 78,
  appearance: { stamps: [{ id: "shared", text: "VIP", shape: "seal" }] }
});
assert.doesNotMatch(splitDecorated.pages[0], /box-stamp-hit/);
assert.match(splitDecorated.pages[0], /id="box-stamp-front-front-0"/);
assert.match(splitDecorated.pages[0], /id="box-stamp-front-back-0"/);
assert.match(splitDecorated.pages[1], /id="box-stamp-back-front-0"/);
assert.match(splitDecorated.pages[1], /id="box-stamp-back-back-0"/);

const tooLarge = createBoxTemplatePages("tarot", "landscape", { paperGsm: 700, targetCards: 100 });
assert.equal(tooLarge.pages.length, 0);
assert.ok(tooLarge.dimensions.maxCards < 100);

const plain = createBoxTemplatePages("ticket", "landscape");
assert.doesNotMatch(plain.pages[0], /<linearGradient/);
assert.doesNotMatch(plain.pages[0], /box-stamp-/);
assert.match(plain.pages[0], /<rect class="panel" x="29\.8" y="32\.8" width="65\.97" height="92\.31"\/>/);
assert.ok(plain.pages[0].includes(
  '<rect class="panel" x="29.8" y="32.8" width="65.97" height="92.31"/>\n' +
  '    <rect class="panel" x="113.57" y="32.8" width="65.97" height="92.31"/>\n' +
  '    <line class="fold"'
));

console.log("box-template tests passed");
