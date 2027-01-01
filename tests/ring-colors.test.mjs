// The colors of the hybrid and onsite circles, chosen from the ring beside each slider (Marco, 2027-01-01).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadScanner, SCANNER_HTML } from "./scanner-sandbox.mjs";

const html = readFileSync(SCANNER_HTML, "utf8");
const s = loadScanner(undefined, { exports: ["RING_COLORS", "RING_DEFAULTS", "readRingColors"] });
const plain = value => JSON.parse(JSON.stringify(value));
const light = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const themes = [...html.matchAll(/(?:  :root|html\[data-theme="([\w-]+)"\]) \{\r?\n([\s\S]*?)\r?\n  \}/g)].filter(m => m[2].includes("--paper:"));
const value = (block, name) => new RegExp(`--${name}:(#[0-9a-fA-F]{6})`).exec(block)?.[1];

test("every color on the menu stands out from the map in every theme", () => {
  assert.ok(themes.length >= 14);
  for (const [, theme = "default", block] of themes) {
    const shade = /color-scheme:dark/.test(block) ? 1 : 0;
    for (const [name, shades] of Object.entries(s.RING_COLORS)) {
      assert.ok(contrast(shades[shade], value(block, "paper")) >= 3, `${name} on ${theme}`);
    }
  }
});

test("the usual colors are the ones in the themes", () => {
  for (const [, theme = "default", block] of themes) {
    const shade = /color-scheme:dark/.test(block) ? 1 : 0;
    for (const key of ["hybrid", "onsite"]) {
      const own = value(block, "ring-" + key) || value(themes[0][2], "ring-" + key);
      assert.equal(own, s.RING_COLORS[s.RING_DEFAULTS[key]][shade], `${key} on ${theme}`);
    }
  }
});

test("saved colors come back, and a damaged or shared choice falls back to the usual ones", () => {
  assert.deepEqual(plain(s.readRingColors('{"hybrid":"rose","onsite":"green"}')), { hybrid: "rose", onsite: "green" });
  assert.deepEqual(plain(s.readRingColors('{"hybrid":"rose"}')), { hybrid: "rose", onsite: "blue" });
  for (const text of [null, "", "nonsense", "[]", "7", '{"hybrid":"toString","onsite":5}', '{"hybrid":"rose","onsite":"rose"}', '{"hybrid":"blue"}']) {
    assert.deepEqual(plain(s.readRingColors(text)), { hybrid: "sand", onsite: "blue" }, String(text));
  }
});

test("each ring is a named button beside its slider, in Configuration and on the map", () => {
  for (const name of ["Hybrid", "Onsite"]) {
    assert.equal(html.split(`class="pin-color" aria-label="${name} color"`).length - 1, 2);
    assert.match(html, new RegExp(`\\["${name} color", "[^"]+", "[^"]+"\\]`));
  }
  for (const name of Object.keys(s.RING_COLORS)) assert.match(html, new RegExp(`\\["Color: ${name}", "[^"]+", "[^"]+"\\]`));
});
