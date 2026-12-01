import { DEFAULT_CARDS, blankCard, clearSession, loadSession, persistSession } from "./storage.js?v=phase10m";
import { processImageFile, processImageUrl, hexToHS, hslToHex } from "./image-utils.js?v=phase10m";
import { abbr } from "./svg-engine.js?v=phase10m";
import { bindTapTooltips, hydrateIcons, iconMarkup } from "./icons.mjs?v=phase10m";
import {
  LOOKUP_FEATURE_CONFIG,
  fetchWikipediaPhotoForArtist,
  mergeCardLookupFields,
  searchOnlineBands
} from "./band-lookup-providers.mjs?v=phase10m";

const $ = id => document.getElementById(id);
const MAX_CARDS = 300;
const BAND_PROVIDER_NAMES = {
  musicbrainz: "MusicBrainz",
  theaudiodb: "TheAudioDB",
  itunes: "iTunes / Apple Music",
  wikipedia: "Wikipedia"
};

let activeResults = [];
let selectedMatchId = "";
let draftPhoto = null; // { img, imgUrl, corsLimited, h, s, iw, ih }
let lastTransfer = null;
let sessionState = { cards: DEFAULT_CARDS.map(c => ({ ...c })), count: DEFAULT_CARDS.length, settings: undefined };
let lastSearchQuery = "";
let searchPhase = "idle"; // "idle" | "loading" | "results" | "empty" | "error"
let lastErrorMessage = "";
let activeFilter = "all"; // "all" | "complete" | "exact" | "artwork"
let activeSort = "relevance"; // "relevance" | "year-asc" | "year-desc" | "name"
let inlineFilterText = "";

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function setStatus(text, { showRetry = false } = {}) {
  $("lookup-status").textContent = text;
  $("lookup-recovery").hidden = !showRetry;
}

function syncToolbarQuery() {
  const pill = $("lookup-toolbar-query");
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
  const btn = $("lookup-clear-btn");
  const q = $("lookup-query");
  if (btn && q) btn.hidden = !q.value.trim().length;
}

function renderSelectedSummary(item) {
  const summary = $("lookup-detail-summary");
  if (!summary) return;
  if (!item) {
    summary.hidden = true;
    summary.replaceChildren();
    return;
  }
  const pills = [
    item.loc && `<span class="lk-meta-chip">${escapeHtml(item.loc)}</span>`,
    item.year && `<span class="lk-meta-chip">Est. ${escapeHtml(item.year)}</span>`,
    item.genre && `<span class="lk-meta-chip">${escapeHtml(item.genre)}</span>`
  ].filter(Boolean).join("");
  summary.hidden = false;
  summary.innerHTML = `
    <div class="lk-summary-title">${escapeHtml(item.name)}</div>
    ${pills ? `<div class="lk-summary-chips">${pills}</div>` : `<div class="lk-summary-note">Metadata sparse — fill or adjust fields below before adding.</div>`}
    ${item.disambiguation ? `<p class="lk-summary-desc">${escapeHtml(item.disambiguation)}</p>` : ""}`;
}

function setBusy(busy) {
  $("lookup-search-btn").disabled = busy || !LOOKUP_FEATURE_CONFIG.enabled;
  $("lookup-search-btn").setAttribute("aria-busy", String(busy));
}

function syncDraftPhotoUi() {
  const thumb = $("lk-thumb");
  const clearBtn = $("lk-clear-photo");
  const statusEl = $("lk-photo-status");
  const src = draftPhoto?.img || draftPhoto?.imgUrl || "";
  if (src) {
    thumb.textContent = "";
    thumb.style.backgroundImage = `url(${JSON.stringify(String(src))})`;
    clearBtn.hidden = false;
    statusEl.textContent = draftPhoto.corsLimited
      ? "Photo ready (host blocks canvas pixel sampling — keeps default card accent)."
      : "Photo ready with sampled accent color.";
  } else {
    thumb.style.backgroundImage = "";
    thumb.textContent = "No photo selected";
    clearBtn.hidden = true;
    statusEl.textContent = "";
  }
}

