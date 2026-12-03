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
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: 125 }), { paperGsm: 150 });
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: 900 }), { paperGsm: 700 });
assert.deepEqual(normalizeBoxTemplateSettings({ paperGsm: "invalid" }), BOX_TEMPLATE_DEFAULTS);

assert.equal(estimateCardCaliperMm(100), 0.12);
assert.equal(estimateCardCaliperMm(700), 0.87);
assert.equal(estimateCardsInBox(18, 100), 141);
assert.equal(estimateCardsInBox(18, 700), 19);
assert.equal(estimateCardsInBox(0, 300), 0);

const ticket = getBoxTemplateDimensions("ticket", "landscape");
assert.equal(ticket.cardWidthMm, SIZES.ticket[0]);
assert.equal(ticket.cardHeightMm, SIZES.ticket[1]);
assert.equal(ticket.depthMm, 18);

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

for (const cardSize of Object.keys(SIZES)) {
  for (const orientation of ["landscape", "portrait"]) {
    const dimensions = getBoxTemplateDimensions(cardSize, orientation);
    assert.ok(dimensions.flatWidthMm <= dimensions.page.widthMm, `${cardSize} ${orientation} fits A4 width`);
    assert.ok(dimensions.flatHeightMm + 14 <= dimensions.page.heightMm, `${cardSize} ${orientation} fits A4 with scale check`);
  }
}

const generated = createBoxTemplatePages("tarot", "landscape", { paperGsm: 350 });
assert.equal(generated.pages.length, 2);
assert.equal(generated.capacity, estimateCardsInBox(18, 350));
assert.equal(generated.dimensions.page.orientation, "landscape");
assert.match(generated.pages[0], /data-name="box-template-outside"/);
assert.match(generated.pages[1], /data-name="box-template-inside"/);
for (const page of generated.pages) {
  assert.match(page, /width="297mm" height="210mm"/);
  assert.match(page, /class="cut"/);
  assert.match(page, /class="fold"/);
  assert.match(page, /50 mm scale check/);
}

console.log("box-template tests passed");
