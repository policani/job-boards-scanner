// "Sr" and "Sr." read as Senior in title matching. Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { hasAnyTitle, titleNorm, analyzeJob, baseJob } = loadScanner(undefined, { exports: ["hasAnyTitle", "titleNorm", "analyzeJob", "baseJob"] });

test("a Senior seniority word matches Sr. and Sr titles", () => {
  assert.deepEqual(hasAnyTitle("Sr. Program Manager", ["Senior"]), ["Senior"]);
  assert.deepEqual(hasAnyTitle("Sr Program Manager, Cloud", ["Senior"]), ["Senior"]);
  assert.deepEqual(hasAnyTitle("Program Manager (Sr)", ["Senior"]), ["Senior"]);
  assert.deepEqual(hasAnyTitle("SR. TECHNICAL PROGRAM MANAGER", ["Senior"]), ["Senior"]);
});

test("title phrases match across Sr and Senior in either direction", () => {
  assert.deepEqual(hasAnyTitle("Sr. Program Manager", ["Senior Program Manager"]), ["Senior Program Manager"]);
  assert.deepEqual(hasAnyTitle("Senior Manager, Strategy", ["Sr Manager"]), ["Sr Manager"]);
});

test("Sr inside a longer word is left alone", () => {
  assert.deepEqual(hasAnyTitle("SRE Manager", ["Senior"]), []);
  assert.deepEqual(hasAnyTitle("Program Manager, SRS Platform", ["Senior"]), []);
  assert.equal(titleNorm("Sr. Staff Engineer"), "senior staff engineer");
});

test("a Senior title exclusion also excludes Sr. titles", () => {
  const settings = { scoreMain: 70, scoreReview: 40 };
  const criteria = { titleStrong: ["Program Manager"], titleModerate: [], seniorityTerms: [], bodyEvidence: [], titleExclude: ["Senior"], bodyExclude: [], employerExclude: [] };
  const stats = new Proxy({}, { get: () => 0, set: () => true });
  const job = baseJob("acme", "Sr. Program Manager", "greenhouse", "", "Remote, US", "", "", null, "remote", "Acme");
  const out = analyzeJob(job, settings, criteria, stats);
  assert.match(out.reason, /title exclude: Senior/);
});
