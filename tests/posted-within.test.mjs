// Posted within reaches back 90 days, and everything the scanner remembers about jobs lasts at
// least that long, so a job inside the window is never treated as new a second time.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadScanner, SCANNER_HTML } from "./scanner-sandbox.mjs";

test("Posted within steps about 1.5 to 2 times each, from 1 hour to 90 days", () => {
  const html = fs.readFileSync(SCANNER_HTML, "utf8");
  const select = html.match(/<select id="ageDays"[^>]*>([\s\S]*?)<\/select>/)[1];
  const values = [...select.matchAll(/<option value="([\d.]+)"/g)].map(m => Number(m[1]));
  const hours = values.filter(v => v < 1).map(v => Math.round(v * 24));
  assert.deepEqual(hours, [1, 2, 4, 8, 12, 18]);
  assert.deepEqual(values.filter(v => v >= 1), [1, 2, 3, 7, 14, 30, 60, 90]);
  const s = loadScanner(undefined, { exports: ["POSTED_WITHIN_MAX_DAYS"] });
  assert.equal(Math.max(...values), s.POSTED_WITHIN_MAX_DAYS);
});

test("a saved choice no longer listed opens as the next longer one", () => {
  const html = fs.readFileSync(SCANNER_HTML, "utf8");
  const select = html.match(/<select id="ageDays"[^>]*>([\s\S]*?)<\/select>/)[1];
  const el = { options: [...select.matchAll(/<option value="([\d.]+)"/g)].map(m => ({ value: m[1] })) };
  const s = loadScanner(undefined, { exports: ["postedWithinOption"] });
  assert.equal(s.postedWithinOption(el, "0.125"), "0.1666667"); // 3 hours -> 4 hours
  assert.equal(s.postedWithinOption(el, "45"), "60");
  assert.equal(s.postedWithinOption(el, "75"), "90");
  assert.equal(s.postedWithinOption(el, "120"), "90");
  assert.equal(s.postedWithinOption(el, "1"), "1");
  assert.equal(s.postedWithinOption(el, "0.0416667"), "0.0416667");
});

test("match history, first seen, kept descriptions, held, cleared and Hidden marks cover the longest window", () => {
  const names = ["POSTED_WITHIN_MAX_DAYS", "MAIN_HISTORY_DAYS", "FIRST_SEEN_DAYS", "DETAIL_KEEP_DAYS", "HELD_MAX_DAYS", "CLEARED_KEEP_DAYS", "HIDDEN_KEEP_DAYS"];
  const s = loadScanner(undefined, { exports: names });
  for (const name of names.slice(1)) assert.ok(s[name] >= s.POSTED_WITHIN_MAX_DAYS, `${name} = ${s[name]}`);
});

test("date-only postings display the same age used by the 90-day window", () => {
  class ScanDate extends Date {
    static now() { return Date.parse("2026-12-13T12:00:00Z"); }
  }
  const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
    exports: ["formatAge", "resultIsFresh"],
    globals: { Date: ScanDate }
  });
  assert.equal(s.resultIsFresh({ posted: "2026-09-14" }, 90), true);
  assert.equal(s.formatAge("2026-09-14"), "90d");
  assert.equal(s.resultIsFresh({ posted: "2026-09-13" }, 90), false);
  assert.equal(s.resultIsFresh({ posted: "2026-09-14T12:00:00Z" }, 90), true);
  assert.equal(s.resultIsFresh({ posted: "2026-09-14T11:59:59Z" }, 90), false);
});

test("a previous feed date cannot keep a saved employer posting past the cutoff", () => {
  const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
    exports: ["baseJob", "boardChecks", "restoreFoundJobs", "state", "visibleCandidates"]
  });
  const makeJob = (id, days) => ({
    ...s.baseJob("EnCharge AI", "Technical Program Manager", "greenhouse",
      `https://job-boards.greenhouse.io/enchargeai36/jobs/${id}`, "US Remote",
      new Date(Date.now() - days * 86400000).toISOString(), "", null, "remote"),
    rediscoveredAt: new Date().toISOString()
  });
  const expired = makeJob(4376670009, 116);
  const recent = makeJob(4376670010, 29);
  const saved = { main: [expired, recent], review: [], held: [expired] };
  s.boardChecks.get = () => JSON.stringify(saved);
  s.restoreFoundJobs();
  assert.deepEqual(Array.from(s.state.main, job => job.url), [recent.url]);
  assert.equal(s.state.heldCandidates.length, 0);
  s.state.previousCandidates = { main: [expired], review: [] };
  assert.deepEqual(Array.from(s.visibleCandidates(undefined, 90).main, job => job.url), [recent.url]);
  assert.equal(s.visibleCandidates(undefined, 14).main.length, 0);
});

test("a saved job without its board gets it back from its address, and leaves when no board in the search is its own", () => {
  const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, { exports: ["baseJob", "withBoardNames"] });
  const job = (source, company, url, extra = {}) => ({ ...s.baseJob(company, "Program Manager", source, url, "Remote", "", "", null, "remote"), ...extra });
  const kept = s.withBoardNames([
    job("greenhouse", "Acme Inc", "https://job-boards.greenhouse.io/acme/jobs/1"), job("lever", "x", "https://jobs.lever.co/betaco/2"),
    job("workable", "Gamma", "https://apply.workable.com/j/3"), job("lever", "gone", "https://jobs.lever.co/gone/4"),
    job("lever", "kept", "https://jobs.lever.co/kept/5", { boardSlug: "kept" }), job("jobicy", "feed", "https://jobicy.com/jobs/6")
  ], [{ platform: "greenhouse", slug: "acme" }, { platform: "lever", slug: "BetaCo" }, { platform: "workable", slug: "gamma" }]);
  assert.equal(kept.map(job => `${job.source}|${job.boardSlug || ""}`).join(), "greenhouse|acme,lever|BetaCo,workable|gamma,lever|kept,jobicy|");
});
