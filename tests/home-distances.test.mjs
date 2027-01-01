// Separate hybrid and onsite distances from one home pin (Requirements 2027-01-01, C1).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadScanner, SCANNER_HTML } from "./scanner-sandbox.mjs";

const html = readFileSync(SCANNER_HTML, "utf8");
const fields = { countryPreset: "United States", hiringNation: "all", locRemote: true, locHybrid: true, locOnsite: true };
let ready = false; // the page starts with inert stand-ins, then reads the fields above
const inert = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => "" : k === Symbol.iterator ? function* () { yield inert; yield inert; } : k === "then" ? undefined : k === "length" ? 0 : inert,
  apply: () => inert, construct: () => inert, set: () => true, has: () => true
});
const document = new Proxy({}, { set: () => true, get: (_, k) => k === "getElementById"
  ? id => ready && id in fields ? { value: String(fields[id]), checked: fields[id] === true } : inert : inert });
const s = loadScanner(undefined, { globals: { document }, exports: ["syncHome", "homeLimit", "withinReach", "circlePlaces", "hiringLocation",
  "hiringCities", "mapKm", "hiringMap", "reachKm", "miniMap", "RUN_DEFAULTS"] });
ready = true;
s.hiringLocation("Seattle, WA");
const city = name => s.hiringCities.get("us/wa/" + name);
const HOME = city("Seattle"), MILE = 1.609344;
const miles = name => s.mapKm(HOME, city(name)) / MILE;
function set(hybrid, onsite, more = {}) {
  Object.assign(fields, { locRemote: true, locHybrid: true, locOnsite: true, countryPreset: "United States",
    homePlace: JSON.stringify({ x: HOME.x, y: HOME.y, region: "us/wa", city: "Seattle", exact: true }), hybridDistance: hybrid, onsiteDistance: onsite }, more);
  s.syncHome();
  s.hiringMap.layer = "city";
  return s.homeLimit();
}
const job = (remote, location) => ({ remote, location, id: remote + " " + location });
const kept = jobs => s.withinReach({ main: jobs, review: [] }).main.map(j => j.id);

test("each arrangement is measured against its own distance, from the same pin", () => {
  assert.ok(miles("Tacoma") > 20 && miles("Tacoma") < 40, String(miles("Tacoma")));
  const jobs = [job("hybrid", "Tacoma, WA"), job("onsite", "Tacoma, WA"), job("onsite", "Seattle, WA"), job("hybrid", "Spokane, WA"), job("remote", "Austin, TX")];
  set("40", "10");
  assert.deepEqual(kept(jobs), ["hybrid Tacoma, WA", "onsite Seattle, WA", "remote Austin, TX"]);
  set("10", "40");
  assert.deepEqual(kept(jobs), ["onsite Tacoma, WA", "onsite Seattle, WA", "remote Austin, TX"]);
});

test("a blank distance sets no limit, and two blanks set none at all", () => {
  const jobs = [job("hybrid", "Spokane, WA"), job("onsite", "Spokane, WA"), job("hybrid", "Office")];
  assert.equal(s.RUN_DEFAULTS.hybridDistance + s.RUN_DEFAULTS.onsiteDistance, "");
  set("", "10");
  assert.deepEqual(kept(jobs), ["hybrid Spokane, WA", "hybrid Office"]);
  assert.equal(set("", ""), null);
  assert.equal(kept(jobs).length, 3);
});

test("a job naming both arrangements passes by either, and one naming none gets the larger", () => {
  for (const pair of [["40", "10"], ["10", "40"]]) {
    set(...pair);
    assert.deepEqual(kept([job("hybrid", "Tacoma, WA (Hybrid or Onsite)"), job("unclear", "Tacoma, WA"), job("unclear", "Spokane, WA")]),
      ["hybrid Tacoma, WA (Hybrid or Onsite)", "unclear Tacoma, WA"]);
  }
  set("", "10");
  assert.deepEqual(kept([job("unclear", "Tacoma, WA"), job("unclear", "Seattle, WA")]), ["unclear Seattle, WA"], "a blank one does not let every unclear job in");
});

test("an unchecked arrangement's distance does not count", () => {
  const limit = set("60", "10", { locHybrid: false });
  assert.deepEqual([...limit.rings.map(ring => ring.key)], ["onsite"]);
  assert.deepEqual(kept([job("unclear", "Tacoma, WA")]), []);
  assert.equal(limit.text, "10 miles");
  assert.equal(set("60", "10", { locHybrid: false, locOnsite: false }), null);
});

