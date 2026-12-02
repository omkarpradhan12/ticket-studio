import assert from "node:assert/strict";
import { embedRemotePhotos, MAX_JSON_EXPORT_BYTES, serializeJsonWithinLimit } from "../js/remote-images.mjs";

const audioDbUrl = "https://r2.theaudiodb.com/images/artist.jpg";
const audioDbDataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

// Duplicate remote URLs are fetched once and embedded into each matching card.
{
  const payload = {
    settings: {},
    cards: [
      { name: "Radiohead", photo: audioDbUrl },
      { name: "Nirvana", photo: audioDbUrl }
    ]
  };
  const cards = [{ img: audioDbUrl }, { img: audioDbUrl }];
  let requestBody;
  const result = await embedRemotePhotos(payload, cards, 2, async (url, options) => {
    assert.equal(url, "./api/image-cache");
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ items: [{ url: audioDbUrl, dataUrl: audioDbDataUrl }] })
    };
  });

  assert.deepEqual(requestBody.urls, [audioDbUrl]);
  assert.equal(result.embeddedCount, 2);
  assert.equal(result.externalCount, 0);
  assert.equal(payload.cards[0].photo, audioDbDataUrl);
  assert.equal(payload.cards[1].photo, audioDbDataUrl);
  assert.equal(payload.cards[0].photoUrl, audioDbUrl);
}

// An unavailable server preserves external links and returns a user-visible warning.
{
  const payload = { settings: {}, cards: [{ name: "Radiohead", photo: audioDbUrl }] };
  const result = await embedRemotePhotos(payload, [{ img: audioDbUrl }], 1, async () => {
    throw new Error("Failed to fetch");
  });

  assert.equal(payload.cards[0].photo, audioDbUrl);
  assert.equal(result.embeddedCount, 0);
  assert.equal(result.externalCount, 1);
  assert.match(result.warnings[0], /could not be embedded/);
}

// Invalid server data is not trusted or substituted into the exported project.
{
  const payload = { settings: {}, cards: [{ name: "Radiohead", photo: audioDbUrl }] };
  const result = await embedRemotePhotos(payload, [{ img: audioDbUrl }], 1, async () => ({
    ok: true,
    json: async () => ({ items: [{ url: audioDbUrl, dataUrl: "data:image/svg+xml,<svg/>" }] })
  }));

  assert.equal(payload.cards[0].photo, audioDbUrl);
  assert.equal(result.embeddedCount, 0);
  assert.equal(result.externalCount, 1);
  assert.match(result.warnings[0], /approved image hosts/);
}

// Final serialized output stays within the approved 45 MiB budget.
{
  assert.equal(serializeJsonWithinLimit({ settings: {}, cards: [] }), '{\n  "settings": {},\n  "cards": []\n}');
  assert.throws(
    () => serializeJsonWithinLimit({ note: "x".repeat(MAX_JSON_EXPORT_BYTES) }),
    /45 MiB export limit/
  );
}

console.log("JSON remote image export tests passed.");
