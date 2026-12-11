// Posted within reaches back 90 days, and everything the scanner remembers about jobs lasts at
// least that long, so a job inside the window is never treated as new a second time.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadScanner, SCANNER_HTML } from "./scanner-sandbox.mjs";

test("Posted within offers 45, 60, 75 and 90 days, and 90 is the longest", () => {
  const html = fs.readFileSync(SCANNER_HTML, "utf8");
  const select = html.match(/<select id="ageDays"[^>]*>([\s\S]*?)<\/select>/)[1];
  const values = [...select.matchAll(/<option value="([\d.]+)"/g)].map(m => Number(m[1]));
  for (const days of [45, 60, 75, 90]) assert.ok(values.includes(days), `${days} days offered`);
  const s = loadScanner(undefined, { exports: ["POSTED_WITHIN_MAX_DAYS"] });
  assert.equal(Math.max(...values), s.POSTED_WITHIN_MAX_DAYS);
});

test("match history, first seen, kept descriptions, held, cleared and Done marks cover the longest window", () => {
  const names = ["POSTED_WITHIN_MAX_DAYS", "MAIN_HISTORY_DAYS", "FIRST_SEEN_DAYS", "DETAIL_KEEP_DAYS", "HELD_MAX_DAYS", "CLEARED_KEEP_DAYS", "DONE_KEEP_DAYS"];
  const s = loadScanner(undefined, { exports: names });
  for (const name of names.slice(1)) assert.ok(s[name] >= s.POSTED_WITHIN_MAX_DAYS, `${name} = ${s[name]}`);
  assert.ok(s.DONE_KEEP_DAYS > s.POSTED_WITHIN_MAX_DAYS);
});
