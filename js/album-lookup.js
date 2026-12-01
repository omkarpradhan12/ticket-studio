import { DEFAULT_CARDS, SET0, blankCard, clearSession, loadSession, persistSession } from "./storage.js?v=phase10m";
import { populateThemeSelect } from "./themes.js?v=phase10m";
import { FONTCSS, injectFonts } from "./fonts.js?v=phase10m";
import { processImageFile, processImageUrl } from "./image-utils.js?v=phase10m";
import { CW, abbr, computeLayout, hueOf, renderCard } from "./svg-engine.js?v=phase10m";
import { rasterizeSvg, triggerDownload } from "./export.js?v=phase10m";
import { bindTapTooltips, hydrateIcons, iconMarkup } from "./icons.mjs?v=phase10m";
import {
  ALBUM_LOOKUP_CONFIG,
  fetchAlbumCoverArt,
  searchOnlineAlbums
} from "./album-lookup-providers.mjs?v=phase10m";

const $ = id => document.getElementById(id);
const MAX_CARDS = 300;
const ALBUM_PROVIDER_NAMES = {
  musicbrainz: "MusicBrainz",
  itunes: "iTunes / Apple Music",
  wikipedia: "Wikipedia"
};

let activeResults = [];
let selectedMatchId = "";
let draftCover = null; // { img, imgUrl, corsLimited, h, s, iw, ih }
let lastTransfer = null;
let sessionState = { existing: null, cards: DEFAULT_CARDS.map(c => ({ ...c })), count: DEFAULT_CARDS.length, settings: undefined };
let lastSearchQuery = "";
let searchPhase = "idle"; // "idle" | "loading" | "results" | "empty" | "error"
let lastErrorMessage = "";
let activeAlbumFilter = "all"; // "all" | "studio" | "live-comp" | "ep-single"
let activeAlbumSort = "default"; // "default" | "year-desc" | "year-asc" | "title"
let inlineAlbumFilterText = "";

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function setStatus(text, { showRetry = false } = {}) {
  $("alb-status").textContent = text;
  $("alb-recovery").hidden = !showRetry;
}

function syncToolbarQuery() {
  const pill = $("alb-toolbar-query");
  if (!pill) return;
  if (lastSearchQuery) {
    pill.hidden = false;
    pill.textContent = `“${lastSearchQuery}”`;
  } else {
    pill.hidden = true;
    pill.textContent = "";
  }
}

function syncClearButton() {
  const btn = $("alb-clear-btn");
  const q = $("alb-query");
  const a = $("alb-artist");
  if (btn) btn.hidden = !((q?.value.trim().length || 0) || (a?.value.trim().length || 0));
}

function renderSelectedSummary(item) {
  const summary = $("alb-detail-summary");
  if (!summary) return;
  if (!item) {
    summary.hidden = true;
    summary.replaceChildren();
    return;
  }
  const pills = [
    item.artistName && `<span class="lk-meta-chip">${escapeHtml(item.artistName)}</span>`,
    item.year && `<span class="lk-meta-chip">${escapeHtml(item.year)}</span>`,
    item.releaseType && `<span class="lk-meta-chip">${escapeHtml(item.releaseType)}</span>`,
    item.disambiguation && `<span class="lk-meta-chip">${escapeHtml(item.disambiguation)}</span>`
  ].filter(Boolean).join("");
  summary.hidden = false;
  summary.innerHTML = `
    <div class="lk-summary-title">${escapeHtml(item.albumName)}</div>
    ${pills ? `<div class="lk-summary-chips">${pills}</div>` : ""}`;
}

function setBusy(busy) {
  $("alb-search-btn").disabled = busy || !ALBUM_LOOKUP_CONFIG.enabled;
  $("alb-search-btn").setAttribute("aria-busy", String(busy));
}

function buildAlbumCardObject() {
  const rawTitle = $("alb-title").value.trim();
  const rawArtist = $("alb-artist-field").value.trim();
  const title = rawTitle || "Album Name";
  const loc = rawArtist || "Artist Name";
  const year = $("alb-year").value.trim() || "2026";
  const code = $("alb-code").value.trim() || abbr(rawArtist || rawTitle || loc);
  return {
    ...blankCard(),
    kind: "album",
    title,
    genre: "",
    loc,
    year,
    code,
    h: draftCover?.h ?? hueOf(title),
    s: draftCover?.s ?? 0.72,
    ...(draftCover || {})
  };
}

