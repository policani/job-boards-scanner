// A job appears only when its title matches one of your Job titles. Every title earns the same points.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadScanner } from "./scanner-sandbox.mjs";

const { analyzeJob, baseJob, SCORE_DEFAULTS, UI_STRINGS } = loadScanner(undefined, { exports: ["analyzeJob", "baseJob", "SCORE_DEFAULTS", "UI_STRINGS"] });
const stats = () => new Proxy({}, { get: () => 0, set: () => true });
const criteria = {
  titleStrong: ["Store Manager", "Shift Supervisor"], seniorityTerms: ["Senior"],
  bodyEvidence: ["inventory", "staff scheduling", "cash handling"], toolTerms: ["Excel", "Square", "Toast", "Clover"],
  titleExclude: [], bodyExclude: [], employerExclude: []
};
const pay = { low: 90000, high: 100000, display: "$90,000 - $100,000", currency: "USD", from: "field" };
const settings = { ...SCORE_DEFAULTS, compFloor: 80000, locationCountry: "United States", locationTypes: { remote: true } };
const body = "Own inventory, staff scheduling and cash handling with Excel, Square, Toast and Clover.";
const score = (title, text = body, comp = pay, list = criteria) =>
  analyzeJob(baseJob("acme", title, "greenhouse", "", "Remote, US", "", text, comp, "remote", "Acme"), settings, list, stats());

test("an unlisted title stays out even when everything else matches", () => {
  const out = score("Senior Office Coordinator");
  assert.equal(out.bucket, "suppressed");
  assert.equal(out.titleMatch, "");
  assert.equal(out.parts.tools.n, 0, "tools count only with a matching title");
  for (const fields of [[], ["bodyEvidence"], ["seniorityTerms"], ["bodyEvidence", "seniorityTerms"]]) {
    const fewer = { ...criteria, ...Object.fromEntries(fields.map(key => [key, []])) };
    for (const comp of [pay, null]) assert.equal(score("Senior Office Coordinator", body, comp, fewer).bucket, "suppressed");
  }
});

test("every listed title earns the same points and reaches Main", () => {
  const first = score("Store Manager"), second = score("Shift Supervisor");
  assert.equal(first.score, second.score);
  assert.equal(first.bucket, "main");
  assert.equal(second.bucket, "main");
  assert.deepEqual([...second.parts.title.words], ["Shift Supervisor"]);
  assert.equal(second.parts.title.miss, 0);
  assert.ok(second.signals.includes("job title: Shift Supervisor"));
  assert.equal(second.parts.tools.n, 4);
});

test("hard stops and the salary minimum still apply to a listed title", () => {
  assert.equal(score("Store Manager", body, { ...pay, low: 30000, high: 40000 }).bucket, "suppressed");
  assert.equal(score("Store Manager Intern", body, pay, { ...criteria, titleExclude: ["Intern"] }).bucket, "suppressed");
});

test("no text in any language names the lists that were merged", () => {
  const old = /(?:primary|related) title|function phrase|description scoring|titres? (?:principa|connexe)|expressions? de fonction|títulos? (?:principal|relacionado)|frases? de función/i;
  for (const row of UI_STRINGS) for (const text of row) assert.doesNotMatch(text, old);
  const page = fs.readFileSync(new URL("../job-boards-scanner.html", import.meta.url), "utf8").split("<script>")[0];
  assert.doesNotMatch(page, old);
  for (const label of ["Job titles", "Seniority words", "Body evidence", "Tools you use"]) assert.ok(page.includes(`data-label="${label}"`), label);
});
