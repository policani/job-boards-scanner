// Search tiles: your own work (Waiting for you, Posted in the last day, New matches today, Done
// today, Keeping up, Time to Done), from userWorkFigures.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const load = () => loadScanner(undefined, { exports: ["userWorkFigures"], globals: { indexedDB: undefined } });
const HOUR = 3600000, DAY = 24 * HOUR;
// Noon today, so "an hour ago" stays on the same calendar day.
const noon = new Date().setHours(12, 0, 0, 0);
const daysAgo = (n, hour = 12) => { const d = new Date(noon); d.setDate(d.getDate() - n); d.setHours(hour, 0, 0, 0); return d.getTime(); };

test("waiting splits Main and Review, and counts postings from the last day", () => {
  const s = load();
  const recent = new Date(Date.now() - 2 * HOUR).toISOString();
  const old = new Date(Date.now() - 5 * DAY).toISOString();
  const u = s.userWorkFigures({ waiting: [{ main: true, posted: recent }, { main: false, posted: old }, { main: false, posted: "" }], now: noon });
  assert.equal(u.waiting, 3);
  assert.equal(u.waitingMain, 1);
  assert.equal(u.waitingReview, 2);
  assert.equal(u.fresh, 1, "a job with no posting date is not counted as posted in the last day");
});

test("new matches and Done marks count by calendar day; known jobs (kind 0) are not new", () => {
  const s = load();
  const found = {
    a: [noon - HOUR, 30, 1], b: [noon - 2 * HOUR, -1, 2], c: [daysAgo(1), 60, 1],
    d: [daysAgo(8), 60, 1], known: [noon - HOUR, -1, 0],
  };
  const done = [["a", noon - 30 * 60000], ["c", daysAgo(1, 14)], ["x", daysAgo(3)]];
  const u = s.userWorkFigures({ found, done, now: noon });
  assert.equal(u.newToday, 2);
  assert.equal(u.newYesterday, 1);
  assert.equal(u.newWeek, 3, "8 days ago is outside today and the 6 days before it");
  assert.equal(u.doneToday, 1);
  assert.equal(u.doneWeek, 3);
  assert.equal(u.keepDone, 3);
  assert.equal(u.keepNew, 3);
  assert.equal(Math.round(u.keep), 100);
});

test("Time to Done measures from when the scanner found the job, only for jobs it found as new", () => {
  const s = load();
  const found = { a: [noon - 3 * HOUR, 10, 1], b: [daysAgo(2), 10, 2], known: [daysAgo(1), -1, 0] };
  const done = [["a", noon - HOUR], ["b", noon - 2 * HOUR], ["known", noon - HOUR], ["unseen", noon - HOUR]];
  const u = s.userWorkFigures({ found, done, now: noon });
  assert.equal(u.actN, 2);
  assert.equal(u.actWithinDay, 1);
  // Middle of 2 h and (2 days - 2 h) is their average: 1 day.
  assert.equal(u.act, (2 * HOUR + (2 * DAY - 2 * HOUR)) / 2);
});

test("with nothing found, Keeping up and Time to Done have no value", () => {
  const s = load();
  const u = s.userWorkFigures({ now: noon });
  assert.ok(Number.isNaN(u.keep));
  assert.ok(Number.isNaN(u.act));
  assert.equal(u.lines.new.length, 0);
  assert.equal(u.lines.wait.length, 1, "today's waiting count is always a point");
});

test("daily lines start on the first day with data and skip days with no saved count", () => {
  const s = load();
  const found = { a: [daysAgo(4), 10, 1], b: [noon - HOUR, 10, 1] };
  const days = { [new Date(daysAgo(3)).setHours(0, 0, 0, 0)]: [7, 2] };
  const u = s.userWorkFigures({ found, days, waiting: [{ main: true, posted: "" }], now: noon });
  assert.equal(u.lines.new.length, 5, "4 days ago through today, zeros in between");
  assert.deepEqual(Array.from(u.lines.new, p => p[1]), [1, 0, 0, 0, 1]);
  assert.deepEqual(Array.from(u.lines.wait, p => p[1]), [7, 1], "the saved day, then today");
});