function renderAlbumSvg({ embeddedFonts = false } = {}) {
  const card = buildAlbumCardObject();
  const layout = computeLayout(sessionState.settings?.paper || "a4", sessionState.settings?.cardSize || "ticket");
  const style = $("alb-theme").value || sessionState.settings?.style || "cream";
  const inner = renderCard(card, 0, {
    ...SET0,
    ...(sessionState.settings || {}),
    lay: layout,
    style,
    themeForce: style,
    one: true,
    drag: false,
    cropMarks: false,
    moveStamps: false
  });
  const ch = layout.CH || 239;
  const defsFonts = embeddedFonts ? `<defs><style>${FONTCSS}</style></defs>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 ${CW + 12} ${ch + 12}" width="${(CW + 12) * 3}" height="${(ch + 12) * 3}">${defsFonts}<rect x="-6" y="-6" width="${CW + 12}" height="${ch + 12}" fill="#fff"/>${inner}</svg>`;
}

function refreshLivePreview() {
  const box = $("alb-svg-preview");
  if (box) box.innerHTML = renderAlbumSvg({ embeddedFonts: false });
}

function syncDraftCoverUi() {
  const thumb = $("alb-thumb");
  const clearBtn = $("alb-clear-cover");
  const statusEl = $("alb-photo-status");
  const src = draftCover?.img || draftCover?.imgUrl || "";
  if (src) {
    thumb.textContent = "";
    thumb.style.backgroundImage = `url(${JSON.stringify(String(src))})`;
    clearBtn.hidden = false;
    statusEl.textContent = draftCover.corsLimited
      ? "Cover ready (host limits canvas pixel reads — uses default accent)."
      : "Cover ready with sampled accent color.";
  } else {
    thumb.style.backgroundImage = "";
    thumb.textContent = "No cover art";
    clearBtn.hidden = true;
    statusEl.textContent = "";
  }
  refreshLivePreview();
}

function populateDraftFromAlbum(item) {
  selectedMatchId = item.id;
  $("alb-title").value = item.albumName || "";
  $("alb-artist-field").value = item.artistName || "";
  $("alb-year").value = item.year || "";
  delete $("alb-code").dataset.manual;
  $("alb-code").value = item.code || abbr(item.artistName || item.albumName || "");
  $("alb-source-pill").hidden = false;
  $("alb-source-pill").textContent = item.licenseNote || item.source || "";
  renderSelectedSummary(item);
  const hasManualUpload = Boolean(String(draftCover?.img || "").startsWith("data:"));
  if (item.coverUrl && !hasManualUpload && $("alb-url").value.trim() !== item.coverUrl) {
    $("alb-url").value = item.coverUrl;
    loadCoverUrl(item.coverUrl, item.licenseNote, item.id);
  }
  renderResults();
  refreshLivePreview();
}

function classifyReleaseBucket(item) {
  const rt = String(item?.releaseType || "Album").toLowerCase();
  if (/\b(ep|single)\b/.test(rt)) return "ep-single";
  if (/\b(live|compilation|remix|soundtrack|demo|dj-mix)\b/.test(rt) || rt.includes("·")) return "live-comp";
  return "studio";
}

function getFilteredAlbumResults() {
  const needle = inlineAlbumFilterText.trim().toLowerCase();
  let list = activeResults.filter(item => {
    if (activeAlbumFilter !== "all" && classifyReleaseBucket(item) !== activeAlbumFilter) return false;
    if (!needle) return true;
    return [item.albumName, item.artistName, item.releaseType, item.genre, item.disambiguation, item.year]
      .some(v => String(v || "").toLowerCase().includes(needle));
  });
  if (activeAlbumSort === "year-desc") {
    list = list.slice().sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
  } else if (activeAlbumSort === "year-asc") {
    list = list.slice().sort((a, b) => (Number(a.year) || 9999) - (Number(b.year) || 9999));
  } else if (activeAlbumSort === "title") {
    list = list.slice().sort((a, b) => String(a.albumName || "").localeCompare(String(b.albumName || "")));
  }
  return list;
}

