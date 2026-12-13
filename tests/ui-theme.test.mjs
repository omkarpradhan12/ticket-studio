import assert from "node:assert/strict";
import {
  applyUiTheme,
  getStoredUiTheme,
  initUiTheme,
  normalizeUiTheme,
  setUiTheme,
  toggleUiTheme,
  UI_THEME_STORAGE_KEY
} from "../js/ui-theme.mjs";

assert.equal(normalizeUiTheme("light"), "light");
assert.equal(normalizeUiTheme("LIGHT"), "light");
assert.equal(normalizeUiTheme("dark"), "dark");
assert.equal(normalizeUiTheme(""), "dark");
assert.equal(normalizeUiTheme(null), "dark");

const mem = new Map();
const mockStorage = {
  getItem: key => (mem.has(key) ? mem.get(key) : null),
  setItem: (key, val) => mem.set(key, String(val))
};

assert.equal(getStoredUiTheme(mockStorage), "dark");

function createMockDoc() {
  const attrs = new Map();
  const metaAttrs = new Map();
  let btnRef = null;
  const mockActions = {
    children: [],
    prepend(el) {
      this.children.unshift(el);
    }
  };
  const mockDoc = {
    documentElement: { dataset: {}, style: {} },
    querySelector(sel) {
      if (sel === 'meta[name="theme-color"]') {
        return {
          setAttribute: (k, v) => metaAttrs.set(k, v),
          getAttribute: k => metaAttrs.get(k)
        };
      }
      if (sel === ".topbar-actions") return mockActions;
      return null;
    },
    getElementById(id) {
      return id === "ui-theme-toggle" ? btnRef : null;
    },
    createElement(tag) {
      const listeners = {};
      const el = {
        tagName: tag.toUpperCase(),
        id: "",
        className: "",
        type: "",
        innerHTML: "",
        dataset: {},
        setAttribute: (k, v) => attrs.set(k, v),
        getAttribute: k => attrs.get(k),
        addEventListener: (ev, fn) => {
          listeners[ev] = fn;
        },
        click: () => listeners.click?.()
      };
      btnRef = el;
      return el;
    }
  };
  return { mockDoc, mockActions, attrs, metaAttrs };
}

const { mockDoc, mockActions, attrs, metaAttrs } = createMockDoc();
initUiTheme(mockDoc);
assert.equal(mockDoc.documentElement.dataset.uiTheme, "dark");
assert.equal(mockActions.children.length, 1);
assert.equal(mockActions.children[0].id, "ui-theme-toggle");
assert.equal(attrs.get("aria-pressed"), "false");

assert.equal(setUiTheme("light", mockDoc, mockStorage), "light");
assert.equal(mockStorage.getItem(UI_THEME_STORAGE_KEY), "light");
assert.equal(mockDoc.documentElement.dataset.uiTheme, "light");
assert.equal(mockDoc.documentElement.style.colorScheme, "light");
assert.equal(metaAttrs.get("content"), "#f1ede6");
assert.equal(attrs.get("aria-pressed"), "true");

assert.equal(toggleUiTheme(mockDoc, mockStorage), "dark");
assert.equal(mockStorage.getItem(UI_THEME_STORAGE_KEY), "dark");
assert.equal(applyUiTheme("invalid", mockDoc), "dark");
