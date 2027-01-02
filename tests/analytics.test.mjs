// Analytics (2026-12-11 redesign): Your pace, Title matches you lost, Near misses, Matches per
// 10,000 postings and the list-entry memory. Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const load = () => loadScanner(undefined, {
  exports: ["paceSeries", "lostTitleMatches", "nearMisses", "platformYield", "termMemory", "TERM_QUIET_DAYS"],
  globals: { indexedDB: undefined },
});
// The scanner runs in its own realm: copy its arrays before comparing them.
const plain = v => JSON.parse(JSON.stringify(v));
const DAY = 24 * 60 * 60 * 1000;
const noon = new Date(2026, 11, 11, 12).getTime();
const day = back => { const d = new Date(noon); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - back); return d.getTime(); };

test("Your pace: one entry per day, oldest first, today last; days before the first record are empty", () => {
  const { paceSeries } = load();
  const series = paceSeries([[day(2), 4], [day(1), 0], [day(0), 3]], [[day(1), 2], [day(0), 5]], 14, noon);
  assert.equal(series.days.length, 14);
  assert.equal(series.days[13].day, day(0));
  assert.ok(series.days[13].today);
  assert.equal(series.days[0].made, null, "no record that far back");
  assert.equal(series.days[11].made, 4);
  assert.equal(series.days[12].made, 0, "a recorded zero stays a zero");
  assert.equal(series.days[11].done, null);
  assert.deepEqual([series.made, series.done, series.max, series.any], [7, 7, 5, 1 > 0]);
});

test("Your pace: 30 days, and nothing recorded at all", () => {
  const { paceSeries } = load();
  assert.equal(paceSeries([], [], 30, noon).days.length, 30);
  assert.equal(paceSeries([], [], 14, noon).any, false);
});

test("Title matches you lost: only title matches a later check set aside, grouped, with the entries that did it", () => {
  const { lostTitleMatches } = load();
  const q = (stop, reason, titleMatch = "title") => ({ stop, reason, titleMatch });
  const lost = lostTitleMatches([
    q("place", "outside the selected states"), q("place", "work arrangement or metro mismatch"), q("place", "outside the selected states"),
    q("pay", "posted salary range is below the selected minimum"), q("pay", "salary range required"),
    q("hard", "title exclude: intern"), q("hard", "title exclude: intern"), q("hard", "title exclude: associate"),
    q("hard", "employer exclude: Acme"), q("hard", "body exclude: clearance"), q("travel", "more travel than your Travel limit"),
    q("type", "employment type: corp to corp"),
    q("score", "below the Review queue score"), q("place", "outside the selected states", ""),
  ]);
  const by = Object.fromEntries(lost.map(g => [g.label, g]));
  assert.equal(lost[0].label, "Title exclusion");
  assert.deepEqual(plain(by["Title exclusion"].terms), [["intern", 2], ["associate", 1]]);
  assert.equal(by["Location outside your area"].n, 2, "postings without a title match are left out");
  assert.equal(by["Work arrangement or location"].n, 1);
  assert.equal(by["Salary below your minimum"].n, 1);
  assert.equal(by["No salary range posted"].n, 1);
  assert.deepEqual(plain(by["Employer exclusion"].terms), [["Acme", 1]]);
  assert.deepEqual(plain(by["Description exclusion"].terms), [["clearance", 1]]);
  assert.equal(by["More travel than your limit"].n, 1);
  assert.deepEqual(plain(by["Employment type"].terms), [["corp to corp", 1]]);
  assert.equal(lost.reduce((n, g) => n + g.n, 0), 12, "jobs that only scored too low are not counted");
});

test("Near misses: Review jobs within 5 points of Main, closest first, with what they missed", () => {
  const { nearMisses } = load();
  const parts = (extra = {}) => ({ main: 75, title: { got: "title", miss: 0 }, level: { words: [], miss: 10 }, evidence: { n: 1, of: 3, miss: 10 }, pay: null, tools: null, ...extra });
  const job = (title, score, p = parts()) => ({ title, score, parts: p });
  const near = nearMisses([
    job("A", 74), job("B", 70), job("C", 69), job("D", 76),
    job("E", 72, parts({ title: { got: "", miss: 5 }, level: { words: ["senior"], miss: 0 }, evidence: { n: 3, of: 3, miss: 0 } })),
  ], 75);
  assert.deepEqual(plain(near.map(x => x.job.title)), ["A", "E", "B"]);
  assert.deepEqual(plain(near[0].missed), ["no seniority word", "1 of 3 evidence phrases"]);
  assert.deepEqual(plain(near[1].missed), ["title not in Job titles"]);
  assert.equal(near[2].short, 5);
});

test("Matches per 10,000 postings: by platform, from boards that answered, small samples left out", () => {
  const { platformYield } = load();
  const runs = [
    { source: "ashby/a", status: "ok", fetched: 2000, main: 1, review: 1 },
    { source: "greenhouse/b", status: "ok", fetched: 9000, main: 2, review: 0 },
    { source: "greenhouse/c", status: "ok", fetched: 1000, main: 0, review: 1 },
    { source: "lever/d", status: "ok", fetched: 200, main: 1, review: 0 },
    { source: "workday/e", status: "unavailable", error: "HTTP 404" },
  ];
  const rows = platformYield(runs);
  assert.deepEqual(plain(rows.map(r => r.platform)), ["ashby", "greenhouse"]);
  assert.equal(rows[0].rate, 10);
  assert.equal(Math.round(rows[1].rate * 10) / 10, 3);
  assert.equal(platformYield(runs, 1).length, 3);
});

test("List entries remember their last match, ignoring case", () => {
  const { termMemory, TERM_QUIET_DAYS } = load();
  assert.equal(TERM_QUIET_DAYS, 14);
  termMemory.start(noon - 20 * DAY);
  termMemory.note("titleStrong", ["Program Manager"], noon - 3 * DAY);
  assert.equal(termMemory.lastHit("titleStrong", "program manager"), noon - 3 * DAY);
  assert.equal(termMemory.lastHit("titleStrong", "Portfolio"), undefined);
  termMemory.note("titleStrong", ["program manager"], noon - 3 * DAY + 60000);
  assert.equal(termMemory.lastHit("titleStrong", "Program Manager"), noon - 3 * DAY, "written at most once an hour");
  termMemory.start(noon);
  assert.equal(termMemory.since(), noon - 20 * DAY, "the first start is kept");
});
