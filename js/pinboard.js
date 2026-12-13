import { DEFAULT_CARDS, SET0, blankCard, loadSession } from "./storage.js?v=phase12c-fix3";
import { BUILTIN_THEMES, CUSTOM, THEMES, buildCustom, refreshSavedThemes } from "./themes.js?v=phase12c-fix3";
import { FONTCSS, injectFonts } from "./fonts.js?v=phase12c-fix3";
import { CW, computeLayout, renderCard, renderCardBack } from "./svg-engine.js?v=phase12c-fix3";
import { renderBox3dFaces, normalizeBoxTemplateSettings } from "./box-template.mjs?v=phase12c-fix3";
import { bindTapTooltips, hydrateIcons } from "./icons.mjs?v=phase12c-fix3";

const $ = id => document.getElementById(id);
const STORAGE_KEY = "ticketStudioPinboardV1";
const BOARD_W = 1920;
const BOARD_H = 1160;
const PHOTO_W = 132;
const PHOTO_H = 122;
const NOTE_W = 152;
const NOTE_H = 136;
const NOTE_TONES = ["yellow", "peach", "mint", "sky"];
const VALID_SURFACES = new Set(["whiteboard", "cork", "slate", "oak"]);
const VALID_MOUNTS = new Set(["clean", "pin", "tape"]);

let studioSession = null;
let effectiveCfg = { ...SET0 };
let cardLayout = computeLayout("a4", "ticket", "landscape");
let activeCards = [];
let cardW = 148;
let cardH = 208;
let cornerRadiusPx = 4;
let zCounter = 20;
let stackCounter = 1;

const boardState = {
  mode: "wall", // "wall" | "desk"
  surface: "whiteboard",
  mountStyle: "pin",
  snapStacks: true,
  camX: 0,
  camY: 0,
  camRx: 0,
  camRy: 0,
  zoom: 0.78,
  showBox: true,
  boxStyleOverride: "",
  boxOpen: 0, // 0..1
  boxX: 1620,
  boxY: 500,
  boxRx: -16,
  boxRy: -28,
  boxRz: 4,
  boxZ: 15,
  selectedCardId: "",
  selectedIsBox: false,
  items: [], // { id, index, x, y, rz, flipped, stackId, stackPos, z }
  evidenceById: {} // [itemId]: { photoPinned, photoX, photoY, photoRz, photoZ, notePinned, noteX, noteY, noteRz, noteZ }
};

let boxPlayData = null; // { model, scalePxPerMm, partsById }
let boxAnimRaf = 0;
let dragAction = null;
let inspectCardIndex = -1;
let inspectRotation = { rx: -10, ry: -24 };
let inspectDrag = null;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function safeSetPointerCapture(el, pointerId) {
  try {
    el?.setPointerCapture?.(pointerId);
  } catch {
    // Ignore NotFoundError on synthetic or already-released pointer events.
  }
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function scopeSvgIds(markup, prefix) {
  return String(markup || "")
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${prefix}${id}"`)
    .replace(/\burl\(#([^)]+)\)/g, (_, id) => `url(#${prefix}${id})`);
}

function getCardId(card, idx) {
  const title = String(card?.title || "").trim().slice(0, 24);
  return `pb_${idx}_${title.replace(/\W+/g, "") || "card"}`;
}

function buildEffectiveConfig(rawSettings = {}) {
  Object.assign(CUSTOM, rawSettings.customTheme || CUSTOM);
  buildCustom();
  refreshSavedThemes();
  const merged = { ...SET0, ...rawSettings };
  if (!merged.style || (!THEMES[merged.style] && !BUILTIN_THEMES[merged.style])) {
    merged.style = "cream";
  }
  return merged;
}

function computeBoardDimensions(settings) {
  cardLayout = computeLayout(
    settings.paperSize || "a4",
    settings.cardSize || "ticket",
    settings.cardOrientation || "landscape"
  );
  cardW = cardLayout.isVisiting && cardLayout.orientation === "landscape" ? 176 : 148;
  cardH = Math.round(cardW * (cardLayout.CH / CW));
  const physW = cardLayout.physW || 60;
  const crad = Math.max(0, Number(settings.cutterCorners) || 0);
  cornerRadiusPx = crad > 0 ? Math.max(3, Math.round((crad / physW) * cardW)) : 2;
}

function wrapCardSvg(innerMarkup) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CW} ${cardLayout.CH}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet"><defs><style>${FONTCSS}</style></defs>${innerMarkup}</svg>`;
}

function getCameraTransform() {
  return `translate3d(${boardState.camX.toFixed(1)}px, ${boardState.camY.toFixed(1)}px, 0px) scale(${boardState.zoom.toFixed(3)}) rotateX(${boardState.camRx.toFixed(1)}deg) rotateY(${boardState.camRy.toFixed(1)}deg)`;
}

function applyCameraTransform() {
  const cam = $("pb-camera");
  if (cam) cam.style.transform = getCameraTransform();
  if ($("pb-zoom-reset")) $("pb-zoom-reset").textContent = `${Math.round(boardState.zoom * 100)}%`;
}

function screenDeltaToBoard(dxScreen, dyScreen) {
  const cosX = Math.max(0.32, Math.cos((boardState.camRx * Math.PI) / 180));
  const cosY = Math.max(0.32, Math.cos((boardState.camRy * Math.PI) / 180));
  return {
    dx: dxScreen / (boardState.zoom * cosY),
    dy: dyScreen / (boardState.zoom * cosX)
  };
}

function clientToBoard(clientX, clientY) {
  const vp = $("pb-viewport");
  if (!vp) return { x: BOARD_W / 2, y: BOARD_H / 2 };
  const rect = vp.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const { dx, dy } = screenDeltaToBoard(clientX - cx - boardState.camX, clientY - cy - boardState.camY);
  return {
    x: BOARD_W / 2 + dx,
    y: BOARD_H / 2 + dy
  };
}

function getCardThemeKey(card, index) {
  const per = Math.max(1, cardLayout.PER || 9);
  const page = Math.floor(index / per);
  const pageTheme = studioSession?.settings?.pageThemes?.[page] || effectiveCfg.pageThemes?.[page] || "";
  if (card?.theme && THEMES[card.theme]) return card.theme;
  if (pageTheme && THEMES[pageTheme]) return pageTheme;
  return effectiveCfg.style || "cream";
}

function arrangeItems(kind = "gallery") {
  const count = boardState.items.length;
  if (!count) return;
  const padX = 110;
  const padY = 95;
  const usableW = BOARD_W - padX * 2 - (boardState.showBox ? 250 : 0);

  if (kind === "stack") {
    stackCounter++;
    const sid = `st_${stackCounter}`;
    const cx = Math.round(BOARD_W * 0.45 - cardW / 2);
    const cy = Math.round(BOARD_H * 0.5 - cardH / 2);
    boardState.items.forEach((item, idx) => {
      item.stackId = sid;
      item.stackType = "stack";
      item.stackPos = idx;
      item.x = cx + idx * 1.4;
      item.y = cy - idx * 1.3;
      item.rx = 0;
      item.ry = 0;
      item.rz = ((idx % 5) - 2) * 1.1;
      item.z = ++zCounter;
    });
  } else if (kind === "fan") {
    stackCounter++;
    const sid = `st_${stackCounter}`;
    const cx = BOARD_W * 0.45 - cardW / 2;
    const cy = BOARD_H * 0.55 - cardH / 2;
    const maxSpan = Math.min(68, Math.max(24, 520 / Math.max(1, count - 1)));
    const mid = (count - 1) / 2;
    boardState.items.forEach((item, idx) => {
      const off = idx - mid;
      const rad = off * 6.2;
      item.stackId = count > 1 ? sid : null;
      item.stackType = count > 1 ? "fan" : "";
      item.stackPos = idx;
      item.x = cx + off * maxSpan;
      item.y = cy + Math.abs(off) * Math.abs(off) * 3.4 - 40;
      item.rx = 0;
      item.ry = 0;
      item.rz = clamp(rad, -38, 38);
      item.z = ++zCounter;
    });
  } else if (kind === "scatter") {
    boardState.items.forEach((item, idx) => {
      const seed = (idx + 1) * 9301 + 49297;
      const rx = ((Math.sin(seed * 0.13) + 1) * 0.5);
      const ry = ((Math.cos(seed * 0.29) + 1) * 0.5);
      const rr = (Math.sin(seed * 0.71) * 26);
      item.stackId = null;
      item.stackType = "";
      item.stackPos = 0;
      item.x = padX + rx * Math.max(180, usableW - cardW);
      item.y = padY + ry * Math.max(180, BOARD_H - padY * 2 - cardH);
      item.rx = 0;
      item.ry = 0;
      item.rz = Math.round(rr * 10) / 10;
      item.z = ++zCounter;
    });
  } else if (kind === "themes") {
    const groups = new Map();
    boardState.items.forEach(item => {
      const key = getCardThemeKey(activeCards[item.index], item.index);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });
    const cols = Math.max(1, Math.min(groups.size, Math.floor(usableW / (cardW + 90))));
    const gapX = cardW + 90;
    const gapY = cardH + 75;
    let gi = 0;
    groups.forEach(list => {
      stackCounter++;
      const sid = `st_${stackCounter}`;
      const col = gi % cols;
      const row = Math.floor(gi / cols);
      const totalRow = Math.min(groups.size - row * cols, cols);
      const startX = Math.max(80, (usableW - totalRow * gapX + 90) / 2 + 50);
      const bx = startX + col * gapX;
      const by = 140 + row * gapY;
      list.forEach((item, pos) => {
        item.stackId = list.length > 1 ? sid : null;
        item.stackType = list.length > 1 ? "stack" : "";
        item.stackPos = list.length > 1 ? pos : 0;
        item.x = bx + pos * 2.2;
        item.y = by - pos * 2.0;
        item.rx = 0;
        item.ry = 0;
        item.rz = ((pos % 3) - 1) * 1.6;
        item.z = ++zCounter;
      });
      gi++;
    });
  } else {
    // Wall Gallery / Grid
    const stepX = cardW + 36;
    const stepY = cardH + 40;
    const cols = Math.max(1, Math.min(count, Math.floor(usableW / stepX)));
    const rows = Math.ceil(count / cols);
    const totalW = cols * stepX - 36;
    const totalH = rows * stepY - 40;
    const startX = Math.max(70, (BOARD_W - (boardState.showBox ? 230 : 0) - totalW) / 2);
    const startY = Math.max(75, (BOARD_H - totalH) / 2);
    boardState.items.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      item.stackId = null;
      item.stackType = "";
      item.stackPos = 0;
      item.x = startX + col * stepX;
      item.y = startY + row * stepY;
      item.rx = 0;
      item.ry = 0;
      item.rz = ((idx % 3) - 1) * (kind === "gallery" ? 1.8 : 0);
      item.z = ++zCounter;
    });
  }

  // Keep box parked nicely inside the right margin with room for open lids/drawers
  boardState.boxX = BOARD_W - 300;
  boardState.boxY = Math.round(BOARD_H * 0.44);
  syncBoardItemTransforms();
  saveBoardState();
}

