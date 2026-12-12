// Description scoring: with the setting on, a job whose title matches none of your titles but whose
// description has at least two Function phrases is scored without the title points.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { analyzeJob, baseJob } = loadScanner(undefined, { exports: ["analyzeJob", "baseJob"] });

const stats = () => new Proxy({}, { get: () => 0, set: () => true });
const criteria = {
  titleStrong: ["Program Manager"], titleModerate: ["Operations"], seniorityTerms: ["Senior"],
  bodyEvidence: ["roadmap", "dependencies", "risk management"],
  functionPhrases: ["PMO", "steering committee", "portfolio governance"],
  titleExclude: [], bodyExclude: [], employerExclude: []
};
const pay = { low: 180000, high: 200000, display: "$180,000 - $200,000", currency: "USD", from: "field" };
const settings = on => ({ scoreMain: 60, scoreReview: 30, compFloor: 170000, locationCountry: "United States", locationTypes: { remote: true }, descriptionScoring: on });
const job = (body, comp = pay) =>
  baseJob("acme", "Delivery Lead, Platform", "greenhouse", "", "Remote, US", "", body, comp, "remote", "Acme");

test("off: a description-only job is capped below Main, as before", () => {
  const out = analyzeJob(job("Run the PMO and the steering committee. Own the roadmap, track dependencies and lead risk management."), settings(false), criteria, stats());
  assert.equal(out.bucket, "review");
  assert.equal(out.score, 50); // 30 evidence + 10 level (implied by pay) + 10 pay of 100
});

test("on: two or more Function phrases score without the title points and can reach Main", () => {
  const three = analyzeJob(job("Run the PMO and the steering committee. Own the roadmap, track dependencies and lead risk management."), settings(true), criteria, stats());
  assert.equal(three.bucket, "main");
  assert.equal(three.score, 100); // 50 of the 50 points left without the title (level implied by pay)
  assert.equal(three.parts.title.described, true);
  assert.deepEqual([...three.parts.title.functionWords], ["PMO", "steering committee"]);
  assert.equal(three.parts.title.miss, 0);
  assert.equal(three.confidence, "Medium");
  const two = analyzeJob(job("Run the PMO and the steering committee. Own the roadmap and track dependencies."), settings(true), criteria, stats());
  assert.equal(two.score, 80);
  assert.equal(two.bucket, "main");
});

test("on: broad Body evidence alone is not enough; it takes two Function phrases", () => {
  const broad = analyzeJob(job("Own the roadmap, track dependencies and lead risk management."), settings(true), criteria, stats());
  assert.equal(broad.score, 50);
  assert.equal(broad.bucket, "review");
  assert.equal(broad.parts.title.described, undefined);
  const one = analyzeJob(job("Run the PMO. Own the roadmap, track dependencies and lead risk management."), settings(true), criteria, stats());
  assert.equal(one.bucket, "review");
  const none = analyzeJob(job("Run the PMO and the steering committee."), settings(true), { ...criteria, functionPhrases: [] }, stats());
  assert.equal(none.parts.title.described, undefined);
});

test("on: hard stops and the salary minimum still apply", () => {
  const body = "Run the PMO and the steering committee. Own the roadmap, track dependencies and lead risk management.";
  const low = analyzeJob(job(body, { ...pay, low: 90000, high: 120000 }), settings(true), criteria, stats());
  assert.equal(low.bucket, "suppressed");
  const excluded = analyzeJob(job(body), settings(true), { ...criteria, titleExclude: ["Delivery Lead"] }, stats());
  assert.equal(excluded.bucket, "suppressed");
});

test("on: a title match scores exactly as before", () => {
  const body = "Own the roadmap and track dependencies.";
  const t = baseJob("acme", "Senior Program Manager", "greenhouse", "", "Remote, US", "", body, pay, "remote", "Acme");
  const a = analyzeJob(t, settings(false), criteria, stats());
  const b = analyzeJob(t, settings(true), criteria, stats());
  assert.equal(a.score, b.score);
  assert.equal(b.score, 90);
});
