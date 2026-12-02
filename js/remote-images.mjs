export const MAX_JSON_EXPORT_BYTES = 45 * 1024 * 1024;
const EMBEDDED_IMAGE_DATA_URL_RE = /^data:image\/(?:avif|gif|jpeg|png|webp);base64,[A-Za-z0-9+/]*={0,2}$/i;

function utf8ByteLength(value) {
  return new TextEncoder().encode(value).length;
}

export function serializeJsonWithinLimit(payload) {
  const json = JSON.stringify(payload, null, 2);
  if (utf8ByteLength(json) > MAX_JSON_EXPORT_BYTES) {
    throw new Error("JSON exceeds the 45 MiB export limit.");
  }
  return json;
}

export async function embedRemotePhotos(payload, cards, count, fetchImpl = (...args) => fetch(...args)) {
  const indexesByUrl = new Map();
  cards.slice(0, count).forEach((card, index) => {
    const url = typeof card?.img === "string" ? card.img : "";
    if (!/^https?:\/\//i.test(url)) return;
    if (!indexesByUrl.has(url)) indexesByUrl.set(url, []);
    indexesByUrl.get(url).push(index);
  });

  const remotePhotoCount = [...indexesByUrl.values()].reduce((total, indexes) => total + indexes.length, 0);
  const result = { embeddedCount: 0, externalCount: remotePhotoCount, warnings: [] };
  if (!remotePhotoCount) return result;

  const addWarning = warning => {
    if (warning && !result.warnings.includes(warning)) result.warnings.push(warning);
  };
  const initialJsonBytes = utf8ByteLength(JSON.stringify(payload, null, 2));
  if (initialJsonBytes >= MAX_JSON_EXPORT_BYTES) {
    addWarning("The JSON is already at the 45 MiB embedding limit; remote photos remain linked.");
    return result;
  }

  let response;
  try {
    response = await fetchImpl("./api/image-cache", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls: [...indexesByUrl.keys()] })
    });
    if (!response.ok) throw new Error(`Image service returned HTTP ${response.status}.`);
    response = await response.json();
  } catch (error) {
    addWarning(error instanceof Error
      ? `Remote photos could not be embedded (${error.message}).`
      : "Remote photos could not be embedded because the local image service is unavailable.");
    return result;
  }

  if (!Array.isArray(response?.items)) {
    addWarning("Remote photos could not be embedded because the image service returned an invalid response.");
    return result;
  }

  const itemByUrl = new Map(
    response.items
      .filter(item => item && typeof item.url === "string")
      .map(item => [item.url, item])
  );
  let projectedJsonBytes = initialJsonBytes;

  for (const [url, indexes] of indexesByUrl) {
    const item = itemByUrl.get(url);
    if (!item || typeof item.dataUrl !== "string" || !EMBEDDED_IMAGE_DATA_URL_RE.test(item.dataUrl)) {
      addWarning(item?.error || "Some remote photos were not available from approved image hosts.");
      continue;
    }

    for (const index of indexes) {
      const entry = payload.cards[index];
      if (!entry || typeof entry.photo !== "string") continue;
      const previousPhotoUrl = entry.photoUrl;
      const photoDelta = utf8ByteLength(JSON.stringify(item.dataUrl)) - utf8ByteLength(JSON.stringify(entry.photo));
      const sourceDelta = previousPhotoUrl === undefined
        ? 21 + utf8ByteLength(JSON.stringify(url))
        : utf8ByteLength(JSON.stringify(url)) - utf8ByteLength(JSON.stringify(previousPhotoUrl));
      const nextSize = projectedJsonBytes + photoDelta + sourceDelta;
      if (nextSize > MAX_JSON_EXPORT_BYTES) {
        addWarning("Some remote photos remain linked to keep the JSON below the 45 MiB export limit.");
        continue;
      }

      entry.photo = item.dataUrl;
      entry.photoUrl = url;
      projectedJsonBytes = nextSize;
      result.embeddedCount++;
      result.externalCount--;
    }
  }

  return result;
}
