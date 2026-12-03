import assert from "node:assert/strict";
import {
  BOX_TEMPLATE_DEFAULTS,
  createBoxTemplatePages,
  estimateCardCaliperMm,
  estimateCardsInBox,
  getBoxTemplateDimensions,
  normalizeBoxTemplateSettings
} from "../js/box-template.mjs";
import { SIZES } from "../js/card-sizes.mjs";

assert.deepEqual(normalizeBoxTemplateSettings(), BOX_TEMPLATE_DEFAULTS);
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: 125 }), { paperGsm: 150, targetCards: 48 });
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: 900 }), { paperGsm: 700, targetCards: 48 });
assert.deepEqual(normalizeBoxTemplateSettings({ targetCards: 52.3 }), { paperGsm: 300, targetCards: 52 });
assert.deepEqual(normalizeBoxTemplateSettings({ targetCards: 900 }), { paperGsm: 300, targetCards: 500 });
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: "invalid" }), BOX_TEMPLATE_DEFAULTS);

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

const tooLarge = createBoxTemplatePages("tarot", "landscape", { paperGsm: 700, targetCards: 100 });
assert.equal(tooLarge.pages.length, 0);
assert.ok(tooLarge.dimensions.maxCards < 100);

console.log("box-template tests passed");
