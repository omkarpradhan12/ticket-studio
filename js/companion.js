import { bindTapTooltips, hydrateIcons } from "./icons.mjs?v=phase12c-fix3";
import { BORDER_STYLES, COLOR_MODES, CORNER_KINDS, ORNAMENT_KINDS, PATTERN_KINDS } from "./borders.mjs?v=phase12c-fix3";
import { CORNER_HARDWARE_OPTIONS } from "./corners.mjs?v=phase12c-fix3";
import { rasterizeSvg, triggerDownload } from "./export.js?v=phase12c-fix3";
import { FONTCSS } from "./fonts.js?v=phase12c-fix3";
import { compressImageToCardData, hexToHS, hslToHex, processImageUrl } from "./image-utils.js?v=phase12c-fix3";
import { PAPER_PATTERNS } from "./paper-patterns.mjs?v=phase12c-fix3";
import { STAMPS } from "./stamps.mjs?v=phase12c-fix3";
import { SAMPLE_CARDS, SET0 } from "./storage.js?v=phase12c-fix3";
import { renderCard, renderCardBack } from "./svg-engine.js?v=phase12c-fix3";
import { THEMES, TF, populateThemeSelect } from "./themes.js?v=phase12c-fix3";
import { CARD_STYLE_OVERRIDE_KEYS } from "./card-styles.mjs?v=phase12c-fix3";
import {
  buildSingleCardSvg,
  computeCompanionCardLayout,
  createSampleCompanionDeck,
  ensureCardBorderObject,
  ensureCardExtraStamps,
  parseCompanionProject,
  serializeCompanionProject
} from "./companion-utils.mjs?v=phase12c-fix3";

const $ = id => document.getElementById(id);
const COMPANION_STORAGE_KEY = "ticketStudioCompanionV1";
const COMPANION_IDB_NAME = "ticketgen_companion_db";
const COMPANION_IDB_STORE = "decks";

const state = {
  project: createSampleCompanionDeck(6),
  activeIndex: 0,
  flipped: false,
  includeBleed: false,
  activeTab: "info",
  projectGeneration: 0
};

function isNativeCapacitor() {
  return Boolean(typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.());
}

function setStatus(msg) {
  if ($("mc-status")) $("mc-status").textContent = String(msg || "");
}

function getActiveCards() {
  const cards = Array.isArray(state.project.cards) ? state.project.cards : [];
  const lim = Number.isFinite(Number(state.project.count)) && Number(state.project.count) > 0
    ? Math.min(cards.length, Number(state.project.count))
    : cards.length;
  return cards.slice(0, Math.max(1, lim));
}

function getActiveCard() {
  const list = getActiveCards();
  if (state.activeIndex >= list.length) state.activeIndex = Math.max(0, list.length - 1);
  return { list, card: list[state.activeIndex] || list[0], index: state.activeIndex };
}

function companionIdbOp(mode, fn) {
  return new Promise((res, rej) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      return rej(new Error("No IndexedDB"));
    }
    const req = indexedDB.open(COMPANION_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(COMPANION_IDB_STORE)) {
        req.result.createObjectStore(COMPANION_IDB_STORE);
      }
    };
    req.onsuccess = () => {
      try {
        const tx = req.result.transaction(COMPANION_IDB_STORE, mode);
        const out = fn(tx.objectStore(COMPANION_IDB_STORE));
        tx.oncomplete = () => res(out?.result);
        tx.onerror = () => rej(tx.error);
      } catch (err) {
        rej(err);
      }
    };
    req.onerror = () => rej(req.error);
  });
}

async function persistLocalCompanionState() {
  const payload = {
    project: state.project,
    activeIndex: state.activeIndex,
    includeBleed: state.includeBleed
  };
  try {
    await companionIdbOp("readwrite", st => st.put(payload, COMPANION_STORAGE_KEY));
  } catch {
    try {
      // Fallback to localStorage without bulky embedded data URIs if IDB is unavailable
      const lightCards = (payload.project?.cards || []).map(c => ({
        ...c,
        img: c.img && c.img.startsWith("data:") ? null : c.img
      }));
      localStorage.setItem(COMPANION_STORAGE_KEY, JSON.stringify({
        ...payload,
        project: { ...payload.project, cards: lightCards }
      }));
    } catch {
      // Ignore quota overflow
    }
  }
}

async function loadLocalCompanionState() {
  let raw = null;
  try {
    raw = await companionIdbOp("readonly", st => st.get(COMPANION_STORAGE_KEY));
  } catch {}
  if (!raw) {
    try {
      raw = JSON.parse(localStorage.getItem(COMPANION_STORAGE_KEY) || "null");
    } catch {}
  }
  try {
    if (raw && typeof raw === "object" && raw.project) {
      state.project = parseCompanionProject(raw.project, raw.project.name || "Saved Companion Deck");
      state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(raw.activeIndex) || 0));
      state.includeBleed = Boolean(raw.includeBleed);
    }
  } catch {
    // Keep clean sample deck on parse error
  }
}

function hydrateCardImageDimensions(card, expectedSrc) {
  return new Promise(resolve => {
    const im = new Image();
    im.referrerPolicy = "no-referrer";
    im.onload = () => resolve({
      ok: true,
      iw: im.naturalWidth || 0,
      ih: im.naturalHeight || 0
    });
    im.onerror = () => resolve({ ok: false, iw: 0, ih: 0 });
    im.src = expectedSrc;
  });
}

async function hydrateProjectImages(expectedGen = state.projectGeneration) {
  const cards = getActiveCards();
  const tasks = [];
  let remoteFailed = 0;

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const src = card.img || card.imgUrl || "";
    if (!src || (card.iw > 0 && card.ih > 0)) continue;
    tasks.push((async () => {
      const res = await hydrateCardImageDimensions(card, src);
      if (state.projectGeneration !== expectedGen) return;
      if (res.ok && res.iw > 0 && res.ih > 0) {
        if ((card.img || card.imgUrl || "") === src) {
          card.iw = res.iw;
          card.ih = res.ih;
          if (i === state.activeIndex) renderStage({ structural: false });
        }
      } else if ((!card.img || /^https?:\/\//i.test(card.img)) && card.imgUrl) {
        remoteFailed++;
      }
    })());
  }

  if (!tasks.length) return { remoteFailed: 0 };
  await Promise.all(tasks);
  if (state.projectGeneration === expectedGen) {
    renderStage({ structural: false, refreshAllVisible: true });
    persistLocalCompanionState();
  }
  return { remoteFailed };
}

function uint8ToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function ensureAndroidSavePermission(filesystem) {
  try {
    if (typeof filesystem.checkPermissions === "function") {
      const status = await filesystem.checkPermissions();
      if (status?.publicStorage === "granted") return true;
    }
    if (typeof filesystem.requestPermissions === "function") {
      const req = await filesystem.requestPermissions();
      if (req?.publicStorage && req.publicStorage !== "granted") {
        return false;
      }
    }
  } catch {
    // Ignore permission check quirks on newer scoped-storage Android versions
  }
  return true;
}

function makeUniqueFilename(safeName) {
  const dot = safeName.lastIndexOf(".");
  const stamp = Date.now().toString(36);
  if (dot > 0) return `${safeName.slice(0, dot)}_${stamp}${safeName.slice(dot)}`;
  return `${safeName}_${stamp}`;
}

