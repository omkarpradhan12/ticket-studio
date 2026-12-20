import { bindTapTooltips, hydrateIcons } from "./icons.mjs?v=phase12c-fix3";
import { ANGLE_MODES, TURNTABLE_MODELS, createSpinCrate3DController } from "./spincrate-3d.mjs?v=phase12c-fix3";
import { MAX_CARDS_LIMIT } from "./card-styles.mjs?v=phase12c-fix3";
import { processImageUrl } from "./image-utils.js?v=phase12c-fix3";
import { DEFAULT_CARDS, loadSession, persistSession } from "./storage.js?v=phase12c-fix3";
import {
  VINYL_COLORS,
  buildMirrorQueries,
  buildYouTubeLinks,
  buildYouTubeMirrorSearchUrl,
  buildYouTubePlaylistUrl,
  computeVinylGrooveProgress,
  extractSavedBoardCards,
  extractStoredBandNames,
  filterSelectedBands,
  filterVinylRecords,
  formatPlaybackTime,
  getActiveVinylTrack,
  getAdjacentRecord,
  groupVinylRecords,
  normalizeVinylRecord,
  normalizeVinylTrack,
  parseItunesSongs,
  parseYouTubePlaylistId,
  parseYouTubeVideoId,
  pickMirrorCandidate,
  sanitizeCoverUrl,
  shuffleArrayCopy
} from "./spincrate-utils.mjs?v=phase12c-fix3";

const $ = id => document.getElementById(id);
const STORAGE_KEY = "ticketStudioSpinCrateV1";

const STARTER_VINYLS = [
  {
    url: "https://music.youtube.com/watch?v=jfKfPfyJRdk",
    title: "lofi hip hop radio - beats to relax/study to",
    artist: "Lofi Girl",
    genre: "Lofi Beats",
    vinylColor: "cobalt",
    pressingCode: "LOFI-01"
  },
  {
    url: "https://music.youtube.com/watch?v=5qap5aO4i9A",
    title: "Midnight Groove Tape",
    artist: "Chillhop Sessions",
    genre: "Chillhop",
    vinylColor: "ruby",
    pressingCode: "JAZZ-02"
  },
  {
    url: "https://music.youtube.com/watch?v=7NOSDKb0HlU",
    title: "Late Night Study Vinyl",
    artist: "Chillhop Music",
    genre: "Lofi Study",
    vinylColor: "obsidian",
    pressingCode: "CHIL-03"
  },
  {
    url: "https://music.youtube.com/watch?v=rUxyKA_-grg",
    title: "Warm Tape Glow",
    artist: "Lofi Girl Sleep",
    genre: "Ambient Lofi",
    vinylColor: "ember",
    pressingCode: "WARM-04"
  },
  {
    url: "https://music.youtube.com/watch?v=dQw4w9WgXcQ",
    title: "Never Gonna Give You Up",
    artist: "Rick Astley",
    genre: "Synthpop",
    vinylColor: "gold",
    pressingCode: "RA-87"
  },
  {
    url: "https://music.youtube.com/watch?v=4xDzrJKXOOY",
    title: "synthwave radio - chill synth / retro beats",
    artist: "Lofi Girl Synth",
    genre: "Synthwave",
    vinylColor: "splatter",
    pressingCode: "SYN-06"
  }
];

const crateState = {
  layout: "rack", // "rack" | "wall"
  statusFilter: "all", // "all" | "sealed" | "unsealed"
  groupBy: "none", // "none" | "artist" | "genre"
  deckModel: "heritage", // "heritage" | "silhouette" | "glyph"
  angleMode: "elevated", // "elevated" | "front" | "top"
  lidOpen: false,
  peekCovers: false,
  rpm: 33,
  volume: 82,
  muted: false,
  autoNext: true,
  hideSealedInModal: false,
  currentRecordId: "",
  deselectedBands: [],
  records: []
};

let dragState = null;
let deck3d = null;
let audioCtx = null;
let audioAnalyser = null;
let audioSourceNode = null;
let audioBins = null;
let meterRaf = 0;
let boardSearchQuery = "";
let manageSearchQuery = "";
let activeModalTab = "tracks";
let undoState = null;
let storedBandPool = [];
let isDealingBands = false;
const autoMirrorAttempts = new Map();
const prefetchedVideoIds = new Set();
let selectedRecordId = "";
let activeLoadSeq = 0;
let resolvedDurationHint = 0;
let isPlaying = false;
let isSeeking = false;
let pendingFormTracks = [];
let pendingFormPlaylistId = "";

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function safeSetPointerCapture(el, pointerId) {
  try {
    el?.setPointerCapture?.(pointerId);
  } catch {
    // Ignore NotFoundError for synthetic or already-ended pointer events.
  }
}

function buildFallbackCoverDataUri(rec) {
  const c = VINYL_COLORS[rec?.vinylColor] || VINYL_COLORS.obsidian;
  const initials = String(rec?.pressingCode || rec?.title || "LP").slice(0, 6);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c.mid}"/><stop offset="100%" stop-color="${c.rim}"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><circle cx="120" cy="120" r="88" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2"/><circle cx="120" cy="120" r="62" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/><circle cx="120" cy="120" r="28" fill="rgba(16,12,10,0.45)" stroke="rgba(255,255,255,0.3)" stroke-width="2"/><text x="120" y="126" text-anchor="middle" fill="#fff" font-family="monospace" font-weight="700" font-size="16">${escapeHtml(initials)}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function applyCoverImage(imgEl, rec) {
  if (!imgEl || !rec) return;
  const fallback = buildFallbackCoverDataUri(rec);
  imgEl.onerror = () => {
    if (imgEl.dataset.fallbackApplied === "1") return;
    imgEl.dataset.fallbackApplied = "1";
    imgEl.src = fallback;
  };
  imgEl.dataset.fallbackApplied = "";
  imgEl.src = rec.coverUrl || fallback;
}

function saveCrateState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      layout: crateState.layout,
      statusFilter: crateState.statusFilter,
      groupBy: crateState.groupBy,
      deckModel: crateState.deckModel,
      angleMode: crateState.angleMode,
      lidOpen: crateState.lidOpen,
      peekCovers: crateState.peekCovers,
      rpm: crateState.rpm,
      volume: crateState.volume,
      muted: crateState.muted,
      autoNext: crateState.autoNext,
      hideSealedInModal: crateState.hideSealedInModal,
      currentRecordId: crateState.currentRecordId,
      deselectedBands: crateState.deselectedBands,
      records: crateState.records
    }));
  } catch {
    // Ignore storage quota errors
  }
}

function loadCrateState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (raw && typeof raw === "object") {
      if (raw.layout === "wall" || raw.layout === "rack") crateState.layout = raw.layout;
      if (["all", "sealed", "unsealed"].includes(raw.statusFilter)) crateState.statusFilter = raw.statusFilter;
      if (["none", "artist", "genre"].includes(raw.groupBy)) crateState.groupBy = raw.groupBy;
      if (raw.deckModel === "glyph") {
        crateState.deckModel = "prism";
      } else if (TURNTABLE_MODELS[raw.deckModel]) {
        crateState.deckModel = raw.deckModel;
      }
      if (ANGLE_MODES[raw.angleMode]) crateState.angleMode = raw.angleMode;
      if (raw.lidOpen !== undefined) crateState.lidOpen = Boolean(raw.lidOpen);
      if (raw.peekCovers !== undefined) crateState.peekCovers = Boolean(raw.peekCovers);
      if (raw.rpm === 45 || raw.rpm === 33) crateState.rpm = raw.rpm;
      if (Number.isFinite(raw.volume)) crateState.volume = Math.max(0, Math.min(100, Number(raw.volume)));
      if (raw.muted !== undefined) crateState.muted = Boolean(raw.muted);
      if (raw.autoNext !== undefined) crateState.autoNext = Boolean(raw.autoNext);
      if (raw.hideSealedInModal !== undefined) crateState.hideSealedInModal = Boolean(raw.hideSealedInModal);
      if (typeof raw.currentRecordId === "string") crateState.currentRecordId = raw.currentRecordId;
      if (Array.isArray(raw.deselectedBands)) {
        crateState.deselectedBands = raw.deselectedBands.map(b => String(b || "").trim()).filter(Boolean);
      }
      if (Array.isArray(raw.records)) {
        crateState.records = raw.records.map((r, i) => normalizeVinylRecord(r, i));
        return;
      }
    }
  } catch {
    // Fallback to starter seed
  }
  crateState.records = shuffleArrayCopy(STARTER_VINYLS.map((r, i) => normalizeVinylRecord(r, i)));
}

function updateCountsHeader() {
  const total = crateState.records.length;
  const revealed = crateState.records.filter(r => r.revealed).length;
  const allRevealed = total === 0 || revealed === total;
  if ($("sc-crate-count")) {
    $("sc-crate-count").textContent = `${total} vinyl${total === 1 ? "" : "s"} · ${revealed} revealed`;
  }
  if ($("sc-list-count")) {
    $("sc-list-count").textContent = `Crate Records (${total})`;
  }
  if ($("sc-mtab-tracks")) {
    $("sc-mtab-tracks").textContent = `Crate Tracks (${total})`;
  }
  if ($("sc-unseal-all-btn")) $("sc-unseal-all-btn").disabled = allRevealed;
  if ($("sc-modal-unseal-btn")) $("sc-modal-unseal-btn").disabled = allRevealed;
  if ($("sc-reseal-btn")) $("sc-reseal-btn").disabled = total === 0;
  if ($("sc-modal-reseal-btn")) $("sc-modal-reseal-btn").disabled = total === 0;
  if ($("sc-clear-crate-btn")) $("sc-clear-crate-btn").disabled = total === 0;
}

