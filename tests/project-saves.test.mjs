import assert from "node:assert/strict";
import {
  createProjectSaveStore,
  extractSaveSummary,
  isValidSaveFilename,
  normalizeStoredPayload,
  slugifySaveName,
  sortSavesNewestFirst
} from "../js/project-saves.mjs";

// 1. Filename sanitization & path traversal protection
assert.equal(slugifySaveName("Indie Tour Set"), "indie-tour-set.json");
assert.equal(slugifySaveName("  My Jazz_Vol.2.json "), "my-jazz_vol.2.json");
assert.equal(slugifySaveName("../../etc/passwd"), "passwd.json");
assert.equal(slugifySaveName("   "), "untitled-sheet.json");

assert.equal(isValidSaveFilename("indie-tour.json"), true);
assert.equal(isValidSaveFilename("../indie-tour.json"), false);
assert.equal(isValidSaveFilename("sub/dir.json"), false);
assert.equal(isValidSaveFilename("bad.txt"), false);
assert.equal(isValidSaveFilename(""), false);

// 2. Metadata extraction & payload normalization
{
  const payload = normalizeStoredPayload(
    "Tour Set",
    { settings: { cardSize: "poker", cardOrientation: "portrait", style: "classic" }, cards: [{ name: "Metric" }, { name: "Phoenix" }] },
    "2026-11-29T10:00:00.000Z"
  );
  assert.equal(payload.version, 1);
  assert.equal(payload.name, "Tour Set");
  assert.equal(payload.savedAt, "2026-11-29T10:00:00.000Z");

  const summary = extractSaveSummary("tour-set.json", payload, "", 512);
  assert.deepEqual(summary, {
    file: "tour-set.json",
    name: "Tour Set",
    cardCount: 2,
    cardSize: "poker",
    cardOrientation: "portrait",
    style: "classic",
    updatedAt: "2026-11-29T10:00:00.000Z",
    bytes: 512
  });

  const sorted = sortSavesNewestFirst([
    { file: "older.json", updatedAt: "2026-11-28T10:00:00.000Z" },
    { file: "newer.json", updatedAt: "2026-11-29T10:00:00.000Z" }
  ]);
  assert.equal(sorted[0].file, "newer.json");
}

// 3. Python backend mode (/api/saves)
{
  const files = new Map();
  const mockFetch = async (url, init = {}) => {
    const method = (init.method || "GET").toUpperCase();
    if (url === "./api/saves" && method === "GET") {
      const saves = [];
      for (const [file, jsonText] of files.entries()) {
        saves.push(extractSaveSummary(file, JSON.parse(jsonText), "", jsonText.length));
      }
      return {
        ok: true,
        status: 200,
        headers: { get: name => (name.toLowerCase() === "content-type" ? "application/json; charset=utf-8" : null) },
        json: async () => ({ ok: true, backend: "python", saves })
      };
    }
    if (url === "./api/saves" && method === "POST") {
      const body = JSON.parse(init.body);
      const file = body.file || slugifySaveName(body.name);
      const text = JSON.stringify(body.payload, null, 2);
      files.set(file, text);
      return {
        ok: true,
        status: 200,
        headers: { get: () => "application/json" },
        json: async () => ({ ok: true, save: extractSaveSummary(file, body.payload, "", text.length) })
      };
    }
    if (url.startsWith("./api/saves/") && method === "GET") {
      const file = decodeURIComponent(url.slice("./api/saves/".length));
      if (!files.has(file)) return { ok: false, status: 404, text: async () => "" };
      return { ok: true, status: 200, text: async () => files.get(file) };
    }
    if (url.startsWith("./api/saves/") && method === "DELETE") {
      const file = decodeURIComponent(url.slice("./api/saves/".length));
      if (!files.has(file)) return { ok: false, status: 404, json: async () => ({ ok: false }) };
      files.delete(file);
      return { ok: true, status: 200, json: async () => ({ ok: true, file }) };
    }
    return { ok: false, status: 404, json: async () => ({ ok: false }) };
  };

  const store = createProjectSaveStore({ fetchImpl: mockFetch, indexedDBImpl: null, showDirectoryPickerImpl: null });
  const status = await store.detectBackend();
  assert.equal(status.mode, "python");
  assert.equal(status.pythonAvailable, true);

  const saved = await store.saveProject({
    name: "Metal Mix",
    payload: { settings: { cardSize: "ticket" }, cards: [{ name: "Gojira" }] }
  });
  assert.equal(saved.file, "metal-mix.json");

  const list = await store.listSaves();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "Metal Mix");

  const rawText = await store.readSaveText("metal-mix.json");
  assert.equal(JSON.parse(rawText).cards[0].name, "Gojira");

  await store.deleteSave("metal-mix.json");
  assert.equal((await store.listSaves()).length, 0);
}

// 4. Static GitHub Pages fallback -> File System Access API ("fs")
{
  const dirFiles = new Map();
  const mockDirHandle = {
    name: "MyCardSaves",
    queryPermission: async () => "granted",
    requestPermission: async () => "granted",
    async *entries() {
      for (const [name, content] of dirFiles.entries()) {
        yield [
          name,
          {
            kind: "file",
            getFile: async () => ({
              size: content.length,
              lastModified: 1700000000000,
              text: async () => content
            })
          }
        ];
      }
    },
    getFileHandle: async (file, opts = {}) => {
      if (!opts.create && !dirFiles.has(file)) throw new Error("Not found");
      return {
        getFile: async () => ({ text: async () => dirFiles.get(file) }),
        createWritable: async () => {
          let buf = "";
          return {
            write: async chunk => { buf += String(chunk); },
            close: async () => { dirFiles.set(file, buf); }
          };
        }
      };
    },
    removeEntry: async file => { dirFiles.delete(file); }
  };

  const static404Fetch = async () => ({ ok: false, status: 404, headers: { get: () => "text/html" } });
  const store = createProjectSaveStore({
    fetchImpl: static404Fetch,
    indexedDBImpl: null,
    showDirectoryPickerImpl: async () => mockDirHandle
  });

  const initialStatus = await store.detectBackend();
  assert.equal(initialStatus.pythonAvailable, false);
  assert.equal(initialStatus.fsSupported, true);
  assert.equal(initialStatus.mode, "idb");

  const pickedStatus = await store.pickFolder();
  assert.equal(pickedStatus.mode, "fs");
  assert.equal(pickedStatus.folderName, "MyCardSaves");

  await store.saveProject({
    name: "Folk Acoustic",
    payload: { settings: { cardSize: "visiting" }, cards: [{ name: "Fleet Foxes" }] }
  });
  assert.equal(dirFiles.has("folk-acoustic.json"), true);

  const fsSaves = await store.listSaves();
  assert.equal(fsSaves.length, 1);
  assert.equal(fsSaves[0].cardSize, "visiting");

  const loaded = JSON.parse(await store.readSaveText("folk-acoustic.json"));
  assert.equal(loaded.cards[0].name, "Fleet Foxes");

  await store.deleteSave("folk-acoustic.json");
  assert.equal(dirFiles.has("folk-acoustic.json"), false);

  await assert.rejects(() => store.readSaveText("../escape.json"), /Invalid save filename/);
}

console.log("project-saves tests passed");