async function deliverExportBlob(blob, filename, shareTitle = "Ticket Card", { mode = "save" } = {}) {
  const safeName = String(filename || "ticket-card").replace(/[^\w.-]+/g, "_");
  const plugins = window.Capacitor?.Plugins;

  if (mode === "share") {
    if (isNativeCapacitor() && plugins?.Filesystem && plugins?.Share) {
      try {
        const base64Data = uint8ToBase64(new Uint8Array(await blob.arrayBuffer()));
        const written = await plugins.Filesystem.writeFile({
          path: safeName,
          data: base64Data,
          directory: "CACHE"
        });
        await plugins.Share.share({
          title: shareTitle,
          files: [written.uri]
        });
        setStatus(`Shared ${safeName}`);
        return;
      } catch (err) {
        if (String(err?.message || "").toLowerCase().includes("cancel")) {
          setStatus("Share cancelled.");
          return;
        }
      }
    }

    if (navigator.canShare && typeof File !== "undefined") {
      try {
        const file = new File([blob], safeName, { type: blob.type || "application/octet-stream" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: shareTitle, files: [file] });
          setStatus(`Shared ${safeName}`);
          return;
        }
      } catch (err) {
        if (err?.name === "AbortError") {
          setStatus("Share cancelled.");
          return;
        }
      }
    }
  }

  if (isNativeCapacitor() && plugins?.Filesystem) {
    const allowed = await ensureAndroidSavePermission(plugins.Filesystem);
    if (!allowed) {
      throw new Error("Storage permission denied — allow storage access to save files.");
    }
    const base64Data = uint8ToBase64(new Uint8Array(await blob.arrayBuffer()));
    let savedName = safeName;
    try {
      await plugins.Filesystem.writeFile({
        path: `TicketCardStudio/${savedName}`,
        data: base64Data,
        directory: "DOCUMENTS",
        recursive: true
      });
    } catch {
      savedName = makeUniqueFilename(safeName);
      await plugins.Filesystem.writeFile({
        path: `TicketCardStudio/${savedName}`,
        data: base64Data,
        directory: "DOCUMENTS",
        recursive: true
      });
    }
    setStatus(`Saved to Documents/TicketCardStudio/${savedName}`);
    return;
  }

  triggerDownload(blob, safeName);
  setStatus(`Saved ${safeName}`);
}

