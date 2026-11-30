/**
 * Hybrid Save Library storage for Ticket Studio.
 *
 * Supports three transparent storage backends behind one API:
 * - "python": Local `saves/*.json` repository exposed by `serve.py` (`/api/saves`).
 * - "fs": Browser File System Access API (`window.showDirectoryPicker`) for GitHub Pages / static hosting.
 * - "idb": Browser IndexedDB fallback when static hosting is used without a linked folder.
 */

const DB_NAME = "ticket-studio-saves";
const DB_VERSION = 1;
const STORE_HANDLES = "handles";
const STORE_PROJECTS = "projects";
const SAFE_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}\.json$/;

export function slugifySaveName(rawName) {
  const base = String(rawName || "")
    .trim()
    .split(/[\\/]/)
    .pop() || "";
  const withoutExt = base.toLowerCase().endsWith(".json") ? base.slice(0, -5) : base;
  let slug = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[._-]+|[._-]+$/g, "");
  if (!slug) slug = "untitled-sheet";
  slug = slug.slice(0, 110).replace(/^[._-]+|[._-]+$/g, "") || "untitled-sheet";
  const filename = `${slug}.json`;
  return SAFE_FILENAME_RE.test(filename) ? filename : "untitled-sheet.json";
}

export function isValidSaveFilename(file) {
  const value = String(file || "").trim();
  return Boolean(value && !value.includes("/") && !value.includes("\\") && !value.includes("..") && SAFE_FILENAME_RE.test(value));
}

export function extractSaveSummary(file, data, fallbackUpdatedAt = "", byteSize = 0) {
  const safeFile = isValidSaveFilename(file) ? file : slugifySaveName(file);
  const fallbackName = safeFile.replace(/\.json$/i, "").replace(/-/g, " ");
  if (Array.isArray(data)) {
    return {
      file: safeFile,
      name: fallbackName,
      cardCount: data.length,
      cardSize: "",
      cardOrientation: "",
      style: "",
      updatedAt: fallbackUpdatedAt,
      bytes: byteSize
    };
  }
  if (data && typeof data === "object") {
    const cards = Array.isArray(data.cards) ? data.cards : [];
    const settings = data.settings && typeof data.settings === "object" ? data.settings : {};
    const name = typeof data.name === "string" && data.name.trim() ? data.name.trim() : fallbackName;
    const updatedAt = typeof data.savedAt === "string" && data.savedAt.trim() ? data.savedAt.trim() : fallbackUpdatedAt;
    return {
      file: safeFile,
      name,
      cardCount: cards.length,
      cardSize: String(settings.cardSize || ""),
      cardOrientation: String(settings.cardOrientation || ""),
      style: String(settings.style || ""),
      updatedAt,
      bytes: byteSize
    };
  }
  return null;
}

export function normalizeStoredPayload(name, payload, nowIso = new Date().toISOString()) {
  const cleanName = String(name || "").trim();
  if (Array.isArray(payload)) {
    return {
      version: 1,
      name: cleanName || "Untitled sheet",
      savedAt: nowIso,
      cards: payload
    };
  }
  const base = payload && typeof payload === "object" ? { ...payload } : {};
  if (cleanName) base.name = cleanName;
  base.savedAt = nowIso;
  if (base.version === undefined) base.version = 1;
  return base;
}

export function sortSavesNewestFirst(saves) {
  return [...(Array.isArray(saves) ? saves : [])].sort((a, b) => {
    const tA = String(a?.updatedAt || "");
    const tB = String(b?.updatedAt || "");
    if (tA !== tB) return tB.localeCompare(tA);
    return String(a?.file || "").localeCompare(String(b?.file || ""));
  });
}

function utf8ByteLength(text) {
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text).length;
  if (typeof Blob !== "undefined") return new Blob([text]).size;
  return String(text).length;
}

function openSavesDb(indexedDBImpl) {
  return new Promise((resolve, reject) => {
    if (!indexedDBImpl) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDBImpl.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) db.createObjectStore(STORE_HANDLES, { keyPath: "id" });
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) db.createObjectStore(STORE_PROJECTS, { keyPath: "file" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Could not open save database"));
  });
}

