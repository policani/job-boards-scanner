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

test("match history, first seen, kept descriptions, held, cleared and Done marks cover the longest window", () => {
  const names = ["POSTED_WITHIN_MAX_DAYS", "MAIN_HISTORY_DAYS", "FIRST_SEEN_DAYS", "DETAIL_KEEP_DAYS", "HELD_MAX_DAYS", "CLEARED_KEEP_DAYS", "DONE_KEEP_DAYS"];
  const s = loadScanner(undefined, { exports: names });
  for (const name of names.slice(1)) assert.ok(s[name] >= s.POSTED_WITHIN_MAX_DAYS, `${name} = ${s[name]}`);
  assert.ok(s.DONE_KEEP_DAYS > s.POSTED_WITHIN_MAX_DAYS);
});
