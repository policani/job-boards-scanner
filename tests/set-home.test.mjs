// Setting home: a draft pin until Save (Requirements 2027-01-01, C3), and maps that open on Cities (C2).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadScanner, SCANNER_HTML } from "./scanner-sandbox.mjs";

const html = readFileSync(SCANNER_HTML, "utf8");
const fields = {}; // the page starts with inert stand-ins, then reads the fields here
let ready = false;
const inert = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => "" : k === Symbol.iterator ? function* () { yield inert; yield inert; } : k === "then" ? undefined : k === "length" ? 0 : inert,
  apply: () => inert, construct: () => inert, set: () => true, has: () => true
});
function field(id) {
  return fields[id] ??= new Proxy({ value: "", textContent: "", hidden: false, disabled: false, checked: true },
    { get: (o, k) => k in o ? o[k] : inert });
}
const document = new Proxy({}, { set: () => true, get: (_, k) => k === "getElementById" ? id => ready ? field(id) : inert : inert });
const s = loadScanner(undefined, { globals: { document }, exports: ["syncHome", "homeLimit", "withinReach", "hiringLocation", "hiringCities",
  "hiringMap", "homeMap", "startHome", "draftHome", "saveHome", "cancelHome", "shownPin", "showDraft", "updateHiringLayer"] });
ready = true;
s.hiringLocation("Seattle, WA");
const at = name => s.hiringCities.get("us/wa/" + name);
const near = () => s.withinReach({ main: [{ id: 1, remote: "onsite", location: "Seattle, WA" }, { id: 2, remote: "onsite", location: "Spokane, WA" }], review: [] }).main.map(job => job.id);
function open(home) {
  field("countryPreset").value = "United States";
  field("hiringNation").value = "all";
  field("homePlace").value = home ? JSON.stringify({ x: at(home).x, y: at(home).y, region: "us/wa", city: home, exact: true }) : "";
  field("hybridDistance").value = field("onsiteDistance").value = "20";
  s.updateHiringLayer("city");
  s.cancelHome();
  s.syncHome();
}
const button = prefix => [field(prefix + "Set").textContent, field(prefix + "Set").disabled, field(prefix + "Cancel").hidden];
const saved = () => JSON.parse(field("homePlace").value || "null")?.city;

for (const [where, prefix] of [["homeMap", "home"], ["hiringMap", "hiringPin"]]) {
  test(where + ": one button goes from Set home to Save, and nothing is saved before that", () => {
    const map = s[where];
    open("");
    assert.deepEqual(button(prefix), ["Set home", false, true]);
    s.startHome(map);
    assert.deepEqual(button(prefix), ["Select a spot on the map", true, false]);
    s.draftHome(map, at("Seattle").x, at("Seattle").y);
    assert.deepEqual(button(prefix), ["Save", false, false]);
    assert.equal(saved(), undefined);
    assert.equal(s.homeLimit(), null);
    s.draftHome(map, 0, 0, { key: "us/wa/Spokane", typed: true });
    assert.equal(s.shownPin(map).city, "Spokane", "the draft can be replaced");
    s.saveHome();
    assert.equal(saved(), "Spokane");
    assert.deepEqual(near(), [2]);
    assert.deepEqual(button(prefix), ["Move home", false, true]);
  });

  test(where + ": Cancel restores the saved home, and the lists never see the draft", () => {
    const map = s[where];
    open("Seattle");
    const before = field("homePlace").value;
    for (const spot of [null, "Spokane"]) {
      s.startHome(map);
      if (spot) s.draftHome(map, at(spot).x, at(spot).y);
      assert.deepEqual(near(), [1]);
      s.cancelHome();
      assert.equal(field("homePlace").value, before);
      assert.equal(s.shownPin(map).city, "Seattle");
      assert.deepEqual(button(prefix), ["Move home", false, true]);
    }
  });
}

test("a draft shows only on the map where it is being set", () => {
  open("Seattle");
  s.startHome(s.homeMap);
  s.draftHome(s.homeMap, at("Spokane").x, at("Spokane").y);
  assert.equal(s.shownPin(s.homeMap).city, "Spokane");
  assert.equal(s.shownPin(s.hiringMap).city, "Seattle");
  assert.deepEqual(button("hiringPin"), ["Move home", false, true]);
  s.cancelHome();
});

test("a spot outside the country is refused and the last one kept", () => {
  open("Seattle");
  const abroad = [...s.hiringCities.values()].find(place => place.region === "ca/bc");
  s.startHome(s.homeMap);
  s.draftHome(s.homeMap, abroad.x, abroad.y);
  assert.deepEqual(button("home"), ["Select a spot on the map", true, false]);
  assert.match(field("homeNote").textContent, /country you search/);
  s.draftHome(s.homeMap, at("Spokane").x, at("Spokane").y);
  s.draftHome(s.homeMap, abroad.x, abroad.y);
  assert.equal(s.shownPin(s.homeMap).city, "Spokane");
  s.draftHome(s.homeMap, abroad.x, abroad.y, { back: null });
  assert.equal(s.shownPin(s.homeMap).city, "Seattle", "a saved pin dragged abroad goes back");
  assert.deepEqual(button("home"), ["Move home", false, true]);
});

test("another country or another saved home ends a draft", () => {
  for (const change of [() => { field("countryPreset").value = "Canada"; }, () => { field("homePlace").value = ""; }]) {
    open("Seattle");
    s.draftHome(s.homeMap, at("Spokane").x, at("Spokane").y);
    change();
    s.syncHome();
    assert.equal(field("homeCancel").hidden, true);
  }
});

test("leaving Cities ends a draft on the map", () => {
  open("Seattle");
  s.draftHome(s.hiringMap, at("Spokane").x, at("Spokane").y);
  s.updateHiringLayer("region");
  assert.equal(field("hiringPinCancel").hidden, true);
  s.updateHiringLayer("city");
  assert.equal(s.shownPin(s.hiringMap).city, "Seattle");
});

test("a new spot zooms in from far out and never out", () => {
  open("");
  const map = Object.assign(s.hiringMap, { width: 900, height: 600, x: at("Spokane").x, y: at("Spokane").y, visible: [] });
  for (const typed of [false, true]) {
    Object.assign(map, { zoom: 50, x: at("Spokane").x, y: at("Spokane").y });
    s.draftHome(map, at("Seattle").x, at("Seattle").y, { typed });
    assert.equal(map.zoom, 50);
    assert.equal(Math.abs(map.x - at("Seattle").x) < .5, typed, "only a place from the search box moves the map");
    Object.assign(map, { zoom: .0005 });
    s.draftHome(map, at("Seattle").x, at("Seattle").y, { typed });
    assert.ok(map.zoom > .0005);
  }
  s.cancelHome();
});

test("maps open on Cities, and the map page has no instructions for setting home", () => {
  for (const name of ["hiringMap", "homeMap"]) assert.equal(s[name].layer, "city");
  assert.match(html, /id="hiringStates" aria-pressed="false"/);
  assert.match(html, /id="hiringCityLayer" aria-pressed="true"/);
  assert.doesNotMatch(html, /home-help|Drop a pin|Move pin/);
});