function escapeHtml(text) {
  return String(text || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function getCoverflowWindow(activeIdx, total) {
  if (total <= 0) return [];
  if (total <= 4) {
    const out = [];
    for (let i = 0; i < total; i++) {
      const rel = i - activeIdx;
      if (Math.abs(rel) <= 2) out.push({ index: i, rel });
    }
    return out;
  }
  const seen = new Set();
  const out = [];
  for (const rel of [-2, -1, 0, 1, 2]) {
    const index = ((activeIdx + rel) % total + total) % total;
    if (!seen.has(index)) {
      seen.add(index);
      out.push({ index, rel });
    }
  }
  return out;
}

function applyCoverflowSlidePose(slideEl, pos) {
  const d = Math.abs(pos);
  const clampedD = Math.min(2.6, d);
  const txPct = pos * 57 - Math.sign(pos) * Math.max(0, d - 1) * 14;
  const tzPx = -clampedD * 92;
  const rotDeg = Math.max(-38, Math.min(38, -pos * 23));
  const scale = Math.max(0.46, 1 - clampedD * 0.21);
  const opacity = d >= 2.25 ? 0 : (d <= 1 ? (1 - d * 0.36) : Math.max(0, 0.64 - (d - 1) * 0.48));
  const brightness = d <= 0.02 ? 1 : Math.max(0.55, 1 - clampedD * 0.24);

  slideEl.style.zIndex = String(Math.round(30 - clampedD * 10));
  slideEl.style.transform = `translate(-50%, -50%) translate3d(${txPct.toFixed(2)}%, 0, ${tzPx.toFixed(1)}px) rotateY(${rotDeg.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
  slideEl.style.opacity = opacity.toFixed(3);
  slideEl.style.filter = brightness < 0.99 ? `brightness(${brightness.toFixed(2)})` : "";
}

function updateCoverflowDrag(dragNorm = 0) {
  const track = $("mc-coverflow");
  if (!track) return;
  track.querySelectorAll(".mc-cf-slide").forEach(slideEl => {
    if (slideEl.classList.contains("is-exiting")) return;
    const rel = Number(slideEl.dataset.cfRel ?? 0);
    applyCoverflowSlidePose(slideEl, rel + dragNorm);
  });
}

function createCoverflowSlideElement(idx, lay) {
  const slide = document.createElement("div");
  slide.className = "mc-cf-slide";
  slide.dataset.cardIndex = String(idx);
  slide.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
  slide.innerHTML = `
    <div class="mc-card-3d" data-flipped="false">
      <div class="mc-card-face mc-card-front">
        <div class="mc-card-svg-wrap"></div>
        <div class="mc-card-glint" aria-hidden="true"></div>
      </div>
      <div class="mc-card-face mc-card-back">
        <div class="mc-card-svg-wrap"></div>
      </div>
    </div>`;
  return slide;
}

function assignActiveSlideIds(slide, isActive) {
  const card3d = slide.querySelector(".mc-card-3d");
  const frontWrap = slide.querySelector(".mc-card-front .mc-card-svg-wrap");
  const backWrap = slide.querySelector(".mc-card-back .mc-card-svg-wrap");
  const glint = slide.querySelector(".mc-card-glint");
  slide.classList.toggle("is-active", isActive);
  if (isActive) {
    if (card3d) {
      card3d.id = "mc-card-3d";
      card3d.dataset.flipped = String(state.flipped);
    }
    if (frontWrap) frontWrap.id = "mc-front-svg";
    if (backWrap) backWrap.id = "mc-back-svg";
    if (glint) {
      glint.id = "mc-card-glint";
      glint.hidden = false;
    }
  } else {
    if (card3d) {
      if (card3d.id === "mc-card-3d") card3d.removeAttribute("id");
      card3d.dataset.flipped = "false";
      card3d.dataset.tilting = "false";
      card3d.style.removeProperty("--mc-rx");
      card3d.style.removeProperty("--mc-ry");
    }
    if (frontWrap && frontWrap.id === "mc-front-svg") frontWrap.removeAttribute("id");
    if (backWrap) {
      if (backWrap.id === "mc-back-svg") backWrap.removeAttribute("id");
      backWrap.textContent = "";
    }
    if (glint) {
      if (glint.id === "mc-card-glint") glint.removeAttribute("id");
      glint.hidden = true;
    }
  }
}

function renderStage({ structural = true, moveDir = 0, resetTrack = false, refreshAllVisible = false } = {}) {
  const { list, card, index } = getActiveCard();
  if (!card) return;
  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const track = $("mc-coverflow");

  if (track) {
    if (resetTrack) {
      track.replaceChildren();
    }

    const win = getCoverflowWindow(index, list.length);
    const keepMap = new Map(win.map(w => [w.index, w.rel]));
    const existingByIndex = new Map();

    track.querySelectorAll(".mc-cf-slide").forEach(slide => {
      const sIdx = Number(slide.dataset.cardIndex);
      if (keepMap.has(sIdx)) {
        if (slide._exitTimer) {
          clearTimeout(slide._exitTimer);
          slide._exitTimer = null;
        }
        slide.classList.remove("is-exiting");
        existingByIndex.set(sIdx, slide);
      } else if (structural && !slide.classList.contains("is-exiting")) {
        const oldRel = Number(slide.dataset.cfRel ?? 0);
        assignActiveSlideIds(slide, false);
        slide.classList.add("is-exiting");
        applyCoverflowSlidePose(slide, oldRel - (moveDir || Math.sign(oldRel) || 1));
        slide._exitTimer = setTimeout(() => slide.remove(), 430);
      } else if (!structural) {
        slide.remove();
      }
    });

    const newlyEntered = [];
    for (const { index: cIdx, rel } of win) {
      const cItem = list[cIdx];
      const isActive = rel === 0;
      let slide = existingByIndex.get(cIdx);
      const isNew = !slide;
      if (!slide) {
        slide = createCoverflowSlideElement(cIdx, lay);
        if (structural && moveDir !== 0) {
          const entryPos = rel + (moveDir > 0 ? 1 : -1);
          applyCoverflowSlidePose(slide, entryPos);
          slide.style.opacity = "0";
          newlyEntered.push({ slide, rel });
        }
        track.append(slide);
      }

      slide.dataset.cfRel = String(rel);
      slide.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
      assignActiveSlideIds(slide, isActive);

      const frontWrap = slide.querySelector(".mc-card-front .mc-card-svg-wrap");
      const shouldRenderFront = structural || isNew || isActive || refreshAllVisible;
      if (frontWrap && shouldRenderFront) {
        const frontDoc = buildSingleCardSvg({
          card: cItem,
          cardIndex: cIdx,
          settings,
          side: "front",
          includeBleed: false,
          fontCss: FONTCSS,
          renderFront: renderCard,
          renderBack: renderCardBack
        });
        frontWrap.innerHTML = frontDoc.svg;
      }

      if (isActive) {
        const backWrap = slide.querySelector(".mc-card-back .mc-card-svg-wrap");
        if (backWrap) {
          const backDoc = buildSingleCardSvg({
            card: cItem,
            cardIndex: cIdx,
            settings: { ...settings, cardBack: true },
            side: "back",
            includeBleed: false,
            fontCss: FONTCSS,
            renderFront: renderCard,
            renderBack: renderCardBack
          });
          backWrap.innerHTML = backDoc.svg;
        }
      }

      if (!newlyEntered.some(item => item.slide === slide)) {
        applyCoverflowSlidePose(slide, rel);
      }
    }

    if (newlyEntered.length) {
      void track.offsetWidth;
      for (const item of newlyEntered) {
        applyCoverflowSlidePose(item.slide, item.rel);
      }
    }
  }

  const themeKey = card.theme && THEMES[card.theme] ? card.theme : (settings.style || "cream");
  const themeName = THEMES[themeKey]?.n || themeKey;
  const accentHex = hslToHex(card);

  if ($("mc-stage-glow")) {
    $("mc-stage-glow").style.setProperty("--mc-glow", `${accentHex}38`);
  }
  if ($("mc-deck-name")) $("mc-deck-name").textContent = state.project.name || "Trading Card Binder";
  if ($("mc-deck-meta")) $("mc-deck-meta").textContent = `${list.length} active card${list.length === 1 ? "" : "s"} · ${lay.cardSize}`;
  if ($("mc-index-pill")) $("mc-index-pill").textContent = `${index + 1} / ${list.length}`;
  if ($("mc-card-label")) $("mc-card-label").textContent = card.title || `Card #${index + 1}`;
  if ($("mc-card-subline")) $("mc-card-subline").textContent = `${themeName} · ${card.stx || settings.stamp || "Stamp"}`;

  if ($("mc-prev-card")) $("mc-prev-card").disabled = list.length <= 1;
  if ($("mc-next-card")) $("mc-next-card").disabled = list.length <= 1;

  if (structural || resetTrack) {
    const dots = $("mc-pager-dots");
    if (dots) {
      dots.replaceChildren();
      list.forEach((cItem, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `mc-pager-dot${i === index ? " is-active" : ""}`;
        btn.title = cItem.title || `Card ${i + 1}`;
        btn.setAttribute("aria-label", `View ${cItem.title || `Card ${i + 1}`}`);
        btn.addEventListener("click", () => selectCard(i));
        dots.append(btn);
      });
    }
  }
}

function selectCard(idx, explicitDir = 0) {
  const list = getActiveCards();
  if (!list.length) return;
  const prevIdx = state.activeIndex;
  const wrapped = ((idx % list.length) + list.length) % list.length;
  let moveDir = explicitDir;
  if (!moveDir && prevIdx !== wrapped) {
    if (list.length >= 5) {
      const fwd = (wrapped - prevIdx + list.length) % list.length;
      const bwd = (prevIdx - wrapped + list.length) % list.length;
      moveDir = fwd <= bwd ? 1 : -1;
    } else {
      moveDir = wrapped > prevIdx ? 1 : -1;
    }
  }
  state.activeIndex = wrapped;
  state.flipped = false;
  renderStage({ structural: true, moveDir });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  persistLocalCompanionState();
}

function populateEditorSelects() {
  populateThemeSelect($("mc-in-theme"), true);

  const tfEntries = Object.entries(TF);
  const titleFontOpts = '<option value="">Theme Default</option>' + tfEntries.map(([k, v]) => `<option value="${k}">${escapeHtml(k)} — ${escapeHtml(v.f.split(",")[0].replace(/'/g, ""))}</option>`).join("");
  if ($("mc-in-title-font")) $("mc-in-title-font").innerHTML = titleFontOpts;
  if ($("mc-in-sub-font")) $("mc-in-sub-font").innerHTML = titleFontOpts;

  if ($("mc-in-border-style")) {
    $("mc-in-border-style").innerHTML = BORDER_STYLES.map(b => `<option value="${b.id}">${b.id + 1}. ${escapeHtml(b.name)}</option>`).join("");
  }
  if ($("mc-in-border-pattern")) {
    $("mc-in-border-pattern").innerHTML = PATTERN_KINDS.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  }
  if ($("mc-in-border-corner")) {
    $("mc-in-border-corner").innerHTML = CORNER_KINDS.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
  }
  if ($("mc-in-border-ornament")) {
    $("mc-in-border-ornament").innerHTML = ORNAMENT_KINDS.map(o => `<option value="${o.id}">${escapeHtml(o.name)}</option>`).join("");
  }
  if ($("mc-in-border-cmode")) {
    $("mc-in-border-cmode").innerHTML = COLOR_MODES.map(m => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join("");
  }
  if ($("mc-in-corner-hw")) {
    $("mc-in-corner-hw").innerHTML = CORNER_HARDWARE_OPTIONS.map(h => `<option value="${h.id}">${escapeHtml(h.name)}</option>`).join("");
  }
  if ($("mc-in-paper-pat")) {
    $("mc-in-paper-pat").innerHTML = PAPER_PATTERNS.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  }
  if ($("mc-in-stamp-shape")) {
    const shapes = '<option value="none">None</option>' + Object.entries(STAMPS).map(([k, v]) => `<option value="${k}">${escapeHtml(v.name || k)}</option>`).join("");
    $("mc-in-stamp-shape").innerHTML = shapes;
  }
}

function renderExtraStampsEditor() {
  const container = $("mc-extra-stamps-list");
  if (!container) return;
  const { card } = getActiveCard();
  if (!card) return;
  const settings = state.project.settings || {};
  const list = ensureCardExtraStamps(card, settings);
  container.replaceChildren();

  if (!list.length) {
    container.innerHTML = `<span class="mc-muted">No extra stamps on this card. Tap "+ Add Stamp" above.</span>`;
    return;
  }

  const shapeOpts = Object.entries(STAMPS).map(([k, v]) => `<option value="${k}">${escapeHtml(v.name || k)}</option>`).join("");
  list.forEach((xs, idx) => {
    const item = document.createElement("div");
    item.className = "mc-extra-item";
    item.innerHTML = `
      <div class="mc-extra-item-head">
        <span>Extra Stamp #${idx + 1}</span>
        <button class="mc-btn mc-icon-btn" type="button" data-xs-del="${idx}" aria-label="Delete extra stamp">✕</button>
      </div>
      <div class="mc-grid-2">
        <label class="mc-fld"><span>Text</span><input type="text" data-xs-field="text" data-xs-idx="${idx}" value="${escapeHtml(xs.text || "")}"></label>
        <label class="mc-fld"><span>Shape</span><select data-xs-field="shape" data-xs-idx="${idx}">${shapeOpts}</select></label>
        <label class="mc-fld"><span>Year</span><input type="text" data-xs-field="year" data-xs-idx="${idx}" value="${escapeHtml(xs.year || "")}"></label>
        <label class="mc-fld"><span>Rotation (${Math.round(xs.r || 0)}°)</span><input type="range" min="-60" max="60" step="2" data-xs-field="r" data-xs-idx="${idx}" value="${Number(xs.r) || 0}"></label>
        <label class="mc-fld"><span>Scale (${Math.round(xs.scale || 85)}%)</span><input type="range" min="40" max="180" step="5" data-xs-field="scale" data-xs-idx="${idx}" value="${Number(xs.scale) || 85}"></label>
        <label class="mc-fld"><span>Color</span><input type="color" data-xs-field="color" data-xs-idx="${idx}" value="${xs.color || "#d9322f"}"></label>
      </div>`;
    item.querySelector(`select[data-xs-idx="${idx}"]`).value = xs.shape || "rect";
    container.append(item);
  });
}

function syncEditorInputs() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const settings = state.project.settings || {};
  const lay = computeCompanionCardLayout(settings);
  const isVisiting = lay.isVisiting || card.kind === "visiting";

  if ($("mc-edit-subtitle")) $("mc-edit-subtitle").textContent = `Card #${index + 1} — edits apply to this card only`;
  if ($("mc-visiting-extra")) $("mc-visiting-extra").hidden = !isVisiting;
  if ($("mc-lbl-title")) $("mc-lbl-title").textContent = isVisiting ? "Full Name" : "Artist / Title";
  if ($("mc-lbl-genre")) $("mc-lbl-genre").textContent = isVisiting ? "Role / Title" : "Genre";
  if ($("mc-lbl-loc")) $("mc-lbl-loc").textContent = isVisiting ? "Company" : "Location";
  if ($("mc-lbl-year")) $("mc-lbl-year").textContent = isVisiting ? "Phone" : "Year";
  if ($("mc-lbl-code")) $("mc-lbl-code").textContent = isVisiting ? "Website" : "Code Badge";

  $("mc-in-title").value = card.title || "";
  $("mc-in-genre").value = (isVisiting ? card.role : card.genre) || card.genre || "";
  $("mc-in-loc").value = (isVisiting ? card.company : card.loc) || card.loc || "";
  $("mc-in-year").value = (isVisiting ? card.phone : card.year) || card.year || "";
  $("mc-in-code").value = (isVisiting ? card.website : card.code) || card.code || "";
  $("mc-in-email").value = card.email || "";
  $("mc-in-qr").value = card.qrText || "";
  $("mc-in-address").value = card.address || "";

  $("mc-in-zm").value = String(card.zm || 1);
  $("mc-val-zm").textContent = `${Number(card.zm || 1).toFixed(2)}×`;
  if ($("mc-in-photo-url")) {
    $("mc-in-photo-url").value = card.imgUrl || (String(card.img || "").startsWith("http") ? card.img : "");
  }
  $("mc-in-px").value = String(card.px || 0);
  $("mc-in-py").value = String(card.py || 0);
  $("mc-in-photo-filter").value = String(card.photoFilter ?? settings.photoFilter ?? 0);
  const mounts = Array.isArray(card.photoMounts) && card.photoMounts.length ? card.photoMounts : (settings.photoMounts || [0]);
  $("mc-in-mount").value = String(mounts[0] ?? 0);
  $("mc-in-halftone").checked = Boolean(card.halftone ?? settings.halftone);

  $("mc-in-doors").value = card.doors ?? settings.doors ?? "";
  $("mc-in-side").value = card.side ?? settings.side ?? "";
  $("mc-in-admit").value = card.admitText ?? settings.admitText ?? "";
  $("mc-in-pass").value = card.passText ?? settings.passText ?? "";

  $("mc-in-theme").value = card.theme || "";
  $("mc-in-h").value = String(Math.round(card.h ?? 35));
  $("mc-val-h").textContent = String(Math.round(card.h ?? 35));
  const satPct = Math.round((card.s ?? 0.75) * 100);
  $("mc-in-s").value = String(satPct);
  $("mc-val-s").textContent = String(satPct);
  $("mc-in-accent-picker").value = hslToHex(card);
  $("mc-in-grad-mode").value = card.gradMode ?? settings.gradMode ?? "";
  $("mc-in-title-font").value = card.titleFont || "";
  $("mc-in-sub-font").value = card.subFont || "";
  const tsVal = Math.round((Number(card.titleScale ?? settings.titleScale ?? 0.85) || 0.85) <= 2 ? (Number(card.titleScale ?? settings.titleScale ?? 0.85) * 100) : Number(card.titleScale ?? settings.titleScale ?? 85));
  $("mc-in-title-scale").value = String(tsVal);
  $("mc-val-ts").textContent = String(tsVal);
  $("mc-in-center-title").checked = Boolean(card.centerTitle ?? settings.centerTitle);

  const b = ensureCardBorderObject(card, settings);
  $("mc-in-border-style").value = String(b.style ?? 0);
  $("mc-in-border-width").value = String(b.width ?? 1.5);
  $("mc-val-bw").textContent = String(b.width ?? 1.5);
  $("mc-in-border-inset").value = String(b.inset ?? 2.5);
  $("mc-val-bi").textContent = String(b.inset ?? 2.5);
  $("mc-in-border-pattern").value = b.pattern || "solid";
  $("mc-in-border-corner").value = b.corner || "square";
  $("mc-in-border-ornament").value = b.ornament || "none";
  $("mc-in-border-cmode").value = b.colorMode || "accent";
  $("mc-in-border-color").value = b.color || "#ff5a36";
  $("mc-in-border-wear").value = String(b.wear ?? 0);
  $("mc-val-bwear").textContent = String(b.wear ?? 0);
  $("mc-in-border-inner").checked = Boolean(b.inner);
  $("mc-in-corner-hw").value = card.cornerHardware || settings.cornerHardware || "none";
  $("mc-in-paper-pat").value = card.paperPattern || settings.paperPattern || "none";
  const ppOp = card.paperPatternOpacity ?? settings.paperPatternOpacity ?? 24;
  $("mc-in-paper-op").value = String(ppOp);
  $("mc-val-ppop").textContent = String(ppOp);
  $("mc-in-grain").value = String(card.grain ?? settings.grain ?? 0);
  $("mc-in-edge-wear").value = String(card.edgeWear ?? settings.edgeWear ?? 0);
  $("mc-in-scuffs").value = String(card.scuffs ?? settings.scuffs ?? 0);
  $("mc-in-tear").value = String(card.tearStyle ?? settings.tearStyle ?? 0);

  $("mc-in-stamp-shape").value = card.sk || settings.stampShape || "round";
  $("mc-in-stamp-text").value = card.stx ?? settings.stamp ?? "Soul Fuel";
  $("mc-in-stamp-year").value = card.stampYear ?? settings.stampYear ?? "2026";
  $("mc-in-stamp-fill").value = card.stampStyle?.fillMode || settings.stampStyle?.fillMode || "ink";
  const stSz = card.stampSize ?? settings.stampSize ?? 100;
  $("mc-in-stamp-size").value = String(stSz);
  $("mc-val-stsz").textContent = String(stSz);
  const stW = card.stampWear ?? settings.stampWear ?? 35;
  $("mc-in-stamp-wear").value = String(stW);
  $("mc-val-stw").textContent = String(stW);
  $("mc-in-stamp-auto").checked = card.stampAuto !== undefined ? Boolean(card.stampAuto) : Boolean(settings.stampAuto);
  $("mc-in-stamp-color").value = card.stampColor || settings.stampColor || "#d9322f";

  const sxPct = Math.round(((card.stampPos?.x ?? 0.82) * 100));
  const syPct = Math.round(((card.stampPos?.y ?? 0.76) * 100));
  const srDeg = Math.round(card.stampPos?.r ?? -14);
  $("mc-in-st-x").value = String(sxPct);
  $("mc-val-stx").textContent = String(sxPct);
  $("mc-in-st-y").value = String(syPct);
  $("mc-val-sty").textContent = String(syPct);
  $("mc-in-st-rot").value = String(srDeg);
  $("mc-val-str").textContent = String(srDeg);
  renderExtraStampsEditor();

  $("mc-in-cardback").checked = Boolean(settings.cardBack);
  $("mc-in-nfc").checked = card.nfc !== undefined ? Boolean(card.nfc) : Boolean(settings.nfc);
  $("mc-in-nfc-style").value = card.nfcStyle || settings.nfcStyle || "ytmusic";
  $("mc-in-card-size").value = settings.cardSize || "ticket";
  $("mc-in-bleed").checked = Boolean(state.includeBleed);
  $("mc-in-punch").checked = card.punchHole !== undefined ? Boolean(card.punchHole) : Boolean(settings.punchHole);
}

function commitEdit() {
  renderStage({ structural: false });
  persistLocalCompanionState();
}

async function exportSinglePng(mode = "save") {
  const { card, index } = getActiveCard();
  if (!card) return;
  const side = state.flipped ? "back" : "front";
  const doc = buildSingleCardSvg({
    card,
    cardIndex: index,
    settings: { ...state.project.settings, ...(side === "back" ? { cardBack: true } : {}) },
    side,
    includeBleed: state.includeBleed,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  const ctxExportError = (c, err) => {
    if (!c.img && c.imgUrl) {
      return "External URL image blocked CORS during raster export — re-export JSON from desktop Studio with embedded photos or replace photo on device.";
    }
    return err?.message || String(err);
  };
  try {
    setStatus("Rendering 300 DPI PNG…");
    const canvas = await rasterizeSvg(doc.svg, doc.pxW, doc.pxH);
    const blob = await new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error("Canvas tainted"))), "image/png"));
    const slug = String(card.title || `card_${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `card_${index + 1}`;
    await deliverExportBlob(blob, `${slug}_${side}.png`, `${card.title || "Card"} (${side})`, { mode });
  } catch (err) {
    throw new Error(ctxExportError(card, err));
  }
}

async function exportSingleSvg() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const side = state.flipped ? "back" : "front";
  const doc = buildSingleCardSvg({
    card,
    cardIndex: index,
    settings: { ...state.project.settings, ...(side === "back" ? { cardBack: true } : {}) },
    side,
    includeBleed: state.includeBleed,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  const slug = String(card.title || `card_${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `card_${index + 1}`;
  const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${doc.svg}`], { type: "image/svg+xml" });
  await deliverExportBlob(blob, `${slug}_${side}.svg`, `${card.title || "Card"} SVG`);
}

async function exportSinglePdf() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) {
    setStatus("Offline jsPDF missing — use SVG or PNG export.");
    return;
  }
  const settings = state.project.settings || {};
  const sides = settings.cardBack ? ["front", "back"] : [state.flipped ? "back" : "front"];
  setStatus("Rendering 300 DPI PDF…");
  const firstDoc = buildSingleCardSvg({
    card,
    cardIndex: index,
    settings: { ...settings, cardBack: true },
    side: sides[0],
    includeBleed: state.includeBleed,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  });
  const pdf = new J({
    unit: "pt",
    format: [firstDoc.ptW, firstDoc.ptH],
    orientation: firstDoc.ptW > firstDoc.ptH ? "landscape" : "portrait"
  });
  for (let s = 0; s < sides.length; s++) {
    const d = s === 0 ? firstDoc : buildSingleCardSvg({
      card,
      cardIndex: index,
      settings: { ...settings, cardBack: true },
      side: sides[s],
      includeBleed: state.includeBleed,
      fontCss: FONTCSS,
      renderFront: renderCard,
      renderBack: renderCardBack
    });
    const c = await rasterizeSvg(d.svg, d.pxW, d.pxH);
    if (s > 0) pdf.addPage([d.ptW, d.ptH], d.ptW > d.ptH ? "landscape" : "portrait");
    pdf.addImage(c.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, d.ptW, d.ptH);
  }
  const blob = pdf.output("blob");
  const slug = String(card.title || `card_${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `card_${index + 1}`;
  await deliverExportBlob(blob, `${slug}_card.pdf`, `${card.title || "Card"} PDF`);
}

function printSingleCard() {
  const { card, index } = getActiveCard();
  if (!card) return;
  const sheet = $("mc-print-sheet");
  if (!sheet) return;
  const settings = state.project.settings || {};
  const sides = settings.cardBack ? ["front", "back"] : [state.flipped ? "back" : "front"];
  sheet.innerHTML = sides.map(side => buildSingleCardSvg({
    card,
    cardIndex: index,
    settings: { ...settings, cardBack: true },
    side,
    includeBleed: state.includeBleed,
    fontCss: FONTCSS,
    renderFront: renderCard,
    renderBack: renderCardBack
  }).svg).join("");
  window.print();
}

function bindEvents() {
  if ((isNativeCapacitor() || window.location?.protocol === "file:") && $("mc-studio-link")) {
    $("mc-studio-link").hidden = true;
  }
  const shareSupported = Boolean(
    (isNativeCapacitor() && window.Capacitor?.Plugins?.Share) ||
    (typeof navigator !== "undefined" && typeof navigator.share === "function")
  );
  if ($("mc-share-btn")) {
    $("mc-share-btn").hidden = !shareSupported;
  }

  $("mc-prev-card")?.addEventListener("click", () => selectCard(state.activeIndex - 1, -1));
  $("mc-next-card")?.addEventListener("click", () => selectCard(state.activeIndex + 1, 1));
  document.addEventListener("keydown", e => {
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "ArrowLeft") selectCard(state.activeIndex - 1, -1);
    else if (e.key === "ArrowRight") selectCard(state.activeIndex + 1, 1);
  });
  $("mc-flip-btn")?.addEventListener("click", () => {
    state.flipped = !state.flipped;
    if ($("mc-card-3d")) $("mc-card-3d").dataset.flipped = String(state.flipped);
  });

  $("mc-edit-btn")?.addEventListener("click", () => {
    const editor = $("mc-editor");
    if (!editor) return;
    editor.hidden = !editor.hidden;
    if (!editor.hidden) syncEditorInputs();
  });
  $("mc-close-editor")?.addEventListener("click", () => {
    if ($("mc-editor")) $("mc-editor").hidden = true;
  });

  document.querySelectorAll("[data-mc-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.mcTab;
      state.activeTab = target;
      document.querySelectorAll("[data-mc-tab]").forEach(b => {
        const active = b.dataset.mcTab === target;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll("[data-mc-panel]").forEach(p => {
        p.hidden = p.dataset.mcPanel !== target;
      });
    });
  });

  // 3D Coverflow Swipe/Drag + Center-Card Holographic Tilt + Side-Card Click
  const touchZone = $("mc-card-touch-zone");
  const coverflow = $("mc-coverflow");
  let pointerStart = null;
  let suppressSlideClickUntil = 0;

  touchZone?.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointerStart = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), dragActive: false };
    const card3d = $("mc-card-3d");
    if (card3d) card3d.dataset.tilting = "true";
  });

  touchZone?.addEventListener("pointermove", e => {
    if (pointerStart && e.pointerId === pointerStart.id && getActiveCards().length > 1) {
      const dx = e.clientX - pointerStart.x;
      const dy = e.clientY - pointerStart.y;
      if (!pointerStart.dragActive && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        pointerStart.dragActive = true;
        if (coverflow) coverflow.dataset.dragging = "true";
        const card3d = $("mc-card-3d");
        if (card3d) {
          card3d.dataset.tilting = "false";
          card3d.style.setProperty("--mc-rx", "0deg");
          card3d.style.setProperty("--mc-ry", "0deg");
        }
        try {
          touchZone.setPointerCapture?.(e.pointerId);
        } catch {}
      }
      if (pointerStart.dragActive) {
        const stepPx = Math.max(150, (touchZone.clientWidth || 320) * 0.54);
        const dragNorm = Math.max(-1.35, Math.min(1.35, dx / stepPx));
        updateCoverflowDrag(dragNorm);
        return;
      }
    }

    const card3d = $("mc-card-3d");
    if (!card3d || pointerStart?.dragActive) return;
    const rect = card3d.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
    card3d.style.setProperty("--mc-ry", `${(nx * 11).toFixed(2)}deg`);
    card3d.style.setProperty("--mc-rx", `${(-ny * 9).toFixed(2)}deg`);
    card3d.style.setProperty("--mc-gx", `${Math.round((nx + 1) * 50)}%`);
    card3d.style.setProperty("--mc-gy", `${Math.round((ny + 1) * 50)}%`);
  });

  const resetTilt = e => {
    const card3d = $("mc-card-3d");
    if (card3d) {
      card3d.dataset.tilting = "false";
      card3d.style.setProperty("--mc-rx", "0deg");
      card3d.style.setProperty("--mc-ry", "0deg");
    }
    if (pointerStart && (!e.pointerId || e.pointerId === pointerStart.id)) {
      const wasDragging = pointerStart.dragActive;
      const dx = (e.clientX ?? pointerStart.x) - pointerStart.x;
      const dt = Date.now() - pointerStart.t;
      pointerStart = null;

      if (wasDragging) {
        if (coverflow) delete coverflow.dataset.dragging;
        try {
          if (e.pointerId) touchZone.releasePointerCapture?.(e.pointerId);
        } catch {}
        suppressSlideClickUntil = Date.now() + 180;
        if (Math.abs(dx) > 48 || (Math.abs(dx) > 22 && dt < 240)) {
          selectCard(dx < 0 ? state.activeIndex + 1 : state.activeIndex - 1, dx < 0 ? 1 : -1);
        } else {
          updateCoverflowDrag(0);
        }
      }
    }
  };
  touchZone?.addEventListener("pointerup", resetTilt);
  touchZone?.addEventListener("pointerleave", resetTilt);
  touchZone?.addEventListener("pointercancel", resetTilt);

  coverflow?.addEventListener("click", e => {
    if (Date.now() < suppressSlideClickUntil) return;
    const slide = e.target.closest(".mc-cf-slide");
    if (!slide || slide.classList.contains("is-active")) return;
    const idx = Number(slide.dataset.cardIndex);
    const rel = Number(slide.dataset.cfRel || 0);
    if (Number.isInteger(idx)) {
      selectCard(idx, rel > 0 ? 1 : -1);
    }
  });

  // Import & Save JSON
  $("mc-import-btn")?.addEventListener("click", () => $("mc-import-file")?.click());
  $("mc-import-file")?.addEventListener("change", async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      state.projectGeneration += 1;
      const gen = state.projectGeneration;
      state.project = parseCompanionProject(text, file.name);
      state.activeIndex = 0;
      state.flipped = false;
      renderStage({ structural: true, resetTrack: true });
      if (!$("mc-editor")?.hidden) syncEditorInputs();
      persistLocalCompanionState();
      const activeCount = getActiveCards().length;
      const withPhotos = getActiveCards().filter(c => c.img || c.imgUrl).length;
      setStatus(`Loaded ${activeCount} cards${withPhotos ? ` (${withPhotos} with photos)` : ""} from ${file.name}`);
      const { remoteFailed } = await hydrateProjectImages(gen);
      if (remoteFailed > 0 && state.projectGeneration === gen) {
        setStatus(`Loaded ${activeCount} cards (${remoteFailed} remote URL photo${remoteFailed === 1 ? "" : "s"} could not load — try embedded JSON).`);
      }
    } catch (err) {
      setStatus(`Could not load JSON: ${err.message || err}`);
    } finally {
      e.target.value = "";
    }
  });

  $("mc-export-json")?.addEventListener("click", () => {
    const jsonText = serializeCompanionProject(state.project);
    const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
    deliverExportBlob(new Blob([jsonText], { type: "application/json" }), `${slug}.json`, state.project.name || "Ticket Card Deck JSON", { mode: "save" })
      .catch(err => setStatus(`Save JSON failed: ${err.message || err}`));
  });

  $("mc-png-btn")?.addEventListener("click", () => exportSinglePng("save").catch(err => setStatus(`PNG failed: ${err.message || err}`)));
  $("mc-svg-btn")?.addEventListener("click", () => exportSingleSvg().catch(err => setStatus(`SVG failed: ${err.message || err}`)));
  $("mc-pdf-btn")?.addEventListener("click", () => exportSinglePdf().catch(err => setStatus(`PDF failed: ${err.message || err}`)));
  $("mc-share-btn")?.addEventListener("click", () => exportSinglePng("share").catch(err => setStatus(`Share failed: ${err.message || err}`)));
  $("mc-print-btn")?.addEventListener("click", printSingleCard);

  // Bind Editor Field Mutations cleanly onto Active Card
  const bindVal = (id, fn) => $(id)?.addEventListener("input", e => {
    const { card } = getActiveCard();
    if (!card) return;
    fn(card, e.target);
    commitEdit();
  });
  const bindChange = (id, fn) => $(id)?.addEventListener("change", e => {
    const { card } = getActiveCard();
    if (!card) return;
    fn(card, e.target);
    commitEdit();
  });

  bindVal("mc-in-title", (c, el) => { c.title = el.value; });
  bindVal("mc-in-genre", (c, el) => {
    if (computeCompanionCardLayout(state.project.settings).isVisiting || c.kind === "visiting") c.role = el.value;
    c.genre = el.value;
  });
  bindVal("mc-in-loc", (c, el) => {
    if (computeCompanionCardLayout(state.project.settings).isVisiting || c.kind === "visiting") c.company = el.value;
    c.loc = el.value;
  });
  bindVal("mc-in-year", (c, el) => {
    if (computeCompanionCardLayout(state.project.settings).isVisiting || c.kind === "visiting") c.phone = el.value;
    c.year = el.value;
  });
  bindVal("mc-in-code", (c, el) => {
    if (computeCompanionCardLayout(state.project.settings).isVisiting || c.kind === "visiting") c.website = el.value;
    c.code = el.value;
  });
  bindVal("mc-in-email", (c, el) => { c.email = el.value; });
  bindVal("mc-in-qr", (c, el) => { c.qrText = el.value; });
  bindVal("mc-in-address", (c, el) => { c.address = el.value; });

  bindVal("mc-in-zm", (c, el) => { c.zm = Number(el.value) || 1; $("mc-val-zm").textContent = `${c.zm.toFixed(2)}×`; });
  bindVal("mc-in-px", (c, el) => { c.px = Number(el.value) || 0; });
  bindVal("mc-in-py", (c, el) => { c.py = Number(el.value) || 0; });
  bindChange("mc-in-photo-filter", (c, el) => { c.photoFilter = Number(el.value) || 0; });
  bindChange("mc-in-mount", (c, el) => { c.photoMounts = [Number(el.value) || 0]; });
  bindChange("mc-in-halftone", (c, el) => { c.halftone = Boolean(el.checked); });

  $("mc-pick-photo")?.addEventListener("click", () => $("mc-photo-file")?.click());
  $("mc-clear-photo")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    delete card.img;
    delete card.imgUrl;
    delete card.iw;
    delete card.ih;
    if ($("mc-in-photo-url")) $("mc-in-photo-url").value = "";
    commitEdit();
    setStatus("Removed card photo.");
  });
  $("mc-photo-file")?.addEventListener("change", e => {
    const file = e.target.files?.[0];
    const { card } = getActiveCard();
    if (!file || !card) return;
    const reader = new FileReader();
    reader.onload = () => {
      const im = new Image();
      im.onload = () => {
        delete card.accent;
        Object.assign(card, compressImageToCardData(im, "", false));
        syncEditorInputs();
        commitEdit();
        setStatus("Updated card photo.");
      };
      im.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });

  const loadPhotoFromUrl = async () => {
    const { card } = getActiveCard();
    const rawUrl = $("mc-in-photo-url")?.value?.trim();
    if (!card) return;
    if (!rawUrl) {
      setStatus("Enter an https:// image URL first.");
      return;
    }
    const loadBtn = $("mc-load-photo-url");
    if (loadBtn) loadBtn.disabled = true;
    setStatus("Loading photo from URL…");
    try {
      const data = await processImageUrl(rawUrl);
      if (data.h !== undefined) delete card.accent;
      Object.assign(card, data);
      syncEditorInputs();
      commitEdit();
      setStatus(data.corsLimited ? "Loaded remote photo (CORS limits PNG/PDF raster export)." : "Loaded and cached photo from URL.");
    } catch (err) {
      setStatus(err?.message || "Could not load image URL.");
    } finally {
      if (loadBtn) loadBtn.disabled = false;
    }
  };
  $("mc-load-photo-url")?.addEventListener("click", loadPhotoFromUrl);
  $("mc-in-photo-url")?.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      loadPhotoFromUrl();
    }
  });

  bindVal("mc-in-doors", (c, el) => { c.doors = el.value; });
  bindVal("mc-in-side", (c, el) => { c.side = el.value; });
  bindVal("mc-in-admit", (c, el) => { c.admitText = el.value; });
  bindVal("mc-in-pass", (c, el) => { c.passText = el.value; });

  bindChange("mc-in-theme", (c, el) => {
    if (el.value) c.theme = el.value;
    else delete c.theme;
  });
  bindVal("mc-in-h", (c, el) => {
    c.h = Number(el.value) || 0;
    delete c.accent;
    $("mc-val-h").textContent = String(Math.round(c.h));
    $("mc-in-accent-picker").value = hslToHex(c);
  });
  bindVal("mc-in-s", (c, el) => {
    c.s = Math.max(0, Math.min(1, Number(el.value) / 100));
    delete c.accent;
    $("mc-val-s").textContent = el.value;
    $("mc-in-accent-picker").value = hslToHex(c);
  });
  bindVal("mc-in-accent-picker", (c, el) => {
    const hs = hexToHS(el.value);
    c.accent = hs.accent || el.value;
    c.h = hs.h;
    c.s = hs.s;
  });
  $("mc-clear-accent")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    delete card.accent;
    $("mc-in-accent-picker").value = hslToHex(card);
    commitEdit();
  });
  bindChange("mc-in-grad-mode", (c, el) => { c.gradMode = el.value; });
  bindChange("mc-in-title-font", (c, el) => { c.titleFont = el.value; });
  bindChange("mc-in-sub-font", (c, el) => { c.subFont = el.value; });
  bindVal("mc-in-title-scale", (c, el) => { c.titleScale = Number(el.value) / 100; $("mc-val-ts").textContent = el.value; });
  bindChange("mc-in-center-title", (c, el) => { c.centerTitle = Boolean(el.checked); });

  const mutateBorder = (c, fn) => {
    c.border = ensureCardBorderObject(c, state.project.settings);
    fn(c.border);
  };
  bindChange("mc-in-border-style", (c, el) => {
    const id = Number(el.value) || 0;
    delete c.border;
    c.borderStyle = id;
    c.border = ensureCardBorderObject(c, state.project.settings);
    syncEditorInputs();
  });
  bindVal("mc-in-border-width", (c, el) => mutateBorder(c, b => { b.width = Number(el.value); $("mc-val-bw").textContent = el.value; }));
  bindVal("mc-in-border-inset", (c, el) => mutateBorder(c, b => { b.inset = Number(el.value); $("mc-val-bi").textContent = el.value; }));
  bindChange("mc-in-border-pattern", (c, el) => mutateBorder(c, b => { b.pattern = el.value; }));
  bindChange("mc-in-border-corner", (c, el) => mutateBorder(c, b => { b.corner = el.value; }));
  bindChange("mc-in-border-ornament", (c, el) => mutateBorder(c, b => { b.ornament = el.value; }));
  bindChange("mc-in-border-cmode", (c, el) => mutateBorder(c, b => { b.colorMode = el.value; }));
  bindVal("mc-in-border-color", (c, el) => mutateBorder(c, b => { b.colorMode = "custom"; b.color = el.value; $("mc-in-border-cmode").value = "custom"; }));
  bindVal("mc-in-border-wear", (c, el) => mutateBorder(c, b => { b.wear = Number(el.value); $("mc-val-bwear").textContent = el.value; }));
  bindChange("mc-in-border-inner", (c, el) => mutateBorder(c, b => { b.inner = Boolean(el.checked); }));
  bindChange("mc-in-corner-hw", (c, el) => { c.cornerHardware = el.value; });
  bindChange("mc-in-paper-pat", (c, el) => { c.paperPattern = el.value; });
  bindVal("mc-in-paper-op", (c, el) => { c.paperPatternOpacity = Number(el.value); $("mc-val-ppop").textContent = el.value; });
  bindVal("mc-in-grain", (c, el) => { c.grain = Number(el.value); });
  bindVal("mc-in-edge-wear", (c, el) => { c.edgeWear = Number(el.value); });
  bindVal("mc-in-scuffs", (c, el) => { c.scuffs = Number(el.value); });
  bindChange("mc-in-tear", (c, el) => { c.tearStyle = Number(el.value) || 0; });

  // Stamps tab
  bindChange("mc-in-stamp-shape", (c, el) => { c.sk = el.value; });
  bindVal("mc-in-stamp-text", (c, el) => { c.stx = el.value; });
  bindVal("mc-in-stamp-year", (c, el) => { c.stampYear = el.value; });
  bindChange("mc-in-stamp-fill", (c, el) => {
    c.stampStyle = { ...(c.stampStyle || {}), fillMode: el.value };
  });
  bindVal("mc-in-stamp-size", (c, el) => { c.stampSize = Number(el.value); $("mc-val-stsz").textContent = el.value; });
  bindVal("mc-in-stamp-wear", (c, el) => { c.stampWear = Number(el.value); $("mc-val-stw").textContent = el.value; });
  bindChange("mc-in-stamp-auto", (c, el) => { c.stampAuto = Boolean(el.checked); });
  bindVal("mc-in-stamp-color", (c, el) => {
    c.stampAuto = false;
    c.stampColor = el.value;
    $("mc-in-stamp-auto").checked = false;
  });

  const mutateStampPos = (c, fn) => {
    c.stampPos = {
      x: c.stampPos?.x ?? 0.82,
      y: c.stampPos?.y ?? 0.76,
      r: c.stampPos?.r ?? -14,
      scale: c.stampPos?.scale ?? 1
    };
    fn(c.stampPos);
  };
  bindVal("mc-in-st-x", (c, el) => mutateStampPos(c, p => { p.x = Number(el.value) / 100; $("mc-val-stx").textContent = el.value; }));
  bindVal("mc-in-st-y", (c, el) => mutateStampPos(c, p => { p.y = Number(el.value) / 100; $("mc-val-sty").textContent = el.value; }));
  bindVal("mc-in-st-rot", (c, el) => mutateStampPos(c, p => { p.r = Number(el.value); $("mc-val-str").textContent = el.value; }));

  $("mc-add-extra-stamp")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    const list = ensureCardExtraStamps(card, state.project.settings);
    if (list.length >= 6) {
      setStatus("Maximum 6 extra stamps per card.");
      return;
    }
    list.push({ id: `xs_${Date.now().toString(36)}`, text: "LIMITED", shape: "rect", year: "2026", scale: 85, r: -10, autoColor: true, fillMode: "inherit" });
    card.extraStamps = list;
    renderExtraStampsEditor();
    commitEdit();
  });

  $("mc-extra-stamps-list")?.addEventListener("input", e => {
    const { card } = getActiveCard();
    const idx = Number(e.target.dataset.xsIdx);
    const field = e.target.dataset.xsField;
    if (!card || !field || !Number.isInteger(idx)) return;
    const list = ensureCardExtraStamps(card, state.project.settings);
    const entry = list[idx];
    if (!entry) return;
    if (field === "r" || field === "scale") entry[field] = Number(e.target.value);
    else if (field === "color") { entry.color = e.target.value; entry.autoColor = false; }
    else entry[field] = e.target.value;
    card.extraStamps = list;
    commitEdit();
  });

  $("mc-extra-stamps-list")?.addEventListener("click", e => {
    const delBtn = e.target.closest("[data-xs-del]");
    if (!delBtn) return;
    const { card } = getActiveCard();
    if (!card) return;
    const idx = Number(delBtn.dataset.xsDel);
    const list = ensureCardExtraStamps(card, state.project.settings);
    list.splice(idx, 1);
    card.extraStamps = list;
    renderExtraStampsEditor();
    commitEdit();
  });

  // Back / Size / Reset
  $("mc-in-cardback")?.addEventListener("change", e => {
    state.project.settings.cardBack = Boolean(e.target.checked);
    commitEdit();
  });
  bindChange("mc-in-nfc", (c, el) => { c.nfc = Boolean(el.checked); });
  bindChange("mc-in-nfc-style", (c, el) => { c.nfcStyle = el.value; });
  $("mc-in-card-size")?.addEventListener("change", e => {
    state.project.settings.cardSize = e.target.value;
    renderStage({ structural: true, resetTrack: true });
    persistLocalCompanionState();
  });
  $("mc-in-bleed")?.addEventListener("change", e => {
    state.includeBleed = Boolean(e.target.checked);
    persistLocalCompanionState();
  });
  bindChange("mc-in-punch", (c, el) => { c.punchHole = Boolean(el.checked); });

  $("mc-reset-card")?.addEventListener("click", () => {
    const { card } = getActiveCard();
    if (!card) return;
    CARD_STYLE_OVERRIDE_KEYS.forEach(k => { delete card[k]; });
    delete card.stx;
    delete card.borderStyle;
    syncEditorInputs();
    commitEdit();
    setStatus("Reset card style overrides to deck defaults.");
  });
}

async function init() {
  hydrateIcons();
  bindTapTooltips();
  populateEditorSelects();
  bindEvents();
  await loadLocalCompanionState();
  state.projectGeneration += 1;
  renderStage({ structural: true, resetTrack: true });
  if (!$("mc-editor")?.hidden) syncEditorInputs();
  hydrateProjectImages(state.projectGeneration);
}

init();
