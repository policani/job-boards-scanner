// A late discovery can enter the window without acquiring a new posting date.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const DAY = 86400000;
const load = () => loadScanner(undefined, { exports: ["boardArrivals", "publishedLate", "newlyPublished", "jobDate", "withArrival", "resultIsFresh", "setNewWindow"] });

test("a board's first check only learns its jobs; a job that appears later arrives then", () => {
  const s = load();
  const t0 = Date.UTC(2026, 11, 1, 12);
  const first = s.boardArrivals.update(null, ["a", "b"], t0);
  assert.equal(first.arrivals.size, 0);
  const second = s.boardArrivals.update(first.rec, ["a", "b", "c"], t0 + 3600000);
  assert.deepEqual([...second.arrivals.keys()], ["c"]);
  assert.equal(second.arrivals.get("c"), new Date(t0 + 3600000).toISOString());
  // The next check keeps c's first appearance, not the new check time.
  const third = s.boardArrivals.update(second.rec, ["a", "b", "c"], t0 + 5 * 3600000);
  assert.equal(third.arrivals.get("c"), new Date(t0 + 3600000).toISOString());
});

test("an empty list changes nothing, and a job that drops off briefly is not new again", () => {
  const s = load();
  const t0 = Date.UTC(2026, 11, 1, 12);
  const first = s.boardArrivals.update(null, ["a", "b"], t0);
  assert.equal(s.boardArrivals.update(first.rec, [], t0 + DAY).rec, first.rec);
  const gone = s.boardArrivals.update(first.rec, ["a"], t0 + DAY);
  const back = s.boardArrivals.update(gone.rec, ["a", "b"], t0 + 2 * DAY);
  assert.equal(back.arrivals.size, 0);
  // No baseline from an empty first list: the next real list is the baseline.
  assert.equal(s.boardArrivals.update(null, [], t0).rec, null);
});

test("published late only when the board date is more than a day before the first appearance", () => {
  const s = load();
  const now = new Date().toISOString();
  const tenDaysAgo = new Date(Date.now() - 10 * DAY).toISOString();
  const fiveHoursAgo = new Date(Date.now() - 5 * 3600000).toISOString();
  assert.equal(s.publishedLate({ posted: tenDaysAgo, arrivedAt: now }), true);
  assert.equal(s.publishedLate({ posted: fiveHoursAgo, arrivedAt: now }), false);
  assert.equal(s.publishedLate({ posted: tenDaysAgo }), false);
  // withArrival records the first appearance only for a job published late.
  assert.equal(s.withArrival({ posted: fiveHoursAgo }, now).arrivedAt, undefined);
  assert.equal(s.withArrival({ posted: tenDaysAgo }, now).arrivedAt, now);
  assert.equal(s.jobDate({ posted: tenDaysAgo, arrivedAt: now }), tenDaysAgo);
  assert.equal(s.jobDate({ posted: fiveHoursAgo }), fiveHoursAgo);
});

test("New keeps a late job for its window after it appears, even outside Posted within", () => {
  const s = load();
  const late = { posted: new Date(Date.now() - 40 * DAY).toISOString(), arrivedAt: new Date(Date.now() - 10 * 3600000).toISOString() };
  s.setNewWindow(24);
  assert.equal(s.newlyPublished(late), true);
  assert.equal(s.resultIsFresh(late, 1), true);
  s.setNewWindow(8);
  assert.equal(s.newlyPublished(late), false);
  assert.equal(s.resultIsFresh(late, 1), false);
  assert.equal(s.resultIsFresh(late, 60), true);
  s.setNewWindow(0);
  assert.equal(s.newlyPublished(late), false);
});

test("only the board's posting date can earn a New badge", () => {
  const s = loadScanner(undefined, { exports: ["isNewJob", "newlyPublished", "jobAgeCell", "setNewWindow"] });
  const hoursAgo = h => new Date(Date.now() - h * 3600000).toISOString();
  s.setNewWindow(24);
  assert.equal(s.isNewJob({ posted: hoursAgo(1) }), true);
  assert.equal(s.isNewJob({ posted: hoursAgo(30) }), false);
  for (const days of [15, 30, 40]) {
    const job = { posted: hoursAgo(days * 24 - 1), arrivedAt: hoursAgo(3) };
    assert.equal(s.isNewJob(job), false);
    assert.equal(s.newlyPublished(job), true);
    assert.match(s.jobAgeCell(job), new RegExp(`${days}d.*Newly seen`));
    assert.doesNotMatch(s.jobAgeCell(job), /tag-new\b/);
  }
  assert.equal(s.isNewJob({ posted: hoursAgo(-1) }), false);
  assert.equal(s.isNewJob({ posted: "" }), false);
  assert.equal(s.isNewJob({ source: "greenhouse", posted: hoursAgo(1) }), false);
  assert.equal(s.isNewJob({ source: "greenhouse", posted: hoursAgo(1), postedDateBasis: "updated" }), false);
  assert.equal(s.isNewJob({ source: "greenhouse", posted: hoursAgo(1), postedDateBasis: "published" }), true);
  s.setNewWindow(12);
  assert.equal(s.isNewJob({ posted: hoursAgo(13) }), false);
  s.setNewWindow(0);
  assert.equal(s.isNewJob({ posted: hoursAgo(1) }), false);
});