function syncAlbumFilterBar() {
  const bar = $("alb-filter-bar");
  if (!bar) return;
  bar.hidden = !(searchPhase === "results" && activeResults.length > 0);
  if (bar.hidden) return;
  const labelMap = { all: "All", studio: "Studio Albums", "live-comp": "Live / Compilations", "ep-single": "EPs & Singles" };
  bar.querySelectorAll("[data-alb-filter]").forEach(btn => {
    const key = btn.dataset.albFilter;
    const count = key === "all"
      ? activeResults.length
      : activeResults.filter(item => classifyReleaseBucket(item) === key).length;
    btn.textContent = `${labelMap[key] || key} (${count})`;
    btn.setAttribute("aria-pressed", String(key === activeAlbumFilter));
  });
}

function resetAlbumResultFilters() {
  activeAlbumFilter = "all";
  activeAlbumSort = "default";
  inlineAlbumFilterText = "";
  if ($("alb-inline-filter")) $("alb-inline-filter").value = "";
  if ($("alb-sort")) $("alb-sort").value = "default";
}

function renderResults() {
  syncAlbumFilterBar();
  syncToolbarQuery();
  const container = $("alb-results");
  if (searchPhase === "loading") {
    $("alb-match-count").textContent = "0";
    container.innerHTML = `
      <div class="lk-state-box is-loading">
        <div class="lk-spinner" aria-hidden="true"></div>
        <div class="lk-state-title">Searching albums for “${escapeHtml(lastSearchQuery)}”…</div>
        <p class="lk-state-text">Querying ${escapeHtml(ALBUM_PROVIDER_NAMES[$("alb-provider")?.value] || "provider")} for matching releases &amp; artwork.</p>
      </div>
      <div class="lk-skeleton-list" aria-hidden="true">
        ${Array.from({ length: 3 }, () => `
          <div class="lk-skeleton-card">
            <div class="lk-skeleton-art"></div>
            <div class="lk-skeleton-lines">
              <div class="lk-skeleton-line w-60"></div>
              <div class="lk-skeleton-line w-85"></div>
              <div class="lk-skeleton-line w-40"></div>
            </div>
          </div>`).join("")}
      </div>`;
    return;
  }
  if (searchPhase === "error") {
    $("alb-match-count").textContent = "0";
    container.innerHTML = `
      <div class="lk-state-box is-error" role="alert">
        <span class="lk-state-icon">${iconMarkup("close")}</span>
        <div class="lk-state-title">Album search failed</div>
        <p class="lk-state-text">${escapeHtml(lastErrorMessage || "Album lookup failed.")}</p>
        <div class="lk-state-actions">
          <button class="g sm" type="button" data-alb-retry>${iconMarkup("reset")} Retry</button>
          <button class="g sm" type="button" data-alb-fast>Try iTunes</button>
          <button class="g sm" type="button" data-alb-wiki>Try Wikipedia</button>
        </div>
      </div>`;
    return;
  }
  if (!activeResults.length) {
    $("alb-match-count").textContent = "0";
    if (searchPhase === "empty" && lastSearchQuery) {
      container.innerHTML = `
        <div class="lk-state-box is-empty-results">
          <span class="lk-state-icon">${iconMarkup("album")}</span>
          <div class="lk-state-title">No albums matched “${escapeHtml(lastSearchQuery)}”</div>
          <p class="lk-state-text">Try searching by artist name alone (leaving Album blank) or switch to iTunes or Wikipedia.</p>
          <div class="lk-state-actions">
            <button class="g sm" type="button" data-alb-fast>Try iTunes</button>
            <button class="g sm" type="button" data-alb-wiki>Try Wikipedia</button>
          </div>
        </div>`;
      return;
    }
    container.innerHTML = `
      <div class="lk-state-box is-empty">
        <span class="lk-state-icon">${iconMarkup("album")}</span>
        <div class="lk-state-title">Search for albums &amp; cover art</div>
        <p class="lk-state-text">Enter an album name, an artist name, or pick a popular search on the left to inspect releases and preview live Album Cards.</p>
      </div>`;
    return;
  }
  const filtered = getFilteredAlbumResults();
  const isFiltered = activeAlbumFilter !== "all" || Boolean(inlineAlbumFilterText.trim());
  $("alb-match-count").textContent = isFiltered ? `${filtered.length} of ${activeResults.length}` : String(activeResults.length);
  if (!filtered.length) {
    container.innerHTML = `
      <div class="lk-state-box is-empty-results">
        <span class="lk-state-icon">${iconMarkup("album")}</span>
        <div class="lk-state-title">No loaded albums fit your active filter</div>
        <p class="lk-state-text">Try clearing the text filter or switching back to All (${activeResults.length}).</p>
        <div class="lk-state-actions">
          <button class="g sm" type="button" data-alb-reset-filter>Show all albums</button>
        </div>
      </div>`;
    return;
  }
  container.innerHTML = filtered.map(item => {
    const selected = item.id === selectedMatchId;
    const genreLabel = item.genre || (item.source === "iTunes" ? item.disambiguation : "");
    const tags = [
      item.year ? `<span class="lk-result-tag">${escapeHtml(item.year)}</span>` : `<span class="lk-result-tag is-muted">Year unlisted</span>`,
      item.releaseType && `<span class="lk-result-tag is-type">${escapeHtml(item.releaseType)}</span>`,
      genreLabel && `<span class="lk-result-tag">${escapeHtml(genreLabel)}</span>`,
      item.trackCount ? `<span class="lk-result-tag">${item.trackCount} tracks</span>` : ""
    ].filter(Boolean);
    const artMarkup = item.coverUrl
      ? `<div class="lk-result-art lk-result-art--album"><img src="${escapeHtml(item.coverUrl)}" alt="${escapeHtml(item.albumName)} cover" loading="lazy" onerror="this.parentElement.classList.add('is-missing');this.remove()"></div>`
      : `<div class="lk-result-art lk-result-art--album is-missing" aria-hidden="true">${iconMarkup("album")}</div>`;
    return `
      <button type="button" class="lookup-result-card lk-result-item${selected ? " is-selected" : ""}" data-match-id="${escapeHtml(item.id)}" aria-pressed="${selected}">
        ${artMarkup}
        <div class="lk-result-body">
          <div class="lookup-result-top">
            <strong class="lk-result-title">${escapeHtml(item.albumName)}</strong>
            <span class="lookup-pill">${escapeHtml(item.source)}${item.score ? ` · ${item.score}%` : ""}</span>
          </div>
          <div class="lk-result-artist">${escapeHtml(item.artistName || "Unknown artist")}</div>
          <div class="lk-result-tags">${tags.join("")}</div>
        </div>
      </button>`;
  }).join("");
}