function saveBoardState() {
  try {
    const compactEvidence = {};
    Object.entries(boardState.evidenceById || {}).forEach(([id, ev]) => {
      if (!ev || (!ev.photoPinned && !ev.notePinned)) return;
      compactEvidence[id] = {
        photoPinned: Boolean(ev.photoPinned),
        photoX: Math.round(ev.photoX || 0),
        photoY: Math.round(ev.photoY || 0),
        photoRz: Math.round((ev.photoRz || 0) * 10) / 10,
        photoZ: ev.photoZ || 10,
        notePinned: Boolean(ev.notePinned),
        noteX: Math.round(ev.noteX || 0),
        noteY: Math.round(ev.noteY || 0),
        noteRz: Math.round((ev.noteRz || 0) * 10) / 10,
        noteZ: ev.noteZ || 10
      };
    });
    const compact = {
      mode: boardState.mode,
      surface: boardState.surface,
      mountStyle: boardState.mountStyle,
      snapStacks: boardState.snapStacks,
      showBox: boardState.showBox,
      boxStyleOverride: boardState.boxStyleOverride,
      boxOpen: boardState.boxOpen,
      boxX: Math.round(boardState.boxX),
      boxY: Math.round(boardState.boxY),
      boxRx: Math.round(boardState.boxRx * 10) / 10,
      boxRy: Math.round(boardState.boxRy * 10) / 10,
      items: boardState.items.map(it => ({
        id: it.id,
        index: it.index,
        x: Math.round(it.x),
        y: Math.round(it.y),
        rx: Math.round((it.rx || 0) * 10) / 10,
        ry: Math.round((it.ry || 0) * 10) / 10,
        rz: Math.round(it.rz * 10) / 10,
        flipped: Boolean(it.flipped),
        stackId: it.stackId || null,
        stackType: it.stackType || "",
        stackPos: it.stackPos || 0,
        z: it.z
      })),
      evidenceById: compactEvidence
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedBoardState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return raw && typeof raw === "object" ? raw : null;
  } catch {
    return null;
  }
}

function getCardEl(id) {
  return $("pb-board")?.querySelector(`.pb-card[data-item-id="${CSS.escape(id)}"]`);
}

function getBoxEl() {
  return $("pb-board")?.querySelector(".pb-box-prop");
}

function computeStackInfo() {
  const stacks = new Map();
  boardState.items.forEach(item => {
    if (!item.stackId) return;
    if (!stacks.has(item.stackId)) stacks.set(item.stackId, []);
    stacks.get(item.stackId).push(item);
  });
  stacks.forEach(list => {
    list.sort((a, b) => a.stackPos - b.stackPos || a.z - b.z);
    list.forEach((it, idx) => { it.stackPos = idx; });
  });
  return stacks;
}

function getCardZHeight(item, isDragging = false) {
  const stackGap = boardState.mode === "desk" ? 3.5 : 2.6;
  const base = (item.stackId ? item.stackPos * stackGap : 0) + (boardState.mode === "wall" ? 4 : 2);
  const radX = (Math.abs(item.rx || 0) * Math.PI) / 180;
  const radY = (Math.abs(item.ry || 0) * Math.PI) / 180;
  const tiltClearance = Math.round((cardH * 0.52) * Math.sin(radX) + (cardW * 0.52) * Math.sin(radY));
  return base + tiltClearance + (isDragging ? 42 : 0);
}

function applySingleCardTransform(item, el, { dragTiltX = 0, dragTiltY = 0, isDragging = false } = {}) {
  if (!el) return;
  const liftZ = getCardZHeight(item, isDragging);
  const scale = isDragging ? 1.04 : 1;
  el.style.zIndex = String(item.z);
  el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, ${liftZ.toFixed(1)}px) rotateZ(${item.rz.toFixed(1)}deg) scale(${scale})`;
  const flipper = el.querySelector(".pb-card-flipper");
  if (flipper) {
    const flipY = item.flipped ? 180 : 0;
    const totalX = (item.rx || 0) + dragTiltX;
    const totalY = flipY + (item.ry || 0) + dragTiltY;
    flipper.style.transform = `rotateX(${totalX.toFixed(1)}deg) rotateY(${totalY.toFixed(1)}deg)`;
  }
}

function getEvidenceEl(itemId, kind) {
  return $("pb-board")?.querySelector(`.pb-evidence-item[data-item-id="${CSS.escape(itemId)}"][data-ev-kind="${CSS.escape(kind)}"]`);
}

function getSafePhotoUrl(card) {
  const raw = String(card?.img || card?.imgUrl || "").trim();
  if (!raw) return "";
  if (/^(https?:|data:image\/|blob:|\/|\.\/|\.\.\/)/i.test(raw)) return raw;
  return "";
}

function getCardPhotoMarkup(card) {
  const url = getSafePhotoUrl(card);
  if (url) {
    return `<div class="pb-photo-frame"><img src="${escapeHtml(url)}" alt="" loading="lazy" draggable="false"></div>`;
  }
  const hue = Number.isFinite(Number(card?.h)) ? Number(card.h) : 28;
  return `<div class="pb-photo-frame" style="background:linear-gradient(145deg, hsl(${hue} 42% 28%), hsl(${(hue + 26) % 360} 36% 16%))"><div class="pb-photo-placeholder"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h4l2-2h4l2 2h4v12H4z"/><circle cx="12" cy="13" r="3.5"/></svg></div></div>`;
}

function getCardPostitData(card, idx) {
  const isVisiting = card?.kind === "visiting";
  const title = card?.title || (isVisiting ? `Contact #${idx + 1}` : `Ticket #${idx + 1}`);
  const lines = isVisiting
    ? [card?.role, card?.company, card?.phone, card?.email || card?.website].filter(Boolean).slice(0, 4)
    : [card?.genre, [card?.loc, card?.year].filter(Boolean).join(" · ")].filter(Boolean);
  return {
    title,
    lines,
    code: isVisiting ? "" : String(card?.code || "").trim(),
    tone: NOTE_TONES[idx % NOTE_TONES.length]
  };
}

function ensureEvidenceRecord(itemId) {
  if (!boardState.evidenceById[itemId]) {
    boardState.evidenceById[itemId] = {
      photoPinned: false,
      photoX: 0,
      photoY: 0,
      photoRz: 0,
      photoZ: ++zCounter,
      notePinned: false,
      noteX: 0,
      noteY: 0,
      noteRz: 0,
      noteZ: ++zCounter
    };
  }
  return boardState.evidenceById[itemId];
}

function syncCorkTrayPinStates() {
  document.querySelectorAll(".pb-tray-evidence-source").forEach(el => {
    const ev = boardState.evidenceById[el.dataset.itemId];
    const isPinned = el.dataset.evKind === "note" ? Boolean(ev?.notePinned) : Boolean(ev?.photoPinned);
    el.classList.toggle("is-pinned", isPinned);
  });
}

function renderCorkTrays({ forceRebuild = false } = {}) {
  const photosTray = $("pb-cork-photos-tray");
  const notesTray = $("pb-cork-notes-tray");
  const photosList = $("pb-cork-photos-list");
  const notesList = $("pb-cork-notes-list");
  const isCork = boardState.surface === "cork";
  if (photosTray) photosTray.hidden = !isCork;
  if (notesTray) notesTray.hidden = !isCork;
  if (!isCork || !photosList || !notesList) return;

  if (!forceRebuild && photosList.children.length === boardState.items.length && notesList.children.length === boardState.items.length) {
    syncCorkTrayPinStates();
    return;
  }

  photosList.replaceChildren();
  notesList.replaceChildren();

  boardState.items.forEach(item => {
    const idx = item.index;
    const card = activeCards[idx];
    if (!card) return;
    const ev = boardState.evidenceById[item.id];
    const label = card.title || `Card #${idx + 1}`;

    const photoCard = document.createElement("div");
    photoCard.className = `pb-photo-tray-card pb-tray-evidence-source${ev?.photoPinned ? " is-pinned" : ""}`;
    photoCard.dataset.itemId = item.id;
    photoCard.dataset.cardIndex = String(idx);
    photoCard.dataset.evKind = "photo";
    photoCard.title = `Drag or click to pin photo · ${label}`;
    photoCard.innerHTML = getCardPhotoMarkup(card);
    photosList.append(photoCard);

    const noteData = getCardPostitData(card, idx);
    const noteCard = document.createElement("div");
    noteCard.className = `pb-postit-card pb-postit-tray-card pb-tray-evidence-source${ev?.notePinned ? " is-pinned" : ""}`;
    noteCard.dataset.itemId = item.id;
    noteCard.dataset.cardIndex = String(idx);
    noteCard.dataset.evKind = "note";
    noteCard.dataset.tone = noteData.tone;
    noteCard.title = `Drag or click to pin note · ${label}`;
    noteCard.innerHTML = `
      <div class="pb-postit-title">${escapeHtml(noteData.title)}</div>
      <div class="pb-postit-lines">${noteData.lines.map(l => `<span class="pb-postit-line">${escapeHtml(l)}</span>`).join("")}</div>
      ${noteData.code ? `<span class="pb-postit-code">${escapeHtml(noteData.code)}</span>` : ""}`;
    notesList.append(noteCard);
  });
}

