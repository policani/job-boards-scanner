// Full-pass records and the Analytics durations. Run with: node --test "tests/*.test.mjs"
// The job-details store needs a browser's IndexedDB; without one it reads nothing and keeps nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

// No IndexedDB here: the stores keep records in memory only, as in a browser that refuses storage.
const load = () => loadScanner(undefined, { exports: ["notePassStarts", "notePassEnds", "boardChecks", "spanText", "jobDetails"], globals: { indexedDB: undefined } });
const src = (platform, slug) => ({ platform, slug });

test("a pass that finishes in the scan it started records its length", () => {
  const s = load();
  const sources = [src("greenhouse", "a"), src("greenhouse", "b"), src("lever", "c")];
  s.notePassStarts(sources, new Set());
  const started = s.boardChecks.get("passes").greenhouse.start;
  assert.ok(started > 0);
  s.notePassEnds(sources, [], new Map());
  const pass = s.boardChecks.get("passes").greenhouse;
  assert.equal(pass.start, undefined);
  assert.ok(pass.ended >= started && pass.took >= 0);
});

test("a platform carried to the next scan keeps its pass open, with its first start", () => {
  const s = load();
  const sources = [src("smartrecruiters", "a"), src("greenhouse", "b")];
  s.notePassStarts(sources, new Set());
  const first = s.boardChecks.get("passes").smartrecruiters.start;
  s.notePassEnds(sources, [{ platform: "smartrecruiters", count: 5 }], new Map());
  assert.equal(s.boardChecks.get("passes").smartrecruiters.start, first);
  assert.ok(s.boardChecks.get("passes").greenhouse.ended);
  s.notePassStarts(sources, new Set(["smartrecruiters"]));
  assert.equal(s.boardChecks.get("passes").smartrecruiters.start, first, "the next scan does not restart it");
});

test("a pass begun before records existed has no known length", () => {
  const s = load();
  const sources = [src("workable", "a")];
  s.notePassStarts(sources, new Set(["workable"]));
  s.notePassEnds(sources, [], new Map());
  assert.equal(s.boardChecks.get("passes").workable.took, null);
});

test("a platform skipped after refusals does not finish its pass", () => {
  const s = load();
  const sources = [src("rippling", "a")];
  s.notePassStarts(sources, new Set());
  s.notePassEnds(sources, [], new Map([["rippling", { gaveUp: true }]]));
  assert.ok(s.boardChecks.get("passes").rippling.start);
  assert.equal(s.boardChecks.get("passes").rippling.ended, undefined);
});

test("job feeds have no passes", () => {
  const s = load();
  s.notePassStarts([src("remotive", "remote-keyword-discovery")], new Set());
  assert.equal(s.boardChecks.get("passes").remotive, undefined);
});

test("durations read in minutes, hours or days", () => {
  const { spanText } = load();
  assert.equal(spanText(20 * 1000), "1 min");
  assert.equal(spanText(42 * 60000), "42 min");
  assert.equal(spanText(65 * 60000), "1 h 5 min");
  assert.equal(spanText(3 * 3600000), "3 h");
  assert.equal(spanText(3 * 86400000), "3 days");
});

test("without IndexedDB the job-details store reads and keeps nothing", async () => {
  const { jobDetails } = load();
  const kept = await jobDetails.board("greenhouse", "acme");
  kept.set("1", "2026-12-06", { body: "text" });
  await kept.close(new Set(["1"]));
  assert.equal(await kept.get("1", "2026-12-06"), null);
  assert.equal(await jobDetails.count(), null);
});