async function runAlbumSearch(overrideProvider = null) {
  if (!ALBUM_LOOKUP_CONFIG.enabled) return;
  const query = $("alb-query").value.trim();
  const artist = $("alb-artist").value.trim();
  syncClearButton();
  if (!query && !artist) {
    setStatus("Type an album name or artist name before searching.");
    $("alb-artist").focus();
    return;
  }
  if (overrideProvider) $("alb-provider").value = overrideProvider;
  resetAlbumResultFilters();
  const provider = $("alb-provider").value || "musicbrainz";
  const providerLabel = ALBUM_PROVIDER_NAMES[provider] || provider;
  const displayQuery = query && artist ? `${query} — ${artist}` : (query || artist);
  lastSearchQuery = displayQuery;
  lastErrorMessage = "";
  searchPhase = "loading";
  renderResults();
  setBusy(true);
  setStatus(
    !query && artist
      ? `Searching ${providerLabel} albums by “${artist}”…`
      : `Searching ${providerLabel} albums for “${displayQuery}”…`
  );
  try {
    const res = await searchOnlineAlbums(query, { artist, provider });
    activeResults = res.results;
    searchPhase = res.results.length ? "results" : "empty";
    renderResults();
    if (!res.results.length) {
      renderSelectedSummary(null);
      setStatus(`No albums matched “${displayQuery}”.`, { showRetry: true });
    } else {
      setStatus(`Found ${res.results.length} album${res.results.length === 1 ? "" : "s"}${!query && artist ? ` by ${artist}` : ""}${res.fromCache ? " (cached)" : ""}.`);
      populateDraftFromAlbum(res.results[0]);
    }
  } catch (err) {
    activeResults = [];
    searchPhase = "error";
    lastErrorMessage = err instanceof Error ? err.message : "Album lookup failed.";
    renderSelectedSummary(null);
    renderResults();
    setStatus(lastErrorMessage, { showRetry: true });
  } finally {
    setBusy(false);
  }
}

