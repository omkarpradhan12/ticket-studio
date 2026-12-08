const checkedDocs = new WeakSet();
let latestAppMeta = null;

export function shouldCheckAppUpdates(loc = typeof window !== "undefined" ? window.location : null) {
  if (!loc) return false;
  const proto = String(loc.protocol || "").toLowerCase();
  const host = String(loc.hostname || "").toLowerCase();
  return (proto === "http:" || proto === "https:") && (host === "127.0.0.1" || host === "localhost" || host === "[::1]");
}

export function getLatestAppMeta() {
  return latestAppMeta;
}

export function renderAppUpdateBadge(meta, root = document) {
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

export async function initAppUpdateBadge(root = typeof document !== "undefined" ? document : null) {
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
