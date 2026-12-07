import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { analyzeJob, baseJob, STARTER_PROFILE, upgradeTechnologySeniority } = loadScanner(undefined, {
  exports: ["analyzeJob", "baseJob", "STARTER_PROFILE", "upgradeTechnologySeniority"]
});
const template = STARTER_PROFILE.settings;
const terms = id => Array.isArray(template[id]) ? template[id] : (template[id] || "").split("\n").filter(Boolean);
const criteria = Object.fromEntries([
  "titleStrong", "titleModerate", "seniorityTerms", "bodyEvidence", "titleExclude", "bodyExclude", "employerExclude"
].map(id => [id, terms(id)]));
const settings = { locationCountry: "United States", locationTypes: { remote: true }, scoreMain: 60, scoreReview: 30 };

function score(title, body = "Own the roadmap, manage dependencies and lead risk management.", overrides = {}, location = "Remote, US") {
  return analyzeJob(baseJob("fixture", title, "greenhouse", "", location, "", body, null, "remote"),
    { ...settings, ...overrides }, criteria, { bodyHydrated: 0, titleMatched: 0, titleRouted: 0 });
}

test("description evidence does not route unrelated titles to Main or Review", () => {
  for (const title of ["Senior IT Solution Architect", "Principal AI Engineer II", "Senior Sales Engineer", "Senior Named Account Executive", "Customer Success Business Operations Manager"]) {
    const job = score(title, undefined, { scoreMain: 20 });
    assert.equal(job.parts.evidence.n, 3);
    assert.ok(job.score >= 20);
    assert.equal(job.bucket, "suppressed");
    assert.equal(job.stop, "score");
  }
});

test("related titles qualify for Review and a primary title can be held for location", () => {
  assert.equal(score("IT Project Manager", "").bucket, "review");
  const job = score("Staff Technical Program Manager", undefined, {}, "Remote");
  assert.ok(job.score >= settings.scoreMain);
  assert.equal(job.bucket, "review");
});

test("the shipped technology profile gives Sr., Sr and Staff equal seniority credit", () => {
  const jobs = ["Sr. Technical Program Manager", "Sr Technical Program Manager", "Staff Technical Program Manager"].map(title => score(title));
  for (const job of jobs) {
    assert.equal(job.titleMatch, "primary");
    assert.equal(job.bucket, "main");
    assert.equal(job.parts.level.miss, 0);
    assert.equal(job.score, jobs[0].score);
  }
  assert.equal(score("SRE Technical Program Manager").parts.level.words.length, 0);
  assert.equal(score("Staffing Technical Program Manager").parts.level.words.length, 0);
  assert.equal(score("Seniority Technical Program Manager").parts.level.words.length, 0);
});

test("upgrades the old starter snapshot and linked technology examples", () => {
  const legacySettings = { titleStrong: template.titleStrong.join("\n"), seniorityTerms: "Senior\nLead\nPrincipal", ageDays: "2" };
  const upgraded = upgradeTechnologySeniority(legacySettings);
  assert.deepEqual(Array.from(upgraded.seniorityTerms), ["Senior", "Lead", "Principal", "Staff"]);
  assert.equal(upgraded.ageDays, "2");
  assert.equal(upgradeTechnologySeniority(upgraded), upgraded);
  const linked = { titleStrong: ["Infrastructure Program Manager"], seniorityTerms: ["Lead", "Principal", "Sr."] };
  assert.deepEqual(Array.from(upgradeTechnologySeniority(linked, STARTER_PROFILE.name).seniorityTerms), ["Lead", "Principal", "Sr.", "Staff"]);
});

test("leaves customized seniority lists, blank lists, and unrelated profiles intact", () => {
  for (const seniorityTerms of ["Senior\nDirector", "", ["Senior", "Lead", "Principal", "Staff"]]) {
    const custom = { titleStrong: template.titleStrong, seniorityTerms };
    assert.equal(upgradeTechnologySeniority(custom), custom);
  }
  const unrelated = { titleStrong: ["Product Designer"], seniorityTerms: ["Senior", "Lead", "Principal"] };
  assert.equal(upgradeTechnologySeniority(unrelated), unrelated);
});
