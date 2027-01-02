// Configuration layout (2027-01-01): field order in Location & work, the extra-pay minimum behind
// Advanced, and the removed scan hours and connection limit.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(process.env.SCANNER_FILE || new URL("../job-boards-scanner.html", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const at = text => {
  const i = html.indexOf(text);
  assert.ok(i > 0, `missing: ${text}`);
  return i;
};

test("Location & work runs Country, States, Work arrangement, Employment type, Distance from home", () => {
  const order = ['id="nationToggle"', 'id="regionField"', 'id="locRemote"', 'id="hireEmployee"', 'id="homeField"', 'id="timingFields"'].map(at);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test("Hard stops holds only exclusion lists", () => {
  const stops = html.slice(at('id="secStops"'), at('id="secWhere"'));
  assert.doesNotMatch(stops, /type="checkbox"/);
  for (const id of ["titleExclude", "bodyExclude", "employerExclude"]) assert.ok(stops.includes(`id="${id}"`), id);
});

test("Work arrangement and Employment type share a row with Distance from home", () => {
  const row = html.slice(at('id="workHome"'), at('id="timingFields"'));
  for (const id of ["locRemote", "locHybrid", "locOnsite", "hireEmployee", "hireCorp", "homeCity", "homeHybrid", "homeOnsite", "homeCanvas"]) assert.ok(row.includes(`id="${id}"`), id);
});

test("the lower minimum with extra pay sits under Advanced, closed by default", () => {
  const start = at('id="payAdvanced"');
  const tag = html.slice(html.lastIndexOf("<", start), html.indexOf(">", start));
  assert.doesNotMatch(tag, /\bopen\b/);
  const body = html.slice(start, html.indexOf("</details>", start));
  for (const id of ["compFloorExtra", "extraEquity", "extraBonus"]) assert.ok(body.includes(`id="${id}"`), id);
  assert.ok(!body.includes('id="requireSalaryRange"'));
});

test("scan hours and the connection limit are no longer settings", () => {
  for (const gone of ["scanFrom", "scanUntil", "scanHoursLimit", "inScanHours", "secScanning", 'id="connections"', "Continuous Scan hours", "Maximum parallel connections"])
    assert.ok(!html.includes(gone), gone);
  assert.match(html, /const SOURCE_CONCURRENCY = 32;/);
  assert.match(html, /const workerCount = Math\.min\(SOURCE_CONCURRENCY, sources\.length\);/);
});
