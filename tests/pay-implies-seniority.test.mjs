// Pay implies level (2026-12-12): a title with no seniority word ("Project Manager") earns the
// seniority points when its posted pay range reaches the salary minimum. Unposted pay, pay below
// the minimum, or no minimum at all leave the old rule: the title needs a seniority word.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { analyzeJob, baseJob } = loadScanner(undefined, { exports: ["analyzeJob", "baseJob"] });

const stats = () => new Proxy({}, { get: () => 0, set: () => true });
const criteria = {
  titleStrong: ["Project Manager"], titleModerate: [], seniorityTerms: ["Senior", "Director"],
  bodyEvidence: ["roadmap", "dependencies", "risk management"],
  titleExclude: [], bodyExclude: [], employerExclude: []
};
const settings = (floor = 170000) => ({ scoreMain: 75, scoreReview: 30, compFloor: floor, locationCountry: "United States", locationTypes: { remote: true } });
const pay = (low, high) => ({ low, high, display: `$${low} - $${high}`, currency: "USD", from: "field" });
const body = "Own the roadmap, track dependencies and lead risk management.";
const job = (title, comp) => baseJob("acme", title, "greenhouse", "", "Remote, US", "", body, comp, "remote", "Acme");

test("a plain title with pay at or above the minimum earns the seniority points", () => {
  const plain = analyzeJob(job("Project Manager", pay(180000, 210000)), settings(), criteria, stats());
  const senior = analyzeJob(job("Senior Project Manager", pay(180000, 210000)), settings(), criteria, stats());
  assert.equal(plain.gates.seniority, true);
  assert.equal(plain.score, senior.score);
  assert.equal(plain.bucket, "main");
  assert.equal(plain.parts.level.byPay, true);
  assert.equal(plain.parts.level.miss, 0);
  assert.ok(plain.signals.includes("seniority implied by posted pay"));
  assert.equal(senior.parts.level.byPay, undefined);
});

test("a range whose top reaches the minimum counts, matching the salary check", () => {
  const wide = analyzeJob(job("Project Manager", pay(120000, 175000)), settings(), criteria, stats());
  assert.equal(wide.gates.salary, true);
  assert.equal(wide.gates.seniority, true);
});

test("unposted pay still needs a seniority word", () => {
  const unposted = analyzeJob(job("Project Manager", null), settings(), criteria, stats());
  assert.equal(unposted.gates.seniority, false);
  assert.ok(unposted.parts.level.miss > 0);
  assert.equal(unposted.parts.level.byPay, undefined);
});

test("pay below the minimum is screened out, as before", () => {
  const low = analyzeJob(job("Project Manager", pay(90000, 120000)), settings(), criteria, stats());
  assert.equal(low.bucket, "suppressed");
});

test("with no salary minimum, pay does not stand in for level", () => {
  const noFloor = analyzeJob(job("Project Manager", pay(180000, 210000)), settings(0), criteria, stats());
  assert.equal(noFloor.gates.seniority, false);
});

test("with no seniority words, nothing about level is added", () => {
  const out = analyzeJob(job("Project Manager", pay(180000, 210000)), settings(), { ...criteria, seniorityTerms: [] }, stats());
  assert.equal(out.parts.level, null);
  assert.ok(!out.signals.includes("seniority implied by posted pay"));
});
