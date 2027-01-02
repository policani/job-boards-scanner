// Tools you use: each tool a job description names, as a whole word, adds bonus points (up to
// four tools) to a job whose title matches. A job that names none loses
// nothing, and a score stops at 100%.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { analyzeJob, baseJob, TEMPLATE_TOOLS, PROFILE_TEMPLATES, TOOLS_MAX } = loadScanner(undefined, {
  exports: ["analyzeJob", "baseJob", "TEMPLATE_TOOLS", "PROFILE_TEMPLATES", "TOOLS_MAX"]
});

const stats = () => new Proxy({}, { get: () => 0, set: () => true });
const base = {
  titleStrong: ["Program Manager"], seniorityTerms: ["Senior"],
  bodyEvidence: ["roadmap", "dependencies", "risk management"],
  titleExclude: [], bodyExclude: [], employerExclude: []
};
const withTools = { ...base, toolTerms: ["Jira", "Smartsheet", "Excel", "SAP", "Power BI", "Confluence"] };
const pay = { low: 180000, high: 200000, display: "$180,000 - $200,000", currency: "USD", from: "field" };
const settings = (extra = {}) => ({ scoreMain: 60, scoreReview: 30, compFloor: 170000, locationCountry: "United States", locationTypes: { remote: true }, ...extra });
const job = (title, body) => baseJob("acme", title, "greenhouse", "", "Remote, US", "", body, pay, "remote", "Acme");

test("a job that names none of your tools scores exactly as before", () => {
  const j = job("Program Manager", "Own the roadmap and track dependencies.");
  const before = analyzeJob(j, settings(), base, stats());
  const after = analyzeJob(j, settings(), withTools, stats());
  assert.equal(before.score, 92); // 50 title + 10 level (implied by pay) + 20 evidence + 30 pay of 120
  assert.equal(after.score, before.score);
  assert.equal(after.bucket, before.bucket);
  assert.equal(after.parts.tools.n, 0);
});

test("each named tool adds bonus points without raising the points available", () => {
  const j = job("Program Manager", "Own the roadmap in Jira and Smartsheet.");
  const out = analyzeJob(j, settings(), withTools, stats());
  assert.equal(out.score, 92); // (100 + 2 x 5) of the same 120: 50 title + 10 level + 10 evidence + 30 pay
  assert.deepEqual([...out.parts.tools.words], ["Jira", "Smartsheet"]);
  assert.ok(out.signals.includes("tools: Jira, Smartsheet"));
});

test("tools match whole words only: SAP is not ASAP, Excel is not excellent", () => {
  const j = job("Program Manager", "Start ASAP. Excellent communication. Own the roadmap.");
  const out = analyzeJob(j, settings(), withTools, stats());
  assert.equal(out.parts.tools.n, 0);
  const named = analyzeJob(job("Program Manager", "Reports in Excel; data from SAP. Own the roadmap."), settings(), withTools, stats());
  assert.deepEqual([...named.parts.tools.words], ["Excel", "SAP"]);
});

test("at most four tools count", () => {
  const j = job("Program Manager", "Jira, Confluence, Smartsheet, Excel, SAP and Power BI.");
  const out = analyzeJob(j, settings(), withTools, stats());
  assert.equal(TOOLS_MAX, 4);
  assert.equal(out.parts.tools.n, 4);
  assert.equal(out.score, 92); // 50 title + 10 level (implied by pay) + 30 pay + 4 x 5 tools of 120
});

test("a score stops at 100%", () => {
  const j = job("Senior Program Manager", "Own the roadmap, dependencies and risk management in Jira, Confluence, Smartsheet and Excel.");
  const out = analyzeJob(j, settings(), withTools, stats());
  assert.equal(out.score, 100);
});

test("tools never lift a job whose title does not match", () => {
  const j = job("Office Coordinator", "Own the roadmap and dependencies in Jira, Confluence, Smartsheet and Excel.");
  const out = analyzeJob(j, settings(), withTools, stats());
  assert.equal(out.parts.tools.n, 0);
  const before = analyzeJob(j, settings(), base, stats());
  assert.equal(out.score, before.score);
});

test("one tool named two ways counts once", () => {
  const criteria = { ...base, toolTerms: ["SQL", "SQL Server", "Jira", "Jira Align"] };
  const out = analyzeJob(job("Program Manager", "Report from SQL Server and plan in Jira Align. Own the roadmap."), settings(), criteria, stats());
  assert.deepEqual([...out.parts.tools.words], ["SQL Server", "Jira Align"]);
  const both = analyzeJob(job("Program Manager", "Write SQL against SQL Server; track work in Jira. Own the roadmap."), settings(), criteria, stats());
  assert.deepEqual([...both.parts.tools.words], ["SQL Server", "Jira"]);
});

test("every example profile has example tools, and every tools entry names an example", () => {
  const names = new Set(PROFILE_TEMPLATES.map(t => t.name));
  for (const name of Object.keys(TEMPLATE_TOOLS)) assert.ok(names.has(name), `no example named ${name}`);
  for (const t of PROFILE_TEMPLATES) assert.ok(t.settings.toolTerms.length >= 4, `${t.name} has too few tools`);
});