function syncCorkStrings() {
  const layer = $("pb-strings-layer");
  if (!layer) return;
  if (boardState.surface !== "cork") {
    layer.replaceChildren();
    return;
  }

  const paths = [];
  boardState.items.forEach(item => {
    const ev = boardState.evidenceById[item.id];
    if (!ev || (!ev.photoPinned && !ev.notePinned)) return;
    const rad = ((item.rz || 0) * Math.PI) / 180;
    const pinR = cardH / 2 - 10;
    const cx = item.x + cardW / 2 + Math.sin(rad) * pinR;
    const cy = item.y + cardH / 2 - Math.cos(rad) * pinR;

    const addString = (x1, y1, x2, y2) => {
      const mx = (x1 + x2) / 2;
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const sag = Math.min(72, Math.max(12, dist * 0.14));
      const my = (y1 + y2) / 2 + sag;
      const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const ds = `M ${x1.toFixed(1)} ${(y1 + 5).toFixed(1)} Q ${mx.toFixed(1)} ${(my + 7).toFixed(1)} ${x2.toFixed(1)} ${(y2 + 5).toFixed(1)}`;
      paths.push(
        `<path d="${ds}" fill="none" stroke="rgba(22, 4, 4, 0.34)" stroke-width="3.6" stroke-linecap="round"/>`,
        `<path d="${d}" fill="none" stroke="#d41926" stroke-width="2.6" stroke-linecap="round"/>`,
        `<path d="${d}" fill="none" stroke="#ff7474" stroke-width="0.9" stroke-dasharray="5 7" stroke-linecap="round" opacity="0.65"/>`,
        `<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="4.5" fill="none" stroke="#9e0e18" stroke-width="2"/>`,
        `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="4.5" fill="none" stroke="#9e0e18" stroke-width="2"/>`
      );
    };

    if (ev.photoPinned) {
      addString(ev.photoX + PHOTO_W / 2, ev.photoY + 10, cx, cy);
    }
    if (ev.notePinned) {
      addString(ev.noteX + NOTE_W / 2, ev.noteY + 10, cx, cy);
    }
  });

  layer.innerHTML = paths.join("");
}

function getDefaultEvidencePos(item, kind) {
  const w = kind === "photo" ? PHOTO_W : NOTE_W;
  const h = kind === "photo" ? PHOTO_H : NOTE_H;
  const fallbackX = kind === "photo"
    ? item.x + ((item.index % 2 === 0) ? -28 : 18)
    : item.x + cardW * 0.45 + ((item.index % 2) * 28);
  const fallbackY = kind === "photo"
    ? (item.y > BOARD_H * 0.48 ? 64 + (item.index % 2) * 26 : Math.max(36, item.y - PHOTO_H - 28))
    : Math.min(BOARD_H - NOTE_H - 42, item.y + cardH + 46 + (item.index % 2) * 34);
  return {
    x: clamp(fallbackX, 18, BOARD_W - w - 18),
    y: clamp(fallbackY, 18, BOARD_H - h - 18)
  };
}

function pinEvidenceItem(itemId, kind, boardX, boardY) {
  const item = boardState.items.find(it => it.id === itemId);
  if (!item) return;
  const ev = ensureEvidenceRecord(itemId);
  const w = kind === "photo" ? PHOTO_W : NOTE_W;
  const h = kind === "photo" ? PHOTO_H : NOTE_H;
  const def = getDefaultEvidencePos(item, kind);
  const x = Number.isFinite(boardX) ? clamp(boardX - w / 2, 18, BOARD_W - w - 18) : def.x;
  const y = Number.isFinite(boardY) ? clamp(boardY - 14, 18, BOARD_H - h - 18) : def.y;

  if (kind === "photo") {
    ev.photoPinned = true;
    ev.photoX = x;
    ev.photoY = y;
    ev.photoRz = ((item.index % 3) - 1) * 2.5 - 2;
    ev.photoZ = ++zCounter;
  } else {
    ev.notePinned = true;
    ev.noteX = x;
    ev.noteY = y;
    ev.noteRz = ((item.index % 3) - 1) * 2.4 + 2.2;
    ev.noteZ = ++zCounter;
  }
  renderBoardCards();
  syncCorkTrayPinStates();
  saveBoardState();
}

function unpinEvidenceItem(itemId, kind) {
  const ev = boardState.evidenceById[itemId];
  if (!ev) return;
  if (kind === "photo") ev.photoPinned = false;
  else ev.notePinned = false;
  renderBoardCards();
  syncCorkTrayPinStates();
  saveBoardState();
}

function renderCorkEvidenceOnBoard(board) {
  if (!board || boardState.surface !== "cork") return;
  boardState.items.forEach(item => {
    const card = activeCards[item.index];
    const ev = boardState.evidenceById[item.id];
    if (!card || !ev) return;

    if (ev.photoPinned) {
      const el = document.createElement("div");
      el.className = "pb-evidence-item pb-evidence-photo";
      el.dataset.itemId = item.id;
      el.dataset.evKind = "photo";
      el.innerHTML = `
        <div class="pb-evidence-pin" aria-hidden="true"></div>
        <button class="pb-evidence-unpin" type="button" title="Send photo back to tray" aria-label="Unpin photo">&times;</button>
        ${getCardPhotoMarkup(card)}`;
      board.append(el);
    }

    if (ev.notePinned) {
      const noteData = getCardPostitData(card, item.index);
      const el = document.createElement("div");
      el.className = "pb-evidence-item pb-postit-card pb-postit-note";
      el.dataset.itemId = item.id;
      el.dataset.evKind = "note";
      el.dataset.tone = noteData.tone;
      el.innerHTML = `
        <div class="pb-evidence-pin" aria-hidden="true"></div>
        <button class="pb-evidence-unpin" type="button" title="Send note back to tray" aria-label="Unpin note">&times;</button>
        <div class="pb-postit-title">${escapeHtml(noteData.title)}</div>
        <div class="pb-postit-lines">${noteData.lines.map(l => `<span class="pb-postit-line">${escapeHtml(l)}</span>`).join("")}</div>
        ${noteData.code ? `<span class="pb-postit-code">${escapeHtml(noteData.code)}</span>` : ""}`;
      board.append(el);
    }
  });
}

function syncBoardItemTransforms() {
  const stacks = computeStackInfo();
  const isCork = boardState.surface === "cork";
  boardState.items.forEach(item => {
    const el = getCardEl(item.id);
    if (!el) return;
    el.classList.toggle("is-selected", !boardState.selectedIsBox && boardState.selectedCardId === item.id);
    applySingleCardTransform(item, el);

    const badge = el.querySelector(".pb-group-grip");
    const stackList = item.stackId ? stacks.get(item.stackId) : null;
    const isFan = item.stackType === "fan";
    const gripHost = stackList && stackList.length > 1
      ? (isFan ? stackList[Math.floor(stackList.length / 2)] : stackList[stackList.length - 1])
      : null;
    const showGrip = Boolean(gripHost === item);
    if (badge) {
      badge.hidden = !showGrip;
      if (showGrip) {
        badge.dataset.groupId = item.stackId;
        badge.textContent = `⋮⋮ ${isFan ? "Fan" : "Stack"} (${stackList.length})`;
      }
    }
    const isTopOfStack = !stackList || stackList.length === 1 || isFan || stackList[stackList.length - 1] === item;
    const showMount = boardState.mountStyle !== "clean" && isTopOfStack;
    const mountEl = el.querySelector(".pb-mount");
    if (mountEl) mountEl.hidden = !showMount;

    const ev = boardState.evidenceById[item.id];
    const hasPhoto = Boolean(ev?.photoPinned);
    const hasNote = Boolean(ev?.notePinned);
    const isLocked = isCork && !(hasPhoto && hasNote);
    const wasLocked = el.classList.contains("is-cork-locked");
    el.classList.toggle("is-cork-locked", isLocked);
    if (wasLocked && !isLocked && isCork) {
      el.classList.add("is-cork-unlocked");
      setTimeout(() => el.classList.remove("is-cork-unlocked"), 420);
    }
    el.querySelector(".pb-cork-check-photo")?.classList.toggle("is-ready", hasPhoto);
    el.querySelector(".pb-cork-check-note")?.classList.toggle("is-ready", hasNote);

    const hasStrings = isCork && (hasPhoto || hasNote);
    const anchorEl = el.querySelector(".pb-card-string-anchor");
    if (anchorEl) anchorEl.hidden = !hasStrings;
  });

  if (isCork) {
    boardState.items.forEach(item => {
      const ev = boardState.evidenceById[item.id];
      if (!ev) return;
      if (ev.photoPinned) {
        const photoEl = getEvidenceEl(item.id, "photo");
        if (photoEl) {
          photoEl.style.zIndex = String(ev.photoZ || 30);
          photoEl.style.transform = `translate3d(${ev.photoX.toFixed(1)}px, ${ev.photoY.toFixed(1)}px, 8px) rotateZ(${(ev.photoRz || 0).toFixed(1)}deg)`;
        }
      }
      if (ev.notePinned) {
        const noteEl = getEvidenceEl(item.id, "note");
        if (noteEl) {
          noteEl.style.zIndex = String(ev.noteZ || 30);
          noteEl.style.transform = `translate3d(${ev.noteX.toFixed(1)}px, ${ev.noteY.toFixed(1)}px, 8px) rotateZ(${(ev.noteRz || 0).toFixed(1)}deg)`;
        }
      }
    });
  }
  syncCorkStrings();

  const boxEl = getBoxEl();
  if (boxEl) {
    boxEl.hidden = !boardState.showBox;
    const boxW = boxPlayData ? boxPlayData.dimensions.faceWidthMm * boxPlayData.scalePxPerMm : cardW;
    const boxH = boxPlayData ? boxPlayData.dimensions.faceHeightMm * boxPlayData.scalePxPerMm : cardH;
    const boxD = boxPlayData ? boxPlayData.dimensions.depthMm * boxPlayData.scalePxPerMm : 24;
    // Float the 3D box far enough in +Z so neither 360° spin nor open lids slice into the z=0 board plane.
    const zFloat = Math.min(175, Math.round(Math.hypot(boxW, boxH, boxD) * 0.56 + 14));
    boxEl.style.zIndex = String(boardState.boxZ);
    boxEl.style.transform = `translate3d(${boardState.boxX.toFixed(1)}px, ${boardState.boxY.toFixed(1)}px, ${zFloat.toFixed(1)}px)`;
    boxEl.classList.toggle("is-selected", boardState.selectedIsBox);
    const asm = boxEl.querySelector(".pb-box-assembly");
    if (asm) {
      asm.style.transform = `rotateX(${boardState.boxRx.toFixed(1)}deg) rotateY(${boardState.boxRy.toFixed(1)}deg) rotateZ(${boardState.boxRz.toFixed(1)}deg)`;
    }
  }
  syncSelectionHud();
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function applyBoxPlayPose(openAmount) {
  boardState.boxOpen = clamp(Number(openAmount) || 0, 0, 1);
  if ($("pb-box-open")) $("pb-box-open").value = String(Math.round(boardState.boxOpen * 100));
  if ($("pb-box-pop")) $("pb-box-pop").textContent = boardState.boxOpen >= 0.5 ? "Close box" : "Open box";
  if (!boxPlayData) return;
  const s = boxPlayData.scalePxPerMm;
  const t = boardState.boxOpen;
  for (const part of boxPlayData.model.parts) {
    const cp = part.closedPose || { txMm: 0, tyMm: 0, tzMm: 0, rxDeg: 0 };
    const op = part.openPose || cp;
    const tx = ((part.txMm || 0) + lerp(cp.txMm || 0, op.txMm || 0, t)) * s;
    const ty = ((part.tyMm || 0) + lerp(cp.tyMm || 0, op.tyMm || 0, t)) * s;
    const tz = ((part.tzMm || 0) + lerp(cp.tzMm || 0, op.tzMm || 0, t)) * s;
    const rx = lerp(cp.rxDeg || 0, op.rxDeg || 0, t);
    if (part.isTopLidFlap && part.hingeMm) {
      const hingeEl = boxPlayData.hingesById.get(part.id);
      if (hingeEl) {
        const hx = ((part.hingeMm.x || 0) * s).toFixed(2);
        const hy = ((part.hingeMm.y || 0) * s).toFixed(2);
        const hz = ((part.hingeMm.z || 0) * s).toFixed(2);
        hingeEl.style.transform = `translate(-50%,-50%) translate3d(${hx}px,${hy}px,${hz}px) rotateX(${rx.toFixed(1)}deg)`;
      }
      continue;
    }
    const partEl = boxPlayData.partsById.get(part.id);
    if (partEl) {
      partEl.style.transform = `translate(-50%,-50%) translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,${tz.toFixed(2)}px)${rx ? ` rotateX(${rx.toFixed(1)}deg)` : ""}`;
    }
  }
}

function animateBoxOpenTo(target) {
  if (boxAnimRaf) cancelAnimationFrame(boxAnimRaf);
  const boxEl = getBoxEl();
  boxEl?.classList.remove("is-scrubbing");
  const start = boardState.boxOpen;
  const duration = 360;
  const t0 = performance.now();
  const tick = now => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    applyBoxPlayPose(lerp(start, target, eased));
    if (p < 1) {
      boxAnimRaf = requestAnimationFrame(tick);
    } else {
      boxAnimRaf = 0;
      saveBoardState();
    }
  };
  boxAnimRaf = requestAnimationFrame(tick);
}

