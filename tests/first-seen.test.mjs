// When matches first appear: New matches today and How early you saw it.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const load = () => loadScanner(undefined, { exports: ["firstSeen", "postingAgeMinutes"], globals: { indexedDB: undefined } });
const minutesAgo = m => new Date(Date.now() - m * 60000).toISOString();
const job = (title, posted, extra = {}) => ({ company: "acme", title, location: "Remote", posted, ...extra });

test("a posting's age needs a time; a bare date or midnight gives none", () => {
  const s = load();
  const now = Date.parse("2026-12-06T15:00:00Z");
  assert.equal(s.postingAgeMinutes("2026-12-06T14:20:00Z", now), 40);
  assert.equal(s.postingAgeMinutes("2026-12-06", now), -1);
  assert.equal(s.postingAgeMinutes("2026-12-06T00:00:00.000Z", now), -1);
  assert.equal(s.postingAgeMinutes("", now), -1);
  assert.equal(s.postingAgeMinutes("2026-12-06T16:00:00Z", now), 0, "a time ahead of the clock reads as just posted");
});

test("jobs known when tracking begins are not new", () => {
  const s = load();
  const earlier = job("Program Manager", minutesAgo(600));
  s.firstSeen.seed([earlier], ["other|role|remote"]);
  assert.equal(s.firstSeen.note([earlier], true), 0);
  const fresh = job("Portfolio Lead", minutesAgo(30));
  assert.equal(s.firstSeen.note([fresh], true), 1);
  assert.equal(s.firstSeen.note([fresh], true), 0, "counted once");
  const st = s.firstSeen.stats();
  assert.equal(st.today, 1);
  assert.equal(st.earlyN, 1);
  assert.ok(Math.abs(st.early - 30) <= 1);
  assert.equal(st.days.length, 1);
});

test("a browser's first full scan is the starting point, not new matches", () => {
  const s = load();
  s.firstSeen.seed([], []);
  assert.equal(s.firstSeen.note([job("A", minutesAgo(5000))], true), 0);
  s.firstSeen.scanEnded();
  assert.equal(s.firstSeen.note([job("B", minutesAgo(20))], true), 1);
  const st = s.firstSeen.stats();
  assert.equal(st.today, 1);
  assert.ok(Math.abs(st.early - 20) <= 1);
});

test("only listed Review roles count, and dates without a time are left out of How early", () => {
  const s = load();
  s.firstSeen.seed([job("seed", "")], []);
  const listed = job("Program Director", minutesAgo(90), { titleMatch: "program director" });
  const folded = job("Data Analyst", minutesAgo(10), { titleMatch: "" });
  const dateOnly = job("PMO Lead", "2026-12-05");
  assert.equal(s.firstSeen.note([listed, folded], false), 1);
  assert.equal(s.firstSeen.note([dateOnly], true), 1);
  const st = s.firstSeen.stats(Date.now() + 60000);
  assert.equal(st.today, 2);
  assert.equal(st.earlyN, 1);
  assert.ok(Math.abs(st.early - 90) <= 2);
});

test("How early is the middle value", () => {
  const s = load();
  s.firstSeen.seed([job("seed", "")], []);
  s.firstSeen.note([job("A", minutesAgo(10)), job("B", minutesAgo(40)), job("C", minutesAgo(3000))], true);
  const st = s.firstSeen.stats();
  assert.ok(Math.abs(st.early - 40) <= 1, "one late repost does not move it far");
});

test("nothing counts before tracking begins", () => {
  const s = load();
  assert.equal(s.firstSeen.note([job("A", minutesAgo(5))], true), 0);
  assert.equal(s.firstSeen.stats().today, 0);
  assert.ok(Number.isNaN(s.firstSeen.stats().early));
});