async function fetchCoverArt() {
  const albumName = $("alb-title").value.trim() || $("alb-query").value.trim();
  const artistName = $("alb-artist-field").value.trim() || $("alb-artist").value.trim();
  const match = activeResults.find(r => r.id === selectedMatchId);
  if (!albumName && !match?.mbid) {
    $("alb-photo-status").textContent = "Enter or select an album first.";
    return;
  }
  const btn = $("alb-fetch-cover");
  btn.disabled = true;
  $("alb-photo-status").textContent = "Checking Cover Art Archive / Wikipedia for album artwork…";
  try {
    const found = await fetchAlbumCoverArt({
      mbid: match?.mbid || "",
      albumName,
      artistName,
      wikiPageTitle: match?.wikiPageTitle || "",
      coverUrl: match?.coverUrl || "",
      source: match?.source || ""
    });
    if (!found || !found.coverUrl) {
      $("alb-photo-status").textContent = "No cover art found online. Paste a direct URL or upload an image.";
      return;
    }
    $("alb-url").value = found.coverUrl;
    await loadCoverUrl(found.coverUrl, found.licenseNote);
  } catch (err) {
    $("alb-photo-status").textContent = err instanceof Error ? err.message : "Could not load cover art.";
  } finally {
    btn.disabled = false;
  }
}

async function loadCoverUrl(url, note = "", expectMatchId = "") {
  const cleanUrl = String(url || "").trim();
  if (!cleanUrl) return;
  try {
    const imgData = await processImageUrl(cleanUrl);
    if (expectMatchId && selectedMatchId !== expectMatchId) return;
    draftCover = { ...imgData, imgUrl: cleanUrl };
    syncDraftCoverUi();
    if (note) $("alb-photo-status").textContent += ` (${note})`;
  } catch {
    if (expectMatchId && selectedMatchId !== expectMatchId) return;
    draftCover = { img: cleanUrl, imgUrl: cleanUrl, corsLimited: true };
    syncDraftCoverUi();
    if (note) $("alb-photo-status").textContent += ` ${note}`;
  }
}

async function refreshSheetPreview() {
  const existing = await loadSession();
  const cards = Array.isArray(existing?.cards) && existing.cards.length
    ? existing.cards
    : DEFAULT_CARDS.map(c => ({ ...c }));
  const count = Math.max(1, Math.min(MAX_CARDS, Number(existing?.count) || cards.length));
  sessionState = { existing, cards, count, settings: existing?.settings };
  if (sessionState.settings?.style && $("alb-theme").querySelector(`option[value="${CSS.escape(sessionState.settings.style)}"]`)) {
    $("alb-theme").value = sessionState.settings.style;
  }

  $("alb-sheet-count").textContent = count;
  const sel = $("alb-fill-target");
  const prev = sel.value;
  sel.innerHTML = Array.from({ length: count }, (_, idx) => {
    const c = cards[idx] || {};
    return `<option value="${idx}">Card ${idx + 1} · ${escapeHtml(c.title || "Untitled")}${c.kind === "album" ? " [Album]" : ""}</option>`;
  }).join("");
  if (prev && Number(prev) < count) sel.value = prev;

  $("alb-sheet-list").innerHTML = cards.slice(0, count).map((c, idx) => `
    <div class="lookup-sheet-item">
      <strong>#${idx + 1}</strong>
      <span>${escapeHtml(c.title || "Untitled")}</span>
      <span class="hint">${escapeHtml([c.kind === "album" ? "Album" : c.genre, c.loc, c.year].filter(Boolean).join(" · ") || "Empty")}</span>
    </div>`).join("");
  refreshLivePreview();
}

async function commitAddAsNew() {
  const title = $("alb-title").value.trim();
  if (!title) {
    setStatus("Enter an Album name before adding to the sheet.");
    $("alb-title").focus();
    return;
  }
  await refreshSheetPreview();
  if (sessionState.count >= MAX_CARDS) {
    setStatus(`Your sheet already has the maximum ${MAX_CARDS} cards.`);
    return;
  }
  const active = sessionState.cards.slice(0, sessionState.count);
  const newCard = buildAlbumCardObject();
  const nextCards = [...active, newCard];
  const saved = await persistSession({
    v: 1,
    count: nextCards.length,
    settings: sessionState.settings,
    cards: nextCards
  });
  if (saved === "Not saved") {
    setStatus("Could not save to storage.");
    return;
  }
  lastTransfer = { existing: sessionState.existing };
  $("alb-transfer-message").textContent = `Added album “${title}” as Card #${nextCards.length}.`;
  $("alb-transfer-toast").hidden = false;
  await refreshSheetPreview();
}