async function idbGet(indexedDBImpl, storeName, key) {
  try {
    const db = await openSavesDb(indexedDBImpl);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbPut(indexedDBImpl, storeName, value) {
  const db = await openSavesDb(indexedDBImpl);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(indexedDBImpl, storeName, key) {
  const db = await openSavesDb(indexedDBImpl);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGetAll(indexedDBImpl, storeName) {
  try {
    const db = await openSavesDb(indexedDBImpl);
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export function createProjectSaveStore({
  fetchImpl = typeof fetch === "function" ? fetch.bind(globalThis) : null,
  indexedDBImpl = typeof indexedDB !== "undefined" ? indexedDB : null,
  showDirectoryPickerImpl = typeof window !== "undefined" && typeof window.showDirectoryPicker === "function"
    ? window.showDirectoryPicker.bind(window)
    : null
} = {}) {
  const state = {
    mode: "idb", // "python" | "fs" | "fs-needs-permission" | "idb"
    pythonAvailable: false,
    fsSupported: Boolean(showDirectoryPickerImpl),
    dirHandle: null,
    folderName: ""
  };

  async function probePythonBackend() {
    if (!fetchImpl) return null;
    try {
      const res = await fetchImpl("./api/saves", { cache: "no-store" });
      if (!res.ok) return null;
      const contentType = res.headers?.get?.("content-type") || "";
      if (!contentType.includes("application/json")) return null;
      const data = await res.json();
      if (data && data.ok === true && Array.isArray(data.saves)) {
        return data;
      }
    } catch {
      // Static server or offline host — fall through to browser backends.
    }
    return null;
  }

  async function restoreFolderHandle() {
    if (!state.fsSupported) return null;
    const saved = await idbGet(indexedDBImpl, STORE_HANDLES, "directory");
    const handle = saved?.handle || null;
    if (!handle) return null;
    state.dirHandle = handle;
    state.folderName = handle.name || "Linked folder";
    return handle;
  }

  async function checkFolderPermission(handle, request = false) {
    if (!handle) return "denied";
    try {
      const perm = typeof handle.queryPermission === "function"
        ? await handle.queryPermission({ mode: "readwrite" })
        : "granted";
      if (perm === "granted") return "granted";
      if (request && typeof handle.requestPermission === "function") {
        return await handle.requestPermission({ mode: "readwrite" });
      }
      return perm;
    } catch {
      return "denied";
    }
  }

  async function detectBackend({ preferFolder = false } = {}) {
    const pyData = await probePythonBackend();
    state.pythonAvailable = Boolean(pyData);

    const handle = state.dirHandle || await restoreFolderHandle();
    if (handle && (!state.pythonAvailable || preferFolder)) {
      const perm = await checkFolderPermission(handle, false);
      if (perm === "granted") {
        state.mode = "fs";
        return getStatus();
      }
      if (!state.pythonAvailable) {
        state.mode = "fs-needs-permission";
        return getStatus();
      }
    }

    if (state.pythonAvailable && !preferFolder) {
      state.mode = "python";
      return getStatus();
    }

    state.mode = "idb";
    return getStatus();
  }

  function getStatus() {
    return {
      mode: state.mode,
      pythonAvailable: state.pythonAvailable,
      fsSupported: state.fsSupported,
      folderName: state.folderName,
      hasSavedFolderHandle: Boolean(state.dirHandle)
    };
  }

  async function pickFolder() {
    if (!showDirectoryPickerImpl) {
      throw new Error("Folder access requires a Chromium browser (Chrome, Edge, or Brave).");
    }
    const handle = await showDirectoryPickerImpl({ id: "ticket-studio-saves", mode: "readwrite" });
    const perm = await checkFolderPermission(handle, true);
    if (perm !== "granted") {
      throw new Error("Permission to read and write the chosen folder was denied.");
    }
    state.dirHandle = handle;
    state.folderName = handle.name || "Linked folder";
    state.mode = "fs";
    if (indexedDBImpl) {
      await idbPut(indexedDBImpl, STORE_HANDLES, { id: "directory", handle });
    }
    return getStatus();
  }

  async function reconnectFolder() {
    const handle = state.dirHandle || await restoreFolderHandle();
    if (!handle) return pickFolder();
    const perm = await checkFolderPermission(handle, true);
    if (perm !== "granted") {
      throw new Error("Folder permission was not granted.");
    }
    state.mode = "fs";
    return getStatus();
  }

  async function disconnectFolder() {
    state.dirHandle = null;
    state.folderName = "";
    if (indexedDBImpl) {
      await idbDelete(indexedDBImpl, STORE_HANDLES, "directory");
    }
    return detectBackend({ preferFolder: false });
  }

  async function listSaves() {
    if (state.mode === "python") {
      const pyData = await probePythonBackend();
      if (pyData) return sortSavesNewestFirst(pyData.saves);
      await detectBackend();
    }

    if (state.mode === "fs" && state.dirHandle) {
      const saves = [];
      for await (const [name, entry] of state.dirHandle.entries()) {
        if (entry.kind !== "file" || !isValidSaveFilename(name)) continue;
        try {
          const fileObj = await entry.getFile();
          const text = await fileObj.text();
          const parsed = JSON.parse(text);
          const fallbackUpdatedAt = fileObj.lastModified ? new Date(fileObj.lastModified).toISOString() : "";
          const summary = extractSaveSummary(name, parsed, fallbackUpdatedAt, fileObj.size);
          if (summary) saves.push(summary);
        } catch {
          // Ignore malformed JSON files in user-picked directory.
        }
      }
      return sortSavesNewestFirst(saves);
    }

    const records = await idbGetAll(indexedDBImpl, STORE_PROJECTS);
    return sortSavesNewestFirst(records.map(r => ({
      file: r.file,
      name: r.name,
      cardCount: Number(r.cardCount) || 0,
      cardSize: String(r.cardSize || ""),
      cardOrientation: String(r.cardOrientation || ""),
      style: String(r.style || ""),
      updatedAt: String(r.updatedAt || ""),
      bytes: Number(r.bytes) || 0
    })));
  }

  async function saveProject({ name, file, payload }) {
    const cleanName = String(name || "").trim();
    const targetFile = isValidSaveFilename(file) ? file : slugifySaveName(cleanName || "untitled-sheet");
    const nowIso = new Date().toISOString();
    const normalized = normalizeStoredPayload(cleanName || targetFile.replace(/\.json$/i, "").replace(/-/g, " "), payload, nowIso);

    if (state.mode === "python") {
      const res = await fetchImpl("./api/saves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: normalized.name, file: targetFile, payload: normalized })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `Save failed (${res.status})`);
      }
      return data.save;
    }

    const jsonText = JSON.stringify(normalized, null, 2);
    const byteSize = utf8ByteLength(jsonText);
    if (state.mode === "fs" && state.dirHandle) {
      const perm = await checkFolderPermission(state.dirHandle, true);
      if (perm !== "granted") {
        throw new Error("Folder write permission denied.");
      }
      const fh = await state.dirHandle.getFileHandle(targetFile, { create: true });
      const writable = await fh.createWritable();
      await writable.write(jsonText);
      await writable.close();
      return extractSaveSummary(targetFile, normalized, nowIso, byteSize);
    }

    const summary = extractSaveSummary(targetFile, normalized, nowIso, byteSize);
    await idbPut(indexedDBImpl, STORE_PROJECTS, { ...summary, jsonText });
    return summary;
  }

  async function readSaveText(file) {
    if (!isValidSaveFilename(file)) {
      throw new Error("Invalid save filename.");
    }

    if (state.mode === "python") {
      const res = await fetchImpl(`./api/saves/${encodeURIComponent(file)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Could not load ${file} (${res.status})`);
      return await res.text();
    }

    if (state.mode === "fs" && state.dirHandle) {
      const perm = await checkFolderPermission(state.dirHandle, true);
      if (perm !== "granted") throw new Error("Folder read permission denied.");
      const fh = await state.dirHandle.getFileHandle(file);
      const f = await fh.getFile();
      return await f.text();
    }

    const record = await idbGet(indexedDBImpl, STORE_PROJECTS, file);
    if (!record || typeof record.jsonText !== "string") {
      throw new Error(`Saved project "${file}" was not found.`);
    }
    return record.jsonText;
  }

  async function deleteSave(file) {
    if (!isValidSaveFilename(file)) {
      throw new Error("Invalid save filename.");
    }

    if (state.mode === "python") {
      const res = await fetchImpl(`./api/saves/${encodeURIComponent(file)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `Delete failed (${res.status})`);
      }
      return true;
    }

    if (state.mode === "fs" && state.dirHandle) {
      const perm = await checkFolderPermission(state.dirHandle, true);
      if (perm !== "granted") throw new Error("Folder delete permission denied.");
      await state.dirHandle.removeEntry(file);
      return true;
    }

    await idbDelete(indexedDBImpl, STORE_PROJECTS, file);
    return true;
  }

  return {
    detectBackend,
    getStatus,
    pickFolder,
    reconnectFolder,
    disconnectFolder,
    listSaves,
    saveProject,
    readSaveText,
    deleteSave
  };
}