function renderBoxPropElement() {
  const existing = getBoxEl();
  if (existing) existing.remove();
  const boxEl = document.createElement("div");
  boxEl.className = "pb-box-prop";
  boxEl.setAttribute("tabindex", "0");
  boxEl.setAttribute("aria-label", "Interactive 3D Deck Box. Drag to move, Shift-drag to spin, double-click to open or close.");

  const baseBox = normalizeBoxTemplateSettings(effectiveCfg.boxTemplate);
  const baseAp = baseBox.appearance || {};
  const activeTheme = THEMES[effectiveCfg.style] || THEMES.cream;
  const untouchedDefaultBox =
    String(baseAp.frontColor || "").toLowerCase() === "#ffffff" &&
    String(baseAp.backColor || "").toLowerCase() === "#ffffff" &&
    !baseAp.useGradient &&
    !baseAp.frontTitle &&
    !baseAp.spineText;
  const displayBox = untouchedDefaultBox && activeTheme
    ? {
        ...baseBox,
        appearance: {
          ...baseAp,
          frontColor: activeTheme.bg || "#f2eadb",
          backColor: activeTheme.ph || activeTheme.hi || "#ddd2bd",
          borderColor: activeTheme.ink || "#1b1a19",
          borderWidth: 0.45,
          textColor: activeTheme.ink || "#1b1a19",
          frontTitle: `${activeTheme.n || "Deck"} Edition`,
          spineText: "TICKET DECK",
          lidText: "OPEN",
          colorLids: true
        }
      }
    : baseBox;
  const styleToUse = boardState.boxStyleOverride || displayBox.boxStyle || "tuck";
  const result = renderBox3dFaces(
    effectiveCfg.cardSize || "ticket",
    effectiveCfg.cardOrientation || "landscape",
    { ...displayBox, boxStyle: styleToUse },
    { playMode: true }
  );
  const { dimensions, model } = result;
  const scalePxPerMm = (cardW * 0.96) / Math.max(20, dimensions.faceWidthMm);
  const rootW = (model.boundsMm.w * scalePxPerMm).toFixed(2);
  const rootH = (model.boundsMm.h * scalePxPerMm).toFixed(2);

  const asm = document.createElement("div");
  asm.className = "pb-box-assembly";
  asm.style.width = `${rootW}px`;
  asm.style.height = `${rootH}px`;

  const partsById = new Map();
  const hingesById = new Map();

  model.parts.forEach((part, idx) => {
    const pw = (part.wMm * scalePxPerMm).toFixed(2);
    const ph = (part.hMm * scalePxPerMm).toFixed(2);
    const pd = Math.max(6, part.dMm * scalePxPerMm).toFixed(2);
    const hw = (Number(pw) / 2).toFixed(2);
    const hh = (Number(ph) / 2).toFixed(2);
    const hd = (Number(pd) / 2).toFixed(2);
    const shaped = part.shapedFaces || {};
    const f = part.faces || {};
    const facePrefix = `pbb-${part.id || idx}-`;

    if (part.isTopLidFlap) {
      const hinge = document.createElement("div");
      hinge.className = "pb-box-hinge";
      hinge.style.width = "0px";
      hinge.style.height = "0px";
      const flapDiv = document.createElement("div");
      flapDiv.className = "box-3d-face";
      flapDiv.dataset.face = "top";
      flapDiv.style.width = `${pw}px`;
      flapDiv.style.height = `${ph}px`;
      flapDiv.style.transform = `translate(-50%,-50%) rotateX(90deg) translateY(${hh}px)`;
      flapDiv.innerHTML = scopeSvgIds(f.top || "", `${facePrefix}flap-`);
      hinge.append(flapDiv);
      asm.append(hinge);
      hingesById.set(part.id, hinge);
      return;
    }

    const partEl = document.createElement("div");
    partEl.className = "pb-box-part";
    partEl.dataset.boxPart = part.id || String(idx);
    partEl.style.width = `${pw}px`;
    partEl.style.height = `${ph}px`;

    const addFace = (key, w, h, tf) => {
      if (!f[key]) return;
      const div = document.createElement("div");
      div.className = `box-3d-face${shaped[key] ? " is-shaped" : ""}`;
      div.dataset.face = key;
      div.style.width = `${w}px`;
      div.style.height = `${h}px`;
      div.style.transform = `translate(-50%,-50%) ${tf}`;
      div.innerHTML = scopeSvgIds(f[key], `${facePrefix}${key}-`);
      partEl.append(div);
    };
    addFace("front", pw, ph, `translateZ(${hd}px)`);
    addFace("back", pw, ph, `rotateY(180deg) translateZ(${hd}px)`);
    addFace("right", pd, ph, `rotateY(90deg) translateZ(${hw}px)`);
    addFace("left", pd, ph, `rotateY(-90deg) translateZ(${hw}px)`);
    addFace("top", pw, pd, `rotateX(90deg) translateZ(${hh}px)`);
    addFace("bottom", pw, pd, `rotateX(-90deg) translateZ(${hh}px)`);

    asm.append(partEl);
    partsById.set(part.id, partEl);
  });

  boxEl.append(asm);
  $("pb-board")?.append(boxEl);
  boxPlayData = { dimensions, model, scalePxPerMm, partsById, hingesById };
  if ($("pb-box-style")) $("pb-box-style").value = styleToUse;
  applyBoxPlayPose(boardState.boxOpen);
}

function renderBoardCards() {
  const board = $("pb-board");
  if (!board) return;
  board.replaceChildren();

  const stringsSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  stringsSvg.id = "pb-strings-layer";
  stringsSvg.setAttribute("class", "pb-strings-layer");
  stringsSvg.setAttribute("viewBox", `0 0 ${BOARD_W} ${BOARD_H}`);
  stringsSvg.setAttribute("width", String(BOARD_W));
  stringsSvg.setAttribute("height", String(BOARD_H));
  board.append(stringsSvg);

  const per = Math.max(1, cardLayout.PER || 9);
  const pageThemes = studioSession?.settings?.pageThemes || effectiveCfg.pageThemes || [];

  boardState.items.forEach(item => {
    const i = item.index;
    const card = activeCards[i];
    if (!card) return;
    const page = Math.floor(i / per);
    const pageTheme = pageThemes[page] || "";
    const slotCfg = {
      ...effectiveCfg,
      lay: cardLayout,
      one: true,
      interactive: false,
      cropMarks: false,
      bleed: false,
      bleedMm: 0,
      ...(pageTheme ? { style: pageTheme, themeForce: pageTheme } : {})
    };
    const frontSvg = scopeSvgIds(wrapCardSvg(renderCard(card, i, slotCfg)), `pbf-${i}-`);
    const backSvg = scopeSvgIds(wrapCardSvg(renderCardBack(i, slotCfg, card)), `pbbk-${i}-`);

    const el = document.createElement("div");
    el.className = "pb-card";
    el.dataset.itemId = item.id;
    el.dataset.cardIndex = String(i);
    el.style.width = `${cardW}px`;
    el.style.height = `${cardH}px`;

    const mountCls = boardState.mountStyle === "pin" ? "pb-mount pb-mount-pin" : (boardState.mountStyle === "tape" ? "pb-mount pb-mount-tape" : "pb-mount");
    el.innerHTML = `
      <div class="${mountCls}"${boardState.mountStyle === "clean" ? " hidden" : ""}></div>
      <div class="pb-card-string-anchor" hidden></div>
      <button class="pb-stack-badge pb-group-grip" type="button" hidden title="Drag to move entire stack or fan"></button>
      <div class="pb-cork-slot" aria-hidden="true">
        <span class="pb-cork-slot-case">Case #${i + 1}</span>
        <div class="pb-cork-slot-frame"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h4l2-2h4l2 2h4v12H4z"/><circle cx="12" cy="13" r="3.5"/></svg></div>
        <div class="pb-cork-slot-checks">
          <span class="pb-cork-check pb-cork-check-photo">Photo</span>
          <span class="pb-cork-check pb-cork-check-note">Post-it</span>
        </div>
      </div>
      <div class="pb-card-flipper">
        <div class="pb-card-face pb-card-face-front" style="border-radius:${cornerRadiusPx}px">${frontSvg}</div>
        <div class="pb-card-face pb-card-face-back" style="border-radius:${cornerRadiusPx}px">${backSvg}</div>
      </div>`;
    board.append(el);
  });

  renderCorkEvidenceOnBoard(board);
  renderBoxPropElement();
  renderCorkTrays();
  syncBoardItemTransforms();
}

