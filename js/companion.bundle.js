(() => {
  // js/app-updates.mjs
  var checkedDocs = /* @__PURE__ */ new WeakSet();
  var latestAppMeta = null;
  function shouldCheckAppUpdates(loc = typeof window !== "undefined" ? window.location : null) {
    if (!loc) return false;
    const proto = String(loc.protocol || "").toLowerCase();
    const host = String(loc.hostname || "").toLowerCase();
    return (proto === "http:" || proto === "https:") && (host === "127.0.0.1" || host === "localhost" || host === "[::1]");
  }
  function renderAppUpdateBadge(meta, root = document) {
    latestAppMeta = meta && typeof meta === "object" ? meta : null;
    if (!meta?.releaseCheck?.updateAvailable) return null;
    const actions = root.querySelector?.(".topbar-actions");
    if (!actions) return null;
    let pill = root.getElementById?.("app-update-pill") || actions.querySelector("#app-update-pill");
    if (!pill) {
      pill = root.createElement("a");
      pill.id = "app-update-pill";
      pill.className = "app-update-pill";
      pill.target = "_blank";
      pill.rel = "noopener noreferrer";
      actions.prepend(pill);
    }
    const latest = String(meta.releaseCheck.latestVersion || meta.releaseCheck.tagName || "").replace(/^v/i, "");
    pill.href = meta.releaseCheck.downloadUrl || meta.releaseCheck.releaseUrl || "#";
    pill.textContent = `Update v${latest} ↗`;
    pill.title = `Ticket Card Studio v${latest} is available on GitHub Releases (currently v${meta.appVersion || "1.0.0"})`;
    return pill;
  }
  async function initAppUpdateBadge(root = typeof document !== "undefined" ? document : null) {
    if (!root || checkedDocs.has(root) || !shouldCheckAppUpdates()) return null;
    checkedDocs.add(root);
    try {
      const resp = await fetch("/api/app-meta?check=1");
      if (!resp.ok) return null;
      const data = await resp.json();
      renderAppUpdateBadge(data, root);
      if (typeof window !== "undefined" && typeof CustomEvent === "function") {
        window.dispatchEvent(new CustomEvent("ticketstudio:appmeta", { detail: data }));
      }
      return data;
    } catch {
      return null;
    }
  }

  // js/ui-theme.mjs
  var UI_THEME_STORAGE_KEY = "ticketStudioUiTheme";
  var VALID_UI_THEMES = Object.freeze(["dark", "light"]);
  var installedDocs = /* @__PURE__ */ new WeakSet();
  var storageWindows = /* @__PURE__ */ new WeakSet();
  function normalizeUiTheme(value) {
    return String(value || "").trim().toLowerCase() === "light" ? "light" : "dark";
  }
  function getStoredUiTheme(storage = typeof localStorage !== "undefined" ? localStorage : null) {
    try {
      return normalizeUiTheme(storage?.getItem?.(UI_THEME_STORAGE_KEY));
    } catch {
      return "dark";
    }
  }
  function applyUiTheme(theme, root = typeof document !== "undefined" ? document : null) {
    const normalized = normalizeUiTheme(theme);
    if (!root) return normalized;
    const docEl = root.documentElement;
    if (docEl?.dataset) {
      docEl.dataset.uiTheme = normalized;
      docEl.style.colorScheme = normalized;
    }
    const metaTheme = root.querySelector?.('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", normalized === "light" ? "#f1ede6" : "#0f0e0d");
    }
    const btn = root.getElementById?.("ui-theme-toggle") || root.querySelector?.("#ui-theme-toggle");
    if (btn) {
      syncThemeToggleButton(btn, normalized);
    }
    return normalized;
  }
  function setUiTheme(theme, root = typeof document !== "undefined" ? document : null, storage = typeof localStorage !== "undefined" ? localStorage : null) {
    const normalized = normalizeUiTheme(theme);
    try {
      storage?.setItem?.(UI_THEME_STORAGE_KEY, normalized);
    } catch {
    }
    applyUiTheme(normalized, root);
    if (typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("ticketstudio:uitheme", { detail: { theme: normalized } }));
    }
    return normalized;
  }
  function toggleUiTheme(root = typeof document !== "undefined" ? document : null, storage = typeof localStorage !== "undefined" ? localStorage : null) {
    const current = normalizeUiTheme(root?.documentElement?.dataset?.uiTheme || getStoredUiTheme(storage));
    return setUiTheme(current === "light" ? "dark" : "light", root, storage);
  }
  function getThemeButtonMarkup(theme) {
    const isLight = theme === "light";
    const iconSvg = isLight ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>' : '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
    const label = isLight ? "Dark" : "Light";
    return `${iconSvg}<span class="theme-toggle-label">${label}</span>`;
  }
  function syncThemeToggleButton(btn, theme) {
    const isLight = normalizeUiTheme(theme) === "light";
    btn.innerHTML = getThemeButtonMarkup(isLight ? "light" : "dark");
    btn.setAttribute("aria-pressed", String(isLight));
    const title = isLight ? "Switch to Dark Mode" : "Switch to Light Mode";
    btn.setAttribute("aria-label", title);
    btn.setAttribute("title", title);
    btn.dataset.tooltip = title;
  }
  function initUiTheme(root = typeof document !== "undefined" ? document : null) {
    if (!root) return null;
    const activeTheme = applyUiTheme(getStoredUiTheme(), root);
    if (!installedDocs.has(root)) {
      installedDocs.add(root);
      const desktopActions = root.querySelector?.(".topbar-actions");
      const companionActions = root.querySelector?.(".mc-top-actions");
      const container = desktopActions || companionActions;
      if (container && !root.getElementById?.("ui-theme-toggle")) {
        const btn = root.createElement("button");
        btn.id = "ui-theme-toggle";
        btn.type = "button";
        btn.className = companionActions ? "mc-btn mc-btn-ghost mc-theme-toggle" : "g sm ui-theme-toggle";
        syncThemeToggleButton(btn, activeTheme);
        btn.addEventListener("click", () => toggleUiTheme(root));
        container.prepend(btn);
      }
    }
    if (typeof window !== "undefined" && !storageWindows.has(window)) {
      storageWindows.add(window);
      window.addEventListener("storage", (event) => {
        if (event.key === UI_THEME_STORAGE_KEY) {
          applyUiTheme(event.newValue, root);
        }
      });
    }
    return activeTheme;
  }

  // js/icons.mjs
  var PATHS = Object.freeze({
    undo: '<path d="M3 7v6h6"/><path d="M21 18a9 9 0 0 0-15-6L3 13"/>',
    redo: '<path d="M21 7v6h-6"/><path d="M3 18a9 9 0 0 1 15-6l3 1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
    reset: '<path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/>',
    randomise: '<path d="m16 3 5 5-5 5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="M4 4l5 5"/>',
    surprise: '<path d="M3 7.5 12 3l9 4.5-9 4.5-9-4.5Z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5 12 21l9-4.5"/><path d="M12 7v1"/><path d="M12 10v.01"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    sliders: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M2 14h4"/><path d="M10 8h4"/><path d="M18 16h4"/>',
    duplicate: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    moveUp: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
    moveDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    delete: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/>',
    view: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    move: '<path d="M12 3v18"/><path d="m7 8 5-5 5 5"/><path d="m17 16-5 5-5-5"/>',
    previous: '<path d="m15 18-6-6 6-6"/>',
    next: '<path d="m9 18 6-6-6-6"/>',
    close: '<path d="m18 6-12 12"/><path d="m6 6 12 12"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.7-3.1 1.9 1.9 0 0 1 1.6-2.9H18a3 3 0 0 0 3-3c0-5-4-9-9-9Z"/><path d="M7.5 10h.01"/><path d="M10 7.5h.01"/><path d="M14 7.5h.01"/><path d="M16.5 10h.01"/>',
    bulkUpload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M20 16.5V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2.5"/><path d="M8 14H4"/><path d="M6 12v4"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    logo: '<path d="M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V5Z"/><path d="M12 8v8"/><path d="M9 10v4"/><path d="M15 10v4"/>',
    cards: '<rect x="3" y="6" width="13" height="15" rx="2"/><path d="M8 6V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-3"/>',
    pages: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/>',
    tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
    sheet: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
    album: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
    photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-4.5-4.5L7 20"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
    vinyl: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3a9 9 0 0 1 9 9"/><path d="M16.5 7.5a6.4 6.4 0 0 1 0 9"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
    volumeOn: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    volumeOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>'
  });
  var tooltipTimers = /* @__PURE__ */ new WeakMap();
  var installedRoots = /* @__PURE__ */ new WeakSet();
  function iconMarkup(name, className = "icon") {
    const paths = PATHS[name];
    if (!paths) throw new Error(`Unknown icon: ${name}`);
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
  }
  function hydrateIcons(root = document) {
    const slots = [
      ...root.matches?.("[data-icon]") ? [root] : [],
      ...root.querySelectorAll("[data-icon]")
    ];
    for (const slot of slots) {
      slot.innerHTML = iconMarkup(slot.dataset.icon);
      slot.removeAttribute("data-icon");
      slot.setAttribute("aria-hidden", "true");
    }
    if (typeof document !== "undefined" && root === document) {
      initUiTheme(document);
      initAppUpdateBadge(document);
    }
  }
  function bindTapTooltips(root = document) {
    if (installedRoots.has(root)) return;
    installedRoots.add(root);
    root.addEventListener("pointerdown", (event) => {
      const trigger = event.target.closest?.("[data-tooltip]");
      if (!trigger || trigger.disabled) return;
      const oldTimer = tooltipTimers.get(trigger);
      if (oldTimer) clearTimeout(oldTimer);
      trigger.dataset.tooltipOpen = "true";
      tooltipTimers.set(trigger, setTimeout(() => {
        trigger.removeAttribute("data-tooltip-open");
        tooltipTimers.delete(trigger);
      }, 1400));
    }, true);
    root.addEventListener("click", (event) => {
      const insideMenu = event.target.closest?.(".nav-dropdown, .action-menu, .mobile-nav");
      root.querySelectorAll?.(".nav-dropdown[open], .action-menu[open], .mobile-nav[open]").forEach((el) => {
        if (el !== insideMenu) el.open = false;
      });
    });
    root.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      root.querySelectorAll?.(".nav-dropdown[open], .action-menu[open], .mobile-nav[open]").forEach((el) => {
        el.open = false;
      });
    });
  }

  // js/roulette-audio.mjs
  var ROULETTE_SOUND_STORAGE_KEY = "ticketStudioCompanionSoundV1";
  function defaultNow() {
    return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
  }
  function defaultAudioContextFactory() {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    return typeof Ctor === "function" ? new Ctor() : null;
  }
  function readStoredSoundEnabled(storage, storageKey) {
    try {
      if (!storage) return true;
      const raw = storage.getItem(storageKey);
      if (raw === "false" || raw === "0" || raw === "off") return false;
      return true;
    } catch {
      return true;
    }
  }
  function writeStoredSoundEnabled(storage, storageKey, enabled) {
    try {
      storage?.setItem?.(storageKey, enabled ? "on" : "off");
    } catch {
    }
  }
  function createRouletteAudioController({
    audioContextFactory = defaultAudioContextFactory,
    storage = typeof localStorage !== "undefined" ? localStorage : null,
    storageKey = ROULETTE_SOUND_STORAGE_KEY,
    now = defaultNow,
    minTickIntervalMs = 26
  } = {}) {
    let enabled = readStoredSoundEnabled(storage, storageKey);
    let ctx = null;
    let noiseBuffer = null;
    let masterGain = null;
    let lastTickAt = -Infinity;
    let lastSettleAt = -Infinity;
    function ensureContext() {
      if (!enabled) return null;
      if (!ctx) {
        try {
          ctx = audioContextFactory();
        } catch {
          ctx = null;
        }
        if (!ctx) return null;
      }
      if (!masterGain && typeof ctx.createGain === "function") {
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.68;
        masterGain.connect(ctx.destination);
      }
      if (!noiseBuffer && typeof ctx.createBuffer === "function") {
        const sampleRate = ctx.sampleRate || 44100;
        const length = Math.max(256, Math.round(sampleRate * 0.05));
        noiseBuffer = ctx.createBuffer(1, length, sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          const env = Math.pow(1 - i / length, 1.35);
          data[i] = (Math.random() * 2 - 1) * env;
        }
      }
      return ctx;
    }
    function unlock() {
      if (!enabled) return false;
      const activeCtx = ensureContext();
      if (!activeCtx) return false;
      if (activeCtx.state === "suspended" && typeof activeCtx.resume === "function") {
        try {
          const res = activeCtx.resume();
          if (res && typeof res.catch === "function") res.catch(() => {
          });
        } catch {
        }
      }
      return true;
    }
    function playNoiseTransient({ freq, q, type = "bandpass", gainPeak, durationSec, atTime }) {
      const activeCtx = ensureContext();
      if (!activeCtx || !noiseBuffer || !masterGain) return;
      const src = activeCtx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = activeCtx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(freq, atTime);
      filter.Q.setValueAtTime(q, atTime);
      const g = activeCtx.createGain();
      g.gain.setValueAtTime(1e-4, atTime);
      g.gain.exponentialRampToValueAtTime(Math.max(1e-3, gainPeak), atTime + 15e-4);
      g.gain.exponentialRampToValueAtTime(1e-4, atTime + durationSec);
      src.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      src.onended = () => {
        try {
          src.disconnect();
          filter.disconnect();
          g.disconnect();
        } catch {
        }
      };
      src.start(atTime);
      src.stop(atTime + durationSec + 4e-3);
    }
    function playToneTransient({ startHz, endHz, oscType = "triangle", gainPeak, durationSec, atTime }) {
      const activeCtx = ensureContext();
      if (!activeCtx || !masterGain || typeof activeCtx.createOscillator !== "function") return;
      const osc = activeCtx.createOscillator();
      osc.type = oscType;
      osc.frequency.setValueAtTime(startHz, atTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), atTime + durationSec);
      const g = activeCtx.createGain();
      g.gain.setValueAtTime(1e-4, atTime);
      g.gain.exponentialRampToValueAtTime(Math.max(1e-3, gainPeak), atTime + 1e-3);
      g.gain.exponentialRampToValueAtTime(1e-4, atTime + durationSec);
      osc.connect(g);
      g.connect(masterGain);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
        }
      };
      osc.start(atTime);
      osc.stop(atTime + durationSec + 4e-3);
    }
    function playTick(speed = 4) {
      if (!enabled) return false;
      const ts = now();
      if (ts - lastTickAt < minTickIntervalMs) return false;
      lastTickAt = ts;
      const activeCtx = ensureContext();
      if (!activeCtx) return false;
      if (activeCtx.state === "suspended") unlock();
      const normSpeed = Math.max(0, Math.min(1, Math.abs(Number(speed) || 0) / 22));
      const t0 = activeCtx.currentTime || 0;
      playNoiseTransient({
        freq: 2350 + normSpeed * 950,
        q: 3.4 + normSpeed * 1.1,
        type: "bandpass",
        gainPeak: 0.24 + normSpeed * 0.12,
        durationSec: 0.015,
        atTime: t0
      });
      playToneTransient({
        startHz: 880 + normSpeed * 260,
        endHz: 260,
        oscType: "triangle",
        gainPeak: 0.11 + normSpeed * 0.05,
        durationSec: 0.013,
        atTime: t0
      });
      return true;
    }
    function playCatch() {
      if (!enabled) return false;
      const activeCtx = ensureContext();
      if (!activeCtx) return false;
      if (activeCtx.state === "suspended") unlock();
      const t0 = activeCtx.currentTime || 0;
      playNoiseTransient({
        freq: 340,
        q: 0.9,
        type: "lowpass",
        gainPeak: 0.22,
        durationSec: 0.045,
        atTime: t0
      });
      playToneTransient({
        startHz: 185,
        endHz: 75,
        oscType: "sine",
        gainPeak: 0.16,
        durationSec: 0.042,
        atTime: t0
      });
      return true;
    }
    function playSettle() {
      if (!enabled) return false;
      const ts = now();
      if (ts - lastSettleAt < 80) return false;
      lastSettleAt = ts;
      const activeCtx = ensureContext();
      if (!activeCtx) return false;
      if (activeCtx.state === "suspended") unlock();
      const t0 = activeCtx.currentTime || 0;
      playNoiseTransient({
        freq: 1850,
        q: 2.6,
        type: "bandpass",
        gainPeak: 0.22,
        durationSec: 0.022,
        atTime: t0
      });
      playToneTransient({
        startHz: 560,
        endHz: 190,
        oscType: "triangle",
        gainPeak: 0.14,
        durationSec: 0.026,
        atTime: t0
      });
      return true;
    }
    function isEnabled() {
      return enabled;
    }
    function setEnabled(next) {
      enabled = Boolean(next);
      writeStoredSoundEnabled(storage, storageKey, enabled);
      if (!enabled && masterGain && ctx) {
        try {
          masterGain.gain.setValueAtTime(1e-4, ctx.currentTime || 0);
        } catch {
        }
      } else if (enabled) {
        if (masterGain && ctx) {
          try {
            masterGain.gain.setValueAtTime(0.68, ctx.currentTime || 0);
          } catch {
          }
        }
        unlock();
      }
      return enabled;
    }
    return {
      unlock,
      playTick,
      playCatch,
      playSettle,
      isEnabled,
      setEnabled
    };
  }

  // js/borders.mjs
  var ORNAMENT_KINDS = [
    { id: "none", name: "None" },
    { id: "diamond", name: "Diamond" },
    { id: "dot", name: "Dot" },
    { id: "star", name: "Star" },
    { id: "cross", name: "Cross" },
    { id: "bracket", name: "Corner tick" },
    { id: "clover", name: "Four-leaf clover" },
    { id: "crosshair", name: "Target crosshair" },
    { id: "rivet", name: "Ring rivet" },
    { id: "spark", name: "Glint spark" }
  ];
  var CORNER_KINDS = [
    { id: "square", name: "Square" },
    { id: "rounded", name: "Rounded" },
    { id: "notched", name: "Notched" },
    { id: "chamfered", name: "Chamfered" }
  ];
  var PATTERN_KINDS = [
    { id: "solid", name: "Solid" },
    { id: "dashed", name: "Dashed" },
    { id: "dotted", name: "Dotted" },
    { id: "dashdot", name: "Dash-dot" }
  ];
  var COLOR_MODES = [
    { id: "accent", name: "Theme accent" },
    { id: "ink", name: "Theme text" },
    { id: "frame", name: "Theme frame" },
    { id: "mute", name: "Theme muted" },
    { id: "custom", name: "Custom hex" }
  ];
  var BASE_DEFAULTS = {
    width: 1.5,
    inset: 2.5,
    colorMode: "accent",
    color: "#ff5a36",
    opacity: 100,
    pattern: "solid",
    dash: 4,
    gap: 2.5,
    corner: "square",
    cornerSize: 9,
    lineGap: 3.3,
    inner: false,
    innerWidth: 0.7,
    innerGap: 3,
    innerColorMode: "accent",
    innerColor: "#ff5a36",
    ornament: "none",
    ornamentSize: 5,
    glow: 0
  };
  var FULL_SUPPORTS = {
    width: true,
    inset: true,
    color: true,
    opacity: true,
    pattern: true,
    corner: true,
    lineGap: false,
    inner: true,
    ornament: true,
    wear: true,
    glow: true
  };
  var BORDER_STYLES = [
    {
      id: 0,
      key: "double",
      name: "Double",
      legacy: true,
      defaults: { ...BASE_DEFAULTS, width: 1.5, inset: 2.5, lineGap: 3.3, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, lineGap: true }
    },
    {
      id: 1,
      key: "thick",
      name: "Thick",
      legacy: true,
      defaults: { ...BASE_DEFAULTS, width: 2.6, inset: 3, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS }
    },
    {
      id: 2,
      key: "brackets",
      name: "Brackets",
      legacy: true,
      defaults: { ...BASE_DEFAULTS, width: 2.2, inset: 3, corner: "square", cornerSize: 22 },
      supports: { ...FULL_SUPPORTS, corner: false }
    },
    {
      id: 3,
      key: "dashed",
      name: "Dashed",
      legacy: true,
      defaults: { ...BASE_DEFAULTS, width: 1.1, inset: 4, pattern: "dashed", dash: 4, gap: 2.5 },
      supports: { ...FULL_SUPPORTS }
    },
    {
      id: 4,
      key: "rounded",
      name: "Rounded",
      legacy: true,
      defaults: { ...BASE_DEFAULTS, width: 1.5, inset: 2.5, lineGap: 3.3, corner: "rounded", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, lineGap: true }
    },
    {
      id: 5,
      key: "triple",
      name: "Triple line",
      defaults: { ...BASE_DEFAULTS, width: 1.4, inset: 2.2, lineGap: 2.4, corner: "square", cornerSize: 8 },
      supports: { ...FULL_SUPPORTS, lineGap: true },
      printNote: "Inner hairline uses a 0.45-unit print floor so thin rules do not drop out."
    },
    {
      id: 6,
      key: "retro",
      name: "Thick retro",
      defaults: { ...BASE_DEFAULTS, width: 2.8, inset: 3, lineGap: 2.8, corner: "square", cornerSize: 8 },
      supports: { ...FULL_SUPPORTS, lineGap: true }
    },
    {
      id: 7,
      key: "deco",
      name: "Art-Deco",
      defaults: { ...BASE_DEFAULTS, width: 1.3, inset: 3, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, corner: false }
    },
    {
      id: 8,
      key: "ornate",
      name: "Flourishes",
      defaults: { ...BASE_DEFAULTS, width: 1, inset: 3, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, corner: false },
      printNote: "Fine corner curls soften slightly on small Mini cards."
    },
    {
      id: 9,
      key: "stitch",
      name: "Dashed stitch",
      defaults: { ...BASE_DEFAULTS, width: 1.4, inset: 3.5, lineGap: 2.4, corner: "rounded", cornerSize: 6 },
      supports: { ...FULL_SUPPORTS, pattern: false, lineGap: true }
    },
    {
      id: 10,
      key: "film",
      name: "Film-strip",
      defaults: { ...BASE_DEFAULTS, width: 1, inset: 2 },
      supports: { ...FULL_SUPPORTS, pattern: false, corner: false, ornament: false }
    },
    {
      id: 11,
      key: "scallop",
      name: "Scalloped stub",
      defaults: { ...BASE_DEFAULTS, width: 1.3, inset: 3.5 },
      supports: { ...FULL_SUPPORTS, pattern: false, corner: false }
    },
    {
      id: 12,
      key: "grunge",
      name: "Ink-bleed",
      defaults: { ...BASE_DEFAULTS, width: 2.4, inset: 3.2, corner: "square", cornerSize: 8 },
      supports: { ...FULL_SUPPORTS, pattern: false },
      printNote: "Uses an SVG displacement filter when wear is above 0%; rasterizes in PNG/PDF exports."
    },
    {
      id: 13,
      key: "holo",
      name: "Holographic",
      defaults: { ...BASE_DEFAULTS, width: 1.9, inset: 2.8, corner: "chamfered", cornerSize: 8 },
      supports: { ...FULL_SUPPORTS },
      printNote: "Prints as a multi-colour gradient rather than metallic foil."
    },
    {
      id: 14,
      key: "neon",
      name: "Neon glow",
      defaults: { ...BASE_DEFAULTS, width: 1.8, inset: 3, corner: "rounded", cornerSize: 8, glow: 65 },
      supports: { ...FULL_SUPPORTS },
      printNote: "Best on dark themes; glow softens on paper and rasterizes in PNG/PDF."
    },
    {
      id: 15,
      key: "none",
      name: "None",
      defaults: { ...BASE_DEFAULTS },
      supports: {
        width: false,
        inset: false,
        color: false,
        opacity: false,
        pattern: false,
        corner: false,
        lineGap: false,
        inner: false,
        ornament: false,
        wear: false,
        glow: false
      }
    },
    {
      id: 16,
      key: "lattice",
      name: "Lattice knot",
      defaults: { ...BASE_DEFAULTS, width: 1.25, inset: 2.8, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, corner: false }
    },
    {
      id: 17,
      key: "keyfret",
      name: "Key fret",
      defaults: { ...BASE_DEFAULTS, width: 1.25, inset: 2.8, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, corner: false }
    },
    {
      id: 18,
      key: "deco",
      name: "Art Deco fan",
      defaults: { ...BASE_DEFAULTS, width: 1.2, inset: 2.8, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, corner: false }
    },
    {
      id: 19,
      key: "marquee",
      name: "Marquee bulbs",
      defaults: { ...BASE_DEFAULTS, width: 1.35, inset: 2.6, corner: "rounded", cornerSize: 8 },
      supports: { ...FULL_SUPPORTS, pattern: false }
    },
    {
      id: 20,
      key: "circuit",
      name: "Circuit trace",
      defaults: { ...BASE_DEFAULTS, width: 1.3, inset: 2.8, corner: "chamfered", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, corner: false }
    },
    {
      id: 21,
      key: "passport",
      name: "Cross-tack",
      defaults: { ...BASE_DEFAULTS, width: 1.2, inset: 3, corner: "rounded", cornerSize: 7 },
      supports: { ...FULL_SUPPORTS, pattern: false }
    },
    {
      id: 22,
      key: "bevel",
      name: "Museum bevel",
      defaults: { ...BASE_DEFAULTS, width: 1.4, inset: 2.6, lineGap: 4, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, lineGap: true }
    },
    {
      id: 23,
      key: "sawtooth",
      name: "Zigzag deckle",
      defaults: { ...BASE_DEFAULTS, width: 1.2, inset: 3.2, corner: "square", cornerSize: 9 },
      supports: { ...FULL_SUPPORTS, pattern: false, corner: false }
    }
  ];
  var OVERRIDE_KEYS = [
    "width",
    "inset",
    "colorMode",
    "color",
    "opacity",
    "pattern",
    "dash",
    "gap",
    "corner",
    "cornerSize",
    "lineGap",
    "inner",
    "innerWidth",
    "innerGap",
    "innerColorMode",
    "innerColor",
    "ornament",
    "ornamentSize",
    "glow"
  ];
  var HEX_RE = /^#[\da-f]{6}$/i;
  var num = (value, min, max, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  var pick = (value, allowed, fallback) => allowed.includes(value) ? value : fallback;
  var hexOr = (value, fallback) => HEX_RE.test(String(value || "").trim()) ? String(value).trim().toLowerCase() : fallback;
  var fmt = (value) => Number(value.toFixed(2));
  function getBorderStyleMeta(styleId) {
    const id = Number(styleId);
    return BORDER_STYLES[id] || BORDER_STYLES[0];
  }
  function sanitizeBorderPatch(raw) {
    if (!raw || typeof raw !== "object") return void 0;
    const out = {};
    if (raw.style !== void 0) {
      const id = Number.parseInt(raw.style, 10);
      if (Number.isInteger(id) && id >= 0 && id < BORDER_STYLES.length) out.style = id;
    }
    if (raw.width !== void 0) out.width = fmt(num(raw.width, 0.5, 5, BASE_DEFAULTS.width));
    if (raw.inset !== void 0) out.inset = fmt(num(raw.inset, 1.5, 10, BASE_DEFAULTS.inset));
    if (raw.colorMode !== void 0) out.colorMode = pick(raw.colorMode, COLOR_MODES.map((c) => c.id), "accent");
    if (raw.color !== void 0) out.color = hexOr(raw.color, BASE_DEFAULTS.color);
    if (raw.opacity !== void 0) out.opacity = Math.round(num(raw.opacity, 10, 100, 100));
    if (raw.pattern !== void 0) out.pattern = pick(raw.pattern, PATTERN_KINDS.map((p) => p.id), "solid");
    if (raw.dash !== void 0) out.dash = fmt(num(raw.dash, 1, 16, 4));
    if (raw.gap !== void 0) out.gap = fmt(num(raw.gap, 1, 16, 2.5));
    if (raw.corner !== void 0) out.corner = pick(raw.corner, CORNER_KINDS.map((c) => c.id), "square");
    if (raw.cornerSize !== void 0) out.cornerSize = fmt(num(raw.cornerSize, 2, 18, 9));
    if (raw.lineGap !== void 0) out.lineGap = fmt(num(raw.lineGap, 1.5, 8, 3.3));
    if (raw.inner !== void 0) out.inner = Boolean(raw.inner);
    if (raw.innerWidth !== void 0) out.innerWidth = fmt(num(raw.innerWidth, 0.4, 3, 0.7));
    if (raw.innerGap !== void 0) out.innerGap = fmt(num(raw.innerGap, 1.5, 10, 3));
    if (raw.innerColorMode !== void 0) out.innerColorMode = pick(raw.innerColorMode, COLOR_MODES.map((c) => c.id), "accent");
    if (raw.innerColor !== void 0) out.innerColor = hexOr(raw.innerColor, BASE_DEFAULTS.innerColor);
    if (raw.ornament !== void 0) out.ornament = pick(raw.ornament, ORNAMENT_KINDS.map((o) => o.id), "none");
    if (raw.ornamentSize !== void 0) out.ornamentSize = fmt(num(raw.ornamentSize, 2, 10, 5));
    if (raw.wear !== void 0) out.wear = Math.round(num(raw.wear, 0, 100, 35));
    if (raw.glow !== void 0) out.glow = Math.round(num(raw.glow, 0, 100, 0));
    return Object.keys(out).length ? out : void 0;
  }
  function resolveBorderConfig(settings = {}, card = null) {
    const sheetStyle = Number.isInteger(Number(settings.borderStyle)) ? Math.max(0, Math.min(BORDER_STYLES.length - 1, Number(settings.borderStyle))) : 0;
    const cardBorder = card?.border && typeof card.border === "object" ? card.border : null;
    const cardChangesStyle = cardBorder?.style !== void 0 && Number(cardBorder.style) !== sheetStyle;
    const styleId = cardBorder?.style !== void 0 ? Math.max(0, Math.min(BORDER_STYLES.length - 1, Number(cardBorder.style))) : sheetStyle;
    const meta = getBorderStyleMeta(styleId);
    const sheetOverrides = cardChangesStyle ? void 0 : settings.border;
    const wear = cardBorder?.wear !== void 0 ? num(cardBorder.wear, 0, 100, 35) : num(settings.borderWear, 0, 100, 35);
    const merged = {
      ...meta.defaults,
      ...sheetOverrides && typeof sheetOverrides === "object" ? sanitizeBorderPatch(sheetOverrides) : {},
      ...cardBorder ? sanitizeBorderPatch(cardBorder) : {},
      style: styleId,
      wear
    };
    return merged;
  }
  function hasBorderOverrides(resolved) {
    if (!resolved) return false;
    const meta = getBorderStyleMeta(resolved.style);
    return OVERRIDE_KEYS.some((key) => resolved[key] !== void 0 && resolved[key] !== meta.defaults[key]);
  }
  function parseColorHex(hex) {
    let clean = String(hex || "").trim().replace("#", "");
    if (clean.length === 3) clean = clean.replace(/./g, "$&$&");
    if (!/^[\da-f]{6}$/i.test(clean)) return null;
    const n = parseInt(clean, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function mixHex(a, b, t) {
    const ca = parseColorHex(a) || [255, 90, 54];
    const cb = parseColorHex(b) || [255, 255, 255];
    const mixCh = (index) => Math.round(ca[index] * (1 - t) + cb[index] * t).toString(16).padStart(2, "0");
    return `#${mixCh(0)}${mixCh(1)}${mixCh(2)}`;
  }
  function hexToHsl(hex) {
    const rgb = parseColorHex(hex);
    if (!rgb) return { h: 25, s: 0.85, l: 0.55 };
    const [r, g, b] = rgb.map((v) => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s, l };
  }
  function hslToHexString(h, s, l) {
    const hue = (h % 360 + 360) % 360;
    const sat = Math.max(0, Math.min(1, s));
    const lig = Math.max(0, Math.min(1, l));
    const a = sat * Math.min(lig, 1 - lig);
    const ch = (n) => {
      const k = (n + hue / 30) % 12;
      const val = lig - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(val * 255).toString(16).padStart(2, "0");
    };
    return `#${ch(0)}${ch(8)}${ch(4)}`;
  }
  function resolveBorderColor(mode, customColor, accent, theme = {}) {
    if (mode === "custom") return hexOr(customColor, accent);
    if (mode === "ink") return theme.ink || accent;
    if (mode === "frame") return theme.frame || theme.ink || accent;
    if (mode === "mute") return theme.mute || theme.ink || accent;
    return accent;
  }
  function dashAttributes(pattern, dash, gap) {
    if (pattern === "dashed") return ` stroke-dasharray="${fmt(dash)} ${fmt(gap)}"`;
    if (pattern === "dotted") return ` stroke-dasharray="0.1 ${fmt(gap)}" stroke-linecap="round"`;
    if (pattern === "dashdot") return ` stroke-dasharray="${fmt(dash)} ${fmt(gap)} 0.1 ${fmt(gap)}" stroke-linecap="round"`;
    return "";
  }
  function boxPath(x, y, w, h, corner = "square", size = 0) {
    const r = Math.max(0, Math.min(size, w / 2 - 0.5, h / 2 - 0.5));
    if (corner === "square" || r <= 0.1) {
      return `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}"`;
    }
    if (corner === "rounded") {
      return `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" rx="${fmt(r)}"`;
    }
    const x2 = x + w, y2 = y + h;
    if (corner === "chamfered") {
      return `<path d="M${fmt(x + r)} ${fmt(y)}H${fmt(x2 - r)}L${fmt(x2)} ${fmt(y + r)}V${fmt(y2 - r)}L${fmt(x2 - r)} ${fmt(y2)}H${fmt(x + r)}L${fmt(x)} ${fmt(y2 - r)}V${fmt(y + r)}Z"`;
    }
    return `<path d="M${fmt(x + r)} ${fmt(y)}H${fmt(x2 - r)}V${fmt(y + r)}H${fmt(x2)}V${fmt(y2 - r)}H${fmt(x2 - r)}V${fmt(y2)}H${fmt(x + r)}V${fmt(y2 - r)}H${fmt(x)}V${fmt(y + r)}H${fmt(x + r)}Z"`;
  }
  function boxShape(x, y, w, h, corner, size, attrs) {
    return `${boxPath(x, y, w, h, corner, size)}${attrs}/>`;
  }
  function renderOrnaments(kind, size, ins, CW2, CH, col, w, corner, cornerSize) {
    if (!kind || kind === "none") return "";
    const r = size * 0.55;
    const insetAdjust = corner === "rounded" || corner === "chamfered" ? Math.min(cornerSize * 0.28, 3.5) : 0;
    const corners = [
      [ins + insetAdjust, ins + insetAdjust, 1, 1],
      [CW2 - ins - insetAdjust, ins + insetAdjust, -1, 1],
      [ins + insetAdjust, CH - ins - insetAdjust, 1, -1],
      [CW2 - ins - insetAdjust, CH - ins - insetAdjust, -1, -1]
    ];
    return corners.map(([cx, cy, dx, dy]) => {
      const px = fmt(cx), py = fmt(cy);
      if (kind === "dot") return `<circle cx="${px}" cy="${py}" r="${fmt(r * 0.8)}" fill="${col}" stroke="none"/>`;
      if (kind === "diamond") {
        return `<polygon points="${px},${fmt(cy - r)} ${fmt(cx + r)},${py} ${px},${fmt(cy + r)} ${fmt(cx - r)},${py}" fill="${col}" stroke="none"/>`;
      }
      if (kind === "star") {
        const s = r * 1.15;
        return `<path d="M${px} ${fmt(cy - s)}Q${px} ${py} ${fmt(cx + s)} ${py}Q${px} ${py} ${px} ${fmt(cy + s)}Q${px} ${py} ${fmt(cx - s)} ${py}Q${px} ${py} ${px} ${fmt(cy - s)}Z" fill="${col}" stroke="none"/>`;
      }
      if (kind === "cross") {
        return `<path d="M${fmt(cx - r)} ${py}H${fmt(cx + r)}M${px} ${fmt(cy - r)}V${fmt(cy + r)}" stroke="${col}" stroke-width="${fmt(Math.max(0.65, w * 0.65))}" stroke-linecap="round"/>`;
      }
      if (kind === "bracket") {
        const arm = r * 1.5;
        const ox = fmt(cx - dx * 1.3), oy = fmt(cy - dy * 1.3);
        return `<path d="M${ox} ${fmt(cy - dy * 1.3 + dy * arm)}V${oy}H${fmt(cx - dx * 1.3 + dx * arm)}" stroke="${col}" stroke-width="${fmt(Math.max(0.7, w * 0.7))}"/>`;
      }
      if (kind === "clover") {
        const d = r * 0.55;
        return `<circle cx="${fmt(cx - d)}" cy="${fmt(cy - d)}" r="${fmt(d)}" fill="${col}" fill-opacity=".22" stroke="${col}" stroke-width="${fmt(Math.max(0.5, w * 0.5))}"/><circle cx="${fmt(cx + d)}" cy="${fmt(cy - d)}" r="${fmt(d)}" fill="${col}" fill-opacity=".22" stroke="${col}" stroke-width="${fmt(Math.max(0.5, w * 0.5))}"/><circle cx="${fmt(cx - d)}" cy="${fmt(cy + d)}" r="${fmt(d)}" fill="${col}" fill-opacity=".22" stroke="${col}" stroke-width="${fmt(Math.max(0.5, w * 0.5))}"/><circle cx="${fmt(cx + d)}" cy="${fmt(cy + d)}" r="${fmt(d)}" fill="${col}" fill-opacity=".22" stroke="${col}" stroke-width="${fmt(Math.max(0.5, w * 0.5))}"/>`;
      }
      if (kind === "crosshair") {
        const rr = r * 0.95;
        return `<circle cx="${px}" cy="${py}" r="${fmt(rr)}" fill="none" stroke="${col}" stroke-width="${fmt(Math.max(0.55, w * 0.55))}"/><path d="M${fmt(cx - rr * 1.45)} ${py}H${fmt(cx + rr * 1.45)}M${px} ${fmt(cy - rr * 1.45)}V${fmt(cy + rr * 1.45)}" stroke="${col}" stroke-width="${fmt(Math.max(0.5, w * 0.5))}"/>`;
      }
      if (kind === "rivet") {
        return `<circle cx="${px}" cy="${py}" r="${fmt(r * 0.95)}" fill="none" stroke="${col}" stroke-width="${fmt(Math.max(0.6, w * 0.6))}"/><circle cx="${px}" cy="${py}" r="${fmt(r * 0.35)}" fill="${col}" stroke="none"/>`;
      }
      if (kind === "spark") {
        const s = r * 1.25;
        return `<path d="M${px} ${fmt(cy - s)}L${fmt(cx + s * 0.28)} ${fmt(cy - s * 0.28)}L${fmt(cx + s)} ${py}L${fmt(cx + s * 0.28)} ${fmt(cy + s * 0.28)}L${px} ${fmt(cy + s)}L${fmt(cx - s * 0.28)} ${fmt(cy + s * 0.28)}L${fmt(cx - s)} ${py}L${fmt(cx - s * 0.28)} ${fmt(cy - s * 0.28)}Z" fill="${col}" stroke="none"/>`;
      }
      return "";
    }).join("");
  }
  function scallopPath(ins, CW2, CH) {
    const bw = CW2 - 2 * ins;
    const bh = CH - 2 * ins;
    const stepX = bw / Math.max(8, Math.round(bw / 7));
    const stepY = bh / Math.max(10, Math.round(bh / 7));
    const rx = stepX / 2;
    const ry = stepY / 2;
    const nx = Math.round(bw / stepX);
    const ny = Math.round(bh / stepY);
    let d = `M${fmt(ins)} ${fmt(ins)}`;
    for (let k = 0; k < nx; k++) d += `A${fmt(rx)} ${fmt(rx)} 0 0 1 ${fmt(ins + (k + 1) * stepX)} ${fmt(ins)}`;
    for (let k = 0; k < ny; k++) d += `A${fmt(ry)} ${fmt(ry)} 0 0 1 ${fmt(CW2 - ins)} ${fmt(ins + (k + 1) * stepY)}`;
    for (let k = 0; k < nx; k++) d += `A${fmt(rx)} ${fmt(rx)} 0 0 1 ${fmt(CW2 - ins - (k + 1) * stepX)} ${fmt(CH - ins)}`;
    for (let k = 0; k < ny; k++) d += `A${fmt(ry)} ${fmt(ry)} 0 0 1 ${fmt(ins)} ${fmt(CH - ins - (k + 1) * stepY)}`;
    return `${d}Z`;
  }
  function filmStripMarkup(ins, w, CW2, CH, col) {
    const railW = Math.min(5.2, 3.4 + w * 0.55);
    const holeW = Math.max(1.4, railW * 0.48);
    const holeXOff = (railW - holeW) / 2;
    const top = ins, bottom = CH - ins;
    const span = bottom - top - 6;
    const pitch = 7.4;
    const count = Math.max(4, Math.floor(span / pitch));
    const startY = top + (bottom - top - (count - 1) * pitch - 3.6) / 2;
    const holeH = 3.6;
    const rail = (x) => {
      let d = `M${fmt(x)} ${fmt(top)}H${fmt(x + railW)}V${fmt(bottom)}H${fmt(x)}Z`;
      for (let k = 0; k < count; k++) {
        const hy = startY + k * pitch;
        const hx = x + holeXOff;
        d += ` M${fmt(hx)} ${fmt(hy)}H${fmt(hx + holeW)}V${fmt(hy + holeH)}H${fmt(hx)}Z`;
      }
      return `<path d="${d}" fill="${col}" fill-rule="evenodd" stroke="none" opacity=".88"/>`;
    };
    const ruleW = fmt(Math.max(0.55, w * 0.65));
    const rules = `<path d="M${fmt(ins + railW)} ${fmt(ins)}H${fmt(CW2 - ins - railW)}M${fmt(ins + railW)} ${fmt(CH - ins)}H${fmt(CW2 - ins - railW)}" stroke="${col}" stroke-width="${ruleW}" opacity=".72"/>`;
    return rail(ins) + rail(CW2 - ins - railW) + rules;
  }
  function grungePaths(ins, CW2, CH, w, seed) {
    const rnd = (k) => {
      const v = Math.sin((seed + 1) * 91.7 + k * 217.3) * 43758.5453;
      return v - Math.floor(v);
    };
    const segs = 16;
    const pts = [];
    const x1 = ins, y1 = ins, x2 = CW2 - ins, y2 = CH - ins;
    for (let k = 0; k < segs; k++) pts.push([x1 + (x2 - x1) * (k / segs), y1 + (rnd(k) - 0.5) * 1.1]);
    for (let k = 0; k < segs; k++) pts.push([x2 + (rnd(20 + k) - 0.5) * 1.1, y1 + (y2 - y1) * (k / segs)]);
    for (let k = 0; k < segs; k++) pts.push([x2 - (x2 - x1) * (k / segs), y2 + (rnd(40 + k) - 0.5) * 1.1]);
    for (let k = 0; k < segs; k++) pts.push([x1 + (rnd(60 + k) - 0.5) * 1.1, y2 - (y2 - y1) * (k / segs)]);
    const mainD = "M" + pts.map((p) => `${fmt(p[0])} ${fmt(p[1])}`).join("L") + "Z";
    const innerD = `M${fmt(x1 + 1.4)} ${fmt(y1 + 1.2)}H${fmt(x2 - 1.4)}V${fmt(y2 - 1.2)}H${fmt(x1 + 1.4)}Z`;
    return `<path d="${mainD}" stroke-width="${fmt(w)}" stroke-linejoin="round"/><path d="${innerD}" stroke-width="${fmt(Math.max(0.55, w * 0.4))}" stroke-dasharray="14 5 7 4" opacity=".65"/>`;
  }
  function latticeKnotMarkup(ins, w, CW2, CH, col, da) {
    const sc = Math.min(1, Math.min(CW2, CH) / 100);
    const swMain = fmt(Math.max(0.65, w * 0.95));
    const swWeb = fmt(Math.max(0.55, w * 0.72));
    const swRail = fmt(Math.max(0.5, w * 0.65));
    const arm = 24 * sc;
    const rScroll = 2.1 * sc;
    const rDot = Math.max(0.55, 0.85 * sc);
    let out = "";
    const midStartX = ins + arm + 2.8 * sc;
    const midEndX = CW2 - ins - arm - 2.8 * sc;
    const midStartY = ins + arm + 2.8 * sc;
    const midEndY = CH - ins - arm - 2.8 * sc;
    if (midEndX > midStartX) {
      out += `<path d="M${fmt(midStartX)} ${fmt(ins)}H${fmt(midEndX)}M${fmt(midStartX)} ${fmt(CH - ins)}H${fmt(midEndX)}" stroke-width="${swRail}" opacity=".85"${da}/>`;
    }
    if (midEndY > midStartY) {
      out += `<path d="M${fmt(ins)} ${fmt(midStartY)}V${fmt(midEndY)}M${fmt(CW2 - ins)} ${fmt(midStartY)}V${fmt(midEndY)}" stroke-width="${swRail}" opacity=".85"${da}/>`;
    }
    [[ins, ins, 1, 1], [CW2 - ins, ins, -1, 1], [ins, CH - ins, 1, -1], [CW2 - ins, CH - ins, -1, -1]].forEach(([bx, by, dx, dy]) => {
      const p = (u, v) => `${fmt(bx + dx * u * sc)} ${fmt(by + dy * v * sc)}`;
      out += `<path d="M${p(0, 24)}V${p(0, 0).split(" ")[1]}H${p(24, 0).split(" ")[0]}" stroke-width="${swMain}" stroke-linecap="round"${da}/>`;
      out += `<path d="M${fmt(bx + dx * (arm - 0.5 * sc))} ${fmt(by - dy * rScroll)}A${fmt(rScroll)} ${fmt(rScroll)} 0 1 ${dx * dy > 0 ? 1 : 0} ${fmt(bx + dx * (arm - 0.5 * sc))} ${fmt(by + dy * rScroll)}" stroke-width="${swWeb}" stroke-linecap="round"/>`;
      out += `<circle cx="${p(23.5, 0).split(" ")[0]}" cy="${by}" r="${fmt(rDot)}" fill="${col}" stroke="none"/>`;
      out += `<path d="M${fmt(bx - dx * rScroll)} ${fmt(by + dy * (arm - 0.5 * sc))}A${fmt(rScroll)} ${fmt(rScroll)} 0 1 ${dx * dy > 0 ? 0 : 1} ${fmt(bx + dx * rScroll)} ${fmt(by + dy * (arm - 0.5 * sc))}" stroke-width="${swWeb}" stroke-linecap="round"/>`;
      out += `<circle cx="${bx}" cy="${p(0, 23.5).split(" ")[1]}" r="${fmt(rDot)}" fill="${col}" stroke="none"/>`;
      out += `<path d="M${p(0, 11.2)}H${fmt(bx + dx * 11.2 * sc)}V${by}M${p(3.2, 0)}V${fmt(by + dy * 8.6 * sc)}H${fmt(bx + dx * 8.6 * sc)}V${fmt(by + dy * 3.2 * sc)}H${bx}M${p(5.9, 0)}V${fmt(by + dy * 11.2 * sc)}M${p(0, 5.9)}H${fmt(bx + dx * 11.2 * sc)}M${p(8.6, 0)}V${fmt(by + dy * 11.2 * sc)}M${p(0, 8.6)}H${fmt(bx + dx * 11.2 * sc)}" stroke-width="${swWeb}" stroke-linecap="square"/>`;
      out += `<path d="M${p(13.2, 3.6)}H${fmt(bx + dx * 18.5 * sc)}L${p(13.2, 8.9)}Z M${p(3.6, 13.2)}V${fmt(by + dy * 18.5 * sc)}L${p(8.9, 13.2)}Z" stroke-width="${fmt(Math.max(0.45, w * 0.6))}" stroke-linejoin="round" opacity=".88"/>`;
    });
    return out;
  }
  function keyFretMarkup(ins, w, CW2, CH, col, da) {
    const sc = Math.min(1, Math.min(CW2, CH) / 100);
    const bw = CW2 - 2 * ins;
    const bh = CH - 2 * ins;
    const innerIns = ins + 2 * sc;
    const swOuter = fmt(w);
    const swInner = fmt(Math.max(0.5, w * 0.55));
    const swFret = fmt(Math.max(0.55, w * 0.78));
    let out = `<rect x="${fmt(ins)}" y="${fmt(ins)}" width="${fmt(bw)}" height="${fmt(bh)}" stroke-width="${swOuter}"${da}/>`;
    out += `<rect x="${fmt(innerIns)}" y="${fmt(innerIns)}" width="${fmt(CW2 - 2 * innerIns)}" height="${fmt(CH - 2 * innerIns)}" stroke-width="${swInner}" opacity=".72"${da}/>`;
    const cornerIn = ins + 3.8 * sc;
    [[cornerIn, cornerIn, 1, 1], [CW2 - cornerIn, cornerIn, -1, 1], [cornerIn, CH - cornerIn, 1, -1], [CW2 - cornerIn, CH - cornerIn, -1, -1]].forEach(([bx, by, dx, dy]) => {
      const x = (u) => fmt(bx + dx * u * sc);
      const y = (v) => fmt(by + dy * v * sc);
      out += `<path d="M${x(0)} ${y(15.5)}V${by}H${x(18.5)}V${y(5.5)}H${x(14)}V${y(2.8)}H${x(16.3)}" stroke-width="${swFret}" stroke-linecap="square" stroke-linejoin="miter"/>`;
      out += `<path d="M${x(5.8)} ${y(0)}V${y(10.8)}H${x(2.6)}V${y(15.5)}H${x(7.4)}V${y(12.6)}H${x(4.9)}" stroke-width="${swFret}" stroke-linecap="square" stroke-linejoin="miter"/>`;
      out += `<path d="M${x(9.2)} ${y(0)}V${y(6.2)}H${x(11.8)}V${y(2.8)}H${x(9.2)}" stroke-width="${fmt(Math.max(0.45, w * 0.65))}" stroke-linecap="square" opacity=".88"/>`;
    });
    return out;
  }
  function decoFanMarkup(ins, w, CW2, CH, da) {
    const sc = Math.min(1, Math.min(CW2, CH) / 100);
    const inner = ins + 2.4 * sc;
    let out = `<rect x="${fmt(ins)}" y="${fmt(ins)}" width="${fmt(CW2 - 2 * ins)}" height="${fmt(CH - 2 * ins)}" stroke-width="${fmt(w)}"${da}/>`;
    out += `<rect x="${fmt(inner)}" y="${fmt(inner)}" width="${fmt(CW2 - 2 * inner)}" height="${fmt(CH - 2 * inner)}" stroke-width="${fmt(Math.max(0.5, w * 0.55))}" opacity=".75"${da}/>`;
    const r = 13.5 * sc;
    const rMid = 9.2 * sc;
    [[inner, inner, 1, 1], [CW2 - inner, inner, -1, 1], [inner, CH - inner, 1, -1], [CW2 - inner, CH - inner, -1, -1]].forEach(([bx, by, dx, dy]) => {
      const swFan = fmt(Math.max(0.5, w * 0.65));
      out += `<path d="M${fmt(bx + dx * r)} ${fmt(by)}A${fmt(r)} ${fmt(r)} 0 0 ${dx * dy > 0 ? 1 : 0} ${fmt(bx)} ${fmt(by + dy * r)}" stroke-width="${swFan}"/>`;
      out += `<path d="M${fmt(bx + dx * rMid)} ${fmt(by)}A${fmt(rMid)} ${fmt(rMid)} 0 0 ${dx * dy > 0 ? 1 : 0} ${fmt(bx)} ${fmt(by + dy * rMid)}" stroke-width="${fmt(Math.max(0.45, w * 0.5))}" opacity=".8"/>`;
      out += `<path d="M${fmt(bx)} ${fmt(by)}L${fmt(bx + dx * r * 0.92)} ${fmt(by + dy * r * 0.38)}M${fmt(bx)} ${fmt(by)}L${fmt(bx + dx * r * 0.71)} ${fmt(by + dy * r * 0.71)}M${fmt(bx)} ${fmt(by)}L${fmt(bx + dx * r * 0.38)} ${fmt(by + dy * r * 0.92)}" stroke-width="${fmt(Math.max(0.45, w * 0.48))}" opacity=".82"/>`;
    });
    return out;
  }
  function marqueeBulbsMarkup(ins, w, CW2, CH, col, corner, cr) {
    const bw = CW2 - 2 * ins;
    const bh = CH - 2 * ins;
    const inner = ins + 3.2;
    let out = boxShape(ins, ins, bw, bh, corner, cr, ` stroke-width="${fmt(Math.max(0.6, w * 0.7))}" opacity=".78"`);
    out += boxShape(inner, inner, CW2 - 2 * inner, CH - 2 * inner, corner, Math.max(0, cr - 2.6), ` stroke-width="${fmt(Math.max(0.55, w * 0.65))}"`);
    const track = ins + 1.6;
    const br = fmt(Math.max(0.65, w * 0.72));
    const nx = Math.max(8, Math.round((CW2 - 2 * track) / 10));
    const ny = Math.max(10, Math.round((CH - 2 * track) / 10));
    for (let i = 0; i <= nx; i++) {
      const px = fmt(track + (CW2 - 2 * track) * i / nx);
      out += `<circle cx="${px}" cy="${fmt(track)}" r="${br}" fill="${col}" stroke="none"/>`;
      out += `<circle cx="${px}" cy="${fmt(CH - track)}" r="${br}" fill="${col}" stroke="none"/>`;
    }
    for (let j = 1; j < ny; j++) {
      const py = fmt(track + (CH - 2 * track) * j / ny);
      out += `<circle cx="${fmt(track)}" cy="${py}" r="${br}" fill="${col}" stroke="none"/>`;
      out += `<circle cx="${fmt(CW2 - track)}" cy="${py}" r="${br}" fill="${col}" stroke="none"/>`;
    }
    return out;
  }
  function circuitTraceMarkup(ins, w, CW2, CH, col, da) {
    const bw = CW2 - 2 * ins;
    const bh = CH - 2 * ins;
    const ch = 9.5;
    const bus = ins + 3;
    let out = boxShape(ins, ins, bw, bh, "chamfered", ch, ` stroke-width="${fmt(w)}"${da}`);
    out += boxShape(bus, bus, CW2 - 2 * bus, CH - 2 * bus, "chamfered", Math.max(3, ch - 2.5), ` stroke-width="${fmt(Math.max(0.45, w * 0.5))}" opacity=".68"${da}`);
    const pr = fmt(Math.max(0.85, w * 0.8));
    [[ins + ch, ins, 1, 1], [CW2 - ins - ch, ins, -1, 1], [ins + ch, CH - ins, 1, -1], [CW2 - ins - ch, CH - ins, -1, -1]].forEach(([px, py, dx, dy]) => {
      out += `<circle cx="${fmt(px)}" cy="${fmt(py)}" r="${pr}" fill="${col}" stroke="none"/>`;
      out += `<path d="M${fmt(px + dx * 6)} ${fmt(py)}L${fmt(px + dx * 9.5)} ${fmt(py + dy * 5.2)}H${fmt(px + dx * 18)}" stroke-width="${fmt(Math.max(0.55, w * 0.6))}"/>`;
      out += `<circle cx="${fmt(px + dx * 18)}" cy="${fmt(py + dy * 5.2)}" r="${pr}" fill="none" stroke="${col}" stroke-width="${fmt(Math.max(0.55, w * 0.6))}"/>`;
    });
    return out;
  }
  function crossTackMarkup(ins, w, CW2, CH, corner, cr) {
    const bw = CW2 - 2 * ins;
    const bh = CH - 2 * ins;
    const inner = ins + 2.6;
    let out = boxShape(ins, ins, bw, bh, corner, cr, ` stroke-width="${fmt(w)}" stroke-dasharray="4.2 2.4"`);
    out += boxShape(inner, inner, CW2 - 2 * inner, CH - 2 * inner, corner, Math.max(0, cr - 2), ` stroke-width="${fmt(Math.max(0.5, w * 0.55))}" opacity=".75"`);
    const d = 1.9;
    const sw = fmt(Math.max(0.65, w * 0.72));
    [[ins + 2.6, ins + 2.6], [CW2 - ins - 2.6, ins + 2.6], [ins + 2.6, CH - ins - 2.6], [CW2 - ins - 2.6, CH - ins - 2.6], [CW2 / 2, ins], [CW2 / 2, CH - ins], [ins, CH / 2], [CW2 - ins, CH / 2]].forEach(([tx, ty]) => {
      out += `<path d="M${fmt(tx - d)} ${fmt(ty - d)}L${fmt(tx + d)} ${fmt(ty + d)}M${fmt(tx + d)} ${fmt(ty - d)}L${fmt(tx - d)} ${fmt(ty + d)}" stroke-width="${sw}" stroke-linecap="round"/>`;
    });
    return out;
  }
  function museumBevelMarkup(ins, w, CW2, CH, lg, corner, cr, da) {
    const step1 = ins;
    const step2 = ins + lg;
    let out = boxShape(step1, step1, CW2 - 2 * step1, CH - 2 * step1, corner, cr, ` stroke-width="${fmt(w)}"${da}`);
    out += boxShape(step2, step2, CW2 - 2 * step2, CH - 2 * step2, corner, Math.max(0, cr - lg), ` stroke-width="${fmt(Math.max(0.55, w * 0.72))}" opacity=".85"${da}`);
    const swMitre = fmt(Math.max(0.5, w * 0.55));
    [[step1, step1, 1, 1], [CW2 - step1, step1, -1, 1], [step1, CH - step1, 1, -1], [CW2 - step1, CH - step1, -1, -1]].forEach(([bx, by, dx, dy]) => {
      out += `<path d="M${fmt(bx)} ${fmt(by)}L${fmt(bx + dx * lg)} ${fmt(by + dy * lg)}" stroke-width="${swMitre}" opacity=".78"/>`;
    });
    return out;
  }
  function sawtoothDeckleMarkup(ins, w, CW2, CH) {
    const x0 = ins, y0 = ins, x1 = CW2 - ins, y1 = CH - ins;
    const amp = 1.65;
    const nx = Math.max(14, Math.round((x1 - x0) / 4.2));
    const ny = Math.max(18, Math.round((y1 - y0) / 4.2));
    const pts = [];
    for (let i = 0; i <= nx; i++) {
      const px = x0 + (x1 - x0) * i / nx;
      const py = y0 + (i % 2 ? amp : 0);
      pts.push(`${i === 0 ? "M" : "L"}${fmt(px)} ${fmt(py)}`);
    }
    for (let j = 1; j <= ny; j++) {
      const px = x1 - (j % 2 ? amp : 0);
      const py = y0 + (y1 - y0) * j / ny;
      pts.push(`L${fmt(px)} ${fmt(py)}`);
    }
    for (let i = nx - 1; i >= 0; i--) {
      const px = x0 + (x1 - x0) * i / nx;
      const py = y1 - (i % 2 ? amp : 0);
      pts.push(`L${fmt(px)} ${fmt(py)}`);
    }
    for (let j = ny - 1; j >= 1; j--) {
      const px = x0 + (j % 2 ? amp : 0);
      const py = y0 + (y1 - y0) * j / ny;
      pts.push(`L${fmt(px)} ${fmt(py)}`);
    }
    const inner = ins + 2.8;
    return `<path d="${pts.join("")}Z" stroke-width="${fmt(w)}" stroke-linejoin="miter"/><rect x="${fmt(inner)}" y="${fmt(inner)}" width="${fmt(CW2 - 2 * inner)}" height="${fmt(CH - 2 * inner)}" stroke-width="${fmt(Math.max(0.45, w * 0.5))}" opacity=".68"/>`;
  }
  function inkFilterDef(id, seed, wear) {
    if (wear <= 0) return "";
    return `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="${seed}" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="r"/><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${seed + 8}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 3.4 0 0 0 -${(0.15 + wear / 100 * 1.1).toFixed(2)}" result="g"/><feComposite in="r" in2="g" operator="in"/></filter>`;
  }
  function glowFilterDef(id, glow) {
    if (glow <= 0) return "";
    const dev = Math.max(0.6, glow / 100 * 3).toFixed(2);
    return `<filter id="${id}" x="-18%" y="-18%" width="136%" height="136%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${dev}" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  }
  function holoGradientDef(id, baseHex, theme = {}) {
    const { h, s } = hexToHsl(baseHex);
    const sat = Math.max(0.72, s);
    const s0 = hslToHexString(h, sat, 0.58);
    const s1 = hslToHexString(h + 55, sat, 0.64);
    const s2 = mixHex(hslToHexString(h + 135, sat, 0.66), theme.hi || "#ffffff", 0.25);
    const s3 = hslToHexString(h + 220, sat, 0.6);
    const s4 = hslToHexString(h + 305, sat, 0.62);
    return `<linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${s0}"/><stop offset="25%" stop-color="${s1}"/><stop offset="50%" stop-color="${s2}"/><stop offset="75%" stop-color="${s3}"/><stop offset="100%" stop-color="${s4}"/></linearGradient>`;
  }
  function innerSpanOffset(styleId, lineGap) {
    if (styleId === 0 || styleId === 4 || styleId === 6 || styleId === 9 || styleId === 22) return lineGap;
    if (styleId === 5) return lineGap * 2;
    if (styleId === 10 || styleId === 19) return 4;
    if (styleId === 11) return 2.2;
    return 0;
  }
  function renderBorder({ index = 0, CW: CW2 = 170, CH = 239, accent = "#ff5a36", theme = {}, border, scope = "", seed = index + 21 }) {
    const b = border || resolveBorderConfig({ borderStyle: 0, borderWear: 35 }, null);
    const bs = b.style;
    const scopePrefix = scope ? `${scope}-` : "";
    const bdId = `bd${scopePrefix}${index}`;
    const glowId = `bgl${scopePrefix}${index}`;
    const gradId = `bgd${scopePrefix}${index}`;
    if (bs === 15) {
      return { defs: "", markup: "", isLegacy: false };
    }
    if (!scope && bs >= 0 && bs <= 4 && !hasBorderOverrides(b)) {
      const f = (n) => `<g${b.wear > 0 ? ` filter="url(#bd${index})"` : ""} fill="none" stroke="${accent}">${n}</g>`;
      let markup2;
      if (bs === 1) markup2 = f(`<rect x="3" y="3" width="${CW2 - 6}" height="${CH - 6}" stroke-width="2.6"/>`);
      else if (bs === 2) {
        let o = "";
        [[3, 3, 1, 1], [CW2 - 3, 3, -1, 1], [3, CH - 3, 1, -1], [CW2 - 3, CH - 3, -1, -1]].forEach(([bx, by, dx, dy]) => {
          o += `<path d="M${bx} ${by + dy * 22}V${by}H${bx + dx * 22}" stroke-width="2.2"/>`;
        });
        markup2 = f(o);
      } else if (bs === 3) markup2 = f(`<rect x="4" y="4" width="${CW2 - 8}" height="${CH - 8}" stroke-width="1.1" stroke-dasharray="4 2.5"/>`);
      else if (bs === 4) markup2 = f(`<rect x="2.5" y="2.5" width="${CW2 - 5}" height="${CH - 5}" rx="9" stroke-width="1.5"/><rect x="5.8" y="5.8" width="${CW2 - 11.6}" height="${CH - 11.6}" rx="6" stroke-width=".7" opacity=".8"/>`);
      else markup2 = f(`<rect x="2.5" y="2.5" width="${CW2 - 5}" height="${CH - 5}" stroke-width="1.5"/><rect x="5.8" y="5.8" width="${CW2 - 11.6}" height="${CH - 11.6}" stroke-width=".7" opacity=".8"/>`);
      return { defs: "", markup: markup2, isLegacy: true };
    }
    const col = resolveBorderColor(b.colorMode, b.color, accent, theme);
    const strokeCol = bs === 13 ? `url(#${gradId})` : col;
    const w = b.width;
    const ins = b.inset;
    const bw = CW2 - 2 * ins;
    const bh = CH - 2 * ins;
    const lg = b.lineGap;
    const da = dashAttributes(b.pattern, b.dash, b.gap);
    const corner = b.corner;
    const cr = b.cornerSize;
    const meta = getBorderStyleMeta(bs);
    const effectiveWear = b.wear;
    let defs = "";
    if (effectiveWear > 0) defs += inkFilterDef(bdId, seed, effectiveWear);
    if (b.glow > 0) defs += glowFilterDef(glowId, b.glow);
    if (bs === 13) defs += holoGradientDef(gradId, col, theme);
    let body = "";
    if (bs === 0 || bs === 4) {
      const innerIns = ins + lg;
      const innerW = Math.max(0.45, w * (0.7 / 1.5));
      const innerCr = Math.max(0, cr - lg);
      body += boxShape(ins, ins, bw, bh, corner, cr, ` stroke-width="${fmt(w)}"${da}`);
      body += boxShape(innerIns, innerIns, CW2 - 2 * innerIns, CH - 2 * innerIns, corner, innerCr, ` stroke-width="${fmt(innerW)}" opacity=".8"${da}`);
    } else if (bs === 1 || bs === 3) {
      body += boxShape(ins, ins, bw, bh, corner, cr, ` stroke-width="${fmt(w)}"${da}`);
    } else if (bs === 2) {
      const arm = 22;
      [[ins, ins, 1, 1], [CW2 - ins, ins, -1, 1], [ins, CH - ins, 1, -1], [CW2 - ins, CH - ins, -1, -1]].forEach(([bx, by, dx, dy]) => {
        body += `<path d="M${fmt(bx)} ${fmt(by + dy * arm)}V${fmt(by)}H${fmt(bx + dx * arm)}" stroke-width="${fmt(w)}"${da}/>`;
      });
    } else if (bs === 5) {
      const w1 = Math.max(0.45, w * 0.75);
      const w2 = Math.max(0.45, w * 1.25);
      const w3 = Math.max(0.45, w * 0.5);
      [
        [ins, w1, 1],
        [ins + lg, w2, 1],
        [ins + lg * 2, w3, 0.75]
      ].forEach(([off, sw, op]) => {
        body += boxShape(off, off, CW2 - 2 * off, CH - 2 * off, corner, Math.max(0, cr - (off - ins)), ` stroke-width="${fmt(sw)}"${op < 1 ? ` opacity="${op}"` : ""}${da}`);
      });
    } else if (bs === 6) {
      const innerIns = ins + lg;
      const innerW = Math.max(0.5, w * 0.25);
      body += boxShape(ins, ins, bw, bh, corner, cr, ` stroke-width="${fmt(w)}"${da}`);
      body += boxShape(innerIns, innerIns, CW2 - 2 * innerIns, CH - 2 * innerIns, corner, Math.max(0, cr - lg), ` stroke-width="${fmt(innerW)}" opacity=".8"${da}`);
      const sq = Math.max(2.6, w * 1.2);
      const pad = corner === "rounded" || corner === "chamfered" ? Math.min(cr * 0.35, 3) : 0;
      [[ins + pad, ins + pad], [CW2 - ins - sq - pad, ins + pad], [ins + pad, CH - ins - sq - pad], [CW2 - ins - sq - pad, CH - ins - sq - pad]].forEach(([rx, ry]) => {
        body += `<rect x="${fmt(rx)}" y="${fmt(ry)}" width="${fmt(sq)}" height="${fmt(sq)}" fill="${col}" stroke="none"/>`;
      });
    } else if (bs === 7) {
      const hl = ins + 2.2;
      body += `<rect x="${fmt(hl)}" y="${fmt(hl)}" width="${fmt(CW2 - 2 * hl)}" height="${fmt(CH - 2 * hl)}" stroke-width="${fmt(Math.max(0.55, w * 0.5))}" opacity=".7"${da}/>`;
      [[ins, ins, 1, 1], [CW2 - ins, ins, -1, 1], [ins, CH - ins, 1, -1], [CW2 - ins, CH - ins, -1, -1]].forEach(([bx, by, dx, dy]) => {
        body += `<path d="M${fmt(bx)} ${fmt(by + dy * 20)}V${fmt(by)}H${fmt(bx + dx * 20)}" stroke-width="${fmt(w)}"${da}/>`;
        body += `<path d="M${fmt(bx + dx * 2.5)} ${fmt(by + dy * 13.5)}V${fmt(by + dy * 2.5)}H${fmt(bx + dx * 13.5)}" stroke-width="${fmt(Math.max(0.55, w * 0.65))}"/>`;
        body += `<path d="M${fmt(bx)} ${fmt(by + dy * 5.2)}L${fmt(bx + dx * 5.2)} ${fmt(by)}" stroke-width="${fmt(Math.max(0.55, w * 0.75))}"/>`;
      });
    } else if (bs === 8) {
      const hl = ins + 1.5;
      body += `<rect x="${fmt(hl)}" y="${fmt(hl)}" width="${fmt(CW2 - 2 * hl)}" height="${fmt(CH - 2 * hl)}" stroke-width="${fmt(Math.max(0.6, w * 0.65))}" opacity=".72"${da}/>`;
      [[ins, ins, 1, 1], [CW2 - ins, ins, -1, 1], [ins, CH - ins, 1, -1], [CW2 - ins, CH - ins, -1, -1]].forEach(([bx, by, dx, dy]) => {
        body += `<path d="M${fmt(bx)} ${fmt(by + dy * 4)}C${fmt(bx + dx * 5)} ${fmt(by)},${fmt(bx + dx * 11)} ${fmt(by + dy * 5)},${fmt(bx + dx * 17)} ${fmt(by + dy * 1.4)}C${fmt(bx + dx * 19.5)} ${fmt(by + dy * 0.4)},${fmt(bx + dx * 18.5)} ${fmt(by + dy * 4.4)},${fmt(bx + dx * 14.5)} ${fmt(by + dy * 4.2)}" stroke-width="${fmt(w)}" stroke-linecap="round"/>`;
        body += `<path d="M${fmt(bx + dx * 4)} ${fmt(by)}C${fmt(bx)} ${fmt(by + dy * 5)},${fmt(bx + dx * 5)} ${fmt(by + dy * 11)},${fmt(bx + dx * 1.4)} ${fmt(by + dy * 17)}C${fmt(bx + dx * 0.4)} ${fmt(by + dy * 19.5)},${fmt(bx + dx * 4.4)} ${fmt(by + dy * 18.5)},${fmt(bx + dx * 4.2)} ${fmt(by + dy * 14.5)}" stroke-width="${fmt(w)}" stroke-linecap="round"/>`;
        body += `<circle cx="${fmt(bx + dx * 2.2)}" cy="${fmt(by + dy * 2.2)}" r="${fmt(Math.max(0.7, w * 0.75))}" fill="${col}" stroke="none"/>`;
      });
    } else if (bs === 9) {
      const stitchDa = ` stroke-dasharray="3.2 2.2" stroke-linecap="round"`;
      body += boxShape(ins, ins, bw, bh, corner, cr, ` stroke-width="${fmt(w)}"${stitchDa}`);
      const innerIns = ins + lg;
      body += boxShape(innerIns, innerIns, CW2 - 2 * innerIns, CH - 2 * innerIns, corner, Math.max(0, cr - lg), ` stroke-width="${fmt(Math.max(0.5, w * 0.55))}" opacity=".55"${stitchDa}`);
    } else if (bs === 10) {
      body += filmStripMarkup(ins, w, CW2, CH, col);
    } else if (bs === 11) {
      body += `<path d="${scallopPath(ins, CW2, CH)}" stroke-width="${fmt(w)}" stroke-linejoin="round"/>`;
    } else if (bs === 12) {
      body += grungePaths(ins, CW2, CH, w, seed);
    } else if (bs === 13) {
      const innerIns = ins + 2.8;
      body += boxShape(ins, ins, bw, bh, corner, cr, ` stroke-width="${fmt(w)}"${da}`);
      body += boxShape(innerIns, innerIns, CW2 - 2 * innerIns, CH - 2 * innerIns, corner, Math.max(0, cr - 2.8), ` stroke-width="${fmt(Math.max(0.5, w * 0.35))}" opacity=".68"${da}`);
    } else if (bs === 14) {
      const coreCol = mixHex(col, "#ffffff", 0.65);
      body += boxShape(ins, ins, bw, bh, corner, cr, ` stroke-width="${fmt(w * 1.35)}"${da}`);
      body += boxShape(ins, ins, bw, bh, corner, cr, ` stroke="${coreCol}" stroke-width="${fmt(Math.max(0.6, w * 0.48))}"${da}`);
    } else if (bs === 16) {
      body += latticeKnotMarkup(ins, w, CW2, CH, col, da);
    } else if (bs === 17) {
      body += keyFretMarkup(ins, w, CW2, CH, col, da);
    } else if (bs === 18) {
      body += decoFanMarkup(ins, w, CW2, CH, da);
    } else if (bs === 19) {
      body += marqueeBulbsMarkup(ins, w, CW2, CH, col, corner, cr);
    } else if (bs === 20) {
      body += circuitTraceMarkup(ins, w, CW2, CH, col, da);
    } else if (bs === 21) {
      body += crossTackMarkup(ins, w, CW2, CH, corner, cr);
    } else if (bs === 22) {
      body += museumBevelMarkup(ins, w, CW2, CH, lg, corner, cr, da);
    } else if (bs === 23) {
      body += sawtoothDeckleMarkup(ins, w, CW2, CH);
    }
    if (b.inner && meta.supports.inner) {
      const span = innerSpanOffset(bs, lg);
      const iIns = Math.min(13.5, ins + span + b.innerGap);
      const iCol = resolveBorderColor(b.innerColorMode, b.innerColor, accent, theme);
      const iCorner = meta.supports.corner ? corner : "square";
      const iCr = Math.max(0, cr - (iIns - ins));
      body += boxShape(iIns, iIns, CW2 - 2 * iIns, CH - 2 * iIns, iCorner, iCr, ` stroke="${iCol}" stroke-width="${fmt(b.innerWidth)}"`);
    }
    if (b.ornament !== "none" && meta.supports.ornament) {
      body += renderOrnaments(b.ornament, b.ornamentSize, ins, CW2, CH, col, w, corner, cr);
    }
    const opacityAttr = b.opacity < 100 ? ` opacity="${(b.opacity / 100).toFixed(2)}"` : "";
    const wearFilter = effectiveWear > 0 ? ` filter="url(#${bdId})"` : "";
    const glowFilter = b.glow > 0 ? ` filter="url(#${glowId})"` : "";
    let innerGroup = `<g${wearFilter} fill="none" stroke="${strokeCol}">${body}</g>`;
    if (glowFilter) {
      innerGroup = `<g${glowFilter}>${innerGroup}</g>`;
    }
    const markup = opacityAttr ? `<g${opacityAttr}>${innerGroup}</g>` : innerGroup;
    return { defs, markup, isLegacy: false };
  }

  // js/corners.mjs
  var CORNER_HARDWARE_OPTIONS = [
    { id: "none", name: "None (Clean corners)" },
    { id: "bolts", name: "Bolts" },
    { id: "pins", name: "Push pins" },
    { id: "staples", name: "Corner staples" },
    { id: "rivets", name: "Eyelet rivets" },
    { id: "photo_corners", name: "Album corner tabs" },
    { id: "hex_nuts", name: "Hex fasteners" },
    { id: "wax_drops", name: "Wax seal drops" }
  ];
  var VALID_HARDWARE = new Set(CORNER_HARDWARE_OPTIONS.map((o) => o.id));
  function normalizeCornerHardware(value, fallback = "bolts") {
    const clean = String(value ?? "").trim().toLowerCase();
    return VALID_HARDWARE.has(clean) ? clean : fallback;
  }
  function renderCornerHardware({
    style = "bolts",
    index = 0,
    CW: CW2 = 170,
    CH = 239,
    accent = "#ff5a36",
    theme = {}
  }) {
    const kind = normalizeCornerHardware(style, "bolts");
    if (kind === "none") return "";
    const i = index;
    const mt = theme.mt || "#a39a88";
    const hi = theme.hi || "#f6efe0";
    const dk = theme.dk || "#2a2723";
    const corners = [[9, 9], [CW2 - 9, 9], [9, CH - 9], [CW2 - 9, CH - 9]];
    if (kind === "bolts") {
      let sc = "";
      corners.forEach(([bx, by], k) => {
        const ang = (i * 47 + k * 61) % 180, ph = (i + k) % 2;
        sc += `<g transform="translate(${bx} ${by})"><circle cx=".35" cy=".5" r="2.5" fill="#000" opacity=".3"/><circle r="2.5" fill="${mt}" stroke="${dk}" stroke-width=".35"/><circle r="1.9" fill="none" stroke="${hi}" stroke-width=".3" opacity=".7"/><circle cx="-.7" cy="-.8" r=".7" fill="${hi}" opacity=".55"/><g transform="rotate(${ang})" stroke="${dk}" stroke-width=".42" stroke-linecap="round"><path d="M-1.5 0H1.5"/>${ph ? '<path d="M0 -1.5V1.5"/>' : ""}</g></g>`;
      });
      return sc;
    }
    if (kind === "pins") {
      let out2 = "";
      corners.forEach(([bx, by], k) => {
        const dx = bx < CW2 / 2 ? 1.4 : -1.4;
        const dy = 1.6;
        const pinColor = k % 2 === 0 ? accent : mt;
        out2 += `<g transform="translate(${bx} ${by})"><circle cx="${dx}" cy="${dy}" r="2.5" fill="#000" opacity=".28"/><path d="M0 0L${(dx * 1.1).toFixed(1)} ${(dy * 1.1).toFixed(1)}" stroke="#000" stroke-opacity=".35" stroke-width=".85" stroke-linecap="round"/><circle r="2.8" fill="${pinColor}" stroke="${dk}" stroke-width=".4"/><circle r="1.8" fill="${pinColor}" stroke="${hi}" stroke-width=".35" stroke-opacity=".55"/><circle cx="-.85" cy="-.85" r=".75" fill="#fff" opacity=".65"/></g>`;
      });
      return out2;
    }
    if (kind === "staples") {
      let out2 = "";
      const staplePos = [
        [10.5, 10.5, -42],
        [CW2 - 10.5, 10.5, 42],
        [10.5, CH - 10.5, 42],
        [CW2 - 10.5, CH - 10.5, -42]
      ];
      staplePos.forEach(([bx, by, rot]) => {
        out2 += `<g transform="translate(${bx} ${by}) rotate(${rot})"><circle cx="-4.8" cy="0" r=".55" fill="${dk}" opacity=".65"/><circle cx="4.8" cy="0" r=".55" fill="${dk}" opacity=".65"/><path d="M-4.8 .35H4.8" stroke="#000" stroke-opacity=".28" stroke-width="1.35" stroke-linecap="round"/><path d="M-4.8 0H4.8" stroke="${mt}" stroke-width="1.05" stroke-linecap="round"/><path d="M-4.4 -.2H4.4" stroke="${hi}" stroke-opacity=".78" stroke-width=".4" stroke-linecap="round"/></g>`;
      });
      return out2;
    }
    if (kind === "photo_corners") {
      let out2 = "";
      const tabSize = 11;
      const cornerPos = [
        [5, 5, 1, 1],
        [CW2 - 5, 5, -1, 1],
        [5, CH - 5, 1, -1],
        [CW2 - 5, CH - 5, -1, -1]
      ];
      cornerPos.forEach(([bx, by, dx, dy]) => {
        out2 += `<g transform="translate(${bx} ${by})"><path d="M0 0L${dx * tabSize} 0L0 ${dy * tabSize}Z" fill="${dk}" stroke="${mt}" stroke-width=".45"/><path d="M${dx * 2} ${dy * 2}L${dx * (tabSize - 2.6)} ${dy * 2}L${dx * 2} ${dy * (tabSize - 2.6)}Z" fill="none" stroke="${hi}" stroke-opacity=".55" stroke-width=".35"/></g>`;
      });
      return out2;
    }
    if (kind === "hex_nuts") {
      let out2 = "";
      corners.forEach(([bx, by], k) => {
        const rot = (i * 23 + k * 15) % 60;
        const pts = [0, 1, 2, 3, 4, 5].map((n) => {
          const a = Math.PI / 3 * n;
          return `${(Math.cos(a) * 2.85).toFixed(2)},${(Math.sin(a) * 2.85).toFixed(2)}`;
        }).join(" ");
        out2 += `<g transform="translate(${bx} ${by}) rotate(${rot})"><polygon points="${pts}" fill="${mt}" stroke="${dk}" stroke-width=".4"/><circle r="1.45" fill="${dk}" stroke="${hi}" stroke-opacity=".65" stroke-width=".3"/></g>`;
      });
      return out2;
    }
    if (kind === "wax_drops") {
      let out2 = "";
      corners.forEach(([bx, by], k) => {
        const c = k % 2 === 0 ? accent : dk;
        out2 += `<g transform="translate(${bx} ${by})"><circle cx=".4" cy=".55" r="3.1" fill="#000" opacity=".28"/><path d="M-2.2-2.4C-.6-3.3 1.4-3.1 2.7-1.7C3.4-.2 3.1 1.9 1.6 2.9C-.2 3.6-2.4 2.9-3.1 1.2C-3.4-.5-3-1.8-2.2-2.4Z" fill="${c}" stroke="${dk}" stroke-width=".35"/><circle r="1.75" fill="none" stroke="${hi}" stroke-opacity=".55" stroke-width=".45"/></g>`;
      });
      return out2;
    }
    let out = "";
    corners.forEach(([bx, by]) => {
      out += `<g transform="translate(${bx} ${by})"><circle cx=".3" cy=".45" r="3.1" fill="#000" opacity=".25"/><circle r="3.1" fill="${mt}" stroke="${dk}" stroke-width=".4"/><circle r="2.2" fill="none" stroke="${hi}" stroke-width=".35" opacity=".75"/><circle r="1.2" fill="#fff" stroke="${dk}" stroke-width=".45"/></g>`;
    });
    return out;
  }

  // js/fonts.js
  var FONTCSS = "@font-face{font-family:'Montserrat';font-weight:500;font-style:normal;font-display:block;src:url(data:font/woff2;base64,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) format('woff2')}@font-face{font-family:'Montserrat';font-weight:700;font-style:normal;font-display:block;src:url(data:font/woff2;base64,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) format('woff2')}@font-face{font-family:'Montserrat';font-weight:800;font-style:normal;font-display:block;src:url(data:font/woff2;base64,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) format('woff2')}@font-face{font-family:'Pirata One';font-weight:400;font-style:normal;font-display:block;src:url(data:font/woff2;base64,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) format('woff2')}@font-face{font-family:'Playfair Display';font-weight:900;font-style:normal;font-display:block;src:url(data:font/woff2;base64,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) format('woff2')}@font-face{font-family:'Bebas Neue';font-weight:400;font-style:normal;font-display:block;src:url(data:font/woff2;base64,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) format('woff2')}@font-face{font-family:'Special Elite';font-weight:400;font-style:normal;font-display:block;src:url(data:font/woff2;base64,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) format('woff2')}";

  // js/image-utils.js
  var hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
  function hslToHex(p) {
    if (p?.accent && /^#[\da-f]{6}$/i.test(String(p.accent).trim())) {
      return String(p.accent).trim().toLowerCase();
    }
    const c = document.createElement("canvas").getContext("2d");
    c.fillStyle = hsl(p.h ?? 35, p.s ?? 0.75, 0.52);
    return c.fillStyle;
  }
  function hexToHS(hex) {
    let clean = String(hex || "").trim();
    if (/^#[\da-f]{3}$/i.test(clean)) {
      const [, rr, gg, bb] = clean;
      clean = `#${rr}${rr}${gg}${gg}${bb}${bb}`;
    }
    if (!/^#[\da-f]{6}$/i.test(clean)) return { h: 35, s: 0.75 };
    clean = clean.toLowerCase();
    const r = parseInt(clean.slice(1, 3), 16) / 255;
    const g = parseInt(clean.slice(3, 5), 16) / 255;
    const b = parseInt(clean.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn, l = (mx + mn) / 2;
    if (!df) return { h: 0, s: 0, accent: clean };
    const h = mx === r ? (g - b) / df % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4;
    const denom = 1 - Math.abs(2 * l - 1) || 1;
    return {
      h: (h * 60 + 360) % 360,
      s: Math.max(0, Math.min(1, df / denom)),
      accent: clean
    };
  }
  function sampleImageColor(img) {
    const c = document.createElement("canvas");
    c.width = c.height = 24;
    const x = c.getContext("2d");
    x.drawImage(img, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data;
    let sx = 0, sy = 0, sw = 0, ss = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, df = mx - mn;
      if (!df) continue;
      const s = df / (1 - Math.abs(2 * l - 1) || 1);
      let h = mx === r ? (g - b) / df % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4;
      h *= 60 * Math.PI / 180;
      const w = s * (1 - Math.abs(2 * l - 1)) * df;
      sx += Math.cos(h) * w;
      sy += Math.sin(h) * w;
      sw += w;
      ss += s * w;
    }
    if (sw < 0.5) return { h: 35, s: 0.35 };
    return {
      h: (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360,
      s: Math.min(0.9, Math.max(0.55, ss / sw))
    };
  }
  function compressImageToCardData(im, imgUrl = "", corsLimited = false) {
    const m = Math.min(1, 900 / Math.max(im.width || 1, im.height || 1));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round((im.width || 1) * m));
    c.height = Math.max(1, Math.round((im.height || 1) * m));
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const color = sampleImageColor(im);
    return {
      img: c.toDataURL("image/jpeg", 0.9),
      imgUrl,
      iw: c.width,
      ih: c.height,
      zm: 1,
      px: 0,
      py: 0,
      corsLimited,
      ...color
    };
  }
  function decodeImageUrl(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onerror = () => reject(new Error("Image could not be decoded."));
      im.onload = () => resolve(im);
      im.src = src;
    });
  }
  async function fetchServerCachedImageMap(urls = [], fetchImpl = (...args) => fetch(...args)) {
    const cleanUrls = [...new Set(
      (Array.isArray(urls) ? urls : []).map((u) => String(u || "").trim()).filter((u) => /^https?:\/\//i.test(u))
    )];
    const cached = /* @__PURE__ */ new Map();
    const errors = /* @__PURE__ */ new Map();
    if (!cleanUrls.length || typeof window === "undefined" || !/^https?:$/i.test(window.location?.protocol || "")) {
      return { cached, errors, available: false };
    }
    try {
      const resp = await fetchImpl("./api/image-cache", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: cleanUrls })
      });
      if (!resp.ok) return { cached, errors, available: false };
      const payload = await resp.json();
      if (!Array.isArray(payload?.items)) return { cached, errors, available: false };
      await Promise.all(payload.items.map(async (item) => {
        const url = typeof item?.url === "string" ? item.url : "";
        if (!url) return;
        if (typeof item.dataUrl === "string" && /^data:image\//i.test(item.dataUrl)) {
          try {
            const im = await decodeImageUrl(item.dataUrl);
            cached.set(url, compressImageToCardData(im, url, false));
            return;
          } catch {
            errors.set(url, "Cached image could not be decoded.");
            return;
          }
        }
        if (item.error) errors.set(url, String(item.error));
      }));
      return { cached, errors, available: true };
    } catch {
      return { cached, errors, available: false };
    }
  }
  function processImageUrl(rawUrl) {
    return new Promise((resolve, reject) => {
      const url = String(rawUrl || "").trim();
      if (!/^https?:\/\//i.test(url)) {
        return reject(new Error("Enter a valid http:// or https:// image URL."));
      }
      const corsImg = new Image();
      corsImg.crossOrigin = "anonymous";
      corsImg.onload = () => {
        try {
          resolve(compressImageToCardData(corsImg, url, false));
        } catch {
          tryServerCacheThenDirect();
        }
      };
      corsImg.onerror = () => tryServerCacheThenDirect();
      corsImg.src = url;
      async function tryServerCacheThenDirect() {
        const { cached } = await fetchServerCachedImageMap([url]);
        if (cached.has(url)) {
          resolve(cached.get(url));
          return;
        }
        fallbackDirectLoad();
      }
      function fallbackDirectLoad() {
        const plainImg = new Image();
        plainImg.referrerPolicy = "no-referrer";
        plainImg.onload = () => {
          resolve({
            img: url,
            imgUrl: url,
            iw: plainImg.naturalWidth || 600,
            ih: plainImg.naturalHeight || 600,
            zm: 1,
            px: 0,
            py: 0,
            corsLimited: true
          });
        };
        plainImg.onerror = () => {
          reject(new Error("Could not load image from that URL. Check that it links directly to an image."));
        };
        plainImg.src = url;
      }
    });
  }

  // js/themes.js
  var BUILTIN_THEMES = {
    cream: { grp: "Light", cat: "Light · Classic & Paper", n: "Cream", bg: "#f2eadb", ink: "#1b1a19", mute: "#3a3733", ph: "#ddd2bd", frame: "#222", tape: "#d8b46b", te: "#b8935a", mt: "#a39a88", hi: "#f6efe0", dk: "#2a2723" },
    kraft: { grp: "Light", cat: "Light · Classic & Paper", n: "Kraft paper", bg: "#c9a56b", ink: "#2b1a0a", mute: "#4a3519", ph: "#b48f55", frame: "#2b1a0a", tape: "#f2ead3", te: "#cfc4a0", mt: "#6b5a3d", hi: "#e6d3a8", dk: "#25180a", l: 0.3, bt: "#fff", bs: 1, tt: 2 },
    news: { grp: "Light", cat: "Light · Classic & Paper", n: "Newspaper", bg: "#e8e1ce", ink: "#161512", mute: "#38352c", ph: "#d4ccb4", frame: "#161512", tape: "#cbc3a4", te: "#9d956f", mt: "#8f8a7c", hi: "#e9e4d4", dk: "#161512", fixed: "#25231e", bt: "#e8e1ce", gray: 1, tf: "'Playfair Display',Georgia,serif", tw: 900, tk: 0.72, ts: 15, ht: 1, pf: 2, tc: 1 },
    sepia: { grp: "Light", cat: "Light · Classic & Paper", n: "Sepia", bg: "#dcc8a6", ink: "#3b2614", mute: "#5e4326", ph: "#c9b088", frame: "#3b2614", tape: "#efe3c6", te: "#c9b98f", mt: "#7a6240", hi: "#f0e2c0", dk: "#2a1a0c", fixed: "#6b3a1a", bt: "#f4e8cc", gray: 2, tt: 2, tc: 1 },
    zine: { grp: "Light", cat: "Light · Classic & Paper", n: "Photocopy zine", bg: "#fbfbf6", ink: "#000", mute: "#222", ph: "#e4e4de", frame: "#000", tape: "#cfcfc8", te: "#9a9a92", mt: "#9a9a9a", hi: "#fff", dk: "#000", fixed: "#111", bt: "#fff", bs: 1, pf: 2 },
    polaroid: { grp: "Light", cat: "Light · Classic & Paper", n: "Polaroid", polaroid: 1, bg: "#faf8f2", ink: "#1c1b1a", mute: "#5c5952", ph: "#262523", frame: "#d8d3c8", tape: "#f0e6c8", te: "#c7ba96", mt: "#a39a88", hi: "#ffffff", dk: "#22201d", fixed: "#1c1b1a", bt: "#ffffff", nc: "#1c1b1a", np: "#faf8f2", tf: "'Reenie Beanie','Covered By Your Grace','Ink Free','Segoe Print',cursive", tw: 400, tk: 0.45, ts: 21 },
    min: { grp: "Light", cat: "Light · Classic & Paper", n: "Minimal", min: 1, bg: "#fff", ink: "#111", mute: "#777", ph: "#eee", frame: "#111", tape: "#ccc", te: "#aaa", mt: "#999", hi: "#fff", dk: "#000", fixed: "#111", bt: "#fff", nc: "#111", np: "#fff", tf: "Montserrat,Arial,sans-serif", tw: 800, tk: 0.7, ts: 15 },
    mint: { grp: "Light", cat: "Light · Pastel & Pop", n: "Mint", bg: "#dff5ea", ink: "#0f3b2c", mute: "#2d6a53", ph: "#bfe6d3", frame: "#0f3b2c", tape: "#ffd6e0", te: "#e8a6b8", mt: "#7fb09c", hi: "#f2fff9", dk: "#0a2a1f", l: 0.4, bt: "#fff", bs: 4, tt: 1, bd: 1, pf: 1 },
    lilac: { grp: "Light", cat: "Light · Pastel & Pop", n: "Lilac", bg: "#e8defa", ink: "#2a1650", mute: "#5a3f94", ph: "#d3c4f0", frame: "#2a1650", tape: "#fff3a8", te: "#d8c96a", mt: "#9a86c8", hi: "#faf6ff", dk: "#1c0e38", l: 0.45, bt: "#fff", bs: 4, bd: 1, tc: 1 },
    bubble: { grp: "Light", cat: "Light · Pastel & Pop", n: "Bubblegum", bg: "#ffe1ee", ink: "#3a1030", mute: "#6b2b58", ph: "#f6c3da", frame: "#3a1030", tape: "#b9f0e0", te: "#7fcfb6", mt: "#c68fb0", hi: "#fff", dk: "#4a1a3c", l: 0.5, bt: "#fff", bs: 4, bd: 1, pf: 1, tc: 1 },
    concrete: { grp: "Light", cat: "Light · Pastel & Pop", n: "Concrete", bg: "#b9b9b4", ink: "#111", mute: "#333", ph: "#a2a29c", frame: "#111", tape: "#e8d54a", te: "#b3a22c", mt: "#6d6d68", hi: "#e4e4de", dk: "#1a1a1a", l: 0.32, bt: "#fff", bs: 2, bd: 2 },
    hazard: { grp: "Light", cat: "Light · Pastel & Pop", n: "Hazard yellow", bg: "#ffd21f", ink: "#000", mute: "#2a2400", ph: "#e8b800", frame: "#000", tape: "#222", te: "#000", mt: "#5a4c00", hi: "#ffe97a", dk: "#000", fixed: "#000", bt: "#ffd21f", bs: 2, tt: 3, pf: 2 },
    parchment: { grp: "Light", cat: "Light · Classic & Paper", n: "Aged parchment", bg: "#ede0c4", ink: "#2b1e10", mute: "#5c4730", ph: "#dac69c", frame: "#422d18", tape: "#d2b068", te: "#9f7f40", mt: "#8a704f", hi: "#f8f0dc", dk: "#211508", l: 0.38, bt: "#fff", bs: 8, tt: 2, tc: 1 },
    nordic: { grp: "Light", cat: "Light · Classic & Paper", n: "Nordic ice", bg: "#e6f0f5", ink: "#122638", mute: "#3d5970", ph: "#cde0ea", frame: "#1b3a54", tape: "#b8d0dc", te: "#85a6b8", mt: "#6c899e", hi: "#f7fbfd", dk: "#0c1b29", l: 0.42, bt: "#fff", bs: 7, pf: 2 },
    terracotta: { grp: "Light", cat: "Light · Pastel & Pop", n: "Terracotta clay", bg: "#e9bfb0", ink: "#2d140c", mute: "#633528", ph: "#d7a18e", frame: "#3b1b11", tape: "#f3dec6", te: "#c8ad8f", mt: "#915d4d", hi: "#fae4dc", dk: "#210d07", l: 0.4, bt: "#fff", bs: 1, tt: 2, pf: 1 },
    sakura: { grp: "Light", cat: "Light · Pastel & Pop", n: "Sakura paper", bg: "#fce3ec", ink: "#331424", mute: "#6e3953", ph: "#f3c7d8", frame: "#59223d", tape: "#fff0c2", te: "#d9c27e", mt: "#ad728e", hi: "#fff7fa", dk: "#240b18", l: 0.46, bt: "#fff", bs: 4, bd: 1, tc: 1 },
    sage: { grp: "Light", cat: "Light · Pastel & Paper", n: "Botanical sage", bg: "#dbe6d8", ink: "#16291b", mute: "#3e5945", ph: "#c2d4be", frame: "#1f3825", tape: "#ede2be", te: "#bfb084", mt: "#768f7c", hi: "#f2f7f0", dk: "#0f1c12", l: 0.36, bt: "#fff", bs: 5, pf: 2 },
    dark: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Dark", bg: "#18181c", ink: "#fff", mute: "#cfcfd6", ph: "#2a2a30", frame: "#9a9aa2", tape: "#d8b46b", te: "#b8935a", mt: "#8c8c95", hi: "#d6d6dc", dk: "#0c0c0e" },
    mini: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Minimal ink", min: 1, bg: "#0c0c0c", ink: "#f5f5f5", mute: "#8a8a8a", ph: "#1b1b1b", frame: "#3a3a3a", tape: "#444", te: "#222", mt: "#777", hi: "#fff", dk: "#000", fixed: "#f5f5f5", bt: "#0c0c0c", nc: "#f5f5f5", np: "#0c0c0c", tf: "Montserrat,Arial,sans-serif", tw: 800, tk: 0.7, ts: 15 },
    blue: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Blueprint", bg: "#123f8c", ink: "#eaf3ff", mute: "#a9c8ff", ph: "#1d55b3", frame: "#eaf3ff", tape: "#e9e4cf", te: "#bfb89b", mt: "#9bb7e8", hi: "#fff", dk: "#071d45", fixed: "#eaf3ff", bt: "#123f8c", bs: 3, tt: 3, bd: 2, pf: 2 },
    forest: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Forest", bg: "#12261c", ink: "#e6f2e0", mute: "#a9c9b3", ph: "#1d3a2b", frame: "#7fbf8f", tape: "#c9b27a", te: "#9f8a55", mt: "#7a9684", hi: "#d6ecd8", dk: "#07130d", l: 0.55, sm: 0.6, bs: 3, tt: 2, bd: 2 },
    ocean: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Ocean", bg: "#07263b", ink: "#e8f6ff", mute: "#9fd0ea", ph: "#0d3a57", frame: "#3ad1ff", tape: "#f4e6b8", te: "#cdbb83", mt: "#5d8fae", hi: "#d8f1ff", dk: "#031521", fixed: "#3ad1ff", bt: "#07263b", bs: 4, tt: 3, bd: 2, pf: 2, tc: 1 },
    rust: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Rust", bg: "#3a1a0e", ink: "#ffe3c8", mute: "#e0a982", ph: "#52281a", frame: "#d9622b", tape: "#e8d3a5", te: "#bda877", mt: "#9a5a3a", hi: "#ffd6b5", dk: "#1e0c05", l: 0.55, sm: 0.7, bs: 1, tt: 2, pf: 1 },
    crimson: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Crimson club", bg: "#1a0508", ink: "#fff", mute: "#f0b6bd", ph: "#2d0a10", frame: "#e0182d", tape: "#e8e0d0", te: "#b8ad96", mt: "#8a3a44", hi: "#ffd0d5", dk: "#0b0204", fixed: "#e0182d", bt: "#fff", bs: 1, tt: 3, pf: 2 },
    luxe: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Luxe gold", bg: "#0d0d0d", ink: "#f4e3b2", mute: "#c9b27a", ph: "#1c1a14", frame: "#d4af37", tape: "#d4af37", te: "#8f741a", mt: "#8c7a42", hi: "#f7e7a8", dk: "#000", fixed: "#d4af37", bt: "#0d0d0d", tt: 3, bd: 2, pf: 2, tc: 1 },
    obsidian: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Obsidian brass", bg: "#0e0f13", ink: "#f5efe0", mute: "#b8aa8a", ph: "#1a1c22", frame: "#c9a252", tape: "#c9a252", te: "#876929", mt: "#78705e", hi: "#f7e7bc", dk: "#050608", fixed: "#c9a252", bt: "#0e0f13", bs: 22, tt: 3, pf: 2 },
    jade: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Emerald velvet", bg: "#0b241c", ink: "#eef7f1", mute: "#a3cbb7", ph: "#13362a", frame: "#d9b970", tape: "#e3cca0", te: "#ad935d", mt: "#5e8c75", hi: "#d9f5e6", dk: "#04120d", l: 0.58, sm: 0.55, bs: 18, tt: 2, pf: 2 },
    indigo: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Raw indigo", bg: "#141d38", ink: "#eef2ff", mute: "#a9b9e8", ph: "#1f2c52", frame: "#e08748", tape: "#e6c78c", te: "#b09052", mt: "#6d7fae", hi: "#dce5ff", dk: "#080d1c", l: 0.62, sm: 0.6, bs: 9, tt: 2, pf: 1 },
    espresso: { grp: "Dark", cat: "Dark · Moody & Ink", n: "Espresso roast", bg: "#211510", ink: "#f7ece1", mute: "#cfb49c", ph: "#33221a", frame: "#c98b5b", tape: "#e8d5bc", te: "#b39d80", mt: "#856754", hi: "#fae6d4", dk: "#110906", l: 0.58, sm: 0.65, bs: 0, tt: 2, tc: 1 },
    acid: { grp: "Dark", cat: "Dark · Neon & Retro", n: "Acid volt", bg: "#111310", ink: "#f5ffe6", mute: "#b8d694", ph: "#1e221b", frame: "#b7ff2a", tape: "#b7ff2a", te: "#79ad12", mt: "#6c8056", hi: "#d8ff8a", dk: "#070806", fixed: "#b7ff2a", bt: "#111310", bs: 20, tt: 3, pf: 1 },
    neon: { grp: "Dark", cat: "Dark · Neon & Retro", n: "Neon night", bg: "#0b0720", ink: "#fff", mute: "#c4b8ff", ph: "#1a1240", frame: "#ff5ec4", tape: "#37e8ff", te: "#0fb5cc", mt: "#6a5cc4", hi: "#cfc6ff", dk: "#05030f", l: 0.62, sm: 0.95, bs: 4, tt: 1, bd: 1, pf: 1 },
    vapor: { grp: "Dark", cat: "Dark · Neon & Retro", n: "Vaporwave", bg: "#2a0f4d", ink: "#fff", mute: "#ffb3ec", ph: "#3b1a69", frame: "#01cdfe", tape: "#05ffa1", te: "#03b574", mt: "#b967ff", hi: "#f1d9ff", dk: "#12052a", fixed: "#ff71ce", bt: "#2a0f4d", bs: 4, tt: 1, bd: 1, pf: 1, tc: 1 },
    sunset: { grp: "Dark", cat: "Dark · Neon & Retro", n: "Sunset", bg: "#2b0f2e", ink: "#ffe9d6", mute: "#f2b38a", ph: "#431847", frame: "#ff8a3d", tape: "#ffd166", te: "#d9a63a", mt: "#a8606a", hi: "#ffd9c2", dk: "#14061a", fixed: "#ff8a3d", bt: "#2b0f2e", bs: 2, tt: 3, bd: 1, pf: 1 },
    terminal: { grp: "Dark", cat: "Dark · Neon & Retro", n: "Terminal", bg: "#020a04", ink: "#3dff7a", mute: "#22b857", ph: "#06190d", frame: "#3dff7a", tape: "#1e8a45", te: "#0f5a2b", mt: "#1f6a3a", hi: "#8dffb3", dk: "#000", fixed: "#3dff7a", bt: "#020a04", tf: "'Courier New',monospace", tw: 700, tk: 0.68, ts: 14, bs: 3, tt: 3, bd: 2, pf: 1 },
    gradd: { grp: "Gradient", cat: "Gradient · Dual & Triple", n: "Gradient dark → accent", grad: 1, gs: "#0b0b10", gl: 0.4, bg: "#0b0b10", ink: "#fff", mute: "#ececf4", ph: "rgba(255,255,255,.1)", frame: "rgba(255,255,255,.75)", tape: "#e8d9b0", te: "#bfae80", mt: "#8c8c95", hi: "#d6d6dc", dk: "#0c0c0e", l: 0.62, sm: 0.6, bs: 4, tt: 3, bd: 1, pf: 1 },
    gradl: { grp: "Gradient", cat: "Gradient · Dual & Triple", n: "Gradient cream → accent", grad: 1, gs: "#f3ead8", gl: 0.72, bg: "#f3ead8", ink: "#14121a", mute: "#34303f", ph: "rgba(0,0,0,.07)", frame: "rgba(0,0,0,.75)", tape: "#e6d6a8", te: "#b8a574", mt: "#a39a88", hi: "#f6efe0", dk: "#2a2723", l: 0.42, sm: 0.6, bt: "#fff", bs: 1, pf: 2 },
    gradd3: { grp: "Gradient", cat: "Gradient · Dual & Triple", n: "Triple dark → accent", grad: 1, gradType: "triple", gs: "#0b0b10", gl: 0.44, bg: "#0b0b10", ink: "#ffffff", mute: "#e6e6f0", ph: "rgba(255,255,255,.1)", frame: "rgba(255,255,255,.78)", tape: "#e8d9b0", te: "#bfae80", mt: "#8c8c95", hi: "#d6d6dc", dk: "#0c0c0e", l: 0.64, sm: 0.6, bs: 5, tt: 3, bd: 1, pf: 1 },
    gradl3: { grp: "Gradient", cat: "Gradient · Dual & Triple", n: "Triple cream → accent", grad: 1, gradType: "triple", gs: "#f5efe2", gl: 0.72, bg: "#f5efe2", ink: "#14121a", mute: "#34303f", ph: "rgba(0,0,0,.07)", frame: "rgba(0,0,0,.75)", tape: "#e6d6a8", te: "#b8a574", mt: "#a39a88", hi: "#f6efe0", dk: "#2a2723", l: 0.42, sm: 0.6, bt: "#fff", bs: 5, pf: 2 },
    raddark: { grp: "Gradient", cat: "Gradient · Radial", n: "Radial dark spotlight", grad: 1, gradType: "radial", gs: "#09090d", gl: 0.36, bg: "#09090d", ink: "#ffffff", mute: "#e2e2ec", ph: "rgba(255,255,255,.1)", frame: "rgba(255,255,255,.78)", tape: "#e8d9b0", te: "#bfae80", mt: "#8c8c95", hi: "#d6d6dc", dk: "#08080a", l: 0.65, sm: 0.55, bs: 4, tt: 3, bd: 1 },
    radlight: { grp: "Gradient", cat: "Gradient · Radial", n: "Radial cream aura", grad: 1, gradType: "radial", gs: "#fffaf0", gl: 0.76, bg: "#fffaf0", ink: "#16141a", mute: "#3d3948", ph: "rgba(0,0,0,.07)", frame: "rgba(0,0,0,.75)", tape: "#e6d6a8", te: "#b8a574", mt: "#a39a88", hi: "#ffffff", dk: "#2a2723", l: 0.42, sm: 0.55, bt: "#fff", bs: 4, pf: 2 },
    radhalo: { grp: "Gradient", cat: "Gradient · Radial", n: "Radial club halo (Dark)", grad: 1, gradType: "radial", gradStops: ["#5a1846", "#1d1135", "#07060f"], gs: "#5a1846", gl: 0.35, bg: "#140d24", ink: "#ffffff", mute: "#e8d8ff", ph: "rgba(255,255,255,.1)", frame: "rgba(255,255,255,.75)", tape: "#ffd166", te: "#c79a34", mt: "#8d7ab0", hi: "#f1d9ff", dk: "#07060f", l: 0.64, sm: 0.5 },
    radpearl: { grp: "Gradient", cat: "Gradient · Radial", n: "Radial pastel aura (Light)", grad: 1, gradType: "radial", gradStops: ["#fff8f0", "#f4defa", "#d8ecff"], gs: "#fff8f0", gl: 0.85, bg: "#f4defa", ink: "#1a1528", mute: "#463d61", ph: "rgba(0,0,0,.06)", frame: "rgba(26,21,40,.75)", tape: "#ffd6e0", te: "#d9a2b1", mt: "#8d82a8", hi: "#ffffff", dk: "#241d38", l: 0.42, sm: 0.5, bt: "#fff" },
    tridusk: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Triple twilight (Dark)", grad: 1, gradType: "triple", gradStops: ["#0f0924", "#47194b", "#9e3022"], gs: "#0f0924", gl: 0.38, bg: "#2b1236", ink: "#ffffff", mute: "#f2d8d0", ph: "rgba(255,255,255,.1)", frame: "rgba(255,255,255,.78)", tape: "#ffd166", te: "#c99a32", mt: "#a87082", hi: "#ffe0d6", dk: "#0a0618", l: 0.64, sm: 0.55 },
    aurora: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Aurora borealis (Dark)", grad: 1, gradType: "triple", gradStops: ["#06131f", "#0b3d4a", "#146652"], gs: "#06131f", gl: 0.3, bg: "#0b3d4a", ink: "#effffa", mute: "#c6f2e7", ph: "rgba(255,255,255,.1)", frame: "rgba(239,255,250,.75)", tape: "#9ef0d8", te: "#5eb89e", mt: "#679c92", hi: "#e6fff8", dk: "#040d14", l: 0.62, sm: 0.55 },
    cyber: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Cyberpunk mist (Dark)", grad: 1, gradType: "triple", gradStops: ["#080a1c", "#1c1450", "#591254"], gs: "#080a1c", gl: 0.32, bg: "#1c1450", ink: "#f5f0ff", mute: "#dcd0ff", ph: "rgba(255,255,255,.1)", frame: "rgba(245,240,255,.78)", tape: "#05ffa1", te: "#03b574", mt: "#8d7fc4", hi: "#e9dcff", dk: "#050612", l: 0.65, sm: 0.65 },
    ember: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Volcanic ember (Dark)", grad: 1, gradType: "triple", gradStops: ["#0f0708", "#471116", "#8c2419"], gs: "#0f0708", gl: 0.32, bg: "#471116", ink: "#fff5f0", mute: "#f5d0c6", ph: "rgba(255,255,255,.1)", frame: "rgba(255,245,240,.75)", tape: "#ffd166", te: "#c79a34", mt: "#a6645e", hi: "#ffe3d9", dk: "#0a0405", l: 0.62, sm: 0.6 },
    midnight: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Midnight chrome (Dark)", grad: 1, gradType: "triple", gradStops: ["#090c12", "#1e2638", "#3f4b63"], gs: "#090c12", gl: 0.34, bg: "#1e2638", ink: "#f4f7fb", mute: "#cdd7e6", ph: "rgba(255,255,255,.1)", frame: "rgba(244,247,251,.78)", tape: "#d2d8e4", te: "#929db0", mt: "#7f8ba1", hi: "#eef2f8", dk: "#06080d", l: 0.68, sm: 0 },
    synth: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Synthwave sunset (Dark)", grad: 1, gradType: "triple", gradStops: ["#120624", "#591254", "#9e2934"], gs: "#120624", gl: 0.35, bg: "#421048", ink: "#ffffff", mute: "#ffd6dc", ph: "rgba(255,255,255,.1)", frame: "rgba(255,255,255,.78)", tape: "#01cdfe", te: "#0195ba", mt: "#a46d96", hi: "#ffdff0", dk: "#0b0317", l: 0.64, sm: 0.6 },
    prismatic: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Prismatic stage (Dark)", grad: 1, gradType: "multi", gradStops: ["#0d0f2b", "#2f1454", "#681448", "#143d52"], gs: "#0d0f2b", gl: 0.32, bg: "#2f1454", ink: "#ffffff", mute: "#e4defc", ph: "rgba(255,255,255,.1)", frame: "rgba(255,255,255,.75)", tape: "#e6d8ff", te: "#a791cc", mt: "#8d82b0", hi: "#f0ebff", dk: "#070817", l: 0.64, sm: 0.55 },
    lagoon: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Deep lagoon (Dark)", grad: 1, gradType: "triple", gradStops: ["#04121f", "#0b3b4c", "#146e66"], gs: "#04121f", gl: 0.32, bg: "#0b3b4c", ink: "#edfffe", mute: "#b8efe9", ph: "rgba(255,255,255,.1)", frame: "rgba(237,255,254,.76)", tape: "#a3f5e4", te: "#60b8a6", mt: "#669c99", hi: "#e0fffc", dk: "#030b14", l: 0.62, sm: 0.55 },
    solar: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Solar flare (Dark)", grad: 1, gradType: "triple", gradStops: ["#120706", "#5e1c0e", "#b54912"], gs: "#120706", gl: 0.34, bg: "#5e1c0e", ink: "#fff8f0", mute: "#ffd8ba", ph: "rgba(255,255,255,.1)", frame: "rgba(255,248,240,.78)", tape: "#ffd166", te: "#c79a34", mt: "#ad745c", hi: "#ffe6d1", dk: "#0a0403", l: 0.62, sm: 0.62 },
    cobalt: { grp: "Gradient", cat: "Gradient · Dark Presets", n: "Cobalt chrome (Dark)", grad: 1, gradType: "triple", gradStops: ["#070d24", "#122a6e", "#2d55a6"], gs: "#070d24", gl: 0.34, bg: "#122a6e", ink: "#f2f7ff", mute: "#c6dbff", ph: "rgba(255,255,255,.1)", frame: "rgba(242,247,255,.78)", tape: "#d6e2f5", te: "#8fa6cc", mt: "#768fc2", hi: "#e8f1ff", dk: "#040817", l: 0.65, sm: 0.55 },
    velvet: { grp: "Gradient", cat: "Gradient · Radial", n: "Royal velvet halo (Dark)", grad: 1, gradType: "radial", gradStops: ["#54143c", "#260b2c", "#0a0512"], gs: "#54143c", gl: 0.34, bg: "#260b2c", ink: "#fff5fb", mute: "#ebc7de", ph: "rgba(255,255,255,.1)", frame: "rgba(255,245,251,.76)", tape: "#f2cc8f", te: "#ba9456", mt: "#9c6d91", hi: "#ffe8f5", dk: "#0a0512", l: 0.64, sm: 0.55 },
    rosegold: { grp: "Gradient", cat: "Gradient · Light Presets", n: "Rose gold satin (Light)", grad: 1, gradType: "triple", gradStops: ["#fff2ec", "#f2cdc2", "#d9a296"], gs: "#fff2ec", gl: 0.8, bg: "#f2cdc2", ink: "#291410", mute: "#613a33", ph: "rgba(0,0,0,.06)", frame: "rgba(41,20,16,.76)", tape: "#f7e3d4", te: "#c7ad9b", mt: "#a37c75", hi: "#fff9f5", dk: "#24110d", l: 0.4, sm: 0.5, bt: "#fff" },
    tridawn: { grp: "Gradient", cat: "Gradient · Light Presets", n: "Triple pastel dawn (Light)", grad: 1, gradType: "triple", gradStops: ["#ffe6ee", "#ffdec2", "#d8f3dc"], gs: "#ffe6ee", gl: 0.82, bg: "#ffdec2", ink: "#1b1926", mute: "#474259", ph: "rgba(0,0,0,.06)", frame: "rgba(27,25,38,.75)", tape: "#b9f0e0", te: "#7ec4b0", mt: "#8d8499", hi: "#ffffff", dk: "#241f30", l: 0.4, sm: 0.5, bt: "#fff" },
    peach: { grp: "Gradient", cat: "Gradient · Light Presets", n: "Peach fuzz (Light)", grad: 1, gradType: "triple", gradStops: ["#fff5eb", "#ffd9c4", "#ffbfa6"], gs: "#fff5eb", gl: 0.84, bg: "#ffd9c4", ink: "#26140d", mute: "#5c3426", ph: "rgba(0,0,0,.06)", frame: "rgba(38,20,13,.75)", tape: "#e6b89c", te: "#b88467", mt: "#9e7767", hi: "#fffaf5", dk: "#2e1810", l: 0.38, sm: 0.55, bt: "#fff" },
    matcha: { grp: "Gradient", cat: "Gradient · Light Presets", n: "Matcha mist (Light)", grad: 1, gradType: "triple", gradStops: ["#f5faf2", "#dcefd1", "#b7dfb9"], gs: "#f5faf2", gl: 0.8, bg: "#dcefd1", ink: "#102818", mute: "#2c5439", ph: "rgba(0,0,0,.06)", frame: "rgba(16,40,24,.75)", tape: "#d8c49a", te: "#ab976b", mt: "#6c9178", hi: "#f9fcf7", dk: "#0d2114", l: 0.36, sm: 0.5, bt: "#fff" },
    lavender: { grp: "Gradient", cat: "Gradient · Light Presets", n: "Lavender haze (Light)", grad: 1, gradType: "triple", gradStops: ["#f6f2ff", "#e5d8fc", "#d1befa"], gs: "#f6f2ff", gl: 0.82, bg: "#e5d8fc", ink: "#20133a", mute: "#4b3575", ph: "rgba(0,0,0,.06)", frame: "rgba(32,19,58,.75)", tape: "#fff3a8", te: "#d1c166", mt: "#8472a8", hi: "#fbf9ff", dk: "#170d2b", l: 0.4, sm: 0.5, bt: "#fff" },
    sunsetl: { grp: "Gradient", cat: "Gradient · Light Presets", n: "Cotton candy (Light)", grad: 1, gradType: "triple", gradStops: ["#dff2ff", "#f3e1ff", "#ffdce8"], gs: "#dff2ff", gl: 0.86, bg: "#f3e1ff", ink: "#1e162e", mute: "#4d3e66", ph: "rgba(0,0,0,.06)", frame: "rgba(30,22,46,.75)", tape: "#ffeaa7", te: "#d4ba6a", mt: "#897ba1", hi: "#ffffff", dk: "#1d142b", l: 0.4, sm: 0.55, bt: "#fff" },
    hologram: { grp: "Gradient", cat: "Gradient · Light Presets", n: "Iridescent pearl (Light)", grad: 1, gradType: "multi", gradStops: ["#e6f7ff", "#f7e8ff", "#fff1df", "#dffae9"], gs: "#e6f7ff", gl: 0.88, bg: "#f7e8ff", ink: "#181822", mute: "#44445a", ph: "rgba(0,0,0,.06)", frame: "rgba(24,24,34,.75)", tape: "#ffd6e0", te: "#cfa0ac", mt: "#83839c", hi: "#ffffff", dk: "#1f1f2b", l: 0.4, sm: 0.45, bt: "#fff" }
  };
  var TF = {
    pirata: { f: "'Pirata One',Georgia,serif", w: 400, s: 17, k: 0.58 },
    playfair: { f: "'Playfair Display',Georgia,serif", w: 900, s: 15, k: 0.72 },
    georgia: { f: "Georgia,'Palatino Linotype','Times New Roman',serif", w: 700, s: 15, k: 0.68 },
    mont: { f: "Montserrat,Arial,sans-serif", w: 800, s: 15, k: 0.7 },
    trebuchet: { f: "'Trebuchet MS','Gill Sans','Segoe UI',sans-serif", w: 700, s: 15, k: 0.64 },
    bebas: { f: "'Bebas Neue',Impact,sans-serif", w: 400, s: 20, k: 0.44 },
    impact: { f: "'Oswald','Impact','Arial Narrow Bold',sans-serif", w: 700, s: 18.5, k: 0.47 },
    script: { f: "'Caveat','Segoe Script','Brush Script MT','Bradley Hand',cursive", w: 700, s: 19, k: 0.48, ys: 10 },
    scrawl: { f: "'Reenie Beanie','Covered By Your Grace','Ink Free','Segoe Print',cursive", w: 400, s: 21, k: 0.45, ys: 11 },
    rough: { f: "'Rock Salt','Ink Free','Comic Sans MS',cursive", w: 400, s: 13.5, k: 0.78, ys: 7.2 },
    calligraphy: { f: "'Great Vibes','Edwardian Script ITC','French Script MT','Lucida Calligraphy',cursive", w: 400, s: 18.5, k: 0.48, ys: 10 },
    brush: { f: "'Dancing Script','Brush Script MT','Lucida Handwriting','Segoe Script',cursive", w: 700, s: 17.5, k: 0.52 },
    marker: { f: "'Permanent Marker','Segoe Print','Ink Free','Comic Sans MS',cursive", w: 400, s: 15.5, k: 0.66 },
    type: { f: "'Special Elite','Courier New',monospace", w: 400, s: 14, k: 0.66 },
    courier: { f: "'Courier New',monospace", w: 700, s: 14, k: 0.68 },
    consolas: { f: "'Space Mono','Consolas','Lucida Console',monospace", w: 700, s: 13.5, k: 0.68 }
  };
  var DEFAULT_CUSTOM = {
    name: "My theme",
    bg: "#1f2430",
    ink: "#ffffff",
    acc: "#ff5a36",
    frame: "#ffffff",
    pa: false,
    tape: "#d8b46b",
    grad: false,
    gs: "#0b0b10",
    gl: 0.45
  };
  var CUSTOM = { ...DEFAULT_CUSTOM };
  var THEMES = { ...BUILTIN_THEMES, custom: { grp: "Custom", n: "My theme" } };
  var CUSTOM_THEMES_KEY = "ticketgen.customThemes.v1";
  var parseHex = (h) => {
    h = String(h || "#000000").replace("#", "");
    if (h.length === 3) h = h.replace(/./g, "$&$&");
    return parseInt(h, 16) || 0;
  };
  var lum = (h) => {
    if (!h || !String(h).startsWith("#")) return 0.2;
    const n = parseHex(h);
    return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
  };
  var hslLum = (h, s, l) => {
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
      const k = (n + h / 30) % 12;
      return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    };
    return 0.299 * f(0) + 0.587 * f(8) + 0.114 * f(4);
  };
  var mix = (a, b, t) => {
    const x = parseHex(a), y = parseHex(b);
    const c = (sh) => Math.round((x >> sh & 255) * (1 - t) + (y >> sh & 255) * t);
    return "#" + [16, 8, 0].map((sh) => c(sh).toString(16).padStart(2, "0")).join("");
  };
  function compileCustomTheme(cfg, grp = "Custom") {
    const C = { ...DEFAULT_CUSTOM, ...cfg };
    const isGrad = Boolean(C.grad);
    const gradStops = Array.isArray(C.gradStops) && C.gradStops.length >= 2 ? C.gradStops.slice(0, 4) : void 0;
    const gradStopOffsets = Array.isArray(C.gradStopOffsets) && C.gradStopOffsets.length >= 2 ? C.gradStopOffsets.slice(0, 4).map((n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)))) : void 0;
    const baseBg = isGrad ? gradStops && gradStops[0] || C.gs || C.bg : C.bg;
    return {
      grp,
      n: C.name || "My theme",
      bg: baseBg,
      grad: isGrad ? 1 : 0,
      ...C.gradType ? { gradType: C.gradType } : {},
      ...gradStops ? { gradStops } : {},
      ...gradStopOffsets ? { gradStopOffsets } : {},
      gs: gradStops && gradStops[0] || C.gs || baseBg,
      gl: Number(C.gl) || 0.45,
      ink: C.ink,
      mute: mix(C.ink, baseBg, 0.25),
      ph: mix(baseBg, C.ink, 0.12),
      frame: C.frame || C.ink,
      tape: C.tape,
      te: mix(C.tape, "#000000", 0.25),
      mt: mix(C.ink, baseBg, 0.45),
      hi: mix(C.ink, "#ffffff", 0.4),
      dk: mix(baseBg, "#000000", 0.5),
      fixed: C.pa ? void 0 : C.acc,
      l: 0.52,
      bt: C.pa ? void 0 : lum(C.acc) > 0.55 ? "#111" : "#fff",
      _raw: C
    };
  }
  function buildCustom() {
    THEMES.custom = compileCustomTheme(CUSTOM, "Custom");
  }
  function getSavedCustomThemes() {
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_THEMES_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }
  function refreshSavedThemes() {
    for (const k of Object.keys(THEMES)) {
      if (k.startsWith("saved_")) delete THEMES[k];
    }
    const saved = getSavedCustomThemes();
    saved.forEach((item) => {
      if (item && item.id) {
        THEMES["saved_" + item.id] = compileCustomTheme(item.config, "Saved Custom");
      }
    });
  }
  var THEME_GROUP_ORDER = [
    "Light · Classic & Paper",
    "Light · Pastel & Pop",
    "Dark · Moody & Ink",
    "Dark · Neon & Retro",
    "Gradient · Dual & Triple",
    "Gradient · Radial",
    "Gradient · Dark Presets",
    "Gradient · Light Presets",
    "Saved Custom",
    "Custom"
  ];
  function getGroupedThemes() {
    refreshSavedThemes();
    const groups = Object.fromEntries(THEME_GROUP_ORDER.map((lbl) => [lbl, []]));
    Object.entries(THEMES).forEach(([key, theme]) => {
      const label = theme.cat || (theme.grp === "Saved Custom" ? "Saved Custom" : theme.grp === "Custom" ? "Custom" : "Light · Classic & Paper");
      if (!groups[label]) groups[label] = [];
      groups[label].push([key, theme]);
    });
    return Object.entries(groups).filter(([, list]) => list.length > 0);
  }
  function populateThemeSelect(selectEl, includeEmptyOption = false) {
    const grouped = getGroupedThemes();
    const prefix = includeEmptyOption ? '<option value="">Same as sheet</option>' : "";
    selectEl.innerHTML = prefix + grouped.map(([lbl, entries]) => `<optgroup label="${escapeHtml(lbl)}">${entries.map(([k, v]) => `<option value="${k}">${escapeHtml(v.n)}</option>`).join("")}</optgroup>`).join("");
  }
  function escapeHtml(t) {
    return String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  }
  buildCustom();
  refreshSavedThemes();

  // js/stamps.mjs
  var STAMP_MIN_NORM = 0.04;
  var STAMP_MAX_NORM = 0.96;
  var STAMP_MIN_SCALE = 0.4;
  var STAMP_MAX_SCALE = 2.5;
  var EXTRA_STAMP_MAX = 6;
  var star = (n, ro, ri) => {
    const p = [];
    for (let k = 0; k < n * 2; k++) {
      const r = k % 2 ? ri : ro, a = Math.PI * k / n;
      p.push((r * Math.sin(a)).toFixed(2) + "," + (-r * Math.cos(a)).toFixed(2));
    }
    return p.join(" ");
  };
  var hexp = (r) => [0, 1, 2, 3, 4, 5].map((k) => {
    const a = Math.PI / 3 * k;
    return (r * Math.cos(a)).toFixed(2) + "," + (r * Math.sin(a)).toFixed(2);
  }).join(" ");
  var defStamp = (name, outer, inner, extras) => ({
    name,
    outer,
    inner,
    o: outer + inner,
    ...extras
  });
  var wave = (n, rOut, rIn) => {
    const pts = [];
    const steps = n * 2;
    for (let i = 0; i < steps; i++) {
      const a0 = i * Math.PI / n - Math.PI / 2;
      const a1 = (i + 1) * Math.PI / n - Math.PI / 2;
      const r0 = i % 2 === 0 ? rOut : rIn;
      const r1 = i % 2 === 0 ? rIn : rOut;
      const t = 4 / 3 * Math.tan(Math.PI / (2 * steps));
      const x0 = r0 * Math.cos(a0), y0 = r0 * Math.sin(a0);
      const x1 = r1 * Math.cos(a1), y1 = r1 * Math.sin(a1);
      const cp1x = x0 - t * r0 * Math.sin(a0), cp1y = y0 + t * r0 * Math.cos(a0);
      const cp2x = x1 + t * r1 * Math.sin(a1), cp2y = y1 - t * r1 * Math.cos(a1);
      if (i === 0) pts.push(`M${x0.toFixed(2)} ${y0.toFixed(2)}`);
      pts.push(`C${cp1x.toFixed(2)} ${cp1y.toFixed(2)} ${cp2x.toFixed(2)} ${cp2y.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}`);
    }
    return pts.join("") + "Z";
  };
  var STAMPS = {
    // --- EXISTING SHAPES ---
    round: defStamp("Round", '<circle r="17" stroke-width="1"/>', '<circle r="14.5" stroke-width=".5"/>', { yr: -5, nm: 3, w: 22, r: "M-7 7h14" }),
    oval: defStamp("Oval", '<ellipse rx="19" ry="12" stroke-width="1"/>', '<ellipse rx="16.5" ry="9.5" stroke-width=".5"/>', { yr: -2.5, nm: 4, w: 24, r: "M-7 6.5h14" }),
    rect: defStamp("Rectangle", '<rect x="-19" y="-11" width="38" height="22" rx="1.5" stroke-width="1"/>', '<rect x="-16.5" y="-8.5" width="33" height="17" rx="1" stroke-width=".5"/>', { yr: -2.5, nm: 5, w: 30 }),
    tri: defStamp("Triangle", '<path d="M0 -19L18 12H-18Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M0 -14.9L14.4 9.9H-14.4Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: 1, nm: 7.2, w: 19, ys: 3.4 }),
    shield: defStamp("Shield", '<path d="M-14 -15H14V2Q14 12 0 18Q-14 12 -14 2Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-11.5 -12.5H11.5V1.5Q11.5 9.5 0 14.8Q-11.5 9.5 -11.5 1.5Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: -6, nm: 1, w: 20, r: "M-6 4.5h12" }),
    hex: defStamp("Hexagon", `<polygon points="${hexp(17)}" stroke-width="1" stroke-linejoin="round"/>`, `<polygon points="${hexp(14.5)}" stroke-width=".5" stroke-linejoin="round"/>`, { yr: -5, nm: 3, w: 22, r: "M-7 7h14" }),
    diamond: defStamp("Diamond", '<path d="M0 -19L19 0L0 19L-19 0Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M0 -15.6L15.6 0L0 15.6L-15.6 0Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: -4.5, nm: 2.5, w: 20, r: "M-4.5 6.5h9" }),
    // 1. Certificate / Crimp Seal (Matches Image 1: ~24 smooth gentle waves + solid & dashed double inner ring)
    seal: defStamp(
      "Seal",
      `<path d="${wave(24, 17.6, 16.5)}" stroke-width="1" stroke-linejoin="round"/>`,
      '<circle r="14.4" stroke-width=".6"/><circle r="12.8" stroke-width=".55" stroke-dasharray="1.3 1.4"/>',
      { yr: -4.2, nm: 2.8, w: 19, r: "M-5.5 6.2h11" }
    ),
    // 2. Scalloped Seal (Slightly deeper, plush 18-wave scalloped border + stitched inner ring)
    scallop: defStamp(
      "Scalloped",
      `<path d="${wave(18, 17.8, 16)}" stroke-width="1" stroke-linejoin="round"/>`,
      '<circle r="13.8" stroke-width=".55" stroke-dasharray="1.6 1.5"/>',
      { yr: -4.2, nm: 2.8, w: 19, r: "M-5.5 6.2h11" }
    ),
    // 3. Wax Seal (Matches Image 2: organic melted-wax blob perimeter + double inner impression ring)
    wax: defStamp(
      "Wax seal",
      '<path d="M-2-17.8C4-18.4 10.5-16.5 14.5-12C18.2-7.8 18.8-1.5 17.6 4.5C16.5 10 13.5 15.2 7.8 17.4C2 19.5-4.8 18.5-10.2 15.5C-15.6 12.5-18.5 6.8-18.2 0.5C-17.9-5.8-15.5-11.8-10.5-15.2C-7.5-17.2-4.8-17.5-2-17.8Z" stroke-width="1.15" stroke-linejoin="round"/>',
      '<circle r="13.5" stroke-width=".75"/><circle r="11.6" stroke-width=".45"/>',
      { yr: -4, nm: 2.8, w: 18, r: "M-5 6h10" }
    ),
    // 4. Starburst (Crisp 12-point promo badge, distinct from the wavy seals)
    starburst: defStamp(
      "Starburst",
      `<polygon points="${star(12, 19.2, 15.2)}" stroke-width="1" stroke-linejoin="round"/>`,
      '<circle r="12.8" stroke-width=".5"/>',
      { yr: -4.5, nm: 3.5, w: 19, r: "M-6 7h12" }
    ),
    ticket: defStamp("Ticket", '<path d="M-20 -12H20V-7A7 7 0 0 0 20 7V12H-20V7A7 7 0 0 0-20-7Z" stroke-width="1" stroke-linejoin="round"/>', '<rect x="-16.5" y="-8.5" width="33" height="17" rx="2" stroke-width=".5"/><path d="M-12 -5V5M12 -5V5" stroke-width=".5"/>', { yr: -3, nm: 5.5, w: 27, r: "M-7 8h14" }),
    arch: defStamp("Arch", '<path d="M-18 13V-3A18 18 0 0 1 18-3V13Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-14.5 10V-2A14.5 14.5 0 0 1 14.5-2V10Z" stroke-width=".5"/>', { yr: -5, nm: 3, w: 21, r: "M-6 6.5h12" }),
    ribbon: defStamp("Ribbon", '<path d="M-18 -12H18V8H7L4 14L0 8H-18Z" stroke-width="1" stroke-linejoin="round"/>', '<rect x="-15" y="-9" width="30" height="14" rx="1" stroke-width=".5"/>', { yr: -4, nm: 4.5, w: 25, r: "M-7 7h14" }),
    cross: defStamp("Cross", '<path d="M-7 -18H7V-7H18V7H7V18H-7V7H-18V-7H-7Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-4.5 -14.5H4.5V-4.5H14.5V4.5H4.5V14.5H-4.5V4.5H-14.5V-4.5H-4.5Z" stroke-width=".5"/>', { yr: -4.5, nm: 3.5, w: 19, r: "M-5.5 7h11" }),
    vinyl: defStamp(
      "Vinyl",
      '<circle r="18" stroke-width="1"/>',
      '<circle r="15.9" stroke-width=".4" stroke-opacity=".45"/><circle r="13.8" stroke-width=".4" stroke-opacity=".45"/><path d="M-15.4 -4.1A15.9 15.9 0 0 1 -4.1 -15.4M15.4 4.1A15.9 15.9 0 0 1 4.1 15.4M-13.0 -4.7A13.8 13.8 0 0 1 -4.7 -13.0M13.0 4.7A13.8 13.8 0 0 1 4.7 13.0" stroke-width=".55" stroke-linecap="round"/><circle r="10.8" stroke-width=".75"/><circle r="2" stroke-width=".95" stroke-dasharray="none"/><path d="M-8.8 0H-5.2M5.2 0H8.8" stroke-width=".45" stroke-opacity=".6" stroke-linecap="round"/>',
      { yr: -4.2, ys: 3.5, nm: 6.4, w: 17.5 }
    ),
    pick: defStamp("Guitar pick", '<path d="M0 -18C14 -18 19 -8 14 5C10 14 4 19 0 19C-4 19 -10 14 -14 5C-19 -8 -14 -18 0 -18Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M0 -14.5C11 -14.5 15 -6.5 11 4C7.8 11.2 3.2 15.2 0 15.2C-3.2 15.2 -7.8 11.2 -11 4C-15 -6.5 -11 -14.5 0 -14.5Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: -6, nm: 1.5, w: 20, r: "M-5.5 5.5h11" }),
    octagon: defStamp("Octagon", '<path d="M-7.2 -17.5H7.2L17.5 -7.2V7.2L7.2 17.5H-7.2L-17.5 7.2V-7.2Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-5.8 -14.2H5.8L14.2 -5.8V5.8L5.8 14.2H-5.8L-14.2 5.8V-5.8Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: -5, nm: 3, w: 22, r: "M-7 7h14" }),
    banner: defStamp("Banner", '<path d="M-20 -11H20L16 0L20 11H-20L-16 0Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-16.5 -8H16.5L13.5 0L16.5 8H-16.5L-13.5 0Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: -2.5, nm: 4.5, w: 24 }),
    badge: defStamp("Star badge", '<path d="M-16 -12H-5L0 -18L5 -12H16V4Q16 13 0 18Q-16 13 -16 4Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-13 -9.5H13V3.2Q13 10.2 0 14.6Q-13 10.2 -13 3.2Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: -4, nm: 3, w: 21, r: "M-6 6.5h12" }),
    bolt: defStamp("Rock bolt", '<path d="M-18 -13H10L13 -18L19 -10L15 -6V13H-18Z" stroke-width="1" stroke-linejoin="round"/>', '<rect x="-15" y="-10" width="27" height="20" rx="1" stroke-width=".5"/><path d="M13.5 -15L11 -11H14L12 -7" stroke-width=".7" stroke-linejoin="round"/>', { yr: -4, nm: 3.5, w: 22, r: "M-7 6.5h14" }),
    // --- NEW STAMP SHAPES ---
    postage: defStamp("Postage", '<path d="M-17-13H-13A2 2 0 0 0-9-13H-5A2 2 0 0 0-1-13H3A2 2 0 0 0 7-13H11A2 2 0 0 0 15-13H17V-9A2 2 0 0 0 17-5V-1A2 2 0 0 0 17 3V7A2 2 0 0 0 17 11V13H13A2 2 0 0 0 9 13H5A2 2 0 0 0 1 13H-3A2 2 0 0 0-7 13H-11A2 2 0 0 0-15 13H-17V9A2 2 0 0 0-17 5V1A2 2 0 0 0-17-3V-7A2 2 0 0 0-17-11Z" stroke-width="1" stroke-linejoin="round"/>', '<rect x="-13.5" y="-9.5" width="27" height="19" stroke-width=".5"/>', { yr: -3, nm: 4.5, w: 23, r: "M-6 7.5h12" }),
    tag: defStamp("Luggage tag", '<path d="M-19-10H10L19 0L10 10H-19Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-16-7.5H8.5L15 0L8.5 7.5H-16Z" stroke-width=".5"/><circle cx="11.5" cy="0" r="1.5" stroke-width=".6"/>', { yr: -2.5, nm: 4.5, w: 22 }),
    pill: defStamp("Capsule", '<rect x="-19" y="-10" width="38" height="20" rx="10" stroke-width="1"/>', '<rect x="-16.5" y="-7.5" width="33" height="15" rx="7.5" stroke-width=".5"/>', { yr: -2.5, nm: 4.5, w: 25 }),
    crest: defStamp("Crest", '<path d="M-15-13C-10-16-4-16 0-13C4-16 10-16 15-13V2Q15 12 0 18Q-15 12-15 2Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-12.2-10.5C-8-13-3.5-13 0-10.5C3.5-13 8-13 12.2-10.5V1.5Q12.2 9.5 0 14.6Q-12.2 9.5-12.2 1.5Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: -4.5, nm: 2.5, w: 20, r: "M-6 6h12" }),
    quatrefoil: defStamp("Quatrefoil", '<path d="M-8-8A8.5 8.5 0 0 1 8-8A8.5 8.5 0 0 1 8 8A8.5 8.5 0 0 1-8 8A8.5 8.5 0 0 1-8-8Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-6-6A6.5 6.5 0 0 1 6-6A6.5 6.5 0 0 1 6 6A6.5 6.5 0 0 1-6 6A6.5 6.5 0 0 1-6-6Z" stroke-width=".5"/>', { yr: -4.5, nm: 3, w: 20, r: "M-6 6.5h12" }),
    plaque: defStamp("Plaque", '<path d="M-15-12A4 4 0 0 0-19-8V8A4 4 0 0 0-15 12H15A4 4 0 0 0 19 8V-8A4 4 0 0 0 15-12Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-13-9.5A3 3 0 0 0-16-6.5V6.5A3 3 0 0 0-13 9.5H13A3 3 0 0 0 16 6.5V-6.5A3 3 0 0 0 13-9.5Z" stroke-width=".5"/>', { yr: -2.5, nm: 4.5, w: 26 }),
    compass: defStamp("Compass", '<circle r="17" stroke-width="1"/><path d="M0-19.5V-15.5M0 15.5V19.5M-19.5 0H-15.5M15.5 0H19.5" stroke-width="1" stroke-linecap="round"/>', '<circle r="13.5" stroke-width=".5" stroke-dasharray="2 2"/>', { yr: -4.5, nm: 3, w: 21, r: "M-6 6.5h12" }),
    pennant: defStamp("Pennant", '<path d="M-18-13L19 0L-18 13Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-15-9.5L12 0L-15 9.5Z" stroke-width=".5" stroke-linejoin="round"/>', { yr: -2, nm: 4, w: 20 }),
    keyhole: defStamp("Keyhole", '<path d="M-8.5 3.5A12 12 0 1 1 8.5 3.5L11 17H-11Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-6 2A9 9 0 1 1 6 2L8 14H-8Z" stroke-width=".5"/>', { yr: -6.5, nm: 0.5, w: 17, r: "M-5 8h10" }),
    cloud: defStamp("Cloud", '<path d="M-12 11H13A6 6 0 0 0 14-1A7.5 7.5 0 0 0 0-7A7 7 0 0 0-12-1A6 6 0 0 0-12 11Z" stroke-width="1" stroke-linejoin="round"/>', '<path d="M-10.5 8.5H11.5A4.2 4.2 0 0 0 12.2 0A5.5 5.5 0 0 0 0-4.5A5 5 0 0 0-10.2 0A4.2 4.2 0 0 0-10.5 8.5Z" stroke-width=".5"/>', { yr: -1.5, nm: 5, w: 22 }),
    spotify: defStamp(
      "Spotify",
      '<path d="M-12.5 -10.3Q0.2 -16.1 13.0 -7.0A1.3 1.3 0 0 1 11.6 -4.8Q0.1 -13.1 -11.3 -7.8A1.3 1.3 0 0 1 -12.5 -10.3ZM-10.2 -5.0Q0.2 -9.8 10.6 -2.2A1.1 1.1 0 0 1 9.4 -0.3Q0.1 -7.2 -9.1 -2.8A1.1 1.1 0 0 1 -10.2 -5.0ZM-7.8 -0.2Q0.1 -4.1 8.1 2.0A0.95 0.95 0 0 1 7.0 3.7Q0.1 -1.9 -6.8 1.7A0.95 0.95 0 0 1 -7.8 -0.2Z" stroke-width=".95" stroke-linejoin="round"/>',
      '<path d="M-9.5 -8.8Q0.1 -14.2 10.1 -5.8" stroke-width=".4" stroke-opacity=".55" stroke-linecap="round" stroke-dasharray="none"/>',
      { yr: 14.8, ys: 3.3, nm: 10, w: 22, openText: true }
    ),
    ytmusic: defStamp(
      "YT Music",
      '<circle cx="0" cy="-5.2" r="12" stroke-width="1"/>',
      '<circle cx="0" cy="-5.2" r="7.4" stroke-width=".6" stroke-dasharray="none"/><path d="M-2.2 -8.6L4.2 -5.2L-2.2 -1.8Z" stroke-width="1" stroke-linejoin="round" stroke-dasharray="none"/>',
      { yr: 16.5, ys: 3.3, nm: 12.2, w: 22, openText: true }
    ),
    clef: defStamp(
      "Treble clef",
      '<path d="M-0.4 -4.5C-2.3 -4.8 -2.4 -7.8 0.3 -7.9C3.8 -8.0 5.1 -3.9 2.5 -1.1C-0.3 1.7 -5.8 -0.4 -5.6 -4.8C-5.4 -9.2 3.4 -11.5 3.1 -15.4C2.9 -18.0 0.3 -18.6 -0.5 -16.0L0.3 2.4C0.5 4.4 -2.6 4.7 -3.2 3.1" fill="none" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-3.1" cy="2.9" r=".95" fill="none" stroke-width="1.15"/>',
      '<path d="M-12.5 -7.5H-7.2M-12.5 -4.2H-7.2M7.2 -7.5H12.5M7.2 -4.2H12.5" stroke-width=".45" stroke-opacity=".5" stroke-linecap="round" stroke-dasharray="none"/>',
      { yr: 16.5, ys: 3.3, nm: 11.8, w: 22, openText: true }
    ),
    cassette: defStamp(
      "Cassette",
      '<rect x="-19" y="-12" width="38" height="24" rx="2" stroke-width="1"/><path d="M-13 12L-10 7H10L13 12" stroke-width=".75" stroke-linejoin="round"/>',
      '<rect x="-13" y="-6.5" width="26" height="9" rx="1.5" stroke-width=".5"/><circle cx="-7.5" cy="-2" r="2.6" stroke-width=".6"/><circle cx="7.5" cy="-2" r="2.6" stroke-width=".6"/>',
      { yr: -9, nm: 15.2, ys: 3.1, w: 22, openText: true }
    ),
    adapter45: defStamp(
      "45 Adapter",
      '<circle r="17.5" stroke-width="1"/><path d="M-4.5 -13.5L0 -6.5L4.5 -13.5M13.5 2.5L5.5 3L11.5 10.5M-13.5 2.5L-5.5 3L-11.5 10.5" stroke-width=".85" stroke-linejoin="round"/>',
      '<circle r="4.8" stroke-width=".7"/><circle r="13.8" stroke-width=".45" stroke-dasharray="1.8 1.6"/>',
      { yr: -10, ys: 3.2, nm: 12.2, w: 21, openText: true }
    ),
    crown: defStamp(
      "Crown",
      '<path d="M-17 10L-19 -6L-9 1L0 -13L9 1L19 -6L17 10Z" stroke-width="1" stroke-linejoin="round"/>',
      '<rect x="-16" y="11.8" width="32" height="3.6" rx="1" stroke-width=".65"/>',
      { yr: -1, nm: 6.5, w: 22 }
    ),
    wreath: defStamp(
      "Laurel wreath",
      '<path d="M-4 15C-13 13-18 5-17 -5C-16 -12-10 -16-4 -17M4 15C13 13 18 5 17 -5C16 -12 10 -16 4 -17" stroke-width="1.05" stroke-linecap="round"/>',
      '<circle cx="-13" cy="-9" r="1.4" stroke-width=".6"/><circle cx="-16" cy="-1" r="1.4" stroke-width=".6"/><circle cx="-14" cy="7" r="1.4" stroke-width=".6"/><circle cx="13" cy="-9" r="1.4" stroke-width=".6"/><circle cx="16" cy="-1" r="1.4" stroke-width=".6"/><circle cx="14" cy="7" r="1.4" stroke-width=".6"/>',
      { yr: -4.5, nm: 3, w: 21, r: "M-6 6.5h12" }
    ),
    waveform: defStamp(
      "Waveform",
      '<rect x="-19" y="-11.5" width="38" height="23" rx="3" stroke-width="1"/>',
      '<path d="M-12 -1V-6M-8 -1V-9M-4 -1V-4M0 -1V-10M4 -1V-5M8 -1V-8M12 -1V-4" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="none"/>',
      { yr: 3.5, ys: 3.1, nm: 7.5, w: 26 }
    ),
    mic: defStamp(
      "Stage mic",
      '<rect x="-7.5" y="-17.5" width="15" height="21" rx="7.5" stroke-width="1"/><path d="M-11 -6A11 11 0 0 0 11 -6M0 5V14M-7 14H7" stroke-width=".95" stroke-linecap="round"/>',
      '<path d="M-6.5 -10.5H6.5M-6.5 -6.5H6.5" stroke-width=".5" stroke-dasharray="none"/>',
      { yr: 16.5, ys: 3.1, nm: 18.8, w: 22, openText: true }
    ),
    film: defStamp(
      "Film frame",
      '<rect x="-19" y="-13" width="38" height="26" rx="1" stroke-width="1"/>',
      '<path d="M-19 -8.5H19M-19 8.5H19M-14 -12.5V-9M-7 -12.5V-9M0 -12.5V-9M7 -12.5V-9M14 -12.5V-9M-14 9V12.5M-7 9V12.5M0 9V12.5M7 9V12.5M14 9V12.5" stroke-width=".65"/>',
      { yr: -2.2, nm: 4.5, w: 26 }
    ),
    ticketdiag: defStamp(
      "Express stub",
      '<path d="M-19 -12H15L19 -4L15 4L19 12H-19Z" stroke-width="1" stroke-linejoin="round"/>',
      '<path d="M9 -12V12" stroke-width=".6" stroke-dasharray="2 1.8"/><rect x="-16" y="-8.5" width="22" height="17" rx="1" stroke-width=".45"/>',
      { yr: -2.8, nm: 4.5, w: 20 }
    )
  };
  var SKINDS = Object.keys(STAMPS);
  var STAMP_OPTIONS = [
    ...SKINDS.map((id) => ({ id, name: STAMPS[id].name })),
    { id: "mixed", name: "Mixed" },
    { id: "none", name: "None" }
  ];
  var STAMP_STYLE_DEFAULTS = Object.freeze({
    fillMode: "outline",
    weight: 1,
    pattern: "solid",
    opacity: 95,
    innerRing: true,
    showYear: true,
    washLevel: 14,
    washColorMode: "same",
    washColor: "#d9322f"
  });
  var STAMP_STYLE_KEYS = ["fillMode", "weight", "pattern", "opacity", "innerRing", "showYear", "washLevel", "washColorMode", "washColor"];
  var esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  var U = (t) => esc(String(t).toUpperCase());
  var fit = (t, max, w, k = 0.64) => Math.max(3.4, Math.min(max, w / (Math.max(t.length, 1) * k))).toFixed(1);
  var FT = 'font-family="Montserrat,Arial,sans-serif"';
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  function normalizeAngle(deg) {
    const n = Number(deg);
    if (!Number.isFinite(n)) return 0;
    let wrapped = ((n + 180) % 360 + 360) % 360 - 180;
    if (wrapped === -180) wrapped = 180;
    return Math.round(wrapped * 10) / 10;
  }
  function stampNormBounds({ CW: CW2 = 170, CH = 239, effScale = 1 } = {}) {
    const pad = Math.min(CW2 * 0.42, CH * 0.42, Math.max(8, 18 * (Number(effScale) || 1)));
    return {
      minNx: pad / CW2,
      maxNx: 1 - pad / CW2,
      minNy: pad / CH,
      maxNy: 1 - pad / CH
    };
  }
  function clampStampScale(scale) {
    const n = Number(scale);
    return Number.isFinite(n) ? clamp(n, STAMP_MIN_SCALE, STAMP_MAX_SCALE) : 1;
  }
  function sanitizeStampStyle(raw) {
    if (!raw || typeof raw !== "object") return void 0;
    const out = {};
    if (raw.fillMode !== void 0 && ["outline", "tinted", "solid"].includes(raw.fillMode)) {
      out.fillMode = raw.fillMode;
    }
    if (raw.weight !== void 0 && Number.isFinite(Number(raw.weight))) {
      out.weight = Number(clamp(Number(raw.weight), 0.6, 2).toFixed(2));
    }
    if (raw.pattern !== void 0 && ["solid", "dashed", "dotted"].includes(raw.pattern)) {
      out.pattern = raw.pattern;
    }
    if (raw.opacity !== void 0 && Number.isFinite(Number(raw.opacity))) {
      out.opacity = Math.round(clamp(Number(raw.opacity), 35, 100));
    }
    if (raw.innerRing !== void 0) out.innerRing = Boolean(raw.innerRing);
    if (raw.showYear !== void 0) out.showYear = Boolean(raw.showYear);
    if (raw.washLevel !== void 0 && Number.isFinite(Number(raw.washLevel))) {
      out.washLevel = Math.round(clamp(Number(raw.washLevel), 5, 100));
    }
    if (raw.washColorMode !== void 0 && ["same", "custom"].includes(raw.washColorMode)) {
      out.washColorMode = raw.washColorMode;
    }
    if (raw.washColor !== void 0) {
      const washHex = String(raw.washColor || "").trim().toLowerCase();
      if (/^#[\da-f]{6}$/i.test(washHex)) out.washColor = washHex;
    }
    return Object.keys(out).length ? out : void 0;
  }
  function resolveStampStyle(settings = {}, card = null) {
    const sheetStyle = sanitizeStampStyle(settings.stampStyle) || {};
    const cardStyle = sanitizeStampStyle(card?.stampStyle) || {};
    const cardChangesShape = Boolean(card?.sk && card.sk !== (settings.stampShape || "round"));
    return {
      ...STAMP_STYLE_DEFAULTS,
      ...cardChangesShape ? {} : sheetStyle,
      ...cardStyle
    };
  }
  function hasStampStyleOverrides(resolved) {
    if (!resolved) return false;
    return STAMP_STYLE_KEYS.some((key) => resolved[key] !== void 0 && resolved[key] !== STAMP_STYLE_DEFAULTS[key]);
  }
  function scaleStrokeWidths(svgMarkup, mult) {
    if (Math.abs(mult - 1) < 0.01) return svgMarkup;
    return svgMarkup.replace(/stroke-width="([^"]+)"/g, (_, raw) => {
      const val = Math.max(0.35, Number(raw) * mult);
      return `stroke-width="${Number(val.toFixed(2))}"`;
    });
  }
  function contrastInk(hex, themeBg) {
    let clean = String(hex || "").trim().replace("#", "");
    if (clean.length === 3) clean = clean.replace(/./g, "$&$&");
    if (!/^[\da-f]{6}$/i.test(clean)) return themeBg || "#ffffff";
    const n = parseInt(clean, 16);
    const lum2 = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
    if (lum2 > 0.52) return "#141211";
    return themeBg && !themeBg.startsWith("#0") && !themeBg.startsWith("#1") && !themeBg.startsWith("#2") ? themeBg : "#ffffff";
  }
  function stampDashAttrs(pattern) {
    if (pattern === "dashed") return ' stroke-dasharray="3.2 2.2"';
    if (pattern === "dotted") return ' stroke-dasharray="0.2 2.2" stroke-linecap="round"';
    return "";
  }
  function renderStampMarkup({
    shapeKey = "round",
    text = "Soul Fuel",
    year = "2026",
    scale = 1,
    px = 85,
    py = 152,
    rotation = 0,
    color = "#d9322f",
    wear = 0,
    filterId = "",
    idAttr = "",
    style = null,
    themeBg = "#ffffff"
  }) {
    const d = STAMPS[shapeKey] || STAMPS.round;
    const resolved = style ? { ...STAMP_STYLE_DEFAULTS, ...style } : STAMP_STYLE_DEFAULTS;
    const filterAttr = wear > 0 && filterId ? ` filter="url(#${filterId})"` : "";
    const idPart = idAttr ? ` id="${idAttr}"` : "";
    if (!hasStampStyleOverrides(resolved)) {
      return `<g${idPart}${filterAttr} transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${rotation.toFixed(1)}) scale(${scale})" fill="none" stroke="${color}" opacity=".95">${d.o}${year ? `<text y="${d.yr}" text-anchor="middle" fill="${color}" stroke="none" font-size="${d.ys || 4}" font-weight="700" ${FT}>${U(year)}</text>` : ""}<text y="${d.nm}" text-anchor="middle" fill="${color}" stroke="none" font-size="${fit(text, 5.4, d.w, 0.7)}" font-weight="800" ${FT}>${U(text)}</text>${d.r ? `<path d="${d.r}" stroke-width=".5"/>` : ""}</g>`;
    }
    const isSolid = resolved.fillMode === "solid";
    const isTinted = resolved.fillMode === "tinted";
    const fg = isSolid ? contrastInk(color, themeBg) : color;
    const textFg = isSolid && d.openText ? color : fg;
    const opStr = (resolved.opacity / 100).toFixed(2).replace(/^0/, "");
    const dashAttr = stampDashAttrs(resolved.pattern);
    const outerShape = scaleStrokeWidths(d.outer, resolved.weight);
    const innerShape = resolved.innerRing ? scaleStrokeWidths(d.inner, resolved.weight) : "";
    const ruleW = Number(Math.max(0.35, 0.5 * resolved.weight).toFixed(2));
    let frame = "";
    if (isTinted) {
      const washColorHex = resolved.washColorMode === "custom" && /^#[\da-f]{6}$/i.test(resolved.washColor || "") ? resolved.washColor : color;
      const washOpacity = (clamp(Number(resolved.washLevel ?? 14), 5, 100) / 100).toFixed(2).replace(/^0/, "");
      frame += `<g fill="${washColorHex}" fill-opacity="${washOpacity}" stroke="none">${d.outer}</g>`;
    } else if (isSolid) {
      frame += `<g fill="${color}" stroke="${color}"${dashAttr}>${outerShape}</g>`;
    }
    if (!isSolid) {
      frame += `<g${dashAttr}>${outerShape}</g>`;
    }
    if (innerShape) {
      frame += `<g stroke="${fg}"${dashAttr}>${innerShape}</g>`;
    }
    const yearMarkup = resolved.showYear && year ? `<text y="${d.yr}" text-anchor="middle" fill="${textFg}" stroke="none" font-size="${d.ys || 4}" font-weight="700" ${FT}>${U(year)}</text>` : "";
    const nameMarkup = `<text y="${d.nm}" text-anchor="middle" fill="${textFg}" stroke="none" font-size="${fit(text, 5.4, d.w, 0.7)}" font-weight="800" ${FT}>${U(text)}</text>`;
    const ruleMarkup = d.r ? `<path d="${d.r}" stroke="${textFg}" stroke-width="${ruleW}"/>` : "";
    return `<g${idPart}${filterAttr} transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${rotation.toFixed(1)}) scale(${scale})" fill="none" stroke="${color}" opacity="${opStr}">${frame}${yearMarkup}${nameMarkup}${ruleMarkup}</g>`;
  }
  function autoStampGeometry({ index = 0, stampIndex = 0, CH = 239, stampSize = 100 }) {
    const ss = (stampSize || 100) / 100;
    const rn = (k) => {
      const v = Math.sin((index + 1) * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    if (CH < 204) {
      const adj = Math.min(ss, ss * 0.82);
      if (stampIndex === 1) {
        return {
          x: 118 + (rn(8) - 0.5) * 16,
          y: Math.min(CH - 20, CH * 0.72 + (rn(9) - 0.5) * 8),
          r: (rn(10) - 0.5) * 24,
          scale: adj * 0.85
        };
      }
      return {
        x: 138 + (rn(1) - 0.5) * 12,
        y: Math.max(20, Math.min(CH - 22, CH * 0.3 + (rn(2) - 0.5) * 10)),
        r: (rn(3) - 0.5) * 32,
        scale: adj
      };
    }
    const D = CH - 239;
    const PX = 17, PY = 16, PS = 136, PH = 136 + D, PB = PY + PH;
    const rr = 17 * ss;
    if (stampIndex === 1) {
      return {
        x: PX + 30 + rn(8) * (PS - 60),
        y: PB + 32 + rn(9) * 26,
        r: (rn(10) - 0.5) * 30,
        scale: ss * 0.85
      };
    }
    if (stampIndex >= 2) {
      const slot = (stampIndex - 1) % 4;
      const tx = slot % 2 === 0 ? PX + 30 + rn(8 + slot) * 34 : PX + PS - 30 - rn(8 + slot) * 34;
      const ty = slot < 2 ? PB + 32 + rn(9 + slot) * 26 : PY + 26 + rn(9 + slot) * 22;
      return {
        x: tx,
        y: ty,
        r: (rn(10 + slot) - 0.5) * 30,
        scale: ss * 0.85
      };
    }
    return {
      x: PX + rr * 0.6 + rn(1) * (PS - rr * 1.2),
      y: PB + (rn(2) - 0.5) * 8,
      r: (rn(3) - 0.5) * 50,
      scale: ss
    };
  }
  function resolveStampTransform({ index = 0, stampIndex = 0, CW: CW2 = 170, CH = 239, stampSize = 100, override = null }) {
    const auto = autoStampGeometry({ index, stampIndex, CH, stampSize });
    const hasOverride = Boolean(
      override && typeof override === "object" && (Number.isFinite(override.x) || Number.isFinite(override.y) || Number.isFinite(override.r) || Number.isFinite(override.scale))
    );
    if (!hasOverride) {
      return {
        x: auto.x,
        y: auto.y,
        r: auto.r,
        scale: auto.scale,
        nx: auto.x / CW2,
        ny: auto.y / CH,
        mult: 1,
        isOverridden: false
      };
    }
    const mult = Number.isFinite(override.scale) ? clampStampScale(override.scale) : 1;
    const effScale = auto.scale * mult;
    const bounds = stampNormBounds({ CW: CW2, CH, effScale });
    const nx = Number.isFinite(override.x) ? clamp(override.x, bounds.minNx, bounds.maxNx) : auto.x / CW2;
    const ny = Number.isFinite(override.y) ? clamp(override.y, bounds.minNy, bounds.maxNy) : auto.y / CH;
    const r = Number.isFinite(override.r) ? normalizeAngle(override.r) : auto.r;
    return {
      x: nx * CW2,
      y: ny * CH,
      r,
      scale: effScale,
      nx,
      ny,
      mult,
      isOverridden: true
    };
  }
  function sanitizeStampOverride(raw, bounds = null) {
    if (!raw || typeof raw !== "object") return void 0;
    const out = {};
    const b = bounds ? stampNormBounds(bounds) : { minNx: STAMP_MIN_NORM, maxNx: STAMP_MAX_NORM, minNy: STAMP_MIN_NORM, maxNy: STAMP_MAX_NORM };
    if (Number.isFinite(Number(raw.x))) out.x = Number(clamp(Number(raw.x), b.minNx, b.maxNx).toFixed(4));
    if (Number.isFinite(Number(raw.y))) out.y = Number(clamp(Number(raw.y), b.minNy, b.maxNy).toFixed(4));
    if (Number.isFinite(Number(raw.r))) out.r = normalizeAngle(raw.r);
    if (Number.isFinite(Number(raw.scale))) out.scale = Number(clampStampScale(raw.scale).toFixed(3));
    return Object.keys(out).length ? out : void 0;
  }
  function normalizeExtraStamp(raw, idx = 0) {
    if (!raw || typeof raw !== "object") return null;
    const text = String(raw.text ?? "").slice(0, 32);
    const shapeRaw = String(raw.shape || "rect").trim();
    const shape = STAMPS[shapeRaw] ? shapeRaw : "rect";
    const year = String(raw.year ?? "").slice(0, 16);
    const fillMode = ["inherit", "outline", "tinted", "solid"].includes(raw.fillMode) ? raw.fillMode : "inherit";
    const autoColor = raw.autoColor !== void 0 ? Boolean(raw.autoColor) : true;
    const colorRaw = String(raw.color || "").trim().toLowerCase();
    const color = /^#[\da-f]{6}$/i.test(colorRaw) ? colorRaw : "#d9322f";
    const scaleRaw = Number(raw.scale);
    const scale = Number.isFinite(scaleRaw) ? Math.round(clamp(scaleRaw, 40, 200)) : 85;
    const rRaw = Number(raw.r);
    const r = Number.isFinite(rRaw) ? normalizeAngle(rRaw) : 0;
    const hasPos = Number.isFinite(Number(raw.x)) && Number.isFinite(Number(raw.y));
    const id = String(raw.id || `xs_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || `xs_${idx + 1}`;
    return {
      id,
      text,
      shape,
      year,
      fillMode,
      autoColor,
      color,
      scale,
      r,
      ...hasPos ? {
        x: Number(clamp(Number(raw.x), STAMP_MIN_NORM, STAMP_MAX_NORM).toFixed(4)),
        y: Number(clamp(Number(raw.y), STAMP_MIN_NORM, STAMP_MAX_NORM).toFixed(4))
      } : {}
    };
  }
  function sanitizeExtraStamps(rawList) {
    if (!Array.isArray(rawList)) return [];
    const out = [];
    for (let i = 0; i < rawList.length && out.length < EXTRA_STAMP_MAX; i++) {
      const item = normalizeExtraStamp(rawList[i], i);
      if (item) out.push(item);
    }
    return out;
  }

  // js/qr.mjs
  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 256) x ^= 285;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();
  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }
  function rsGeneratorPoly(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }
  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef === 0) continue;
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
    return Array.from(res.slice(data.length));
  }
  var QR_SPECS_M = [
    null,
    { total: 26, ec: 10, g1: [1, 16], g2: [0, 0], align: [] },
    { total: 44, ec: 16, g1: [1, 28], g2: [0, 0], align: [6, 18] },
    { total: 70, ec: 26, g1: [1, 44], g2: [0, 0], align: [6, 22] },
    { total: 100, ec: 18, g1: [2, 32], g2: [0, 0], align: [6, 26] },
    { total: 134, ec: 24, g1: [2, 43], g2: [0, 0], align: [6, 30] },
    { total: 172, ec: 16, g1: [4, 27], g2: [0, 0], align: [6, 34] },
    { total: 196, ec: 18, g1: [4, 31], g2: [0, 0], align: [6, 22, 38] },
    { total: 242, ec: 22, g1: [2, 38], g2: [2, 39], align: [6, 24, 42] },
    { total: 292, ec: 22, g1: [3, 36], g2: [2, 37], align: [6, 26, 46] }
  ];
  function encodeUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") return Array.from(new TextEncoder().encode(str));
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
      else out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
    }
    return out;
  }
  function chooseVersion(byteLen) {
    for (let v = 1; v < QR_SPECS_M.length; v++) {
      const s = QR_SPECS_M[v];
      const dataCapBytes = s.g1[0] * s.g1[1] + s.g2[0] * s.g2[1];
      const headerBits = 4 + 8;
      if (headerBits + byteLen * 8 <= dataCapBytes * 8) return v;
    }
    return QR_SPECS_M.length - 1;
  }
  function buildCodewords(text) {
    let bytes = encodeUtf8Bytes(String(text || ""));
    let version = chooseVersion(bytes.length);
    const spec = QR_SPECS_M[version];
    const dataCapBytes = spec.g1[0] * spec.g1[1] + spec.g2[0] * spec.g2[1];
    const maxBytes = Math.floor((dataCapBytes * 8 - 12) / 8);
    if (bytes.length > maxBytes) bytes = bytes.slice(0, maxBytes);
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push(val >> i & 1);
    };
    pushBits(4, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    const maxBits = dataCapBytes * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const dataWords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let v = 0;
      for (let k = 0; k < 8; k++) v = v << 1 | bits[i + k];
      dataWords.push(v);
    }
    const padBytes = [236, 17];
    let pi = 0;
    while (dataWords.length < dataCapBytes) {
      dataWords.push(padBytes[pi % 2]);
      pi++;
    }
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const grp of [spec.g1, spec.g2]) {
      for (let b = 0; b < grp[0]; b++) {
        const slice = dataWords.slice(offset, offset + grp[1]);
        offset += grp[1];
        dataBlocks.push(slice);
        ecBlocks.push(rsEncode(slice, spec.ec));
      }
    }
    const finalWords = [];
    const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) finalWords.push(blk[i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      for (const blk of ecBlocks) finalWords.push(blk[i]);
    }
    return { version, codewords: finalWords };
  }
  function makeEmptyMatrix(size) {
    return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  }
  function placeFinder(mat, fn, r0, c0) {
    const size = mat.length;
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        mat[r][c] = dark ? 1 : 0;
        fn[r][c] = 1;
      }
    }
  }
  function placeAlignment(mat, fn, cr, cc) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || dr === 0 && dc === 0;
        mat[cr + dr][cc + dc] = dark ? 1 : 0;
        fn[cr + dr][cc + dc] = 1;
      }
    }
  }
  function reserveFormatAndTiming(mat, fn, version) {
    const size = mat.length;
    for (let i = 8; i < size - 8; i++) {
      if (!fn[6][i]) {
        mat[6][i] = i % 2 === 0 ? 1 : 0;
        fn[6][i] = 1;
      }
      if (!fn[i][6]) {
        mat[i][6] = i % 2 === 0 ? 1 : 0;
        fn[i][6] = 1;
      }
    }
    const aligns = QR_SPECS_M[version].align;
    for (const r of aligns) {
      for (const c of aligns) {
        if (r === 6 && c === 6 || r === 6 && c === size - 7 || r === size - 7 && c === 6) continue;
        placeAlignment(mat, fn, r, c);
      }
    }
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        fn[8][i] = 1;
        fn[i][8] = 1;
      }
      if (i < 8) {
        fn[8][size - 1 - i] = 1;
        fn[size - 1 - i][8] = 1;
      }
    }
    mat[4 * version + 9][8] = 1;
    fn[4 * version + 9][8] = 1;
    if (version >= 7) {
      let rem = version << 12;
      for (let bit = 17; bit >= 12; bit--) {
        if (rem >> bit & 1) rem ^= 7973 << bit - 12;
      }
      const vBits = version << 12 | rem;
      for (let i = 0; i < 18; i++) {
        const bit = vBits >> i & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + i % 3;
        mat[a][b] = bit;
        fn[a][b] = 1;
        mat[b][a] = bit;
        fn[b][a] = 1;
      }
    }
  }
  var FORMAT_BITS_M = [
    21522,
    20773,
    24188,
    23371,
    17913,
    16590,
    20375,
    19104
  ];
  function applyFormat(mat, maskId) {
    const size = mat.length;
    const bits = FORMAT_BITS_M[maskId];
    for (let i = 0; i < 15; i++) {
      const v = bits >> i & 1;
      if (i < 6) mat[i][8] = v;
      else if (i === 6) mat[7][8] = v;
      else if (i === 7) mat[8][8] = v;
      else if (i === 8) mat[8][7] = v;
      else mat[8][14 - i] = v;
      if (i < 8) mat[8][size - 1 - i] = v;
      else mat[size - 15 + i][8] = v;
    }
  }
  var MASK_FNS = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => r * c % 2 + r * c % 3 === 0,
    (r, c) => (r * c % 2 + r * c % 3) % 2 === 0,
    (r, c) => ((r + c) % 2 + r * c % 3) % 2 === 0
  ];
  function penaltyScore(mat) {
    const n = mat.length;
    let score = 0;
    for (let r = 0; r < n; r++) {
      let runH = 1, runV = 1;
      for (let c = 1; c < n; c++) {
        if (mat[r][c] === mat[r][c - 1]) runH++;
        else {
          if (runH >= 5) score += 3 + (runH - 5);
          runH = 1;
        }
        if (mat[c][r] === mat[c - 1][r]) runV++;
        else {
          if (runV >= 5) score += 3 + (runV - 5);
          runV = 1;
        }
      }
      if (runH >= 5) score += 3 + (runH - 5);
      if (runV >= 5) score += 3 + (runV - 5);
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = mat[r][c];
        if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) score += 3;
      }
    }
    return score;
  }
  function encodeQrMatrix(text) {
    const { version, codewords } = buildCodewords(text);
    const size = version * 4 + 17;
    const base = makeEmptyMatrix(size);
    const fn = makeEmptyMatrix(size).map((row) => row.fill(0));
    placeFinder(base, fn, 0, 0);
    placeFinder(base, fn, 0, size - 7);
    placeFinder(base, fn, size - 7, 0);
    reserveFormatAndTiming(base, fn, version);
    const bitStream = [];
    for (const w of codewords) {
      for (let b = 7; b >= 0; b--) bitStream.push(w >> b & 1);
    }
    let bestMat = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const m = base.map((row) => Int8Array.from(row));
      let bitIdx = 0;
      let dir = -1;
      for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
          const row = dir === -1 ? size - 1 - step : step;
          for (let dx = 0; dx < 2; dx++) {
            const c = col - dx;
            if (fn[row][c]) continue;
            const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
            m[row][c] = MASK_FNS[mask](row, c) ? bit ^ 1 : bit;
          }
        }
        dir = -dir;
      }
      applyFormat(m, mask);
      const sc = penaltyScore(m);
      if (sc < bestScore) {
        bestScore = sc;
        bestMat = m;
      }
    }
    return bestMat;
  }
  function renderQrSvgMarkup(text, { x = 0, y = 0, size = 24, fg = "#111111", bg = "#ffffff", radius = 1.5, quiet = 2 } = {}) {
    const mat = encodeQrMatrix(text);
    const n = mat.length;
    const q = Math.max(1, Number(quiet) || 2);
    const mod = size / (n + q * 2);
    let d = "";
    for (let r = 0; r < n; r++) {
      let runStart = -1;
      for (let c = 0; c <= n; c++) {
        const on = c < n && mat[r][c] === 1;
        if (on && runStart < 0) runStart = c;
        else if (!on && runStart >= 0) {
          const px = (x + (runStart + q) * mod).toFixed(2);
          const py = (y + (r + q) * mod).toFixed(2);
          const rw = ((c - runStart) * mod).toFixed(2);
          const rh = (mod + 0.02).toFixed(2);
          d += `M${px} ${py}h${rw}v${rh}h-${rw}z`;
          runStart = -1;
        }
      }
    }
    const rxAttr = radius > 0 ? ` rx="${radius}"` : "";
    return `<g class="vc-qr" aria-label="QR code"><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}"${rxAttr} fill="${bg}"/><path d="${d}" fill="${fg}"/></g>`;
  }

  // js/card-sizes.mjs
  var SIZES = {
    ticket: [59.97, 84.31],
    poker: [63.5, 88.9],
    credit: [54, 85.6],
    pvc_ntag213: [54, 85.6],
    mini: [45, 64],
    tarot: [70, 120],
    vc_eu: [85, 55],
    vc_us: [89, 51],
    vc_90: [90, 50]
  };
  var isVisitingSize = (cardSize) => /^vc_/.test(String(cardSize || ""));

  // js/gradient-renderer.mjs
  function gradientDirection(angle, spread, height, mode = "", width = 170) {
    if (mode === "top") {
      const h = Math.max(24, height * Math.max(0.2, Math.min(1, spread / 100)));
      return `x1="${(width / 2).toFixed(1)}" y1="0" x2="${(width / 2).toFixed(1)}" y2="${h.toFixed(1)}"`;
    }
    if (mode === "bottom") {
      const h = height * (1 - Math.max(0.2, Math.min(1, spread / 100)));
      return `x1="${(width / 2).toFixed(1)}" y1="${height.toFixed(1)}" x2="${(width / 2).toFixed(1)}" y2="${Math.max(0, Math.min(height - 24, h)).toFixed(1)}"`;
    }
    const effAngle = mode === "diagonal" && angle === 180 ? 135 : angle;
    const t = effAngle * Math.PI / 180;
    const dx = Math.sin(t);
    const dy = -Math.cos(t);
    const extent = (Math.abs(dx) * width + Math.abs(dy) * height) / 2;
    const length = 2 * extent * spread / 100;
    const x2 = width / 2 + dx * extent;
    const y2 = height / 2 + dy * extent;
    return `x1="${(x2 - dx * length).toFixed(1)}" y1="${(y2 - dy * length).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"`;
  }
  function renderGradientDefinition(T, index, height, angle, spread, hue, saturation, explicitEnd, isCustomSat, gradMode = "", customStops = null, customOffsets = null, width = 170, colorFns = {}) {
    if (!T.grad) return "";
    const id = `bgg${index}`;
    const mode = gradMode || T.gradType || "";
    const endSat = isCustomSat ? Math.min(1, saturation) : Math.min(1, Math.max(0.5, saturation));
    const computedEnd = explicitEnd || colorFns.hsl(hue, endSat, T.gl);
    const hasCustomOffsets = Array.isArray(customOffsets) && customOffsets.length >= 2;
    const formatStops = (stops2) => stops2.map((color, stopIndex) => {
      const rawPct = hasCustomOffsets && customOffsets[stopIndex] !== void 0 ? Math.max(0, Math.min(1, Number(customOffsets[stopIndex]) / 100)) : stopIndex / Math.max(1, stops2.length - 1);
      return `<stop offset="${rawPct.toFixed(2)}" stop-color="${color}"/>`;
    }).join("");
    if (!mode && !Array.isArray(T.gradStops) && !Array.isArray(customStops) && !hasCustomOffsets) {
      return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${gradientDirection(angle, spread, height, "", width)}><stop offset="0" stop-color="${T.gs}"/><stop offset="1" stop-color="${computedEnd}"/></linearGradient>`;
    }
    if (mode === "radial") {
      const t = angle * Math.PI / 180;
      const cx = (width / 2 + Math.sin(t) * width * 0.16).toFixed(1);
      const cy = (height / 2 - Math.cos(t) * height * 0.16).toFixed(1);
      const r = (Math.max(width, height) * (0.36 + Math.max(10, Math.min(100, spread)) / 100 * 0.62)).toFixed(1);
      let stops2;
      if (Array.isArray(customStops) && customStops.length >= 2) {
        stops2 = customStops;
      } else if (Array.isArray(T.gradStops) && T.gradStops.length >= 2) {
        stops2 = T.gradStops;
      } else if (colorFns.lum(T.gs) < 0.45) {
        const midHex = explicitEnd ? colorFns.mix(explicitEnd, T.gs, 0.55) : colorFns.hsl(hue, isCustomSat ? endSat : Math.max(0.42, saturation * 0.8), Math.max(0.14, T.gl * 0.55));
        stops2 = [computedEnd, midHex, T.gs];
      } else {
        const mid = explicitEnd ? colorFns.mix(T.gs, explicitEnd, 0.48) : colorFns.hsl(hue, isCustomSat ? endSat : Math.max(0.4, saturation * 0.75), Math.min(0.95, T.gl + (0.98 - T.gl) * 0.48));
        stops2 = [T.gs, mid, computedEnd];
      }
      return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" fx="${cx}" fy="${cy}" r="${r}">${formatStops(stops2)}</radialGradient>`;
    }
    let stops;
    if (Array.isArray(customStops) && customStops.length >= 2) {
      stops = customStops;
    } else if (Array.isArray(T.gradStops) && T.gradStops.length >= 2) {
      stops = explicitEnd ? [...T.gradStops.slice(0, -1), explicitEnd] : T.gradStops;
    } else {
      const startLum = colorFns.lum(T.gs);
      const mid = explicitEnd ? colorFns.mix(T.gs, explicitEnd, 0.52) : colorFns.hsl(hue, isCustomSat ? endSat : Math.max(0.38, saturation * 0.78), Number(((startLum < 0.45 ? 0.18 : 0.88) + T.gl) / 2));
      stops = [T.gs, mid, computedEnd];
    }
    return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" ${gradientDirection(angle, spread, height, mode, width)}>${formatStops(stops)}</linearGradient>`;
  }
  function renderGradientWaveOverlay(T, mode, height, bleed, accent, width = 170) {
    if (mode !== "wave" || !T.grad) return "";
    const waveFill = T.fixed || accent || T.gradStops && T.gradStops[1] || "#ff5a36";
    const endColor = T.gradStops && T.gradStops[T.gradStops.length - 1] || waveFill;
    return `<g opacity=".22" pointer-events="none"><path d="M${(-bleed - 2).toFixed(1)} ${(height * 0.56).toFixed(1)}C${(width * 0.28).toFixed(1)} ${(height * 0.4).toFixed(1)},${(width * 0.7).toFixed(1)} ${(height * 0.72).toFixed(1)},${(width + bleed + 2).toFixed(1)} ${(height * 0.52).toFixed(1)}V${(height + bleed + 2).toFixed(1)}H${(-bleed - 2).toFixed(1)}Z" fill="${waveFill}"/><path d="M${(-bleed - 2).toFixed(1)} ${(height * 0.74).toFixed(1)}C${(width * 0.36).toFixed(1)} ${(height * 0.86).toFixed(1)},${(width * 0.66).toFixed(1)} ${(height * 0.6).toFixed(1)},${(width + bleed + 2).toFixed(1)} ${(height * 0.76).toFixed(1)}V${(height + bleed + 2).toFixed(1)}H${(-bleed - 2).toFixed(1)}Z" fill="${endColor}" opacity=".75"/></g>`;
  }

  // js/paper-patterns.mjs
  var PAPER_PATTERNS = Object.freeze([
    { id: "none", name: "None" },
    { id: "wave", name: "Waves" },
    { id: "halftone", name: "Halftone" },
    { id: "hatching", name: "Hatching" },
    { id: "crosshatch", name: "Crosshatch" },
    { id: "linen", name: "Linen" },
    { id: "stripes", name: "Stripes" },
    { id: "grid", name: "Grid" },
    { id: "herringbone", name: "Chevron" },
    { id: "grooves", name: "Vinyl grooves" },
    { id: "stipple", name: "Paper stipple" },
    { id: "checker", name: "Micro check" },
    { id: "guilloche", name: "Security guilloche" },
    { id: "diag_rib", name: "Diagonal twill" },
    { id: "stars", name: "Starfield dots" },
    { id: "music_notes", name: "Notes & clefs" },
    { id: "hearts", name: "Hearts" }
  ]);
  var INTERMITTENT_PATTERNS = /* @__PURE__ */ new Set(["grooves", "music_notes"]);
  var RAINBOW_PATTERN_PALETTE = Object.freeze([
    "#ef4444",
    "#f97316",
    "#eab308",
    "#10b981",
    "#06b6d4",
    "#3b82f6",
    "#a855f7"
  ]);
  function renderRainbowGradientDef(id, width = 170, height = 239, xOffset = 0, yOffset = 0) {
    const x2 = (xOffset + width).toFixed(1);
    const y2 = (yOffset + height).toFixed(1);
    const stops = RAINBOW_PATTERN_PALETTE.map((hex, idx) => {
      const pct = Math.round(idx / (RAINBOW_PATTERN_PALETTE.length - 1) * 100);
      return `<stop offset="${pct}%" stop-color="${hex}"/>`;
    }).join("");
    return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${xOffset.toFixed(1)}" y1="${yOffset.toFixed(1)}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`;
  }
  function isIntermittentPattern(patternId) {
    return INTERMITTENT_PATTERNS.has(patternId);
  }
  function hashSeed(seed) {
    const s = String(seed ?? 11);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0 || 1;
  }
  function makePrng(seed) {
    let state2 = hashSeed(seed);
    return () => {
      state2 = Math.imul(state2, 1664525) + 1013904223 >>> 0;
      return state2 / 4294967296;
    };
  }
  function drawVinylDiscSvg(cx, cy, radius, strokeColor, sw, opacity = 1) {
    const op = opacity < 0.99 ? ` opacity="${opacity.toFixed(2)}"` : "";
    const r2 = (radius * 0.85).toFixed(2);
    const r3 = (radius * 0.7).toFixed(2);
    const r4 = (radius * 0.55).toFixed(2);
    const r5 = (radius * 0.41).toFixed(2);
    const rl = (radius * 0.27).toFixed(2);
    const rh = radius * 0.78;
    const a1x = (cx - rh * 0.65).toFixed(2);
    const a1y = (cy - rh * 0.65).toFixed(2);
    const a2x = (cx + rh * 0.65).toFixed(2);
    const a2y = (cy + rh * 0.65).toFixed(2);
    const a3x = (cx + rh * 0.22).toFixed(2);
    const a3y = (cy - rh * 0.88).toFixed(2);
    const a4x = (cx - rh * 0.22).toFixed(2);
    const a4y = (cy + rh * 0.88).toFixed(2);
    return `<g${op}><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.52)}"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r2}" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.28)}"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r3}" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.28)}"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r4}" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.28)}"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r5}" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.34)}"/><path d="M${a1x} ${a1y}A${rh.toFixed(1)} ${rh.toFixed(1)} 0 0 1 ${a3x} ${a3y}M${a2x} ${a2y}A${rh.toFixed(1)} ${rh.toFixed(1)} 0 0 1 ${a4x} ${a4y}" fill="none" stroke="${strokeColor}" stroke-opacity=".55" stroke-width="${sw(0.58)}" stroke-linecap="round"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rl}" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.46)}"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${Math.max(0.85, Number(sw(0.95))).toFixed(2)}" fill="${strokeColor}"/></g>`;
  }
  function drawMusicMotifSvg(kind, cx, cy, scale, rotDeg, strokeColor, sw, opacity = 1) {
    const xform = `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rotDeg.toFixed(1)}) scale(${scale.toFixed(2)})`;
    const op = opacity < 0.99 ? ` opacity="${opacity.toFixed(2)}"` : "";
    if (kind === 0) {
      return `<g transform="${xform}"${op}><path d="M-1.2 10.2c-1.8 0-3-1.1-3-2.5 0-1.2.9-2.1 2.1-2.1 1 0 1.8.7 1.8 1.6 0 .8-.5 1.4-1.2 1.5V-8.7c0-1.5 1-2.6 2.1-2.6 1.2 0 1.9 1.1 1.6 2.6-.5 2.4-4.7 4.7-4.7 8.4 0 2.6 1.9 4.5 4.4 4.5 2.1 0 3.7-1.5 3.7-3.4 0-1.8-1.4-3.1-3.1-3.1-1.4 0-2.5.9-2.7 2.2" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.72)}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }
    if (kind === 1) {
      return `<g transform="${xform}"${op}><ellipse cx="-4.2" cy="4.2" rx="2.0" ry="1.4" transform="rotate(-22 -4.2 4.2)" fill="${strokeColor}"/><ellipse cx="3.2" cy="2.8" rx="2.0" ry="1.4" transform="rotate(-22 3.2 2.8)" fill="${strokeColor}"/><path d="M-2.5 3.7V-3.8L4.9-5.2V2.3" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.62)}" stroke-linecap="round" stroke-linejoin="round"/><path d="M-2.5-3.1L4.9-4.5" fill="none" stroke="${strokeColor}" stroke-width="${sw(1.25)}" stroke-linecap="round"/></g>`;
    }
    if (kind === 2) {
      return `<g transform="${xform}"${op}><ellipse cx="-1.1" cy="4.4" rx="2.0" ry="1.4" transform="rotate(-22 -1.1 4.4)" fill="${strokeColor}"/><path d="M0.6 3.9V-4.6C2.8-3.5 3.6-1.8 2.6 0.1" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.65)}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }
    return `<g transform="${xform}"${op}><ellipse cx="-0.6" cy="4.2" rx="2.0" ry="1.4" transform="rotate(-22 -0.6 4.2)" fill="${strokeColor}"/><path d="M1.1 3.7V-4.8" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.65)}" stroke-linecap="round"/></g>`;
  }
  function renderIntermittentPatternMarkup(patternId, { xOffset = 0, yOffset = 0, width = 170, height = 239, strokeColor = "#261b12", strokeScale = 1, patternScale = 1, seed = 101, rainbow = false, swatch = false } = {}) {
    const sc = Math.max(0.5, Math.min(2.5, Number(patternScale) || 1));
    const effStrokeScale = swatch ? strokeScale : strokeScale * Math.max(0.85, Math.min(1.4, Math.sqrt(sc)));
    const sw = (w) => (w * effStrokeScale).toFixed(2);
    const pickRainbow = (idx) => RAINBOW_PATTERN_PALETTE[Math.abs(idx) % RAINBOW_PATTERN_PALETTE.length];
    if (patternId === "grooves") {
      if (swatch) {
        return drawVinylDiscSvg(15, 16, 13, rainbow ? pickRainbow(0) : strokeColor, sw, 0.95) + drawVinylDiscSvg(39, 10, 9.5, rainbow ? pickRainbow(2) : strokeColor, sw, 0.72) + drawVinylDiscSvg(34, 29, 10.5, rainbow ? pickRainbow(5) : strokeColor, sw, 0.8);
      }
      const rnd = makePrng(`grooves:${seed}:${Math.round(width)}x${Math.round(height)}`);
      const spacingScale = Math.max(0.65, Math.min(1.85, sc));
      const cols = Math.max(2, Math.round(width / (54 * spacingScale)));
      const rows = Math.max(2, Math.round(height / (58 * spacingScale)));
      const cw = (width + 16) / cols;
      const ch = (height + 16) / rows;
      const placed = [];
      let markup = "";
      let colorIdx = Math.floor(rnd() * RAINBOW_PATTERN_PALETTE.length);
      for (let ry = 0; ry < rows; ry++) {
        for (let cxIdx = 0; cxIdx < cols; cxIdx++) {
          if (rnd() < 0.08 && placed.length > 0) continue;
          const r = (13 + rnd() * 17) * sc;
          const cx = xOffset - 8 + (cxIdx + 0.16 + rnd() * 0.68) * cw;
          const cy = yOffset - 8 + (ry + 0.16 + rnd() * 0.68) * ch;
          const overlaps = placed.some((p) => Math.hypot(p.cx - cx, p.cy - cy) < (p.r + r) * 0.78);
          if (overlaps) continue;
          placed.push({ cx, cy, r });
          const motifCol = rainbow ? pickRainbow(colorIdx++ + Math.floor(rnd() * 2)) : strokeColor;
          markup += drawVinylDiscSvg(cx, cy, r, motifCol, sw, 0.56 + rnd() * 0.4);
        }
      }
      return markup;
    }
    if (patternId === "music_notes") {
      if (swatch) {
        return drawMusicMotifSvg(0, 11, 17, 0.88, -10, rainbow ? pickRainbow(0) : strokeColor, sw, 0.95) + drawMusicMotifSvg(1, 29, 11, 0.85, 8, rainbow ? pickRainbow(3) : strokeColor, sw, 0.88) + drawMusicMotifSvg(2, 37, 25, 0.85, -14, rainbow ? pickRainbow(5) : strokeColor, sw, 0.78);
      }
      const rnd = makePrng(`notes:${seed}:${Math.round(width)}x${Math.round(height)}`);
      const spacingScale = Math.max(0.68, Math.min(1.8, sc));
      const cols = Math.max(2, Math.round(width / (42 * spacingScale)));
      const rows = Math.max(2, Math.round(height / (44 * spacingScale)));
      const cw = (width + 8) / cols;
      const ch = (height + 8) / rows;
      let markup = "";
      let idx = 0;
      for (let ry = 0; ry < rows; ry++) {
        for (let cxIdx = 0; cxIdx < cols; cxIdx++) {
          if (rnd() < 0.1) continue;
          const cx = xOffset - 4 + (cxIdx + 0.18 + rnd() * 0.64) * cw;
          const cy = yOffset - 4 + (ry + 0.18 + rnd() * 0.64) * ch;
          const kind = (idx + Math.floor(rnd() * 3)) % 4;
          idx++;
          const scale = (0.76 + rnd() * 0.5) * sc;
          const rot = (rnd() - 0.5) * 48;
          const op = 0.54 + rnd() * 0.42;
          const motifCol = rainbow ? pickRainbow(idx + Math.floor(rnd() * 3)) : strokeColor;
          markup += drawMusicMotifSvg(kind, cx, cy, scale, rot, motifCol, sw, op);
        }
      }
      return markup;
    }
    return "";
  }
  function withPatternScale(markup, patternScale = 1) {
    const sc = Math.max(0.5, Math.min(2.5, Number(patternScale) || 1));
    if (!markup || Math.abs(sc - 1) < 0.01) return markup;
    const scStr = sc.toFixed(2);
    if (/patternTransform="/.test(markup)) {
      return markup.replace(/patternTransform="([^"]*)"/, (_, existing) => `patternTransform="${existing} scale(${scStr})"`);
    }
    return markup.replace(/<pattern /, `<pattern patternTransform="scale(${scStr})" `);
  }
  function renderPaperPatternMarkup(patternId, id, strokeColor, strokeScale = 1, patternScale = 1) {
    const sw = (width) => (width * strokeScale).toFixed(2);
    let raw = "";
    switch (patternId) {
      case "wave":
        raw = `<pattern id="${id}" width="18" height="8" patternUnits="userSpaceOnUse"><path d="M0 4Q4.5 1 9 4T18 4" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.45)}"/></pattern>`;
        break;
      case "halftone":
        raw = `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="${sw(0.72)}" fill="${strokeColor}"/><circle cx="4.5" cy="4.5" r="${sw(0.72)}" fill="${strokeColor}"/></pattern>`;
        break;
      case "hatching":
        raw = `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 3H6" stroke="${strokeColor}" stroke-width="${sw(0.42)}" fill="none"/></pattern>`;
        break;
      case "crosshatch":
        raw = `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 3.5H7M3.5 0V7" stroke="${strokeColor}" stroke-width="${sw(0.38)}" fill="none"/></pattern>`;
        break;
      case "linen":
        raw = `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 2H4M4 6H8M2 4V8M6 0V4" stroke="${strokeColor}" stroke-width="${sw(0.45)}" fill="none" stroke-linecap="square"/></pattern>`;
        break;
      case "stripes":
        raw = `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M2.5 0V5" stroke="${strokeColor}" stroke-width="${sw(0.42)}" fill="none"/></pattern>`;
        break;
      case "grid":
        raw = `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" stroke="${strokeColor}" stroke-width="${sw(0.35)}" fill="none"/></pattern>`;
        break;
      case "herringbone":
        raw = `<pattern id="${id}" width="10" height="8" patternUnits="userSpaceOnUse"><path d="M0 6L5 2L10 6" stroke="${strokeColor}" stroke-width="${sw(0.45)}" fill="none" stroke-linejoin="round"/></pattern>`;
        break;
      case "grooves":
        return `<pattern id="${id}" width="150" height="190" patternUnits="userSpaceOnUse">${renderIntermittentPatternMarkup("grooves", { width: 150, height: 190, strokeColor, strokeScale, patternScale, seed: id })}</pattern>`;
      case "stipple":
        raw = `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r="${sw(0.42)}" fill="${strokeColor}"/><circle cx="7.5" cy="2" r="${sw(0.35)}" fill="${strokeColor}"/><circle cx="5" cy="7" r="${sw(0.46)}" fill="${strokeColor}"/><circle cx="8.5" cy="8.2" r="${sw(0.32)}" fill="${strokeColor}"/></pattern>`;
        break;
      case "checker":
        raw = `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="3" height="3" fill="${strokeColor}" fill-opacity=".42"/><rect x="3" y="3" width="3" height="3" fill="${strokeColor}" fill-opacity=".42"/></pattern>`;
        break;
      case "guilloche":
        raw = `<pattern id="${id}" width="16" height="10" patternUnits="userSpaceOnUse"><path d="M0 5C4 1 12 9 16 5M0 5C4 9 12 1 16 5" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.38)}"/></pattern>`;
        break;
      case "diag_rib":
        raw = `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 2H8M0 6H8" stroke="${strokeColor}" stroke-width="${sw(0.5)}" stroke-dasharray="3 1" fill="none"/></pattern>`;
        break;
      case "stars":
        raw = `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M4 1.5V6.5M1.5 4H6.5" stroke="${strokeColor}" stroke-width="${sw(0.42)}" stroke-linecap="round"/><circle cx="11" cy="10.5" r="${sw(0.55)}" fill="${strokeColor}"/></pattern>`;
        break;
      case "music_notes":
        return `<pattern id="${id}" width="150" height="190" patternUnits="userSpaceOnUse">${renderIntermittentPatternMarkup("music_notes", { width: 150, height: 190, strokeColor, strokeScale, patternScale, seed: id })}</pattern>`;
      case "hearts":
        raw = `<pattern id="${id}" width="24" height="22" patternUnits="userSpaceOnUse"><path d="M7.5 12.6C7.5 12.6 3.1 9.5 3.1 6.5C3.1 4.9 4.3 3.7 5.8 3.7C6.7 3.7 7.2 4.2 7.5 4.8C7.8 4.2 8.3 3.7 9.2 3.7C10.7 3.7 11.9 4.9 11.9 6.5C11.9 9.5 7.5 12.6 7.5 12.6Z" fill="none" stroke="${strokeColor}" stroke-width="${sw(0.58)}" stroke-linejoin="round"/><path d="M18.5 19.8C18.5 19.8 15.6 17.7 15.6 15.7C15.6 14.6 16.4 13.8 17.4 13.8C18 13.8 18.3 14.1 18.5 14.5C18.7 14.1 19 13.8 19.6 13.8C20.6 13.8 21.4 14.6 21.4 15.7C21.4 17.7 18.5 19.8 18.5 19.8Z" fill="${strokeColor}" fill-opacity=".35" stroke="${strokeColor}" stroke-width="${sw(0.44)}" stroke-linejoin="round" transform="rotate(-12 18.5 16.8)"/></pattern>`;
        break;
      default:
        return "";
    }
    return withPatternScale(raw, patternScale);
  }

  // js/svg-engine.js
  var CW = 170;
  var VALID_PAPER_PATTERNS = new Set(PAPER_PATTERNS.map((p) => p.id));
  function renderTiledPatternParts({
    patternId,
    patId,
    rbId,
    maskId,
    x = 0,
    y = 0,
    width,
    height,
    strokeCol = "#261b12",
    strokeScale = 1,
    patternScale = 1,
    opacity = ".65",
    isRainbow = false,
    pointerNone = false
  }) {
    const ptr = pointerNone ? ' pointer-events="none"' : "";
    if (isRainbow) {
      const rbDef = renderRainbowGradientDef(rbId, width, height, x, y);
      const patDef = renderPaperPatternMarkup(patternId, patId, "#ffffff", strokeScale, patternScale);
      const maskDef = `<mask id="${maskId}"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${patId})"/></mask>`;
      return {
        def: `${rbDef}${patDef}${maskDef}`,
        overlay: `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${rbId})" mask="url(#${maskId})" opacity="${opacity}"${ptr}/>`
      };
    }
    return {
      def: renderPaperPatternMarkup(patternId, patId, strokeCol, strokeScale, patternScale),
      overlay: `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${patId})" opacity="${opacity}"${ptr}/>`
    };
  }
  function resolvePatternStrokeColor({ mode = "auto", customColor = "", bgHex = "#f2eadb", accent = "" }) {
    if (mode === "rainbow") return "rainbow";
    if (mode === "custom" && HEX6_RE.test(String(customColor || "").trim())) {
      return String(customColor).trim().toLowerCase();
    }
    if (mode === "accent" && HEX6_RE.test(String(accent || "").trim())) {
      return String(accent).trim().toLowerCase();
    }
    return lum(bgHex) < 0.45 ? "#ffffff" : "#261b12";
  }
  function renderPaperPatternBg({
    uid,
    CW: CW2,
    CH,
    bl = 0,
    bgHex = "#f2eadb",
    paperPattern = "none",
    paperPatternOpacity = 24,
    paperPatternScale = 100,
    paperPatternColorMode = "auto",
    paperPatternColor = "",
    accent = "",
    paperPatternSeed = 101
  }) {
    const pat = VALID_PAPER_PATTERNS.has(paperPattern) ? paperPattern : "none";
    const patOp = Math.max(0, Math.min(100, Number(paperPatternOpacity ?? 24) || 0));
    if (pat === "none" || patOp <= 0) return { def: "", overlay: "" };
    const patScale = Math.max(0.5, Math.min(2.5, (Number(paperPatternScale) || 100) / 100));
    const isRainbow = paperPatternColorMode === "rainbow";
    const patCol = isRainbow ? "#ffffff" : resolvePatternStrokeColor({ mode: paperPatternColorMode, customColor: paperPatternColor, bgHex, accent });
    const bx = -bl, by = -bl, bw = CW2 + 2 * bl, bh = CH + 2 * bl;
    const opStr = (patOp / 100 * 0.42).toFixed(2);
    if (isIntermittentPattern(pat)) {
      const scattered = renderIntermittentPatternMarkup(pat, {
        xOffset: bx,
        yOffset: by,
        width: bw,
        height: bh,
        strokeColor: patCol,
        strokeScale: 1,
        patternScale: patScale,
        seed: paperPatternSeed,
        rainbow: isRainbow
      });
      return {
        def: "",
        overlay: `<g opacity="${opStr}" pointer-events="none">${scattered}</g>`
      };
    }
    return renderTiledPatternParts({
      patternId: pat,
      patId: `ppat${uid}`,
      rbId: `pprb${uid}`,
      maskId: `ppm${uid}`,
      x: bx,
      y: by,
      width: bw,
      height: bh,
      strokeCol: patCol,
      strokeScale: 1,
      patternScale: patScale,
      opacity: opStr,
      isRainbow,
      pointerNone: true
    });
  }
  function renderPaperSurfaceFx({ uid, CW: CW2, CH, bgHex = "#f2eadb", grain = 0, edgeWear = 0, scuffs = 0, scuffRotation = 0, seedBase = 5 }) {
    if (!grain && !edgeWear && !scuffs) return "";
    const dkp = lum(bgHex) < 0.45;
    const tcol = dkp ? "#fff" : "#3a2a18";
    const tr = dkp ? 1 : 0.15, tg = dkp ? 1 : 0.1, tb = dkp ? 1 : 0.05;
    let texDefs = "";
    if (grain) texDefs += `<filter id="gr${uid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seedBase}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 ${tr} 0 0 0 0 ${tg} 0 0 0 0 ${tb} 1.6 0 0 0 -.45"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
    if (scuffs) texDefs += `<filter id="sc${uid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".012 .7" numOctaves="2" seed="${seedBase + 4}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 ${tr} 0 0 0 0 ${tg} 0 0 0 0 ${tb} 7 0 0 0 -4.1"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
    if (edgeWear) texDefs += `<filter id="ew${uid}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>`;
    return `<g clip-path="url(#ck${uid})" pointer-events="none">${texDefs ? `<defs>${texDefs}</defs>` : ""}${grain ? `<rect width="${CW2}" height="${CH}" fill="#000" filter="url(#gr${uid})" opacity="${(grain / 100 * 0.55).toFixed(2)}"/>` : ""}${edgeWear ? `<rect width="${CW2}" height="${CH}" fill="none" stroke="${tcol}" stroke-width="12" filter="url(#ew${uid})" opacity="${(edgeWear / 100 * 0.55).toFixed(2)}"/>` : ""}${scuffs ? `<g transform="rotate(${scuffRotation} ${CW2 / 2} ${CH / 2})"><rect x="-60" y="-60" width="${CW2 + 120}" height="${CH + 120}" fill="#000" filter="url(#sc${uid})" opacity="${(scuffs / 100 * 0.7).toFixed(2)}"/></g>` : ""}</g>`;
  }
  var esc2 = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  var U2 = (t) => esc2(String(t).toUpperCase());
  var abbr = (t) => String(t || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase();
  var hueOf = (t) => [...String(t)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
  var fit2 = (t, max, w, k = 0.64) => Math.max(3.4, Math.min(max, w / (Math.max(t.length, 1) * k))).toFixed(1);
  function wrapToTwoLines(clean, maxChars) {
    const words = clean.split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";
    const pushWord = (word) => {
      if (!current) current = word;
      else if ((current + " " + word).length <= maxChars) current += " " + word;
      else {
        lines.push(current);
        current = word;
      }
    };
    words.forEach((word) => {
      if (word.length <= maxChars) {
        pushWord(word);
        return;
      }
      if (current) {
        lines.push(current);
        current = "";
      }
      for (let index = 0; index < word.length; index += maxChars) {
        const chunk = word.slice(index, index + maxChars);
        if (index + maxChars < word.length) lines.push(chunk);
        else current = chunk;
      }
    });
    if (current) lines.push(current);
    return { lines, wrapped: lines.length > 1, twoLines: lines.length > 1 ? lines.slice(0, 2) : lines };
  }
  function titleLayout(title, font, maxWidth = 136, scale = 1) {
    const clean = String(title || "Add name");
    const requestedScale = Number(scale);
    const boundedScale = Number.isFinite(requestedScale) ? Math.max(0.7, Math.min(1, requestedScale)) : 1;
    const scaledFont = { ...font, s: font.s * boundedScale };
    const singleSize = Number(fit2(clean, scaledFont.s, maxWidth, scaledFont.k));
    if (singleSize >= scaledFont.s - 0.05) return { lines: [clean], size: singleSize, wrapped: false };
    const maxChars = Math.max(4, Math.floor(maxWidth / (scaledFont.s * scaledFont.k)));
    const { twoLines, wrapped } = wrapToTwoLines(clean, maxChars);
    const size = Math.max(3.4, Math.min(
      scaledFont.s,
      ...twoLines.map((line) => Number(fit2(line, scaledFont.s, maxWidth, scaledFont.k)))
    ));
    return { lines: twoLines, size, wrapped };
  }
  function separateSubtitleLinesLayout(line1, line2, maxSize = 5.8, maxWidth = 96, k = 0.64) {
    const lines = [String(line1 || "").trim(), String(line2 || "").trim()].filter(Boolean);
    if (!lines.length) return { lines: [""], size: maxSize, wrapped: false };
    const size = Math.max(3.6, Math.min(maxSize, ...lines.map((l) => Number(fit2(l, maxSize, maxWidth, k)))));
    return { lines, size, wrapped: lines.length > 1 };
  }
  function subtitleLayout(text, maxSize = 5.8, maxWidth = 96, k = 0.64) {
    const clean = String(text || "").trim();
    if (!clean) return { lines: [""], size: maxSize, wrapped: false };
    const singleSize = Number(fit2(clean, maxSize, maxWidth, k));
    if (singleSize >= maxSize - 0.35) return { lines: [clean], size: singleSize, wrapped: false };
    const targetSize = Math.max(4.6, maxSize - 0.6);
    const maxChars = Math.max(10, Math.floor(maxWidth / (targetSize * k)));
    const { lines, twoLines, wrapped } = wrapToTwoLines(clean, maxChars);
    if (lines.length > 2) {
      const evenMax = Math.max(maxChars, Math.ceil(clean.length / 2) + 2);
      const balanced = wrapToTwoLines(clean, evenMax);
      const chosen = balanced.lines.length <= 2 ? balanced.twoLines : [clean.slice(0, Math.ceil(clean.length / 2)).trim(), clean.slice(Math.ceil(clean.length / 2)).trim()];
      const size2 = Math.max(3.6, Math.min(maxSize, ...chosen.map((l) => Number(fit2(l, maxSize, maxWidth, k)))));
      return { lines: chosen, size: size2, wrapped: true };
    }
    const size = Math.max(3.6, Math.min(maxSize, ...twoLines.map((l) => Number(fit2(l, maxSize, maxWidth, k)))));
    return { lines: twoLines, size, wrapped };
  }
  var FT2 = 'font-family="Montserrat,Arial,sans-serif"';
  function getCardPhotoRect({ isPolaroid = false, isVisiting = false, orientation = "landscape", CH = 239 } = {}) {
    if (isVisiting) {
      if (orientation === "portrait") return { PX: 35, PY: 18, PS: 100, PH: 100 };
      return { PX: 10, PY: 11, PS: 38, PH: 38 };
    }
    const D = CH - 239;
    if (isPolaroid) return { PX: 12, PY: 13, PS: 146, PH: 146 + D };
    return { PX: 17, PY: 16, PS: 136, PH: 136 + D };
  }
  function fitBox(c, CH = 239, PS = 136, PH = 136 + CH - 239) {
    if (!c.iw || !c.ih) return null;
    const k = Math.max(PS / c.iw, PH / c.ih) * (c.zm || 1);
    const w = c.iw * k, h = c.ih * k;
    return { w, h, mx: (w - PS) / 2, my: (h - PH) / 2 };
  }
  var inkFilter = (id, seed, wear) => {
    if (wear <= 0) return "";
    return `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="2" seed="${seed}" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="r"/><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${seed + 8}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 3.4 0 0 0 -${(0.15 + wear / 100 * 1.1).toFixed(2)}" result="g"/><feComposite in="r" in2="g" operator="in"/></filter>`;
  };
  function tape(x, y, r, sd, T) {
    let q = (sd + 3) * 7919 % 233280;
    const R = () => (q = (q * 9301 + 49297) % 233280) / 233280;
    const L = 13 + R() * 2.5, E = 13 + R() * 2.5, h = 4.6, n = 11, P = [];
    for (let k = 0; k <= 3; k++) P.push([-L + (L + E) * k / 3, -h + (R() - 0.5) * 0.5]);
    for (let k = 1; k < n; k++) P.push([E + (k % 2 ? -(0.8 + R() * 1.9) : 0.3 + R() * 1.1), -h + 2 * h * k / n + (R() - 0.5) * 0.5]);
    for (let k = 3; k >= 0; k--) P.push([-L + (L + E) * k / 3, h + (R() - 0.5) * 0.5]);
    for (let k = n - 1; k > 0; k--) P.push([-L + (k % 2 ? 0.8 + R() * 1.9 : -(0.3 + R() * 1.1)), -h + 2 * h * k / n + (R() - 0.5) * 0.5]);
    const pts = P.map((v) => v[0].toFixed(2) + "," + v[1].toFixed(2)).join(" ");
    return `<g transform="translate(${x} ${y}) rotate(${r})"><polygon points="${pts}" fill="${T.tape}" fill-opacity=".86" stroke="${T.te}" stroke-width=".3" stroke-opacity=".7" stroke-linejoin="round"/><path d="M${(-L + 3).toFixed(1)} -1.4H${(E - 3).toFixed(1)}" stroke="#fff" stroke-opacity=".2" stroke-width="1.3" stroke-linecap="round"/><path d="M${(-L + 4).toFixed(1)} 1.8h5M${(E - 9).toFixed(1)} 2.4h4" stroke="${T.te}" stroke-opacity=".35" stroke-width=".3"/></g>`;
  }
  function renderGradDef(T, i, CH, angle, spread, hue, sat, explicitEnd, isCustomSat, gradMode = "", customStops = null, customOffsets = null, width = CW) {
    return renderGradientDefinition(T, i, CH, angle, spread, hue, sat, explicitEnd, isCustomSat, gradMode, customStops, customOffsets, width, { hsl, lum, mix });
  }
  function renderWaveOverlay(T, gradMode, CH, bl, accent, width = CW) {
    return renderGradientWaveOverlay(T, gradMode, CH, bl, accent, width);
  }
  function mount(tt, PX, PY, PS, PB, odd, i, A, T) {
    if (Array.isArray(T.mounts)) {
      return T.mounts.slice(0, 2).map(
        (mountType, mountIndex) => mountSingle(mountType, PX, PY, PS, PB, odd ^ mountIndex === 1, i + mountIndex * 11, A, T)
      ).join("");
    }
    return mountSingle(tt, PX, PY, PS, PB, odd, i, A, T);
  }
  function mountSingle(tt, PX, PY, PS, PB, odd, i, A, T) {
    if (tt === 3) return "";
    if (tt === 1) {
      return [[PX + 5, PY + 5], [PX + PS - 5, PY + 5]].map(
        ([a, b]) => `<g><circle cx="${a + 0.6}" cy="${b + 1}" r="3.4" fill="#000" opacity=".3"/><circle cx="${a}" cy="${b}" r="3.4" fill="${A}" stroke="#000" stroke-opacity=".35" stroke-width=".4"/><circle cx="${a - 0.8}" cy="${b - 0.9}" r="1.1" fill="#fff" opacity=".6"/></g>`
      ).join("");
    }
    if (tt === 2) {
      return [[PX, PY, 1, 1], [PX + PS, PY, -1, 1], [PX, PB, 1, -1], [PX + PS, PB, -1, -1]].map(
        ([a, b, dx, dy]) => `<path d="M${a} ${b}h${dx * 14}l${-dx * 14} ${dy * 14}z" fill="${T.tape}" stroke="${T.te}" stroke-width=".4"/>`
      ).join("");
    }
    if (tt === 4) {
      const strips = odd ? [[PX + PS - 2, PY + 2, 34], [PX + 2, PB - 2, 34]] : [[PX + 2, PY + 2, -34], [PX + PS - 2, PB - 2, -34]];
      return strips.map(
        ([wx, wy, wr]) => `<g transform="translate(${wx} ${wy}) rotate(${wr})"><rect x="-12" y="-3.8" width="24" height="7.6" rx=".6" fill="${T.tape}" fill-opacity=".75" stroke="${T.te}" stroke-width=".3"/><path d="M-9 -3.8L-6 3.8M-3 -3.8L0 3.8M3 -3.8L6 3.8M9 -3.8L11.5 2.4" stroke="${A}" stroke-width="1.3" stroke-opacity=".55"/></g>`
      ).join("");
    }
    if (tt === 5) {
      return [[PX + 4.5, PY + 4.5], [PX + PS - 4.5, PY + 4.5], [PX + 4.5, PB - 4.5], [PX + PS - 4.5, PB - 4.5]].map(
        ([bx, by], k) => `<g transform="translate(${bx} ${by}) rotate(${(i * 37 + k * 53) % 180})"><circle cx=".3" cy=".5" r="2.6" fill="#000" opacity=".28"/><circle r="2.6" fill="${T.mt}" stroke="${T.dk}" stroke-width=".35"/><circle r="1.8" fill="none" stroke="${T.hi}" stroke-width=".3" opacity=".75"/><path d="M-1.5 0H1.5" stroke="${T.dk}" stroke-width=".45"/></g>`
      ).join("");
    }
    if (tt === 6) {
      const cx = odd ? PX + PS - 22 : PX + 22;
      return `<g transform="translate(${cx} ${PY})"><path d="M-3 12V-2.5A3.2 3.2 0 0 1 3.4-2.5V14.5A2.2 2.2 0 0 1-1 14.5V1.5A1.2 1.2 0 0 1 1.4 1.5V11" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.4" stroke-linecap="round" transform="translate(.6 .8)"/><path d="M-3 12V-2.5A3.2 3.2 0 0 1 3.4-2.5V14.5A2.2 2.2 0 0 1-1 14.5V1.5A1.2 1.2 0 0 1 1.4 1.5V11" fill="none" stroke="${T.hi}" stroke-width="1.15" stroke-linecap="round"/><path d="M-3 12V-2.5A3.2 3.2 0 0 1 3.4-2.5V14.5" fill="none" stroke="${T.mt}" stroke-width=".45" stroke-linecap="round"/></g>`;
    }
    if (tt === 7) {
      return [[PX + 9, PY + 5, -35], [PX + PS - 9, PY + 5, 35]].map(
        ([sx, sy, sr]) => `<g transform="translate(${sx} ${sy}) rotate(${sr})"><circle cx="-4.2" cy=".4" r=".7" fill="#000" opacity=".4"/><circle cx="4.2" cy=".4" r=".7" fill="#000" opacity=".4"/><path d="M-4.2 .4H4.2" stroke="#000" stroke-opacity=".35" stroke-width="1.1" stroke-linecap="round" transform="translate(.4 .6)"/><path d="M-4.2 0H4.2" stroke="${T.hi}" stroke-width="1.05" stroke-linecap="round"/><path d="M-3.4 -.2H3.4" stroke="#fff" stroke-opacity=".5" stroke-width=".35" stroke-linecap="round"/></g>`
      ).join("");
    }
    if (tt === 8) {
      const wx = odd ? PX + 11 : PX + PS - 11, wy = PB - 10;
      return `<g transform="translate(${wx} ${wy})"><circle cx=".8" cy="1" r="6.8" fill="#000" opacity=".28"/><path d="M0 -7.2Q4.2 -7.4 6.5 -3.6Q7.8 .5 5.4 4.8Q2 7.5 -2.8 6.4Q-7 4.4 -6.8 -0.6Q-6.2 -5.8 0 -7.2Z" fill="${A}" stroke="#000" stroke-opacity=".35" stroke-width=".45"/><circle r="4.5" fill="none" stroke="#000" stroke-opacity=".28" stroke-width=".55"/><circle r="4.1" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width=".35"/></g>`;
    }
    return odd ? tape(PX + PS - 2, PY + 2, 35, i * 2, T) + tape(PX + 2, PB - 2, 35, i * 2 + 1, T) : tape(PX + 2, PY + 2, -35, i * 2, T) + tape(PX + PS - 2, PB - 2, -35, i * 2 + 1, T);
  }
  var HEX6_RE = /^#[\da-f]{6}$/i;
  function resolveCardRenderOptions(c0 = {}, cfg = {}) {
    const rawTheme = cfg.themeObj || c0.theme && THEMES[c0.theme] || cfg.themeForce && THEMES[cfg.themeForce] || THEMES[cfg.style] || THEMES.cream;
    const qc = !c0.theme && !cfg.themeForce && cfg.quickColors && typeof cfg.quickColors === "object" ? cfg.quickColors : null;
    let baseTheme = rawTheme;
    if (qc) {
      const qcStops = Array.isArray(qc.gradStops) ? qc.gradStops.map((s) => String(s || "").trim().toLowerCase()).filter((s) => HEX6_RE.test(s)).slice(0, 4) : null;
      baseTheme = { ...rawTheme };
      if (HEX6_RE.test(String(qc.bg || "").trim())) {
        baseTheme.bg = String(qc.bg).trim().toLowerCase();
        baseTheme.ph = mix(baseTheme.bg, baseTheme.ink, 0.12);
        if (baseTheme.grad && !qcStops) {
          baseTheme.gs = baseTheme.bg;
          if (Array.isArray(baseTheme.gradStops)) {
            baseTheme.gradStops = [baseTheme.bg, ...baseTheme.gradStops.slice(1)];
          }
        }
      }
      if (HEX6_RE.test(String(qc.ink || "").trim())) {
        baseTheme.ink = String(qc.ink).trim().toLowerCase();
        baseTheme.mute = mix(baseTheme.ink, baseTheme.bg, 0.25);
        baseTheme.hi = mix(baseTheme.ink, "#ffffff", 0.4);
      }
      if (HEX6_RE.test(String(qc.tape || "").trim())) {
        baseTheme.tape = String(qc.tape).trim().toLowerCase();
        baseTheme.te = mix(baseTheme.tape, "#000000", 0.25);
      }
      if (qc.pa === true) {
        delete baseTheme.fixed;
        delete baseTheme.bt;
      } else if (HEX6_RE.test(String(qc.acc || "").trim())) {
        const qAcc = String(qc.acc).trim().toLowerCase();
        baseTheme.fixed = qAcc;
        baseTheme.bt = lum(qAcc) > 0.52 ? "#111" : "#fff";
      }
      if (qc.grad !== void 0) {
        baseTheme.grad = qc.grad ? 1 : 0;
        if (qc.grad && !baseTheme.gs) baseTheme.gs = baseTheme.bg || "#0b0b10";
        if (qc.grad && !baseTheme.gl) baseTheme.gl = lum(baseTheme.gs) < 0.45 ? 0.45 : 0.72;
      }
      if (qcStops && qcStops.length >= 2) {
        baseTheme.grad = 1;
        baseTheme.gradStops = qcStops;
        baseTheme.gs = qcStops[0];
        if (baseTheme.gradType !== "radial") {
          baseTheme.gradType = qcStops.length >= 4 ? "multi" : qcStops.length === 3 ? "triple" : "";
        }
      }
    }
    const pal = c0.palette && typeof c0.palette === "object" ? c0.palette : null;
    const tapeHex = typeof c0.tape === "string" && HEX6_RE.test(c0.tape.trim()) ? c0.tape.trim().toLowerCase() : "";
    let theme = baseTheme;
    if (pal || tapeHex) {
      const accHex = HEX6_RE.test(String(pal?.acc || "").trim()) ? String(pal.acc).trim().toLowerCase() : HEX6_RE.test(String(pal?.fixed || "").trim()) ? String(pal.fixed).trim().toLowerCase() : baseTheme.fixed;
      theme = {
        ...baseTheme,
        ...HEX6_RE.test(String(pal?.bg || "").trim()) ? { bg: String(pal.bg).trim().toLowerCase() } : {},
        ...HEX6_RE.test(String(pal?.ink || "").trim()) ? { ink: String(pal.ink).trim().toLowerCase() } : {},
        ...HEX6_RE.test(String(pal?.mute || "").trim()) ? { mute: String(pal.mute).trim().toLowerCase() } : {},
        ...HEX6_RE.test(String(pal?.ph || "").trim()) ? { ph: String(pal.ph).trim().toLowerCase() } : {},
        ...HEX6_RE.test(String(pal?.frame || "").trim()) ? { frame: String(pal.frame).trim().toLowerCase() } : {},
        ...HEX6_RE.test(String(pal?.bt || "").trim()) ? { bt: String(pal.bt).trim().toLowerCase() } : {},
        ...pal?.grad !== void 0 ? { grad: pal.grad ? 1 : 0 } : {},
        ...HEX6_RE.test(String(pal?.gs || "").trim()) ? { gs: String(pal.gs).trim().toLowerCase() } : {},
        ...pal?.gl !== void 0 && Number.isFinite(Number(pal.gl)) ? { gl: Number(pal.gl) } : {},
        ...accHex ? { fixed: accHex } : {},
        ...tapeHex ? { tape: tapeHex, te: mix(tapeHex, "#000000", 0.25) } : {}
      };
      if (pal?.bg && !pal?.ph) theme.ph = mix(theme.bg, theme.ink, 0.12);
      if ((pal?.acc || pal?.fixed) && !pal?.bt && theme.fixed) theme.bt = lum(theme.fixed) > 0.52 ? "#111" : "#fff";
    }
    const resolvedBorder = resolveBorderConfig(cfg, c0);
    const resolvedStampStyle = resolveStampStyle(cfg, c0);
    const design = {
      borderStyle: resolvedBorder.style,
      photoMounts: Array.isArray(c0.photoMounts) && c0.photoMounts.length ? c0.photoMounts.slice(0, 2) : Array.isArray(cfg.photoMounts) ? cfg.photoMounts.slice(0, 2) : [0],
      yearBadge: c0.yearBadge ?? cfg.yearBadge ?? 0,
      yearBadgeWashed: c0.yearBadgeWashed !== void 0 ? Boolean(c0.yearBadgeWashed) : Boolean(cfg.yearBadgeWashed),
      tearStyle: c0.tearStyle ?? cfg.tearStyle ?? 0,
      tearNotches: c0.tearNotches !== void 0 ? Boolean(c0.tearNotches) : cfg.tearNotches,
      centerTitle: c0.centerTitle !== void 0 ? Boolean(c0.centerTitle) : Boolean(cfg.centerTitle),
      photoFilter: c0.photoFilter ?? cfg.photoFilter ?? 0,
      halftone: c0.halftone !== void 0 ? Boolean(c0.halftone) : Boolean(cfg.halftone)
    };
    const titleFontKey = c0.titleFont || cfg.titleFont;
    const subFontKey = c0.subFont || cfg.subFont || "mont";
    const defaultFont = theme.polaroid ? TF.scrawl : theme.min ? TF.mont : TF.pirata;
    const subScaleRaw = Number(c0.subScale ?? cfg.subScale ?? 100);
    const subScale = Number.isFinite(subScaleRaw) ? Math.max(0.65, Math.min(1.35, subScaleRaw > 3 ? subScaleRaw / 100 : subScaleRaw)) : 1;
    const customStops = Array.isArray(c0.gradStops) && c0.gradStops.length >= 2 ? c0.gradStops.map((s) => String(s || "").trim().toLowerCase()).filter((s) => HEX6_RE.test(s)).slice(0, 4) : Array.isArray(cfg.quickColors?.gradStops) && cfg.quickColors.gradStops.length >= 2 ? cfg.quickColors.gradStops : null;
    const gradOffsetsRaw = Array.isArray(c0.gradStopOffsets) && c0.gradStopOffsets.length >= 2 ? c0.gradStopOffsets : Array.isArray(cfg.gradStopOffsets) && cfg.gradStopOffsets.length >= 2 ? cfg.gradStopOffsets : Array.isArray(theme?.gradStopOffsets) && theme.gradStopOffsets.length >= 2 ? theme.gradStopOffsets : null;
    return {
      theme,
      resolvedBorder,
      resolvedStampStyle,
      design,
      stampSize: c0.stampSize ?? cfg.stampSize ?? 100,
      stampAuto: c0.stampAuto !== void 0 ? Boolean(c0.stampAuto) : Boolean(cfg.stampAuto),
      stampColor: HEX6_RE.test(String(c0.stampColor || "").trim()) ? String(c0.stampColor).trim().toLowerCase() : cfg.stampColor || "#d9322f",
      stampWear: c0.stampWear ?? c0.stampStyle?.wear ?? cfg.stampWear ?? 0,
      borderWear: c0.border?.wear !== void 0 ? resolvedBorder.wear : cfg.borderWear || 0,
      titleFont: TF[titleFontKey] || defaultFont,
      titleScale: c0.titleScale ?? cfg.titleScale ?? 0.85,
      subFont: TF[subFontKey] || { f: "Montserrat,Arial,sans-serif", w: 700, k: 0.64 },
      subScale,
      gradMode: String(c0.gradMode || cfg.gradMode || theme.gradType || ""),
      gradStops: customStops && customStops.length >= 2 ? customStops : null,
      gradStopOffsets: gradOffsetsRaw,
      gradientAngle: c0.gradientAngle ?? cfg.gradientAngle ?? 180,
      gradientSpread: c0.gradientSpread ?? cfg.gradientSpread ?? 32,
      gradEnd: HEX6_RE.test(String(pal?.gradEnd || "").trim()) ? String(pal.gradEnd).trim().toLowerCase() : "",
      grain: c0.grain ?? cfg.grain ?? 0,
      edgeWear: c0.edgeWear ?? cfg.edgeWear ?? 0,
      scuffs: c0.scuffs ?? cfg.scuffs ?? 0,
      scuffRotation: c0.scuffRotation !== void 0 && c0.scuffRotation !== "" && Number.isFinite(Number(c0.scuffRotation)) ? Number(c0.scuffRotation) : cfg.scuffRotation !== void 0 && cfg.scuffRotation !== "" && Number.isFinite(Number(cfg.scuffRotation)) ? Number(cfg.scuffRotation) : null,
      paperPattern: VALID_PAPER_PATTERNS.has(c0.paperPattern) ? c0.paperPattern : VALID_PAPER_PATTERNS.has(cfg.paperPattern) ? cfg.paperPattern : "none",
      paperPatternOpacity: c0.paperPatternOpacity ?? cfg.paperPatternOpacity ?? 24,
      paperPatternScale: Math.max(50, Math.min(250, Number(c0.paperPatternScale ?? cfg.paperPatternScale ?? 100) || 100)),
      paperPatternColorMode: ["auto", "accent", "custom", "rainbow"].includes(c0.paperPatternColorMode) ? c0.paperPatternColorMode : ["auto", "accent", "custom", "rainbow"].includes(cfg.paperPatternColorMode) ? cfg.paperPatternColorMode : "auto",
      paperPatternColor: HEX6_RE.test(String(c0.paperPatternColor || "").trim()) ? String(c0.paperPatternColor).trim().toLowerCase() : HEX6_RE.test(String(cfg.paperPatternColor || "").trim()) ? String(cfg.paperPatternColor).trim().toLowerCase() : "#ff5a36",
      paperPatternSeed: Number.isFinite(Number(c0.paperPatternSeed)) && Number(c0.paperPatternSeed) > 0 ? Math.round(Number(c0.paperPatternSeed)) : Number.isFinite(Number(cfg.paperPatternSeed)) && Number(cfg.paperPatternSeed) > 0 ? Math.round(Number(cfg.paperPatternSeed)) : 101,
      cornerHardware: normalizeCornerHardware(c0.cornerHardware || cfg.cornerHardware || "none", "none")
    };
  }
  function renderNfcBadge({ CW: CW2, D = 0, accent, theme = {}, style = "", withYt = true, scale = 1, anchorY = null }) {
    const sc = Math.max(0.5, Math.min(2, Number(scale) || 1));
    const anchorX = CW2 - 20;
    const resolvedY = anchorY !== null ? anchorY : 209 + D;
    const scaleAttr = sc !== 1 ? ` scale(${sc.toFixed(2)})` : "";
    const mode = ["nfc", "ytmusic", "spotify", "applemusic"].includes(style) ? style : withYt ? "ytmusic" : "nfc";
    const waveArcs = [
      "M-0.20 -1.74A2.5 2.5 0 0 1 -0.20 1.74",
      "M1.24 -3.13A4.5 4.5 0 0 1 1.24 3.13",
      "M2.68 -4.52A6.5 6.5 0 0 1 2.68 4.52"
    ].map((d) => `<path d="${d}" fill="none" stroke="${accent}" stroke-width=".92" stroke-linecap="round"/>`).join("");
    const outerArc = mode === "nfc" ? "M-6.30 -4.93A8.0 8.0 0 1 1 -6.30 4.93" : "M-5.14 -6.13A8.0 8.0 0 1 1 -5.14 6.13";
    const ringMarkup = `<path d="${outerArc}" fill="none" stroke="${accent}" stroke-width=".96" stroke-linecap="round"/>${waveArcs}`;
    let leftMark = "";
    if (mode === "ytmusic") {
      leftMark = `<g transform="translate(-7.2 0)"><circle r="4.0" fill="${theme.nc || "#d9322f"}"/><circle r="2.82" fill="none" stroke="${theme.np || "#fff"}" stroke-width=".58"/><path d="M-.88 -1.42L1.52 0L-.88 1.42Z" fill="${theme.np || "#fff"}"/></g>`;
    } else if (mode === "spotify") {
      leftMark = `<g transform="translate(-7.2 0)"><circle r="4.0" fill="#1db954"/><path d="M-1.95 -1.08Q.1 -1.92 2.05 -.7" fill="none" stroke="#fff" stroke-width=".8" stroke-linecap="round"/><path d="M-1.62 .14Q.1 -.56 1.75 .44" fill="none" stroke="#fff" stroke-width=".68" stroke-linecap="round"/><path d="M-1.26 1.28Q.1 .72 1.42 1.5" fill="none" stroke="#fff" stroke-width=".58" stroke-linecap="round"/></g>`;
    } else if (mode === "applemusic") {
      leftMark = `<g transform="translate(-7.2 0)"><rect x="-3.9" y="-3.9" width="7.8" height="7.8" rx="1.9" fill="#fa243c"/><path d="M-.8 1.55V-1.5L1.82 -2.0V1.05" fill="none" stroke="#fff" stroke-width=".78" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="-1.38" cy="1.6" rx=".92" ry=".68" fill="#fff"/><ellipse cx="1.22" cy="1.1" rx=".92" ry=".68" fill="#fff"/></g>`;
    } else {
      leftMark = `<text x="-1.8" y="1.8" text-anchor="end" fill="${accent}" stroke="none" font-size="5.2" font-weight="800" letter-spacing=".22" ${FT2}>NFC</text>`;
    }
    const cls = mode === "nfc" ? "nfc-only" : `nfc-${mode}`;
    return `<g class="nfc-badge ${cls}" transform="translate(${(anchorX - 8).toFixed(2)} ${resolvedY})${scaleAttr}">${ringMarkup}${leftMark}</g>`;
  }
  function cropMarksSvg({ CW: CW2, CH, bl, isVisiting = false, MX = 24, MY = 24 }) {
    const tick = isVisiting && Math.min(MX, MY) < 18 ? Math.max(4, Math.floor(Math.min(MX, MY) - bl - 2)) : 7;
    let mk = "";
    [[0, 0, -1, -1], [CW2, 0, 1, -1], [0, CH, -1, 1], [CW2, CH, 1, 1]].forEach(([mx, my, dx, dy]) => {
      const o = bl + 2;
      mk += `<path d="M${mx + dx * o} ${my}h${dx * tick}M${mx} ${my + dy * o}v${dy * tick}" stroke="#000" stroke-width=".4" fill="none"/>`;
    });
    return mk;
  }
  function resolveCardQrPlacement(c0 = {}, cfg = {}) {
    const qrText = String(c0?.qrText || "").trim();
    if (!qrText) return { qrText: "", side: "none" };
    const hasBacks = cfg.qrBackAllowed !== void 0 ? Boolean(cfg.qrBackAllowed) : Boolean(cfg.cardBack);
    return { qrText, side: hasBacks ? "back" : "front" };
  }
  function renderCard(c0, i, cfg) {
    const { K = 1, CH = 239, COLS = 3, PER = 9, GX = 22, GY = 20, MX = 0, MY = 0, CWp = 170, CHp = 239, isVisiting = false, orientation = "landscape" } = cfg.lay || {};
    const c = {
      ...c0,
      title: c0.title || "Add name",
      genre: c0.genre || "Genre",
      loc: c0.loc || "Place",
      year: c0.year || "Year"
    };
    const li = i % PER, col = li % COLS, row = Math.floor(li / COLS);
    const x = cfg.one ? 0 : MX + col * (CWp + GX);
    const y = cfg.one ? 0 : MY + row * (CHp + GY);
    const bleedMm = Number.isFinite(Number(cfg.bleedMm)) ? Math.max(0, Math.min(6, Number(cfg.bleedMm))) : 3;
    const bl = cfg.allowSingleBleed ? cfg.bleed ? bleedMm * 2.83465 / K : 0 : cfg.one ? 0 : cfg.bleed ? bleedMm / K : 0;
    const D = CH - 239;
    const resolved = resolveCardRenderOptions(c0, cfg);
    const T = resolved.theme;
    const design = resolved.design;
    const customAccent = HEX6_RE.test(String(c0.accent || "").trim()) ? String(c0.accent).trim().toLowerCase() : "";
    const effS = Math.min(1, Math.max(customAccent ? 0 : T.sm || 0, c.s ?? 0.75));
    const effL = T.l || 0.52;
    const A = T.fixed || customAccent || hsl(c.h ?? 35, effS, effL);
    const bgF = T.grad ? `url(#bgg${i})` : T.bg;
    const ink = T.ink, mute = T.mute;
    const accLum = T.fixed || customAccent ? lum(T.fixed || customAccent) : hslLum(c.h ?? 35, effS, effL);
    const bt = T.bt || (accLum > 0.52 ? "#111" : "#fff");
    const isPolaroid = !isVisiting && Boolean(T.polaroid) && cfg.minimalLayout !== true;
    const odd = i % 2;
    const { PX, PY, PS, PH } = getCardPhotoRect({ isPolaroid, isVisiting, orientation, CH });
    const PB = PY + PH, PM = PX + PS / 2, PMY = PY + PH / 2;
    const photoSrc = c.img || c.imgUrl || "";
    const b = photoSrc && fitBox(c, CH, PS, PH);
    const emptyPhotoSize = isVisiting && orientation === "landscape" ? 5.5 : 9;
    const emptyPhotoLabel = isVisiting ? "Logo / photo" : "Add photo";
    const ph = photoSrc ? `<g clip-path="url(#cc${i})"><image id="photo${i}" href="${esc2(photoSrc)}" referrerpolicy="no-referrer" ${b ? `x="${(PX + PS / 2 - b.w / 2 + (c.px || 0) / 100 * b.mx).toFixed(2)}" y="${(PMY - b.h / 2 + (c.py || 0) / 100 * b.my).toFixed(2)}" width="${b.w.toFixed(2)}" height="${b.h.toFixed(2)}" preserveAspectRatio="xMidYMid slice"` : `x="${PX}" y="${PY}" width="${PS}" height="${PH}" preserveAspectRatio="xMidYMid slice"`}${design.photoFilter ? ` filter="url(#np${i})"` : ""}/></g>` : `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="${T.ph}"/><text x="${PM}" y="${PMY}" text-anchor="middle" fill="${isPolaroid ? T.hi || "#ffffff" : A}"${isPolaroid ? ' opacity=".65"' : ""} font-size="${emptyPhotoSize}" ${FT2}>${emptyPhotoLabel}</text>`;
    const tp = isVisiting ? design.photoMounts?.includes(3) ? "" : mount(0, PX, PY, PS, PB, odd, i, A, { ...T, mounts: design.photoMounts }) : mount(0, PX, PY, PS, PB, odd, i, A, { ...T, mounts: design.photoMounts });
    const ss = (resolved.stampSize || 100) / 100;
    const rn = (k) => {
      const v = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const skw = c0.sk || cfg.stampShape || "round";
    const sk = skw === "mixed" ? SKINDS[Math.floor(rn(4) * SKINDS.length)] : skw;
    const sco = resolved.stampAuto ? A : resolved.stampColor;
    const resolvedStampStyle = resolved.resolvedStampStyle;
    const st0 = resolveStampTransform({ index: i, stampIndex: 0, CW, CH, stampSize: resolved.stampSize || 100, override: c0.stampPos });
    const st0Scale = st0.isOverridden ? Number(st0.scale.toFixed(3)) : ss;
    const cardStampYear = c0.stampYear !== void 0 ? String(c0.stampYear) : cfg.stampYear || "2026";
    const cardStamp2 = c0.stamp2 !== void 0 ? String(c0.stamp2) : cfg.stamp2 || "";
    const cardNfc = c0.nfc !== void 0 ? Boolean(c0.nfc) : Boolean(cfg.nfc);
    const cardNfcStyle = c0.nfcStyle || cfg.nfcStyle || "";
    const cardNfcWithYt = c0.nfcWithYt !== void 0 ? Boolean(c0.nfcWithYt) : cfg.nfcWithYt !== false;
    const cardNfcScale = c0.nfcScale !== void 0 ? Number(c0.nfcScale) || 100 : Number(cfg.nfcScale ?? 100) || 100;
    const cardPunchHole = c0.punchHole !== void 0 ? Boolean(c0.punchHole) : Boolean(cfg.punchHole);
    const cardDoors = c0.doors !== void 0 ? String(c0.doors) : cfg.doors || "Doors 7PM";
    const cardSide = c0.side !== void 0 ? String(c0.side) : cfg.side || "Dope-Amine";
    const cardAdmit = c0.admitText !== void 0 ? String(c0.admitText) : cfg.admitText !== void 0 ? String(cfg.admitText) : "★ ADMIT ONE";
    const cardPass = c0.passText !== void 0 ? String(c0.passText) : cfg.passText !== void 0 ? String(cfg.passText) : "";
    const stamp = skw === "none" ? "" : renderStampMarkup({
      shapeKey: sk,
      text: c0.stx || cfg.stamp || "Soul Fuel",
      year: cardStampYear,
      scale: st0Scale,
      px: st0.x,
      py: st0.y,
      rotation: st0.r,
      color: sco,
      wear: resolved.stampWear,
      filterId: `ink${i}`,
      idAttr: cfg.moveStamps && (!cfg.one || cfg.interactive) ? `st0-${i}` : "",
      style: resolvedStampStyle,
      themeBg: T.bg
    });
    const rawExtra = Array.isArray(c0.extraStamps) && c0.extraStamps.length ? sanitizeExtraStamps(c0.extraStamps) : Array.isArray(cfg.extraStamps) && cfg.extraStamps.length ? sanitizeExtraStamps(cfg.extraStamps) : cardStamp2 ? [{ id: "xs_legacy", text: cardStamp2, shape: "rect", year: "", fillMode: "inherit", autoColor: true, scale: 85, r: 0 }] : [];
    const st1 = resolveStampTransform({
      index: i,
      stampIndex: 1,
      CW,
      CH,
      stampSize: resolved.stampSize || 100,
      override: c0.stamp2Pos || (rawExtra[0]?.x !== void 0 ? { x: rawExtra[0].x, y: rawExtra[0].y, r: rawExtra[0].r, scale: (rawExtra[0].scale || 85) / 85 } : null)
    });
    const extraStampsMarkup = rawExtra.map((xs, idx) => {
      if (!String(xs.text || "").trim()) return "";
      const xsOverride = idx === 0 && c0.stamp2Pos ? c0.stamp2Pos : xs.x !== void 0 ? { x: xs.x, y: xs.y, r: xs.r, scale: (xs.scale || 85) / 85 } : null;
      const xform = resolveStampTransform({
        index: i,
        stampIndex: idx + 1,
        CW,
        CH,
        stampSize: resolved.stampSize || 100,
        override: xsOverride
      });
      const effScale = xform.isOverridden ? Number(xform.scale.toFixed(3)) : ss * ((xs.scale || 85) / 100);
      const effRot = xsOverride ? xform.r : xform.r + (Number(xs.r) || 0);
      const xsStyle = xs.fillMode && xs.fillMode !== "inherit" ? { ...resolvedStampStyle, fillMode: xs.fillMode } : resolvedStampStyle;
      const xsColor = xs.autoColor === false && xs.color ? xs.color : sco;
      return renderStampMarkup({
        shapeKey: xs.shape || "rect",
        text: xs.text,
        year: xs.year || "",
        scale: effScale,
        px: xform.x,
        py: xform.y,
        rotation: effRot,
        color: xsColor,
        wear: resolved.stampWear,
        filterId: `ink${i}`,
        idAttr: idx === 0 && cfg.moveStamps && (!cfg.one || cfg.interactive) ? `st1-${i}` : "",
        style: xsStyle,
        themeBg: T.bg
      });
    }).join("");
    const mkStUi = (si, st, sz) => {
      const bw2 = Math.max(28, 42 * sz);
      const bh = Math.max(28, 36 * sz);
      const hw = Math.max(116, bw2 + 16);
      const hh = Math.max(116, bh + 16);
      const rotY = -bh / 2 - 18;
      const isSel = cfg.selectedCard === i && (cfg.selectedStamp ?? 0) === si;
      const label = `Card ${i + 1} ${si === 0 ? "primary" : "second"} stamp position`;
      const vText = `${Math.round(st.nx * 100)}% across, ${Math.round(st.ny * 100)}% down, ${Math.round(st.r)} degrees`;
      return `<g class="st-ui${isSel ? " is-selected" : ""}" data-ci="${i}" data-si="${si}" transform="translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) rotate(${st.r.toFixed(1)})"><rect class="st-outline" x="${(-bw2 / 2).toFixed(1)}" y="${(-bh / 2).toFixed(1)}" width="${bw2.toFixed(1)}" height="${bh.toFixed(1)}" rx="3"/><line class="st-rot-stem" x1="0" y1="${(-bh / 2).toFixed(1)}" x2="0" y2="${rotY.toFixed(1)}"/><rect class="st-hit" data-ci="${i}" data-si="${si}" tabindex="0" role="slider" aria-label="${label}" aria-valuetext="${vText}" x="${(-hw / 2).toFixed(1)}" y="${(-hh / 2).toFixed(1)}" width="${hw.toFixed(1)}" height="${hh.toFixed(1)}" fill="transparent"/><circle class="st-rot-hit" data-ci="${i}" data-si="${si}" cx="0" cy="${rotY.toFixed(1)}" r="56" fill="transparent"/><circle class="st-rot-knob" cx="0" cy="${rotY.toFixed(1)}" r="4.8"/></g>`;
    };
    const firstExtraHasText = Boolean(rawExtra[0] && String(rawExtra[0].text || "").trim());
    const st1Scale = st1.isOverridden ? Number(st1.scale.toFixed(3)) : ss * ((rawExtra[0]?.scale || 85) / 100);
    const stampUi = cfg.moveStamps && (!cfg.one || cfg.interactive) ? `${skw === "none" ? "" : mkStUi(0, st0, st0Scale)}${firstExtraHasText ? mkStUi(1, st1, st1Scale) : ""}` : "";
    const tf = resolved.titleFont;
    const sf = resolved.subFont;
    const subScale = resolved.subScale || 1;
    const grVal = resolved.grain, ewVal = resolved.edgeWear, scVal = resolved.scuffs;
    const scAngle = resolved.scuffRotation !== null ? resolved.scuffRotation : Math.round(rn(5) * 60 - 30);
    const paperPat = renderPaperPatternBg({
      uid: i,
      CW,
      CH,
      bl,
      bgHex: T.bg,
      paperPattern: resolved.paperPattern,
      paperPatternOpacity: resolved.paperPatternOpacity,
      paperPatternScale: resolved.paperPatternScale,
      paperPatternColorMode: resolved.paperPatternColorMode,
      paperPatternColor: resolved.paperPatternColor,
      accent: A,
      paperPatternSeed: resolved.paperPatternSeed
    });
    const tex = renderPaperSurfaceFx({
      uid: i,
      CW,
      CH,
      bgHex: T.bg,
      grain: grVal,
      edgeWear: ewVal,
      scuffs: scVal,
      scuffRotation: scAngle,
      seedBase: i + 5
    });
    const qrPlan = isVisiting ? { qrText: "", side: "none" } : resolveCardQrPlacement(c0, cfg);
    const showFrontQr = qrPlan.side === "front";
    let nfc = cardNfc && !showFrontQr ? renderNfcBadge({
      CW,
      D,
      accent: A,
      theme: T,
      style: cardNfcStyle,
      withYt: cardNfcWithYt,
      scale: cardNfcScale / 100,
      anchorY: isVisiting ? CH - 15 : null
    }) : "";
    if (cardPunchHole) {
      nfc += `<g aria-label="NFC punch hole" transform="translate(${CW / 2} ${PMY})"><circle r="3.4" fill="#fff" stroke="${T.frame}" stroke-width=".6"/><circle r="1.7" fill="#e7e4dc" stroke="${A}" stroke-width=".35"/></g>`;
    }
    const mk = cfg.cropMarks && !cfg.one ? cropMarksSvg({ CW, CH, bl, isVisiting, MX, MY }) : "";
    const isAlbum = c0.kind === "album";
    const gl = isAlbum ? String(c0.loc || "").trim() || String(c0.genre || "").trim() || "Artist" : `${c.genre} · ${c.loc}`;
    const defaultLeftMargin = `${c0.year || "0000"}-${c0.code || abbr(isAlbum ? c0.loc || c0.title : c0.title) || "XXXX"}`;
    const customLeft = c0.leftMargin !== void 0 ? String(c0.leftMargin) : cfg.leftMargin !== void 0 ? String(cfg.leftMargin) : "";
    const leftMarginText = customLeft.trim() ? customLeft.trim() : defaultLeftMargin;
    const sc = renderCornerHardware({ style: resolved.cornerHardware, index: i, CW, CH, accent: A, theme: T });
    const bw = `EST. ${c.year}`.length * 4.5, bdg = design.yearBadge, pf = design.tearStyle, tcn = design.centerTitle ? 1 : 0;
    const washed = Boolean(design.yearBadgeWashed);
    const tx = tcn ? CW / 2 : 17, ta = tcn ? ' text-anchor="middle"' : "";
    const badgeFill = bdg === 2 ? "none" : washed ? A : A;
    const badgeFillOp = washed && bdg !== 2 ? ' fill-opacity=".22"' : "";
    const badgeStroke = bdg === 2 || washed ? ` stroke="${A}" stroke-width="${washed ? ".7" : ".8"}"${washed ? ' stroke-opacity=".62"' : ""}` : "";
    const badgeTextFill = bdg === 2 || washed ? A : bt;
    const badgeGroupOp = washed ? ' opacity=".85"' : "";
    const badge = `<g${badgeGroupOp}><rect x="17" y="168" width="${(bw + 9).toFixed(1)}" height="10" rx="${bdg === 1 ? 5 : 0}" fill="${badgeFill}"${badgeFillOp}${badgeStroke}/><text x="21.5" y="175.2" fill="${badgeTextFill}" font-size="6" font-weight="800" textLength="${bw.toFixed(1)}" lengthAdjust="spacingAndGlyphs" ${FT2}>EST. ${esc2(c.year)}</text></g>`;
    const showNotches = design.tearNotches !== void 0 ? Boolean(design.tearNotches) : pf !== 2;
    const perf = `<path d="M9 161H${CW - 9}" stroke="${mute}" stroke-width="${pf === 1 ? 1.3 : 0.6}"${pf === 0 ? ' stroke-dasharray="2 2"' : pf === 1 ? ' stroke-dasharray="0.1 3" stroke-linecap="round"' : ""}/>` + (showNotches ? `<circle cx="0" cy="161" r="3.6" fill="#fff"/><circle cx="${CW}" cy="161" r="3.6" fill="#fff"/>` : "");
    const drag = cfg.drag && (!cfg.one || cfg.interactive) ? `<rect class="pp" data-ci="${i}" x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="transparent"/>` : "";
    const cleanTitle = String(c.title || "Add name");
    const titleLayoutResult = titleLayout(cleanTitle, tf, 136, resolved.titleScale);
    const titleLines = titleLayoutResult.lines;
    const titleSize = titleLayoutResult.size;
    const titleMarkup = titleLayoutResult.wrapped ? titleLines.map(
      (line, lineIndex) => `<text x="${tx}" y="${(191 + lineIndex * 11).toFixed(1)}"${ta} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${titleSize.toFixed(1)}" letter-spacing=".6">${U2(line)}</text>`
    ).join("") : `<text x="${tx}" y="199"${ta} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${titleSize.toFixed(1)}" letter-spacing=".6">${U2(titleLines[0])}</text>`;
    const resolvedBorder = resolved.resolvedBorder;
    const borderRendered = renderBorder({
      index: i,
      CW,
      CH,
      accent: A,
      theme: T,
      border: resolvedBorder,
      scope: cfg.borderScope || "",
      seed: i + 21
    });
    const gradDef = renderGradDef(T, i, CH, resolved.gradientAngle, resolved.gradientSpread, c.h ?? 35, c.s ?? 0.75, resolved.gradEnd, Boolean(customAccent), resolved.gradMode, resolved.gradStops, resolved.gradStopOffsets);
    const waveMarkup = renderWaveOverlay(T, resolved.gradMode, CH, bl, A);
    let grayDef = "";
    if (design.photoFilter) {
      const fId = Number(design.photoFilter);
      let innerFilter = `<feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.3" intercept="-.12"/><feFuncG type="linear" slope="1.3" intercept="-.12"/><feFuncB type="linear" slope="1.3" intercept="-.12"/></feComponentTransfer>`;
      if (fId === 2) {
        innerFilter = `<feColorMatrix type="matrix" values="0.393 0.769 0.189 0 0 0.349 0.686 0.168 0 0 0.272 0.534 0.131 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="1.25" intercept="-.10"/><feFuncG type="linear" slope="1.25" intercept="-.10"/><feFuncB type="linear" slope="1.25" intercept="-.10"/></feComponentTransfer>`;
      } else if (fId === 3) {
        innerFilter = `<feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.85" intercept="-.35"/><feFuncG type="linear" slope="1.85" intercept="-.35"/><feFuncB type="linear" slope="1.85" intercept="-.35"/></feComponentTransfer>`;
      } else if (fId === 4) {
        innerFilter = `<feColorMatrix type="saturate" values="0" result="bw"/><feColorMatrix in="bw" type="matrix" values="0.18 0 0 0 0.03 0.48 0 0 0 0.09 0.88 0 0 0 0.22 0 0 0 1 0"/>`;
      } else if (fId === 5) {
        const nHex = parseInt(String(A || "#ff5a36").replace("#", ""), 16) || 0;
        const ar = (nHex >> 16 & 255) / 255;
        const ag = (nHex >> 8 & 255) / 255;
        const ab = (nHex & 255) / 255;
        innerFilter = `<feColorMatrix type="saturate" values="0" result="bw"/><feComponentTransfer in="bw"><feFuncR type="table" tableValues="${(ar * 0.38).toFixed(2)} ${Math.min(1, ar * 0.75 + 0.25).toFixed(2)} 1"/><feFuncG type="table" tableValues="${(ag * 0.38).toFixed(2)} ${Math.min(1, ag * 0.75 + 0.25).toFixed(2)} 1"/><feFuncB type="table" tableValues="${(ab * 0.38).toFixed(2)} ${Math.min(1, ab * 0.75 + 0.25).toFixed(2)} 1"/></feComponentTransfer>`;
      }
      grayDef = `<filter id="np${i}" color-interpolation-filters="sRGB">${innerFilter}</filter>`;
    }
    const halftoneDef = design.halftone ? `<pattern id="ht${i}" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="1.2" cy="1.2" r=".6" fill="#000" opacity=".3"/></pattern>` : "";
    const borderDefs = borderRendered.isLegacy ? inkFilter("bd" + i, i + 21, resolved.borderWear) : borderRendered.defs;
    if (isVisiting) {
      const vcName = String(c0.title || "Your Name");
      const vcRole = String(c0.role !== void 0 ? c0.role : c0.genre || "").trim();
      const vcCompany = String(c0.company !== void 0 ? c0.company : c0.loc || "").trim();
      const vcPhone = String(c0.phone || "").trim();
      const vcEmail = String(c0.email || "").trim();
      const vcWebsite = String(c0.website || "").trim();
      const vcAddress = String(c0.address || "").trim();
      const vcBadge = c0.vcBadge || cfg.vcBadge || "qr-nfc";
      const showQr = vcBadge === "qr-nfc" || vcBadge === "qr";
      const showNfc = cardNfc && (vcBadge === "qr-nfc" || vcBadge === "nfc");
      const vcNfc = showNfc ? renderNfcBadge({
        CW,
        D: 0,
        accent: A,
        theme: T,
        style: cardNfcStyle,
        withYt: cardNfcWithYt,
        scale: cardNfcScale / 100,
        anchorY: CH - 15
      }) : "";
      const qrPayload = String(c0.qrText || vcWebsite || (vcEmail ? `mailto:${vcEmail}` : "") || vcPhone || vcName).trim();
      const isPort = orientation === "portrait";
      const qrSize = isPort ? 26 : 24;
      const qrX = isPort ? 16 : 11;
      const qrY = isPort ? CH - 37 : CH - 34;
      const vcQr = showQr && qrPayload ? renderQrSvgMarkup(qrPayload, { x: qrX, y: qrY, size: qrSize, fg: ink, bg: "#ffffff", radius: 1.5 }) : "";
      const contacts = [
        vcPhone && ["P", vcPhone],
        vcEmail && ["E", vcEmail],
        vcWebsite && ["W", vcWebsite],
        vcAddress && ["A", vcAddress]
      ].filter(Boolean);
      let vcTextMarkup = "";
      if (!isPort) {
        const colX = design.centerTitle ? 108 : 57;
        const colTa = design.centerTitle ? ' text-anchor="middle"' : "";
        const colW = 100;
        const nameLayout = titleLayout(vcName, tf, colW, Math.min(resolved.titleScale, 0.85));
        const nameSz = Math.min(11.5, nameLayout.size);
        const nameMarkup = nameLayout.wrapped ? nameLayout.lines.map(
          (line, idx) => `<text x="${colX}" y="${(18.5 + idx * 10.5).toFixed(1)}"${colTa} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${nameSz.toFixed(1)}" letter-spacing=".4">${esc2(line)}</text>`
        ).join("") : `<text x="${colX}" y="22.5"${colTa} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${nameSz.toFixed(1)}" letter-spacing=".4">${esc2(nameLayout.lines[0])}</text>`;
        const roleStr = [vcRole, vcCompany].filter(Boolean).join(" · ");
        const subBaseY = nameLayout.wrapped ? 38.5 : 33;
        const roleLayout = subtitleLayout(roleStr, 5.2, colW);
        const roleMarkup = roleStr ? roleLayout.wrapped ? roleLayout.lines.map((line, li2) => `<text x="${colX}" y="${(subBaseY + li2 * 6.8).toFixed(1)}"${colTa} fill="${li2 === 0 ? A : mute}" font-size="${roleLayout.size.toFixed(1)}" font-weight="700" letter-spacing=".3" ${FT2}>${esc2(line)}</text>`).join("") : `<text x="${colX}" y="${subBaseY}"${colTa} fill="${A}" font-size="${fit2(roleStr, 5.2, colW)}" font-weight="700" letter-spacing=".3" ${FT2}>${esc2(roleStr)}</text>` : "";
        const divY = Math.min(50, roleLayout.wrapped ? subBaseY + 11 : subBaseY + 6.5);
        const divX1 = design.centerTitle ? colX - 18 : colX;
        const divLine = `<path d="M${divX1} ${divY.toFixed(1)}h36" stroke="${A}" stroke-width=".9" stroke-opacity=".8" fill="none"/>`;
        const cStart = divY + 8;
        const cAvail = Math.max(20, CH - 10 - cStart);
        const cStep = contacts.length > 1 ? Math.min(8.2, cAvail / contacts.length) : 8.2;
        const contactMarkup = contacts.map(([tag, val], idx) => {
          const cy = cStart + idx * cStep;
          const maxRowW = showNfc && cy >= CH - 25 ? 74 : colW;
          const label = `${tag}: ${val}`;
          const fSz = fit2(label, 4.7, maxRowW);
          return `<text x="${colX}" y="${cy.toFixed(1)}"${colTa} fill="${mute}" font-size="${fSz}" font-weight="500" ${FT2}><tspan fill="${A}" font-weight="800">${tag} </tspan>${esc2(val)}</text>`;
        }).join("");
        vcTextMarkup = `${nameMarkup}${roleMarkup}${divLine}${contactMarkup}`;
      } else {
        const txP = design.centerTitle ? CW / 2 : 16;
        const taP = design.centerTitle ? ' text-anchor="middle"' : "";
        const nameLayout = titleLayout(vcName, tf, 136, resolved.titleScale);
        const nameSz = Math.min(13.5, nameLayout.size);
        const nameMarkup = nameLayout.wrapped ? nameLayout.lines.map(
          (line, idx) => `<text x="${txP}" y="${(136 + idx * 12).toFixed(1)}"${taP} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${nameSz.toFixed(1)}" letter-spacing=".5">${esc2(line)}</text>`
        ).join("") : `<text x="${txP}" y="139"${taP} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${nameSz.toFixed(1)}" letter-spacing=".5">${esc2(nameLayout.lines[0])}</text>`;
        const roleStr = [vcRole, vcCompany].filter(Boolean).join(" · ");
        const subBaseY = nameLayout.wrapped ? 158 : 151;
        const roleLayout = subtitleLayout(roleStr, 5.5, 136);
        const roleMarkup = roleStr ? roleLayout.wrapped ? roleLayout.lines.map((line, li2) => `<text x="${txP}" y="${(subBaseY + li2 * 7.5).toFixed(1)}"${taP} fill="${li2 === 0 ? A : mute}" font-size="${roleLayout.size.toFixed(1)}" font-weight="700" letter-spacing=".3" ${FT2}>${esc2(line)}</text>`).join("") : `<text x="${txP}" y="${subBaseY}"${taP} fill="${A}" font-size="${fit2(roleStr, 5.5, 136)}" font-weight="700" letter-spacing=".3" ${FT2}>${esc2(roleStr)}</text>` : "";
        const divY = roleLayout.wrapped ? subBaseY + 13 : subBaseY + 8;
        const divLine = `<path d="M${design.centerTitle ? CW / 2 - 18 : 16} ${divY.toFixed(1)}h36" stroke="${A}" stroke-width=".9" stroke-opacity=".8" fill="none"/>`;
        const cStart = divY + 10;
        const cAvail = Math.max(36, CH - 44 - cStart);
        const cStep = contacts.length > 1 ? Math.min(10.5, cAvail / contacts.length) : 10.5;
        const contactMarkup = contacts.map(([tag, val], idx) => {
          const cy = cStart + idx * cStep;
          const label = `${tag}: ${val}`;
          const fSz = fit2(label, 5.1, 136);
          return `<text x="${txP}" y="${cy.toFixed(1)}"${taP} fill="${mute}" font-size="${fSz}" font-weight="500" ${FT2}><tspan fill="${A}" font-weight="800">${tag} </tspan>${esc2(val)}</text>`;
        }).join("");
        vcTextMarkup = `${nameMarkup}${roleMarkup}${divLine}${contactMarkup}`;
      }
      const vcPhotoBorder = c.img || !T.min ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="none" stroke="${T.frame}" stroke-width=".85"/>` : "";
      return `<g data-ci="${i}" data-kind="visiting" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})">
     <defs>${gradDef}${paperPat.def}${inkFilter("ink" + i, i + 3, resolved.stampWear)}${borderDefs}${grayDef}${halftoneDef}
     <clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath>
     <clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs>
     <g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>
     ${borderRendered.markup}${sc}${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}${vcPhotoBorder}${tp}
     ${vcTextMarkup}${vcQr}${vcNfc}${tex}${stamp}${extraStampsMarkup}${drag}${mk}${stampUi}</g>`;
    }
    const isMinimal = cfg.minimalLayout === true || Boolean(T.min);
    const frontQrSize = isPolaroid ? 22 : 23;
    const frontQrX = Number((CW - (isPolaroid ? 12 : 14) - frontQrSize).toFixed(2));
    const frontQrY = Number((CH - (isPolaroid ? 10 : 11) - frontQrSize).toFixed(2));
    const frontQrMarkup = showFrontQr ? `<g class="card-qr card-qr-front">${renderQrSvgMarkup(qrPlan.qrText, { x: frontQrX, y: frontQrY, size: frontQrSize, fg: "#111111", bg: "#ffffff", radius: 1.5 })}<rect x="${frontQrX.toFixed(1)}" y="${frontQrY.toFixed(1)}" width="${frontQrSize.toFixed(1)}" height="${frontQrSize.toFixed(1)}" rx="1.5" fill="none" stroke="${T.frame}" stroke-opacity=".28" stroke-width=".45"/></g>` : "";
    if (isMinimal) {
      const useCustomMinimalBorder = resolvedBorder.style !== 0 || hasBorderOverrides(resolvedBorder);
      const minimalBorderDefs = useCustomMinimalBorder ? borderDefs : "";
      const minimalBorderMarkup = useCustomMinimalBorder ? borderRendered.markup : `<rect x=".25" y=".25" width="${CW - 0.5}" height="${CH - 0.5}" fill="none" stroke="${T.frame}" stroke-width=".5"/>`;
      const minimalTitleMarkup = titleLayoutResult.wrapped ? titleLines.map((line, lineIndex) => `<text x="${tx}" y="${(185 + lineIndex * 12 + D).toFixed(1)}"${ta} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${titleSize.toFixed(1)}">${esc2(line)}</text>`).join("") : `<text x="${tx}" y="${187 + D}"${ta} fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${titleSize.toFixed(1)}">${esc2(titleLines[0])}</text>`;
      const minimalSubY = titleLayoutResult.wrapped ? 210 + D : 200 + D;
      const minSubMaxW = showFrontQr ? tcn ? 88 : 104 : tcn ? 120 : 136;
      const minSubLayout = isAlbum ? subtitleLayout(gl, 5.4 * subScale, minSubMaxW, sf.k || 0.64) : separateSubtitleLinesLayout(c.genre, c.loc, 5.4 * subScale, minSubMaxW, sf.k || 0.64);
      const minimalSubMarkup = minSubLayout.wrapped ? minSubLayout.lines.map((line, li2) => `<text x="${tx}" y="${(minimalSubY + li2 * 7.5).toFixed(1)}"${ta} fill="${mute}" font-family="${sf.f}" font-size="${minSubLayout.size.toFixed(1)}" font-weight="${sf.w || 500}" letter-spacing=".3">${esc2(line)}</text>`).join("") : `<text x="${tx}" y="${minimalSubY}"${ta} fill="${mute}" font-family="${sf.f}" font-size="${minSubLayout.size.toFixed(1)}" font-weight="${sf.w || 500}" letter-spacing=".3">${esc2(minSubLayout.lines[0])}</text>`;
      const minimalAccentLine = `<path d="M${tcn ? CW / 2 - 10 : 17} ${169 + D}h20" stroke="${ink}" stroke-opacity=".28" stroke-width=".6" fill="none"/>`;
      const minimalCornerHw = c0.cornerHardware ? renderCornerHardware({ style: c0.cornerHardware, index: i, CW, CH, accent: A, theme: T }) : "";
      return `<g data-ci="${i}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})"><defs>${gradDef}${paperPat.def}${minimalBorderDefs}${grayDef}${halftoneDef}<clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath><clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs><g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>${minimalBorderMarkup}${minimalCornerHw}${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}${minimalAccentLine}${minimalTitleMarkup}${minimalSubMarkup}<text x="${tx}" y="${CH - 14}"${ta} fill="${mute}" font-size="5" font-weight="500" letter-spacing=".6" ${FT2}>${esc2(c.year)}</text>${nfc}${tex}${frontQrMarkup}${drag}${mk}</g>`;
    }
    if (isPolaroid) {
      const useCustomPolaroidBorder = resolvedBorder.style !== 0 || hasBorderOverrides(resolvedBorder);
      const polaroidBorderDefs = useCustomPolaroidBorder ? borderDefs : "";
      const polaroidBorderMarkup = useCustomPolaroidBorder ? borderRendered.markup : `<rect x=".3" y=".3" width="${CW - 0.6}" height="${CH - 0.6}" fill="none" stroke="${T.frame}" stroke-width=".6"/>`;
      const polaroidTitleLayout = titleLayout(cleanTitle, tf, 138, resolved.titleScale);
      const polaroidLines = polaroidTitleLayout.lines;
      const polaroidSize = polaroidTitleLayout.size;
      const polaroidTitleMarkup = polaroidTitleLayout.wrapped ? polaroidLines.map(
        (line, lineIndex) => `<text x="${CW / 2}" y="${(188 + lineIndex * 14 + D).toFixed(1)}" text-anchor="middle" fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${polaroidSize.toFixed(1)}" letter-spacing=".4">${esc2(line)}</text>`
      ).join("") : `<text x="${CW / 2}" y="${(195 + D).toFixed(1)}" text-anchor="middle" fill="${ink}" font-family="${tf.f}" font-weight="${tf.w}" font-size="${polaroidSize.toFixed(1)}" letter-spacing=".4">${esc2(polaroidLines[0])}</text>`;
      const yearY = (polaroidTitleLayout.wrapped ? 219 + D : 214 + D).toFixed(1);
      const albumArtist = isAlbum ? String(c0.loc || "").trim() : "";
      const polaroidBottomText = isAlbum && albumArtist ? `${albumArtist}${c0.year === "" ? "" : ` · ${c.year}`}` : c0.year === "" ? "" : String(c.year);
      const yearMarkup = polaroidBottomText ? `<text x="${CW / 2}" y="${yearY}" text-anchor="middle" fill="${mute}" opacity=".85" font-family="${sf.f || tf.f}" font-weight="${sf.w || tf.w}" font-size="${((tf.ys || 8) * subScale).toFixed(1)}" letter-spacing="1.2">${esc2(polaroidBottomText)}</text>` : "";
      const polaroidCornerHw = c0.cornerHardware ? renderCornerHardware({ style: c0.cornerHardware, index: i, CW, CH, accent: A, theme: T }) : "";
      return `<g data-ci="${i}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})"><defs>${gradDef}${paperPat.def}${polaroidBorderDefs}${grayDef}${halftoneDef}<clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath><clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs><g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>${polaroidBorderMarkup}${polaroidCornerHw}${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="none" stroke="${T.frame}" stroke-width=".7"/><path d="M${PX + 0.5} ${PB - 0.5}V${PY + 0.5}H${PX + PS - 0.5}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.1"/>${polaroidTitleMarkup}${yearMarkup}${nfc}${tex}${frontQrMarkup}${drag}${mk}</g>`;
    }
    const subLayout = isAlbum ? subtitleLayout(gl, 5.8 * subScale, tcn ? 72 : 96, sf.k || 0.64) : separateSubtitleLinesLayout(c.genre, c.loc, 5.8 * subScale, tcn ? 72 : 96, sf.k || 0.64);
    const subMarkup = subLayout.wrapped ? subLayout.lines.map((line, li2) => `<text x="${tx}" y="${(213 + li2 * 8).toFixed(1)}"${ta} fill="${mute}" font-family="${sf.f}" font-size="${subLayout.size.toFixed(1)}" font-weight="${sf.w || 700}" letter-spacing=".4">${U2(line)}</text>`).join("") : `<text x="${tx}" y="214"${ta} fill="${mute}" font-family="${sf.f}" font-size="${subLayout.size.toFixed(1)}" font-weight="${sf.w || 700}" letter-spacing=".4">${U2(subLayout.lines[0])}</text>`;
    const passLabel = cardPass.trim() ? cardPass.trim() : isAlbum ? "ALBUM PASS" : "AUDIO PASS";
    return `<g data-ci="${i}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})">
   <defs>${gradDef}${paperPat.def}${inkFilter("ink" + i, i + 3, resolved.stampWear)}${borderDefs}${grayDef}${halftoneDef}
   <clipPath id="cc${i}"><rect x="${PX}" y="${PY}" width="${PS}" height="${PH}"/></clipPath>
   <clipPath id="ck${i}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs>
   <g clip-path="url(#ck${i})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${paperPat.overlay}</g>
   ${borderRendered.markup}${sc}
   <text x="17" y="11.5" fill="${A}" font-size="5.2" font-weight="800" letter-spacing=".5" ${FT2}>${U2(cardAdmit)}</text>
   <text x="${CW - 17}" y="11.5" text-anchor="end" fill="${ink}" font-size="5.2" font-weight="800" letter-spacing=".4" ${FT2}>${U2(cardDoors)}</text>
   <text transform="translate(13 ${PMY}) rotate(-90)" text-anchor="middle" fill="${mute}" font-size="4.4" font-weight="700" letter-spacing=".6" ${FT2}>${U2(leftMarginText)}</text>
   <text transform="translate(${CW - 13} ${PMY}) rotate(90)" text-anchor="middle" fill="${A}" font-size="4.4" font-weight="700" letter-spacing=".6" ${FT2}>${U2(cardSide)}</text>
   ${ph}${design.halftone ? `<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="url(#ht${i})"/>` : ""}<rect x="${PX}" y="${PY}" width="${PS}" height="${PH}" fill="none" stroke="${T.frame}" stroke-width="1"/>${tp}
   <g transform="translate(0 ${D})">${perf}
   ${badge}
   <text x="${CW - 17}" y="175.2" text-anchor="end" fill="${A}" font-size="5.2" font-weight="800" letter-spacing=".5" ${FT2}>${U2(passLabel)}</text>
   ${titleMarkup}
   ${subMarkup}
   </g>${nfc}${tex}${frontQrMarkup}${stamp}${extraStampsMarkup}${drag}${mk}${stampUi}</g>`;
  }
  function renderCardBack(slotIndex, cfg, card = null) {
    const { K = 1, CH = 239, COLS = 3, PER = 9, GX = 22, GY = 20, MX = 0, MY = 0, CWp = 170, CHp = 239, isVisiting = false } = cfg.lay || {};
    const li = slotIndex % PER, col = li % COLS, row = Math.floor(li / COLS);
    const mirroredCol = COLS - 1 - col;
    const x = cfg.one ? 0 : MX + mirroredCol * (CWp + GX);
    const y = cfg.one ? 0 : MY + row * (CHp + GY);
    const bleedMm = Number.isFinite(Number(cfg.bleedMm)) ? Math.max(0, Math.min(6, Number(cfg.bleedMm))) : 3;
    const bl = cfg.allowSingleBleed ? cfg.bleed ? bleedMm * 2.83465 / K : 0 : cfg.one ? 0 : cfg.bleed ? bleedMm / K : 0;
    const cardBackOverride = card?.back && typeof card.back === "object" && !Array.isArray(card.back) ? card.back : null;
    const backCfg = cardBackOverride ? { ...cfg, ...cardBackOverride } : cfg;
    const styleCard = card ? {
      theme: card.theme,
      palette: card.palette,
      gradMode: card.gradMode,
      gradStops: card.gradStops,
      gradStopOffsets: card.gradStopOffsets,
      gradientAngle: card.gradientAngle,
      gradientSpread: card.gradientSpread
    } : { h: 35, s: 0.72 };
    const resolved = resolveCardRenderOptions(styleCard, { ...backCfg, cornerHardware: backCfg.cornerHardware || "none" });
    const T = resolved.theme;
    const U3 = T.fixed || T.frame || T.ink;
    const uid = `bk${slotIndex}`;
    const backBgMode = backCfg.cardBackBgMode || "theme";
    const useCardBaseColor = Boolean(backCfg.cardBackUseBaseColor);
    const customBgHex = HEX6_RE.test(String(backCfg.cardBackBgColor || "").trim()) ? String(backCfg.cardBackBgColor).trim().toLowerCase() : T.bg;
    const backGradStops = Array.isArray(backCfg.cardBackGradStops) && backCfg.cardBackGradStops.length >= 2 ? backCfg.cardBackGradStops.map((s) => String(s || "").trim().toLowerCase()).filter((s) => HEX6_RE.test(s)).slice(0, 4) : [];
    const validBackStops = backGradStops.length >= 2 ? backGradStops : [T.gs || "#0b0b10", U3 || "#ff5a36"];
    const backGradOffsets = Array.isArray(backCfg.cardBackGradStopOffsets) && backCfg.cardBackGradStopOffsets.length === validBackStops.length ? backCfg.cardBackGradStopOffsets : null;
    const backGradMode = backCfg.cardBackGradMode || "linear";
    const backGradAngle = backCfg.cardBackGradAngle ?? resolved.gradientAngle ?? 180;
    const backGradSpread = backCfg.cardBackGradSpread ?? resolved.gradientSpread ?? 32;
    const useCustomBg = !useCardBaseColor && backBgMode === "custom";
    const useCustomGrad = !useCardBaseColor && backBgMode === "gradient";
    const cardTheme = useCardBaseColor ? { ...T, grad: 0, gradStops: void 0, gradType: "" } : T;
    const effectivePaperHex = useCustomBg ? customBgHex : useCustomGrad ? validBackStops[0] : cardTheme.bg;
    const effectiveBackTheme = useCustomBg ? { ...cardTheme, bg: customBgHex } : useCustomGrad ? { ...cardTheme, bg: validBackStops[0], grad: 1, gradStops: validBackStops, gs: validBackStops[0], gradType: backGradMode === "linear" ? "" : backGradMode } : cardTheme;
    const bgF = useCustomBg ? customBgHex : useCustomGrad || cardTheme.grad ? `url(#bgg${uid})` : cardTheme.bg;
    const gradDef = useCustomGrad ? renderGradDef(effectiveBackTheme, uid, CH, backGradAngle, backGradSpread, 35, 0.72, "", true, backGradMode === "linear" ? "" : backGradMode, validBackStops, backGradOffsets) : !useCustomBg && cardTheme.grad ? renderGradDef(cardTheme, uid, CH, resolved.gradientAngle, resolved.gradientSpread, 35, 0.72, resolved.gradEnd, true, resolved.gradMode, resolved.gradStops, resolved.gradStopOffsets) : "";
    const waveMarkup = useCustomBg || useCardBaseColor ? "" : renderWaveOverlay(effectiveBackTheme, useCustomGrad ? backGradMode : resolved.gradMode, CH, bl, U3);
    const cardAccent = T.fixed || (HEX6_RE.test(String(card?.accent || "").trim()) ? String(card.accent).trim().toLowerCase() : "") || hsl(card?.h ?? 35, card?.s ?? 0.75, T.l || 0.52);
    const resolveBackModeColor = (mode, customVal, fallback) => {
      const cleanCustom = HEX6_RE.test(String(customVal || "").trim()) ? String(customVal).trim().toLowerCase() : fallback;
      const stampInkFallback = HEX6_RE.test(String(backCfg.stampColor || "").trim()) ? String(backCfg.stampColor).trim().toLowerCase() : U3;
      const stampModeColor = backCfg.stampAuto ? T.fixed || stampInkFallback : stampInkFallback;
      if (mode === "custom") return cleanCustom;
      if (mode === "ink") return T.ink || U3;
      if (mode === "frame") return T.frame || U3;
      if (mode === "mute") return T.mute || U3;
      if (mode === "stamp") return stampModeColor;
      return U3;
    };
    const backStampColor = resolveBackModeColor(backCfg.cardBackLogoColorMode || "theme", backCfg.cardBackLogoColor, U3);
    const borderMode = backCfg.cardBackBorderColorMode || "";
    const baseBorder = resolveBorderConfig(backCfg, card);
    const backBorderOverride = backCfg.cardBackBorderStyle !== void 0 && backCfg.cardBackBorderStyle !== "" && Number.isFinite(Number(backCfg.cardBackBorderStyle)) ? { style: Number(backCfg.cardBackBorderStyle) } : {};
    const uniformBorder = { ...baseBorder, ...backBorderOverride };
    const backThemeKey = card?.theme && THEMES[card.theme] ? card.theme : backCfg.themeForce && THEMES[backCfg.themeForce] ? backCfg.themeForce : THEMES[backCfg.style] ? backCfg.style : "cream";
    const themeBorderColor = backCfg.cardBackBorderColorsByTheme?.[backThemeKey];
    if (!cardBackOverride?.cardBackBorderColorMode && HEX6_RE.test(String(themeBorderColor || "").trim())) {
      uniformBorder.colorMode = "custom";
      uniformBorder.color = String(themeBorderColor).trim().toLowerCase();
      uniformBorder.innerColorMode = "custom";
      uniformBorder.innerColor = String(themeBorderColor).trim().toLowerCase();
    } else if (borderMode) {
      const backBorderColor = resolveBackModeColor(borderMode, backCfg.cardBackBorderColor, backStampColor);
      uniformBorder.colorMode = "custom";
      uniformBorder.color = backBorderColor;
      uniformBorder.innerColorMode = "custom";
      uniformBorder.innerColor = backBorderColor;
    }
    const borderRendered = renderBorder({
      index: slotIndex,
      CW,
      CH,
      accent: cardAccent,
      theme: effectiveBackTheme,
      border: uniformBorder,
      scope: "bk",
      seed: 42
    });
    const borderDefs = borderRendered.defs || "";
    const rn = (k) => {
      const v = Math.sin(43 * 127.1 + k * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const scAngle = resolved.scuffRotation !== null ? resolved.scuffRotation : Math.round(rn(5) * 60 - 30);
    const backPat = VALID_PAPER_PATTERNS.has(backCfg.cardBackPaperPattern) ? backCfg.cardBackPaperPattern : resolved.paperPattern;
    const backPatOp = backCfg.cardBackPaperPattern && backCfg.cardBackPaperPattern !== "none" && backCfg.cardBackPaperPatternOpacity !== void 0 && backCfg.cardBackPaperPatternOpacity !== null ? backCfg.cardBackPaperPatternOpacity : resolved.paperPatternOpacity;
    const backPatScale = backCfg.cardBackPaperPatternScale !== void 0 && backCfg.cardBackPaperPatternScale !== "" && (Number(backCfg.cardBackPaperPatternScale) !== 100 || backCfg.cardBackPaperPattern && backCfg.cardBackPaperPattern !== "none") ? Math.max(50, Math.min(250, Number(backCfg.cardBackPaperPatternScale) || 100)) : resolved.paperPatternScale;
    const hasOwnBackSeed = Number.isFinite(Number(backCfg.cardBackPaperPatternSeed)) && Number(backCfg.cardBackPaperPatternSeed) > 0;
    const backPatSeed = hasOwnBackSeed ? Math.round(Number(backCfg.cardBackPaperPatternSeed)) : resolved.paperPatternSeed;
    const backPatColorMode = ["auto", "accent", "custom", "rainbow"].includes(backCfg.cardBackPaperPatternColorMode) ? backCfg.cardBackPaperPatternColorMode : resolved.paperPatternColorMode;
    const backPatColor = HEX6_RE.test(String(backCfg.cardBackPaperPatternColor || "").trim()) ? String(backCfg.cardBackPaperPatternColor).trim().toLowerCase() : resolved.paperPatternColor;
    const backPaperPat = renderPaperPatternBg({
      uid,
      CW,
      CH,
      bl,
      bgHex: effectivePaperHex,
      paperPattern: backPat,
      paperPatternOpacity: backPatOp,
      paperPatternScale: backPatScale,
      paperPatternColorMode: backPatColorMode,
      paperPatternColor: backPatColor,
      accent: cardAccent,
      paperPatternSeed: backPatSeed
    });
    const tex = renderPaperSurfaceFx({
      uid,
      CW,
      CH,
      bgHex: effectivePaperHex,
      grain: resolved.grain,
      edgeWear: resolved.edgeWear,
      scuffs: resolved.scuffs,
      scuffRotation: scAngle,
      seedBase: 47
    });
    const rawShape = backCfg.cardBackStampShape || backCfg.stampShape || "round";
    const sk = rawShape === "mixed" ? "round" : rawShape;
    const baseCenterScale = Math.max(1.45, Math.min(2.85, Math.min(CW, CH) * 0.0162));
    const scaleMult = Math.max(0.5, Math.min(2, (Number(backCfg.cardBackStampScale ?? 100) || 100) / 100));
    const centerScale = Number((baseCenterScale * scaleMult).toFixed(2));
    const stampRot = Number.isFinite(Number(backCfg.cardBackStampRotation)) ? Number(backCfg.cardBackStampRotation) : -14;
    const stampWear = Math.max(0, Math.min(100, Number(backCfg.cardBackStampWear ?? 0) || 0));
    const stampOpacity = Math.max(20, Math.min(100, Number(backCfg.cardBackStampOpacity ?? 100) || 100));
    const resolvedStyle = resolveStampStyle(backCfg, null);
    const effBackFill = backCfg.cardBackStampFill || resolvedStyle.fillMode;
    const cleanStyle = {
      ...resolvedStyle,
      ...backCfg.cardBackStampFill ? { fillMode: backCfg.cardBackStampFill } : {},
      ...effBackFill === "tinted" ? {
        ...backCfg.cardBackStampWashLevel !== void 0 ? { washLevel: Number(backCfg.cardBackStampWashLevel) } : {},
        ...backCfg.cardBackStampWashMode ? { washColorMode: backCfg.cardBackStampWashMode } : {},
        ...backCfg.cardBackStampWashColor ? { washColor: backCfg.cardBackStampWashColor } : {}
      } : {},
      wear: stampWear,
      opacity: stampOpacity
    };
    const backStampText = backCfg.cardBackStampText !== void 0 && backCfg.cardBackStampText !== "" ? backCfg.cardBackStampText : backCfg.stamp || "Soul Fuel";
    const backStampYear = backCfg.cardBackStampYear !== void 0 && backCfg.cardBackStampYear !== "" ? backCfg.cardBackStampYear : backCfg.stampYear || "2026";
    const stampWearFilterId = stampWear > 0 ? `bsw${uid}` : "";
    const stampWearFilterDef = stampWear > 0 ? `<filter id="${stampWearFilterId}" x="-12%" y="-12%" width="124%" height="124%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="42" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${(stampWear / 100 * 1.4).toFixed(2)}"/></filter>` : "";
    const qrPlan = isVisiting ? { qrText: "", side: "none" } : resolveCardQrPlacement(card || {}, cfg);
    const showBackQr = qrPlan.side === "back";
    const stampPy = showBackQr && sk !== "none" ? Number((CH * 0.4).toFixed(1)) : CH / 2;
    const centerStamp = sk === "none" ? "" : renderStampMarkup({
      shapeKey: sk,
      text: backStampText,
      year: backStampYear,
      scale: centerScale,
      px: CW / 2,
      py: stampPy,
      rotation: stampRot,
      color: backStampColor,
      wear: stampWear,
      filterId: stampWearFilterId,
      idAttr: "",
      style: cleanStyle,
      themeBg: effectivePaperHex
    });
    const backQrSize = Math.max(30, Math.min(40, Math.round(Math.min(CW, CH) * 0.225)));
    const backQrX = Number(((CW - backQrSize) / 2).toFixed(2));
    const backQrY = Number((CH - 15 - backQrSize).toFixed(2));
    const backQrMarkup = showBackQr ? `<g class="card-qr card-qr-back">${renderQrSvgMarkup(qrPlan.qrText, { x: backQrX, y: backQrY, size: backQrSize, fg: "#111111", bg: "#ffffff", radius: 1.5, quiet: 3 })}<rect x="${backQrX.toFixed(1)}" y="${backQrY.toFixed(1)}" width="${backQrSize.toFixed(1)}" height="${backQrSize.toFixed(1)}" rx="1.5" fill="none" stroke="${T.frame}" stroke-opacity=".28" stroke-width=".5"/></g>` : "";
    const mk = cfg.cropMarks && !cfg.one ? cropMarksSvg({ CW, CH, bl, isVisiting, MX, MY }) : "";
    return `<g class="card-back" data-bi="${slotIndex}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${cfg.one ? 1 : K})">
   <defs>${gradDef}${backPaperPat.def}${borderDefs}${stampWearFilterDef}<clipPath id="ck${uid}"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}"/></clipPath></defs>
   <g clip-path="url(#ck${uid})"><rect x="${-bl}" y="${-bl}" width="${CW + 2 * bl}" height="${CH + 2 * bl}" fill="${bgF}"/>${waveMarkup}${backPaperPat.overlay}</g>
   ${borderRendered.markup}${centerStamp}${tex}${backQrMarkup}${mk}</g>`;
  }

  // js/card-styles.mjs
  var VALID_CORNER_HARDWARE_IDS = new Set(CORNER_HARDWARE_OPTIONS.map((o) => o.id));
  var VALID_PAPER_PATTERN_IDS = new Set(PAPER_PATTERNS.map((p) => p.id));
  var MAX_CARDS_LIMIT = 300;
  var CARD_STYLE_OVERRIDE_KEYS = Object.freeze([
    "theme",
    "palette",
    "tape",
    "border",
    "sk",
    "stampStyle",
    "stampColor",
    "stampAuto",
    "stampSize",
    "stampWear",
    "stampPos",
    "stamp2Pos",
    "photoMounts",
    "titleFont",
    "titleScale",
    "subFont",
    "subScale",
    "centerTitle",
    "yearBadge",
    "yearBadgeWashed",
    "tearStyle",
    "tearNotches",
    "grain",
    "edgeWear",
    "scuffs",
    "scuffRotation",
    "paperPattern",
    "paperPatternOpacity",
    "paperPatternScale",
    "paperPatternColorMode",
    "paperPatternColor",
    "paperPatternSeed",
    "photoFilter",
    "halftone",
    "gradMode",
    "gradStops",
    "gradStopOffsets",
    "gradientAngle",
    "gradientSpread",
    "cornerHardware",
    "doors",
    "side",
    "leftMargin",
    "admitText",
    "passText",
    "stampYear",
    "stamp2",
    "extraStamps",
    "nfc",
    "nfcStyle",
    "nfcWithYt",
    "nfcScale",
    "punchHole",
    "vcBadge",
    "back"
  ]);
  var SURPRISE_MANAGED_STYLE_KEYS = Object.freeze([
    "theme",
    "palette",
    "tape",
    "border",
    "sk",
    "stampStyle",
    "stampColor",
    "stampAuto",
    "stampSize",
    "stampWear",
    "stampPos",
    "stamp2Pos",
    "photoMounts",
    "titleFont",
    "titleScale",
    "subFont",
    "subScale",
    "centerTitle",
    "yearBadge",
    "yearBadgeWashed",
    "tearStyle",
    "tearNotches",
    "grain",
    "edgeWear",
    "scuffs",
    "scuffRotation",
    "paperPattern",
    "paperPatternOpacity",
    "paperPatternScale",
    "paperPatternColorMode",
    "paperPatternColor",
    "paperPatternSeed",
    "photoFilter",
    "halftone",
    "gradMode",
    "gradStops",
    "gradStopOffsets",
    "gradientAngle",
    "gradientSpread",
    "cornerHardware",
    "doors",
    "side",
    "leftMargin",
    "admitText",
    "passText",
    "stampYear",
    "stamp2",
    "extraStamps",
    "nfc",
    "nfcStyle",
    "nfcWithYt",
    "nfcScale",
    "punchHole",
    "vcBadge",
    "back"
  ]);
  var HEX_RE2 = /^#[\da-f]{6}$/i;
  var FONT_KEYS = ["pirata", "playfair", "georgia", "mont", "trebuchet", "bebas", "impact", "script", "scrawl", "rough", "calligraphy", "brush", "marker", "type", "courier", "consolas"];
  function normalizeHex(hex, fallback = "") {
    let clean = String(hex || "").trim();
    if (!clean) return fallback;
    if (/^#[\da-f]{3}$/i.test(clean)) {
      const [, r, g, b] = clean;
      clean = `#${r}${r}${g}${g}${b}${b}`;
    }
    return HEX_RE2.test(clean) ? clean.toLowerCase() : fallback;
  }
  function hexToRgb(hex) {
    const clean = normalizeHex(hex, "");
    if (!clean) return null;
    const n = parseInt(clean.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return "#" + [r, g, b].map((v) => clampByte(v).toString(16).padStart(2, "0")).join("");
  }
  function hslObjectToHex({ h = 35, s = 0.75, l = 0.5 } = {}) {
    const hue = (Number(h) % 360 + 360) % 360;
    const sat = Math.max(0, Math.min(1, Number(s) || 0));
    const lig = Math.max(0, Math.min(1, Number(l) || 0));
    const f = (n) => {
      const k = (n + hue / 30) % 12;
      const a = sat * Math.min(lig, 1 - lig);
      return Math.round(255 * (lig - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)));
    };
    return rgbToHex(f(0), f(8), f(4));
  }
  function sanitizePalettePatch(raw) {
    if (!raw || typeof raw !== "object") return void 0;
    const out = {};
    for (const key of ["bg", "ink", "mute", "ph", "frame", "acc", "fixed", "bt", "gs", "gradEnd"]) {
      const hex = normalizeHex(raw[key], "");
      if (hex) out[key] = hex;
    }
    if (raw.grad !== void 0) out.grad = raw.grad ? 1 : 0;
    if (raw.gl !== void 0 && Number.isFinite(Number(raw.gl))) {
      out.gl = Number(Math.max(0.15, Math.min(0.85, Number(raw.gl))).toFixed(3));
    }
    return Object.keys(out).length ? out : void 0;
  }
  var clampInt = (value, min, max, fallback) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.round(Math.max(min, Math.min(max, n))) : fallback;
  };
  var CARD_BACK_OVERRIDE_KEYS = Object.freeze([
    "cardBackUseBaseColor",
    "cardBackBgMode",
    "cardBackBgColor",
    "cardBackGradStops",
    "cardBackGradStopOffsets",
    "cardBackGradMode",
    "cardBackGradAngle",
    "cardBackGradSpread",
    "cardBackPaperPattern",
    "cardBackPaperPatternOpacity",
    "cardBackPaperPatternScale",
    "cardBackPaperPatternColorMode",
    "cardBackPaperPatternColor",
    "cardBackPaperPatternSeed",
    "cardBackBorderStyle",
    "cardBackBorderColorMode",
    "cardBackBorderColor",
    "cardBackLogoColorMode",
    "cardBackLogoColor",
    "cardBackStampShape",
    "cardBackStampText",
    "cardBackStampYear",
    "cardBackStampFill",
    "cardBackStampWashLevel",
    "cardBackStampWashMode",
    "cardBackStampWashColor",
    "cardBackStampWear",
    "cardBackStampOpacity",
    "cardBackStampScale",
    "cardBackStampRotation"
  ]);
  function sanitizeCardBackOverrides(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return void 0;
    const out = {};
    if (raw.cardBackUseBaseColor !== void 0) out.cardBackUseBaseColor = Boolean(raw.cardBackUseBaseColor);
    if (typeof raw.cardBackBgMode === "string" && ["theme", "custom", "gradient"].includes(raw.cardBackBgMode)) {
      out.cardBackBgMode = raw.cardBackBgMode;
    }
    if (typeof raw.cardBackBgColor === "string") {
      const col = normalizeHex(raw.cardBackBgColor, "");
      if (col) out.cardBackBgColor = col;
    }
    if (Array.isArray(raw.cardBackGradStops)) {
      const stops = raw.cardBackGradStops.map((s) => normalizeHex(s, "")).filter(Boolean).slice(0, 4);
      if (stops.length >= 2) out.cardBackGradStops = stops;
    }
    if (Array.isArray(raw.cardBackGradStopOffsets)) {
      const offsets = raw.cardBackGradStopOffsets.map((v) => clampInt(v, 0, 100, 0)).slice(0, 4);
      if (offsets.length >= 2) out.cardBackGradStopOffsets = offsets;
    }
    if (typeof raw.cardBackGradMode === "string" && ["linear", "radial", "diagonal", "wave"].includes(raw.cardBackGradMode)) {
      out.cardBackGradMode = raw.cardBackGradMode;
    }
    if (raw.cardBackGradAngle !== void 0 && Number.isFinite(Number(raw.cardBackGradAngle))) {
      out.cardBackGradAngle = clampInt(raw.cardBackGradAngle, 0, 360, 180);
    }
    if (raw.cardBackGradSpread !== void 0 && Number.isFinite(Number(raw.cardBackGradSpread))) {
      out.cardBackGradSpread = clampInt(raw.cardBackGradSpread, 0, 100, 32);
    }
    if (typeof raw.cardBackPaperPattern === "string" && (raw.cardBackPaperPattern === "" || VALID_PAPER_PATTERN_IDS.has(raw.cardBackPaperPattern))) {
      out.cardBackPaperPattern = raw.cardBackPaperPattern;
    }
    if (raw.cardBackPaperPatternOpacity !== void 0 && Number.isFinite(Number(raw.cardBackPaperPatternOpacity))) {
      out.cardBackPaperPatternOpacity = clampInt(raw.cardBackPaperPatternOpacity, 0, 100, 24);
    }
    if (raw.cardBackPaperPatternScale !== void 0 && Number.isFinite(Number(raw.cardBackPaperPatternScale))) {
      out.cardBackPaperPatternScale = clampInt(raw.cardBackPaperPatternScale, 50, 250, 100);
    }
    if (typeof raw.cardBackPaperPatternColorMode === "string" && ["", "auto", "accent", "custom", "rainbow"].includes(raw.cardBackPaperPatternColorMode)) {
      out.cardBackPaperPatternColorMode = raw.cardBackPaperPatternColorMode;
    }
    if (typeof raw.cardBackPaperPatternColor === "string") {
      const col = normalizeHex(raw.cardBackPaperPatternColor, "");
      if (col) out.cardBackPaperPatternColor = col;
    }
    if (raw.cardBackPaperPatternSeed !== void 0 && Number.isFinite(Number(raw.cardBackPaperPatternSeed)) && Number(raw.cardBackPaperPatternSeed) > 0) {
      out.cardBackPaperPatternSeed = clampInt(raw.cardBackPaperPatternSeed, 1, 999999, 202);
    }
    if (raw.cardBackBorderStyle !== void 0) {
      out.cardBackBorderStyle = raw.cardBackBorderStyle === "" ? "" : clampInt(raw.cardBackBorderStyle, 0, 24, 0);
    }
    if (typeof raw.cardBackBorderColorMode === "string" && ["", "theme", "ink", "frame", "mute", "stamp", "custom"].includes(raw.cardBackBorderColorMode)) {
      out.cardBackBorderColorMode = raw.cardBackBorderColorMode;
    }
    if (typeof raw.cardBackBorderColor === "string") {
      const col = normalizeHex(raw.cardBackBorderColor, "");
      if (col) out.cardBackBorderColor = col;
    }
    if (typeof raw.cardBackLogoColorMode === "string" && ["theme", "ink", "frame", "mute", "stamp", "custom"].includes(raw.cardBackLogoColorMode)) {
      out.cardBackLogoColorMode = raw.cardBackLogoColorMode;
    }
    if (typeof raw.cardBackLogoColor === "string") {
      const col = normalizeHex(raw.cardBackLogoColor, "");
      if (col) out.cardBackLogoColor = col;
    }
    if (typeof raw.cardBackStampShape === "string") out.cardBackStampShape = raw.cardBackStampShape.trim().slice(0, 32);
    if (raw.cardBackStampText !== void 0) out.cardBackStampText = String(raw.cardBackStampText).slice(0, 48);
    if (raw.cardBackStampYear !== void 0) out.cardBackStampYear = String(raw.cardBackStampYear).slice(0, 16);
    if (typeof raw.cardBackStampFill === "string" && ["", "ink", "outline", "tinted", "knockout"].includes(raw.cardBackStampFill)) {
      out.cardBackStampFill = raw.cardBackStampFill;
    }
    if (raw.cardBackStampWashLevel !== void 0 && Number.isFinite(Number(raw.cardBackStampWashLevel))) {
      out.cardBackStampWashLevel = clampInt(raw.cardBackStampWashLevel, 0, 100, 14);
    }
    if (typeof raw.cardBackStampWashMode === "string" && ["same", "custom"].includes(raw.cardBackStampWashMode)) {
      out.cardBackStampWashMode = raw.cardBackStampWashMode;
    }
    if (typeof raw.cardBackStampWashColor === "string") {
      const col = normalizeHex(raw.cardBackStampWashColor, "");
      if (col) out.cardBackStampWashColor = col;
    }
    if (raw.cardBackStampWear !== void 0 && Number.isFinite(Number(raw.cardBackStampWear))) {
      out.cardBackStampWear = clampInt(raw.cardBackStampWear, 0, 100, 0);
    }
    if (raw.cardBackStampOpacity !== void 0 && Number.isFinite(Number(raw.cardBackStampOpacity))) {
      out.cardBackStampOpacity = clampInt(raw.cardBackStampOpacity, 20, 100, 100);
    }
    if (raw.cardBackStampScale !== void 0 && Number.isFinite(Number(raw.cardBackStampScale))) {
      out.cardBackStampScale = clampInt(raw.cardBackStampScale, 50, 200, 100);
    }
    if (raw.cardBackStampRotation !== void 0 && Number.isFinite(Number(raw.cardBackStampRotation))) {
      out.cardBackStampRotation = clampInt(raw.cardBackStampRotation, -180, 180, -14);
    }
    return Object.keys(out).length ? out : void 0;
  }
  function sanitizeCardStyleOverrides(raw, validThemes = null, validStamps = null) {
    if (!raw || typeof raw !== "object") return {};
    const out = {};
    if (typeof raw.theme === "string" && raw.theme.trim()) {
      const tKey = raw.theme.trim();
      if (!validThemes || validThemes[tKey]) out.theme = tKey;
    }
    const pal = sanitizePalettePatch(raw.palette);
    if (pal) out.palette = pal;
    const tapeHex = normalizeHex(raw.tape, "");
    if (tapeHex) out.tape = tapeHex;
    const border = sanitizeBorderPatch(raw.border);
    if (border) out.border = border;
    const skRaw = raw.sk ?? raw.stampShape;
    if (typeof skRaw === "string" && skRaw.trim()) {
      const skKey = skRaw.trim();
      if (!validStamps || validStamps[skKey] || skKey === "mixed" || skKey === "none") out.sk = skKey;
    }
    const stampStyle = sanitizeStampStyle(raw.stampStyle);
    if (stampStyle) out.stampStyle = stampStyle;
    const stampHex = normalizeHex(raw.stampColor, "");
    if (stampHex) out.stampColor = stampHex;
    if (raw.stampAuto !== void 0) out.stampAuto = Boolean(raw.stampAuto);
    if (raw.stampSize !== void 0 && Number.isFinite(Number(raw.stampSize))) {
      out.stampSize = clampInt(raw.stampSize, 50, 250, 100);
    }
    if (raw.stampWear !== void 0 && Number.isFinite(Number(raw.stampWear))) {
      out.stampWear = clampInt(raw.stampWear, 0, 100, 35);
    }
    const stampPos = sanitizeStampOverride(raw.stampPos);
    if (stampPos) out.stampPos = stampPos;
    const stamp2Pos = sanitizeStampOverride(raw.stamp2Pos);
    if (stamp2Pos) out.stamp2Pos = stamp2Pos;
    if (Array.isArray(raw.photoMounts)) {
      const mounts = [...new Set(raw.photoMounts.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 8))].slice(0, 2);
      if (mounts.length) out.photoMounts = mounts;
    }
    if (typeof raw.titleFont === "string" && FONT_KEYS.includes(raw.titleFont)) {
      out.titleFont = raw.titleFont;
    }
    if (raw.titleScale !== void 0 && Number.isFinite(Number(raw.titleScale))) {
      out.titleScale = Number(Math.max(0.7, Math.min(1, Number(raw.titleScale))).toFixed(2));
    }
    if (typeof raw.subFont === "string" && FONT_KEYS.includes(raw.subFont)) {
      out.subFont = raw.subFont;
    }
    if (raw.subScale !== void 0 && Number.isFinite(Number(raw.subScale))) {
      out.subScale = Number(Math.max(0.65, Math.min(1.35, Number(raw.subScale))).toFixed(2));
    }
    if (raw.centerTitle !== void 0) out.centerTitle = Boolean(raw.centerTitle);
    if (raw.yearBadge !== void 0 && Number.isFinite(Number(raw.yearBadge))) {
      out.yearBadge = clampInt(raw.yearBadge, 0, 2, 0);
    }
    if (raw.yearBadgeWashed !== void 0) out.yearBadgeWashed = Boolean(raw.yearBadgeWashed);
    if (raw.tearStyle !== void 0 && Number.isFinite(Number(raw.tearStyle))) {
      out.tearStyle = clampInt(raw.tearStyle, 0, 2, 0);
    }
    if (raw.tearNotches !== void 0) out.tearNotches = Boolean(raw.tearNotches);
    for (const wearKey of ["grain", "edgeWear", "scuffs"]) {
      if (raw[wearKey] !== void 0 && Number.isFinite(Number(raw[wearKey]))) {
        out[wearKey] = clampInt(raw[wearKey], 0, 100, 0);
      }
    }
    if (raw.scuffRotation !== void 0 && Number.isFinite(Number(raw.scuffRotation))) {
      out.scuffRotation = clampInt(raw.scuffRotation, -180, 180, 0);
    }
    if (typeof raw.paperPattern === "string" && VALID_PAPER_PATTERN_IDS.has(raw.paperPattern)) {
      out.paperPattern = raw.paperPattern;
    }
    if (raw.paperPatternOpacity !== void 0 && Number.isFinite(Number(raw.paperPatternOpacity))) {
      out.paperPatternOpacity = clampInt(raw.paperPatternOpacity, 0, 100, 24);
    }
    if (raw.paperPatternScale !== void 0 && Number.isFinite(Number(raw.paperPatternScale))) {
      out.paperPatternScale = clampInt(raw.paperPatternScale, 50, 250, 100);
    }
    if (typeof raw.paperPatternColorMode === "string" && ["auto", "accent", "custom", "rainbow"].includes(raw.paperPatternColorMode)) {
      out.paperPatternColorMode = raw.paperPatternColorMode;
    }
    if (typeof raw.paperPatternColor === "string") {
      const patCol = normalizeHex(raw.paperPatternColor, "");
      if (patCol) out.paperPatternColor = patCol;
    }
    if (raw.paperPatternSeed !== void 0 && Number.isFinite(Number(raw.paperPatternSeed)) && Number(raw.paperPatternSeed) > 0) {
      out.paperPatternSeed = clampInt(raw.paperPatternSeed, 1, 999999, 101);
    }
    if (raw.photoFilter !== void 0 && Number.isFinite(Number(raw.photoFilter))) {
      out.photoFilter = clampInt(raw.photoFilter, 0, 5, 0);
    }
    if (raw.halftone !== void 0) out.halftone = Boolean(raw.halftone);
    if (typeof raw.gradMode === "string" && ["linear", "radial", "diagonal", "wave", "top", "bottom"].includes(raw.gradMode)) {
      out.gradMode = raw.gradMode;
    }
    if (Array.isArray(raw.gradStops)) {
      const stops = raw.gradStops.map((s) => normalizeHex(s, "")).filter(Boolean).slice(0, 4);
      if (stops.length >= 2) out.gradStops = stops;
    }
    if (Array.isArray(raw.gradStopOffsets)) {
      const offsets = raw.gradStopOffsets.map((v) => clampInt(v, 0, 100, 0)).slice(0, 4);
      if (offsets.length >= 2) out.gradStopOffsets = offsets;
    }
    if (raw.gradientAngle !== void 0 && Number.isFinite(Number(raw.gradientAngle))) {
      out.gradientAngle = (Math.round(Number(raw.gradientAngle)) % 360 + 360) % 360;
    }
    if (raw.gradientSpread !== void 0 && Number.isFinite(Number(raw.gradientSpread))) {
      out.gradientSpread = clampInt(raw.gradientSpread, 10, 100, 32);
    }
    if (typeof raw.cornerHardware === "string" && VALID_CORNER_HARDWARE_IDS.has(raw.cornerHardware.trim().toLowerCase())) {
      out.cornerHardware = raw.cornerHardware.trim().toLowerCase();
    }
    if (raw.doors !== void 0) out.doors = String(raw.doors).slice(0, 48);
    if (raw.side !== void 0) out.side = String(raw.side).slice(0, 48);
    if (raw.leftMargin !== void 0) out.leftMargin = String(raw.leftMargin).slice(0, 48);
    if (raw.admitText !== void 0) out.admitText = String(raw.admitText).slice(0, 32);
    if (raw.passText !== void 0) out.passText = String(raw.passText).slice(0, 32);
    if (raw.stampYear !== void 0) out.stampYear = String(raw.stampYear).slice(0, 16);
    if (raw.stamp2 !== void 0) out.stamp2 = String(raw.stamp2).slice(0, 32);
    if (Array.isArray(raw.extraStamps)) {
      const xs = sanitizeExtraStamps(raw.extraStamps);
      if (xs.length) out.extraStamps = xs;
    }
    for (const boolKey of ["nfc", "nfcWithYt", "punchHole"]) {
      if (raw[boolKey] !== void 0) out[boolKey] = Boolean(raw[boolKey]);
    }
    if (typeof raw.nfcStyle === "string" && ["nfc", "ytmusic", "spotify", "applemusic"].includes(raw.nfcStyle)) {
      out.nfcStyle = raw.nfcStyle;
    }
    if (raw.nfcScale !== void 0 && Number.isFinite(Number(raw.nfcScale))) {
      out.nfcScale = clampInt(raw.nfcScale, 50, 200, 100);
    }
    if (typeof raw.vcBadge === "string" && ["qr-nfc", "qr", "nfc", "none"].includes(raw.vcBadge)) {
      out.vcBadge = raw.vcBadge;
    }
    const cleanBack = sanitizeCardBackOverrides(raw.back);
    if (cleanBack) out.back = cleanBack;
    if (raw.locked) out.locked = true;
    return out;
  }

  // js/remote-images.mjs
  var MAX_JSON_EXPORT_BYTES = 45 * 1024 * 1024;

  // js/zip.mjs
  var UTF8_ENCODER = new TextEncoder();
  var CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
      }
      table[i] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    let crc = 4294967295;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC32_TABLE[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
    }
    return (crc ^ 4294967295) >>> 0;
  }
  function toDosTimeDate(date = /* @__PURE__ */ new Date()) {
    const year = Math.max(1980, Math.min(2107, date.getFullYear()));
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const seconds = Math.floor(date.getSeconds() / 2);
    const dosTime = (hours & 31) << 11 | (minutes & 63) << 5 | seconds & 31;
    const dosDate = (year - 1980 & 127) << 9 | (month & 15) << 5 | day & 31;
    return { dosTime, dosDate };
  }
  function toUint8Array(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (typeof data === "string") return UTF8_ENCODER.encode(data);
    throw new TypeError("ZIP entry data must be Uint8Array, ArrayBuffer, typed view, or string");
  }
  function buildZipUint8Array(entries = []) {
    const normalized = [];
    const seen = /* @__PURE__ */ new Set();
    const now = /* @__PURE__ */ new Date();
    for (const entry of entries) {
      if (!entry || !entry.name) continue;
      const cleanName = String(entry.name).replace(/^\/+/, "");
      if (!cleanName || seen.has(cleanName)) continue;
      seen.add(cleanName);
      const nameBytes = UTF8_ENCODER.encode(cleanName);
      const dataBytes = toUint8Array(entry.data ?? new Uint8Array(0));
      const { dosTime, dosDate } = toDosTimeDate(entry.date instanceof Date ? entry.date : now);
      normalized.push({
        nameBytes,
        dataBytes,
        crc: crc32(dataBytes),
        dosTime,
        dosDate
      });
    }
    let localTotal = 0;
    let cdTotal = 0;
    for (const item of normalized) {
      item.offset = localTotal;
      localTotal += 30 + item.nameBytes.length + item.dataBytes.length;
      cdTotal += 46 + item.nameBytes.length;
    }
    const out = new Uint8Array(localTotal + cdTotal + 22);
    const view = new DataView(out.buffer);
    let ptr = 0;
    for (const item of normalized) {
      view.setUint32(ptr, 67324752, true);
      view.setUint16(ptr + 4, 20, true);
      view.setUint16(ptr + 6, 2048, true);
      view.setUint16(ptr + 8, 0, true);
      view.setUint16(ptr + 10, item.dosTime, true);
      view.setUint16(ptr + 12, item.dosDate, true);
      view.setUint32(ptr + 14, item.crc, true);
      view.setUint32(ptr + 18, item.dataBytes.length, true);
      view.setUint32(ptr + 22, item.dataBytes.length, true);
      view.setUint16(ptr + 26, item.nameBytes.length, true);
      view.setUint16(ptr + 28, 0, true);
      out.set(item.nameBytes, ptr + 30);
      out.set(item.dataBytes, ptr + 30 + item.nameBytes.length);
      ptr += 30 + item.nameBytes.length + item.dataBytes.length;
    }
    const cdOffset = ptr;
    for (const item of normalized) {
      view.setUint32(ptr, 33639248, true);
      view.setUint16(ptr + 4, 20, true);
      view.setUint16(ptr + 6, 20, true);
      view.setUint16(ptr + 8, 2048, true);
      view.setUint16(ptr + 10, 0, true);
      view.setUint16(ptr + 12, item.dosTime, true);
      view.setUint16(ptr + 14, item.dosDate, true);
      view.setUint32(ptr + 16, item.crc, true);
      view.setUint32(ptr + 20, item.dataBytes.length, true);
      view.setUint32(ptr + 24, item.dataBytes.length, true);
      view.setUint16(ptr + 28, item.nameBytes.length, true);
      view.setUint16(ptr + 30, 0, true);
      view.setUint16(ptr + 32, 0, true);
      view.setUint16(ptr + 34, 0, true);
      view.setUint16(ptr + 36, 0, true);
      view.setUint32(ptr + 38, 0, true);
      view.setUint32(ptr + 42, item.offset, true);
      out.set(item.nameBytes, ptr + 46);
      ptr += 46 + item.nameBytes.length;
    }
    view.setUint32(ptr, 101010256, true);
    view.setUint16(ptr + 4, 0, true);
    view.setUint16(ptr + 6, 0, true);
    view.setUint16(ptr + 8, normalized.length, true);
    view.setUint16(ptr + 10, normalized.length, true);
    view.setUint32(ptr + 12, cdTotal, true);
    view.setUint32(ptr + 16, cdOffset, true);
    view.setUint16(ptr + 20, 0, true);
    return out;
  }
  function buildZipBlob(entries = []) {
    return new Blob([buildZipUint8Array(entries)], { type: "application/zip" });
  }
  function sanitizeZipSegment(raw, fallback = "item") {
    const cleaned = String(raw || "").trim().replace(/[\\/:*?"<>|\s]+/g, "_").replace(/_+/g, "_").replace(/^[_.-]+|[_.-]+$/g, "").slice(0, 48);
    return cleaned || fallback;
  }
  function planCardZipEntries({
    cards = [],
    count = cards.length,
    cfg = {},
    layout,
    cardSize = "ticket",
    orientation = "portrait",
    pageThemes = [],
    themes = {},
    bleedMm = 0,
    includeBacks = true,
    cardWidthUnits = 170,
    fontCss = "",
    renderFront,
    renderBack
  }) {
    const baseSize = SIZES[cardSize] || SIZES.ticket;
    const visiting = isVisitingSize(cardSize);
    const physW = visiting ? orientation === "portrait" ? Math.min(baseSize[0], baseSize[1]) : Math.max(baseSize[0], baseSize[1]) : baseSize[0];
    const physH = visiting ? orientation === "portrait" ? Math.max(baseSize[0], baseSize[1]) : Math.min(baseSize[0], baseSize[1]) : baseSize[1];
    const safeBleedMm = Number.isFinite(Number(bleedMm)) ? Math.max(0, Math.min(6, Number(bleedMm))) : 0;
    const totalMmW = physW + 2 * safeBleedMm;
    const totalMmH = physH + 2 * safeBleedMm;
    const pxW = Math.max(64, Math.round(totalMmW / 25.4 * 300));
    const pxH = Math.max(64, Math.round(totalMmH / 25.4 * 300));
    const bl = safeBleedMm > 0 ? safeBleedMm * 2.83465 / layout.K : 0;
    const vbX = (-bl).toFixed(4);
    const vbY = (-bl).toFixed(4);
    const vbW = (cardWidthUnits + 2 * bl).toFixed(4);
    const vbH = (layout.CH + 2 * bl).toFixed(4);
    const wrapSvg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${totalMmW.toFixed(2)}mm" height="${totalMmH.toFixed(2)}mm"><defs><style>${fontCss}</style></defs>${inner}</svg>`;
    const safeCount = Math.max(0, Math.min(cards.length, Number(count) || 0));
    const per = Math.max(1, layout.PER || 9);
    const usedPaths = /* @__PURE__ */ new Set();
    const reservePath = (folder, stem, ext = "png") => {
      let candidate = `${folder}/${stem}.${ext}`;
      let n = 2;
      while (usedPaths.has(candidate)) {
        candidate = `${folder}/${stem}_${n}.${ext}`;
        n += 1;
      }
      usedPaths.add(candidate);
      return candidate;
    };
    const emittedThemeBacks = /* @__PURE__ */ new Set();
    const canonicalBackCache = /* @__PURE__ */ new Map();
    const items = [];
    for (let i = 0; i < safeCount; i++) {
      const card = cards[i] || {};
      const page = Math.floor(i / per);
      const pageTheme = pageThemes[page] || "";
      const themeKey = card.theme && themes[card.theme] ? card.theme : pageTheme && themes[pageTheme] ? pageTheme : cfg.style || "cream";
      const themeFolder = sanitizeZipSegment(themes[themeKey]?.n || themeKey, "Theme");
      const themeSlug = sanitizeZipSegment(themeKey, "theme").toLowerCase();
      const titleSlug = sanitizeZipSegment(card.title || `card_${i + 1}`, `card_${i + 1}`);
      const slotCfg = {
        ...cfg,
        lay: layout,
        one: true,
        interactive: false,
        cropMarks: false,
        bleed: safeBleedMm > 0,
        bleedMm: safeBleedMm,
        allowSingleBleed: safeBleedMm > 0,
        ...pageTheme ? { style: pageTheme, themeForce: pageTheme } : {}
      };
      const hasExplicitCardOrPageTheme = Boolean(card.theme && themes[card.theme] || pageTheme && themes[pageTheme]);
      const cacheKey = `${themeKey}|${hasExplicitCardOrPageTheme ? "explicit" : "global"}`;
      if (!canonicalBackCache.has(cacheKey)) {
        const themeCfg = {
          ...cfg,
          lay: layout,
          one: true,
          interactive: false,
          cropMarks: false,
          bleed: safeBleedMm > 0,
          bleedMm: safeBleedMm,
          allowSingleBleed: safeBleedMm > 0,
          style: themeKey
        };
        delete themeCfg.themeForce;
        if (pageTheme && themes[pageTheme] && !card.theme) themeCfg.themeForce = pageTheme;
        const canonicalSample = hasExplicitCardOrPageTheme ? { theme: card.theme ? themeKey : void 0, h: 35, s: 0.72 } : { h: 35, s: 0.72 };
        canonicalBackCache.set(cacheKey, renderBack(0, themeCfg, canonicalSample));
      }
      const canonicalBackMarkup = canonicalBackCache.get(cacheKey);
      const actualBackMarkup = renderBack(0, slotCfg, card);
      const isCustomBack = includeBacks && actualBackMarkup !== canonicalBackMarkup;
      const frontMarkup = renderFront(card, i, slotCfg);
      if (isCustomBack) {
        items.push({
          path: reservePath("Customs", `cust_${i + 1}_${titleSlug}`),
          svg: wrapSvg(frontMarkup),
          role: "custom-front",
          cardIndex: i
        });
        items.push({
          path: reservePath("Customs", `cust_${i + 1}_${titleSlug}_back`),
          svg: wrapSvg(actualBackMarkup),
          role: "custom-back",
          cardIndex: i
        });
      } else {
        items.push({
          path: reservePath(themeFolder, `front_${i + 1}_${titleSlug}`),
          svg: wrapSvg(frontMarkup),
          role: "front",
          cardIndex: i
        });
        if (includeBacks && !emittedThemeBacks.has(themeKey)) {
          emittedThemeBacks.add(themeKey);
          items.push({
            path: reservePath(themeFolder, `${themeSlug}_common_back`),
            svg: wrapSvg(canonicalBackMarkup),
            role: "common-back",
            themeKey
          });
        }
      }
    }
    return {
      items,
      pxW,
      pxH,
      physW,
      physH,
      bleedMm: safeBleedMm,
      totalMmW,
      totalMmH
    };
  }

  // js/export.js
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1e4);
  }
  function rasterizeSvg(svgStr, w, h) {
    return new Promise((res, rej) => {
      const im = new Image();
      const u = URL.createObjectURL(new Blob([svgStr], { type: "image/svg+xml" }));
      im.onload = () => setTimeout(() => {
        try {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const x = c.getContext("2d");
          if (!x) {
            URL.revokeObjectURL(u);
            return rej(new Error("Canvas context unavailable"));
          }
          x.fillStyle = "#fff";
          x.fillRect(0, 0, w, h);
          x.drawImage(im, 0, 0, w, h);
          URL.revokeObjectURL(u);
          res(c);
        } catch (err) {
          URL.revokeObjectURL(u);
          rej(err);
        }
      }, 180);
      im.onerror = () => {
        URL.revokeObjectURL(u);
        rej(new Error("SVG rasterization failed (external URL may block CORS)"));
      };
      im.src = u;
    });
  }
  function buildProjectPayload(settings, cards, count, meta = {}) {
    const payload = {
      version: 1,
      ...meta?.name ? { name: String(meta.name).trim() } : {},
      ...meta?.savedAt ? { savedAt: String(meta.savedAt) } : {},
      settings,
      cards: cards.slice(0, count).map((c) => {
        const r = {
          name: c.title,
          year: c.year,
          genre: c.genre,
          place: c.loc,
          abbreviation: c.code || abbr(c.kind === "album" ? c.loc || c.title : c.title),
          accent: hslToHex(c)
        };
        if (c.kind === "album" || c.kind === "visiting") r.kind = c.kind;
        if (c.role) r.role = c.role;
        if (c.company) r.company = c.company;
        if (c.phone) r.phone = c.phone;
        if (c.email) r.email = c.email;
        if (c.website) r.website = c.website;
        if (c.address) r.address = c.address;
        if (c.qrText) r.qrText = c.qrText;
        if (c.img || c.imgUrl) {
          r.photo = c.img || c.imgUrl;
          if (c.imgUrl && r.photo !== c.imgUrl) r.photoUrl = c.imgUrl;
          if (c.zm && c.zm !== 1) r.photoZoom = +c.zm.toFixed(2);
          if (c.px) r.photoX = Math.round(c.px);
          if (c.py) r.photoY = Math.round(c.py);
        }
        if (c.theme) r.theme = c.theme;
        if (c.palette && typeof c.palette === "object") r.palette = c.palette;
        if (c.tape) r.tape = c.tape;
        if (c.sk) r.stampShape = c.sk;
        if (c.stx) r.stampText = c.stx;
        if (c.stampStyle && typeof c.stampStyle === "object") r.stampStyle = c.stampStyle;
        if (c.stampColor) r.stampColor = c.stampColor;
        if (c.stampAuto !== void 0) r.stampAuto = Boolean(c.stampAuto);
        if (c.stampSize !== void 0) r.stampSize = c.stampSize;
        if (c.stampWear !== void 0) r.stampWear = c.stampWear;
        if (c.border && typeof c.border === "object") r.border = c.border;
        if (c.stampPos && typeof c.stampPos === "object") r.stampPos = c.stampPos;
        if (c.stamp2Pos && typeof c.stamp2Pos === "object") r.stamp2Pos = c.stamp2Pos;
        if (Array.isArray(c.photoMounts) && c.photoMounts.length) r.photoMounts = c.photoMounts;
        if (c.titleFont) r.titleFont = c.titleFont;
        if (c.titleScale !== void 0) r.titleScale = c.titleScale;
        if (c.subFont) r.subFont = c.subFont;
        if (c.subScale !== void 0) r.subScale = c.subScale;
        if (c.centerTitle !== void 0) r.centerTitle = Boolean(c.centerTitle);
        if (c.yearBadge !== void 0) r.yearBadge = c.yearBadge;
        if (c.yearBadgeWashed !== void 0) r.yearBadgeWashed = Boolean(c.yearBadgeWashed);
        if (c.tearStyle !== void 0) r.tearStyle = c.tearStyle;
        if (c.tearNotches !== void 0) r.tearNotches = Boolean(c.tearNotches);
        if (c.doors !== void 0) r.doors = c.doors;
        if (c.side !== void 0) r.side = c.side;
        if (c.leftMargin !== void 0) r.leftMargin = c.leftMargin;
        if (c.admitText !== void 0) r.admitText = c.admitText;
        if (c.passText !== void 0) r.passText = c.passText;
        if (c.stampYear !== void 0) r.stampYear = c.stampYear;
        if (c.stamp2 !== void 0) r.stamp2 = c.stamp2;
        if (Array.isArray(c.extraStamps) && c.extraStamps.length) r.extraStamps = c.extraStamps;
        if (c.nfc !== void 0) r.nfc = Boolean(c.nfc);
        if (c.nfcStyle) r.nfcStyle = c.nfcStyle;
        if (c.nfcScale !== void 0) r.nfcScale = c.nfcScale;
        if (c.punchHole !== void 0) r.punchHole = Boolean(c.punchHole);
        if (c.vcBadge) r.vcBadge = c.vcBadge;
        if (c.grain !== void 0) r.grain = c.grain;
        if (c.edgeWear !== void 0) r.edgeWear = c.edgeWear;
        if (c.scuffs !== void 0) r.scuffs = c.scuffs;
        if (c.scuffRotation !== void 0) r.scuffRotation = c.scuffRotation;
        if (c.paperPattern) r.paperPattern = c.paperPattern;
        if (c.paperPatternOpacity !== void 0) r.paperPatternOpacity = c.paperPatternOpacity;
        if (c.paperPatternScale !== void 0) r.paperPatternScale = c.paperPatternScale;
        if (c.paperPatternColorMode) r.paperPatternColorMode = c.paperPatternColorMode;
        if (c.paperPatternColor) r.paperPatternColor = c.paperPatternColor;
        if (c.paperPatternSeed !== void 0) r.paperPatternSeed = c.paperPatternSeed;
        const cleanBack = sanitizeCardBackOverrides(c.back);
        if (cleanBack) r.back = cleanBack;
        if (c.photoFilter !== void 0) r.photoFilter = c.photoFilter;
        if (c.halftone !== void 0) r.halftone = Boolean(c.halftone);
        if (c.gradMode) r.gradMode = c.gradMode;
        if (Array.isArray(c.gradStops) && c.gradStops.length >= 2) r.gradStops = c.gradStops;
        if (Array.isArray(c.gradStopOffsets) && c.gradStopOffsets.length >= 2) r.gradStopOffsets = c.gradStopOffsets;
        if (c.gradientAngle !== void 0) r.gradientAngle = c.gradientAngle;
        if (c.gradientSpread !== void 0) r.gradientSpread = c.gradientSpread;
        if (c.cornerHardware) r.cornerHardware = c.cornerHardware;
        if (c.locked) r.locked = true;
        return r;
      })
    };
    return payload;
  }

  // js/storage.js
  var DB_NAME = "ticketgen_db";
  var STORE_NAME = "sessions";
  var SESSION_KEY = "ticketgen.v1";
  var SEED_DATA = [
    ["Three Days Grace", "Alt-Rock", "Canada", "1997", "TDG", 345, 0.8],
    ["Linkin Park", "Nu Metal", "California", "1996", "LP", 325, 0.8],
    ["Skillet", "Hard Rock", "Tennessee", "1996", "SKLT", 18, 0.85],
    ["Breaking Benjamin", "Hard Rock", "PA", "1999", "BB", 30, 0.7],
    ["Simple Plan", "Pop-Punk", "Quebec", "1999", "SP", 203, 0.85],
    ["Saint Asonia", "Alt-Metal", "Ontario", "2015", "SA", 355, 0.7],
    ["Sum 41", "Punk Rock", "Ontario", "1996", "SUM", 2, 0.85],
    ["Citizen Soldier", "Alt-Rock", "Utah", "2016", "CS", 220, 0.25],
    ["Daughtry", "Post-Grunge", "NC", "2006", "DGHT", 32, 0.45]
  ];
  var SET0 = {
    sheetTitle: "Concert Ticket Card Sheet",
    style: "cream",
    doors: "Doors 7PM",
    side: "Dope-Amine",
    leftMargin: "",
    admitText: "★ ADMIT ONE",
    passText: "",
    stamp: "Soul Fuel",
    stampYear: "2026",
    stampSize: 100,
    stampShape: "round",
    stampColor: "#d9322f",
    stampAuto: true,
    stamp2: "",
    extraStamps: [],
    stampWear: 35,
    borderWear: 35,
    gradientAngle: 180,
    gradientSpread: 32,
    gradMode: "",
    titleFont: "theme",
    titleScale: 85,
    subFont: "mont",
    subScale: 100,
    paper: "a4",
    cardSize: "ticket",
    cardOrientation: "landscape",
    vcBadge: "qr-nfc",
    cardBack: false,
    cardBackUseBaseColor: false,
    cardBackBgMode: "theme",
    cardBackBgColor: "#1b1a19",
    cardBackGradMode: "linear",
    cardBackGradStops: ["#0b0b10", "#ff5a36"],
    cardBackGradStopOffsets: [0, 100],
    cardBackGradAngle: 180,
    cardBackGradSpread: 32,
    cardBackPaperPattern: "",
    cardBackPaperPatternOpacity: 24,
    cardBackPaperPatternScale: 100,
    cardBackPaperPatternColorMode: "",
    cardBackPaperPatternColor: "#ff5a36",
    cardBackPaperPatternSeed: 202,
    cardBackBorderStyle: "",
    cardBackBorderColorMode: "",
    cardBackBorderColor: "#1b1a19",
    cardBackBorderColorsByTheme: {},
    cardBackLogoColorMode: "theme",
    cardBackLogoColor: "#1b1a19",
    cardBackStampShape: "",
    cardBackStampText: "",
    cardBackStampYear: "",
    cardBackStampFill: "",
    cardBackStampWashLevel: 14,
    cardBackStampWashMode: "same",
    cardBackStampWashColor: "#d9322f",
    cardBackStampWear: 0,
    cardBackStampOpacity: 100,
    cardBackStampScale: 100,
    cardBackStampRotation: -14,
    cutterCorners: "0",
    grain: 15,
    edgeWear: 0,
    scuffs: 0,
    scuffRotation: 0,
    paperPattern: "none",
    paperPatternOpacity: 24,
    paperPatternScale: 100,
    paperPatternColorMode: "auto",
    paperPatternColor: "#ff5a36",
    paperPatternSeed: 101,
    cropMarks: true,
    bleed: true,
    bleedMm: 3,
    regMarks: false,
    nfc: true,
    nfcStyle: "ytmusic",
    nfcWithYt: true,
    nfcScale: 100,
    cutTemplate: true,
    boxTemplateEnabled: false,
    boxTemplate: { paperGsm: 300, targetCards: 48 },
    punchHole: false,
    pageThemes: [],
    borderStyle: 0,
    photoMounts: [0],
    yearBadge: 0,
    yearBadgeWashed: false,
    tearStyle: 0,
    tearNotches: true,
    photoFilter: 0,
    centerTitle: false,
    halftone: false,
    cornerHardware: "none"
  };
  var blankCard = () => ({
    title: "",
    genre: "",
    loc: "",
    year: "",
    code: "",
    img: null,
    imgUrl: "",
    corsLimited: false,
    h: Math.floor(Math.random() * 360),
    s: 0.75
  });
  var SAMPLE_CARDS = SEED_DATA.map((s) => ({
    title: s[0],
    genre: s[1],
    loc: s[2],
    year: s[3],
    code: s[4],
    img: null,
    imgUrl: "",
    corsLimited: false,
    h: s[5],
    s: s[6]
  }));
  var DEFAULT_CARDS = SAMPLE_CARDS.map((c) => ({
    ...c,
    title: "",
    genre: "",
    loc: "",
    year: "",
    code: ""
  }));
  function idbOp(mode, fn) {
    return new Promise((res, rej) => {
      if (typeof window === "undefined" || !window.indexedDB) {
        return rej(new Error("No IndexedDB"));
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
      req.onsuccess = () => {
        const tx = req.result.transaction(STORE_NAME, mode);
        const out = fn(tx.objectStore(STORE_NAME));
        tx.oncomplete = () => res(out.result);
        tx.onerror = () => rej(tx.error);
      };
      req.onerror = () => rej(req.error);
    });
  }
  async function loadSession() {
    let restored = null;
    try {
      restored = await idbOp("readonly", (st) => st.get(SESSION_KEY));
    } catch {
    }
    if (!restored) {
      try {
        restored = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      } catch {
      }
    }
    return restored;
  }
  async function persistSession(payload) {
    try {
      await idbOp("readwrite", (st) => st.put(payload, SESSION_KEY));
      return "Saved locally";
    } catch {
      try {
        const lightCards = payload.cards.map((c) => ({
          ...c,
          img: c.img && c.img.startsWith("data:") ? null : c.img
        }));
        localStorage.setItem(SESSION_KEY, JSON.stringify({ ...payload, cards: lightCards }));
        return "Saved (embedded photos exceeded localStorage)";
      } catch {
        return "Not saved";
      }
    }
  }

  // js/history.mjs
  var History = class {
    constructor({ limit = 100, onChange = () => {
    } } = {}) {
      if (!Number.isInteger(limit) || limit < 1) throw new RangeError("History limit must be a positive integer.");
      this.limit = limit;
      this.onChange = onChange;
      this.listeners = /* @__PURE__ */ new Set();
      this.undoStack = [];
      this.redoStack = [];
      this.present = null;
      this.activeCoalesceKey = null;
    }
    get canUndo() {
      return this.undoStack.length > 0;
    }
    get canRedo() {
      return this.redoStack.length > 0;
    }
    get undoLabel() {
      const entry = this.undoStack.at(-1);
      return entry ? `Undo: ${entry.label}` : "Undo";
    }
    get redoLabel() {
      const entry = this.redoStack.at(-1);
      return entry ? `Redo: ${entry.label}` : "Redo";
    }
    isCoalescing(coalesceKey) {
      return this.activeCoalesceKey === coalesceKey;
    }
    notify() {
      this.onChange(this);
      for (const listener of this.listeners) listener(this);
    }
    initialize(snapshot) {
      this.present = snapshot;
      this.undoStack = [];
      this.redoStack = [];
      this.activeCoalesceKey = null;
      this.notify();
    }
    refresh(snapshot) {
      if (this.present !== null) this.present = snapshot;
    }
    record(snapshot, label, coalesceKey = null) {
      if (this.present === null) {
        this.initialize(snapshot);
        return;
      }
      const coalescing = coalesceKey !== null && this.activeCoalesceKey === coalesceKey && this.undoStack.at(-1)?.coalesceKey === coalesceKey;
      if (!coalescing) {
        this.undoStack.push({ snapshot: this.present, label, coalesceKey });
        if (this.undoStack.length > this.limit) this.undoStack.shift();
      }
      this.present = snapshot;
      this.redoStack = [];
      this.activeCoalesceKey = coalesceKey;
      this.notify();
    }
    endCoalescing(coalesceKey = null) {
      if (coalesceKey === null || this.activeCoalesceKey === coalesceKey) {
        this.activeCoalesceKey = null;
      }
    }
    undo() {
      if (!this.canUndo) return null;
      this.activeCoalesceKey = null;
      const entry = this.undoStack.pop();
      this.redoStack.push({ snapshot: this.present, label: entry.label });
      this.present = entry.snapshot;
      this.notify();
      return { snapshot: this.present, label: entry.label };
    }
    redo() {
      if (!this.canRedo) return null;
      this.activeCoalesceKey = null;
      const entry = this.redoStack.pop();
      this.undoStack.push({ snapshot: this.present, label: entry.label, coalesceKey: null });
      if (this.undoStack.length > this.limit) this.undoStack.shift();
      this.present = entry.snapshot;
      this.notify();
      return { snapshot: this.present, label: entry.label };
    }
    subscribe(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }
  };

  // js/companion-utils.mjs
  var CARD_WIDTH_UNITS = 170;
  var FORBIDDEN_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
  var KNOWN_ROOT_KEYS = /* @__PURE__ */ new Set(["version", "name", "savedAt", "count", "settings", "cards"]);
  var KNOWN_CARD_KEYS = /* @__PURE__ */ new Set([
    "name",
    "title",
    "genre",
    "place",
    "location",
    "loc",
    "year",
    "abbreviation",
    "abbr",
    "code",
    "h",
    "s",
    "accent",
    "img",
    "photo",
    "imgUrl",
    "photoUrl",
    "image",
    "iw",
    "ih",
    "zm",
    "photoZoom",
    "px",
    "photoX",
    "py",
    "photoY",
    "corsLimited",
    "kind",
    "role",
    "company",
    "phone",
    "email",
    "website",
    "address",
    "qrText",
    "nfcUrl",
    "stampText",
    "stx",
    "stampShape",
    "sk",
    "borderStyle",
    "locked",
    ...Object.keys(blankCard()),
    ...CARD_STYLE_OVERRIDE_KEYS
  ]);
  function extractExtraKeys(obj, knownSet) {
    const extras = {};
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return extras;
    for (const [k, v] of Object.entries(obj)) {
      if (FORBIDDEN_KEYS.has(k) || knownSet.has(k) || v === void 0) continue;
      try {
        extras[k] = typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v));
      } catch {
      }
    }
    return extras;
  }
  function normalizeHex2(raw, fallback = "#ff5a36") {
    return normalizeHex(raw, fallback);
  }
  function hexToHslComponents(raw) {
    const clean = normalizeHex(raw, "");
    const rgb = hexToRgb(clean);
    if (!rgb) return null;
    const r = rgb[0] / 255;
    const g = rgb[1] / 255;
    const b = rgb[2] / 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const df = mx - mn;
    const l = (mx + mn) / 2;
    if (!df) return { h: 0, s: 0, accent: clean };
    const h = mx === r ? (g - b) / df % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4;
    const denom = 1 - Math.abs(2 * l - 1) || 1;
    return {
      h: Math.round((h * 60 + 360) % 360),
      s: Number(Math.max(0, Math.min(1, df / denom)).toFixed(3)),
      accent: clean
    };
  }
  function cleanImageSource(value) {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (/^data:image\//i.test(trimmed)) return trimmed;
    return /^https?:\/\//i.test(trimmed) ? trimmed : "";
  }
  function resolveCardImages(base) {
    const candidates = [
      cleanImageSource(base.img),
      cleanImageSource(base.photo),
      cleanImageSource(base.imgUrl),
      cleanImageSource(base.photoUrl),
      cleanImageSource(base.image)
    ].filter(Boolean);
    return {
      img: candidates.find((src) => src.startsWith("data:")) || null,
      imgUrl: candidates.find((src) => /^https?:\/\//i.test(src)) || ""
    };
  }
  function createSampleCompanionDeck(limit = 6) {
    const cards = SAMPLE_CARDS.slice(0, Math.max(1, limit)).map((c, i) => normalizeCompanionCard(c, i, { fallbackSample: true }));
    return {
      version: 1,
      name: "Sample Trading Deck",
      savedAt: (/* @__PURE__ */ new Date()).toISOString(),
      count: cards.length,
      settings: { ...SET0, cardBack: true },
      cards
    };
  }
  function normalizeCompanionCard(rawCard, idx = 0, { fallbackSample = false } = {}) {
    const base = rawCard && typeof rawCard === "object" ? rawCard : {};
    const fallback = fallbackSample ? SAMPLE_CARDS[idx % SAMPLE_CARDS.length] || blankCard() : blankCard();
    const rawTitle = base.name !== void 0 && base.name !== "" ? base.name : base.title !== void 0 ? base.title : fallback.title;
    const title = String(rawTitle ?? "");
    const genre = String(base.genre ?? fallback.genre ?? "");
    const loc = String(base.place ?? base.location ?? base.loc ?? fallback.loc ?? "");
    const year = String(base.year ?? fallback.year ?? "");
    const rawCode = base.abbreviation ?? base.abbr ?? base.code;
    const code = rawCode !== void 0 ? String(rawCode) : fallbackSample ? String(fallback.code || "") : abbr(base.kind === "album" ? loc || title : title);
    const parsedAccent = hexToHslComponents(base.accent);
    const hasExplicitHue = base.h !== void 0 && base.h !== null && base.h !== "" && Number.isFinite(Number(base.h));
    const hasExplicitSat = base.s !== void 0 && base.s !== null && base.s !== "" && Number.isFinite(Number(base.s));
    const h = hasExplicitHue ? (Number(base.h) % 360 + 360) % 360 : parsedAccent ? parsedAccent.h : fallbackSample ? fallback.h ?? 35 : hueOf(title);
    const s = hasExplicitSat ? Math.max(0, Math.min(1, Number(base.s))) : parsedAccent ? parsedAccent.s : fallback.s ?? 0.75;
    const { img, imgUrl } = resolveCardImages(base);
    const styleOverrides = sanitizeCardStyleOverrides(base, THEMES, STAMPS);
    const stxRaw = base.stampText ?? base.stx;
    const iw = Number(base.iw);
    const ih = Number(base.ih);
    const hasDims = Number.isFinite(iw) && iw > 0 && Number.isFinite(ih) && ih > 0;
    const borderStyleRaw = !styleOverrides.border && base.borderStyle !== void 0 ? Number(base.borderStyle) : void 0;
    const unknownCardProps = extractExtraKeys(base, KNOWN_CARD_KEYS);
    return {
      ...unknownCardProps,
      ...blankCard(),
      title,
      genre,
      loc,
      year,
      code,
      h,
      s,
      img,
      imgUrl,
      ...hasDims ? { iw: Math.round(iw), ih: Math.round(ih) } : {},
      zm: Math.max(1, Math.min(3, Number(base.photoZoom ?? base.zm) || 1)),
      px: Math.max(-100, Math.min(100, Number(base.photoX ?? base.px) || 0)),
      py: Math.max(-100, Math.min(100, Number(base.photoY ?? base.py) || 0)),
      corsLimited: Boolean(base.corsLimited),
      ...base.kind === "album" || base.kind === "visiting" ? { kind: base.kind } : {},
      ...base.role ? { role: String(base.role) } : {},
      ...base.company ? { company: String(base.company) } : {},
      ...base.phone ? { phone: String(base.phone) } : {},
      ...base.email ? { email: String(base.email) } : {},
      ...base.website ? { website: String(base.website) } : {},
      ...base.address ? { address: String(base.address) } : {},
      ...base.qrText ? { qrText: String(base.qrText) } : {},
      ...base.nfcUrl ? { nfcUrl: String(base.nfcUrl).trim() } : {},
      ...styleOverrides,
      ...borderStyleRaw !== void 0 && Number.isFinite(borderStyleRaw) ? { borderStyle: borderStyleRaw } : {},
      ...stxRaw !== void 0 && String(stxRaw) !== "" ? { stx: String(stxRaw) } : {},
      ...parsedAccent?.accent ? { accent: parsedAccent.accent } : {}
    };
  }
  function validateCompanionProjectInput(rawInput, fallbackName = "Imported Deck") {
    const warnings = [];
    let data;
    if (typeof rawInput === "string") {
      const trimmed = rawInput.trim();
      if (!trimmed) {
        return { ok: false, error: "File is empty." };
      }
      try {
        data = JSON.parse(trimmed);
      } catch (err) {
        return { ok: false, error: `Invalid JSON syntax: ${err.message || err}` };
      }
    } else {
      data = rawInput;
    }
    if (Array.isArray(data)) {
      const validRaw2 = data.filter((item) => item && typeof item === "object" && !Array.isArray(item));
      const skipped2 = data.length - validRaw2.length;
      if (skipped2 > 0) warnings.push(`Skipped ${skipped2} invalid card entr${skipped2 === 1 ? "y" : "ies"}.`);
      if (!validRaw2.length) {
        return { ok: false, error: "JSON array does not contain any valid card objects." };
      }
      const cards = validRaw2.map((c, i) => normalizeCompanionCard(c, i));
      return {
        ok: true,
        warnings,
        project: {
          version: 1,
          name: String(fallbackName || "Imported Deck").replace(/\.json$/i, "") || "Imported Deck",
          savedAt: (/* @__PURE__ */ new Date()).toISOString(),
          count: cards.length,
          settings: { ...SET0 },
          cards
        }
      };
    }
    if (!data || typeof data !== "object") {
      return { ok: false, error: "Expected a Ticket Card Studio JSON object or card array." };
    }
    if (data.cards !== void 0 && !Array.isArray(data.cards)) {
      return { ok: false, error: 'Invalid deck format: "cards" must be an array.' };
    }
    const rawList = Array.isArray(data.cards) ? data.cards : [];
    const validRaw = rawList.filter((item) => item && typeof item === "object" && !Array.isArray(item));
    const skipped = rawList.length - validRaw.length;
    if (skipped > 0) warnings.push(`Skipped ${skipped} invalid card entr${skipped === 1 ? "y" : "ies"}.`);
    if (!validRaw.length) {
      return { ok: false, error: "JSON file does not contain any valid cards." };
    }
    if (data.settings !== void 0 && (!data.settings || typeof data.settings !== "object" || Array.isArray(data.settings))) {
      warnings.push("Ignored invalid deck settings block; restored defaults.");
    }
    const rawSettings = data.settings && typeof data.settings === "object" && !Array.isArray(data.settings) ? data.settings : {};
    const settings = { ...SET0, ...rawSettings };
    const safeCount = Number.isFinite(Number(data.count)) && Number(data.count) > 0 ? Math.min(validRaw.length, Math.round(Number(data.count))) : validRaw.length;
    const unknownRootProps = extractExtraKeys(data, KNOWN_ROOT_KEYS);
    return {
      ok: true,
      warnings,
      project: {
        ...unknownRootProps,
        version: Number(data.version) || 1,
        name: String(data.name || settings.sheetTitle || fallbackName || "Ticket Card Deck").trim().replace(/\.json$/i, "") || "Ticket Card Deck",
        savedAt: String(data.savedAt || (/* @__PURE__ */ new Date()).toISOString()),
        count: safeCount,
        settings,
        cards: validRaw.map((c, i) => normalizeCompanionCard(c, i))
      }
    };
  }
  function serializeCompanionProject(project) {
    const safe = project && typeof project === "object" ? project : {};
    const rawCards = Array.isArray(safe.cards) ? safe.cards : [];
    const count = Number.isFinite(Number(safe.count)) && Number(safe.count) > 0 ? Math.min(rawCards.length, Math.round(Number(safe.count))) : rawCards.length;
    const settings = { ...SET0, ...safe.settings || {} };
    const preparedCards = rawCards.map((c, i) => {
      const normalized = normalizeCompanionCard(c, i);
      const accent = normalizeHex(normalized.accent, "") || hslObjectToHex({ h: normalized.h, s: normalized.s, l: 0.52 });
      const border = !normalized.border && normalized.borderStyle !== void 0 ? ensureCardBorderObject(normalized, settings) : normalized.border;
      return {
        ...normalized,
        accent,
        ...border ? { border } : {}
      };
    });
    const payload = buildProjectPayload(settings, preparedCards, count, {
      name: String(safe.name || "Ticket Card Deck"),
      savedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    const unknownRootProps = extractExtraKeys(safe, KNOWN_ROOT_KEYS);
    Object.assign(payload, unknownRootProps);
    payload.cards = payload.cards.map((exportedCard, i) => {
      const srcCard = preparedCards[i];
      const extras = extractExtraKeys(srcCard, KNOWN_CARD_KEYS);
      return Object.keys(extras).length ? { ...extras, ...exportedCard } : exportedCard;
    });
    payload.count = payload.cards.length;
    return JSON.stringify(payload, null, 2);
  }
  function computeCompanionCardLayout(settings = {}) {
    const cardSize = String(settings.cardSize || "ticket");
    const baseSize = SIZES[cardSize] || SIZES.ticket;
    const isVisiting = isVisitingSize(cardSize);
    const orientation = String(settings.cardOrientation || (isVisiting ? "landscape" : "portrait"));
    const mmW = isVisiting ? orientation === "portrait" ? Math.min(baseSize[0], baseSize[1]) : Math.max(baseSize[0], baseSize[1]) : baseSize[0];
    const mmH = isVisiting ? orientation === "portrait" ? Math.max(baseSize[0], baseSize[1]) : Math.min(baseSize[0], baseSize[1]) : baseSize[1];
    const CW2 = CARD_WIDTH_UNITS;
    const CWp = mmW * 2.83465;
    const CHp = mmH * 2.83465;
    const K = CWp / CW2;
    const CH = Number((CHp / K).toFixed(2));
    const pxW = Math.max(120, Math.round(mmW / 25.4 * 300));
    const pxH = Math.max(120, Math.round(mmH / 25.4 * 300));
    return {
      cardSize,
      isVisiting,
      orientation,
      mmW,
      mmH,
      CW: CW2,
      CH,
      CWp,
      CHp,
      K,
      pxW,
      pxH,
      COLS: 1,
      PER: 1,
      GX: 0,
      GY: 0,
      MX: 0,
      MY: 0
    };
  }
  function buildSingleCardSvg({
    card,
    cardIndex = 0,
    settings = {},
    side = "front",
    includeBleed = false,
    fontCss = "",
    renderFront,
    renderBack
  }) {
    const lay = computeCompanionCardLayout(settings);
    const bleedMm = includeBleed ? Math.max(0, Math.min(6, Number(settings.bleedMm ?? 3) || 3)) : 0;
    const bl = bleedMm > 0 ? bleedMm * 2.83465 / lay.K : 0;
    const totalMmW = lay.mmW + 2 * bleedMm;
    const totalMmH = lay.mmH + 2 * bleedMm;
    const pxW = Math.max(120, Math.round(totalMmW / 25.4 * 300));
    const pxH = Math.max(120, Math.round(totalMmH / 25.4 * 300));
    const slotCfg = {
      ...SET0,
      ...settings,
      lay,
      one: true,
      interactive: false,
      cropMarks: false,
      bleed: bleedMm > 0,
      bleedMm,
      allowSingleBleed: bleedMm > 0
    };
    const inner = side === "back" ? renderBack(cardIndex, slotCfg, card) : renderFront(card, cardIndex, slotCfg);
    const vbX = (-bl).toFixed(4);
    const vbY = (-bl).toFixed(4);
    const vbW = (lay.CW + 2 * bl).toFixed(4);
    const vbH = (lay.CH + 2 * bl).toFixed(4);
    const styleBlock = fontCss ? `<defs><style>${fontCss}</style></defs>` : "";
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${totalMmW.toFixed(2)}mm" height="${totalMmH.toFixed(2)}mm">${styleBlock}${inner}</svg>`,
      mmW: totalMmW,
      mmH: totalMmH,
      pxW,
      pxH,
      ptW: totalMmW * 2.83465,
      ptH: totalMmH * 2.83465
    };
  }
  function getBorderPresetDefaults(styleId) {
    const entry = BORDER_STYLES.find((b) => b.id === Number(styleId));
    return entry ? { style: entry.id, ...entry.defaults } : { style: 0 };
  }
  function ensureCardBorderObject(card, settings = {}) {
    if (card.border && typeof card.border === "object") {
      return { ...getBorderPresetDefaults(card.border.style ?? settings.borderStyle ?? 0), ...card.border };
    }
    const styleId = Number(card.borderStyle ?? settings.borderStyle ?? 0) || 0;
    return {
      ...getBorderPresetDefaults(styleId),
      wear: card.border?.wear ?? settings.borderWear ?? 0
    };
  }
  function ensureCardExtraStamps(card, settings = {}) {
    if (Array.isArray(card.extraStamps)) {
      return sanitizeExtraStamps(card.extraStamps);
    }
    if (Array.isArray(settings.extraStamps) && settings.extraStamps.length) {
      return sanitizeExtraStamps(settings.extraStamps);
    }
    const legacyText = card.stamp2 !== void 0 ? card.stamp2 : settings.stamp2;
    if (legacyText && String(legacyText).trim()) {
      return sanitizeExtraStamps([{ id: "xs_1", text: String(legacyText), shape: "rect", year: "", scale: 85, r: 0, autoColor: true, fillMode: "inherit" }]);
    }
    return [];
  }

  // js/companion.js
  var $ = (id) => document.getElementById(id);
  var COMPANION_STORAGE_KEY = "ticketStudioCompanionV1";
  var COMPANION_LIBRARY_KEY = "ticketStudioCompanionLibraryV1";
  var COMPANION_IDB_NAME = "ticketgen_companion_db";
  var COMPANION_IDB_STORE = "decks";
  var MAX_SHELF_DECKS = 12;
  var state = {
    project: createSampleCompanionDeck(6),
    activeIndex: 0,
    flipped: false,
    includeBleed: false,
    activeTab: "content",
    viewMode: "showcase",
    // "showcase" | "binder" | "collection"
    binderPage: 0,
    binderFlipAll: false,
    zenMode: false,
    zoomInspect: false,
    collectionSearch: "",
    collectionFilter: "all",
    collectionSort: "custom",
    selectMode: false,
    selectedIndices: [],
    copiedStyle: null,
    renderStamp: 0,
    batchExportBusy: false,
    isDirty: false,
    sourceLabel: "Sample Preview",
    projectGeneration: 0
  };
  var gridThumbCache = /* @__PURE__ */ new WeakMap();
  var COPYABLE_STYLE_KEYS = Object.freeze([
    .../* @__PURE__ */ new Set([...CARD_STYLE_OVERRIDE_KEYS, "h", "s", "accent", "stx", "borderStyle"])
  ]);
  var STYLE_RECIPES = Object.freeze({
    obsidian: {
      label: "Obsidian Brass",
      theme: "obsidian",
      accent: "#d4af37",
      border: { style: 22, width: 1.4, inset: 2.8, lineGap: 3.8, ornament: "diamond", ornamentSize: 5 },
      paperPattern: "guilloche",
      paperPatternOpacity: 20,
      sk: "crown",
      cornerHardware: "hex_nuts"
    },
    jade: {
      label: "Emerald Deco",
      theme: "jade",
      accent: "#d9b970",
      border: { style: 18, width: 1.25, inset: 2.8, ornament: "spark", ornamentSize: 5 },
      paperPattern: "stipple",
      paperPatternOpacity: 24,
      sk: "wreath",
      cornerHardware: "photo_corners"
    },
    acid: {
      label: "Acid Circuit",
      theme: "acid",
      accent: "#b7ff2a",
      border: { style: 20, width: 1.3, inset: 2.8, corner: "chamfered", ornament: "crosshair", ornamentSize: 5 },
      paperPattern: "diag_rib",
      paperPatternOpacity: 22,
      sk: "waveform",
      cornerHardware: "hex_nuts"
    },
    parchment: {
      label: "Wax Ledger",
      theme: "parchment",
      accent: "#9e4028",
      border: { style: 21, width: 1.2, inset: 3, corner: "rounded", ornament: "clover", ornamentSize: 5 },
      paperPattern: "stipple",
      paperPatternOpacity: 28,
      sk: "wax",
      cornerHardware: "wax_drops"
    },
    solar: {
      label: "Solar Stage",
      theme: "solar",
      accent: "#ff9e2c",
      border: { style: 19, width: 1.35, inset: 2.6, corner: "rounded", ornament: "star", ornamentSize: 5 },
      paperPattern: "grooves",
      paperPatternOpacity: 26,
      sk: "adapter45",
      cornerHardware: "rivets"
    },
    sakura: {
      label: "Sakura Foil",
      theme: "sakura",
      accent: "#c9386b",
      border: { style: 23, width: 1.2, inset: 3, ornament: "spark", ornamentSize: 5 },
      paperPattern: "stars",
      paperPatternOpacity: 26,
      sk: "film",
      cornerHardware: "photo_corners"
    }
  });
  function cloneSnapshotValue(value) {
    try {
      if (typeof structuredClone === "function") return structuredClone(value);
    } catch {
    }
    return JSON.parse(JSON.stringify(value));
  }
  function captureHistorySnapshot() {
    return {
      project: cloneSnapshotValue(state.project),
      activeIndex: state.activeIndex,
      includeBleed: state.includeBleed,
      isDirty: state.isDirty,
      sourceLabel: state.sourceLabel
    };
  }
  function syncHistoryButtons() {
    const undoBtn = $("mc-undo-btn");
    const redoBtn = $("mc-redo-btn");
    if (undoBtn) {
      undoBtn.disabled = !history.canUndo;
      undoBtn.title = history.canUndo ? `${history.undoLabel} (Ctrl+Z)` : "Nothing to undo";
    }
    if (redoBtn) {
      redoBtn.disabled = !history.canRedo;
      redoBtn.title = history.canRedo ? `${history.redoLabel} (Ctrl+Y)` : "Nothing to redo";
    }
  }
  var history = new History({ limit: 40, onChange: syncHistoryButtons });
  var alertDismissTimer = null;
  function showAlertBanner(message, level = "error", autoHideMs = 0) {
    const banner = $("mc-alert-banner");
    const text = $("mc-alert-text");
    if (!banner || !text) return;
    clearTimeout(alertDismissTimer);
    banner.dataset.level = level;
    text.textContent = String(message || "");
    banner.hidden = false;
    if (autoHideMs > 0) {
      alertDismissTimer = setTimeout(() => {
        banner.hidden = true;
      }, autoHideMs);
    }
  }
  function hideAlertBanner() {
    clearTimeout(alertDismissTimer);
    const banner = $("mc-alert-banner");
    if (banner) banner.hidden = true;
  }
  var activeConfirmResolver = null;
  function resolveConfirmModal(confirmed) {
    const modal = $("mc-confirm-modal");
    if (modal) modal.hidden = true;
    const resolve = activeConfirmResolver;
    activeConfirmResolver = null;
    if (resolve) resolve(Boolean(confirmed));
  }
  function confirmAction({
    title = "Confirm Action",
    message = "Are you sure?",
    confirmLabel = "Confirm",
    danger = false
  } = {}) {
    const modal = $("mc-confirm-modal");
    if (!modal) return Promise.resolve(true);
    if (activeConfirmResolver) resolveConfirmModal(false);
    if ($("mc-confirm-title")) $("mc-confirm-title").textContent = title;
    if ($("mc-confirm-msg")) $("mc-confirm-msg").textContent = message;
    const okBtn = $("mc-confirm-ok");
    if (okBtn) {
      okBtn.textContent = confirmLabel;
      okBtn.className = danger ? "mc-btn mc-btn-danger" : "mc-btn mc-btn-accent";
    }
    modal.hidden = false;
    return new Promise((resolve) => {
      activeConfirmResolver = resolve;
      okBtn?.focus();
    });
  }
  function syncStyleClipboardButtons() {
    const ready = Boolean(state.copiedStyle?.props);
    const hint = ready ? `Paste copied style from "${state.copiedStyle.sourceTitle}" without changing text or photo` : "Copy a card's visual style first";
    const btn = $("mc-paste-style-btn");
    if (btn) {
      btn.disabled = !ready;
      btn.classList.toggle("is-ready", ready);
      btn.title = hint;
    }
    const bulkBtn = $("mc-bulk-paste-style");
    if (bulkBtn) {
      bulkBtn.disabled = !ready || state.selectedIndices.length === 0;
      bulkBtn.classList.toggle("is-ready", ready && state.selectedIndices.length > 0);
      bulkBtn.title = hint;
    }
  }
  var SECTION_OVERRIDE_KEYS = Object.freeze({
    content: ["photoMounts", "photoFilter", "halftone", "doors", "side", "leftMargin", "admitText", "passText"],
    appearance: ["theme", "palette", "accent", "gradMode", "gradStops", "gradStopOffsets", "gradientAngle", "gradientSpread", "titleFont", "titleScale", "subFont", "subScale", "centerTitle", "yearBadge", "yearBadgeWashed"],
    decoration: ["border", "borderStyle", "cornerHardware", "paperPattern", "paperPatternOpacity", "paperPatternScale", "paperPatternColorMode", "paperPatternColor", "paperPatternSeed", "grain", "edgeWear", "scuffs", "scuffRotation", "tearStyle", "tearNotches", "sk", "stx", "stampYear", "stampStyle", "stampColor", "stampAuto", "stampSize", "stampWear", "stampPos", "stamp2", "stamp2Pos", "extraStamps", "tape"],
    production: ["nfc", "nfcStyle", "nfcWithYt", "nfcScale", "punchHole", "vcBadge", "back"]
  });
  function hasCardFieldOverride(card, key) {
    if (!card) return false;
    if (key === "zm") return Number.isFinite(Number(card.zm)) && Math.abs(Number(card.zm) - 1) > 1e-3;
    if (key === "px" || key === "py") return Math.abs(Number(card[key]) || 0) > 0;
    const v = card[key];
    if (v === void 0 || v === null || v === "") return false;
    if (Array.isArray(v)) return v.length > 0;
    return true;
  }
  function getSectionOverrideCount(card, section) {
    if (!card) return 0;
    const keys = SECTION_OVERRIDE_KEYS[section] || [];
    let count = 0;
    for (const key of keys) {
      if (hasCardFieldOverride(card, key)) count += 1;
    }
    if (section === "content") {
      if (hasCardFieldOverride(card, "zm")) count += 1;
      if (hasCardFieldOverride(card, "px")) count += 1;
      if (hasCardFieldOverride(card, "py")) count += 1;
    }
    return count;
  }
  function updateSectionOverrideIndicators() {
    const { card } = getActiveCard();
    let total = 0;
    Object.keys(SECTION_OVERRIDE_KEYS).forEach((sec) => {
      const count = getSectionOverrideCount(card, sec);
      total += count;
      const dot = document.querySelector(`[data-mc-tab-dot="${sec}"]`);
      if (dot) dot.hidden = count === 0;
      const badge = document.querySelector(`[data-mc-sec-badge="${sec}"]`);
      if (badge) {
        badge.hidden = count === 0;
        if (count > 0) badge.textContent = count === 1 ? "1 Override" : `${count} Overrides`;
      }
      const resetBtn = document.querySelector(`[data-mc-reset-section="${sec}"]`);
      if (resetBtn) resetBtn.disabled = count === 0;
    });
    const headerPill = $("mc-edit-override-pill");
    if (headerPill) {
      headerPill.hidden = total === 0;
      if (total > 0) headerPill.textContent = total === 1 ? "1 Custom Override" : `${total} Overrides`;
    }
    document.querySelectorAll("[data-mc-override-key]").forEach((el) => {
      const key = el.dataset.mcOverrideKey;
      const active = hasCardFieldOverride(card, key);
      el.dataset.mcOverridden = active ? "true" : "false";
    });
  }
  function setActiveEditorTab(tabName) {
    const aliases = {
      info: "content",
      theme: "appearance",
      borders: "decoration",
      stamps: "decoration",
      back: "production"
    };
    const target = aliases[tabName] || (SECTION_OVERRIDE_KEYS[tabName] ? tabName : "content");
    state.activeTab = target;
    document.querySelectorAll("[data-mc-tab]").forEach((btn) => {
      const active = btn.dataset.mcTab === target;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll("[data-mc-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.mcPanel !== target;
    });
  }
  function setDirty(dirty) {
    state.isDirty = Boolean(dirty);
    if ($("mc-dirty-badge")) $("mc-dirty-badge").hidden = !state.isDirty;
    if ($("mc-export-json")) $("mc-export-json").classList.toggle("is-dirty", state.isDirty);
  }
  function setExportMenuOpen(open) {
    const menu = $("mc-export-menu");
    const btn = $("mc-export-menu-btn");
    if (!menu || !btn) return;
    const isOpen = Boolean(open);
    if (isOpen) {
      const selCount = state.selectedIndices.length;
      const totalCount = getActiveCards().length;
      if ($("mc-batch-export-label")) {
        $("mc-batch-export-label").textContent = selCount ? `Selection (${selCount})` : `Whole Deck (${totalCount})`;
      }
      if ($("mc-deck-zip-sub")) {
        $("mc-deck-zip-sub").textContent = selCount ? `${selCount} selected card PNGs` : `All ${totalCount} cards at 300 DPI`;
      }
      if ($("mc-deck-pdf-sub")) {
        $("mc-deck-pdf-sub").textContent = selCount ? `${selCount} selected card PDF` : `All ${totalCount} cards 300 DPI PDF`;
      }
    }
    menu.hidden = !isOpen;
    btn.setAttribute("aria-expanded", String(isOpen));
    btn.classList.toggle("is-active", isOpen);
  }
  function setEditorOpen(open) {
    const editor = $("mc-editor");
    const btn = $("mc-edit-btn");
    if (!editor) return;
    editor.hidden = !open;
    if (btn) {
      btn.classList.toggle("is-active", open);
      btn.setAttribute("aria-expanded", String(open));
    }
    if (open) {
      setActiveEditorTab(state.activeTab);
      syncEditorInputs();
    }
  }
  function isNativeCapacitor() {
    return Boolean(typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.());
  }
  function setStatus(msg) {
    if ($("mc-status")) $("mc-status").textContent = String(msg || "");
  }
  function getActiveCards() {
    const cards = Array.isArray(state.project.cards) ? state.project.cards : [];
    const lim = Number.isFinite(Number(state.project.count)) && Number(state.project.count) > 0 ? Math.min(cards.length, Number(state.project.count)) : cards.length;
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
  var COMPANION_SYNC_CHANNEL = "ticket-studio-sync";
  var COMPANION_SYNC_TS_KEY = "ticketStudioCompanionSyncTs";
  var sheetSyncChannel = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      sheetSyncChannel = new BroadcastChannel(COMPANION_SYNC_CHANNEL);
    }
  } catch {
    sheetSyncChannel = null;
  }
  function cloneCardsForSheet(cards = []) {
    return cards.map((c) => {
      try {
        return typeof structuredClone === "function" ? structuredClone(c) : JSON.parse(JSON.stringify(c));
      } catch {
        return { ...c };
      }
    });
  }
  async function pushCompanionStateToSheet({ force = false, quiet = true } = {}) {
    if (isNativeCapacitor() || window.location?.protocol === "file:") return false;
    if (!force && state.sourceLabel !== "Sheet Editor") return false;
    try {
      const prev = await loadSession().catch(() => null);
      const cards = cloneCardsForSheet(getActiveCards());
      if (!cards.length) return false;
      const prevSettings = prev?.settings && typeof prev.settings === "object" ? prev.settings : {};
      const nextSettings = {
        ...SET0,
        ...prevSettings,
        ...state.project.settings || {},
        sheetTitle: String(state.project.name || prevSettings.sheetTitle || SET0.sheetTitle)
      };
      const result = await persistSession({
        v: 1,
        count: cards.length,
        settings: nextSettings,
        cards
      });
      const ts = Date.now();
      try {
        localStorage.setItem(COMPANION_SYNC_TS_KEY, String(ts));
      } catch {
      }
      try {
        sheetSyncChannel?.postMessage({ type: "sheet-updated", from: "companion", ts });
      } catch {
      }
      if (force) {
        state.sourceLabel = "Sheet Editor";
        setDirty(false);
      }
      if (!quiet) {
        setStatus(`Synced ${cards.length} card${cards.length === 1 ? "" : "s"} to Sheet Editor (${result}).`);
      }
      return true;
    } catch {
      if (!quiet) setStatus("Could not sync changes to Sheet Editor.");
      return false;
    }
  }
  async function persistLocalCompanionState({ syncSheet = true } = {}) {
    const payload = {
      project: state.project,
      activeIndex: state.activeIndex,
      includeBleed: state.includeBleed,
      isDirty: state.isDirty,
      sourceLabel: state.sourceLabel,
      savedAtMs: Date.now()
    };
    try {
      await companionIdbOp("readwrite", (st) => st.put(payload, COMPANION_STORAGE_KEY));
    } catch {
      try {
        const lightCards = (payload.project?.cards || []).map((c) => ({
          ...c,
          img: c.img && c.img.startsWith("data:") ? null : c.img
        }));
        localStorage.setItem(COMPANION_STORAGE_KEY, JSON.stringify({
          ...payload,
          project: { ...payload.project, cards: lightCards }
        }));
      } catch {
      }
    }
    if (syncSheet && state.sourceLabel === "Sheet Editor") {
      await pushCompanionStateToSheet({ force: false, quiet: true });
    }
  }
  async function loadSheetSessionIntoCompanion({ preserveIndex = false, notifyEmpty = false } = {}) {
    try {
      const session = await loadSession();
      if (!session || !Array.isArray(session.cards) || !session.cards.length) {
        if (notifyEmpty) {
          showAlertBanner("No saved Sheet Editor deck found yet — edit cards in Studio or Open JSON.", "info");
        }
        return false;
      }
      const count = Math.max(1, Math.min(session.cards.length, Number(session.count) || session.cards.length));
      const cards = session.cards.slice(0, count);
      const hasMeaningfulContent = cards.some(
        (c) => Boolean(c && (c.title || c.img || c.imgUrl || c.genre || c.loc || c.role || c.company))
      );
      if (!hasMeaningfulContent && !notifyEmpty) {
        return false;
      }
      const rawSettings = session.settings && typeof session.settings === "object" ? session.settings : {};
      const deckTitle = String(rawSettings.sheetTitle || "").trim() || "Current Sheet";
      const check = validateCompanionProjectInput(
        {
          v: 1,
          name: deckTitle,
          count,
          settings: { ...SET0, ...rawSettings },
          cards
        },
        deckTitle
      );
      if (!check.ok) {
        if (notifyEmpty) showAlertBanner(`Could not load sheet cards: ${check.error}`, "warn");
        return false;
      }
      state.project = check.project;
      state.activeIndex = preserveIndex ? Math.max(0, Math.min(getActiveCards().length - 1, state.activeIndex)) : 0;
      state.flipped = false;
      state.selectedIndices = [];
      state.selectMode = false;
      state.sourceLabel = "Sheet Editor";
      setDirty(false);
      return true;
    } catch {
      return false;
    }
  }
  async function loadLocalCompanionState() {
    let raw = null;
    try {
      raw = await companionIdbOp("readonly", (st) => st.get(COMPANION_STORAGE_KEY));
    } catch {
    }
    if (!raw) {
      try {
        raw = JSON.parse(localStorage.getItem(COMPANION_STORAGE_KEY) || "null");
      } catch {
      }
    }
    const preferDesktopSheet = !isNativeCapacitor() && window.location?.protocol !== "file:";
    if (preferDesktopSheet && !raw?.isDirty) {
      const loadedSheet = await loadSheetSessionIntoCompanion();
      if (loadedSheet) {
        if (Number.isFinite(Number(raw?.includeBleed)) || typeof raw?.includeBleed === "boolean") {
          state.includeBleed = Boolean(raw.includeBleed);
        }
        return;
      }
    }
    try {
      if (raw && typeof raw === "object" && raw.project) {
        const check = validateCompanionProjectInput(raw.project, raw.project.name || "Saved Companion Deck");
        if (!check.ok) {
          showAlertBanner(`Could not restore previous local session (${check.error}). Loaded sample deck instead.`, "warn");
          return;
        }
        state.project = check.project;
        state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(raw.activeIndex) || 0));
        state.includeBleed = Boolean(raw.includeBleed);
        state.sourceLabel = String(raw.sourceLabel || "Local Session");
        setDirty(Boolean(raw.isDirty));
        if (raw.isDirty) {
          showAlertBanner(`Recovered unsaved local changes for "${state.project.name || "Deck"}".`, "info", 7e3);
        }
      }
    } catch {
    }
  }
  async function loadDeckShelf() {
    try {
      const raw = await companionIdbOp("readonly", (st) => st.get(COMPANION_LIBRARY_KEY));
      if (Array.isArray(raw)) return raw;
    } catch {
    }
    try {
      const ls = JSON.parse(localStorage.getItem(COMPANION_LIBRARY_KEY) || "[]");
      return Array.isArray(ls) ? ls : [];
    } catch {
      return [];
    }
  }
  async function saveDeckShelf(entries) {
    const clipped = (Array.isArray(entries) ? entries : []).slice(0, MAX_SHELF_DECKS);
    try {
      await companionIdbOp("readwrite", (st) => st.put(clipped, COMPANION_LIBRARY_KEY));
      return true;
    } catch {
      try {
        const light = clipped.map((e) => ({
          ...e,
          project: {
            ...e.project,
            cards: (e.project?.cards || []).map((c) => ({ ...c, img: c.img?.startsWith("data:") ? null : c.img }))
          }
        }));
        localStorage.setItem(COMPANION_LIBRARY_KEY, JSON.stringify(light));
        return true;
      } catch {
        return false;
      }
    }
  }
  async function upsertCurrentDeckToShelf(customName) {
    const shelf = await loadDeckShelf();
    const deckName = String(customName || state.project.name || "Untitled Deck").trim() || "Untitled Deck";
    const count = getActiveCards().length;
    const entry = {
      id: `deck-${deckName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${count}`,
      name: deckName,
      count,
      sourceLabel: state.sourceLabel || "Deck",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      project: cloneSnapshotValue(state.project)
    };
    const filtered = shelf.filter((item) => item.name !== deckName);
    await saveDeckShelf([entry, ...filtered]);
    return entry;
  }
  async function renderDeckShelfModal() {
    const listEl = $("mc-library-list");
    if (!listEl) return;
    const shelf = await loadDeckShelf();
    listEl.replaceChildren();
    if (!shelf.length) {
      listEl.innerHTML = `<div class="mc-collection-empty">No decks saved in shelf yet. Open a JSON file or tap "Save Current Deck to Shelf".</div>`;
      return;
    }
    shelf.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "mc-library-row";
      const when = entry.updatedAt ? new Date(entry.updatedAt).toLocaleDateString() : "";
      row.innerHTML = `
      <div class="mc-library-meta">
        <strong>${escapeHtml2(entry.name || "Untitled Deck")}</strong>
        <span>${Number(entry.count) || 0} card${entry.count === 1 ? "" : "s"} · ${escapeHtml2(entry.sourceLabel || "Deck")}${when ? ` · ${escapeHtml2(when)}` : ""}</span>
      </div>
      <div class="mc-library-row-actions">
        <button class="mc-btn mc-btn-xs mc-btn-accent" type="button" data-shelf-load="${escapeHtml2(entry.id)}">Load</button>
        <button class="mc-btn mc-btn-xs mc-btn-danger" type="button" data-shelf-del="${escapeHtml2(entry.id)}" aria-label="Remove deck">✕</button>
      </div>`;
      listEl.append(row);
    });
  }
  function openDeckShelfModal() {
    const modal = $("mc-library-modal");
    if (!modal) return;
    renderDeckShelfModal();
    modal.hidden = false;
  }
  function closeDeckShelfModal() {
    const modal = $("mc-library-modal");
    if (modal) modal.hidden = true;
  }
  function hydrateCardImageDimensions(card, expectedSrc) {
    return new Promise((resolve) => {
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
      if (!src || card.iw > 0 && card.ih > 0) continue;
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
    const chunk = 32768;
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
  function escapeHtml2(text) {
    return String(text || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  }
  function getCoverflowWindow(activeIdx, total) {
    if (total <= 0) return [];
    if (total <= 6) {
      const out2 = [];
      for (let i = 0; i < total; i++) {
        const rel = i - activeIdx;
        if (Math.abs(rel) <= 3) out2.push({ index: i, rel });
      }
      return out2;
    }
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const rel of [-3, -2, -1, 0, 1, 2, 3]) {
      const index = ((activeIdx + rel) % total + total) % total;
      if (!seen.has(index)) {
        seen.add(index);
        out.push({ index, rel });
      }
    }
    return out;
  }
  var deckMotion = {
    offset: 0,
    fanBlend: 0,
    velocity: 0,
    rafId: 0,
    lastTs: 0,
    spinning: false,
    settling: false,
    hadSpin: false,
    crossedCards: 0
  };
  var rouletteAudio = createRouletteAudioController();
  function syncSoundToggleButton() {
    const btn = $("mc-sound-btn");
    if (!btn) return;
    const on = rouletteAudio.isEnabled();
    btn.setAttribute("aria-pressed", String(on));
    btn.classList.toggle("is-active", on);
    const iconWrap = btn.querySelector(".mc-sound-icon");
    if (iconWrap) {
      iconWrap.innerHTML = iconMarkup(on ? "volumeOn" : "volumeOff");
    }
    const lbl = $("mc-sound-lbl");
    if (lbl) lbl.textContent = on ? "Sound" : "Muted";
  }
  function lerpValue(a, b, t) {
    return a + (b - a) * t;
  }
  var slidePool = /* @__PURE__ */ new Map();
  function clearSlidePool() {
    slidePool.clear();
    const track = $("mc-coverflow");
    if (track) track.replaceChildren();
  }
  function getPooledSlide(idx, lay) {
    let slide = slidePool.get(idx);
    if (!slide) {
      slide = createCoverflowSlideElement(idx, lay);
      slidePool.set(idx, slide);
      if (slidePool.size > 28) {
        const oldestKey = slidePool.keys().next().value;
        if (oldestKey !== void 0 && oldestKey !== idx) {
          const oldEl = slidePool.get(oldestKey);
          slidePool.delete(oldestKey);
          if (oldEl && !oldEl.classList.contains("is-active")) oldEl.remove();
        }
      }
    }
    return slide;
  }
  function applyCoverflowSlidePose(slideEl, pos, fanBlend = deckMotion.fanBlend) {
    const blend = Math.max(0, Math.min(1, Number(fanBlend) || 0));
    const d = Math.abs(pos);
    const cfD = Math.min(2.8, d);
    const cfTx = pos * 57 - Math.sign(pos) * Math.max(0, d - 1) * 14;
    const cfTz = -cfD * 92;
    const cfRotY = Math.max(-38, Math.min(38, -pos * 23));
    const cfScale = Math.max(0.46, 1 - cfD * 0.21);
    const cfOpacity = d >= 2.35 ? 0 : d <= 1 ? 1 - d * 0.26 : Math.max(0, 0.74 - (d - 1) * 0.48);
    const fanD = Math.min(3.6, d);
    const fanTx = pos * 34 - Math.sign(pos) * Math.max(0, d - 1) * 4.5;
    const peelLift = d < 0.75 ? Math.sin(d / 0.75 * Math.PI) * 2.2 : 0;
    const fanTy = Math.pow(fanD, 1.38) * 5.2 - peelLift;
    const fanTz = -fanD * 44;
    const fanRotZ = Math.max(-34, Math.min(34, pos * 10.5));
    const fanRotY = Math.max(-14, Math.min(14, -pos * 4.5));
    const fanScale = Math.max(0.68, 1 - fanD * 0.075);
    const fanOpacity = d >= 3.25 ? 0 : d <= 1.2 ? 1 - d * 0.08 : Math.max(0, 0.9 - (d - 1.2) * 0.45);
    const txPct = lerpValue(cfTx, fanTx, blend);
    const tyPct = lerpValue(0, fanTy, blend);
    const tzPx = lerpValue(cfTz, fanTz, blend);
    const rotZ = lerpValue(0, fanRotZ, blend);
    const rotY = lerpValue(cfRotY, fanRotY, blend);
    const scale = lerpValue(cfScale, fanScale, blend);
    const opacity = lerpValue(cfOpacity, fanOpacity, blend);
    slideEl.style.zIndex = String(Math.round(40 - Math.min(3.6, d) * 10));
    slideEl.style.transform = `translate(-50%, -50%) translate3d(${txPct.toFixed(2)}%, ${tyPct.toFixed(2)}%, ${tzPx.toFixed(1)}px) rotateZ(${rotZ.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    slideEl.style.opacity = opacity.toFixed(3);
  }
  function setMotionActiveAttr(active) {
    const shell = $("mc-shell");
    if (!shell) return;
    if (active) shell.dataset.motion = "active";
    else delete shell.dataset.motion;
  }
  function updateCoverflowDrag(dragNorm = deckMotion.offset, fanBlend = deckMotion.fanBlend) {
    const track = $("mc-coverflow");
    if (!track) return;
    track.querySelectorAll(".mc-cf-slide").forEach((slideEl) => {
      if (slideEl.hidden || slideEl.classList.contains("is-exiting")) return;
      const rel = Number(slideEl.dataset.cfRel ?? 0);
      applyCoverflowSlidePose(slideEl, rel + dragNorm, fanBlend);
    });
  }
  function stepActiveCardDuringMotion(delta, { speed = Math.abs(deckMotion.velocity) } = {}) {
    const list = getActiveCards();
    if (list.length <= 1 || !delta) return;
    state.activeIndex = ((state.activeIndex + delta) % list.length + list.length) % list.length;
    state.flipped = false;
    deckMotion.crossedCards += 1;
    rouletteAudio.playTick(speed);
    syncTrackWindowLightweight();
  }
  function syncTrackWindowLightweight() {
    const { list, index } = getActiveCard();
    const track = $("mc-coverflow");
    if (!track || !list.length) return;
    const settings = state.project.settings || {};
    const lay = computeCompanionCardLayout(settings);
    const win = getCoverflowWindow(index, list.length);
    const keepMap = new Map(win.map((w) => [w.index, w.rel]));
    track.querySelectorAll(".mc-cf-slide").forEach((slide) => {
      const sIdx = Number(slide.dataset.cardIndex);
      if (!keepMap.has(sIdx)) {
        slide.hidden = true;
        slide.classList.remove("is-exiting");
        assignActiveSlideIds(slide, false);
      }
    });
    for (const { index: cIdx, rel } of win) {
      const slide = getPooledSlide(cIdx, lay);
      slide.hidden = false;
      slide.classList.remove("is-exiting");
      slide.dataset.cfRel = String(rel);
      if (slide.parentElement !== track) {
        slide.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
        track.append(slide);
      }
      const frontWrap = slide.querySelector(".mc-card-front .mc-card-svg-wrap");
      const frontRenderKey = `${state.renderStamp}|${cIdx}`;
      if (frontWrap && frontWrap.dataset.renderedKey !== frontRenderKey) {
        const frontDoc = buildSingleCardSvg({
          card: list[cIdx],
          cardIndex: cIdx,
          settings,
          side: "front",
          includeBleed: false,
          fontCss: FONTCSS,
          renderFront: renderCard,
          renderBack: renderCardBack
        });
        frontWrap.innerHTML = frontDoc.svg;
        frontWrap.dataset.renderedKey = frontRenderKey;
      }
      assignActiveSlideIds(slide, rel === 0);
      applyCoverflowSlidePose(slide, rel + deckMotion.offset, deckMotion.fanBlend);
    }
    if ($("mc-index-pill")) $("mc-index-pill").textContent = `${index + 1} / ${list.length}`;
    if ($("mc-zen-index")) $("mc-zen-index").textContent = `${index + 1} / ${list.length}`;
  }
  function stopDeckInertia({ snapToCenter = false } = {}) {
    if (deckMotion.rafId) {
      cancelAnimationFrame(deckMotion.rafId);
      deckMotion.rafId = 0;
    }
    deckMotion.spinning = false;
    deckMotion.settling = false;
    deckMotion.velocity = 0;
    if (snapToCenter) {
      deckMotion.offset = 0;
      deckMotion.fanBlend = 0;
      deckMotion.hadSpin = false;
      deckMotion.crossedCards = 0;
      setMotionActiveAttr(false);
      const track = $("mc-coverflow");
      if (track) delete track.dataset.dragging;
      updateCoverflowDrag(0, 0);
    }
  }
  function startDeckSpin({ velocity = 0, settleOnly = false } = {}) {
    const preservedCrossed = deckMotion.crossedCards;
    stopDeckInertia({ snapToCenter: false });
    const track = $("mc-coverflow");
    if (track) track.dataset.dragging = "true";
    setMotionActiveAttr(true);
    deckMotion.velocity = velocity;
    deckMotion.spinning = true;
    deckMotion.settling = Boolean(settleOnly);
    deckMotion.hadSpin = !settleOnly || preservedCrossed > 0;
    deckMotion.lastTs = performance.now();
    const tick = (now) => {
      if (!deckMotion.spinning) return;
      const dt = Math.min(0.05, Math.max(1e-3, (now - deckMotion.lastTs) / 1e3));
      deckMotion.lastTs = now;
      if (!deckMotion.settling) {
        deckMotion.offset += deckMotion.velocity * dt;
        deckMotion.velocity *= Math.pow(0.22, dt);
        while (deckMotion.offset <= -0.5) {
          deckMotion.offset += 1;
          stepActiveCardDuringMotion(1);
        }
        while (deckMotion.offset >= 0.5) {
          deckMotion.offset -= 1;
          stepActiveCardDuringMotion(-1);
        }
        const speed = Math.abs(deckMotion.velocity);
        const targetFan = Math.min(1, speed / 2.2 + Math.min(0.65, Math.abs(deckMotion.offset) * 1.2));
        deckMotion.fanBlend += (targetFan - deckMotion.fanBlend) * Math.min(1, dt * 11);
        if (speed < 0.85) {
          deckMotion.settling = true;
          deckMotion.velocity = 0;
        }
      } else {
        deckMotion.offset *= Math.pow(15e-4, dt);
        deckMotion.fanBlend *= Math.pow(8e-3, dt);
        if (Math.abs(deckMotion.offset) < 4e-3 && deckMotion.fanBlend < 0.012) {
          const shouldPlaySettle = deckMotion.hadSpin;
          stopDeckInertia({ snapToCenter: true });
          if (shouldPlaySettle) rouletteAudio.playSettle();
          renderStage({ structural: true, moveDir: 0 });
          if (!$("mc-editor")?.hidden) syncEditorInputs();
          persistLocalCompanionState();
          return;
        }
      }
      updateCoverflowDrag(deckMotion.offset, deckMotion.fanBlend);
      deckMotion.rafId = requestAnimationFrame(tick);
    };
    deckMotion.rafId = requestAnimationFrame(tick);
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
        clearSlidePool();
      }
      const win = getCoverflowWindow(index, list.length);
      const keepMap = new Map(win.map((w) => [w.index, w.rel]));
      const existingByIndex = /* @__PURE__ */ new Map();
      track.querySelectorAll(".mc-cf-slide").forEach((slide) => {
        const sIdx = Number(slide.dataset.cardIndex);
        if (keepMap.has(sIdx)) {
          if (slide._exitTimer) {
            clearTimeout(slide._exitTimer);
            slide._exitTimer = null;
          }
          slide.hidden = false;
          slide.classList.remove("is-exiting");
          existingByIndex.set(sIdx, slide);
        } else if (structural && moveDir !== 0 && !slide.classList.contains("is-exiting")) {
          const oldRel = Number(slide.dataset.cfRel ?? 0);
          assignActiveSlideIds(slide, false);
          slide.classList.add("is-exiting");
          applyCoverflowSlidePose(slide, oldRel - (moveDir || Math.sign(oldRel) || 1));
          slide._exitTimer = setTimeout(() => {
            slide.hidden = true;
            slide.classList.remove("is-exiting");
          }, 420);
        } else {
          slide.hidden = true;
          slide.classList.remove("is-exiting");
          assignActiveSlideIds(slide, false);
        }
      });
      const newlyEntered = [];
      for (const { index: cIdx, rel } of win) {
        const cItem = list[cIdx];
        const isActive = rel === 0;
        let slide = existingByIndex.get(cIdx) || slidePool.get(cIdx);
        const isNew = !slide;
        if (!slide) {
          slide = getPooledSlide(cIdx, lay);
          if (structural && moveDir !== 0) {
            const entryPos = rel + (moveDir > 0 ? 1 : -1);
            applyCoverflowSlidePose(slide, entryPos);
            slide.style.opacity = "0";
            newlyEntered.push({ slide, rel });
          }
          track.append(slide);
        } else {
          if (slide._exitTimer) {
            clearTimeout(slide._exitTimer);
            slide._exitTimer = null;
          }
          slide.hidden = false;
          slide.classList.remove("is-exiting");
          if (slide.parentElement !== track) track.append(slide);
        }
        slide.dataset.cfRel = String(rel);
        slide.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
        assignActiveSlideIds(slide, isActive);
        const frontWrap = slide.querySelector(".mc-card-front .mc-card-svg-wrap");
        const frontRenderKey = `${state.renderStamp}|${cIdx}`;
        const alreadyFreshDuringMotion = deckMotion.spinning || track.dataset.dragging === "true";
        const shouldRenderFront = !alreadyFreshDuringMotion && (structural || isNew || isActive || refreshAllVisible) || frontWrap && frontWrap.dataset.renderedKey !== frontRenderKey;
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
          frontWrap.dataset.renderedKey = frontRenderKey;
        }
        if (isActive && !alreadyFreshDuringMotion) {
          const backWrap = slide.querySelector(".mc-card-back .mc-card-svg-wrap");
          if (backWrap) {
            const backDoc = buildSingleCardSvg({
              card: cItem,
              cardIndex: cIdx,
              settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
              side: "back",
              includeBleed: false,
              fontCss: FONTCSS,
              renderFront: renderCard,
              renderBack: renderCardBack
            });
            backWrap.innerHTML = backDoc.svg;
          }
        }
        if (!newlyEntered.some((item) => item.slide === slide)) {
          applyCoverflowSlidePose(slide, rel + deckMotion.offset, deckMotion.fanBlend);
        }
      }
      if (newlyEntered.length) {
        void track.offsetWidth;
        for (const item of newlyEntered) {
          applyCoverflowSlidePose(item.slide, item.rel);
        }
      }
    }
    const themeKey = card.theme && THEMES[card.theme] ? card.theme : settings.style || "cream";
    const themeName = THEMES[themeKey]?.n || themeKey;
    const accentHex = hslToHex(card);
    if ($("mc-stage-glow")) {
      $("mc-stage-glow").style.setProperty("--mc-glow", `${accentHex}2a`);
    }
    if ($("mc-deck-name")) $("mc-deck-name").textContent = state.project.name || "Trading Card Binder";
    if ($("mc-deck-count")) $("mc-deck-count").textContent = `${list.length} card${list.length === 1 ? "" : "s"}`;
    if ($("mc-deck-meta")) $("mc-deck-meta").textContent = `${lay.cardSize} · ${state.sourceLabel}`;
    if ($("mc-index-pill")) $("mc-index-pill").textContent = `${index + 1} / ${list.length}`;
    if ($("mc-zen-index")) $("mc-zen-index").textContent = `${index + 1} / ${list.length}`;
    if (state.viewMode === "binder") renderBinderSheet();
    if ($("mc-card-label")) $("mc-card-label").textContent = card.title || `Card #${index + 1}`;
    if ($("mc-card-subline")) $("mc-card-subline").textContent = `${themeName} · ${card.stx || settings.stamp || "Stamp"}`;
    if ($("mc-prev-card")) $("mc-prev-card").disabled = list.length <= 1;
    if ($("mc-next-card")) $("mc-next-card").disabled = list.length <= 1;
    if ($("mc-del-card-btn")) $("mc-del-card-btn").disabled = list.length <= 1;
    if (structural || resetTrack) {
      const dots = $("mc-pager-dots");
      if (dots) {
        dots.replaceChildren();
        dots.hidden = state.viewMode !== "showcase" || list.length > 24;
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
    if (state.viewMode === "collection") {
      renderCollectionGrid();
    }
  }
  function getCardCategory(card, settings = state.project.settings, lay = computeCompanionCardLayout(settings)) {
    if (card?.kind === "visiting" || lay.isVisiting) return "visiting";
    if (card?.kind === "album") return "album";
    return "ticket";
  }
  function getFilteredSortedCards() {
    const list = getActiveCards();
    const settings = state.project.settings || {};
    const lay = computeCompanionCardLayout(settings);
    const tokens = String(state.collectionSearch || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filterType = String(state.collectionFilter || "all");
    const sortMode = String(state.collectionSort || "custom");
    const matches = [];
    list.forEach((card, idx) => {
      const category = getCardCategory(card, settings, lay);
      if (filterType !== "all" && category !== filterType) return;
      if (tokens.length) {
        const hay = [card.title, card.genre, card.loc, card.code, card.year, card.theme, card.role, card.company, card.stx].filter(Boolean).join(" ").toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return;
      }
      matches.push({ card, idx, category });
    });
    if (sortMode === "title-asc") {
      matches.sort((a, b) => String(a.card.title || "").localeCompare(String(b.card.title || "")) || a.idx - b.idx);
    } else if (sortMode === "title-desc") {
      matches.sort((a, b) => String(b.card.title || "").localeCompare(String(a.card.title || "")) || a.idx - b.idx);
    } else if (sortMode === "type") {
      matches.sort((a, b) => a.category.localeCompare(b.category) || String(a.card.title || "").localeCompare(String(b.card.title || "")) || a.idx - b.idx);
    }
    return { matches, total: list.length, hasFilter: Boolean(tokens.length || filterType !== "all") };
  }
  function syncCollectionBulkBar() {
    const list = getActiveCards();
    const validSet = /* @__PURE__ */ new Set();
    state.selectedIndices.forEach((i) => {
      if (Number.isInteger(i) && i >= 0 && i < list.length) validSet.add(i);
    });
    state.selectedIndices = [...validSet].sort((a, b) => a - b);
    const count = state.selectedIndices.length;
    const view = $("mc-collection-view");
    if (view) view.dataset.selectMode = state.selectMode ? "true" : "false";
    const toggleBtn = $("mc-select-mode-btn");
    if (toggleBtn) {
      toggleBtn.classList.toggle("is-active", state.selectMode);
      toggleBtn.setAttribute("aria-pressed", String(state.selectMode));
    }
    const bulkBar = $("mc-bulk-bar");
    if (bulkBar) bulkBar.hidden = !state.selectMode && count === 0;
    if ($("mc-bulk-count")) $("mc-bulk-count").textContent = `${count} selected`;
    if ($("mc-bulk-clear")) $("mc-bulk-clear").disabled = count === 0;
    if ($("mc-bulk-dup")) $("mc-bulk-dup").disabled = count === 0;
    if ($("mc-bulk-print")) $("mc-bulk-print").disabled = count === 0;
    if ($("mc-bulk-pdf")) $("mc-bulk-pdf").disabled = count === 0;
    if ($("mc-bulk-zip")) $("mc-bulk-zip").disabled = count === 0;
    if ($("mc-bulk-json")) $("mc-bulk-json").disabled = count === 0;
    if ($("mc-bulk-del")) $("mc-bulk-del").disabled = count === 0 || count >= list.length;
    syncStyleClipboardButtons();
  }
  function syncGridSelectionDom() {
    const selectedSet = new Set(state.selectedIndices);
    document.querySelectorAll("#mc-collection-grid [data-mc-grid-idx]").forEach((tile) => {
      const idx = Number(tile.dataset.mcGridIdx);
      const isSelected = selectedSet.has(idx);
      tile.classList.toggle("is-selected", isSelected);
      const check = tile.querySelector("[data-mc-select-idx]");
      if (check) check.setAttribute("aria-checked", String(isSelected));
    });
  }
  function toggleCardSelection(idx) {
    const list = getActiveCards();
    if (!Number.isInteger(idx) || idx < 0 || idx >= list.length) return;
    const set = new Set(state.selectedIndices);
    if (set.has(idx)) set.delete(idx);
    else set.add(idx);
    state.selectedIndices = [...set].sort((a, b) => a - b);
    syncCollectionBulkBar();
    syncGridSelectionDom();
  }
  function renderCollectionGrid() {
    const grid = $("mc-collection-grid");
    if (!grid) return;
    const settings = state.project.settings || {};
    const lay = computeCompanionCardLayout(settings);
    const { matches, total, hasFilter } = getFilteredSortedCards();
    const selectedSet = new Set(state.selectedIndices);
    syncCollectionBulkBar();
    if ($("mc-collection-count")) {
      $("mc-collection-count").textContent = hasFilter ? `${matches.length} / ${total} matching` : `${total} card${total === 1 ? "" : "s"}`;
    }
    grid.replaceChildren();
    if (!matches.length) {
      grid.innerHTML = `<div class="mc-collection-empty">No cards match the current search or filter.</div>`;
      return;
    }
    matches.forEach(({ card, idx }) => {
      const isSelected = selectedSet.has(idx);
      const tile = document.createElement("div");
      tile.className = `mc-grid-card${idx === state.activeIndex ? " is-active" : ""}${isSelected ? " is-selected" : ""}`;
      tile.dataset.mcGridIdx = String(idx);
      tile.setAttribute("role", "listitem");
      tile.tabIndex = 0;
      tile.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
      const cacheKey = `${idx}|${card.theme || settings.style || ""}|${settings.cardSize || ""}|${settings.bleedMm || 0}|${state.renderStamp}`;
      const cached = gridThumbCache.get(card);
      let frontSvg;
      if (cached && cached.key === cacheKey) {
        frontSvg = cached.svg;
      } else {
        frontSvg = buildSingleCardSvg({
          card,
          cardIndex: idx,
          settings,
          side: "front",
          includeBleed: false,
          fontCss: FONTCSS,
          renderFront: renderCard,
          renderBack: renderCardBack
        }).svg;
        gridThumbCache.set(card, { key: cacheKey, svg: frontSvg });
      }
      const themeKey = card.theme && THEMES[card.theme] ? card.theme : settings.style || "cream";
      const themeLabel = THEMES[themeKey]?.n || themeKey;
      const subParts = [card.genre || card.role, themeLabel].filter(Boolean).join(" · ");
      tile.innerHTML = `
      <span class="mc-grid-check" data-mc-select-idx="${idx}" role="checkbox" aria-checked="${isSelected ? "true" : "false"}" title="Select card #${idx + 1}">✓</span>
      <div class="mc-grid-thumb">${frontSvg}</div>
      <div class="mc-grid-meta">
        <div class="mc-grid-meta-top">
          <strong>${escapeHtml2(card.title || `Card #${idx + 1}`)}</strong>
          <span class="mc-grid-num">#${idx + 1}</span>
        </div>
        <span class="mc-grid-sub">${escapeHtml2(subParts || "Trading Card")}</span>
      </div>`;
      grid.append(tile);
    });
  }
  function undoLastChange() {
    const res = history.undo();
    if (!res?.snapshot) return;
    const snap = res.snapshot;
    state.project = cloneSnapshotValue(snap.project);
    state.renderStamp += 1;
    state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(snap.activeIndex) || 0));
    state.includeBleed = Boolean(snap.includeBleed);
    state.sourceLabel = String(snap.sourceLabel || state.sourceLabel);
    state.selectedIndices = [];
    setDirty(Boolean(snap.isDirty));
    renderStage({ structural: true, resetTrack: true });
    if (!$("mc-editor")?.hidden) syncEditorInputs();
    persistLocalCompanionState();
    setStatus(`Undid: ${res.label}`);
  }
  function redoLastChange() {
    const res = history.redo();
    if (!res?.snapshot) return;
    const snap = res.snapshot;
    state.project = cloneSnapshotValue(snap.project);
    state.renderStamp += 1;
    state.activeIndex = Math.max(0, Math.min(getActiveCards().length - 1, Number(snap.activeIndex) || 0));
    state.includeBleed = Boolean(snap.includeBleed);
    state.sourceLabel = String(snap.sourceLabel || state.sourceLabel);
    state.selectedIndices = [];
    setDirty(Boolean(snap.isDirty));
    renderStage({ structural: true, resetTrack: true });
    if (!$("mc-editor")?.hidden) syncEditorInputs();
    persistLocalCompanionState();
    setStatus(`Redid: ${res.label}`);
  }
  function copyActiveCardStyle() {
    const { card, index } = getActiveCard();
    if (!card) return;
    const props = {};
    COPYABLE_STYLE_KEYS.forEach((key) => {
      if (card[key] !== void 0) props[key] = cloneSnapshotValue(card[key]);
    });
    const sourceTitle = card.title || `Card #${index + 1}`;
    state.copiedStyle = { sourceTitle, props };
    syncStyleClipboardButtons();
    setStatus(`Copied style from "${sourceTitle}" (theme, colors, typography, borders, paper & stamps).`);
  }
  function applyCopiedStyleToIndices(indices, label = "Paste style") {
    if (!state.copiedStyle?.props) {
      setStatus("Copy a card style first before pasting.");
      return;
    }
    const cards = getActiveCards();
    const valid = indices.filter((i) => Number.isInteger(i) && i >= 0 && i < cards.length);
    if (!valid.length) return;
    history.endCoalescing();
    state.renderStamp += 1;
    valid.forEach((idx) => {
      const target = cards[idx];
      COPYABLE_STYLE_KEYS.forEach((key) => {
        delete target[key];
      });
      Object.entries(state.copiedStyle.props).forEach(([key, val]) => {
        target[key] = cloneSnapshotValue(val);
      });
    });
    if (valid.length > 1 || valid[0] === state.activeIndex) {
      renderStage({ structural: state.viewMode === "collection", refreshAllVisible: true });
    } else {
      renderStage({ structural: true, refreshAllVisible: true });
    }
    setDirty(true);
    if (!$("mc-editor")?.hidden) syncEditorInputs();
    history.record(captureHistorySnapshot(), label);
    persistLocalCompanionState();
    setStatus(`Applied "${state.copiedStyle.sourceTitle}" style to ${valid.length} card${valid.length === 1 ? "" : "s"} (kept original text & photos).`);
  }
  function createNewCard() {
    const cards = Array.isArray(state.project.cards) ? state.project.cards : state.project.cards = [];
    if (cards.length >= MAX_CARDS_LIMIT) {
      showAlertBanner(`Deck limit is ${MAX_CARDS_LIMIT} cards — delete a card before adding another.`, "warn");
      return;
    }
    stopDeckInertia({ snapToCenter: true });
    history.endCoalescing();
    const settings = state.project.settings || {};
    const lay = computeCompanionCardLayout(settings);
    const nextNum = cards.length + 1;
    const freshCard = normalizeCompanionCard({
      title: `New Card ${nextNum}`,
      year: String((/* @__PURE__ */ new Date()).getFullYear()),
      ...lay.isVisiting ? { kind: "visiting" } : {}
    }, cards.length);
    const insertPos = cards.length ? Math.min(cards.length, state.activeIndex + 1) : 0;
    cards.splice(insertPos, 0, freshCard);
    state.project.count = cards.length;
    state.renderStamp += 1;
    state.activeIndex = insertPos;
    state.flipped = false;
    state.selectedIndices = [];
    state.selectMode = false;
    setDirty(true);
    if (state.viewMode !== "showcase") {
      setViewMode("showcase");
    } else {
      renderStage({ structural: true, resetTrack: true });
    }
    setEditorOpen(true);
    setActiveEditorTab("content");
    syncEditorInputs();
    history.record(captureHistorySnapshot(), "Create new card");
    persistLocalCompanionState();
    setStatus(`Created card #${insertPos + 1} (${cards.length} total).`);
    setTimeout(() => {
      $("mc-in-title")?.focus();
      $("mc-in-title")?.select?.();
    }, 40);
  }
  function duplicateCardsAtIndices(indices) {
    const cards = Array.isArray(state.project.cards) ? state.project.cards : [];
    const valid = [...new Set(indices)].filter((i) => Number.isInteger(i) && i >= 0 && i < cards.length).sort((a, b) => a - b);
    if (!valid.length) return;
    if (cards.length + valid.length > MAX_CARDS_LIMIT) {
      showAlertBanner(`Deck limit is ${MAX_CARDS_LIMIT} cards — cannot duplicate ${valid.length} card(s).`, "warn");
      return;
    }
    history.endCoalescing();
    const clones = valid.map((i) => {
      const copy = cloneSnapshotValue(cards[i]);
      copy.title = copy.title ? `${copy.title} (Copy)` : `Card #${i + 1} (Copy)`;
      return copy;
    });
    const insertPos = valid[valid.length - 1] + 1;
    state.project.cards.splice(insertPos, 0, ...clones);
    state.project.count = state.project.cards.length;
    state.renderStamp += 1;
    state.activeIndex = insertPos;
    state.flipped = false;
    state.selectedIndices = [];
    setDirty(true);
    renderStage({ structural: true, resetTrack: true });
    if (!$("mc-editor")?.hidden) syncEditorInputs();
    history.record(captureHistorySnapshot(), clones.length === 1 ? "Duplicate card" : `Duplicate ${clones.length} cards`);
    persistLocalCompanionState();
    setStatus(`Duplicated ${clones.length} card${clones.length === 1 ? "" : "s"} into deck (${state.project.cards.length} total).`);
  }
  async function deleteCardsAtIndices(indices) {
    const cards = getActiveCards();
    const valid = [...new Set(indices)].filter((i) => Number.isInteger(i) && i >= 0 && i < cards.length).sort((a, b) => a - b);
    if (!valid.length) return;
    if (valid.length >= cards.length) {
      showAlertBanner("At least 1 card must remain in the deck.", "warn");
      setStatus("Cannot delete all cards.");
      return;
    }
    const label = valid.length === 1 ? `"${cards[valid[0]].title || `Card #${valid[0] + 1}`}"` : `${valid.length} selected cards`;
    const confirmed = await confirmAction({
      title: valid.length === 1 ? "Delete Card?" : "Delete Selected Cards?",
      message: `Remove ${label} from this deck? You can still reverse this with Undo.`,
      confirmLabel: "Delete",
      danger: true
    });
    if (!confirmed) return;
    history.endCoalescing();
    const delSet = new Set(valid);
    state.project.cards = state.project.cards.filter((_, i) => !delSet.has(i));
    state.project.count = state.project.cards.length;
    state.renderStamp += 1;
    state.activeIndex = Math.max(0, Math.min(state.project.cards.length - 1, state.activeIndex));
    state.flipped = false;
    state.selectedIndices = [];
    setDirty(true);
    renderStage({ structural: true, resetTrack: true });
    if (!$("mc-editor")?.hidden) syncEditorInputs();
    history.record(captureHistorySnapshot(), valid.length === 1 ? "Delete card" : `Delete ${valid.length} cards`);
    persistLocalCompanionState();
    setStatus(`Removed ${label} (${state.project.cards.length} remaining).`);
  }
  function setZoomInspect(enabled) {
    state.zoomInspect = Boolean(enabled) && state.viewMode === "showcase";
    if ($("mc-stage")) $("mc-stage").dataset.zoomed = state.zoomInspect ? "true" : "false";
    ["mc-zoom-btn", "mc-zen-zoom"].forEach((id) => {
      const btn = $(id);
      if (!btn) return;
      btn.classList.toggle("is-ready", state.zoomInspect);
      btn.setAttribute("aria-pressed", String(state.zoomInspect));
    });
    if (state.zoomInspect) stopDeckInertia({ snapToCenter: true });
  }
  function setZenMode(enabled) {
    state.zenMode = Boolean(enabled);
    if (state.zenMode && state.viewMode !== "showcase") {
      setViewMode("showcase");
    }
    const shell = $("mc-shell");
    if (shell) shell.dataset.zen = state.zenMode ? "true" : "false";
    if ($("mc-zen-hud")) $("mc-zen-hud").hidden = !state.zenMode;
    if ($("mc-zen-btn")) {
      $("mc-zen-btn").classList.toggle("is-ready", state.zenMode);
      $("mc-zen-btn").setAttribute("aria-pressed", String(state.zenMode));
    }
    if (state.zenMode) setEditorOpen(false);
  }
  function renderBinderSheet({ turnDir = 0 } = {}) {
    const sheetEl = $("mc-binder-sheet");
    const stageEl = $("mc-binder-stage");
    if (!sheetEl) return;
    let turnGhost = null;
    if (stageEl) {
      stageEl.querySelectorAll(".mc-binder-sheet-ghost").forEach((el) => el.remove());
      sheetEl.classList.remove("is-turning-in-next", "is-turning-in-prev");
      if (turnDir !== 0 && sheetEl.childElementCount > 0) {
        turnGhost = sheetEl.cloneNode(true);
        turnGhost.removeAttribute("id");
        turnGhost.setAttribute("aria-hidden", "true");
        turnGhost.classList.add("mc-binder-sheet-ghost", turnDir > 0 ? "is-turn-out-next" : "is-turn-out-prev");
        stageEl.append(turnGhost);
      }
    }
    const list = getActiveCards();
    const settings = state.project.settings || {};
    const lay = computeCompanionCardLayout(settings);
    const perPage = 9;
    const totalPages = Math.max(1, Math.ceil(list.length / perPage));
    state.binderPage = Math.max(0, Math.min(totalPages - 1, Number(state.binderPage) || 0));
    if ($("mc-binder-page-info")) {
      $("mc-binder-page-info").textContent = `Page ${state.binderPage + 1} of ${totalPages} · ${list.length} card${list.length === 1 ? "" : "s"}`;
    }
    if ($("mc-binder-prev")) $("mc-binder-prev").disabled = state.binderPage <= 0;
    if ($("mc-binder-next")) $("mc-binder-next").disabled = state.binderPage >= totalPages - 1;
    if ($("mc-binder-flip-page")) {
      $("mc-binder-flip-page").classList.toggle("is-active", state.binderFlipAll);
      $("mc-binder-flip-page").setAttribute("aria-pressed", String(state.binderFlipAll));
    }
    const start = state.binderPage * perPage;
    sheetEl.replaceChildren();
    const showBack = Boolean(state.binderFlipAll && settings.cardBack);
    for (let slot = 0; slot < perPage; slot++) {
      const cardIdx = start + slot;
      const pocket = document.createElement("div");
      pocket.className = "mc-binder-pocket";
      pocket.setAttribute("role", "listitem");
      pocket.style.setProperty("--mc-aspect", `${lay.CW} / ${lay.CH}`);
      if (cardIdx >= list.length) {
        pocket.classList.add("is-empty");
        pocket.innerHTML = `<span class="mc-pocket-empty">Empty Slot</span>`;
        sheetEl.append(pocket);
        continue;
      }
      const card = list[cardIdx];
      const isActive = cardIdx === state.activeIndex;
      pocket.classList.toggle("is-active", isActive);
      pocket.tabIndex = 0;
      pocket.dataset.mcBinderIdx = String(cardIdx);
      const cacheKey = `${cardIdx}|${showBack ? "b" : "f"}|${card.theme || settings.style || ""}|${settings.cardSize || ""}|${state.renderStamp}`;
      let svgMarkup;
      if (!showBack) {
        const cached = gridThumbCache.get(card);
        if (cached && cached.key === cacheKey) svgMarkup = cached.svg;
      }
      if (!svgMarkup) {
        svgMarkup = buildSingleCardSvg({
          card,
          cardIndex: cardIdx,
          settings: showBack ? { ...settings, cardBack: true } : settings,
          side: showBack ? "back" : "front",
          includeBleed: false,
          fontCss: FONTCSS,
          renderFront: renderCard,
          renderBack: renderCardBack
        }).svg;
        if (!showBack) gridThumbCache.set(card, { key: cacheKey, svg: svgMarkup });
      }
      pocket.innerHTML = `
      <div class="mc-pocket-card">${svgMarkup}</div>
      <div class="mc-pocket-glare" aria-hidden="true"></div>
      <span class="mc-pocket-label">#${cardIdx + 1} ${escapeHtml2(card.title || `Card ${cardIdx + 1}`)}</span>`;
      sheetEl.append(pocket);
    }
    if (turnDir !== 0) {
      void sheetEl.offsetWidth;
      sheetEl.classList.add(turnDir > 0 ? "is-turning-in-next" : "is-turning-in-prev");
      const timerTarget = turnGhost;
      setTimeout(() => {
        sheetEl.classList.remove("is-turning-in-next", "is-turning-in-prev");
        if (timerTarget?.parentNode) timerTarget.remove();
      }, 480);
    }
  }
  function turnBinderPage(delta) {
    const totalPages = Math.max(1, Math.ceil(getActiveCards().length / 9));
    const nextPage = Math.max(0, Math.min(totalPages - 1, state.binderPage + delta));
    if (nextPage === state.binderPage) return;
    const dir = nextPage > state.binderPage ? 1 : -1;
    state.binderPage = nextPage;
    renderBinderSheet({ turnDir: dir });
  }
  function setViewMode(mode = "showcase") {
    stopDeckInertia({ snapToCenter: true });
    setZoomInspect(false);
    if (mode === "binder") state.viewMode = "binder";
    else if (mode === "collection") state.viewMode = "collection";
    else state.viewMode = "showcase";
    const isShowcase = state.viewMode === "showcase";
    const isBinder = state.viewMode === "binder";
    const isCollection = state.viewMode === "collection";
    if ($("mc-stage")) $("mc-stage").dataset.mcView = state.viewMode;
    if ($("mc-showcase-view")) $("mc-showcase-view").hidden = !isShowcase;
    if ($("mc-binder-view")) $("mc-binder-view").hidden = !isBinder;
    if ($("mc-collection-view")) $("mc-collection-view").hidden = !isCollection;
    if ($("mc-pager-dots")) {
      $("mc-pager-dots").hidden = !isShowcase || getActiveCards().length > 24;
    }
    document.querySelectorAll("[data-mc-view-btn]").forEach((btn) => {
      const active = btn.dataset.mcViewBtn === state.viewMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    if (isCollection) {
      renderCollectionGrid();
    } else if (isBinder) {
      state.binderPage = Math.floor(state.activeIndex / 9);
      renderBinderSheet();
    } else {
      renderStage({ structural: true, refreshAllVisible: true });
    }
  }
  function selectCard(idx, explicitDir = 0) {
    stopDeckInertia({ snapToCenter: false });
    setZoomInspect(false);
    deckMotion.offset = 0;
    deckMotion.fanBlend = 0;
    const track = $("mc-coverflow");
    if (track) delete track.dataset.dragging;
    const list = getActiveCards();
    if (!list.length) return;
    history.endCoalescing();
    const prevIdx = state.activeIndex;
    const wrapped = (idx % list.length + list.length) % list.length;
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
    const titleFontOpts = '<option value="">Theme Default</option>' + tfEntries.map(([k, v]) => `<option value="${k}">${escapeHtml2(k)} — ${escapeHtml2(v.f.split(",")[0].replace(/'/g, ""))}</option>`).join("");
    if ($("mc-in-title-font")) $("mc-in-title-font").innerHTML = titleFontOpts;
    if ($("mc-in-sub-font")) $("mc-in-sub-font").innerHTML = titleFontOpts;
    if ($("mc-in-border-style")) {
      $("mc-in-border-style").innerHTML = BORDER_STYLES.map((b) => `<option value="${b.id}">${b.id + 1}. ${escapeHtml2(b.name)}</option>`).join("");
    }
    if ($("mc-in-border-pattern")) {
      $("mc-in-border-pattern").innerHTML = PATTERN_KINDS.map((p) => `<option value="${p.id}">${escapeHtml2(p.name)}</option>`).join("");
    }
    if ($("mc-in-border-corner")) {
      $("mc-in-border-corner").innerHTML = CORNER_KINDS.map((c) => `<option value="${c.id}">${escapeHtml2(c.name)}</option>`).join("");
    }
    if ($("mc-in-border-ornament")) {
      $("mc-in-border-ornament").innerHTML = ORNAMENT_KINDS.map((o) => `<option value="${o.id}">${escapeHtml2(o.name)}</option>`).join("");
    }
    if ($("mc-in-border-cmode")) {
      $("mc-in-border-cmode").innerHTML = COLOR_MODES.map((m) => `<option value="${m.id}">${escapeHtml2(m.name)}</option>`).join("");
    }
    if ($("mc-in-corner-hw")) {
      $("mc-in-corner-hw").innerHTML = CORNER_HARDWARE_OPTIONS.map((h) => `<option value="${h.id}">${escapeHtml2(h.name)}</option>`).join("");
    }
    if ($("mc-in-paper-pat")) {
      $("mc-in-paper-pat").innerHTML = PAPER_PATTERNS.map((p) => `<option value="${p.id}">${escapeHtml2(p.name)}</option>`).join("");
    }
    if ($("mc-in-back-pat")) {
      $("mc-in-back-pat").innerHTML = `<option value="">Same as sheet back</option>` + PAPER_PATTERNS.map((p) => `<option value="${p.id}">${escapeHtml2(p.name)}</option>`).join("");
    }
    if ($("mc-in-stamp-shape")) {
      const shapes = '<option value="none">None</option>' + Object.entries(STAMPS).map(([k, v]) => `<option value="${k}">${escapeHtml2(v.name || k)}</option>`).join("");
      $("mc-in-stamp-shape").innerHTML = shapes;
      if ($("mc-in-back-stamp-shape")) {
        $("mc-in-back-stamp-shape").innerHTML = `<option value="">Same as sheet back</option>${shapes}`;
      }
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
    const shapeOpts = Object.entries(STAMPS).map(([k, v]) => `<option value="${k}">${escapeHtml2(v.name || k)}</option>`).join("");
    list.forEach((xs, idx) => {
      const item = document.createElement("div");
      item.className = "mc-extra-item";
      item.innerHTML = `
      <div class="mc-extra-item-head">
        <span>Extra Stamp #${idx + 1}</span>
        <button class="mc-btn mc-icon-btn" type="button" data-xs-del="${idx}" aria-label="Delete extra stamp">✕</button>
      </div>
      <div class="mc-grid-2">
        <label class="mc-fld"><span>Text</span><input type="text" data-xs-field="text" data-xs-idx="${idx}" value="${escapeHtml2(xs.text || "")}"></label>
        <label class="mc-fld"><span>Shape</span><select data-xs-field="shape" data-xs-idx="${idx}">${shapeOpts}</select></label>
        <label class="mc-fld"><span>Year</span><input type="text" data-xs-field="year" data-xs-idx="${idx}" value="${escapeHtml2(xs.year || "")}"></label>
        <label class="mc-fld mc-slider-fld"><span class="mc-slider-top"><span>Rotation</span><strong class="mc-slider-val" data-xs-val="r">${Math.round(xs.r || 0)}°</strong></span><input type="range" min="-60" max="60" step="2" data-xs-field="r" data-xs-idx="${idx}" value="${Number(xs.r) || 0}"></label>
        <label class="mc-fld mc-slider-fld"><span class="mc-slider-top"><span>Scale</span><strong class="mc-slider-val" data-xs-val="scale">${Math.round(xs.scale || 85)}%</strong></span><input type="range" min="40" max="180" step="5" data-xs-field="scale" data-xs-idx="${idx}" value="${Number(xs.scale) || 85}"></label>
        <label class="mc-fld"><span>Color</span><input type="color" data-xs-field="color" data-xs-idx="${idx}" value="${xs.color || "#d9322f"}"></label>
      </div>`;
      item.querySelector(`select[data-xs-idx="${idx}"]`).value = xs.shape || "rect";
      container.append(item);
    });
  }
  var COMPANION_COLOR_SWATCHES = Object.freeze([
    ["#d9322f", "Crimson"],
    ["#ff5a36", "Ember"],
    ["#eab308", "Gold"],
    ["#10b981", "Emerald"],
    ["#06b6d4", "Cyan"],
    ["#3b82f6", "Cobalt"],
    ["#a855f7", "Violet"],
    ["#18181b", "Ink Black"]
  ]);
  function syncCompanionSwatchGroup(containerId, modeOrCustom, hexValue) {
    const wrap = $(containerId);
    if (!wrap) return;
    const isCustom = modeOrCustom === true || modeOrCustom === "custom";
    const isRainbow = modeOrCustom === "rainbow";
    const cleanHex = normalizeHex2(hexValue, "").toLowerCase();
    wrap.querySelectorAll(".mc-wash-swatch").forEach((btn) => {
      const special = btn.dataset.washSpecial || "";
      const act = special === "rainbow" ? isRainbow : Boolean(isCustom) && String(btn.dataset.washHex || "").toLowerCase() === cleanHex;
      btn.classList.toggle("is-active", act);
      btn.setAttribute("aria-pressed", String(act));
    });
    const resetBtn = wrap.querySelector(".wash-match-btn");
    if (resetBtn) {
      const isResetActive = !isCustom && !isRainbow;
      resetBtn.classList.toggle("is-active", isResetActive);
      resetBtn.setAttribute("aria-pressed", String(isResetActive));
    }
  }
  function mountCompanionSwatchGroup(containerId, { resetLabel = "Auto", resetTitle = "Use automatic colour", onPick, onRainbow, onReset }) {
    const swWrap = $(containerId);
    if (!swWrap || swWrap.childElementCount) return;
    for (const [hex, label] of COMPANION_COLOR_SWATCHES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mc-wash-swatch";
      b.dataset.washHex = hex;
      b.style.background = hex;
      b.title = `${label} (${hex})`;
      b.setAttribute("aria-label", `Use ${label} colour`);
      b.addEventListener("click", () => onPick(hex, label));
      swWrap.append(b);
    }
    if (typeof onRainbow === "function") {
      const rb = document.createElement("button");
      rb.type = "button";
      rb.className = "mc-wash-swatch wash-swatch-rainbow";
      rb.dataset.washSpecial = "rainbow";
      rb.title = "Use Rainbow colours";
      rb.setAttribute("aria-label", "Use Rainbow pattern colours");
      rb.addEventListener("click", () => onRainbow());
      swWrap.append(rb);
    }
    const mb = document.createElement("button");
    mb.type = "button";
    mb.className = "mc-btn mc-btn-xs wash-match-btn";
    mb.textContent = resetLabel;
    mb.title = resetTitle;
    mb.addEventListener("click", () => onReset());
    swWrap.append(mb);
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
    if ($("mc-lbl-qr")) {
      $("mc-lbl-qr").textContent = isVisiting ? "QR Link / Text" : settings.cardBack ? "QR Code Link (Card Back)" : "QR Code Link (Card Front)";
    }
    if ($("mc-in-qr")) {
      $("mc-in-qr").placeholder = isVisiting ? "https://..." : "https://… (Spotify / YT Music / link)";
    }
    if ($("mc-qr-clear")) $("mc-qr-clear").disabled = !String(card.qrText || "").trim();
    $("mc-in-zm").value = String(card.zm || 1);
    $("mc-val-zm").textContent = `${Number(card.zm || 1).toFixed(2)}×`;
    if ($("mc-in-photo-url")) {
      $("mc-in-photo-url").value = card.imgUrl || (String(card.img || "").startsWith("http") ? card.img : "");
    }
    $("mc-in-px").value = String(card.px || 0);
    if ($("mc-val-px")) $("mc-val-px").textContent = String(Math.round(card.px || 0));
    $("mc-in-py").value = String(card.py || 0);
    if ($("mc-val-py")) $("mc-val-py").textContent = String(Math.round(card.py || 0));
    $("mc-in-photo-filter").value = String(card.photoFilter ?? settings.photoFilter ?? 0);
    const mounts = Array.isArray(card.photoMounts) && card.photoMounts.length ? card.photoMounts : settings.photoMounts || [0];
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
    const tsVal = Math.round((Number(card.titleScale ?? settings.titleScale ?? 0.85) || 0.85) <= 2 ? Number(card.titleScale ?? settings.titleScale ?? 0.85) * 100 : Number(card.titleScale ?? settings.titleScale ?? 85));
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
    const effPat = card.paperPattern || settings.paperPattern || "none";
    $("mc-in-paper-pat").value = effPat;
    const ppOp = card.paperPatternOpacity ?? settings.paperPatternOpacity ?? 24;
    $("mc-in-paper-op").value = String(ppOp);
    $("mc-val-ppop").textContent = String(ppOp);
    const ppScale = Math.max(50, Math.min(250, Number(card.paperPatternScale ?? settings.paperPatternScale ?? 100) || 100));
    if ($("mc-in-paper-scale")) $("mc-in-paper-scale").value = String(ppScale);
    if ($("mc-val-ppscale")) $("mc-val-ppscale").textContent = String(Math.round(ppScale));
    const ppColorMode = card.paperPatternColorMode || settings.paperPatternColorMode || "auto";
    const ppColor = normalizeHex2(card.paperPatternColor || settings.paperPatternColor, "#ff5a36");
    if ($("mc-in-paper-color-mode")) $("mc-in-paper-color-mode").value = ppColorMode;
    if ($("mc-in-paper-color")) $("mc-in-paper-color").value = ppColor;
    if ($("mc-in-paper-hex") && document.activeElement !== $("mc-in-paper-hex")) {
      $("mc-in-paper-hex").value = ppColor;
    }
    syncCompanionSwatchGroup("mc-paper-swatches", ppColorMode, ppColor);
    const sheetSeed = Math.max(1, Math.round(Number(settings.paperPatternSeed) || 101));
    const hasCustomSeed = Number.isFinite(Number(card.paperPatternSeed)) && Number(card.paperPatternSeed) > 0;
    const effSeed = hasCustomSeed ? Math.round(Number(card.paperPatternSeed)) : sheetSeed;
    if ($("mc-paper-seed-wrap")) $("mc-paper-seed-wrap").hidden = !isIntermittentPattern(effPat);
    if ($("mc-paper-seed-val")) $("mc-paper-seed-val").textContent = hasCustomSeed ? `Card #${effSeed}` : `Shared #${effSeed}`;
    if ($("mc-paper-seed-reset")) $("mc-paper-seed-reset").hidden = !hasCustomSeed;
    const grainVal = card.grain ?? settings.grain ?? 0;
    $("mc-in-grain").value = String(grainVal);
    if ($("mc-val-grain")) $("mc-val-grain").textContent = String(grainVal);
    const edgeVal = card.edgeWear ?? settings.edgeWear ?? 0;
    $("mc-in-edge-wear").value = String(edgeVal);
    if ($("mc-val-edgewear")) $("mc-val-edgewear").textContent = String(edgeVal);
    const scuffVal = card.scuffs ?? settings.scuffs ?? 0;
    $("mc-in-scuffs").value = String(scuffVal);
    if ($("mc-val-scuffs")) $("mc-val-scuffs").textContent = String(scuffVal);
    $("mc-in-tear").value = String(card.tearStyle ?? settings.tearStyle ?? 0);
    $("mc-in-stamp-shape").value = card.sk || settings.stampShape || "round";
    $("mc-in-stamp-text").value = card.stx ?? settings.stamp ?? "Soul Fuel";
    $("mc-in-stamp-year").value = card.stampYear ?? settings.stampYear ?? "2026";
    const resolvedStamp = resolveStampStyle(settings, card);
    const effFill = card.stampStyle?.fillMode || settings.stampStyle?.fillMode || "ink";
    $("mc-in-stamp-fill").value = effFill === "outline" ? "ink" : effFill;
    const effWashLevel = card.stampStyle?.washLevel ?? resolvedStamp.washLevel ?? 14;
    const effWashMode = card.stampStyle?.washColorMode || resolvedStamp.washColorMode || "same";
    const effWashColor = normalizeHex2(card.stampStyle?.washColor || resolvedStamp.washColor, "#d9322f");
    if ($("mc-stamp-wash-controls")) $("mc-stamp-wash-controls").hidden = effFill !== "tinted";
    if ($("mc-in-stamp-wash-level")) $("mc-in-stamp-wash-level").value = String(effWashLevel);
    if ($("mc-val-stwl")) $("mc-val-stwl").textContent = String(Math.round(effWashLevel));
    if ($("mc-in-stamp-wash-mode")) $("mc-in-stamp-wash-mode").value = effWashMode;
    if ($("mc-in-stamp-wash-color")) $("mc-in-stamp-wash-color").value = effWashColor;
    if ($("mc-in-stamp-wash-hex") && document.activeElement !== $("mc-in-stamp-wash-hex")) {
      $("mc-in-stamp-wash-hex").value = effWashColor;
    }
    syncCompanionSwatchGroup("mc-stamp-wash-swatches", effWashMode === "custom", effWashColor);
    const stSz = card.stampSize ?? settings.stampSize ?? 100;
    $("mc-in-stamp-size").value = String(stSz);
    $("mc-val-stsz").textContent = String(stSz);
    const stW = card.stampWear ?? settings.stampWear ?? 35;
    $("mc-in-stamp-wear").value = String(stW);
    $("mc-val-stw").textContent = String(stW);
    $("mc-in-stamp-auto").checked = card.stampAuto !== void 0 ? Boolean(card.stampAuto) : Boolean(settings.stampAuto);
    $("mc-in-stamp-color").value = card.stampColor || settings.stampColor || "#d9322f";
    const sxPct = Math.round((card.stampPos?.x ?? 0.82) * 100);
    const syPct = Math.round((card.stampPos?.y ?? 0.76) * 100);
    const srDeg = Math.round(card.stampPos?.r ?? -14);
    $("mc-in-st-x").value = String(sxPct);
    $("mc-val-stx").textContent = String(sxPct);
    $("mc-in-st-y").value = String(syPct);
    $("mc-val-sty").textContent = String(syPct);
    $("mc-in-st-rot").value = String(srDeg);
    $("mc-val-str").textContent = String(srDeg);
    renderExtraStampsEditor();
    $("mc-in-cardback").checked = Boolean(settings.cardBack);
    const backOv = card.back && typeof card.back === "object" ? card.back : {};
    const hasCustomBack = Object.keys(backOv).length > 0;
    if ($("mc-back-custom-meta")) {
      $("mc-back-custom-meta").textContent = hasCustomBack ? "Customised for this card" : "Same as sheet back";
    }
    if ($("mc-reset-card-back")) $("mc-reset-card-back").hidden = !hasCustomBack;
    const effBackPat = backOv.cardBackPaperPattern ?? "";
    const effBackPatResolved = effBackPat || settings.cardBackPaperPattern || card.paperPattern || settings.paperPattern || "none";
    if ($("mc-in-back-pat")) $("mc-in-back-pat").value = effBackPat;
    const bOp = backOv.cardBackPaperPatternOpacity ?? settings.cardBackPaperPatternOpacity ?? 24;
    if ($("mc-in-back-op")) $("mc-in-back-op").value = String(bOp);
    if ($("mc-val-backppop")) $("mc-val-backppop").textContent = String(Math.round(bOp));
    const bScale = Math.max(50, Math.min(250, Number(backOv.cardBackPaperPatternScale ?? settings.cardBackPaperPatternScale ?? 100) || 100));
    if ($("mc-in-back-scale")) $("mc-in-back-scale").value = String(bScale);
    if ($("mc-val-backppscale")) $("mc-val-backppscale").textContent = String(Math.round(bScale));
    const bColorMode = backOv.cardBackPaperPatternColorMode ?? "";
    const bResolvedMode = bColorMode || settings.cardBackPaperPatternColorMode || "auto";
    const bColor = normalizeHex2(backOv.cardBackPaperPatternColor || settings.cardBackPaperPatternColor, "#ff5a36");
    if ($("mc-in-back-color-mode")) $("mc-in-back-color-mode").value = bColorMode;
    if ($("mc-in-back-color")) $("mc-in-back-color").value = bColor;
    if ($("mc-in-back-hex") && document.activeElement !== $("mc-in-back-hex")) {
      $("mc-in-back-hex").value = bColor;
    }
    syncCompanionSwatchGroup("mc-back-swatches", bResolvedMode, bColor);
    if ($("mc-back-seed-wrap")) $("mc-back-seed-wrap").hidden = !isIntermittentPattern(effBackPatResolved);
    const bSeed = backOv.cardBackPaperPatternSeed || settings.cardBackPaperPatternSeed || 202;
    if ($("mc-back-seed-val")) $("mc-back-seed-val").textContent = backOv.cardBackPaperPatternSeed ? `Card #${bSeed}` : `Shared #${bSeed}`;
    if ($("mc-in-back-stamp-shape")) $("mc-in-back-stamp-shape").value = backOv.cardBackStampShape || "";
    if ($("mc-in-back-stamp-text") && document.activeElement !== $("mc-in-back-stamp-text")) {
      $("mc-in-back-stamp-text").value = backOv.cardBackStampText ?? "";
    }
    $("mc-in-nfc").checked = card.nfc !== void 0 ? Boolean(card.nfc) : Boolean(settings.nfc);
    $("mc-in-nfc-style").value = card.nfcStyle || settings.nfcStyle || "ytmusic";
    $("mc-in-card-size").value = settings.cardSize || "ticket";
    $("mc-in-bleed").checked = Boolean(state.includeBleed);
    $("mc-in-punch").checked = card.punchHole !== void 0 ? Boolean(card.punchHole) : Boolean(settings.punchHole);
    updateSectionOverrideIndicators();
  }
  function commitEdit(label = "Edit card", coalesceKey = null) {
    state.renderStamp += 1;
    setDirty(true);
    updateSectionOverrideIndicators();
    renderStage({ structural: false });
    history.record(captureHistorySnapshot(), label, coalesceKey);
    persistLocalCompanionState();
  }
  async function exportSinglePng(mode = "save") {
    const { card, index } = getActiveCard();
    if (!card) return;
    const side = state.flipped ? "back" : "front";
    const doc = buildSingleCardSvg({
      card,
      cardIndex: index,
      settings: { ...state.project.settings, ...side === "back" ? { cardBack: true, qrBackAllowed: Boolean(state.project.settings?.cardBack) } : {} },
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
      const blob = await new Promise((res, rej) => canvas.toBlob((b) => b ? res(b) : rej(new Error("Canvas tainted")), "image/png"));
      const slug = String(card.title || `card_${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `card_${index + 1}`;
      const hasCustomBack = side === "back" && Boolean(card.back && Object.keys(card.back).length);
      const sideName = hasCustomBack ? "custom_back" : side;
      await deliverExportBlob(blob, `${slug}_${sideName}.png`, `${card.title || "Card"} (${hasCustomBack ? "custom back" : side})`, { mode });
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
      settings: { ...state.project.settings, ...side === "back" ? { cardBack: true, qrBackAllowed: Boolean(state.project.settings?.cardBack) } : {} },
      side,
      includeBleed: state.includeBleed,
      fontCss: FONTCSS,
      renderFront: renderCard,
      renderBack: renderCardBack
    });
    const slug = String(card.title || `card_${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `card_${index + 1}`;
    const hasCustomBack = side === "back" && Boolean(card.back && Object.keys(card.back).length);
    const sideName = hasCustomBack ? "custom_back" : side;
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>
${doc.svg}`], { type: "image/svg+xml" });
    await deliverExportBlob(blob, `${slug}_${sideName}.svg`, `${card.title || "Card"} SVG`);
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
      settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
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
        settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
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
  function getBatchTargetIndices() {
    const list = getActiveCards();
    if (state.selectedIndices.length) {
      return state.selectedIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < list.length);
    }
    return list.map((_, i) => i);
  }
  function getPrintPlanItems(scope = "active", sidesMode = "both") {
    const list = getActiveCards();
    const settings = state.project.settings || {};
    let indices = [state.activeIndex];
    if (scope === "selected" && state.selectedIndices.length) {
      indices = state.selectedIndices.filter((i) => i >= 0 && i < list.length);
    } else if (scope === "deck") {
      indices = list.map((_, i) => i);
    }
    const sides = sidesMode === "both" ? settings.cardBack ? ["front", "back"] : ["front"] : sidesMode === "back" ? ["back"] : ["front"];
    const items = [];
    indices.forEach((idx) => {
      const card = list[idx];
      if (!card) return;
      sides.forEach((side) => {
        const doc = buildSingleCardSvg({
          card,
          cardIndex: idx,
          settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
          side,
          includeBleed: state.includeBleed,
          fontCss: FONTCSS,
          renderFront: renderCard,
          renderBack: renderCardBack
        });
        items.push({
          idx,
          side,
          title: card.title || `Card #${idx + 1}`,
          doc
        });
      });
    });
    return items;
  }
  function renderPrintPreviewSheet() {
    const previewEl = $("mc-print-preview-sheet");
    const specEl = $("mc-print-spec");
    if (!previewEl) return [];
    const scope = $("mc-print-scope")?.value || "active";
    const sides = $("mc-print-sides")?.value || "both";
    const items = getPrintPlanItems(scope, sides);
    previewEl.replaceChildren();
    items.forEach(({ title, side, idx, doc }) => {
      const tile = document.createElement("div");
      tile.className = "mc-print-tile";
      tile.innerHTML = `
      <div class="mc-print-tile-frame" data-bleed="${state.includeBleed ? "true" : "false"}">${doc.svg}</div>
      <span class="mc-print-tile-label">#${idx + 1} ${escapeHtml2(title)} (${side})</span>`;
      previewEl.append(tile);
    });
    if (specEl) {
      const first = items[0]?.doc;
      const dims = first ? `${first.mmW.toFixed(1)} × ${first.mmH.toFixed(1)} mm` : "";
      const bleedNote = state.includeBleed ? " (+3mm bleed)" : "";
      specEl.textContent = `${dims}${bleedNote} · ${items.length} sheet slot${items.length === 1 ? "" : "s"}`;
    }
    return items;
  }
  function openPrintPreviewModal() {
    const modal = $("mc-print-modal");
    if (!modal) {
      printSingleCard();
      return;
    }
    const settings = state.project.settings || {};
    const scopeSel = $("mc-print-scope");
    if (scopeSel) {
      const selOpt = scopeSel.querySelector('option[value="selected"]');
      if (selOpt) {
        selOpt.disabled = state.selectedIndices.length === 0;
        selOpt.textContent = state.selectedIndices.length ? `Selected Cards (${state.selectedIndices.length})` : "Selected Cards (none)";
      }
      const deckOpt = scopeSel.querySelector('option[value="deck"]');
      if (deckOpt) deckOpt.textContent = `Whole Deck (${getActiveCards().length})`;
      if (state.selectedIndices.length > 0 && state.viewMode === "collection") {
        scopeSel.value = "selected";
      } else if (scopeSel.value === "selected" && state.selectedIndices.length === 0) {
        scopeSel.value = "active";
      }
    }
    const sidesSel = $("mc-print-sides");
    if (sidesSel) {
      const bothOpt = sidesSel.querySelector('option[value="both"]');
      if (bothOpt) {
        bothOpt.textContent = settings.cardBack ? "Front & Back" : "Front Only (Back disabled)";
      }
    }
    if ($("mc-print-bleed")) $("mc-print-bleed").checked = Boolean(state.includeBleed);
    renderPrintPreviewSheet();
    modal.hidden = false;
    $("mc-print-now")?.focus();
  }
  function closePrintPreviewModal() {
    const modal = $("mc-print-modal");
    if (modal) modal.hidden = true;
    $("mc-print-btn")?.focus();
  }
  function printCurrentPreviewSheet() {
    const sheet = $("mc-print-sheet");
    if (!sheet) return;
    const items = renderPrintPreviewSheet();
    if (!items.length) return;
    sheet.innerHTML = items.map((item) => item.doc.svg).join("");
    window.print();
  }
  async function exportBatchPdf(indices = getBatchTargetIndices(), sidesMode = "auto") {
    if (state.batchExportBusy) return;
    const J = window.jspdf && window.jspdf.jsPDF;
    if (!J) {
      showAlertBanner("Offline jsPDF library is unavailable — use SVG or Batch ZIP PNG export.", "warn");
      setStatus("Offline jsPDF missing.");
      return;
    }
    const cards = getActiveCards();
    const settings = state.project.settings || {};
    const validIndices = indices.filter((i) => i >= 0 && i < cards.length);
    if (!validIndices.length) return;
    const sides = sidesMode === "auto" ? settings.cardBack ? ["front", "back"] : ["front"] : sidesMode === "both" ? settings.cardBack ? ["front", "back"] : ["front"] : [sidesMode];
    const docs = [];
    validIndices.forEach((idx) => {
      const card = cards[idx];
      sides.forEach((side) => {
        docs.push(buildSingleCardSvg({
          card,
          cardIndex: idx,
          settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
          side,
          includeBleed: state.includeBleed,
          fontCss: FONTCSS,
          renderFront: renderCard,
          renderBack: renderCardBack
        }));
      });
    });
    if (!docs.length) return;
    state.batchExportBusy = true;
    $("mc-stage")?.setAttribute("aria-busy", "true");
    try {
      const firstDoc = docs[0];
      const pdf = new J({
        unit: "pt",
        format: [firstDoc.ptW, firstDoc.ptH],
        orientation: firstDoc.ptW > firstDoc.ptH ? "landscape" : "portrait"
      });
      for (let i = 0; i < docs.length; i++) {
        setStatus(`Rendering PDF page ${i + 1}/${docs.length}…`);
        const d = docs[i];
        const canvas = await rasterizeSvg(d.svg, d.pxW, d.pxH);
        if (i > 0) pdf.addPage([d.ptW, d.ptH], d.ptW > d.ptH ? "landscape" : "portrait");
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.93), "JPEG", 0, 0, d.ptW, d.ptH);
      }
      const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
      const suffix = validIndices.length === 1 ? `card_${validIndices[0] + 1}` : `${validIndices.length}cards`;
      await deliverExportBlob(pdf.output("blob"), `${slug}_${suffix}.pdf`, `${state.project.name || "Deck"} Print PDF`);
    } catch (err) {
      showAlertBanner(`Batch PDF export failed: ${err?.message || err}`, "error");
      setStatus(`Batch PDF failed: ${err?.message || err}`);
    } finally {
      state.batchExportBusy = false;
      $("mc-stage")?.removeAttribute("aria-busy");
    }
  }
  async function exportBatchZip(indices = getBatchTargetIndices()) {
    if (state.batchExportBusy) return;
    const list = getActiveCards();
    const validIndices = indices.filter((i) => i >= 0 && i < list.length);
    if (!validIndices.length) return;
    const batchCards = validIndices.map((i) => list[i]);
    const settings = state.project.settings || {};
    const lay = computeCompanionCardLayout(settings);
    const bleedMm = state.includeBleed ? Number(settings.bleedMm ?? 3) || 3 : 0;
    const plan = planCardZipEntries({
      cards: batchCards,
      count: batchCards.length,
      cfg: settings,
      layout: lay,
      cardSize: lay.cardSize,
      orientation: lay.orientation,
      themes: THEMES,
      bleedMm,
      includeBacks: Boolean(settings.cardBack),
      cardWidthUnits: lay.CW,
      fontCss: FONTCSS,
      renderFront: renderCard,
      renderBack: renderCardBack
    });
    if (!plan.items.length) {
      setStatus("No cards to package into ZIP.");
      return;
    }
    state.batchExportBusy = true;
    $("mc-stage")?.setAttribute("aria-busy", "true");
    try {
      const zipEntries = [];
      for (let i = 0; i < plan.items.length; i++) {
        const item = plan.items[i];
        setStatus(`Rendering ZIP ${i + 1}/${plan.items.length}: ${item.path}…`);
        const canvas = await rasterizeSvg(item.svg, plan.pxW, plan.pxH);
        const pngBytes = await new Promise((res, rej) => {
          canvas.toBlob(async (blob) => {
            if (!blob) return rej(new Error("Canvas tainted by external CORS image"));
            res(new Uint8Array(await blob.arrayBuffer()));
          }, "image/png");
        });
        zipEntries.push({ name: item.path, data: pngBytes });
      }
      const zipBlob = buildZipBlob(zipEntries);
      const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
      await deliverExportBlob(zipBlob, `${slug}_cards_300dpi.zip`, `${state.project.name || "Deck"} PNG Archive`);
      setStatus(`Saved ${zipEntries.length} card PNGs (${plan.pxW}×${plan.pxH}px) to ZIP.`);
    } catch (err) {
      showAlertBanner(`ZIP export failed: ${err?.message || err}`, "error");
      setStatus(`ZIP export failed: ${err?.message || err}`);
    } finally {
      state.batchExportBusy = false;
      $("mc-stage")?.removeAttribute("aria-busy");
    }
  }
  function printSingleCard() {
    const { card, index } = getActiveCard();
    if (!card) return;
    const sheet = $("mc-print-sheet");
    if (!sheet) return;
    const settings = state.project.settings || {};
    const sides = settings.cardBack ? ["front", "back"] : [state.flipped ? "back" : "front"];
    sheet.innerHTML = sides.map((side) => buildSingleCardSvg({
      card,
      cardIndex: index,
      settings: { ...settings, cardBack: true, qrBackAllowed: Boolean(settings.cardBack) },
      side,
      includeBleed: state.includeBleed,
      fontCss: FONTCSS,
      renderFront: renderCard,
      renderBack: renderCardBack
    }).svg).join("");
    window.print();
  }
  function bindEvents() {
    const isMobileRuntime = isNativeCapacitor() || window.location?.protocol === "file:";
    document.documentElement.dataset.mcPlatform = isMobileRuntime ? "mobile" : "desktop";
    if (isMobileRuntime && $("mc-studio-link")) {
      $("mc-studio-link").hidden = true;
    }
    if (isMobileRuntime && $("mc-sync-sheet")) {
      $("mc-sync-sheet").hidden = true;
    }
    if (isMobileRuntime && $("mc-push-sheet")) {
      $("mc-push-sheet").hidden = true;
    }
    $("mc-sync-sheet")?.addEventListener("click", async () => {
      hideAlertBanner();
      const gen = ++state.projectGeneration;
      const loaded = await loadSheetSessionIntoCompanion({ notifyEmpty: true });
      if (!loaded) return;
      renderStage({ structural: true, resetTrack: true });
      if (!$("mc-editor")?.hidden) syncEditorInputs();
      history.initialize(captureHistorySnapshot());
      await persistLocalCompanionState({ syncSheet: false });
      setStatus(`Loaded ${getActiveCards().length} cards from Sheet Editor.`);
      await hydrateProjectImages(gen);
    });
    $("mc-push-sheet")?.addEventListener("click", async () => {
      hideAlertBanner();
      const ok = await pushCompanionStateToSheet({ force: true, quiet: false });
      if (ok) {
        renderStage({ structural: false });
        await persistLocalCompanionState({ syncSheet: false });
      }
    });
    const shareSupported = Boolean(
      isNativeCapacitor() && window.Capacitor?.Plugins?.Share || typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
    if ($("mc-share-btn")) {
      $("mc-share-btn").hidden = !shareSupported;
    }
    document.addEventListener("click", (event) => {
      document.querySelectorAll(".mc-nav-dropdown[open]").forEach((el) => {
        if (!event.target.closest?.(".mc-nav-dropdown")) el.open = false;
      });
    });
    document.querySelectorAll("[data-mc-view-btn]").forEach((btn) => {
      btn.addEventListener("click", () => setViewMode(btn.dataset.mcViewBtn));
    });
    $("mc-alert-close")?.addEventListener("click", hideAlertBanner);
    $("mc-confirm-cancel")?.addEventListener("click", () => resolveConfirmModal(false));
    $("mc-confirm-ok")?.addEventListener("click", () => resolveConfirmModal(true));
    $("mc-confirm-modal")?.addEventListener("click", (e) => {
      if (e.target === $("mc-confirm-modal")) resolveConfirmModal(false);
    });
    $("mc-print-close")?.addEventListener("click", closePrintPreviewModal);
    $("mc-print-modal")?.addEventListener("click", (e) => {
      if (e.target === $("mc-print-modal")) closePrintPreviewModal();
    });
    $("mc-print-scope")?.addEventListener("change", renderPrintPreviewSheet);
    $("mc-print-sides")?.addEventListener("change", renderPrintPreviewSheet);
    $("mc-print-bleed")?.addEventListener("change", (e) => {
      state.includeBleed = Boolean(e.target.checked);
      if ($("mc-in-bleed")) $("mc-in-bleed").checked = state.includeBleed;
      setDirty(true);
      renderPrintPreviewSheet();
      persistLocalCompanionState();
    });
    $("mc-print-now")?.addEventListener("click", printCurrentPreviewSheet);
    $("mc-print-save-pdf")?.addEventListener("click", () => {
      const scope = $("mc-print-scope")?.value || "active";
      const sides = $("mc-print-sides")?.value || "both";
      const list = getActiveCards();
      const indices = scope === "selected" && state.selectedIndices.length ? state.selectedIndices : scope === "deck" ? list.map((_, i) => i) : [state.activeIndex];
      exportBatchPdf(indices, sides);
    });
    $("mc-undo-btn")?.addEventListener("click", undoLastChange);
    $("mc-redo-btn")?.addEventListener("click", redoLastChange);
    $("mc-copy-style-btn")?.addEventListener("click", copyActiveCardStyle);
    $("mc-paste-style-btn")?.addEventListener("click", () => applyCopiedStyleToIndices([state.activeIndex], "Paste style to card"));
    $("mc-new-card-btn")?.addEventListener("click", createNewCard);
    $("mc-grid-new-btn")?.addEventListener("click", createNewCard);
    $("mc-dup-card-btn")?.addEventListener("click", () => duplicateCardsAtIndices([state.activeIndex]));
    $("mc-del-card-btn")?.addEventListener("click", () => deleteCardsAtIndices([state.activeIndex]));
    $("mc-collection-search")?.addEventListener("input", (e) => {
      state.collectionSearch = String(e.target.value || "");
      renderCollectionGrid();
    });
    $("mc-collection-filter")?.addEventListener("change", (e) => {
      state.collectionFilter = String(e.target.value || "all");
      renderCollectionGrid();
    });
    $("mc-collection-sort")?.addEventListener("change", (e) => {
      state.collectionSort = String(e.target.value || "custom");
      renderCollectionGrid();
    });
    $("mc-select-mode-btn")?.addEventListener("click", () => {
      state.selectMode = !state.selectMode;
      syncCollectionBulkBar();
    });
    $("mc-bulk-all")?.addEventListener("click", () => {
      const { matches } = getFilteredSortedCards();
      state.selectedIndices = matches.map((m) => m.idx);
      syncCollectionBulkBar();
      syncGridSelectionDom();
    });
    $("mc-bulk-clear")?.addEventListener("click", () => {
      state.selectedIndices = [];
      state.selectMode = false;
      syncCollectionBulkBar();
      syncGridSelectionDom();
    });
    $("mc-bulk-paste-style")?.addEventListener("click", () => {
      applyCopiedStyleToIndices(state.selectedIndices, `Paste style to ${state.selectedIndices.length} cards`);
    });
    $("mc-bulk-dup")?.addEventListener("click", () => {
      duplicateCardsAtIndices(state.selectedIndices);
    });
    $("mc-bulk-print")?.addEventListener("click", () => {
      if (!state.selectedIndices.length) return;
      openPrintPreviewModal();
    });
    $("mc-bulk-pdf")?.addEventListener("click", () => {
      if (!state.selectedIndices.length) return;
      exportBatchPdf(state.selectedIndices);
    });
    $("mc-bulk-zip")?.addEventListener("click", () => {
      if (!state.selectedIndices.length) return;
      exportBatchZip(state.selectedIndices);
    });
    $("mc-bulk-json")?.addEventListener("click", async () => {
      const list = getActiveCards();
      const selectedCards = state.selectedIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < list.length).map((i) => cloneSnapshotValue(list[i]));
      if (!selectedCards.length) return;
      const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
      const baseName = `${slug}-selected-${selectedCards.length}.json`;
      const subsetProject = {
        ...state.project,
        name: `${state.project.name || "Deck"} (Selected ${selectedCards.length})`,
        count: selectedCards.length,
        cards: selectedCards
      };
      const jsonText = serializeCompanionProject(subsetProject);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
      setStatus(`Exporting ${selectedCards.length} selected cards JSON…`);
      const outcome = await deliverExportBlob(blob, baseName, subsetProject.name, { mode: "save" });
      setStatus(outcome.savedLabel ? `Saved ${selectedCards.length} selected cards to ${outcome.savedLabel}` : `Saved ${baseName}`);
    });
    $("mc-bulk-del")?.addEventListener("click", () => {
      deleteCardsAtIndices(state.selectedIndices);
    });
    const handleGridActivate = (target, forceSelectToggle = false) => {
      const check = target.closest("[data-mc-select-idx]");
      if (check) {
        const idx2 = Number(check.dataset.mcSelectIdx);
        toggleCardSelection(idx2);
        return;
      }
      const tile = target.closest("[data-mc-grid-idx]");
      if (!tile) return;
      const idx = Number(tile.dataset.mcGridIdx);
      if (!Number.isInteger(idx)) return;
      if (forceSelectToggle || state.selectMode) {
        toggleCardSelection(idx);
        return;
      }
      selectCard(idx);
      setViewMode("showcase");
    };
    $("mc-collection-grid")?.addEventListener("click", (e) => {
      handleGridActivate(e.target, e.ctrlKey || e.metaKey);
    });
    $("mc-collection-grid")?.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const tile = e.target.closest("[data-mc-grid-idx]");
      if (!tile) return;
      e.preventDefault();
      handleGridActivate(tile, e.key === " " || state.selectMode);
    });
    $("mc-export-menu-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const menu = $("mc-export-menu");
      setExportMenuOpen(Boolean(menu?.hidden));
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".mc-export-anchor")) {
        setExportMenuOpen(false);
      }
    });
    $("mc-library-btn")?.addEventListener("click", openDeckShelfModal);
    $("mc-library-close")?.addEventListener("click", closeDeckShelfModal);
    $("mc-library-modal")?.addEventListener("click", (e) => {
      if (e.target === $("mc-library-modal")) closeDeckShelfModal();
    });
    $("mc-library-save-current")?.addEventListener("click", async () => {
      const entry = await upsertCurrentDeckToShelf();
      setStatus(`Saved "${entry.name}" (${entry.count} cards) to offline shelf.`);
      await renderDeckShelfModal();
    });
    $("mc-library-list")?.addEventListener("click", async (e) => {
      const loadId = e.target.closest("[data-shelf-load]")?.dataset?.shelfLoad;
      const delId = e.target.closest("[data-shelf-del]")?.dataset?.shelfDel;
      const shelf = await loadDeckShelf();
      if (delId) {
        await saveDeckShelf(shelf.filter((d) => d.id !== delId));
        await renderDeckShelfModal();
        return;
      }
      if (loadId) {
        const target = shelf.find((d) => d.id === loadId);
        if (!target?.project) return;
        if (state.isDirty) {
          const ok = await showConfirmModal({
            title: "Switch Deck?",
            message: `Replace current unsaved edits with "${target.name}"?`,
            confirmLabel: "Switch Deck",
            danger: true
          });
          if (!ok) return;
        }
        const check = validateCompanionProjectInput(target.project, target.name);
        if (!check.ok) {
          showAlertBanner(`Could not load "${target.name}": ${check.error}`, "error");
          return;
        }
        const gen = ++state.projectGeneration;
        state.project = check.project;
        state.activeIndex = 0;
        state.flipped = false;
        state.selectedIndices = [];
        state.selectMode = false;
        state.sourceLabel = "Saved Shelf";
        setDirty(false);
        closeDeckShelfModal();
        renderStage({ structural: true, resetTrack: true });
        if (!$("mc-editor")?.hidden) syncEditorInputs();
        history.initialize(captureHistorySnapshot());
        persistLocalCompanionState();
        setStatus(`Loaded "${check.project.name}" (${getActiveCards().length} cards) from shelf.`);
        hydrateProjectImages(gen);
      }
    });
    $("mc-prev-card")?.addEventListener("click", () => selectCard(state.activeIndex - 1, -1));
    $("mc-next-card")?.addEventListener("click", () => selectCard(state.activeIndex + 1, 1));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (activeConfirmResolver) {
          resolveConfirmModal(false);
          return;
        }
        if ($("mc-library-modal") && !$("mc-library-modal").hidden) {
          closeDeckShelfModal();
          return;
        }
        if ($("mc-print-modal") && !$("mc-print-modal").hidden) {
          closePrintPreviewModal();
          return;
        }
        if (state.zoomInspect) {
          setZoomInspect(false);
          return;
        }
        if (state.zenMode) {
          setZenMode(false);
          return;
        }
        setExportMenuOpen(false);
      }
      const mod = e.ctrlKey || e.metaKey;
      const tag = e.target?.tagName;
      const editingField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (mod && !editingField) {
        const k = e.key.toLowerCase();
        if (k === "z" && !e.shiftKey) {
          e.preventDefault();
          undoLastChange();
          return;
        }
        if (k === "y" || k === "z" && e.shiftKey) {
          e.preventDefault();
          redoLastChange();
          return;
        }
      }
      if (editingField) return;
      if (state.viewMode === "showcase") {
        if (e.key === "ArrowLeft") selectCard(state.activeIndex - 1, -1);
        else if (e.key === "ArrowRight") selectCard(state.activeIndex + 1, 1);
      } else if (state.viewMode === "binder") {
        if (e.key === "ArrowLeft") turnBinderPage(-1);
        else if (e.key === "ArrowRight") turnBinderPage(1);
      }
    });
    $("mc-flip-btn")?.addEventListener("click", () => {
      state.flipped = !state.flipped;
      if ($("mc-card-3d")) $("mc-card-3d").dataset.flipped = String(state.flipped);
    });
    $("mc-zen-flip")?.addEventListener("click", () => $("mc-flip-btn")?.click());
    $("mc-zoom-btn")?.addEventListener("click", () => setZoomInspect(!state.zoomInspect));
    $("mc-zen-zoom")?.addEventListener("click", () => setZoomInspect(!state.zoomInspect));
    $("mc-zen-btn")?.addEventListener("click", () => setZenMode(!state.zenMode));
    $("mc-zen-exit")?.addEventListener("click", () => setZenMode(false));
    $("mc-sound-btn")?.addEventListener("click", () => {
      const next = rouletteAudio.setEnabled(!rouletteAudio.isEnabled());
      syncSoundToggleButton();
      if (next) rouletteAudio.playTick(4);
      setStatus(next ? "Roulette spin sound enabled." : "Roulette spin sound muted.");
    });
    $("mc-binder-prev")?.addEventListener("click", () => turnBinderPage(-1));
    $("mc-binder-next")?.addEventListener("click", () => turnBinderPage(1));
    $("mc-binder-flip-page")?.addEventListener("click", () => {
      state.binderFlipAll = !state.binderFlipAll;
      renderBinderSheet();
    });
    let binderSwipeStart = null;
    let suppressBinderClickUntil = 0;
    $("mc-binder-stage")?.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      binderSwipeStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    $("mc-binder-stage")?.addEventListener("pointerup", (e) => {
      if (!binderSwipeStart || e.pointerId && e.pointerId !== binderSwipeStart.id) return;
      const dx = e.clientX - binderSwipeStart.x;
      const dy = e.clientY - binderSwipeStart.y;
      binderSwipeStart = null;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        suppressBinderClickUntil = Date.now() + 200;
        turnBinderPage(dx < 0 ? 1 : -1);
      }
    });
    $("mc-binder-stage")?.addEventListener("pointercancel", () => {
      binderSwipeStart = null;
    });
    $("mc-binder-sheet")?.addEventListener("click", (e) => {
      if (Date.now() < suppressBinderClickUntil) return;
      const pocket = e.target.closest("[data-mc-binder-idx]");
      if (!pocket) return;
      const idx = Number(pocket.dataset.mcBinderIdx);
      if (!Number.isInteger(idx)) return;
      selectCard(idx);
      setViewMode("showcase");
    });
    $("mc-binder-sheet")?.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const pocket = e.target.closest("[data-mc-binder-idx]");
      if (!pocket) return;
      e.preventDefault();
      const idx = Number(pocket.dataset.mcBinderIdx);
      if (!Number.isInteger(idx)) return;
      selectCard(idx);
      setViewMode("showcase");
    });
    let gyroBase = null;
    let lastPointerTiltAt = 0;
    $("mc-card-touch-zone")?.addEventListener("pointermove", () => {
      lastPointerTiltAt = Date.now();
    }, { passive: true });
    $("mc-card-touch-zone")?.addEventListener("dblclick", (e) => {
      if (!e.target.closest(".mc-cf-slide.is-active") && state.viewMode === "showcase") return;
      setZoomInspect(!state.zoomInspect);
    });
    if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
      window.addEventListener("deviceorientation", (event) => {
        if (state.viewMode !== "showcase" || deckMotion.spinning || state.zoomInspect) return;
        if (Date.now() - lastPointerTiltAt < 1200) return;
        if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
        if (!gyroBase) gyroBase = { beta: event.beta, gamma: event.gamma };
        const card3d = $("mc-card-3d");
        if (!card3d || card3d.dataset.tilting === "true") return;
        const nx = Math.max(-1, Math.min(1, (event.gamma - gyroBase.gamma) / 26));
        const ny = Math.max(-1, Math.min(1, (event.beta - gyroBase.beta) / 26));
        card3d.style.setProperty("--mc-ry", `${(nx * 11).toFixed(2)}deg`);
        card3d.style.setProperty("--mc-rx", `${(-ny * 9).toFixed(2)}deg`);
        card3d.style.setProperty("--mc-gx", `${Math.round((nx + 1) * 50)}%`);
        card3d.style.setProperty("--mc-gy", `${Math.round((ny + 1) * 50)}%`);
      }, { passive: true });
    }
    $("mc-edit-btn")?.addEventListener("click", () => {
      const editor = $("mc-editor");
      if (!editor) return;
      setEditorOpen(Boolean(editor.hidden));
    });
    $("mc-close-editor")?.addEventListener("click", () => setEditorOpen(false));
    document.querySelectorAll("[data-mc-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setActiveEditorTab(btn.dataset.mcTab);
      });
    });
    document.querySelectorAll("[data-mc-reset-section]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const section = btn.dataset.mcResetSection;
        const keys = SECTION_OVERRIDE_KEYS[section];
        const { card } = getActiveCard();
        if (!card || !keys) return;
        history.endCoalescing();
        keys.forEach((k) => {
          delete card[k];
        });
        if (section === "content") {
          delete card.zm;
          delete card.px;
          delete card.py;
        }
        syncEditorInputs();
        const label = section.charAt(0).toUpperCase() + section.slice(1);
        commitEdit(`Reset ${label} overrides`);
        setStatus(`Reset ${label} overrides for this card.`);
      });
    });
    document.querySelectorAll("[data-mc-recipe]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const recipe = STYLE_RECIPES[btn.dataset.mcRecipe];
        const { card } = getActiveCard();
        if (!card || !recipe) return;
        history.endCoalescing();
        card.theme = recipe.theme;
        const hs = hexToHS(recipe.accent);
        card.accent = hs.accent || recipe.accent;
        card.h = hs.h;
        card.s = hs.s;
        card.border = ensureCardBorderObject({ ...card, border: { ...recipe.border } }, state.project.settings);
        card.borderStyle = recipe.border.style;
        card.paperPattern = recipe.paperPattern;
        card.paperPatternOpacity = recipe.paperPatternOpacity;
        card.sk = recipe.sk;
        card.cornerHardware = recipe.cornerHardware;
        syncEditorInputs();
        commitEdit(`Apply ${recipe.label} recipe`);
        setStatus(`Applied ${recipe.label} recipe to card.`);
      });
    });
    const touchZone = $("mc-card-touch-zone");
    const coverflow = $("mc-coverflow");
    let pointerStart = null;
    let suppressSlideClickUntil = 0;
    touchZone?.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      rouletteAudio.unlock();
      const wasSpinning = deckMotion.spinning || Math.abs(deckMotion.offset) > 0.01;
      if (wasSpinning) {
        const playHoldCue = deckMotion.spinning;
        stopDeckInertia({ snapToCenter: false });
        if (playHoldCue) rouletteAudio.playCatch();
        suppressSlideClickUntil = Date.now() + 180;
      }
      const now = performance.now();
      pointerStart = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        t: now,
        baseOffset: deckMotion.offset,
        dragActive: wasSpinning,
        caughtFromSpin: wasSpinning,
        samples: [{ x: e.clientX, t: now }]
      };
      const card3d = $("mc-card-3d");
      if (card3d) card3d.dataset.tilting = wasSpinning ? "false" : "true";
    });
    touchZone?.addEventListener("pointermove", (e) => {
      if (pointerStart && e.pointerId === pointerStart.id && getActiveCards().length > 1) {
        const dx = e.clientX - pointerStart.x;
        const dy = e.clientY - pointerStart.y;
        if (!pointerStart.dragActive && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.1) {
          pointerStart.dragActive = true;
          setMotionActiveAttr(true);
          if (coverflow) coverflow.dataset.dragging = "true";
          const card3d2 = $("mc-card-3d");
          if (card3d2) {
            card3d2.dataset.tilting = "false";
            card3d2.style.setProperty("--mc-rx", "0deg");
            card3d2.style.setProperty("--mc-ry", "0deg");
          }
          try {
            touchZone.setPointerCapture?.(e.pointerId);
          } catch {
          }
        }
        if (pointerStart.dragActive) {
          const now = performance.now();
          pointerStart.samples.push({ x: e.clientX, t: now });
          const cutoff = now - 110;
          while (pointerStart.samples.length > 2 && pointerStart.samples[0].t < cutoff) {
            pointerStart.samples.shift();
          }
          const stepPx = Math.max(175, (touchZone.clientWidth || 320) * 0.62);
          const s0 = pointerStart.samples[0];
          const sN = pointerStart.samples[pointerStart.samples.length - 1];
          const dragSpan = Math.max(0.016, ((sN?.t || now) - (s0?.t || now)) / 1e3);
          const dragSpeed = pointerStart.samples.length >= 2 ? Math.abs((sN.x - s0.x) / dragSpan / stepPx) : 3.5;
          let nextOffset = pointerStart.baseOffset + dx / stepPx;
          while (nextOffset <= -1) {
            nextOffset += 1;
            pointerStart.baseOffset += 1;
            stepActiveCardDuringMotion(1, { speed: dragSpeed });
          }
          while (nextOffset >= 1) {
            nextOffset -= 1;
            pointerStart.baseOffset -= 1;
            stepActiveCardDuringMotion(-1, { speed: dragSpeed });
          }
          deckMotion.offset = nextOffset;
          const dragDist = Math.abs(dx);
          deckMotion.fanBlend = Math.max(
            deckMotion.fanBlend * 0.92,
            Math.min(1, dragDist / 52 + (pointerStart.caughtFromSpin ? 0.35 : 0.25))
          );
          updateCoverflowDrag(deckMotion.offset, deckMotion.fanBlend);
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
    const resetTilt = (e) => {
      const card3d = $("mc-card-3d");
      if (card3d) {
        card3d.dataset.tilting = "false";
        card3d.style.setProperty("--mc-rx", "0deg");
        card3d.style.setProperty("--mc-ry", "0deg");
      }
      if (pointerStart && (!e.pointerId || e.pointerId === pointerStart.id)) {
        const ps = pointerStart;
        const wasDragging = ps.dragActive;
        const dx = (e.clientX ?? ps.x) - ps.x;
        const now = performance.now();
        const dt = now - ps.t;
        pointerStart = null;
        if (wasDragging) {
          try {
            if (e.pointerId) touchZone.releasePointerCapture?.(e.pointerId);
          } catch {
          }
          suppressSlideClickUntil = Date.now() + 180;
          const stepPx = Math.max(175, (touchZone.clientWidth || 320) * 0.62);
          const samples = ps.samples || [];
          let vx = 0;
          if (samples.length >= 2) {
            const first = samples[0];
            const last = samples[samples.length - 1];
            const spanSec = Math.max(0.012, (last.t - first.t) / 1e3);
            if (now - last.t < 90) {
              vx = (last.x - first.x) / spanSec;
            }
          } else if (dt > 0 && dt < 180) {
            vx = dx / Math.max(0.02, dt / 1e3);
          }
          const rawCardsPerSec = vx / stepPx;
          if (Math.abs(rawCardsPerSec) >= 1.8) {
            const launchVel = Math.sign(rawCardsPerSec) * Math.min(26, Math.abs(rawCardsPerSec) * 1.65);
            startDeckSpin({ velocity: launchVel, settleOnly: false });
          } else if (!ps.caughtFromSpin && (Math.abs(deckMotion.offset) >= 0.34 || Math.abs(dx) >= 34 && dt < 280)) {
            const dir = deckMotion.offset !== 0 ? Math.sign(deckMotion.offset) : Math.sign(dx);
            startDeckSpin({ velocity: dir * 3.8, settleOnly: false });
          } else {
            if (deckMotion.offset <= -0.5) {
              deckMotion.offset += 1;
              stepActiveCardDuringMotion(1);
            } else if (deckMotion.offset >= 0.5) {
              deckMotion.offset -= 1;
              stepActiveCardDuringMotion(-1);
            }
            startDeckSpin({ velocity: 0, settleOnly: true });
          }
        }
      }
    };
    touchZone?.addEventListener("pointerup", resetTilt);
    touchZone?.addEventListener("pointerleave", resetTilt);
    touchZone?.addEventListener("pointercancel", resetTilt);
    coverflow?.addEventListener("click", (e) => {
      if (Date.now() < suppressSlideClickUntil) return;
      const slide = e.target.closest(".mc-cf-slide");
      if (!slide || slide.classList.contains("is-active")) return;
      const idx = Number(slide.dataset.cardIndex);
      const rel = Number(slide.dataset.cfRel || 0);
      if (Number.isInteger(idx)) {
        selectCard(idx, rel > 0 ? 1 : -1);
      }
    });
    $("mc-import-btn")?.addEventListener("click", async () => {
      if (state.isDirty) {
        const ok = await confirmAction({
          title: "Replace Unsaved Deck?",
          message: `You have unsaved changes in "${state.project.name || "this deck"}". Opening another JSON file will discard those changes unless you save JSON first.`,
          confirmLabel: "Open JSON",
          danger: true
        });
        if (!ok) return;
      }
      $("mc-import-file")?.click();
    });
    $("mc-import-file")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      hideAlertBanner();
      try {
        const text = await file.text();
        const validation = validateCompanionProjectInput(text, file.name);
        if (!validation.ok) {
          showAlertBanner(`Could not open "${file.name}": ${validation.error}`, "error");
          setStatus(`Invalid JSON: ${validation.error}`);
          return;
        }
        state.projectGeneration += 1;
        const gen = state.projectGeneration;
        state.project = validation.project;
        state.activeIndex = 0;
        state.flipped = false;
        state.selectedIndices = [];
        state.selectMode = false;
        state.sourceLabel = file.name;
        setDirty(false);
        await upsertCurrentDeckToShelf(state.project.name || file.name.replace(/\.json$/i, ""));
        renderStage({ structural: true, resetTrack: true });
        if (!$("mc-editor")?.hidden) syncEditorInputs();
        history.initialize(captureHistorySnapshot());
        persistLocalCompanionState();
        const activeCount = getActiveCards().length;
        const withPhotos = getActiveCards().filter((c) => c.img || c.imgUrl).length;
        setStatus(`Loaded ${activeCount} cards${withPhotos ? ` (${withPhotos} with photos)` : ""} from ${file.name}`);
        if (validation.warnings?.length) {
          showAlertBanner(`Loaded "${file.name}" with notes: ${validation.warnings.join(" ")}`, "warn", 8e3);
        }
        const { remoteFailed } = await hydrateProjectImages(gen);
        if (remoteFailed > 0 && state.projectGeneration === gen) {
          setStatus(`Loaded ${activeCount} cards (${remoteFailed} remote URL photo${remoteFailed === 1 ? "" : "s"} could not load — try embedded JSON).`);
        }
      } catch (err) {
        const msg = err?.message || String(err);
        showAlertBanner(`Failed reading "${file.name}": ${msg}`, "error");
        setStatus(`Could not load JSON: ${msg}`);
      } finally {
        e.target.value = "";
      }
    });
    $("mc-export-json")?.addEventListener("click", () => {
      const jsonText = serializeCompanionProject(state.project);
      const slug = String(state.project.name || "ticket-deck").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ticket-deck";
      deliverExportBlob(new Blob([jsonText], { type: "application/json" }), `${slug}.json`, state.project.name || "Ticket Card Deck JSON", { mode: "save" }).then(() => {
        setDirty(false);
      }).catch((err) => setStatus(`Save JSON failed: ${err.message || err}`));
    });
    $("mc-png-btn")?.addEventListener("click", () => {
      setExportMenuOpen(false);
      exportSinglePng("save").catch((err) => setStatus(`PNG failed: ${err.message || err}`));
    });
    $("mc-svg-btn")?.addEventListener("click", () => {
      setExportMenuOpen(false);
      exportSingleSvg().catch((err) => setStatus(`SVG failed: ${err.message || err}`));
    });
    $("mc-pdf-btn")?.addEventListener("click", () => {
      setExportMenuOpen(false);
      exportSinglePdf().catch((err) => setStatus(`PDF failed: ${err.message || err}`));
    });
    $("mc-deck-zip-btn")?.addEventListener("click", () => {
      setExportMenuOpen(false);
      exportBatchZip().catch((err) => setStatus(`ZIP failed: ${err?.message || err}`));
    });
    $("mc-deck-pdf-btn")?.addEventListener("click", () => {
      setExportMenuOpen(false);
      exportBatchPdf().catch((err) => setStatus(`Batch PDF failed: ${err?.message || err}`));
    });
    $("mc-share-btn")?.addEventListener("click", () => exportSinglePng("share").catch((err) => setStatus(`Share failed: ${err.message || err}`)));
    $("mc-print-btn")?.addEventListener("click", openPrintPreviewModal);
    const bindVal = (id, fn) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", (e) => {
        const { card } = getActiveCard();
        if (!card) return;
        fn(card, e.target);
        commitEdit("Edit card field", `input:${id}:${state.activeIndex}`);
      });
      el.addEventListener("change", () => history.endCoalescing(`input:${id}:${state.activeIndex}`));
    };
    const bindChange = (id, fn) => $(id)?.addEventListener("change", (e) => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      fn(card, e.target);
      commitEdit("Update card option");
    });
    bindVal("mc-in-title", (c, el) => {
      c.title = el.value;
    });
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
    bindVal("mc-in-email", (c, el) => {
      c.email = el.value;
    });
    bindVal("mc-in-qr", (c, el) => {
      c.qrText = el.value;
    });
    bindVal("mc-in-address", (c, el) => {
      c.address = el.value;
    });
    bindVal("mc-in-zm", (c, el) => {
      c.zm = Number(el.value) || 1;
      $("mc-val-zm").textContent = `${c.zm.toFixed(2)}×`;
    });
    bindVal("mc-in-px", (c, el) => {
      c.px = Number(el.value) || 0;
      if ($("mc-val-px")) $("mc-val-px").textContent = String(Math.round(c.px));
    });
    bindVal("mc-in-py", (c, el) => {
      c.py = Number(el.value) || 0;
      if ($("mc-val-py")) $("mc-val-py").textContent = String(Math.round(c.py));
    });
    bindChange("mc-in-photo-filter", (c, el) => {
      c.photoFilter = Number(el.value) || 0;
    });
    bindChange("mc-in-mount", (c, el) => {
      c.photoMounts = [Number(el.value) || 0];
    });
    bindChange("mc-in-halftone", (c, el) => {
      c.halftone = Boolean(el.checked);
    });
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
    $("mc-photo-file")?.addEventListener("change", (e) => {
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
        if (data.h !== void 0) delete card.accent;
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
    $("mc-in-photo-url")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        loadPhotoFromUrl();
      }
    });
    const applyQrFromInput = (clear = false) => {
      const { card } = getActiveCard();
      if (!card) return;
      const input = $("mc-in-qr");
      const clean = clear ? "" : String(input?.value || "").trim();
      if (!clear && !clean) {
        setStatus("Paste a link first, then tap Generate QR.");
        input?.focus();
        return;
      }
      history.endCoalescing();
      card.qrText = clean;
      if (input) input.value = clean;
      const settings = state.project.settings || {};
      const isVisiting = computeCompanionCardLayout(settings).isVisiting || card.kind === "visiting";
      const hasBacks = !isVisiting && Boolean(settings.cardBack);
      state.flipped = clean ? hasBacks : false;
      if (state.viewMode === "binder") state.binderFlipAll = Boolean(clean && hasBacks);
      syncEditorInputs();
      commitEdit(clean ? "Generate card QR" : "Clear card QR");
      if ($("mc-card-3d")) $("mc-card-3d").dataset.flipped = String(state.flipped);
      setStatus(!clean ? "Removed QR code from card." : hasBacks ? "QR code generated on Card Back." : "QR code generated on Card Front.");
    };
    $("mc-qr-generate")?.addEventListener("click", () => applyQrFromInput(false));
    $("mc-qr-clear")?.addEventListener("click", () => applyQrFromInput(true));
    $("mc-in-qr")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyQrFromInput(false);
      }
    });
    bindVal("mc-in-doors", (c, el) => {
      c.doors = el.value;
    });
    bindVal("mc-in-side", (c, el) => {
      c.side = el.value;
    });
    bindVal("mc-in-admit", (c, el) => {
      c.admitText = el.value;
    });
    bindVal("mc-in-pass", (c, el) => {
      c.passText = el.value;
    });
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
    bindChange("mc-in-grad-mode", (c, el) => {
      c.gradMode = el.value;
    });
    bindChange("mc-in-title-font", (c, el) => {
      c.titleFont = el.value;
    });
    bindChange("mc-in-sub-font", (c, el) => {
      c.subFont = el.value;
    });
    bindVal("mc-in-title-scale", (c, el) => {
      c.titleScale = Number(el.value) / 100;
      $("mc-val-ts").textContent = el.value;
    });
    bindChange("mc-in-center-title", (c, el) => {
      c.centerTitle = Boolean(el.checked);
    });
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
    bindVal("mc-in-border-width", (c, el) => mutateBorder(c, (b) => {
      b.width = Number(el.value);
      $("mc-val-bw").textContent = el.value;
    }));
    bindVal("mc-in-border-inset", (c, el) => mutateBorder(c, (b) => {
      b.inset = Number(el.value);
      $("mc-val-bi").textContent = el.value;
    }));
    bindChange("mc-in-border-pattern", (c, el) => mutateBorder(c, (b) => {
      b.pattern = el.value;
    }));
    bindChange("mc-in-border-corner", (c, el) => mutateBorder(c, (b) => {
      b.corner = el.value;
    }));
    bindChange("mc-in-border-ornament", (c, el) => mutateBorder(c, (b) => {
      b.ornament = el.value;
    }));
    bindChange("mc-in-border-cmode", (c, el) => mutateBorder(c, (b) => {
      b.colorMode = el.value;
    }));
    bindVal("mc-in-border-color", (c, el) => mutateBorder(c, (b) => {
      b.colorMode = "custom";
      b.color = el.value;
      $("mc-in-border-cmode").value = "custom";
    }));
    bindVal("mc-in-border-wear", (c, el) => mutateBorder(c, (b) => {
      b.wear = Number(el.value);
      $("mc-val-bwear").textContent = el.value;
    }));
    bindChange("mc-in-border-inner", (c, el) => mutateBorder(c, (b) => {
      b.inner = Boolean(el.checked);
    }));
    bindChange("mc-in-corner-hw", (c, el) => {
      c.cornerHardware = el.value;
    });
    bindChange("mc-in-paper-pat", (c, el) => {
      c.paperPattern = el.value;
      syncEditorInputs();
    });
    bindVal("mc-in-paper-op", (c, el) => {
      c.paperPatternOpacity = Number(el.value);
      $("mc-val-ppop").textContent = el.value;
    });
    bindVal("mc-in-paper-scale", (c, el) => {
      c.paperPatternScale = Number(el.value) || 100;
      if ($("mc-val-ppscale")) $("mc-val-ppscale").textContent = String(c.paperPatternScale);
    });
    bindChange("mc-in-paper-color-mode", (c, el) => {
      c.paperPatternColorMode = el.value;
      syncEditorInputs();
    });
    bindVal("mc-in-paper-color", (c, el) => {
      c.paperPatternColorMode = "custom";
      c.paperPatternColor = el.value;
      if ($("mc-in-paper-color-mode")) $("mc-in-paper-color-mode").value = "custom";
      if ($("mc-in-paper-hex")) $("mc-in-paper-hex").value = el.value.toLowerCase();
      syncEditorInputs();
    });
    $("mc-in-paper-hex")?.addEventListener("input", (e) => {
      const clean = normalizeHex2(e.target.value, "");
      if (!clean) return;
      const { card } = getActiveCard();
      if (!card) return;
      card.paperPatternColorMode = "custom";
      card.paperPatternColor = clean;
      if ($("mc-in-paper-color")) $("mc-in-paper-color").value = clean;
      if ($("mc-in-paper-color-mode")) $("mc-in-paper-color-mode").value = "custom";
      syncEditorInputs();
      commitEdit("Change pattern colour", "mc-in-paper-hex");
    });
    const nextCompanionPatternSeed = (cur) => {
      let n = 101;
      for (let i = 0; i < 8; i++) {
        n = 1e3 + Math.floor(Math.random() * 9e3);
        if (n !== Number(cur)) break;
      }
      return n;
    };
    mountCompanionSwatchGroup("mc-paper-swatches", {
      resetLabel: "Auto",
      resetTitle: "Use auto-contrast pattern colour",
      onPick: (hex, label) => {
        const { card } = getActiveCard();
        if (!card) return;
        history.endCoalescing();
        card.paperPatternColorMode = "custom";
        card.paperPatternColor = hex;
        syncEditorInputs();
        commitEdit(`Set pattern colour ${label}`);
      },
      onRainbow: () => {
        const { card } = getActiveCard();
        if (!card) return;
        history.endCoalescing();
        card.paperPatternColorMode = "rainbow";
        syncEditorInputs();
        commitEdit("Set pattern colour to rainbow");
      },
      onReset: () => {
        const { card } = getActiveCard();
        if (!card) return;
        history.endCoalescing();
        card.paperPatternColorMode = "auto";
        syncEditorInputs();
        commitEdit("Reset pattern colour to auto");
      }
    });
    $("mc-paper-seed-btn")?.addEventListener("click", () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      card.paperPatternSeed = nextCompanionPatternSeed(card.paperPatternSeed || state.project.settings?.paperPatternSeed || 101);
      syncEditorInputs();
      commitEdit("Randomise card pattern layout");
      setStatus(`Randomised layout seed for this card (#${card.paperPatternSeed}).`);
    });
    $("mc-paper-sheet-seed-btn")?.addEventListener("click", () => {
      history.endCoalescing();
      state.project.settings = state.project.settings || {};
      state.project.settings.paperPatternSeed = nextCompanionPatternSeed(state.project.settings.paperPatternSeed || 101);
      syncEditorInputs();
      commitEdit("Randomise shared pattern layout");
      setStatus(`Updated shared pattern layout seed (#${state.project.settings.paperPatternSeed}).`);
    });
    $("mc-paper-seed-reset")?.addEventListener("click", () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      delete card.paperPatternSeed;
      syncEditorInputs();
      commitEdit("Use shared pattern seed");
      setStatus("Restored shared sheet pattern layout.");
    });
    bindVal("mc-in-grain", (c, el) => {
      c.grain = Number(el.value);
      if ($("mc-val-grain")) $("mc-val-grain").textContent = el.value;
    });
    bindVal("mc-in-edge-wear", (c, el) => {
      c.edgeWear = Number(el.value);
      if ($("mc-val-edgewear")) $("mc-val-edgewear").textContent = el.value;
    });
    bindVal("mc-in-scuffs", (c, el) => {
      c.scuffs = Number(el.value);
      if ($("mc-val-scuffs")) $("mc-val-scuffs").textContent = el.value;
    });
    bindChange("mc-in-tear", (c, el) => {
      c.tearStyle = Number(el.value) || 0;
    });
    bindChange("mc-in-stamp-shape", (c, el) => {
      c.sk = el.value;
    });
    bindVal("mc-in-stamp-text", (c, el) => {
      c.stx = el.value;
    });
    bindVal("mc-in-stamp-year", (c, el) => {
      c.stampYear = el.value;
    });
    bindChange("mc-in-stamp-fill", (c, el) => {
      c.stampStyle = { ...c.stampStyle || {}, fillMode: el.value };
      syncEditorInputs();
    });
    const mutateCompanionStampWash = (c, patch) => {
      c.stampStyle = { ...c.stampStyle || {}, fillMode: c.stampStyle?.fillMode || "tinted", ...patch };
    };
    bindVal("mc-in-stamp-wash-level", (c, el) => {
      mutateCompanionStampWash(c, { washLevel: Number(el.value) || 14 });
      if ($("mc-val-stwl")) $("mc-val-stwl").textContent = String(Math.round(Number(el.value) || 14));
    });
    bindChange("mc-in-stamp-wash-mode", (c, el) => {
      mutateCompanionStampWash(c, { washColorMode: el.value });
      syncEditorInputs();
    });
    bindVal("mc-in-stamp-wash-color", (c, el) => {
      mutateCompanionStampWash(c, { washColorMode: "custom", washColor: el.value });
      if ($("mc-in-stamp-wash-mode")) $("mc-in-stamp-wash-mode").value = "custom";
      if ($("mc-in-stamp-wash-hex")) $("mc-in-stamp-wash-hex").value = el.value.toLowerCase();
      syncEditorInputs();
    });
    $("mc-in-stamp-wash-hex")?.addEventListener("input", (e) => {
      const clean = normalizeHex2(e.target.value, "");
      if (!clean) return;
      const { card } = getActiveCard();
      if (!card) return;
      mutateCompanionStampWash(card, { washColorMode: "custom", washColor: clean });
      if ($("mc-in-stamp-wash-color")) $("mc-in-stamp-wash-color").value = clean;
      if ($("mc-in-stamp-wash-mode")) $("mc-in-stamp-wash-mode").value = "custom";
      syncEditorInputs();
      commitEdit("Change stamp wash color", "mc-in-stamp-wash-hex");
    });
    mountCompanionSwatchGroup("mc-stamp-wash-swatches", {
      resetLabel: "Match ink",
      resetTitle: "Match wash colour to stamp ink",
      onPick: (hex, label) => {
        const { card } = getActiveCard();
        if (!card) return;
        history.endCoalescing();
        mutateCompanionStampWash(card, { washColorMode: "custom", washColor: hex });
        syncEditorInputs();
        commitEdit(`Set stamp wash ${label}`);
      },
      onReset: () => {
        const { card } = getActiveCard();
        if (!card) return;
        history.endCoalescing();
        mutateCompanionStampWash(card, { washColorMode: "same" });
        syncEditorInputs();
        commitEdit("Match stamp wash to ink");
      }
    });
    bindVal("mc-in-stamp-size", (c, el) => {
      c.stampSize = Number(el.value);
      $("mc-val-stsz").textContent = el.value;
    });
    bindVal("mc-in-stamp-wear", (c, el) => {
      c.stampWear = Number(el.value);
      $("mc-val-stw").textContent = el.value;
    });
    bindChange("mc-in-stamp-auto", (c, el) => {
      c.stampAuto = Boolean(el.checked);
    });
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
    bindVal("mc-in-st-x", (c, el) => mutateStampPos(c, (p) => {
      p.x = Number(el.value) / 100;
      $("mc-val-stx").textContent = el.value;
    }));
    bindVal("mc-in-st-y", (c, el) => mutateStampPos(c, (p) => {
      p.y = Number(el.value) / 100;
      $("mc-val-sty").textContent = el.value;
    }));
    bindVal("mc-in-st-rot", (c, el) => mutateStampPos(c, (p) => {
      p.r = Number(el.value);
      $("mc-val-str").textContent = el.value;
    }));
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
    $("mc-extra-stamps-list")?.addEventListener("input", (e) => {
      const { card } = getActiveCard();
      const idx = Number(e.target.dataset.xsIdx);
      const field = e.target.dataset.xsField;
      if (!card || !field || !Number.isInteger(idx)) return;
      const list = ensureCardExtraStamps(card, state.project.settings);
      const entry = list[idx];
      if (!entry) return;
      if (field === "r" || field === "scale") {
        entry[field] = Number(e.target.value);
        const valEl = e.target.closest(".mc-slider-fld")?.querySelector(`[data-xs-val="${field}"]`);
        if (valEl) valEl.textContent = `${Math.round(entry[field])}${field === "r" ? "°" : "%"}`;
      } else if (field === "color") {
        entry.color = e.target.value;
        entry.autoColor = false;
      } else entry[field] = e.target.value;
      card.extraStamps = list;
      commitEdit();
    });
    $("mc-extra-stamps-list")?.addEventListener("click", (e) => {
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
    $("mc-in-cardback")?.addEventListener("change", (e) => {
      state.project.settings.cardBack = Boolean(e.target.checked);
      syncEditorInputs();
      commitEdit();
    });
    const mutateCompanionCardBack = (card, patch) => {
      state.project.settings = state.project.settings || {};
      state.project.settings.cardBack = true;
      const nextBack = { ...card.back || {}, ...patch };
      for (const [k, v] of Object.entries(nextBack)) {
        if (v === "" || v === void 0 || v === null) delete nextBack[k];
      }
      if (Object.keys(nextBack).length) card.back = nextBack;
      else delete card.back;
      if (!state.flipped) {
        state.flipped = true;
        if ($("mc-card-3d")) $("mc-card-3d").dataset.flipped = "true";
      }
    };
    $("mc-in-back-pat")?.addEventListener("change", (e) => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      mutateCompanionCardBack(card, { cardBackPaperPattern: e.target.value });
      syncEditorInputs();
      commitEdit("Customise card back pattern");
    });
    $("mc-in-back-op")?.addEventListener("input", (e) => {
      const { card } = getActiveCard();
      if (!card) return;
      const val = Number(e.target.value);
      if ($("mc-val-backppop")) $("mc-val-backppop").textContent = String(val);
      mutateCompanionCardBack(card, { cardBackPaperPatternOpacity: val });
      syncEditorInputs();
      commitEdit("Change card back pattern opacity", "mc-in-back-op");
    });
    $("mc-in-back-scale")?.addEventListener("input", (e) => {
      const { card } = getActiveCard();
      if (!card) return;
      const val = Number(e.target.value) || 100;
      if ($("mc-val-backppscale")) $("mc-val-backppscale").textContent = String(val);
      mutateCompanionCardBack(card, { cardBackPaperPatternScale: val });
      syncEditorInputs();
      commitEdit("Change card back pattern scale", "mc-in-back-scale");
    });
    $("mc-in-back-color-mode")?.addEventListener("change", (e) => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: e.target.value });
      syncEditorInputs();
      commitEdit("Change card back pattern colour");
    });
    $("mc-in-back-color")?.addEventListener("input", (e) => {
      const { card } = getActiveCard();
      if (!card) return;
      mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "custom", cardBackPaperPatternColor: e.target.value });
      syncEditorInputs();
      commitEdit("Change card back pattern colour", "mc-in-back-color");
    });
    $("mc-in-back-hex")?.addEventListener("input", (e) => {
      const clean = normalizeHex2(e.target.value, "");
      const { card } = getActiveCard();
      if (!clean || !card) return;
      mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "custom", cardBackPaperPatternColor: clean });
      syncEditorInputs();
      commitEdit("Change card back pattern hex", "mc-in-back-hex");
    });
    mountCompanionSwatchGroup("mc-back-swatches", {
      resetLabel: "Auto",
      resetTitle: "Use auto-contrast back pattern colour",
      onPick: (hex, label) => {
        const { card } = getActiveCard();
        if (!card) return;
        history.endCoalescing();
        mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "custom", cardBackPaperPatternColor: hex });
        syncEditorInputs();
        commitEdit(`Set card back pattern colour ${label}`);
      },
      onRainbow: () => {
        const { card } = getActiveCard();
        if (!card) return;
        history.endCoalescing();
        mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "rainbow" });
        syncEditorInputs();
        commitEdit("Set card back pattern to rainbow");
      },
      onReset: () => {
        const { card } = getActiveCard();
        if (!card) return;
        history.endCoalescing();
        mutateCompanionCardBack(card, { cardBackPaperPatternColorMode: "auto" });
        syncEditorInputs();
        commitEdit("Set card back pattern colour to auto");
      }
    });
    $("mc-back-seed-btn")?.addEventListener("click", () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      const curSeed = card.back?.cardBackPaperPatternSeed || state.project.settings?.cardBackPaperPatternSeed || 202;
      let next = 202;
      for (let i = 0; i < 8; i++) {
        next = 1e3 + Math.floor(Math.random() * 9e3);
        if (next !== Number(curSeed)) break;
      }
      mutateCompanionCardBack(card, { cardBackPaperPatternSeed: next });
      syncEditorInputs();
      commitEdit("Randomise card back pattern layout");
    });
    $("mc-in-back-stamp-shape")?.addEventListener("change", (e) => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      mutateCompanionCardBack(card, { cardBackStampShape: e.target.value });
      syncEditorInputs();
      commitEdit("Customise card back stamp shape");
    });
    $("mc-in-back-stamp-text")?.addEventListener("input", (e) => {
      const { card } = getActiveCard();
      if (!card) return;
      mutateCompanionCardBack(card, { cardBackStampText: e.target.value });
      syncEditorInputs();
      commitEdit("Customise card back stamp text", "mc-in-back-stamp-text");
    });
    $("mc-reset-card-back")?.addEventListener("click", () => {
      const { card } = getActiveCard();
      if (!card || !card.back) return;
      history.endCoalescing();
      delete card.back;
      syncEditorInputs();
      commitEdit("Reset card back overrides");
      setStatus("Reset this card's back to sheet defaults.");
    });
    bindChange("mc-in-nfc", (c, el) => {
      c.nfc = Boolean(el.checked);
    });
    bindChange("mc-in-nfc-style", (c, el) => {
      c.nfcStyle = el.value;
    });
    $("mc-in-card-size")?.addEventListener("change", (e) => {
      history.endCoalescing();
      state.project.settings.cardSize = e.target.value;
      setDirty(true);
      renderStage({ structural: true, resetTrack: true });
      history.record(captureHistorySnapshot(), "Change card format");
      persistLocalCompanionState();
    });
    $("mc-in-bleed")?.addEventListener("change", (e) => {
      history.endCoalescing();
      state.includeBleed = Boolean(e.target.checked);
      setDirty(true);
      history.record(captureHistorySnapshot(), "Toggle print bleed");
      persistLocalCompanionState();
    });
    bindChange("mc-in-punch", (c, el) => {
      c.punchHole = Boolean(el.checked);
    });
    $("mc-reset-card")?.addEventListener("click", () => {
      const { card } = getActiveCard();
      if (!card) return;
      history.endCoalescing();
      CARD_STYLE_OVERRIDE_KEYS.forEach((k) => {
        delete card[k];
      });
      delete card.accent;
      delete card.stx;
      delete card.borderStyle;
      delete card.zm;
      delete card.px;
      delete card.py;
      syncEditorInputs();
      commitEdit("Reset card style overrides");
      setStatus("Reset card style overrides to deck defaults.");
    });
  }
  async function init() {
    hydrateIcons();
    syncSoundToggleButton();
    bindTapTooltips();
    populateEditorSelects();
    bindEvents();
    await loadLocalCompanionState();
    history.initialize(captureHistorySnapshot());
    syncHistoryButtons();
    syncStyleClipboardButtons();
    state.projectGeneration += 1;
    renderStage({ structural: true, resetTrack: true });
    if (!$("mc-editor")?.hidden) syncEditorInputs();
    hydrateProjectImages(state.projectGeneration);
  }
  init();
})();
