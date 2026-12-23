// Loads the scanner's main script into a Node sandbox so its rules can be tested without a
// browser. Browser objects are inert stand-ins: page setup runs but draws nothing, and the
// scanner's own functions (remoteClass, usEligibilityReason, words, ...) work as in the page.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const SCANNER_HTML = path.join(here, "..", "job-boards-scanner.html");

// A stand-in that accepts any property read, call or assignment.
function inert() {
  return new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? () => ""
      : k === Symbol.iterator ? function* () { yield inert(); yield inert(); }
      : k === "then" ? undefined
      : k === "length" ? 0
      : inert(),
    apply: () => inert(),
    construct: () => inert(),
    set: () => true,
    has: () => true
  });
}

// Node's own createObjectURL refuses the stand-in Blob.
class PageURL extends URL {
  static createObjectURL() { return "blob:test"; }
  static revokeObjectURL() {}
}

const BROWSER_NAMES = ["document", "navigator", "location", "history", "indexedDB", "MutationObserver",
  "PerformanceObserver", "AudioContext", "Audio", "Image", "Option", "matchMedia", "getComputedStyle",
  "addEventListener", "removeEventListener", "CSS", "ResizeObserver", "IntersectionObserver",
  "BroadcastChannel", "Worker", "Blob", "FileReader", "HTMLElement", "HTMLSelectElement",
  "HTMLInputElement", "SVGElement", "Element", "Node", "DocumentFragment", "DOMParser", "Event",
  "CustomEvent", "KeyboardEvent", "customElements", "screen", "innerWidth", "innerHeight",
  "devicePixelRatio", "scrollTo", "alert", "confirm", "crypto", "caches", "getSelection", "open",
  "print", "requestIdleCallback", "cancelAnimationFrame", "FormData", "Headers", "Request", "Response"];

// globals: replacements for the stand-ins, such as { fetch, setTimeout } to read live boards.
export function loadScanner(htmlPath = SCANNER_HTML, { exports = [], globals = {} } = {}) {
  const html = fs.readFileSync(htmlPath, "utf8");
  const scripts = [...html.matchAll(/<script(\b[^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(m => !/type="application/.test(m[1])).map(m => m[2]);
  const main = scripts.reduce((a, b) => (b.length > a.length ? b : a));
  const store = new Map();
  const storage = {
    getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k), key: () => null, length: 0
  };
  const ctx = {
    console, URL: PageURL, URLSearchParams, TextEncoder, TextDecoder, Intl, AbortController, AbortSignal,
    structuredClone, queueMicrotask, WeakRef,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0, performance: { now: () => 0 },
    localStorage: storage, sessionStorage: storage, fetch: () => new Promise(() => {})
  };
  for (const name of BROWSER_NAMES) if (!(name in ctx)) ctx[name] = inert();
  Object.assign(ctx, globals);
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  const names = ["remoteClass", "usEligibilityReason", "words", ...exports];
  vm.runInContext(`${main}\n;globalThis.__scanner = { ${names.join(", ")} };`, ctx, { filename: "job-boards-scanner.js" });
  return ctx.__scanner;
}