function syncToolbarState() {
  const viewport = $("pb-viewport");
  const board = $("pb-board");
  if (viewport) {
    viewport.dataset.mode = boardState.mode;
    viewport.dataset.surface = boardState.surface;
  }
  if (board) board.dataset.surface = boardState.surface;
  document.querySelectorAll("[data-pb-mode]").forEach(btn => {
    const active = btn.dataset.pbMode === boardState.mode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-pb-surface]").forEach(btn => {
    const active = btn.dataset.pbSurface === boardState.surface;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  if ($("pb-mount-style")) $("pb-mount-style").value = boardState.mountStyle;
  if ($("pb-snap-stacks")) $("pb-snap-stacks").checked = boardState.snapStacks;
  if ($("pb-box-toggle")) {
    $("pb-box-toggle").setAttribute("aria-pressed", String(boardState.showBox));
    $("pb-box-toggle").classList.toggle("is-active", boardState.showBox);
  }
  if ($("pb-box-bar")) $("pb-box-bar").hidden = !boardState.showBox;
}

function syncSelectionHud() {
  const labelEl = $("pb-sel-label");
  const flipBtn = $("pb-sel-flip");
  const rotBtn = $("pb-sel-rotate");
  const flatBtn = $("pb-sel-flat");
  const inspBtn = $("pb-sel-inspect");
  const unstackBtn = $("pb-sel-unstack");
  const frontBtn = $("pb-sel-front");

  if (boardState.selectedIsBox) {
    if (labelEl) labelEl.textContent = "3D Deck Box";
    if (flipBtn) {
      flipBtn.disabled = false;
      flipBtn.textContent = boardState.boxOpen >= 0.5 ? "Close Box" : "Open Box";
    }
    if (rotBtn) rotBtn.disabled = true;
    if (flatBtn) flatBtn.hidden = true;
    if (inspBtn) inspBtn.disabled = true;
    if (unstackBtn) unstackBtn.hidden = true;
    if (frontBtn) frontBtn.disabled = false;
    return;
  }

  const item = boardState.items.find(it => it.id === boardState.selectedCardId);
  if (!item) {
    if (labelEl) labelEl.textContent = "Click any card or box";
    if (flipBtn) {
      flipBtn.disabled = true;
      flipBtn.textContent = "Flip (F)";
    }
    if (rotBtn) rotBtn.disabled = true;
    if (flatBtn) flatBtn.hidden = true;
    if (inspBtn) inspBtn.disabled = true;
    if (unstackBtn) unstackBtn.hidden = true;
    if (frontBtn) frontBtn.disabled = true;
    return;
  }

  const card = activeCards[item.index];
  const stacks = computeStackInfo();
  const stackLen = item.stackId ? (stacks.get(item.stackId)?.length || 1) : 1;
  const ev = boardState.evidenceById[item.id];
  const isCorkLocked = boardState.surface === "cork" && !(ev?.photoPinned && ev?.notePinned);
  if (labelEl) {
    if (isCorkLocked) {
      const parts = [ev?.photoPinned ? "Photo ✓" : "Need Photo", ev?.notePinned ? "Post-it ✓" : "Need Post-it"].join(" · ");
      labelEl.textContent = `Case #${item.index + 1} · ${parts}`;
    } else {
      labelEl.textContent = `#${item.index + 1} · ${card?.title || "Untitled"}${stackLen > 1 ? ` (${item.stackType === "fan" ? "Fan" : "Stack"} of ${stackLen})` : ""}`;
    }
  }
  if (flipBtn) {
    flipBtn.disabled = isCorkLocked;
    flipBtn.textContent = "Flip (F)";
  }
  if (rotBtn) rotBtn.disabled = false;
  if (flatBtn) flatBtn.hidden = Math.abs((item.rz || 0) % 360) < 0.5 && Math.abs(item.rx || 0) < 0.5 && Math.abs(item.ry || 0) < 0.5;
  if (inspBtn) inspBtn.disabled = isCorkLocked;
  if (unstackBtn) unstackBtn.hidden = stackLen <= 1;
  if (frontBtn) frontBtn.disabled = false;
}

function setMode(mode) {
  boardState.mode = mode === "desk" ? "desk" : "wall";
  if (boardState.mode === "desk") {
    boardState.camRx = 14;
    boardState.camRy = 0;
    boardState.camY = 0;
  } else {
    boardState.camRx = 0;
    boardState.camRy = 0;
    boardState.camY = 0;
  }
  syncToolbarState();
  applyCameraTransform();
  syncBoardItemTransforms();
  saveBoardState();
}

function setSurface(surface) {
  boardState.surface = VALID_SURFACES.has(surface) ? surface : "whiteboard";
  syncToolbarState();
  renderBoardCards();
  fitBoardZoomToViewport();
  saveBoardState();
}

function setMountStyle(mountStyle) {
  boardState.mountStyle = VALID_MOUNTS.has(mountStyle) ? mountStyle : "clean";
  syncToolbarState();
  renderBoardCards();
  saveBoardState();
}

function setBoardZoom(nextZoom) {
  boardState.zoom = clamp(Number(nextZoom) || 0.78, 0.35, 1.85);
  applyCameraTransform();
}

function fitBoardZoomToViewport() {
  const vp = $("pb-viewport");
  if (!vp) return;
  const trayReserve = boardState.surface === "cork" && vp.clientWidth > 860 ? 390 : 48;
  const wFit = Math.max(220, vp.clientWidth - trayReserve) / BOARD_W;
  const hFit = (vp.clientHeight - 76) / BOARD_H;
  boardState.zoom = clamp(Number(Math.min(wFit, hFit, 0.96).toFixed(2)), 0.36, 0.96);
  applyCameraTransform();
}

function openCardInspect(item) {
  if (!item) return;
  const i = item.index;
  const card = activeCards[i];
  const modal = $("pb-inspect-modal");
  const stage = $("pb-inspect-stage");
  if (!modal || !stage || !card) return;
  inspectCardIndex = i;
  inspectRotation = item.flipped ? { rx: -10, ry: 156 } : { rx: -10, ry: -24 };

  const per = Math.max(1, cardLayout.PER || 9);
  const page = Math.floor(i / per);
  const pageThemes = studioSession?.settings?.pageThemes || effectiveCfg.pageThemes || [];
  const pageTheme = pageThemes[page] || "";
  const slotCfg = {
    ...effectiveCfg,
    lay: cardLayout,
    one: true,
    interactive: false,
    cropMarks: false,
    bleed: false,
    bleedMm: 0,
    ...(pageTheme ? { style: pageTheme, themeForce: pageTheme } : {})
  };
  const scale = Math.min(260 / CW, 310 / cardLayout.CH, 2.1);
  const pw = (CW * scale).toFixed(2);
  const ph = (cardLayout.CH * scale).toFixed(2);
  const physW = cardLayout.physW || 60;
  const crad = Math.max(0, Number(effectiveCfg.cutterCorners) || 0);
  const radPx = Math.max(2, (crad / physW) * Number(pw)).toFixed(1);

  $("pb-inspect-title").textContent = `Card #${i + 1} · ${card.title || "Untitled card"}`;
  stage.innerHTML = `<div class="pv-3d-card" style="width:${pw}px;height:${ph}px;transform:rotateX(${inspectRotation.rx.toFixed(1)}deg) rotateY(${inspectRotation.ry.toFixed(1)}deg)">
    <div class="pv-3d-card-face" style="border-radius:${radPx}px;transform:translateZ(1.5px)">${scopeSvgIds(wrapCardSvg(renderCard(card, i, slotCfg)), "pbinsp-f-")}</div>
    <div class="pv-3d-card-face" style="border-radius:${radPx}px;transform:rotateY(180deg) translateZ(1.5px)">${scopeSvgIds(wrapCardSvg(renderCardBack(i, slotCfg, card)), "pbinsp-b-")}</div>
  </div>`;
  modal.hidden = false;
  $("pb-inspect-close")?.focus();
}

function updateInspectTransform() {
  const el = $("pb-inspect-stage")?.querySelector(".pv-3d-card");
  if (el) el.style.transform = `rotateX(${inspectRotation.rx.toFixed(1)}deg) rotateY(${inspectRotation.ry.toFixed(1)}deg)`;
}

function findTopCardInStack(item) {
  if (!item.stackId) return item;
  const members = boardState.items.filter(it => it.stackId === item.stackId);
  members.sort((a, b) => a.stackPos - b.stackPos || a.z - b.z);
  return members[members.length - 1] || item;
}

function findSnapTarget(movingIds, x, y) {
  if (!boardState.snapStacks) return null;
  let best = null;
  let bestDist = cardW * 0.56;
  const stacks = computeStackInfo();
  for (const cand of boardState.items) {
    if (movingIds.has(cand.id)) continue;
    // Prefer top card of any stack
    const list = cand.stackId ? stacks.get(cand.stackId) : null;
    const target = list && list.length ? list[list.length - 1] : cand;
    if (movingIds.has(target.id)) continue;
    const d = Math.hypot(x - target.x, y - target.y);
    if (d < bestDist) {
      bestDist = d;
      best = target;
    }
  }
  return best;
}

function clearSnapHighlights() {
  document.querySelectorAll(".pb-card.is-stack-snap-target").forEach(el => el.classList.remove("is-stack-snap-target"));
}

function handleBoardPointerDown(event) {
  if (event.target.closest("#pb-hud")) return;

  // Tray drag-out or click-to-pin (Corkboard only)
  const traySource = event.target.closest(".pb-tray-evidence-source");
  if (traySource) {
    event.preventDefault();
    const itemId = traySource.dataset.itemId;
    const evKind = traySource.dataset.evKind === "note" ? "note" : "photo";
    safeSetPointerCapture(traySource, event.pointerId);
    dragAction = {
      type: "trayEvidence",
      pointerId: event.pointerId,
      itemId,
      evKind,
      sourceEl: traySource,
      ghostEl: null,
      startClientX: event.clientX,
      startClientY: event.clientY,
      moved: false
    };
    return;
  }
  if (event.target.closest(".pb-cork-tray")) return;

  // Unpin button on a pinned Corkboard Photo or Post-it
  const unpinBtn = event.target.closest(".pb-evidence-unpin");
  if (unpinBtn) {
    event.preventDefault();
    const evCard = unpinBtn.closest(".pb-evidence-item");
    if (evCard) {
      unpinEvidenceItem(evCard.dataset.itemId, evCard.dataset.evKind === "note" ? "note" : "photo");
    }
    return;
  }

  // Dragging a pinned Corkboard Photo or Post-it Note
  const evTarget = event.target.closest(".pb-evidence-item");
  if (evTarget) {
    event.preventDefault();
    const itemId = evTarget.dataset.itemId;
    const evKind = evTarget.dataset.evKind === "note" ? "note" : "photo";
    const ev = boardState.evidenceById[itemId];
    if (!ev) return;
    if (evKind === "photo") ev.photoZ = ++zCounter;
    else ev.noteZ = ++zCounter;
    syncBoardItemTransforms();
    safeSetPointerCapture(evTarget, event.pointerId);
    evTarget.classList.add("is-dragging");
    dragAction = {
      type: "moveEvidence",
      pointerId: event.pointerId,
      itemId,
      evKind,
      el: evTarget,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: evKind === "photo" ? ev.photoX : ev.noteX,
      startY: evKind === "photo" ? ev.photoY : ev.noteY,
      moved: false
    };
    return;
  }

  // Box interaction
  const boxTarget = event.target.closest(".pb-box-prop");
  if (boxTarget) {
    event.preventDefault();
    boardState.selectedIsBox = true;
    boardState.selectedCardId = "";
    boardState.boxZ = ++zCounter;
    syncBoardItemTransforms();
    const spinBox = event.button === 2 || event.shiftKey;
    safeSetPointerCapture(boxTarget, event.pointerId);
    boxTarget.classList.add(spinBox ? "is-spinning" : "is-dragging");
    dragAction = {
      type: spinBox ? "spinBox" : "moveBox",
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: boardState.boxX,
      startY: boardState.boxY,
      startRx: boardState.boxRx,
      startRy: boardState.boxRy,
      moved: false
    };
    return;
  }

  // Group Grip Badge interaction: moves an entire Stack or Fan together
  const gripTarget = event.target.closest(".pb-group-grip");
  if (gripTarget) {
    event.preventDefault();
    event.stopPropagation();
    const groupId = gripTarget.dataset.groupId;
    const movingItems = boardState.items
      .filter(it => it.stackId === groupId)
      .sort((a, b) => a.stackPos - b.stackPos);
    if (!movingItems.length) return;
    const lead = movingItems[movingItems.length - 1];
    boardState.selectedIsBox = false;
    boardState.selectedCardId = lead.id;
    movingItems.forEach(it => { it.z = ++zCounter; });
    syncBoardItemTransforms();
    safeSetPointerCapture(gripTarget, event.pointerId);
    movingItems.forEach(it => getCardEl(it.id)?.classList.add("is-dragging"));
    dragAction = {
      type: "moveCards",
      pointerId: event.pointerId,
      moveWholeStack: true,
      movingIds: new Set(movingItems.map(it => it.id)),
      movingItems: movingItems.map(it => ({ item: it, startX: it.x, startY: it.y })),
      startClientX: event.clientX,
      startClientY: event.clientY,
      prevClientX: event.clientX,
      prevClientY: event.clientY,
      snapTarget: null,
      moved: false
    };
    return;
  }

  // Card interaction
  const cardTarget = event.target.closest(".pb-card");
  if (cardTarget) {
    event.preventDefault();
    const rawItem = boardState.items.find(it => it.id === cardTarget.dataset.itemId);
    if (!rawItem) return;

    // Right-drag on any card rotates THAT card clockwise / counter-clockwise in-plane (without flipping)
    if (event.button === 2) {
      const targetItem = rawItem.stackType === "stack" ? findTopCardInStack(rawItem) : rawItem;
      boardState.selectedIsBox = false;
      boardState.selectedCardId = targetItem.id;
      targetItem.z = ++zCounter;
      syncBoardItemTransforms();
      const targetEl = getCardEl(targetItem.id) || cardTarget;
      const rect = targetEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      safeSetPointerCapture(targetEl, event.pointerId);
      targetEl.classList.add("is-spinning");
      dragAction = {
        type: "rotateCard",
        pointerId: event.pointerId,
        item: targetItem,
        el: targetEl,
        cx,
        cy,
        startAngle: Math.atan2(event.clientY - cy, event.clientX - cx) * (180 / Math.PI),
        startClientX: event.clientX,
        startClientY: event.clientY,
        startRz: targetItem.rz || 0,
        moved: false
      };
      return;
    }

    const moveWholeStack = Boolean(event.altKey || event.shiftKey) && Boolean(rawItem.stackId);
    let movingItems = [];
    if (moveWholeStack) {
      movingItems = boardState.items
        .filter(it => it.stackId === rawItem.stackId)
        .sort((a, b) => a.stackPos - b.stackPos);
    } else if (rawItem.stackType === "fan") {
      // Fan cards can be pulled out directly from any position (top or middle)
      movingItems = [rawItem];
    } else {
      const topItem = findTopCardInStack(rawItem);
      movingItems = [topItem];
    }
    const lead = movingItems[movingItems.length - 1];
    boardState.selectedIsBox = false;
    boardState.selectedCardId = lead.id;
    movingItems.forEach(it => { it.z = ++zCounter; });
    syncBoardItemTransforms();

    const leadEl = getCardEl(lead.id) || cardTarget;
    safeSetPointerCapture(leadEl, event.pointerId);
    movingItems.forEach(it => getCardEl(it.id)?.classList.add("is-dragging"));

    dragAction = {
      type: "moveCards",
      pointerId: event.pointerId,
      moveWholeStack,
      movingIds: new Set(movingItems.map(it => it.id)),
      movingItems: movingItems.map(it => ({ item: it, startX: it.x, startY: it.y })),
      startClientX: event.clientX,
      startClientY: event.clientY,
      prevClientX: event.clientX,
      prevClientY: event.clientY,
      snapTarget: null,
      moved: false
    };
    return;
  }

  // Empty board: right/shift-drag tilts 3D camera, left-drag pans camera
  const vp = $("pb-viewport");
  if (!vp) return;
  const isTilt = event.button === 2 || event.shiftKey;
  safeSetPointerCapture(vp, event.pointerId);
  vp.classList.add("is-panning");
  boardState.selectedCardId = "";
  boardState.selectedIsBox = false;
  syncBoardItemTransforms();
  dragAction = {
    type: isTilt ? "tiltCam" : "panCam",
    pointerId: event.pointerId,
    startClientX: event.clientX,
    startClientY: event.clientY,
    startCamX: boardState.camX,
    startCamY: boardState.camY,
    startRx: boardState.camRx,
    startRy: boardState.camRy
  };
}

function handleBoardPointerMove(event) {
  if (inspectDrag && event.pointerId === inspectDrag.pointerId) {
    const dx = event.clientX - inspectDrag.startX;
    const dy = event.clientY - inspectDrag.startY;
    inspectRotation.ry = inspectDrag.startRy + dx * 0.65;
    inspectRotation.rx = clamp(inspectDrag.startRx - dy * 0.65, -85, 85);
    updateInspectTransform();
    return;
  }
  if (!dragAction || event.pointerId !== dragAction.pointerId) return;
  const dxScreen = event.clientX - dragAction.startClientX;
  const dyScreen = event.clientY - dragAction.startClientY;
  if (Math.hypot(dxScreen, dyScreen) > 3) dragAction.moved = true;

  if (dragAction.type === "trayEvidence") {
    if (dragAction.moved && !dragAction.ghostEl) {
      const ghost = dragAction.sourceEl.cloneNode(true);
      ghost.classList.remove("is-pinned", "pb-photo-tray-card", "pb-postit-tray-card");
      ghost.classList.add("pb-tray-drag-ghost", dragAction.evKind === "photo" ? "pb-evidence-photo" : "pb-postit-card");
      document.body.append(ghost);
      dragAction.ghostEl = ghost;
    }
    if (dragAction.ghostEl) {
      dragAction.ghostEl.style.left = `${event.clientX}px`;
      dragAction.ghostEl.style.top = `${event.clientY}px`;
    }
    return;
  }
  if (dragAction.type === "moveEvidence") {
    const ev = boardState.evidenceById[dragAction.itemId];
    if (!ev) return;
    const { dx, dy } = screenDeltaToBoard(dxScreen, dyScreen);
    const w = dragAction.evKind === "photo" ? PHOTO_W : NOTE_W;
    const h = dragAction.evKind === "photo" ? PHOTO_H : NOTE_H;
    const nx = clamp(dragAction.startX + dx, 18, BOARD_W - w - 18);
    const ny = clamp(dragAction.startY + dy, 18, BOARD_H - h - 18);
    if (dragAction.evKind === "photo") {
      ev.photoX = nx;
      ev.photoY = ny;
      dragAction.el.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 8px) rotateZ(${(ev.photoRz || 0).toFixed(1)}deg) scale(1.03)`;
    } else {
      ev.noteX = nx;
      ev.noteY = ny;
      dragAction.el.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 8px) rotateZ(${(ev.noteRz || 0).toFixed(1)}deg) scale(1.03)`;
    }
    syncCorkStrings();
    return;
  }
  if (dragAction.type === "tiltCam") {
    boardState.camRy = clamp(dragAction.startRy + dxScreen * 0.25, -45, 45);
    boardState.camRx = clamp(dragAction.startRx - dyScreen * 0.25, -35, 65);
    applyCameraTransform();
    return;
  }
  if (dragAction.type === "panCam") {
    boardState.camX = clamp(dragAction.startCamX + dxScreen, -900, 900);
    boardState.camY = clamp(dragAction.startCamY + dyScreen, -700, 700);
    applyCameraTransform();
    return;
  }
  if (dragAction.type === "spinBox") {
    boardState.boxRy = dragAction.startRy + dxScreen * 0.65;
    boardState.boxRx = clamp(dragAction.startRx - dyScreen * 0.65, -85, 85);
    syncBoardItemTransforms();
    return;
  }
  if (dragAction.type === "moveBox") {
    const { dx, dy } = screenDeltaToBoard(dxScreen, dyScreen);
    boardState.boxX = clamp(dragAction.startX + dx, 80, BOARD_W - 80);
    boardState.boxY = clamp(dragAction.startY + dy, 80, BOARD_H - 80);
    syncBoardItemTransforms();
    return;
  }
  if (dragAction.type === "rotateCard") {
    const item = dragAction.item;
    const dx = event.clientX - dragAction.cx;
    const dy = event.clientY - dragAction.cy;
    if (Math.hypot(dx, dy) >= 8) {
      const curAngle = Math.atan2(dy, dx) * (180 / Math.PI);
      const delta = ((curAngle - dragAction.startAngle + 540) % 360) - 180;
      item.rz = Math.round((dragAction.startRz + delta) * 10) / 10;
    } else {
      item.rz = Math.round((dragAction.startRz + dxScreen * 0.75) * 10) / 10;
    }
    applySingleCardTransform(item, dragAction.el);
    if (boardState.surface === "cork") syncCorkStrings();
    return;
  }
  if (dragAction.type === "moveCards") {
    const { dx, dy } = screenDeltaToBoard(dxScreen, dyScreen);
    const vx = event.clientX - dragAction.prevClientX;
    const vy = event.clientY - dragAction.prevClientY;
    dragAction.prevClientX = event.clientX;
    dragAction.prevClientY = event.clientY;
    const tiltY = clamp(vx * 0.55, -14, 14);
    const tiltX = clamp(-vy * 0.55, -12, 12);

    if (!dragAction.moveWholeStack && dragAction.moved && dragAction.movingItems[0].item.stackId) {
      dragAction.movingItems[0].item.stackId = null;
      dragAction.movingItems[0].item.stackType = "";
      dragAction.movingItems[0].item.stackPos = 0;
    }

    dragAction.movingItems.forEach(({ item, startX, startY }) => {
      item.x = clamp(startX + dx, 18, BOARD_W - cardW - 18);
      item.y = clamp(startY + dy, 18, BOARD_H - cardH - 18);
      applySingleCardTransform(item, getCardEl(item.id), {
        dragTiltX: tiltX,
        dragTiltY: tiltY,
        isDragging: true
      });
    });

    if (boardState.surface === "cork") syncCorkStrings();

    if (dragAction.moved) {
      clearSnapHighlights();
      const lead = dragAction.movingItems[dragAction.movingItems.length - 1].item;
      const target = findSnapTarget(dragAction.movingIds, lead.x, lead.y);
      dragAction.snapTarget = target;
      if (target) getCardEl(target.id)?.classList.add("is-stack-snap-target");
    }
  }
}