async function commitFillExisting() {
  const title = $("alb-title").value.trim();
  const artist = $("alb-artist-field").value.trim();
  const year = $("alb-year").value.trim();
  const code = $("alb-code").value.trim() || abbr(artist || title);
  if (!title && !artist && !year && !draftCover) {
    setStatus("Enter or pick album details first.");
    return;
  }
  await refreshSheetPreview();
  const targetIdx = Math.max(0, Math.min(sessionState.count - 1, Number($("alb-fill-target").value) || 0));
  const overwrite = $("alb-overwrite").checked;
  const active = sessionState.cards.slice(0, sessionState.count);
  const cur = active[targetIdx] || {};
  const updated = {
    ...cur,
    kind: "album",
    title: overwrite || !String(cur.title || "").trim() ? (title || cur.title) : cur.title,
    loc: overwrite || !String(cur.loc || "").trim() ? (artist || cur.loc) : cur.loc,
    year: overwrite || !String(cur.year || "").trim() ? (year || cur.year) : cur.year,
    code: overwrite || !String(cur.code || "").trim() ? (code || cur.code) : cur.code
  };
  if (draftCover) {
    const hasPhoto = Boolean(cur.img || cur.imgUrl);
    if (overwrite || !hasPhoto) Object.assign(updated, draftCover);
  }
  const nextCards = active.map((c, idx) => idx === targetIdx ? updated : c);
  const saved = await persistSession({
    v: 1,
    count: nextCards.length,
    settings: sessionState.settings,
    cards: nextCards
  });
  if (saved === "Not saved") {
    setStatus("Could not save updated card.");
    return;
  }
  lastTransfer = { existing: sessionState.existing };
  $("alb-transfer-message").textContent = `Updated Card #${targetIdx + 1} as Album (“${updated.title || "Untitled"}”).`;
  $("alb-transfer-toast").hidden = false;
  await refreshSheetPreview();
}

async function undoLastTransfer() {
  if (!lastTransfer) return;
  const res = lastTransfer.existing
    ? await persistSession(lastTransfer.existing)
    : (await clearSession() ? "Saved" : "Not saved");
  if (res === "Not saved") return;
  lastTransfer = null;
  $("alb-transfer-toast").hidden = true;
  await refreshSheetPreview();
  setStatus("Last album update undone.");
}

