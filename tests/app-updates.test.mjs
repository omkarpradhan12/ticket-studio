import assert from "node:assert/strict";
import { renderAppUpdateBadge, shouldCheckAppUpdates } from "../js/app-updates.mjs";

// Only poll local server origins for release updates
assert.equal(shouldCheckAppUpdates({ protocol: "http:", hostname: "127.0.0.1" }), true);
assert.equal(shouldCheckAppUpdates({ protocol: "http:", hostname: "localhost" }), true);
assert.equal(shouldCheckAppUpdates({ protocol: "file:", hostname: "" }), false);
assert.equal(shouldCheckAppUpdates({ protocol: "https:", hostname: "omkarpradhan12.github.io" }), false);

// Mock DOM elements for badge rendering when an update is available
const created = [];
const mockActions = {
  children: [],
  querySelector() { return null; },
  prepend(el) { this.children.unshift(el); }
};
const mockDoc = {
  querySelector(sel) { return sel === ".topbar-actions" ? mockActions : null; },
  getElementById() { return null; },
  createElement(tag) {
    const el = { tagName: tag.toUpperCase(), id: "", className: "", href: "", textContent: "", title: "", target: "", rel: "" };
    created.push(el);
    return el;
  }
};

// No badge rendered when current version matches latest
assert.equal(renderAppUpdateBadge({ appVersion: "1.0.0", releaseCheck: { updateAvailable: false } }, mockDoc), null);
assert.equal(created.length, 0);

// Badge prepended into .topbar-actions when a newer GitHub release is available
const pill = renderAppUpdateBadge({
  appVersion: "1.0.0",
  releaseCheck: {
    updateAvailable: true,
    latestVersion: "1.2.0",
    downloadUrl: "https://github.com/omkarpradhan12/ticket-studio/releases/download/v1.2.0/TicketCardStudio-Setup-v1.2.0.exe",
    releaseUrl: "https://github.com/omkarpradhan12/ticket-studio/releases/tag/v1.2.0"
  }
}, mockDoc);
assert.ok(pill);
assert.equal(pill.textContent, "Update v1.2.0 ↗");
assert.equal(pill.target, "_blank");
assert.ok(pill.href.endsWith("TicketCardStudio-Setup-v1.2.0.exe"));
assert.equal(mockActions.children[0], pill);

console.log("app-updates tests passed.");