test("one distance reads as a number, two different ones do not, and Canada uses kilometers", () => {
  assert.equal(set("1", "1").text, "1 mile");
  assert.equal(set("40", "10").text, "");
  assert.equal(set("25", "").text, "");
  const canada = set("30", "30", { countryPreset: "Canada" });
  assert.deepEqual([canada.text, canada.hybrid], ["30 km", 30]);
});

test("the map counts each job inside its own circle, and marked jobs anywhere", () => {
  set("40", "10");
  const row = (work, location) => ({ work, location });
  const near = [row("Hybrid", "Tacoma, WA"), row("Onsite", "Tacoma, WA"), row("Onsite", "Tacoma, WA")], far = [row("Onsite", "Spokane, WA")], home = [row("Onsite", "Seattle, WA")];
  const keys = ["us/wa/Tacoma", "us/wa/Spokane", "us/wa/Seattle"];
  const report = { cityJobs: new Map([[keys[0], new Set(near)], [keys[1], new Set(far)], [keys[2], new Set(home)]]) };
  const places = [[keys[0], 3], [keys[1], 1], [keys[2], 1]];
  const plain = split => JSON.parse(JSON.stringify([split.inside, split.outside]));
  const split = s.circlePlaces(places, report);
  assert.deepEqual(plain(split), [[[keys[2], 1], [keys[0], 1]], [[keys[1], 1]]]);
  assert.deepEqual([...split.parts.get(keys[0]).jobs], [near[0]]);
  const marked = s.circlePlaces(places, { ...report, markedCities: new Map([[keys[0], new Set([near[1]])], [keys[1], new Set(far)]]) });
  assert.deepEqual(plain(marked), [[[keys[0], 2], [keys[2], 1], [keys[1], 1]].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), []]);
  assert.deepEqual([...marked.markedOnly], [keys[1]]);
  assert.equal(marked.parts.get(keys[0]).near.has(near[1]), false, "a marked job beyond its distance is not counted as an opening");
  // Without a report, the saved counts by arrangement give the same answer.
  s.miniMap.byWork = new Map([["Hybrid", { cities: new Map([[keys[0], 1]]) }], ["Onsite", { cities: new Map([[keys[0], 2], [keys[1], 1], [keys[2], 1]]) }]]);
  assert.deepEqual(plain(s.circlePlaces(places, null)), plain(split));
});

test("the two rings differ in lightness and stand out from the map in every theme", () => {
  const light = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const blocks = [...html.matchAll(/(?:  :root|html\[data-theme="([\w-]+)"\]) \{\n([\s\S]*?)\n  \}/g)].filter(m => m[2].includes("--paper:"));
  assert.ok(blocks.length >= 14, String(blocks.length));
  const value = (block, name) => new RegExp(`--${name}:(#[0-9a-fA-F]{6})`).exec(block)?.[1];
  for (const [, theme = "default", block] of blocks) {
    const hybrid = value(block, "ring-hybrid") || value(blocks[0][2], "ring-hybrid"), onsite = value(block, "ring-onsite") || value(blocks[0][2], "ring-onsite");
    assert.ok(contrast(hybrid, onsite) >= 2, `${theme}: rings ${contrast(hybrid, onsite)}`);
    for (const ring of [hybrid, onsite]) assert.ok(contrast(ring, value(block, "paper")) >= 3, `${theme}: ${ring} ${contrast(ring, value(block, "paper"))}`);
  }
});

test("both sliders have their own name, in Configuration and on the map", () => {
  for (const id of ["home", "hiringPin"]) for (const name of ["Hybrid", "Onsite"]) assert.match(html, new RegExp(`id="${id}${name}"[^>]*aria-label="${name} distance"`));
});

test("onsite is a solid ring and hybrid a dashed one drawn over it, as beside their sliders", () => {
  const drawing = html.slice(html.indexOf("function paintHiringMap("));
  const loop = drawing.match(/for \(const \{ key, path \} of (\[\.\.\.circles\]\.sort\(.*\))\) \{\n([\s\S]*?)\n {2}\}/);
  for (const circles of [["hybrid", "onsite"], ["onsite", "hybrid"]]) {
    const drawn = [], ctx = { setLineDash(dash) { this.dash = dash; }, stroke(key) { drawn.push([key, this.dash.length > 0]); } };
    new Function("circles", "ctx", "m", loop[0])(circles.map(key => ({ key, path: key })), ctx, { palette: {}, mini: false });
    assert.deepEqual(drawn, [["onsite", false], ["hybrid", true]], "the solid ring would hide the dashed one when both are equal");
  }
  assert.match(html, /\.pin-miles\[data-work="hybrid"\] \.pin-ring \{ border-style:dashed; \}/);
  assert.doesNotMatch(html, /\.pin-miles\[data-work="onsite"\] \.pin-ring/);
});