function syncToolbarUi() {
  const pane = $("sc-collection-pane");
  if (pane) pane.dataset.mode = crateState.layout;

  document.querySelectorAll("[data-sc-mode]").forEach(btn => {
    const active = btn.dataset.scMode === crateState.layout;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  if ($("sc-status-filter")) $("sc-status-filter").value = crateState.statusFilter;
  if ($("sc-group-by")) $("sc-group-by").value = crateState.groupBy;
  if ($("sc-peek-toggle")) $("sc-peek-toggle").checked = crateState.peekCovers;
  if ($("sc-search-clear")) $("sc-search-clear").hidden = !boardSearchQuery;

  const deck = $("sc-turntable-deck");
  if (deck) {
    deck.dataset.rpm = String(crateState.rpm);
    deck.dataset.deckModel = crateState.deckModel;
  }
  document.querySelectorAll("[data-sc-deck]").forEach(btn => {
    const active = btn.dataset.scDeck === crateState.deckModel;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  if ($("sc-deck-subtitle")) {
    const meta = TURNTABLE_MODELS[crateState.deckModel] || TURNTABLE_MODELS.heritage;
    $("sc-deck-subtitle").textContent = `THE ${meta.label.toUpperCase()} · ${meta.subtitle.toUpperCase()}`;
  }
  if ($("sc-lid-toggle")) {
    const meta = TURNTABLE_MODELS[crateState.deckModel] || TURNTABLE_MODELS.heritage;
    $("sc-lid-toggle").hidden = meta.hasLid === false;
    $("sc-lid-toggle").textContent = crateState.lidOpen ? "Lid: Open" : "Lid: Closed";
    $("sc-lid-toggle").setAttribute("aria-pressed", String(crateState.lidOpen));
  }
  if ($("sc-angle-toggle")) {
    const am = ANGLE_MODES[crateState.angleMode] || ANGLE_MODES.elevated;
    $("sc-angle-toggle").textContent = `View: ${am.label}`;
  }
  if ($("sc-rpm-toggle")) $("sc-rpm-toggle").textContent = `${crateState.rpm} RPM`;
  if ($("sc-auto-next")) $("sc-auto-next").checked = Boolean(crateState.autoNext);
  if ($("sc-hide-spoilers")) $("sc-hide-spoilers").checked = Boolean(crateState.hideSealedInModal);
  syncVolumeUi();

  deck3d?.setModel(crateState.deckModel);
  deck3d?.setAngleMode(crateState.angleMode);
  deck3d?.setLidOpen(crateState.lidOpen);
  deck3d?.setRpm(crateState.rpm);
}

function syncVolumeUi() {
  const effVol = crateState.muted ? 0 : crateState.volume;
  const audio = getAudioEl();
  if (audio) audio.volume = effVol / 100;
  if ($("sc-volume")) $("sc-volume").value = String(crateState.volume);
  if ($("sc-vol-pct")) $("sc-vol-pct").textContent = crateState.muted ? "Muted" : `${Math.round(crateState.volume)}%`;
  if ($("sc-mute-btn")) {
    $("sc-mute-btn").classList.toggle("is-muted", Boolean(crateState.muted));
    $("sc-mute-btn").setAttribute("aria-pressed", String(Boolean(crateState.muted)));
    $("sc-mute-btn").textContent = crateState.muted ? "Muted" : "Vol";
  }
}

function setSelectedRecord(recordId = "") {
  selectedRecordId = recordId;
  document.querySelectorAll("#sc-records-surface .sc-sleeve").forEach(el => {
    el.classList.toggle("is-selected", el.dataset.recordId === selectedRecordId);
  });
  if (selectedRecordId) {
    const rec = crateState.records.find(r => r.id === selectedRecordId);
    const active = getActiveVinylTrack(rec);
    if (active?.track?.videoId) warmAudioStream(active.track.videoId);
  }
}

function syncNeedleProgress(rec, currentTime = 0, duration = 0, { cueHop = false } = {}) {
  const active = getActiveVinylTrack(rec);
  const dur = Number(duration || active?.track?.duration || 0);
  const progress = rec ? computeVinylGrooveProgress(rec, active?.trackIndex || 0, currentTime, dur) : 0;
  deck3d?.setTrackProgress(progress, { cueHop });
  const deck = $("sc-turntable-deck");
  if (deck) {
    deck.style.setProperty("--tonearm-deg", `${(16 + progress * 15).toFixed(2)}deg`);
  }
}

function renderAlbumDrawer(rec) {
  const drawer = $("sc-album-drawer");
  const listEl = $("sc-album-tracks");
  const labelEl = $("sc-album-drawer-label");
  if (!drawer || !listEl) return;

  const isAlbum = Boolean(rec && Array.isArray(rec.tracks) && rec.tracks.length > 1);
  drawer.hidden = !isAlbum;
  if (!isAlbum) {
    listEl.replaceChildren();
    return;
  }

  const active = getActiveVinylTrack(rec);
  if (labelEl) {
    labelEl.textContent = `${rec.title} · Track ${active.trackIndex + 1} / ${active.trackCount}`;
  }
  const canSwitchLp = crateState.records.length > 1;
  if ($("sc-lp-prev-btn")) $("sc-lp-prev-btn").disabled = !canSwitchLp;
  if ($("sc-lp-next-btn")) $("sc-lp-next-btn").disabled = !canSwitchLp;

  listEl.replaceChildren();
  rec.tracks.forEach((tr, idx) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = `sc-album-track-row${idx === active.trackIndex ? " is-active" : ""}`;
    row.dataset.scTrackIdx = String(idx);
    row.setAttribute("aria-current", idx === active.trackIndex ? "true" : "false");
    const durLabel = tr.duration > 0 ? formatPlaybackTime(tr.duration) : "—:—";
    row.innerHTML = `
      <span class="sc-album-track-num">${String(idx + 1).padStart(2, "0")}</span>
      <span class="sc-album-track-title">${escapeHtml(tr.title)}</span>
      <span class="sc-album-track-dur">${escapeHtml(durLabel)}</span>`;
    listEl.append(row);
  });

  const activeRow = listEl.querySelector(".sc-album-track-row.is-active");
  activeRow?.scrollIntoView({ block: "nearest" });
}

function createSleeveElement(rec) {
  const isRevealed = Boolean(rec.revealed || crateState.peekCovers);
  const colorSpec = VINYL_COLORS[rec.vinylColor] || VINYL_COLORS.obsidian;
  const el = document.createElement("div");
  const selectedCls = rec.id === selectedRecordId ? " is-selected" : "";
  el.className = `sc-sleeve${isRevealed ? "" : " is-sealed"}${selectedCls}`;
  el.dataset.recordId = rec.id;
  el.style.setProperty("--vinyl-base", colorSpec.base);
  el.style.setProperty("--vinyl-mid", colorSpec.mid);
  el.style.setProperty("--vinyl-rim", colorSpec.rim);

  const edgeMarkup = `<div class="sc-sleeve-edge" aria-hidden="true">
    <span class="sc-edge-wax"></span>
    <span class="sc-edge-text">${escapeHtml(isRevealed ? `${rec.title} — ${rec.artist}` : `${rec.pressingCode} · SEALED`)}</span>
  </div>`;
  const waxPeek = `<div class="sc-sleeve-wax-peek" aria-hidden="true"></div>`;

  const spinBtnMarkup = `<button class="sc-sleeve-spin-btn" type="button" data-sc-spin="${escapeHtml(rec.id)}" aria-label="Spin on turntable">Spin ▸</button>`;
  const albumBadgeMarkup = Array.isArray(rec.tracks) && rec.tracks.length > 1
    ? `<span class="sc-sleeve-lp-pill">${rec.tracks.length} TRK</span>`
    : "";

  if (!isRevealed) {
    el.title = `Sealed Mystery Vinyl (${rec.pressingCode}) · Click/hover to peek, hit Spin or drag onto turntable to unseal`;
    el.innerHTML = `${edgeMarkup}
      <div class="sc-sleeve-card">
        ${waxPeek}
        ${albumBadgeMarkup}
        ${spinBtnMarkup}
        <div class="sc-sleeve-jacket">
          <div class="sc-sleeve-sealed-ui">
            <div class="sc-sealed-seal">
              <span>${escapeHtml(rec.pressingCode)}</span>
              <span class="sc-sealed-tag">SEALED</span>
            </div>
            <div class="sc-sealed-diecut">?</div>
            <div class="sc-sealed-foot">Drag or Spin</div>
          </div>
        </div>
      </div>`;
  } else {
    el.title = `${rec.title} — ${rec.artist} (${rec.genre || "Music"}) · Click/hover to view cover, hit Spin or drag onto turntable`;
    el.innerHTML = `${edgeMarkup}
      <div class="sc-sleeve-card">
        ${waxPeek}
        ${albumBadgeMarkup}
        ${spinBtnMarkup}
        <div class="sc-sleeve-jacket">
          <div class="sc-sleeve-cover">
            <img alt="" loading="lazy" draggable="false">
            <div class="sc-sleeve-caption">
              <div class="sc-sleeve-title">${escapeHtml(rec.title)}</div>
              <div class="sc-sleeve-artist">${escapeHtml(rec.artist)}</div>
            </div>
          </div>
        </div>
      </div>`;
    applyCoverImage(el.querySelector(".sc-sleeve-cover img"), rec);
  }
  return el;
}

function renderCollection() {
  const surface = $("sc-records-surface");
  if (!surface) return;
  surface.replaceChildren();

  const visibleRecords = filterVinylRecords(crateState.records, boardSearchQuery, {
    includeHidden: crateState.peekCovers,
    statusFilter: crateState.statusFilter
  });

  if (!visibleRecords.length) {
    let emptyMsg = `No vinyls in your crate yet — click <strong>Manage Crate</strong> or <strong>Deal from Bands</strong>.`;
    if (crateState.records.length) {
      emptyMsg = boardSearchQuery
        ? `No matching vinyls for "${escapeHtml(boardSearchQuery)}" (sealed titles stay hidden unless Peek Covers is on).`
        : `No ${crateState.statusFilter === "sealed" ? "sealed" : "unsealed"} vinyls match this filter right now.`;
    }
    surface.innerHTML = `<div class="sc-pane-hint" style="margin-top:48px">${emptyMsg}</div>`;
    updateCountsHeader();
    return;
  }

  const groups = groupVinylRecords(visibleRecords, crateState.groupBy, {
    peekCovers: crateState.peekCovers
  });

  groups.forEach(group => {
    const section = document.createElement("section");
    section.className = `sc-group-section${group.isSealedGroup ? " is-sealed-group" : ""}`;

    const items = Array.isArray(group.items) ? group.items : [];
    if (group.label || groups.length > 1) {
      const head = document.createElement("header");
      head.className = "sc-group-head";
      head.innerHTML = `
        <span class="sc-group-title">${escapeHtml(group.label || "Crate")}</span>
        <span class="sc-group-count">${items.length} LP${items.length === 1 ? "" : "s"}</span>`;
      section.append(head);
    }

    if (crateState.layout === "rack") {
      const perRail = 12;
      for (let i = 0; i < items.length; i += perRail) {
        const rail = document.createElement("div");
        rail.className = "sc-flip-rail";
        items.slice(i, i + perRail).forEach(rec => {
          rail.append(createSleeveElement(rec));
        });
        section.append(rail);
      }
    } else {
      const wallGrid = document.createElement("div");
      wallGrid.className = "sc-wall-grid";
      items.forEach(rec => {
        wallGrid.append(createSleeveElement(rec));
      });
      section.append(wallGrid);
    }

    surface.append(section);
  });

  updateCountsHeader();
}

function syncTurntableUi() {
  const deck = $("sc-turntable-deck");
  const disc = $("sc-disc");
  const rec = crateState.records.find(r => r.id === crateState.currentRecordId) || null;
  const active = getActiveVinylTrack(rec);
  const hasDisc = Boolean(rec);
  const isAlbum = Boolean(active?.isAlbum);
  const canStep = isAlbum || crateState.records.length > 1 || (crateState.records.length === 1 && !hasDisc);

  if (deck) {
    deck.dataset.hasDisc = String(hasDisc);
    deck.dataset.playing = String(hasDisc && isPlaying);
  }
  if ($("sc-play-btn")) {
    $("sc-play-btn").disabled = !hasDisc;
    $("sc-play-btn").textContent = hasDisc && isPlaying ? "Pause" : "Play";
  }
  if ($("sc-prev-btn")) {
    $("sc-prev-btn").disabled = !canStep;
    $("sc-prev-btn").title = isAlbum ? "Previous track on LP (Left arrow)" : "Previous track (Left arrow)";
  }
  if ($("sc-next-btn")) {
    $("sc-next-btn").disabled = !canStep;
    $("sc-next-btn").title = isAlbum ? "Next track on LP (Right arrow)" : "Next track (Right arrow)";
  }
  if ($("sc-eject-btn")) $("sc-eject-btn").disabled = !hasDisc;
  if ($("sc-seek-bar")) $("sc-seek-bar").disabled = !hasDisc;

  if (!rec || !active) {
    if ($("sc-now-img")) $("sc-now-img").hidden = true;
    if ($("sc-now-blank")) $("sc-now-blank").hidden = false;
    if ($("sc-disc-art")) $("sc-disc-art").hidden = true;
    if ($("sc-disc-fallback")) $("sc-disc-fallback").hidden = false;
    if ($("sc-now-code")) $("sc-now-code").textContent = "BLIND TURNTABLE";
    if ($("sc-now-wax")) $("sc-now-wax").textContent = "No disc loaded";
    if ($("sc-now-title")) $("sc-now-title").textContent = "Drag a vinyl LP onto the platter";
    if ($("sc-now-artist")) $("sc-now-artist").textContent = "Titles stay hidden inside sealed sleeves until pulled.";
    if ($("sc-ytm-link")) $("sc-ytm-link").hidden = true;
    if ($("sc-send-sheet-btn")) $("sc-send-sheet-btn").hidden = true;
    if ($("sc-embed-warning")) $("sc-embed-warning").hidden = true;
    if ($("sc-time-cur")) $("sc-time-cur").textContent = "0:00";
    if ($("sc-time-dur")) $("sc-time-dur").textContent = "0:00";
    if ($("sc-seek-bar")) $("sc-seek-bar").value = "0";
    renderAlbumDrawer(null);
    deck3d?.setRecord(null);
    deck3d?.setPlaying(false);
    syncNeedleProgress(null, 0, 0);
    return;
  }

  const colorSpec = VINYL_COLORS[rec.vinylColor] || VINYL_COLORS.obsidian;
  const activeVid = active.track.videoId || rec.videoId;
  const links = buildYouTubeLinks(activeVid);
  if (disc) {
    disc.style.setProperty("--vinyl-base", colorSpec.base);
    disc.style.setProperty("--vinyl-mid", colorSpec.mid);
    disc.style.setProperty("--vinyl-rim", colorSpec.rim);
  }
  if ($("sc-disc-art")) {
    applyCoverImage($("sc-disc-art"), rec);
    $("sc-disc-art").hidden = false;
    if ($("sc-disc-fallback")) $("sc-disc-fallback").hidden = true;
  }
  if ($("sc-now-img")) {
    applyCoverImage($("sc-now-img"), rec);
    $("sc-now-img").hidden = false;
    if ($("sc-now-blank")) $("sc-now-blank").hidden = true;
  }
  if ($("sc-now-code")) {
    $("sc-now-code").textContent = isAlbum
      ? `${rec.pressingCode} · TRACK ${active.trackIndex + 1}/${active.trackCount}`
      : `${rec.pressingCode} · UNSEALED`;
  }
  if ($("sc-now-wax")) {
    $("sc-now-wax").textContent = rec.genre ? `${colorSpec.label} · ${rec.genre}` : colorSpec.label;
  }
  if ($("sc-now-title")) $("sc-now-title").textContent = active.track.title || rec.title;
  if ($("sc-now-artist")) {
    $("sc-now-artist").textContent = isAlbum
      ? `${rec.title} — ${active.track.artist || rec.artist}`
      : rec.artist;
  }

  const ytmUrl = links.musicUrl || buildYouTubePlaylistUrl(rec.playlistId) || rec.url || "#";
  if ($("sc-ytm-link")) {
    $("sc-ytm-link").href = ytmUrl;
    $("sc-ytm-link").hidden = !activeVid && !rec.url;
  }
  if ($("sc-send-sheet-btn")) {
    $("sc-send-sheet-btn").hidden = false;
    $("sc-send-sheet-btn").disabled = false;
  }
  if ($("sc-ytm-fallback")) $("sc-ytm-fallback").href = ytmUrl;
  renderAlbumDrawer(rec);
  deck3d?.setRecord({ ...rec, coverUrl: rec.coverUrl || buildFallbackCoverDataUri(rec) });
  deck3d?.setPlaying(isPlaying);
  const audio = getAudioEl();
  syncNeedleProgress(rec, audio?.currentTime || 0, audio?.duration || resolvedDurationHint || active.track.duration || 0);
}

function getAudioEl() {
  return $("sc-audio-player");
}

function ensureAudioAnalyser() {
  const audio = getAudioEl();
  if (!audio || audioSourceNode) {
    if (audioCtx?.state === "suspended") audioCtx.resume().catch(() => {});
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    audioCtx = new AudioCtx();
    audioSourceNode = audioCtx.createMediaElementSource(audio);
    audioAnalyser = audioCtx.createAnalyser();
    audioAnalyser.fftSize = 64;
    audioBins = new Uint8Array(audioAnalyser.frequencyBinCount);
    audioSourceNode.connect(audioAnalyser);
    audioAnalyser.connect(audioCtx.destination);
    const stepMeter = () => {
      if (audioAnalyser && audioBins && isPlaying) {
        audioAnalyser.getByteFrequencyData(audioBins);
        let sum = 0;
        const count = Math.min(14, audioBins.length);
        for (let i = 0; i < count; i++) sum += audioBins[i];
        deck3d?.setAudioEnergy(sum / (count * 255));
      } else {
        deck3d?.setAudioEnergy(0);
      }
      meterRaf = requestAnimationFrame(stepMeter);
    };
    if (!meterRaf) meterRaf = requestAnimationFrame(stepMeter);
  } catch {
    audioAnalyser = null;
  }
}

function setAudioStatus(text, state = "idle") {
  const badge = $("sc-audio-status");
  if (badge) {
    badge.textContent = text;
    badge.dataset.state = state;
  }
  if ($("sc-transport")) $("sc-transport").dataset.state = state;
}

function setPlayingState(playing) {
  isPlaying = Boolean(playing);
  syncTurntableUi();
}

function warmAudioStream(videoId) {
  if (!videoId || prefetchedVideoIds.has(videoId)) return;
  prefetchedVideoIds.add(videoId);
  fetch(`/api/yt-audio?id=${encodeURIComponent(videoId)}&prefetch=1`).catch(() => {
    prefetchedVideoIds.delete(videoId);
  });
}

async function playRecordAudio(rec) {
  const audio = getAudioEl();
  const active = getActiveVinylTrack(rec);
  const targetVid = active?.track?.videoId || rec?.videoId;
  if (!audio || !targetVid) {
    setPlayingState(false);
    return;
  }

  const seq = ++activeLoadSeq;
  if ($("sc-embed-warning")) $("sc-embed-warning").hidden = true;
  setAudioStatus(active?.isAlbum ? `Resolving track ${active.trackIndex + 1}/${active.trackCount}…` : "Resolving full stream…", "loading");
  setPlayingState(false);

  try {
    const checkResp = await fetch(`/api/yt-audio?id=${encodeURIComponent(targetVid)}&prefetch=1`);
    if (seq !== activeLoadSeq) return;
    const payload = await checkResp.json().catch(() => ({}));
    if (!checkResp.ok || !payload.ok) {
      if (payload.code === "YTDLP_MISSING") {
        setAudioStatus("Install yt-dlp", "error");
        if ($("sc-embed-warning")) {
          $("sc-embed-warning").hidden = false;
          $("sc-embed-warning-text").textContent = "yt-dlp not installed on server — run `pip install yt-dlp` and restart for instant full-song audio.";
        }
        return;
      }

      if (payload.code === "YT_COOKIES_REQUIRED") {
        setAudioStatus("Cookies needed", "error");
        if ($("sc-embed-warning")) {
          $("sc-embed-warning").hidden = false;
          $("sc-embed-warning-text").textContent = "YouTube requested browser cookies on this connection — choose a signed-in browser (Firefox/Edge work best) or import cookies.txt, then press Play.";
        }
        return;
      }

      // Upload unavailable / removed: try an alternate upload automatically up to 2 times
      const attemptKey = `${rec.id}:${active?.trackIndex || 0}`;
      const tries = autoMirrorAttempts.get(attemptKey) || 0;
      if (tries < 2) {
        autoMirrorAttempts.set(attemptKey, tries + 1);
        setAudioStatus("Finding alternate upload…", "loading");
        const swapped = await findAndSetMirrorForRecord(rec, { trackIndex: active?.trackIndex || 0, autoplay: true });
        if (swapped) return;
      }
      setAudioStatus("Stream unavailable", "error");
      if ($("sc-embed-warning")) {
        $("sc-embed-warning").hidden = false;
        $("sc-embed-warning-text").textContent = payload.error || "Could not resolve audio stream for this upload.";
      }
      return;
    }

    prefetchedVideoIds.add(targetVid);
    resolvedDurationHint = Number(payload.duration || active?.track?.duration || 0);
    if ($("sc-time-dur") && resolvedDurationHint > 0) {
      $("sc-time-dur").textContent = formatPlaybackTime(resolvedDurationHint);
    }

    const streamUrl = `/api/yt-audio?id=${encodeURIComponent(targetVid)}`;
    if (!audio.src.endsWith(streamUrl)) {
      audio.src = streamUrl;
    }
    ensureAudioAnalyser();
    audio.volume = crateState.muted ? 0 : crateState.volume / 100;
    await audio.play();
    if (seq !== activeLoadSeq) {
      audio.pause();
      return;
    }
    if (active?.isAlbum && rec.tracks?.[active.trackIndex]) {
      rec.tracks[active.trackIndex].embedStatus = "ok";
    }
    if (rec.embedStatus !== "ok") {
      rec.embedStatus = "ok";
    }
    saveCrateState();

    // Warm next track on the album LP cleanly in the background
    if (active?.isAlbum && rec.tracks[active.trackIndex + 1]?.videoId) {
      warmAudioStream(rec.tracks[active.trackIndex + 1].videoId);
    }
    setAudioStatus(active?.isAlbum ? `Track ${active.trackIndex + 1}/${active.trackCount} · Playing` : "Streaming · Full track", "playing");
    setPlayingState(true);
  } catch {
    if (seq !== activeLoadSeq) return;
    setAudioStatus("Paused (tap Play)", "idle");
    setPlayingState(false);
  }
}

async function findAndSetMirrorForRecord(rec, { trackIndex = null, autoplay = false } = {}) {
  if (!rec) return false;
  const isAlbum = Array.isArray(rec.tracks) && rec.tracks.length > 0;
  const idx = isAlbum
    ? Math.max(0, Math.min(rec.tracks.length - 1, Number.isFinite(Number(trackIndex)) ? Number(trackIndex) : (rec.currentTrackIndex || 0)))
    : 0;
  const targetTrack = isAlbum ? rec.tracks[idx] : null;
  const curVid = targetTrack?.videoId || rec.videoId;
  const blocked = new Set([...(targetTrack?.blockedIds || rec.blockedIds || []), curVid].filter(Boolean));
  if (targetTrack) targetTrack.blockedIds = Array.from(blocked);
  else rec.blockedIds = Array.from(blocked);

  const queries = buildMirrorQueries(targetTrack?.artist || rec.artist, targetTrack?.title || rec.title);

  for (const q of queries) {
    try {
      const url = `/api/yt-search?q=${encodeURIComponent(q)}&exclude=${encodeURIComponent(Array.from(blocked).join(","))}`;
      const resp = await fetch(url);
      if (!resp.ok) continue;
      const data = await resp.json();
      const cand = pickMirrorCandidate(data?.results, Array.from(blocked));
      if (cand) {
        const links = buildYouTubeLinks(cand.videoId);
        if (targetTrack) {
          targetTrack.videoId = cand.videoId;
          targetTrack.url = cand.musicUrl || links.musicUrl;
          targetTrack.embedStatus = "ok";
          if (idx === 0 && (!rec.tracks || rec.tracks.length === 1)) {
            rec.videoId = cand.videoId;
          }
        } else {
          rec.videoId = cand.videoId;
          rec.url = cand.musicUrl || links.musicUrl;
          rec.embedStatus = "ok";
          if (!rec.coverUrl || rec.coverUrl.includes("i.ytimg.com")) {
            rec.coverUrl = links.thumbUrl;
          }
        }
        saveCrateState();
        renderCollection();
        if (!$("sc-manage-modal")?.hidden) renderManageList();
        syncTurntableUi();
        if (autoplay && crateState.currentRecordId === rec.id) {
          playRecordAudio(rec);
        }
        return true;
      }
    } catch {}
  }
  return false;
}

function loadAlbumTrackOnTurntable(trackIndex, { autoplay = true } = {}) {
  const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
  if (!rec || !Array.isArray(rec.tracks) || !rec.tracks.length) return;
  const nextIdx = Math.max(0, Math.min(rec.tracks.length - 1, Math.round(Number(trackIndex) || 0)));
  rec.currentTrackIndex = nextIdx;
  const activeTrack = rec.tracks[nextIdx];
  autoMirrorAttempts.delete(`${rec.id}:${nextIdx}`);
  resolvedDurationHint = Number(activeTrack?.duration || 0);

  const audio = getAudioEl();
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  if ($("sc-time-cur")) $("sc-time-cur").textContent = "0:00";
  if ($("sc-time-dur")) $("sc-time-dur").textContent = resolvedDurationHint > 0 ? formatPlaybackTime(resolvedDurationHint) : "0:00";
  if ($("sc-seek-bar")) $("sc-seek-bar").value = "0";

  syncTurntableUi();
  syncNeedleProgress(rec, 0, resolvedDurationHint, { cueHop: true });
  saveCrateState();

  if (autoplay && activeTrack?.videoId) {
    playRecordAudio(rec);
  } else {
    setAudioStatus("Ready", "idle");
    setPlayingState(false);
  }
}

function loadRecordOnTurntable(recordId, { autoplay = true, resetTrack = true } = {}) {
  const rec = crateState.records.find(r => r.id === recordId);
  if (!rec) return;
  if (resetTrack && Array.isArray(rec.tracks) && rec.tracks.length > 0) {
    rec.currentTrackIndex = 0;
  }
  autoMirrorAttempts.delete(rec.id);
  autoMirrorAttempts.delete(`${rec.id}:${rec.currentTrackIndex || 0}`);
  rec.revealed = true;
  rec.plays = (rec.plays || 0) + 1;
  crateState.currentRecordId = rec.id;
  selectedRecordId = rec.id;
  const active = getActiveVinylTrack(rec);
  resolvedDurationHint = Number(active?.track?.duration || 0);
  renderCollection();
  syncTurntableUi();
  syncNeedleProgress(rec, 0, resolvedDurationHint, { cueHop: true });
  saveCrateState();

  const audio = getAudioEl();
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  if ($("sc-time-cur")) $("sc-time-cur").textContent = "0:00";
  if ($("sc-time-dur")) $("sc-time-dur").textContent = resolvedDurationHint > 0 ? formatPlaybackTime(resolvedDurationHint) : "0:00";
  if ($("sc-seek-bar")) $("sc-seek-bar").value = "0";

  if (autoplay && active?.track?.videoId) {
    playRecordAudio(rec);
  } else {
    setAudioStatus("Ready", "idle");
    setPlayingState(false);
  }
}

function ejectTurntableDisc() {
  activeLoadSeq++;
  const audio = getAudioEl();
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  crateState.currentRecordId = "";
  resolvedDurationHint = 0;
  if ($("sc-time-cur")) $("sc-time-cur").textContent = "0:00";
  if ($("sc-time-dur")) $("sc-time-dur").textContent = "0:00";
  if ($("sc-seek-bar")) $("sc-seek-bar").value = "0";
  setAudioStatus("Ready", "idle");
  setPlayingState(false);
  saveCrateState();
}

// Saved Bands Chip Pool (Deselectable per-artist filter)
function renderBandSelectionChips() {
  const activeList = filterSelectedBands(storedBandPool, crateState.deselectedBands);
  if ($("sc-bands-btn")) {
    $("sc-bands-btn").textContent = storedBandPool.length
      ? `Artists (${activeList.length}/${storedBandPool.length})`
      : "Artists (0)";
  }
  if ($("sc-band-pool-text")) {
    $("sc-band-pool-text").textContent = storedBandPool.length
      ? `${activeList.length} of ${storedBandPool.length} artists selected for Deal Random`
      : "No saved bands found on sheets yet — type an artist or add Band cards.";
  }

  const deselectedLower = new Set(crateState.deselectedBands.map(b => b.toLowerCase()));
  [$("sc-band-chips-pop"), $("sc-band-chips-modal")].forEach(container => {
    if (!container) return;
    container.replaceChildren();
    if (!storedBandPool.length) {
      container.innerHTML = `<span class="sc-pane-hint" style="margin:2px 0">No saved artists found yet.</span>`;
      return;
    }
    storedBandPool.forEach(artist => {
      const selected = !deselectedLower.has(artist.toLowerCase());
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `sc-band-chip${selected ? " is-selected" : ""}`;
      btn.dataset.bandName = artist;
      btn.setAttribute("aria-pressed", String(selected));
      btn.textContent = `${selected ? "✓ " : ""}${artist}`;
      container.append(btn);
    });
  });
}

function toggleBandSelection(bandName) {
  const norm = String(bandName || "").trim();
  if (!norm) return;
  const lower = norm.toLowerCase();
  const existsIdx = crateState.deselectedBands.findIndex(b => b.toLowerCase() === lower);
  if (existsIdx >= 0) {
    crateState.deselectedBands.splice(existsIdx, 1);
  } else {
    crateState.deselectedBands.push(norm);
  }
  saveCrateState();
  renderBandSelectionChips();
}

function selectAllBands(selectAll) {
  crateState.deselectedBands = selectAll ? [] : storedBandPool.slice();
  saveCrateState();
  renderBandSelectionChips();
}

async function refreshStoredBandPool() {
  let session = null;
  try {
    session = await loadSession();
  } catch {}
  let savedDocs = [];
  try {
    const resp = await fetch("/api/saves");
    if (resp.ok) {
      const payload = await resp.json();
      if (Array.isArray(payload?.saves)) savedDocs = payload.saves;
    }
  } catch {}
  const crateArtists = crateState.records.map(r => r.artist);
  storedBandPool = extractStoredBandNames(session, savedDocs, crateArtists);
  const boardCards = extractSavedBoardCards(session, savedDocs, 6);
  deck3d?.setCorkboardCards(boardCards);
  renderBandSelectionChips();
  return storedBandPool;
}

async function dealFromSavedBands({ limit = 5, statusEl = $("sc-pane-hint") } = {}) {
  if (isDealingBands) return;
  isDealingBands = true;
  const setStatus = text => { if (statusEl) statusEl.textContent = text; };
  try {
    setStatus("Scanning selected bands from your sheets & crate…");
    const extraArtist = String($("sc-band-seed-input")?.value || "").trim();
    await refreshStoredBandPool();
    const activeBands = filterSelectedBands(storedBandPool, crateState.deselectedBands);
    const candidates = extraArtist
      ? [extraArtist, ...activeBands.filter(b => b.toLowerCase() !== extraArtist.toLowerCase())]
      : activeBands;

    if (!candidates.length) {
      setStatus("No artists selected — open Artists or Manage Crate and select at least one band.");
      return;
    }

    const pickedBands = shuffleArrayCopy(candidates).slice(0, Math.min(candidates.length, limit));
    const existingKeys = new Set(crateState.records.map(r => `${r.artist.toLowerCase()}::${r.title.toLowerCase()}`));
    const waxKeys = Object.keys(VINYL_COLORS);
    const added = [];

    for (let i = 0; i < pickedBands.length; i++) {
      const artist = pickedBands[i];
      setStatus(`Digging crate for ${artist} (${i + 1}/${pickedBands.length})…`);
      let song = null;
      try {
        const itunesResp = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(artist)}&entity=song&limit=25`);
        if (itunesResp.ok) {
          const parsed = parseItunesSongs(await itunesResp.json(), artist)
            .filter(s => !existingKeys.has(`${s.artist.toLowerCase()}::${s.title.toLowerCase()}`));
          if (parsed.length) {
            song = parsed[Math.floor(Math.random() * parsed.length)];
          }
        }
      } catch {}
      if (!song) continue;

      let videoId = "";
      let watchUrl = "";
      try {
        const ytResp = await fetch(`/api/yt-search?q=${encodeURIComponent(`${song.artist} ${song.title} audio`)}`);
        if (ytResp.ok) {
          const ytData = await ytResp.json();
          const first = pickMirrorCandidate(ytData?.results, []);
          if (first?.videoId) {
            videoId = first.videoId;
            watchUrl = first.musicUrl || first.url || "";
          }
        }
      } catch {}

      if (!videoId) continue;
      const idxNum = crateState.records.length + added.length;
      const built = normalizeVinylRecord({
        id: `band_${videoId}_${Date.now().toString(36)}_${idxNum}`,
        url: watchUrl,
        videoId,
        title: song.title,
        artist: song.artist,
        genre: song.genre || "Mixed",
        coverUrl: song.coverUrl,
        vinylColor: waxKeys[idxNum % waxKeys.length],
        pressingCode: `BND-${String(idxNum + 1).padStart(2, "0")}`,
        revealed: false
      }, idxNum);
      added.push(built);
      existingKeys.add(`${song.artist.toLowerCase()}::${song.title.toLowerCase()}`);
    }

    if (!added.length) {
      setStatus("Could not resolve full-length YouTube tracks for selected bands right now.");
      return;
    }

    crateState.records = shuffleArrayCopy([...added, ...crateState.records]);
    saveCrateState();
    renderCollection();
    if (!$("sc-manage-modal")?.hidden) renderManageList();
    added.slice(0, 2).forEach(r => warmAudioStream(r.videoId));
    setStatus(`Dealt ${added.length} sealed mystery vinyl${added.length === 1 ? "" : "s"} from your selected bands! Drag an LP to play.`);
  } finally {
    isDealingBands = false;
  }
}

// Crate Manager Modal (Add / Edit / Delete / Mirror Swap / Import-Export)
function renderFormPlaylistPreview(tracks = pendingFormTracks) {
  const box = $("sc-form-playlist-preview");
  if (!box) return;
  if (!Array.isArray(tracks) || tracks.length <= 1) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  const totalSec = tracks.reduce((sum, t) => sum + (Number(t.duration) || 0), 0);
  const summary = totalSec > 0 ? ` · ${formatPlaybackTime(totalSec)} total` : "";
  const listHtml = tracks.map((t, i) => `<div>${String(i + 1).padStart(2, "0")}. ${escapeHtml(t.title)}${t.duration > 0 ? ` (${formatPlaybackTime(t.duration)})` : ""}</div>`).join("");
  box.innerHTML = `<strong>Album LP Tracklist (${tracks.length} tracks${summary})</strong>${listHtml}`;
  box.hidden = false;
}

function resetForm() {
  pendingFormTracks = [];
  pendingFormPlaylistId = "";
  if ($("sc-edit-id")) $("sc-edit-id").value = "";
  if ($("sc-in-url")) $("sc-in-url").value = "";
  if ($("sc-in-title")) $("sc-in-title").value = "";
  if ($("sc-in-artist")) $("sc-in-artist").value = "";
  if ($("sc-in-genre")) $("sc-in-genre").value = "";
  if ($("sc-in-color")) $("sc-in-color").value = "obsidian";
  if ($("sc-in-code")) $("sc-in-code").value = "";
  if ($("sc-in-cover")) $("sc-in-cover").value = "";
  if ($("sc-cancel-edit")) $("sc-cancel-edit").hidden = true;
  if ($("sc-submit-btn")) $("sc-submit-btn").textContent = "Add to Crate";
  if ($("sc-form-status")) $("sc-form-status").textContent = "";
  renderFormPlaylistPreview([]);
}

async function fetchYouTubeMetadata({ silent = false } = {}) {
  const urlVal = $("sc-in-url")?.value || "";
  const playlistId = parseYouTubePlaylistId(urlVal);
  if (playlistId) {
    if ($("sc-form-status")) $("sc-form-status").textContent = `Fetching album / playlist tracklist (${playlistId})…`;
    try {
      const resp = await fetch(`/api/yt-playlist?list=${encodeURIComponent(playlistId)}`);
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      pendingFormPlaylistId = data.playlistId || playlistId;
      pendingFormTracks = (Array.isArray(data.tracks) ? data.tracks : []).map((t, i) => normalizeVinylTrack(t, i, data.artist));
      if ($("sc-in-title") && data.title) $("sc-in-title").value = data.title;
      if ($("sc-in-artist") && data.artist) $("sc-in-artist").value = data.artist;
      if ($("sc-in-genre") && !$("sc-in-genre").value) $("sc-in-genre").value = "Album LP";
      if ($("sc-in-cover") && data.coverUrl) $("sc-in-cover").value = data.coverUrl;
      renderFormPlaylistPreview(pendingFormTracks);
      if ($("sc-form-mirror")) {
        $("sc-form-mirror").href = buildYouTubeMirrorSearchUrl($("sc-in-artist")?.value || "", $("sc-in-title")?.value || "");
      }
      if ($("sc-form-status")) {
        $("sc-form-status").textContent = `Loaded Album LP "${data.title}" (${pendingFormTracks.length} tracks) ✓`;
      }
      return data;
    } catch (err) {
      pendingFormTracks = [];
      renderFormPlaylistPreview([]);
      if (!silent && $("sc-form-status")) {
        $("sc-form-status").textContent = `Could not fetch playlist: ${err.message || err}`;
      }
      return null;
    }
  }

  pendingFormTracks = [];
  pendingFormPlaylistId = "";
  renderFormPlaylistPreview([]);
  const vid = parseYouTubeVideoId(urlVal);
  if (!vid) {
    if (!silent && $("sc-form-status")) $("sc-form-status").textContent = "Enter a valid YouTube Music track or album/playlist URL first.";
    return null;
  }
  const links = buildYouTubeLinks(vid);
  if ($("sc-in-cover") && !$("sc-in-cover").value) {
    $("sc-in-cover").value = links.thumbUrl;
  }
  if ($("sc-form-status")) $("sc-form-status").textContent = `Fetching metadata for ${vid}…`;
  try {
    const resp = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(links.watchUrl)}&format=json`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    if ($("sc-in-title") && data.title) $("sc-in-title").value = data.title;
    if ($("sc-in-artist") && data.author_name) {
      $("sc-in-artist").value = data.author_name.replace(/\s*-\s*Topic$/i, "");
    }
    if ($("sc-form-mirror")) {
      $("sc-form-mirror").href = buildYouTubeMirrorSearchUrl($("sc-in-artist")?.value || "", $("sc-in-title")?.value || "");
    }
    if ($("sc-form-status")) $("sc-form-status").textContent = `Embed check OK ✓ Loaded "${data.title || vid}"`;
    return data;
  } catch {
    if ($("sc-form-status")) $("sc-form-status").textContent = `ID ${vid} may block oEmbed/embedding (or offline) — try Test Embed or Swap Mirror.`;
    return null;
  }
}

async function checkFormEmbedStatus() {
  const vid = parseYouTubeVideoId($("sc-in-url")?.value || "");
  if (!vid) {
    if ($("sc-form-status")) $("sc-form-status").textContent = "Paste a valid YouTube link first.";
    return;
  }
  if ($("sc-form-status")) $("sc-form-status").textContent = "Checking YouTube embeddability (`playableInEmbed`)…";
  try {
    const resp = await fetch(`/api/yt-check?id=${encodeURIComponent(vid)}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const info = await resp.json();
    if (info.embeddable) {
      if ($("sc-form-status")) $("sc-form-status").textContent = "Embeddable inline ✓ Ready to spin inside SpinCrate.";
    } else {
      if ($("sc-form-status")) $("sc-form-status").textContent = `Blocked for inline embeds (${info.reason || info.status}) — use Swap Mirror after adding.`;
    }
  } catch {
    if ($("sc-form-status")) $("sc-form-status").textContent = "Could not verify (offline or blocked) — Mirror ↗ can search alternate uploads.";
  }
}

function switchManageTab(tabName = "tracks") {
  activeModalTab = ["tracks", "add", "bands"].includes(tabName) ? tabName : "tracks";
  document.querySelectorAll("[data-sc-mtab]").forEach(btn => {
    const active = btn.dataset.scMtab === activeModalTab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll("[data-sc-mpanel]").forEach(panel => {
    panel.hidden = panel.dataset.scMpanel !== activeModalTab;
  });
}

function showManageUndo(label, previousRecords) {
  undoState = { label, records: previousRecords.map(r => ({ ...r })) };
  if ($("sc-undo-text")) $("sc-undo-text").textContent = label;
  if ($("sc-manage-undo")) $("sc-manage-undo").hidden = false;
}

function clearManageUndo() {
  undoState = null;
  if ($("sc-manage-undo")) $("sc-manage-undo").hidden = true;
}

function unsealAllRecords() {
  if (!crateState.records.length) return;
  crateState.records = crateState.records.map(r => ({ ...r, revealed: true }));
  crateState.peekCovers = false;
  saveCrateState();
  syncToolbarUi();
  renderCollection();
  syncTurntableUi();
  if (!$("sc-manage-modal")?.hidden) renderManageList();
  if ($("sc-pane-hint")) {
    $("sc-pane-hint").textContent = `Unsealed all ${crateState.records.length} vinyl sleeves! Hit Spin (or drag / double-click) to play.`;
  }
}

function resealAndShuffleRecords() {
  if (!crateState.records.length) return;
  ejectTurntableDisc();
  crateState.peekCovers = false;
  crateState.records = shuffleArrayCopy(crateState.records.map(r => ({ ...r, revealed: false })));
  syncToolbarUi();
  renderCollection();
  if (!$("sc-manage-modal")?.hidden) renderManageList();
  saveCrateState();
  if ($("sc-pane-hint")) {
    $("sc-pane-hint").textContent = `Re-sealed & shuffled ${crateState.records.length} mystery vinyls! Click to peek, hit Spin or drag onto the turntable.`;
  }
}

function getVisibleOrAllRecords() {
  const visible = filterVinylRecords(crateState.records, boardSearchQuery, {
    includeHidden: crateState.peekCovers,
    statusFilter: crateState.statusFilter
  });
  return visible.length ? visible : crateState.records;
}

function stepCrateRecord(dir = 1) {
  const queue = getVisibleOrAllRecords();
  const target = getAdjacentRecord(queue, crateState.currentRecordId, dir);
  if (!target) return;
  loadRecordOnTurntable(target.id, { autoplay: true, resetTrack: true });
}

function stepTrack(dir = 1) {
  const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
  if (rec && Array.isArray(rec.tracks) && rec.tracks.length > 1) {
    const delta = dir < 0 ? -1 : 1;
    const nextIdx = (rec.currentTrackIndex || 0) + delta;
    if (nextIdx >= 0 && nextIdx < rec.tracks.length) {
      loadAlbumTrackOnTurntable(nextIdx, { autoplay: true });
      return;
    }
  }
  stepCrateRecord(dir);
}

function renderManageList() {
  const list = $("sc-manage-list");
  if (!list) return;
  updateCountsHeader();
  list.replaceChildren();
  const maskSealed = Boolean(crateState.hideSealedInModal);
  const filtered = filterVinylRecords(crateState.records, manageSearchQuery, { includeHidden: !maskSealed });
  if (!filtered.length) {
    list.innerHTML = crateState.records.length
      ? `<div class="sc-form-status">No crate records match "${escapeHtml(manageSearchQuery)}"${maskSealed ? " (sealed titles are hidden)" : ""}.</div>`
      : `<div class="sc-form-status">Crate is empty. Switch to Add / Edit Link or Bands &amp; Audio to populate records.</div>`;
    return;
  }

  filtered.forEach(rec => {
    const isSealedMasked = maskSealed && !rec.revealed;
    const isAlbum = Array.isArray(rec.tracks) && rec.tracks.length > 1;
    const colorSpec = VINYL_COLORS[rec.vinylColor] || VINYL_COLORS.obsidian;
    const statusPill = rec.revealed
      ? ""
      : `<span class="sc-embed-pill">Sealed</span>`;
    const albumPill = isAlbum
      ? `<span class="sc-embed-pill">${rec.tracks.length} Tracks</span>`
      : "";
    const badge = rec.embedStatus === "ok"
      ? `<span class="sc-embed-pill is-ok">Stream OK</span>`
      : (rec.embedStatus === "blocked" ? `<span class="sc-embed-pill is-blocked">Blocked</span>` : "");
    const titleLabel = isSealedMasked ? `Mystery ${isAlbum ? "Album LP" : "Vinyl"} ${rec.pressingCode}` : rec.title;
    const subLabel = isSealedMasked
      ? `Sealed ${isAlbum ? `${rec.tracks.length}-track album` : "sleeve"} · ${rec.pressingCode} · ${colorSpec.label}`
      : `${rec.artist} · ${rec.genre || "Music"} · ${rec.pressingCode} · ${colorSpec.label}`;

    const row = document.createElement("div");
    row.className = "sc-manage-row";
    row.dataset.recordId = rec.id;
    row.innerHTML = `
      <img class="sc-manage-thumb" alt="">
      <div class="sc-manage-info">
        <div class="sc-manage-title">${escapeHtml(titleLabel)}${albumPill}${statusPill}${badge}</div>
        <div class="sc-manage-sub">${escapeHtml(subLabel)}</div>
      </div>
      <div class="sc-manage-btns">
        <button class="g xs" type="button" data-sc-act="toggle-seal">${rec.revealed ? "Seal" : "Unseal"}</button>
        <button class="g xs" type="button" data-sc-act="send-sheet" title="Add to Sheet Editor as a card with YouTube Music QR">To Sheet</button>
        <button class="g xs" type="button" data-sc-act="mirror" title="Find and attach a different YouTube audio mirror to this record">Mirror</button>
        <button class="g xs" type="button" data-sc-act="spin">Spin</button>
        <button class="g xs" type="button" data-sc-act="edit">Edit</button>
        <button class="g xs sc-btn-warn" type="button" data-sc-act="delete" aria-label="Remove vinyl">Remove</button>
      </div>`;
    if (isSealedMasked) {
      row.querySelector(".sc-manage-thumb").src = buildFallbackCoverDataUri({ ...rec, title: "?" });
    } else {
      applyCoverImage(row.querySelector(".sc-manage-thumb"), rec);
    }
    list.append(row);
  });
}

function openManageModal(tab = "tracks") {
  clearManageUndo();
  resetForm();
  renderManageList();
  refreshStoredBandPool();
  switchManageTab(tab);
  $("sc-manage-modal").hidden = false;
  if (tab === "add") $("sc-in-url")?.focus();
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const rawUrl = $("sc-in-url")?.value || "";
  const playlistId = parseYouTubePlaylistId(rawUrl);
  const vid = parseYouTubeVideoId(rawUrl);
  if (!vid && !playlistId) {
    if ($("sc-form-status")) $("sc-form-status").textContent = "Please paste a valid YouTube Music song or album/playlist URL.";
    return;
  }

  const editId = $("sc-edit-id")?.value || "";
  const prevRec = editId ? crateState.records.find(r => r.id === editId) : null;
  let tracks = [];
  if (playlistId) {
    if (pendingFormPlaylistId === playlistId && pendingFormTracks.length) {
      tracks = pendingFormTracks.slice();
    } else if (prevRec && prevRec.playlistId === playlistId && Array.isArray(prevRec.tracks) && prevRec.tracks.length) {
      tracks = prevRec.tracks.slice();
    } else {
      const submitBtn = $("sc-submit-btn");
      if (submitBtn) submitBtn.disabled = true;
      const fetched = await fetchYouTubeMetadata();
      if (submitBtn) submitBtn.disabled = false;
      if (!fetched || !pendingFormTracks.length) return;
      tracks = pendingFormTracks.slice();
    }
  }

  const idx = editId ? crateState.records.findIndex(r => r.id === editId) : crateState.records.length;
  const firstVid = tracks[0]?.videoId || vid;
  const links = buildYouTubeLinks(firstVid);
  const built = normalizeVinylRecord({
    id: editId || `rec_${playlistId || firstVid}_${Date.now().toString(36)}`,
    url: playlistId ? buildYouTubePlaylistUrl(playlistId) : rawUrl.trim(),
    playlistId,
    videoId: firstVid,
    tracks,
    currentTrackIndex: editId ? (prevRec?.currentTrackIndex || 0) : 0,
    title: $("sc-in-title")?.value || "",
    artist: $("sc-in-artist")?.value || "",
    genre: $("sc-in-genre")?.value || (tracks.length > 1 ? "Album LP" : ""),
    vinylColor: $("sc-in-color")?.value || "obsidian",
    pressingCode: $("sc-in-code")?.value || "",
    coverUrl: sanitizeCoverUrl($("sc-in-cover")?.value || "", links.thumbUrl),
    revealed: editId ? Boolean(crateState.records[idx]?.revealed) : false,
    plays: editId ? (crateState.records[idx]?.plays || 0) : 0
  }, Math.max(0, idx));

  if (editId && idx >= 0) {
    crateState.records[idx] = built;
    if (crateState.currentRecordId === editId) syncTurntableUi();
  } else {
    crateState.records.unshift(built);
    if (built.tracks.length > 0 && built.tracks[0].videoId) {
      warmAudioStream(built.tracks[0].videoId);
    } else if (built.videoId) {
      warmAudioStream(built.videoId);
    }
  }
  saveCrateState();
  renderCollection();
  renderManageList();
  refreshStoredBandPool();
  resetForm();
  if ($("sc-form-status")) {
    $("sc-form-status").textContent = editId
      ? "Record updated!"
      : (built.tracks.length > 1 ? `Sealed Album LP (${built.tracks.length} tracks) added to your crate!` : "Sealed vinyl added to your crate!");
  }
}

function bindEvents() {
  document.querySelectorAll("[data-sc-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      crateState.layout = btn.dataset.scMode === "wall" ? "wall" : "rack";
      syncToolbarUi();
      renderCollection();
      saveCrateState();
    });
  });

  $("sc-status-filter")?.addEventListener("change", e => {
    const val = String(e.target.value || "all");
    crateState.statusFilter = ["all", "sealed", "unsealed"].includes(val) ? val : "all";
    syncToolbarUi();
    renderCollection();
    saveCrateState();
  });

  $("sc-group-by")?.addEventListener("change", e => {
    const val = String(e.target.value || "none");
    crateState.groupBy = ["none", "artist", "genre"].includes(val) ? val : "none";
    syncToolbarUi();
    renderCollection();
    saveCrateState();
  });

  $("sc-peek-toggle")?.addEventListener("change", e => {
    crateState.peekCovers = Boolean(e.target.checked);
    renderCollection();
    saveCrateState();
  });

  $("sc-search-input")?.addEventListener("input", e => {
    boardSearchQuery = String(e.target.value || "");
    syncToolbarUi();
    renderCollection();
  });
  $("sc-search-clear")?.addEventListener("click", () => {
    boardSearchQuery = "";
    if ($("sc-search-input")) $("sc-search-input").value = "";
    syncToolbarUi();
    renderCollection();
  });

  $("sc-bands-btn")?.addEventListener("click", () => {
    const pop = $("sc-artist-popover");
    if (!pop) return;
    const willOpen = pop.hidden;
    pop.hidden = !willOpen;
    $("sc-bands-btn")?.setAttribute("aria-expanded", String(willOpen));
    if (willOpen) refreshStoredBandPool();
  });
  document.addEventListener("click", event => {
    const pop = $("sc-artist-popover");
    if (pop && !pop.hidden && !event.target.closest(".sc-artist-dropdown")) {
      pop.hidden = true;
      $("sc-bands-btn")?.setAttribute("aria-expanded", "false");
    }
  });
  [$("sc-band-chips-pop"), $("sc-band-chips-modal")].forEach(container => {
    container?.addEventListener("click", event => {
      const chip = event.target.closest(".sc-band-chip");
      if (chip) toggleBandSelection(chip.dataset.bandName);
    });
  });
  document.querySelectorAll("[data-sc-bands-sel]").forEach(btn => {
    btn.addEventListener("click", () => selectAllBands(btn.dataset.scBandsSel === "all"));
  });

  $("sc-filters-toggle")?.addEventListener("click", () => {
    const toolbar = $("sc-toolbar");
    if (!toolbar) return;
    const open = toolbar.dataset.filtersOpen !== "true";
    toolbar.dataset.filtersOpen = String(open);
    $("sc-filters-toggle")?.setAttribute("aria-expanded", String(open));
  });

  document.querySelectorAll("[data-sc-mtab]").forEach(btn => {
    btn.addEventListener("click", () => switchManageTab(btn.dataset.scMtab));
  });

  $("sc-deal-bands-btn")?.addEventListener("click", () => dealFromSavedBands({ limit: 5, statusEl: $("sc-pane-hint") }));
  $("sc-modal-deal-btn")?.addEventListener("click", () => dealFromSavedBands({ limit: 5, statusEl: $("sc-band-status") || $("sc-form-status") }));

  $("sc-unseal-all-btn")?.addEventListener("click", unsealAllRecords);
  $("sc-modal-unseal-btn")?.addEventListener("click", unsealAllRecords);
  $("sc-reseal-btn")?.addEventListener("click", resealAndShuffleRecords);
  $("sc-modal-reseal-btn")?.addEventListener("click", resealAndShuffleRecords);

  $("sc-hide-spoilers")?.addEventListener("change", e => {
    crateState.hideSealedInModal = Boolean(e.target.checked);
    saveCrateState();
    renderManageList();
  });

  $("sc-clear-crate-btn")?.addEventListener("click", () => {
    if (!crateState.records.length) return;
    const snapshot = crateState.records.slice();
    ejectTurntableDisc();
    crateState.records = [];
    saveCrateState();
    renderCollection();
    renderManageList();
    showManageUndo(`Cleared ${snapshot.length} vinyl${snapshot.length === 1 ? "" : "s"} from crate.`, snapshot);
  });

  $("sc-undo-btn")?.addEventListener("click", () => {
    if (!undoState?.records) return;
    crateState.records = undoState.records.map(r => ({ ...r }));
    clearManageUndo();
    saveCrateState();
    renderCollection();
    renderManageList();
    refreshStoredBandPool();
  });

  $("sc-surprise-btn")?.addEventListener("click", () => {
    if (!crateState.records.length) return;
    const pool = crateState.records.filter(r => !r.revealed);
    const list = pool.length ? pool : crateState.records;
    const pick = list[Math.floor(Math.random() * list.length)];
    if (pick) loadRecordOnTurntable(pick.id, { autoplay: true });
  });

  document.querySelectorAll("[data-sc-deck]").forEach(btn => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.scDeck;
      if (!TURNTABLE_MODELS[next]) return;
      crateState.deckModel = next;
      syncToolbarUi();
      saveCrateState();
    });
  });

  $("sc-lid-toggle")?.addEventListener("click", () => {
    crateState.lidOpen = !crateState.lidOpen;
    syncToolbarUi();
    saveCrateState();
  });

  $("sc-angle-toggle")?.addEventListener("click", () => {
    const order = ["elevated", "front", "top"];
    const nextIdx = (order.indexOf(crateState.angleMode) + 1) % order.length;
    crateState.angleMode = order[nextIdx];
    syncToolbarUi();
    saveCrateState();
  });

  $("sc-rpm-toggle")?.addEventListener("click", () => {
    crateState.rpm = crateState.rpm === 33 ? 45 : 33;
    syncToolbarUi();
    saveCrateState();
  });

  $("sc-play-btn")?.addEventListener("click", () => {
    if (!crateState.currentRecordId) return;
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    const audio = getAudioEl();
    if (!audio || !rec) return;

    if (isPlaying) {
      audio.pause();
      setAudioStatus("Paused", "idle");
      setPlayingState(false);
    } else if (audio.src) {
      ensureAudioAnalyser();
      audio.volume = crateState.muted ? 0 : crateState.volume / 100;
      const active = getActiveVinylTrack(rec);
      audio.play().then(() => {
        setAudioStatus(active?.isAlbum ? `Track ${active.trackIndex + 1}/${active.trackCount} · Playing` : "Streaming · Full track", "playing");
        setPlayingState(true);
      }).catch(() => {
        playRecordAudio(rec);
      });
    } else {
      playRecordAudio(rec);
    }
  });

  $("sc-prev-btn")?.addEventListener("click", () => stepTrack(-1));
  $("sc-next-btn")?.addEventListener("click", () => stepTrack(1));
  $("sc-lp-prev-btn")?.addEventListener("click", () => stepCrateRecord(-1));
  $("sc-lp-next-btn")?.addEventListener("click", () => stepCrateRecord(1));
  $("sc-album-tracks")?.addEventListener("click", event => {
    const row = event.target.closest("[data-sc-track-idx]");
    if (row) loadAlbumTrackOnTurntable(Number(row.dataset.scTrackIdx), { autoplay: true });
  });
  $("sc-auto-next")?.addEventListener("change", e => {
    crateState.autoNext = Boolean(e.target.checked);
    saveCrateState();
  });

  $("sc-swap-mirror-btn")?.addEventListener("click", async () => {
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    if (!rec) return;
    const active = getActiveVinylTrack(rec);
    if ($("sc-embed-warning-text")) $("sc-embed-warning-text").textContent = "Searching for an alternate upload…";
    const ok = await findAndSetMirrorForRecord(rec, { trackIndex: active?.trackIndex || 0, autoplay: true });
    if (!ok && $("sc-embed-warning-text")) {
      $("sc-embed-warning-text").textContent = "No alternate upload found — check connection or Open YT Music.";
    }
  });

async function sendVinylToSheet(rec, triggerBtn = null) {
  if (!rec) return;
  const origText = triggerBtn?.textContent || "";
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.textContent = "Sending…";
  }
  try {
    const existing = await loadSession();
    const baseCards = Array.isArray(existing?.cards) && existing.cards.length
      ? existing.cards.slice()
      : DEFAULT_CARDS.map(c => ({ ...c }));
    const count = Math.max(1, Math.min(MAX_CARDS_LIMIT, Number(existing?.count) || baseCards.length));
    const active = baseCards.slice(0, count);
    if (active.length >= MAX_CARDS_LIMIT) {
      setStatus(`Sheet Editor is already at the ${MAX_CARDS_LIMIT}-card limit.`);
      return;
    }
    const isAlbum = Array.isArray(rec.tracks) && rec.tracks.length > 1;
    const links = buildYouTubeLinks(rec.videoId || "");
    const musicUrl = rec.playlistId
      ? buildYouTubePlaylistUrl(rec.playlistId)
      : (rec.url || links.musicUrl || "");
    const coverSrc = sanitizeCoverUrl(rec.coverUrl || "");
    let imgData = { img: null, imgUrl: coverSrc, corsLimited: Boolean(coverSrc) };
    if (coverSrc) {
      try {
        imgData = { ...(await processImageUrl(coverSrc)), imgUrl: coverSrc };
      } catch {
        imgData = { img: coverSrc, imgUrl: coverSrc, corsLimited: true };
      }
    }
    const waxHues = { obsidian: 24, ruby: 350, cobalt: 215, amber: 38, jade: 152, amethyst: 278, pearl: 42 };
    const hue = waxHues[rec.vinylColor] ?? 24;
    const newCard = {
      title: String(rec.title || "Untitled Vinyl").trim(),
      genre: String(rec.genre || (isAlbum ? "Album LP" : "Vinyl")).trim(),
      loc: String(rec.artist || "").trim(),
      year: String(new Date().getFullYear()),
      code: String(rec.pressingCode || "").trim(),
      ...(isAlbum ? { kind: "album" } : {}),
      ...imgData,
      h: hue,
      s: 0.78,
      sk: "vinyl",
      stx: String(rec.pressingCode || "VINYL").trim(),
      nfc: true,
      nfcStyle: "ytmusic",
      ...(musicUrl ? { qrText: musicUrl, nfcUrl: musicUrl } : {}),
      ...(isAlbum ? { notes: `${rec.tracks.length} tracks · SpinCrate Album LP` } : {})
    };
    const nextCards = [...active, newCard];
    await persistSession({
      ...(existing && typeof existing === "object" ? existing : {}),
      v: 1,
      count: nextCards.length,
      cards: nextCards
    });
    setStatus(`Sent "${newCard.title}" to Sheet Editor as Card #${nextCards.length}${musicUrl ? " with scannable QR!" : "!"}`);
    if (triggerBtn) {
      triggerBtn.textContent = "Sent ✓";
      setTimeout(() => {
        if (triggerBtn.isConnected) {
          triggerBtn.disabled = false;
          triggerBtn.textContent = origText || "To Sheet";
        }
      }, 1500);
      return;
    }
  } catch (err) {
    setStatus(`Could not send to Sheet: ${err?.message || err}`);
  }
  if (triggerBtn) {
    triggerBtn.disabled = false;
    triggerBtn.textContent = origText || "To Sheet";
  }
}

  $("sc-eject-btn")?.addEventListener("click", ejectTurntableDisc);
  $("sc-send-sheet-btn")?.addEventListener("click", () => {
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    if (rec) sendVinylToSheet(rec, $("sc-send-sheet-btn"));
  });

  $("sc-mute-btn")?.addEventListener("click", () => {
    crateState.muted = !crateState.muted;
    syncVolumeUi();
    saveCrateState();
  });

  $("sc-volume")?.addEventListener("input", e => {
    crateState.volume = Number(e.target.value) || 0;
    if (crateState.volume > 0 && crateState.muted) crateState.muted = false;
    syncVolumeUi();
    saveCrateState();
  });

  $("sc-seek-bar")?.addEventListener("pointerdown", () => { isSeeking = true; });
  $("sc-seek-bar")?.addEventListener("input", e => {
    const audio = getAudioEl();
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    const active = getActiveVinylTrack(rec);
    const dur = Number(audio?.duration || resolvedDurationHint || active?.track?.duration || 0);
    if (dur > 0) {
      const target = (Number(e.target.value) / 1000) * dur;
      if ($("sc-time-cur")) $("sc-time-cur").textContent = formatPlaybackTime(target);
      if (rec) syncNeedleProgress(rec, target, dur);
    }
  });
  $("sc-seek-bar")?.addEventListener("change", e => {
    isSeeking = false;
    const audio = getAudioEl();
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    const active = getActiveVinylTrack(rec);
    const dur = Number(audio?.duration || resolvedDurationHint || active?.track?.duration || 0);
    if (audio && dur > 0) {
      const target = (Number(e.target.value) / 1000) * dur;
      audio.currentTime = target;
      if (rec) syncNeedleProgress(rec, target, dur, { cueHop: true });
    }
  });

  const audioEl = getAudioEl();
  audioEl?.addEventListener("loadedmetadata", () => {
    const dur = Number(audioEl.duration || resolvedDurationHint || 0);
    if (dur > 0 && $("sc-time-dur")) $("sc-time-dur").textContent = formatPlaybackTime(dur);
  });
  audioEl?.addEventListener("timeupdate", () => {
    if (!crateState.currentRecordId || isSeeking) return;
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    const active = getActiveVinylTrack(rec);
    const cur = Number(audioEl.currentTime || 0);
    const dur = Number(audioEl.duration || resolvedDurationHint || active?.track?.duration || 0);
    if ($("sc-time-cur")) $("sc-time-cur").textContent = formatPlaybackTime(cur);
    if ($("sc-time-dur") && dur > 0) $("sc-time-dur").textContent = formatPlaybackTime(dur);
    if ($("sc-seek-bar") && dur > 0) {
      $("sc-seek-bar").value = String(Math.round((cur / dur) * 1000));
    }
    if (rec) syncNeedleProgress(rec, cur, dur);
  });
  audioEl?.addEventListener("play", () => {
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    const active = getActiveVinylTrack(rec);
    setAudioStatus(active?.isAlbum ? `Track ${active.trackIndex + 1}/${active.trackCount} · Playing` : "Streaming · Full track", "playing");
    setPlayingState(true);
  });
  audioEl?.addEventListener("pause", () => {
    if (!audioEl.ended && crateState.currentRecordId) {
      setAudioStatus("Paused", "idle");
      setPlayingState(false);
    }
  });
  audioEl?.addEventListener("ended", () => {
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    const hasMoreAlbumTracks = Boolean(
      rec && Array.isArray(rec.tracks) && rec.tracks.length > 1 && (rec.currentTrackIndex || 0) < rec.tracks.length - 1
    );
    if (crateState.autoNext && (hasMoreAlbumTracks || crateState.records.length > 1)) {
      stepTrack(1);
    } else {
      setAudioStatus("Track finished", "idle");
      setPlayingState(false);
    }
  });
  audioEl?.addEventListener("error", () => {
    if (!crateState.currentRecordId || !audioEl.getAttribute("src")) return;
    setAudioStatus("Stream error", "error");
    setPlayingState(false);
  });

  // Drag active vinyl OFF turntable deck to stop & eject playback
  $("sc-deck-canvas")?.addEventListener("pointerdown", event => {
    if (!crateState.currentRecordId) return;
    const rec = crateState.records.find(r => r.id === crateState.currentRecordId);
    if (!rec) return;
    event.preventDefault();
    safeSetPointerCapture($("sc-deck-canvas"), event.pointerId);
    dragState = {
      mode: "eject",
      pointerId: event.pointerId,
      recordId: rec.id,
      waxSpec: VINYL_COLORS[rec.vinylColor] || VINYL_COLORS.obsidian,
      code: rec.pressingCode || "LP",
      sourceEl: $("sc-deck-canvas"),
      ghostEl: null,
      startX: event.clientX,
      startY: event.clientY,
      moved: false
    };
  });

  // Pull LP from Rack or Wall onto Turntable drop-zone (single click selects; Spin button loads directly)
  $("sc-collection-pane")?.addEventListener("click", event => {
    const spinBtn = event.target.closest("[data-sc-spin]");
    if (spinBtn) {
      event.stopPropagation();
      loadRecordOnTurntable(spinBtn.dataset.scSpin, { autoplay: true });
    }
  });

  $("sc-collection-pane")?.addEventListener("pointerdown", event => {
    if (event.target.closest("[data-sc-spin]")) return;
    const sleeveEl = event.target.closest(".sc-sleeve");
    if (!sleeveEl) {
      setSelectedRecord("");
      return;
    }
    event.preventDefault();
    const rec = crateState.records.find(r => r.id === sleeveEl.dataset.recordId);
    if (!rec) return;
    safeSetPointerCapture(sleeveEl, event.pointerId);
    sleeveEl.classList.add("is-dragging");
    dragState = {
      mode: "load",
      pointerId: event.pointerId,
      recordId: rec.id,
      sourceEl: sleeveEl,
      ghostEl: null,
      startX: event.clientX,
      startY: event.clientY,
      moved: false
    };
  });

  $("sc-collection-pane")?.addEventListener("dblclick", event => {
    const sleeveEl = event.target.closest(".sc-sleeve");
    if (sleeveEl) loadRecordOnTurntable(sleeveEl.dataset.recordId, { autoplay: true });
  });

  window.addEventListener("pointermove", event => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const dist = Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
    if (dragState.mode === "eject") {
      if (dist > 14) {
        dragState.moved = true;
        if (!dragState.ghostEl) {
          const ghost = document.createElement("div");
          ghost.className = "sc-disc-drag-ghost";
          ghost.style.background = `repeating-radial-gradient(circle, ${dragState.waxSpec.base} 0px, ${dragState.waxSpec.mid} 4px, ${dragState.waxSpec.rim} 8px)`;
          const lbl = document.createElement("div");
          lbl.className = "sc-disc-drag-ghost-label";
          lbl.textContent = dragState.code;
          ghost.append(lbl);
          document.body.append(ghost);
          dragState.ghostEl = ghost;
        }
        dragState.ghostEl.style.left = `${event.clientX}px`;
        dragState.ghostEl.style.top = `${event.clientY}px`;
      }
      return;
    }
    if (dist > 6) {
      dragState.moved = true;
      if (!dragState.ghostEl) {
        const ghost = dragState.sourceEl.cloneNode(true);
        ghost.classList.remove("is-dragging");
        ghost.classList.add("sc-sleeve-drag-ghost");
        document.body.append(ghost);
        dragState.ghostEl = ghost;
      }
      dragState.ghostEl.style.left = `${event.clientX}px`;
      dragState.ghostEl.style.top = `${event.clientY}px`;
      const zoneRect = $("sc-turntable-zone")?.getBoundingClientRect();
      const overZone = Boolean(
        zoneRect &&
        event.clientX >= zoneRect.left &&
        event.clientX <= zoneRect.right &&
        event.clientY >= zoneRect.top &&
        event.clientY <= zoneRect.bottom
      );
      $("sc-turntable-zone")?.classList.toggle("is-drop-ready", overZone);
    }
  });

  ["pointerup", "pointercancel"].forEach(evName => {
    window.addEventListener(evName, event => {
      if (!dragState || event.pointerId !== dragState.pointerId) return;
      const curDrag = dragState;
      curDrag.sourceEl?.classList.remove("is-dragging");
      curDrag.ghostEl?.remove();
      $("sc-turntable-zone")?.classList.remove("is-drop-ready");

      if (curDrag.mode === "eject") {
        const deckRect = $("sc-turntable-deck")?.getBoundingClientRect();
        const outsideDeck = Boolean(
          deckRect &&
          (event.clientX < deckRect.left ||
            event.clientX > deckRect.right ||
            event.clientY < deckRect.top ||
            event.clientY > deckRect.bottom)
        );
        const dragDist = Math.hypot(event.clientX - curDrag.startX, event.clientY - curDrag.startY);
        if (curDrag.moved && (outsideDeck || dragDist > 85)) {
          ejectTurntableDisc();
        }
        dragState = null;
        return;
      }

      const zoneRect = $("sc-turntable-zone")?.getBoundingClientRect();
      const droppedOnTurntable = Boolean(
        zoneRect &&
        event.clientX >= zoneRect.left &&
        event.clientX <= zoneRect.right &&
        event.clientY >= zoneRect.top &&
        event.clientY <= zoneRect.bottom
      );
      if (curDrag.moved && droppedOnTurntable) {
        loadRecordOnTurntable(curDrag.recordId, { autoplay: true });
      } else if (!curDrag.moved) {
        setSelectedRecord(selectedRecordId === curDrag.recordId ? "" : curDrag.recordId);
      }
      dragState = null;
    });
  });

  // Crate Manager modal events
  $("sc-manage-btn")?.addEventListener("click", () => openManageModal("tracks"));
  $("sc-manage-close")?.addEventListener("click", () => { $("sc-manage-modal").hidden = true; });
  $("sc-manage-modal")?.addEventListener("click", e => {
    if (e.target === $("sc-manage-modal")) $("sc-manage-close")?.click();
  });
  $("sc-cancel-edit")?.addEventListener("click", resetForm);
  $("sc-fetch-yt")?.addEventListener("click", fetchYouTubeMetadata);
  $("sc-check-embed")?.addEventListener("click", checkFormEmbedStatus);
  $("sc-manage-search")?.addEventListener("input", e => {
    manageSearchQuery = String(e.target.value || "");
    renderManageList();
  });
  const updateMirrorHref = () => {
    if ($("sc-form-mirror")) {
      $("sc-form-mirror").href = buildYouTubeMirrorSearchUrl($("sc-in-artist")?.value || "", $("sc-in-title")?.value || "");
    }
  };
  $("sc-in-title")?.addEventListener("input", updateMirrorHref);
  $("sc-in-artist")?.addEventListener("input", updateMirrorHref);
  $("sc-in-url")?.addEventListener("change", () => {
    const raw = $("sc-in-url")?.value || "";
    const playlistId = parseYouTubePlaylistId(raw);
    const vid = parseYouTubeVideoId(raw);
    if ((playlistId && playlistId !== pendingFormPlaylistId) || (vid && !$("sc-in-title")?.value)) {
      fetchYouTubeMetadata();
    }
  });
  $("sc-record-form")?.addEventListener("submit", handleFormSubmit);

  $("sc-manage-list")?.addEventListener("click", async event => {
    const btn = event.target.closest("[data-sc-act]");
    const row = event.target.closest(".sc-manage-row");
    if (!btn || !row) return;
    const rec = crateState.records.find(r => r.id === row.dataset.recordId);
    if (!rec) return;
    const act = btn.dataset.scAct;

    if (act === "spin") {
      $("sc-manage-modal").hidden = true;
      loadRecordOnTurntable(rec.id, { autoplay: true });
    } else if (act === "send-sheet") {
      await sendVinylToSheet(rec, btn);
    } else if (act === "mirror") {
      btn.disabled = true;
      btn.textContent = "Searching…";
      const ok = await findAndSetMirrorForRecord(rec, { autoplay: crateState.currentRecordId === rec.id });
      btn.disabled = false;
      btn.textContent = ok ? "Swapped ✓" : "No Mirror";
      if ($("sc-form-status")) {
        $("sc-form-status").textContent = ok
          ? `Swapped "${rec.title}" to playable mirror (${rec.videoId})`
          : `No alternative mirror found for "${rec.title}".`;
      }
    } else if (act === "toggle-seal") {
      rec.revealed = !rec.revealed;
      if (!rec.revealed && crateState.currentRecordId === rec.id) ejectTurntableDisc();
      saveCrateState();
      renderCollection();
      renderManageList();
    } else if (act === "edit") {
      pendingFormPlaylistId = rec.playlistId || "";
      pendingFormTracks = Array.isArray(rec.tracks) ? rec.tracks.slice() : [];
      $("sc-edit-id").value = rec.id;
      $("sc-in-url").value = rec.url || buildYouTubeLinks(rec.videoId).musicUrl;
      $("sc-in-title").value = rec.title;
      $("sc-in-artist").value = rec.artist;
      if ($("sc-in-genre")) $("sc-in-genre").value = rec.genre || "";
      $("sc-in-color").value = rec.vinylColor;
      $("sc-in-code").value = rec.pressingCode;
      $("sc-in-cover").value = rec.coverUrl;
      $("sc-cancel-edit").hidden = false;
      $("sc-submit-btn").textContent = "Update Vinyl";
      $("sc-form-status").textContent = `Editing ${rec.title}`;
      renderFormPlaylistPreview(pendingFormTracks);
      updateMirrorHref();
      switchManageTab("add");
    } else if (act === "delete") {
      const snapshot = crateState.records.slice();
      crateState.records = crateState.records.filter(r => r.id !== rec.id);
      if (crateState.currentRecordId === rec.id) ejectTurntableDisc();
      saveCrateState();
      renderCollection();
      renderManageList();
      refreshStoredBandPool();
      showManageUndo(`Removed "${crateState.hideSealedInModal && !rec.revealed ? rec.pressingCode : rec.title}".`, snapshot);
    }
  });

  const updateEngineButtons = ver => {
    const label = ver ? `Audio Engine (${ver})` : "Audio Engine";
    if ($("sc-update-engine-btn")) $("sc-update-engine-btn").textContent = label;
  };

  window.addEventListener("ticketstudio:appmeta", event => {
    updateEngineButtons(event.detail?.ytdlpVersion);
  });

  async function triggerAudioEngineUpdate(statusEl) {
    const btnModal = $("sc-update-engine-btn");
    const btnWarn = $("sc-embed-update-engine");
    [btnModal, btnWarn].forEach(b => { if (b) b.disabled = true; });
    if (statusEl) statusEl.textContent = "Updating yt-dlp audio engine from PyPI…";
    try {
      const resp = await fetch("/api/yt-audio/update-engine", { method: "POST" });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      updateEngineButtons(data.version);
      if (statusEl) {
        statusEl.textContent = data.alreadyLatest
          ? `Audio engine already at latest (${data.version}).`
          : `Updated audio engine to yt-dlp ${data.version}! Try playing again.`;
      }
    } catch (err) {
      if (statusEl) statusEl.textContent = `Audio engine update failed: ${err.message || err}`;
    } finally {
      [btnModal, btnWarn].forEach(b => { if (b) b.disabled = false; });
    }
  }

  const syncCookieConfigUi = cfg => {
    const browser = String(cfg?.cookieBrowser || "");
    const hasFile = Boolean(cfg?.hasCookieFile);
    if ($("sc-cookie-browser")) $("sc-cookie-browser").value = browser;
    if ($("sc-warn-cookie-browser")) $("sc-warn-cookie-browser").value = browser;
    const label = hasFile ? "cookies.txt ✓" : "cookies.txt";
    if ($("sc-upload-cookies-btn")) $("sc-upload-cookies-btn").textContent = label;
    if ($("sc-warn-cookies-btn")) $("sc-warn-cookies-btn").textContent = hasFile ? "Replace cookies.txt" : "Import cookies.txt";
  };

  fetch("/api/yt-audio/config").then(r => (r.ok ? r.json() : null)).then(cfg => {
    if (cfg?.ok) syncCookieConfigUi(cfg);
  }).catch(() => {});

  async function saveAudioCookieConfig(payload, statusEl) {
    try {
      const resp = await fetch("/api/yt-audio/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      syncCookieConfigUi(data);
      prefetchedVideoIds.clear();
      if (statusEl) {
        statusEl.textContent = data.hasCookieFile
          ? "Saved YouTube cookies.txt — click Play to retry."
          : (data.cookieBrowser ? `Using ${data.cookieBrowser} cookies — click Play to retry.` : "Browser cookies disabled.");
      }
    } catch (err) {
      if (statusEl) statusEl.textContent = `Cookie settings failed: ${err.message || err}`;
    }
  }

  $("sc-cookie-browser")?.addEventListener("change", e => {
    saveAudioCookieConfig({ cookieBrowser: e.target.value }, $("sc-audio-config-status") || $("sc-form-status"));
  });
  $("sc-warn-cookie-browser")?.addEventListener("change", e => {
    saveAudioCookieConfig({ cookieBrowser: e.target.value }, $("sc-embed-warning-text"));
  });
  $("sc-upload-cookies-btn")?.addEventListener("click", () => $("sc-cookies-file")?.click());
  $("sc-warn-cookies-btn")?.addEventListener("click", () => $("sc-cookies-file")?.click());
  $("sc-cookies-file")?.addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await saveAudioCookieConfig({ cookiesText: text }, !$("sc-embed-warning")?.hidden ? $("sc-embed-warning-text") : ($("sc-audio-config-status") || $("sc-form-status")));
    } finally {
      e.target.value = "";
    }
  });

  $("sc-update-engine-btn")?.addEventListener("click", () => triggerAudioEngineUpdate($("sc-audio-config-status") || $("sc-form-status")));
  $("sc-embed-update-engine")?.addEventListener("click", () => triggerAudioEngineUpdate($("sc-embed-warning-text")));

  $("sc-seed-btn")?.addEventListener("click", () => {
    crateState.records = shuffleArrayCopy(STARTER_VINYLS.map((r, i) => normalizeVinylRecord(r, i)));
    saveCrateState();
    renderCollection();
    renderManageList();
    refreshStoredBandPool();
  });

  $("sc-export-json")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ version: 1, records: crateState.records }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spincrate-collection.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $("sc-import-btn")?.addEventListener("click", () => $("sc-import-file")?.click());
  $("sc-import-file")?.addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const rows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.records) ? parsed.records : null);
      if (!rows) throw new Error("Invalid crate JSON");
      crateState.records = rows.map((r, i) => normalizeVinylRecord(r, i)).filter(r => r.videoId);
      saveCrateState();
      renderCollection();
      renderManageList();
      refreshStoredBandPool();
      if ($("sc-form-status")) $("sc-form-status").textContent = `Imported ${crateState.records.length} vinyls!`;
    } catch {
      if ($("sc-form-status")) $("sc-form-status").textContent = "Could not parse imported JSON.";
    } finally {
      e.target.value = "";
    }
  });

  window.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (!$("sc-artist-popover")?.hidden) {
        $("sc-artist-popover").hidden = true;
        $("sc-bands-btn")?.setAttribute("aria-expanded", "false");
        return;
      }
      if (!$("sc-manage-modal")?.hidden) $("sc-manage-close")?.click();
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (event.key === " " && crateState.currentRecordId) {
      event.preventDefault();
      $("sc-play-btn")?.click();
    } else if (event.key === "ArrowRight" || event.key === "n" || event.key === "N") {
      event.preventDefault();
      stepTrack(1);
    } else if (event.key === "ArrowLeft" || event.key === "p" || event.key === "P") {
      event.preventDefault();
      stepTrack(-1);
    } else if (event.key === "m" || event.key === "M") {
      event.preventDefault();
      $("sc-mute-btn")?.click();
    }
  });
}

function init() {
  hydrateIcons();
  bindTapTooltips();
  loadCrateState();
  const deckCanvas = $("sc-deck-canvas");
  if (deckCanvas) {
    deck3d = createSpinCrate3DController(deckCanvas, {
      onUnavailable: () => {
        deckCanvas.hidden = true;
        if ($("sc-deck-fallback")) $("sc-deck-fallback").hidden = false;
      }
    });
  }
  bindEvents();
  syncToolbarUi();
  renderCollection();
  syncTurntableUi();
  refreshStoredBandPool();
  if (crateState.currentRecordId) {
    const cur = crateState.records.find(r => r.id === crateState.currentRecordId);
    const active = getActiveVinylTrack(cur);
    if (active?.track?.videoId) warmAudioStream(active.track.videoId);
  }
}

init();