function handleBoardPointerUp(event) {
  if (inspectDrag && event.pointerId === inspectDrag.pointerId) {
    inspectDrag = null;
    return;
  }
  if (!dragAction || event.pointerId !== dragAction.pointerId) return;
  $("pb-viewport")?.classList.remove("is-panning");
  clearSnapHighlights();

  if (dragAction.type === "trayEvidence") {
    dragAction.ghostEl?.remove();
    const droppedOutsideTray = !document.elementFromPoint(event.clientX, event.clientY)?.closest?.(".pb-cork-tray");
    if (dragAction.moved && droppedOutsideTray) {
      const pt = clientToBoard(event.clientX, event.clientY);
      pinEvidenceItem(dragAction.itemId, dragAction.evKind, pt.x, pt.y);
    } else if (!dragAction.moved) {
      pinEvidenceItem(dragAction.itemId, dragAction.evKind);
    }
  } else if (dragAction.type === "moveEvidence") {
    dragAction.el?.classList.remove("is-dragging");
    syncBoardItemTransforms();
    if (dragAction.moved) saveBoardState();
  } else if (dragAction.type === "rotateCard") {
    dragAction.el?.classList.remove("is-spinning");
    syncBoardItemTransforms();
    if (dragAction.moved) saveBoardState();
  } else if (dragAction.type === "spinBox" || dragAction.type === "moveBox") {
    getBoxEl()?.classList.remove("is-dragging", "is-spinning");
    if (dragAction.moved) saveBoardState();
  } else if (dragAction.type === "moveCards") {
    dragAction.movingItems.forEach(({ item }) => {
      getCardEl(item.id)?.classList.remove("is-dragging");
    });
    if (!dragAction.moveWholeStack && dragAction.moved && dragAction.snapTarget) {
      const target = dragAction.snapTarget;
      if (!target.stackId) {
        stackCounter++;
        target.stackId = `st_${stackCounter}`;
        target.stackType = "stack";
        target.stackPos = 0;
      }
      const groupType = target.stackType || "stack";
      const existingLen = boardState.items.filter(it => it.stackId === target.stackId).length;
      dragAction.movingItems.forEach(({ item }, offsetIdx) => {
        const nextPos = existingLen + offsetIdx;
        item.stackId = target.stackId;
        item.stackType = groupType;
        item.stackPos = nextPos;
        item.x = target.x + nextPos * 1.4;
        item.y = target.y - nextPos * 1.3;
        item.rz = target.rz + (((nextPos % 5) - 2) * 1.1);
        item.z = ++zCounter;
      });
    }
    syncBoardItemTransforms();
    if (dragAction.moved) saveBoardState();
  }
  dragAction = null;
}