function init() {
  injectFonts();
  hydrateIcons();
  bindTapTooltips();
  populateThemeSelect($("alb-theme"), false);
  if (!ALBUM_LOOKUP_CONFIG.enabled) {
    $("alb-disabled-banner").hidden = false;
    setBusy(true);
  }
  $("alb-form").addEventListener("submit", event => {
    event.preventDefault();
    runAlbumSearch();
  });
  $("alb-retry-btn").addEventListener("click", () => runAlbumSearch());
  $("alb-fast-fallback-btn")?.addEventListener("click", () => runAlbumSearch("itunes"));
  $("alb-wiki-fallback-btn").addEventListener("click", () => runAlbumSearch("wikipedia"));
  $("alb-results").addEventListener("click", event => {
    if (event.target.closest("[data-alb-retry]")) { runAlbumSearch(); return; }
    if (event.target.closest("[data-alb-fast]")) { runAlbumSearch("itunes"); return; }
    if (event.target.closest("[data-alb-wiki]")) { runAlbumSearch("wikipedia"); return; }
    if (event.target.closest("[data-alb-reset-filter]")) { resetAlbumResultFilters(); renderResults(); return; }
    const btn = event.target.closest("[data-match-id]");
    if (!btn) return;
    const found = activeResults.find(r => r.id === btn.dataset.matchId);
    if (found) populateDraftFromAlbum(found);
  });
  $("alb-filter-bar")?.addEventListener("click", event => {
    const pill = event.target.closest("[data-alb-filter]");
    if (!pill) return;
    activeAlbumFilter = pill.dataset.albFilter || "all";
    renderResults();
  });
  $("alb-inline-filter")?.addEventListener("input", event => {
    inlineAlbumFilterText = event.target.value;
    renderResults();
  });
  $("alb-sort")?.addEventListener("change", event => {
    activeAlbumSort = event.target.value || "default";
    renderResults();
  });
  ["alb-query", "alb-artist"].forEach(id => $(id)?.addEventListener("input", syncClearButton));
  $("alb-clear-btn")?.addEventListener("click", () => {
    $("alb-query").value = "";
    $("alb-artist").value = "";
    lastSearchQuery = "";
    lastErrorMessage = "";
    activeResults = [];
    selectedMatchId = "";
    searchPhase = "idle";
    resetAlbumResultFilters();
    syncClearButton();
    renderSelectedSummary(null);
    renderResults();
    setStatus("Ready. Enter an album title, an artist, or both and search.");
    $("alb-query").focus();
  });
  document.querySelectorAll("[data-suggest-album]").forEach(btn => {
    btn.addEventListener("click", () => {
      $("alb-query").value = btn.dataset.suggestAlbum || "";
      $("alb-artist").value = btn.dataset.suggestArtist || "";
      syncClearButton();
      runAlbumSearch();
    });
  });
  $("alb-mobile-toggle")?.addEventListener("click", () => {
    const panel = $("alb-search-panel");
    const collapsed = panel?.classList.toggle("is-collapsed");
    $("alb-mobile-toggle").setAttribute("aria-expanded", String(!collapsed));
    const hint = $("alb-mobile-toggle").querySelector(".lk-collapse-hint");
    if (hint) hint.textContent = collapsed ? "Show" : "Hide";
  });
  ["alb-title", "alb-artist-field", "alb-year", "alb-code"].forEach(id => {
    $(id).addEventListener("input", () => {
      if ((id === "alb-artist-field" || id === "alb-title") && !$("alb-code").dataset.manual) {
        $("alb-code").value = abbr($("alb-artist-field").value.trim() || $("alb-title").value);
      }
      refreshLivePreview();
    });
  });
  $("alb-code").addEventListener("input", () => { $("alb-code").dataset.manual = "1"; });
  $("alb-theme").addEventListener("change", refreshLivePreview);
  $("alb-fetch-cover").addEventListener("click", fetchCoverArt);
  $("alb-upload-btn").addEventListener("click", () => $("alb-file").click());
  $("alb-file").addEventListener("change", async event => {
    const f = event.target.files?.[0];
    if (!f) return;
    try {
      draftCover = await processImageFile(f);
      $("alb-url").value = "";
      syncDraftCoverUi();
    } catch (err) {
      $("alb-photo-status").textContent = err instanceof Error ? err.message : "Could not read image.";
    }
    event.target.value = "";
  });
  $("alb-load-url").addEventListener("click", () => loadCoverUrl($("alb-url").value));
  $("alb-clear-cover").addEventListener("click", () => {
    draftCover = null;
    $("alb-url").value = "";
    syncDraftCoverUi();
  });
  $("alb-dl-svg").addEventListener("click", () => {
    const slug = ($("alb-title").value.trim() || "album-card").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(new Blob([renderAlbumSvg({ embeddedFonts: true })], { type: "image/svg+xml" }), `${slug}.svg`);
  });
  $("alb-dl-png").addEventListener("click", async () => {
    try {
      const ch = computeLayout(sessionState.settings?.paper || "a4", sessionState.settings?.cardSize || "ticket").CH || 239;
      const canvas = await rasterizeSvg(renderAlbumSvg({ embeddedFonts: true }), (CW + 12) * 12, Math.round((ch + 12) * 12));
      await new Promise((resolve, reject) => canvas.toBlob(blob => {
        if (!blob) { reject(new Error("PNG canvas export failed.")); return; }
        const slug = ($("alb-title").value.trim() || "album-card").toLowerCase().replace(/[^a-z0-9]+/g, "-");
        triggerDownload(blob, `${slug}.png`);
        resolve();
      }));
    } catch (err) {
      setStatus("PNG export failed: " + (err instanceof Error ? err.message : String(err)));
    }
  });
  $("alb-add-new").addEventListener("click", commitAddAsNew);
  $("alb-fill-btn").addEventListener("click", commitFillExisting);
  $("alb-undo-transfer").addEventListener("click", undoLastTransfer);
  $("alb-open-editor").addEventListener("click", () => { window.location.href = "index.html"; });
  syncClearButton();
  renderResults();
  refreshSheetPreview();
}

init();