function populateDraftFromMatch(item) {
  selectedMatchId = item.id;
  $("lk-title").value = item.name || "";
  $("lk-genre").value = item.genre || "";
  $("lk-loc").value = item.loc || "";
  $("lk-year").value = item.year || "";
  $("lk-code").value = item.code || abbr(item.name || "");
  $("lookup-source-pill").hidden = false;
  $("lookup-source-pill").textContent = item.licenseNote || item.source || "";
  renderSelectedSummary(item);
  const hasManualUpload = Boolean(String(draftPhoto?.img || "").startsWith("data:"));
  if (item.photoUrl && !hasManualUpload && $("lk-url").value.trim() !== item.photoUrl) {
    $("lk-url").value = item.photoUrl;
    loadImageFromUrl(item.photoUrl, item.licenseNote, item.id);
  }
  renderResults();
}

function matchesBandPill(item, mode) {
  if (mode === "complete") return Boolean(item.genre && (item.loc || item.year));
  if (mode === "exact") {
    const q = lastSearchQuery.trim().toLowerCase();
    return Boolean(q && String(item.name || "").trim().toLowerCase() === q);
  }
  if (mode === "artwork") return Boolean(item.photoUrl);
  return true;
}

function getFilteredBandResults() {
  const needle = inlineFilterText.trim().toLowerCase();
  let list = activeResults.filter(item => {
    if (!matchesBandPill(item, activeFilter)) return false;
    if (!needle) return true;
    return [item.name, item.loc, item.genre, item.year, item.disambiguation]
      .some(v => String(v || "").toLowerCase().includes(needle));
  });
  if (activeSort === "year-asc") {
    list = list.slice().sort((a, b) => (Number(a.year) || 9999) - (Number(b.year) || 9999));
  } else if (activeSort === "year-desc") {
    list = list.slice().sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
  } else if (activeSort === "name") {
    list = list.slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }
  return list;
}

function syncBandFilterBar() {
  const bar = $("lookup-filter-bar");
  if (!bar) return;
  bar.hidden = !(searchPhase === "results" && activeResults.length > 0);
  if (bar.hidden) return;
  const labelMap = { all: "All", complete: "Complete info", exact: "Exact match", artwork: "With photo" };
  bar.querySelectorAll("[data-band-filter]").forEach(btn => {
    const key = btn.dataset.bandFilter;
    const count = activeResults.filter(item => matchesBandPill(item, key)).length;
    btn.textContent = `${labelMap[key] || key} (${count})`;
    btn.setAttribute("aria-pressed", String(key === activeFilter));
  });
}

function resetBandResultFilters() {
  activeFilter = "all";
  activeSort = "relevance";
  inlineFilterText = "";
  if ($("lookup-inline-filter")) $("lookup-inline-filter").value = "";
  if ($("lookup-sort")) $("lookup-sort").value = "relevance";
}