async function syncDeckFromStorage({ preservePositions = true } = {}) {
  studioSession = await loadSession();
  const hasSaved = studioSession && Array.isArray(studioSession.cards) && studioSession.cards.length;
  const rawCards = hasSaved ? studioSession.cards : DEFAULT_CARDS;
  const count = hasSaved
    ? Math.max(1, Math.min(rawCards.length, Number(studioSession.count) || rawCards.length))
    : DEFAULT_CARDS.length;
  activeCards = rawCards.slice(0, count).map(c => ({ ...blankCard(), ...c }));
  effectiveCfg = buildEffectiveConfig(studioSession?.settings || {});
  computeBoardDimensions(effectiveCfg);

  const saved = preservePositions ? loadSavedBoardState() : null;
  if (saved) {
    boardState.mode = saved.mode === "desk" ? "desk" : "wall";
    if (VALID_SURFACES.has(saved.surface)) boardState.surface = saved.surface;
    if (VALID_MOUNTS.has(saved.mountStyle)) boardState.mountStyle = saved.mountStyle;
    if (saved.snapStacks !== undefined) boardState.snapStacks = Boolean(saved.snapStacks);
    if (saved.showBox !== undefined) boardState.showBox = Boolean(saved.showBox);
    if (typeof saved.boxStyleOverride === "string") boardState.boxStyleOverride = saved.boxStyleOverride;
    if (Number.isFinite(saved.boxOpen)) boardState.boxOpen = clamp(saved.boxOpen, 0, 1);
    if (Number.isFinite(saved.boxX)) boardState.boxX = saved.boxX;
    if (Number.isFinite(saved.boxY)) boardState.boxY = saved.boxY;
    if (Number.isFinite(saved.boxRx)) boardState.boxRx = saved.boxRx;
    if (Number.isFinite(saved.boxRy)) boardState.boxRy = saved.boxRy;
    if (saved.evidenceById && typeof saved.evidenceById === "object") {
      boardState.evidenceById = saved.evidenceById;
    }
  }

  const savedByIndex = new Map((saved?.items || []).map(it => [it.index, it]));
  let needArrange = false;
  boardState.items = activeCards.map((card, i) => {
    const prev = savedByIndex.get(i);
    if (prev && Number.isFinite(prev.x) && Number.isFinite(prev.y)) {
      zCounter = Math.max(zCounter, (prev.z || 0) + 1);
      return {
        id: getCardId(card, i),
        index: i,
        x: prev.x,
        y: prev.y,
        rx: Number(prev.rx) || 0,
        ry: Number(prev.ry) || 0,
        rz: Number(prev.rz) || 0,
        flipped: Boolean(prev.flipped),
        stackId: prev.stackId || null,
        stackType: prev.stackType || (prev.stackId ? "stack" : ""),
        stackPos: Number(prev.stackPos) || 0,
        z: prev.z || ++zCounter
      };
    }
    needArrange = true;
    return {
      id: getCardId(card, i),
      index: i,
      x: 160 + (i % 5) * (cardW + 24),
      y: 120 + Math.floor(i / 5) * (cardH + 24),
      rx: 0,
      ry: 0,
      rz: ((i % 3) - 1) * 1.5,
      flipped: false,
      stackId: null,
      stackType: "",
      stackPos: 0,
      z: ++zCounter
    };
  });

  if (boardState.mode === "desk") {
    boardState.camRx = 14;
    boardState.camY = 0;
  } else {
    boardState.camRx = 0;
    boardState.camY = 0;
  }

  const themeLabel = THEMES[effectiveCfg.style]?.n || effectiveCfg.style || "Cream";
  if ($("pb-deck-count")) {
    $("pb-deck-count").textContent = `${activeCards.length} card${activeCards.length === 1 ? "" : "s"} · ${themeLabel}`;
  }

  syncToolbarState();
  fitBoardZoomToViewport();
  renderBoardCards();
  if (needArrange) arrangeItems("gallery");
}

