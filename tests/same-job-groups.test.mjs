// Grouping of one job's postings, modeled on cases seen in a live scan on 2026-12-19: one opening
// posted once per city on its own board, identical reposts, and Jobgether copies of an employer's job.
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
  exports: ["groupCandidates", "groupSummary", "markOf", "hiddenJobs", "appliedJobs", "resultKey", "employerHint",
    "jobPostings", "trackMainMatches", "state"]
});

const body = (topic = "product documentation") => Array.from({ length: 8 }, (_, i) =>
  `Paragraph ${i + 1}: the team needs a writer who can plan ${topic}, interview engineers about how the system ` +
  `works, draft clear procedures, and keep every published page accurate as the release schedule moves.`).join(" ");
const pay = (low, high) => ({ low, high, display: `$${low} to $${high}`, currency: "USD", period: "year", from: "field" });
const now = Date.parse("2026-12-18T23:44:00Z");
let n = 0;
function job(fields = {}) {
  n++;
  const id = 3743990017548000 + n;
  return { company: "achieve1", companyName: "Achieve", title: "Sr Product Manager, Bank & Investor Partnerships",
    source: "smartrecruiters", url: `https://jobs.smartrecruiters.com/achieve1/${id}`,
    applyUrl: `https://jobs.smartrecruiters.com/achieve1/${id}`, location: "Chicago, IL, us", remote: "remote",
    posted: new Date(now - n * 30000).toISOString(), body: body(), comp: pay(150000, 170000), score: 80, ...fields };
}

test("one opening posted once per city on its own board is one row listing every place", () => {
  const cities = ["Chicago, IL, us", "Dallas, TX, us", "Salt Lake City, UT, us", "Las Vegas, NV, us"];
  const postings = cities.map(location => job({ location }));
  const grouped = s.groupCandidates({ main: postings, review: [] });
  assert.equal(grouped.main.length, 1);
  assert.equal(grouped.main[0].duplicateMatch, "locations");
  assert.equal(s.jobPostings(grouped.main[0]).length, 4);
  assert.equal(s.groupSummary(grouped.main[0]), "Posted in 4 locations");
});

test("identical reposts in one place are one row", () => {
  const grouped = s.groupCandidates({ main: [job(), job()], review: [] });
  assert.equal(grouped.main.length, 1);
  assert.equal(s.groupSummary(grouped.main[0]), "Posted 2 times");
});

test("same title with different pay or a different description stays separate and says why", () => {
  const base = job();
  const otherPay = job({ location: "Dallas, TX, us", comp: pay(120000, 140000) });
  const otherText = job({ location: "Austin, TX, us", body: body("API reference material for payment partners") });
  const grouped = s.groupCandidates({ main: [base, otherPay], review: [otherText] });
  assert.equal(grouped.main.length, 2);
  assert.equal(grouped.review.length, 1);
  assert.equal(grouped.main.find(r => r.comp.low === 120000).separateOpening, "pay");
  assert.equal(grouped.review[0].separateOpening, "description");
  assert.equal(base.separateOpening, undefined, "notes go on copies, not saved postings");
});

test("Sr. and Senior, or a Remote suffix, are the same title when the text matches", () => {
  const a = job({ title: "Sr. Technical Writer" });
  const b = job({ title: "Senior Technical Writer (Remote)", location: "Dallas, TX, us" });
  assert.equal(s.groupCandidates({ main: [a, b], review: [] }).main.length, 1);
});

test("a posting without a requisition number never joins two different requisitions", () => {
  const a = job({ requisitionId: "R100" }), b = job(), c = job({ requisitionId: "R200" });
  const grouped = s.groupCandidates({ main: [a, b, c], review: [] });
  assert.equal(grouped.main.length, 2);
  const reqs = grouped.main.map(r => s.jobPostings(r).map(p => p.requisitionId || "").sort().join("+"));
  assert.ok(!reqs.some(r => r.includes("R100") && r.includes("R200")));
});

test("Applied or Hidden on any posting marks the whole group, and Applied wins", () => {
  const postings = [job({ location: "Dallas, TX, us" }), job({ location: "Las Vegas, NV, us" }), job({ location: "Tempe, AZ, us" })];
  const row = s.groupCandidates({ main: postings, review: [] }).main[0];
  s.hiddenJobs.set(s.resultKey(postings[2]), { at: Date.now() });
  assert.equal(s.markOf(row), "hidden");
  s.appliedJobs.set(s.resultKey(postings[1]), { at: Date.now() });
  assert.equal(s.markOf(row), "applied");
});

test("a seen posting keeps its group quiet when another of its places appears", () => {
  const [first, second] = [job({ location: "Boise, ID, us" }), job({ location: "Reno, NV, us" })];
  assert.equal(s.trackMainMatches([first]), true);
  const row = s.groupCandidates({ main: [first, second], review: [] }).main[0];
  assert.equal(s.trackMainMatches([row]), false);
});

const jobgetherBody = "This position is listed on behalf of a partner company, who manages all applications and next steps. " +
  "Our partner is looking for a GMP Technical Writer - Pharmaceutical based in the United States. " + body("validation records");
function employerWriter(fields = {}) {
  return job({ company: "sqaservices", companyName: undefined, source: "lever", title: "GMP Technical Writer - Pharmaceutical",
    url: "https://jobs.lever.co/sqaservices/a4a997cf-1674-4a07-a087-2e04dc371376",
    applyUrl: "https://jobs.lever.co/sqaservices/a4a997cf-1674-4a07-a087-2e04dc371376",
    location: "Los Angeles, CA, Chicago, IL, US", posted: "2026-12-16T17:48:07Z", body: body("GMP procedures"),
    comp: pay(104000, 124800), ...fields });
}
function jobgether(fields = {}) {
  return job({ company: "jobgether", companyName: undefined, source: "lever", title: "GMP Technical Writer - Pharmaceutical",
    url: "https://jobs.lever.co/jobgether/034f1b3e-d8f4-493a-8b06-0b935d9dda2e",
    applyUrl: "https://jobs.lever.co/jobgether/034f1b3e-d8f4-493a-8b06-0b935d9dda2e",
    location: "US, US, US", posted: "2026-12-17T06:53:31Z", body: jobgetherBody, comp: pay(104000, 124800), ...fields });
}

test("a hyphen in an anonymous Jobgether title is not read as an employer name", () => {
  assert.equal(s.employerHint(jobgether()), null);
});

test("a Jobgether copy with the employer's title, pay and timing joins the employer's row", () => {
  const employer = employerWriter(), feed = jobgether();
  const grouped = s.groupCandidates({ main: [feed, employer], review: [] });
  assert.equal(grouped.main.length, 1);
  assert.equal(grouped.main[0].source, "lever");
  assert.equal(grouped.main[0].company, "sqaservices", "the employer's own posting leads the row");
  assert.equal(s.groupSummary(grouped.main[0]), "Also posted by Jobgether");
});

test("a Jobgether copy stays separate with other pay, distant dates, or two possible employer jobs", () => {
  for (const [feed, employers] of [
    [jobgether({ comp: pay(90000, 110000) }), [employerWriter()]],
    [jobgether({ comp: null }), [employerWriter()]],
    [jobgether({ posted: "2026-11-20T00:00:00Z" }), [employerWriter()]],
    [jobgether(), [employerWriter(), employerWriter({ company: "otherlab", body: body("lab audits") })]],
  ]) {
    const grouped = s.groupCandidates({ main: [feed, ...employers], review: [] });
    assert.equal(grouped.main.length, 1 + employers.length);
  }
});