function renderResults() {
  syncBandFilterBar();
  syncToolbarQuery();
  const container = $("lookup-results");
  if (searchPhase === "loading") {
    $("lookup-match-count").textContent = "0";
    container.innerHTML = `
      <div class="lk-state-box is-loading">
        <div class="lk-spinner" aria-hidden="true"></div>
        <div class="lk-state-title">Searching for “${escapeHtml(lastSearchQuery)}”…</div>
        <p class="lk-state-text">Querying ${escapeHtml(BAND_PROVIDER_NAMES[$("lookup-provider")?.value] || "provider")} for ranked band matches.</p>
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
    $("lookup-match-count").textContent = "0";
    container.innerHTML = `
      <div class="lk-state-box is-error" role="alert">
        <span class="lk-state-icon">${iconMarkup("close")}</span>
        <div class="lk-state-title">Search request could not be completed</div>
        <p class="lk-state-text">${escapeHtml(lastErrorMessage || "Lookup request failed.")}</p>
        <div class="lk-state-actions">
          <button class="g sm" type="button" data-lk-retry>${iconMarkup("reset")} Retry</button>
          <button class="g sm" type="button" data-lk-fast>Try TheAudioDB</button>
          <button class="g sm" type="button" data-lk-wiki>Try Wikipedia</button>
        </div>
      </div>`;
    return;
  }
  if (!activeResults.length) {
    $("lookup-match-count").textContent = "0";
    if (searchPhase === "empty" && lastSearchQuery) {
      container.innerHTML = `
        <div class="lk-state-box is-empty-results">
          <span class="lk-state-icon">${iconMarkup("search")}</span>
          <div class="lk-state-title">No bands matched “${escapeHtml(lastSearchQuery)}”</div>
          <p class="lk-state-text">Check spelling, try a shorter artist name, or search a different music database.</p>
          <div class="lk-state-actions">
            <button class="g sm" type="button" data-lk-fast>Try TheAudioDB</button>
            <button class="g sm" type="button" data-lk-wiki>Try Wikipedia</button>
          </div>
        </div>`;
      return;
    }
    container.innerHTML = `
      <div class="lk-state-box is-empty">
        <span class="lk-state-icon">${iconMarkup("search")}</span>
        <div class="lk-state-title">Search for a band or artist</div>
        <p class="lk-state-text">Use the search panel on the left or choose a popular artist suggestion to view ranked matches, origin, genres, and artwork.</p>
      </div>`;
    return;
  }
  const filtered = getFilteredBandResults();
  const isFiltered = activeFilter !== "all" || Boolean(inlineFilterText.trim());
  $("lookup-match-count").textContent = isFiltered ? `${filtered.length} of ${activeResults.length}` : String(activeResults.length);
  if (!filtered.length) {
    container.innerHTML = `
      <div class="lk-state-box is-empty-results">
        <span class="lk-state-icon">${iconMarkup("search")}</span>
        <div class="lk-state-title">No loaded results match your filter</div>
        <p class="lk-state-text">Try clearing the filter text or switching back to All (${activeResults.length}).</p>
        <div class="lk-state-actions">
          <button class="g sm" type="button" data-band-reset-filter>Show all results</button>
        </div>
      </div>`;
    return;
  }
  container.innerHTML = filtered.map(item => {
    const selected = item.id === selectedMatchId;
    const tags = [
      item.loc && `<span class="lk-result-tag">${escapeHtml(item.loc)}</span>`,
      item.year && `<span class="lk-result-tag">Est. ${escapeHtml(item.year)}</span>`,
      item.genre && `<span class="lk-result-tag">${escapeHtml(item.genre)}</span>`
    ].filter(Boolean);
    const artMarkup = item.photoUrl
      ? `<div class="lk-result-art"><img src="${escapeHtml(item.photoUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.parentElement.classList.add('is-missing');this.remove()"></div>`
      : `<div class="lk-result-art is-missing" aria-hidden="true">${iconMarkup("photo")}</div>`;
    return `
      <button type="button" class="lookup-result-card lk-result-item${selected ? " is-selected" : ""}" data-match-id="${escapeHtml(item.id)}" aria-pressed="${selected}">
        ${artMarkup}
        <div class="lk-result-body">
          <div class="lookup-result-top">
            <strong class="lk-result-title">${escapeHtml(item.name)}</strong>
            <span class="lookup-pill">${escapeHtml(item.source)}${item.score ? ` · ${item.score}%` : ""}</span>
          </div>
          <div class="lk-result-tags">${tags.length ? tags.join("") : `<span class="lk-result-tag is-muted">Metadata sparse</span>`}</div>
          ${item.disambiguation ? `<div class="lookup-result-sub">${escapeHtml(item.disambiguation)}</div>` : ""}
        </div>
      </button>`;
  }).join("");
}

async function runSearch(overrideProvider = null) {
  if (!LOOKUP_FEATURE_CONFIG.enabled) return;
  const query = $("lookup-query").value.trim();
  syncClearButton();
  if (!query) {
    setStatus("Type a band or artist name before searching.");
    $("lookup-query").focus();
    return;
  }
  if (overrideProvider) $("lookup-provider").value = overrideProvider;
  resetBandResultFilters();
  const provider = $("lookup-provider").value || "musicbrainz";
  const providerLabel = BAND_PROVIDER_NAMES[provider] || provider;
  lastSearchQuery = query;
  lastErrorMessage = "";
  searchPhase = "loading";
  renderResults();
  setBusy(true);
  setStatus(`Searching ${providerLabel} for “${query}”…`);
  try {
    const res = await searchOnlineBands(query, { provider });
    activeResults = res.results;
    searchPhase = res.results.length ? "results" : "empty";
    renderResults();
    if (!res.results.length) {
      renderSelectedSummary(null);
      setStatus(`No matches returned for “${query}”.`, { showRetry: true });
    } else {
      setStatus(`Found ${res.results.length} match${res.results.length === 1 ? "" : "es"}${res.fromCache ? " (from session cache)" : ""}. Pick one to inspect.`);
      populateDraftFromMatch(res.results[0]);
    }
  } catch (err) {
    activeResults = [];
    searchPhase = "error";
    lastErrorMessage = err instanceof Error ? err.message : "Lookup request failed.";
    renderSelectedSummary(null);
    renderResults();
    setStatus(lastErrorMessage, { showRetry: true });
  } finally {
    setBusy(false);
  }
}

async function fetchSelectedWikimediaPhoto() {
  const title = $("lk-title").value.trim() || $("lookup-query").value.trim();
  if (!title) {
    $("lk-photo-status").textContent = "Enter or select a band name first.";
    return;
  }
  const match = activeResults.find(r => r.id === selectedMatchId);
  const btn = $("lk-fetch-photo");
  btn.disabled = true;
  $("lk-photo-status").textContent = "Checking Wikimedia / provider photo…";
  try {
    if (match?.photoUrl && !$("lk-url").value.trim()) {
      $("lk-url").value = match.photoUrl;
      await loadImageFromUrl(match.photoUrl, match.licenseNote || match.source || "");
      return;
    }
    const found = await fetchWikipediaPhotoForArtist({
      name: title,
      wikiPageTitle: match?.wikiPageTitle || ""
    });
    if (!found || !found.thumbUrl) {
      if (match?.photoUrl) {
        $("lk-url").value = match.photoUrl;
        await loadImageFromUrl(match.photoUrl, match.licenseNote || match.source || "");
        return;
      }
      $("lk-photo-status").textContent = "No Wikimedia photo found for this artist. Paste a URL or upload a local file.";
      return;
    }
    $("lk-url").value = found.thumbUrl;
    await loadImageFromUrl(found.thumbUrl, found.licenseNote);
  } catch (err) {
    $("lk-photo-status").textContent = err instanceof Error ? err.message : "Could not load photo.";
  } finally {
    btn.disabled = false;
  }
}

async function loadImageFromUrl(url, note = "", expectMatchId = "") {
  const cleanUrl = String(url || "").trim();
  if (!cleanUrl) return;
  try {
    const imgData = await processImageUrl(cleanUrl);
    if (expectMatchId && selectedMatchId !== expectMatchId) return;
    draftPhoto = { ...imgData, imgUrl: cleanUrl };
    syncDraftPhotoUi();
    if (note) $("lk-photo-status").textContent += ` (${note})`;
  } catch {
    if (expectMatchId && selectedMatchId !== expectMatchId) return;
    // Graceful fallback: keep direct URL marked corsLimited so accent defaults cleanly without crashing
    draftPhoto = { img: cleanUrl, imgUrl: cleanUrl, corsLimited: true };
    syncDraftPhotoUi();
    if (note) $("lk-photo-status").textContent += ` ${note}`;
  }
}

async function refreshSheetPreview() {
  const existing = await loadSession();
  const cards = Array.isArray(existing?.cards) && existing.cards.length
    ? existing.cards
    : DEFAULT_CARDS.map(c => ({ ...c }));
  const count = Math.max(1, Math.min(MAX_CARDS, Number(existing?.count) || cards.length));
  sessionState = { existing, cards, count, settings: existing?.settings };

  $("lk-sheet-count").textContent = count;
  const sel = $("lk-fill-target");
  const prevSel = sel.value;
  sel.innerHTML = Array.from({ length: count }, (_, idx) => {
    const c = cards[idx] || {};
    return `<option value="${idx}">Card ${idx + 1} · ${escapeHtml(c.title || "Untitled card")}</option>`;
  }).join("");
  if (prevSel && Number(prevSel) < count) sel.value = prevSel;

  $("lk-sheet-list").innerHTML = cards.slice(0, count).map((c, idx) => `
    <div class="lookup-sheet-item">
      <strong>#${idx + 1}</strong>
      <span>${escapeHtml(c.title || "Untitled")}</span>
      <span class="hint">${escapeHtml([c.genre, c.loc, c.year].filter(Boolean).join(" · ") || "Empty")}</span>
    </div>`).join("");
}

function readDraftCardFields() {
  const title = $("lk-title").value.trim();
  return {
    title,
    genre: $("lk-genre").value.trim(),
    loc: $("lk-loc").value.trim(),
    year: $("lk-year").value.trim(),
    code: $("lk-code").value.trim() || abbr(title),
    ...(draftPhoto || {})
  };
}

async function commitAddAsNew() {
  const fields = readDraftCardFields();
  if (!fields.title) {
    setStatus("Enter or pick an artist/band name before adding to the sheet.");
    $("lk-title").focus();
    return;
  }
  await refreshSheetPreview();
  if (sessionState.count >= MAX_CARDS) {
    setStatus(`Your sheet already has the maximum ${MAX_CARDS} cards.`);
    return;
  }
  const active = sessionState.cards.slice(0, sessionState.count);
  const newCard = { ...blankCard(), ...fields };
  const nextCards = [...active, newCard];
  const payload = {
    v: 1,
    count: nextCards.length,
    settings: sessionState.settings,
    cards: nextCards
  };
  const saved = await persistSession(payload);
  if (saved === "Not saved") {
    setStatus("Could not save to browser storage. Try clearing unused embedded photos.");
    return;
  }
  lastTransfer = { existing: sessionState.existing };
  $("lookup-transfer-message").textContent = `Added “${fields.title}” as Card #${nextCards.length}.`;
  $("lookup-transfer-toast").hidden = false;
  await refreshSheetPreview();
}

async function commitFillExisting() {
  const fields = readDraftCardFields();
  if (!fields.title && !fields.genre && !fields.loc && !fields.year && !fields.imgUrl) {
    setStatus("Select a band match or enter fields first.");
    return;
  }
  await refreshSheetPreview();
  const targetIdx = Math.max(0, Math.min(sessionState.count - 1, Number($("lk-fill-target").value) || 0));
  const overwrite = $("lk-overwrite").checked;
  const active = sessionState.cards.slice(0, sessionState.count);
  const updated = mergeCardLookupFields(active[targetIdx], fields, { overwrite });
  const nextCards = active.map((c, idx) => idx === targetIdx ? updated : c);
  const payload = {
    v: 1,
    count: nextCards.length,
    settings: sessionState.settings,
    cards: nextCards
  };
  const saved = await persistSession(payload);
  if (saved === "Not saved") {
    setStatus("Could not save updated card.");
    return;
  }
  lastTransfer = { existing: sessionState.existing };
  $("lookup-transfer-message").textContent = `Updated Card #${targetIdx + 1} (${updated.title || "card"}${overwrite ? "" : ", empty fields only"}).`;
  $("lookup-transfer-toast").hidden = false;
  await refreshSheetPreview();
}

async function undoLastTransfer() {
  if (!lastTransfer) return;
  const res = lastTransfer.existing
    ? await persistSession(lastTransfer.existing)
    : (await clearSession() ? "Saved" : "Not saved");
  if (res === "Not saved") {
    setStatus("Could not undo transfer.");
    return;
  }
  lastTransfer = null;
  $("lookup-transfer-toast").hidden = true;
  await refreshSheetPreview();
  setStatus("Last sheet update undone.");
}

function init() {
  hydrateIcons();
  bindTapTooltips();
  if (!LOOKUP_FEATURE_CONFIG.enabled) {
    $("lookup-disabled-banner").hidden = false;
    setBusy(true);
  }
  $("lookup-form").addEventListener("submit", event => {
    event.preventDefault();
    runSearch();
  });
  $("lookup-retry-btn").addEventListener("click", () => runSearch());
  $("lookup-fast-fallback-btn")?.addEventListener("click", () => runSearch("theaudiodb"));
  $("lookup-wiki-fallback-btn").addEventListener("click", () => runSearch("wikipedia"));
  $("lookup-results").addEventListener("click", event => {
    if (event.target.closest("[data-lk-retry]")) { runSearch(); return; }
    if (event.target.closest("[data-lk-fast]")) { runSearch("theaudiodb"); return; }
    if (event.target.closest("[data-lk-wiki]")) { runSearch("wikipedia"); return; }
    if (event.target.closest("[data-band-reset-filter]")) { resetBandResultFilters(); renderResults(); return; }
    const btn = event.target.closest("[data-match-id]");
    if (!btn) return;
    const found = activeResults.find(r => r.id === btn.dataset.matchId);
    if (found) populateDraftFromMatch(found);
  });
  $("lookup-filter-bar")?.addEventListener("click", event => {
    const pill = event.target.closest("[data-band-filter]");
    if (!pill) return;
    activeFilter = pill.dataset.bandFilter || "all";
    renderResults();
  });
  $("lookup-inline-filter")?.addEventListener("input", event => {
    inlineFilterText = event.target.value;
    renderResults();
  });
  $("lookup-sort")?.addEventListener("change", event => {
    activeSort = event.target.value || "relevance";
    renderResults();
  });
  $("lookup-query").addEventListener("input", syncClearButton);
  $("lookup-clear-btn")?.addEventListener("click", () => {
    $("lookup-query").value = "";
    lastSearchQuery = "";
    lastErrorMessage = "";
    activeResults = [];
    selectedMatchId = "";
    searchPhase = "idle";
    resetBandResultFilters();
    syncClearButton();
    renderSelectedSummary(null);
    renderResults();
    setStatus("Ready. Searches run only when you press Search.");
    $("lookup-query").focus();
  });
  document.querySelectorAll("[data-suggest-band]").forEach(btn => {
    btn.addEventListener("click", () => {
      $("lookup-query").value = btn.dataset.suggestBand || "";
      syncClearButton();
      runSearch();
    });
  });
  $("lk-mobile-toggle")?.addEventListener("click", () => {
    const panel = $("lk-search-panel");
    const collapsed = panel?.classList.toggle("is-collapsed");
    $("lk-mobile-toggle").setAttribute("aria-expanded", String(!collapsed));
    const hint = $("lk-mobile-toggle").querySelector(".lk-collapse-hint");
    if (hint) hint.textContent = collapsed ? "Show" : "Hide";
  });
  $("lk-fetch-photo").addEventListener("click", fetchSelectedWikimediaPhoto);
  $("lk-upload-btn").addEventListener("click", () => $("lk-file").click());
  $("lk-file").addEventListener("change", async event => {
    const f = event.target.files?.[0];
    if (!f) return;
    try {
      draftPhoto = await processImageFile(f);
      $("lk-url").value = "";
      syncDraftPhotoUi();
    } catch (err) {
      $("lk-photo-status").textContent = err instanceof Error ? err.message : "Could not read photo.";
    }
    event.target.value = "";
  });
  $("lk-load-url").addEventListener("click", () => loadImageFromUrl($("lk-url").value));
  $("lk-clear-photo").addEventListener("click", () => {
    draftPhoto = null;
    $("lk-url").value = "";
    syncDraftPhotoUi();
  });
  $("lk-add-new").addEventListener("click", commitAddAsNew);
  $("lk-fill-btn").addEventListener("click", commitFillExisting);
  $("lk-undo-transfer").addEventListener("click", undoLastTransfer);
  $("lk-open-editor").addEventListener("click", () => { window.location.href = "index.html"; });
  syncClearButton();
  renderResults();
  refreshSheetPreview();
}

init();
