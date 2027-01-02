// Scan control: on or stopped, matching boards first, pace kept between scans.
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner, SCANNER_HTML } from "./scanner-sandbox.mjs";

const names = ["boardsToReadFirst", "readFirst", "keepListPlace", "matchBoards", "boardCheckedAt", "boardKey", "paceCarry", "paceSince",
  "platformQueue", "rotateRolled", "rollFrom", "toggleContinuousSearch", "writePace", "startsOnOpen", "rememberScanOn", "SCAN_ON_KEY", "CONTINUOUS_KEY"];
const load = (globals = {}) => loadScanner(SCANNER_HTML, { exports: [...names, "on: () => continuousSearch", "setOn: v => { continuousSearch = v; }"], globals: { indexedDB: undefined, ...globals } });
const src = (platform, slug) => ({ platform, slug });
const match = { main: [{}], review: [] };
const plain = v => JSON.parse(JSON.stringify(v));

test("a board that matched before goes first, and the others keep their order", () => {
  const s = load();
  const list = ["zz-a", "zz-b", "zz-c", "zz-d"].map(x => src("greenhouse", x));
  s.matchBoards.note(list[2], match);
  const first = s.boardsToReadFirst(list);
  assert.deepEqual(plain(s.readFirst(list, first).map(x => x.slug)), ["zz-c", "zz-a", "zz-b", "zz-d"]);
});

test("no board goes first until it has matched", () => {
  const s = load();
  assert.equal(s.boardsToReadFirst([src("greenhouse", "zz-a"), src("greenhouse", "smartsheet")]).size, 0);
});

test("a board read minutes ago waits; one read late in the last scan goes again", () => {
  const s = load();
  const a = src("lever", "zz-a"), b = src("lever", "zz-b");
  for (const x of [a, b]) s.matchBoards.note(x, match);
  s.boardCheckedAt.set(s.boardKey(a), Date.now() - 3 * 60000);
  s.boardCheckedAt.set(s.boardKey(b), Date.now() - 6.5 * 60000);
  assert.deepEqual(plain([...s.boardsToReadFirst([a, b])].map(x => x.slug)), ["zz-b"]);
});

test("the first boards never take more than 60% of a platform's pace, longest unread first", () => {
  const s = load();
  const list = Array.from({ length: 500 }, (_, i) => src("greenhouse", "zz-" + i));
  list.forEach((x, i) => { s.matchBoards.note(x, match); s.boardCheckedAt.set(s.boardKey(x), Date.now() - (1000 + i) * 60000); });
  s.writePace(v => { v.limits.greenhouse = { rate: 0.5, at: Date.now() }; });
  const first = [...s.boardsToReadFirst(list)];
  assert.equal(first.length, Math.floor(0.5 * 0.8 * 900 * 0.6));
  assert.equal(first[0].slug, "zz-499");
});

test("a scan stopped among the first boards keeps the full list's place", () => {
  const s = load();
  const list = ["zz-a", "zz-b", "zz-c", "zz-d"].map(x => src("greenhouse", x));
  s.rollFrom.set("greenhouse", "greenhouse|zz-c");
  s.matchBoards.note(list[0], match);
  const rotated = s.rotateRolled(list), first = s.boardsToReadFirst(rotated);
  assert.deepEqual(plain(s.readFirst(rotated, first).map(x => x.slug)), ["zz-a", "zz-c", "zz-d", "zz-b"]);
  const at = new Map([["greenhouse", list[0]]]);
  s.keepListPlace(at, rotated, first);
  assert.equal(at.get("greenhouse").slug, "zz-c");
});

test("the pace timer carries over to the next scan, not across a long stop", () => {
  const s = load();
  const now = Date.now();
  s.paceCarry.set("greenhouse", { raisedAt: now - 15 * 60000, nextStart: now - 40000 });
  s.paceCarry.set("lever", { raisedAt: now - 15 * 60000, nextStart: now - 60 * 60000 });
  assert.equal(s.paceSince("greenhouse", now), now - 15 * 60000);
  assert.equal(s.paceSince("lever", now), now);
});

test("clicking the scan button while it is on leaves it on", () => {
  const s = load();
  s.setOn(true);
  s.toggleContinuousSearch();
  assert.equal(s.on(), true);
});

const storage = (start = {}) => {
  const kept = new Map(Object.entries(start));
  return { getItem: k => kept.has(k) ? kept.get(k) : null, setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: k => { kept.delete(k); }, key: i => [...kept.keys()][i] ?? null, get length() { return kept.size; } };
};

test("a first visit waits for a click; after that it opens the way it was left", () => {
  const s = load({ localStorage: storage() });
  assert.equal(s.startsOnOpen(), false);
  s.rememberScanOn(true);
  assert.equal(s.startsOnOpen(), true);
  s.rememberScanOn(false);
  assert.equal(s.startsOnOpen(), false);
});

test("a scanner left on before this build starts on open; a saved Stop wins over an old note", () => {
  const names = load();
  assert.equal(load({ localStorage: storage({ [names.CONTINUOUS_KEY]: "1" }) }).startsOnOpen(), true);
  assert.equal(load({ localStorage: storage({ [names.CONTINUOUS_KEY]: "1", [names.SCAN_ON_KEY]: "0" }) }).startsOnOpen(), false);
});

const pausable = () => loadScanner(SCANNER_HTML, { globals: { indexedDB: undefined }, exports: ["pauseForSettings", "endSettingsPause", "settingsTouched", "stopScout", "rememberScanOn", "SCAN_ON_KEY",
  "on: () => continuousSearch", "setOn: v => { continuousSearch = v; }", "paused: () => Boolean(settingsPause)", "setRun: v => { runController = v; }", "saved: () => localStorage.getItem(SCAN_ON_KEY)"] });

test("a setting changed during a scan pauses it, and the scanner stays on", () => {
  const s = pausable();
  s.rememberScanOn(true);
  s.setOn(true);
  const run = Object.assign(new AbortController(), {});
  s.setRun(run);
  s.settingsTouched({ target: {} });
  assert.equal(s.paused(), true);
  assert.equal(run.stopRequested, true, "the running scan is asked to end");
  assert.equal(s.on(), true);
  assert.equal(s.saved(), "1", "a pause is not remembered as Stop");
});

test("a paused scan is not resumed until the settings are done and the old scan has ended", () => {
  const s = pausable();
  s.setOn(true);
  s.setRun(new AbortController());
  s.pauseForSettings();
  s.endSettingsPause();
  assert.equal(s.paused(), true, "still finishing up");
  s.setRun(null);
  s.endSettingsPause();
  assert.equal(s.paused(), false);
});

test("Stop during a pause stays stopped, and a stopped scanner is never paused", () => {
  const s = pausable();
  s.setOn(true);
  s.setRun(new AbortController());
  s.pauseForSettings();
  s.stopScout();
  assert.deepEqual([s.on(), s.paused(), s.saved()], [false, false, "0"]);
  s.setRun(null);
  s.settingsTouched({ target: {} });
  assert.deepEqual([s.on(), s.paused()], [false, false]);
});

test("distance from home does not interrupt a scan", () => {
  const s = pausable();
  s.setOn(true);
  s.setRun(new AbortController());
  s.settingsTouched({ target: { closest: selector => selector.includes("#homeField") } });
  assert.equal(s.paused(), false);
});