function bindEvents() {
  document.querySelectorAll("[data-pb-mode]").forEach(btn => {
    btn.addEventListener("click", () => setMode(btn.dataset.pbMode));
  });
  document.querySelectorAll("[data-pb-surface]").forEach(btn => {
    btn.addEventListener("click", () => setSurface(btn.dataset.pbSurface));
  });
  $("pb-mount-style")?.addEventListener("change", e => setMountStyle(e.target.value));
  $("pb-snap-stacks")?.addEventListener("change", e => {
    boardState.snapStacks = Boolean(e.target.checked);
    saveBoardState();
  });

  document.querySelectorAll("[data-pb-arrange]").forEach(btn => {
    btn.addEventListener("click", () => {
      arrangeItems(btn.dataset.pbArrange);
      const menu = $("pb-arrange-menu");
      if (menu) menu.open = false;
    });
  });
  document.addEventListener("click", event => {
    const menu = $("pb-arrange-menu");
    if (menu?.open && !event.target.closest?.("#pb-arrange-menu")) {
      menu.open = false;
    }
  });
  $("pb-shuffle-btn")?.addEventListener("click", () => {
    for (let i = boardState.items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [boardState.items[i].index, boardState.items[j].index] = [boardState.items[j].index, boardState.items[i].index];
      [boardState.items[i].id, boardState.items[j].id] = [boardState.items[j].id, boardState.items[i].id];
    }
    renderBoardCards();
    saveBoardState();
  });
  $("pb-flip-all-btn")?.addEventListener("click", () => {
    const anyFront = boardState.items.some(it => !it.flipped);
    boardState.items.forEach(it => { it.flipped = anyFront; });
    syncBoardItemTransforms();
    saveBoardState();
  });

  $("pb-box-toggle")?.addEventListener("click", () => {
    boardState.showBox = !boardState.showBox;
    syncToolbarState();
    syncBoardItemTransforms();
    saveBoardState();
  });
  $("pb-box-style")?.addEventListener("change", e => {
    boardState.boxStyleOverride = e.target.value;
    renderBoxPropElement();
    syncBoardItemTransforms();
    saveBoardState();
  });
  $("pb-box-pop")?.addEventListener("click", () => {
    animateBoxOpenTo(boardState.boxOpen >= 0.5 ? 0 : 1);
  });
  $("pb-box-open")?.addEventListener("input", e => {
    if (boxAnimRaf) {
      cancelAnimationFrame(boxAnimRaf);
      boxAnimRaf = 0;
    }
    getBoxEl()?.classList.add("is-scrubbing");
    applyBoxPlayPose(Number(e.target.value) / 100);
  });
  $("pb-box-open")?.addEventListener("change", () => {
    getBoxEl()?.classList.remove("is-scrubbing");
    saveBoardState();
  });

  $("pb-zoom-out")?.addEventListener("click", () => setBoardZoom(boardState.zoom - 0.12));
  $("pb-zoom-in")?.addEventListener("click", () => setBoardZoom(boardState.zoom + 0.12));
  $("pb-zoom-reset")?.addEventListener("click", () => {
    boardState.camX = 0;
    boardState.camRy = 0;
    boardState.camRx = boardState.mode === "desk" ? 14 : 0;
    boardState.camY = 0;
    fitBoardZoomToViewport();
  });
  $("pb-cork-pin-photos")?.addEventListener("click", () => {
    boardState.items.forEach(item => {
      const ev = ensureEvidenceRecord(item.id);
      if (!ev.photoPinned) {
        const pos = getDefaultEvidencePos(item, "photo");
        ev.photoPinned = true;
        ev.photoX = pos.x;
        ev.photoY = pos.y;
        ev.photoRz = ((item.index % 3) - 1) * 2.5 - 2;
        ev.photoZ = ++zCounter;
      }
    });
    renderBoardCards();
    saveBoardState();
  });
  $("pb-cork-pin-notes")?.addEventListener("click", () => {
    boardState.items.forEach(item => {
      const ev = ensureEvidenceRecord(item.id);
      if (!ev.notePinned) {
        const pos = getDefaultEvidencePos(item, "note");
        ev.notePinned = true;
        ev.noteX = pos.x;
        ev.noteY = pos.y;
        ev.noteRz = ((item.index % 3) - 1) * 2.4 + 2.2;
        ev.noteZ = ++zCounter;
      }
    });
    renderBoardCards();
    saveBoardState();
  });
  $("pb-cork-clear")?.addEventListener("click", () => {
    Object.values(boardState.evidenceById || {}).forEach(ev => {
      if (!ev) return;
      ev.photoPinned = false;
      ev.notePinned = false;
    });
    renderBoardCards();
    saveBoardState();
  });
  $("pb-reload-btn")?.addEventListener("click", () => syncDeckFromStorage({ preservePositions: true }));

  $("pb-sel-flip")?.addEventListener("click", () => {
    if (boardState.selectedIsBox) {
      animateBoxOpenTo(boardState.boxOpen >= 0.5 ? 0 : 1);
      return;
    }
    const item = boardState.items.find(it => it.id === boardState.selectedCardId);
    if (!item) return;
    const ev = boardState.evidenceById[item.id];
    if (boardState.surface === "cork" && !(ev?.photoPinned && ev?.notePinned)) return;
    item.flipped = !item.flipped;
    syncBoardItemTransforms();
    saveBoardState();
  });
  $("pb-sel-rotate")?.addEventListener("click", () => {
    const item = boardState.items.find(it => it.id === boardState.selectedCardId);
    if (!item) return;
    item.rz = Math.round(((item.rz || 0) + 45) * 10) / 10;
    syncBoardItemTransforms();
    saveBoardState();
  });
  $("pb-sel-flat")?.addEventListener("click", () => {
    const item = boardState.items.find(it => it.id === boardState.selectedCardId);
    if (!item) return;
    item.rx = 0;
    item.ry = 0;
    item.rz = 0;
    syncBoardItemTransforms();
    saveBoardState();
  });
  $("pb-sel-inspect")?.addEventListener("click", () => {
    const item = boardState.items.find(it => it.id === boardState.selectedCardId);
    const ev = item ? boardState.evidenceById[item.id] : null;
    if (boardState.surface === "cork" && !(ev?.photoPinned && ev?.notePinned)) return;
    if (item) openCardInspect(item);
  });
  $("pb-sel-unstack")?.addEventListener("click", () => {
    const item = boardState.items.find(it => it.id === boardState.selectedCardId);
    if (!item) return;
    item.stackId = null;
    item.stackType = "";
    item.stackPos = 0;
    item.x = clamp(item.x + cardW * 0.72, 18, BOARD_W - cardW - 18);
    item.y = clamp(item.y + 18, 18, BOARD_H - cardH - 18);
    item.z = ++zCounter;
    syncBoardItemTransforms();
    saveBoardState();
  });
  $("pb-sel-front")?.addEventListener("click", () => {
    if (boardState.selectedIsBox) {
      boardState.boxZ = ++zCounter;
    } else {
      const item = boardState.items.find(it => it.id === boardState.selectedCardId);
      if (item) item.z = ++zCounter;
    }
    syncBoardItemTransforms();
    saveBoardState();
  });

  const vp = $("pb-viewport");
  vp?.addEventListener("pointerdown", handleBoardPointerDown);
  vp?.addEventListener("contextmenu", e => e.preventDefault());
  vp?.addEventListener("dblclick", event => {
    const boxTarget = event.target.closest(".pb-box-prop");
    if (boxTarget) {
      animateBoxOpenTo(boardState.boxOpen >= 0.5 ? 0 : 1);
      return;
    }
    const cardTarget = event.target.closest(".pb-card");
    if (cardTarget) {
      const item = boardState.items.find(it => it.id === cardTarget.dataset.itemId);
      if (!item) return;
      const ev = boardState.evidenceById[item.id];
      if (boardState.surface === "cork" && !(ev?.photoPinned && ev?.notePinned)) return;
      item.flipped = !item.flipped;
      syncBoardItemTransforms();
      saveBoardState();
    }
  });
  vp?.addEventListener("wheel", event => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.09 : 0.91;
    setBoardZoom(boardState.zoom * factor);
  }, { passive: false });

  window.addEventListener("pointermove", handleBoardPointerMove);
  ["pointerup", "pointercancel"].forEach(ev => window.addEventListener(ev, handleBoardPointerUp));

  // Inspect 360° modal events
  $("pb-inspect-stage")?.addEventListener("pointerdown", event => {
    event.preventDefault();
    safeSetPointerCapture($("pb-inspect-stage"), event.pointerId);
    inspectDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startRx: inspectRotation.rx,
      startRy: inspectRotation.ry
    };
  });
  document.querySelectorAll("[data-pb-insp-angle]").forEach(btn => {
    btn.addEventListener("click", () => {
      const presets = { iso: { rx: -10, ry: -24 }, front: { rx: 0, ry: 0 }, back: { rx: 0, ry: 180 } };
      const p = presets[btn.dataset.pbInspAngle];
      if (!p) return;
      inspectRotation = { ...p };
      updateInspectTransform();
    });
  });
  $("pb-inspect-flip")?.addEventListener("click", () => {
    inspectRotation = { rx: inspectRotation.rx, ry: inspectRotation.ry + 180 };
    updateInspectTransform();
  });
  $("pb-inspect-close")?.addEventListener("click", () => {
    $("pb-inspect-modal").hidden = true;
    inspectCardIndex = -1;
  });
  $("pb-inspect-modal")?.addEventListener("click", e => {
    if (e.target === $("pb-inspect-modal")) $("pb-inspect-close")?.click();
  });

  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && !$("pb-inspect-modal")?.hidden) {
      $("pb-inspect-close")?.click();
      return;
    }
    if ((event.key === "f" || event.key === "F") && document.activeElement === document.body) {
      $("pb-sel-flip")?.click();
    } else if ((event.key === "r" || event.key === "R") && document.activeElement === document.body) {
      $("pb-sel-rotate")?.click();
    }
  });
}

async function init() {
  injectFonts();
  hydrateIcons();
  bindTapTooltips();
  bindEvents();
  await syncDeckFromStorage({ preservePositions: true });
}

init().catch(err => {
  console.error("PinBoard init failed:", err);
  if ($("pb-deck-count")) $("pb-deck-count").textContent = "Could not load sheet";
});
