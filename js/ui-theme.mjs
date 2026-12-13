export const UI_THEME_STORAGE_KEY = "ticketStudioUiTheme";
export const VALID_UI_THEMES = Object.freeze(["dark", "light"]);

const installedDocs = new WeakSet();
const storageWindows = new WeakSet();

export function normalizeUiTheme(value) {
  return String(value || "").trim().toLowerCase() === "light" ? "light" : "dark";
}

export function getStoredUiTheme(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    return normalizeUiTheme(storage?.getItem?.(UI_THEME_STORAGE_KEY));
  } catch {
    return "dark";
  }
}

export function applyUiTheme(theme, root = typeof document !== "undefined" ? document : null) {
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

export function setUiTheme(
  theme,
  root = typeof document !== "undefined" ? document : null,
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  const normalized = normalizeUiTheme(theme);
  try {
    storage?.setItem?.(UI_THEME_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage quota/privacy failures
  }
  applyUiTheme(normalized, root);
  if (typeof window !== "undefined" && typeof CustomEvent === "function") {
    window.dispatchEvent(new CustomEvent("ticketstudio:uitheme", { detail: { theme: normalized } }));
  }
  return normalized;
}

export function toggleUiTheme(
  root = typeof document !== "undefined" ? document : null,
  storage = typeof localStorage !== "undefined" ? localStorage : null
) {
  const current = normalizeUiTheme(root?.documentElement?.dataset?.uiTheme || getStoredUiTheme(storage));
  return setUiTheme(current === "light" ? "dark" : "light", root, storage);
}

function getThemeButtonMarkup(theme) {
  const isLight = theme === "light";
  const iconSvg = isLight
    ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'
    : '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
  const label = isLight ? "Dark" : "Light";
  return `${iconSvg}<span class="theme-toggle-label">${label}</span>`;
}

export function syncThemeToggleButton(btn, theme) {
  const isLight = normalizeUiTheme(theme) === "light";
  btn.innerHTML = getThemeButtonMarkup(isLight ? "light" : "dark");
  btn.setAttribute("aria-pressed", String(isLight));
  const title = isLight ? "Switch to Dark Mode" : "Switch to Light Mode";
  btn.setAttribute("aria-label", title);
  btn.setAttribute("title", title);
  btn.dataset.tooltip = title;
}

export function initUiTheme(root = typeof document !== "undefined" ? document : null) {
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
    window.addEventListener("storage", event => {
      if (event.key === UI_THEME_STORAGE_KEY) {
        applyUiTheme(event.newValue, root);
      }
    });
  }
  return activeTheme;
}
