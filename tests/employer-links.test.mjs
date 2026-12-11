import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const employer = "Obsidian Systems";
const title = "Senior Technical Project Manager";
const intermediary = "https://jobicy.com/jobs/167980-senior-technical-project-manager-3";
const posting = "https://jobs.ashbyhq.com/obsidiansystems/5b06b8d5-32e6-4191-a0ea-f485db0cbf19";
const application = `${posting}/application`;
const description = "This position is fully remote within the United States. Lead technical projects and manage stakeholder engagement.";
const dateDaysAgo = days => new Date(Date.now() - days * 86400000).toISOString();
const criteria = { titleStrong: [title], titleModerate: [], seniorityTerms: [], titleExclude: [], bodyEvidence: [], bodyExclude: [] };
const settings = { ageDays: 30, locationCountry: "United States", locationTypes: { remote: true }, compFloor: 0, scoreMain: 20, scoreReview: 10 };
const ashby = { platform: "ashby", slug: "obsidiansystems" };
const jobicy = { platform: "jobicy", slug: "remote-board" };
const toResult = (s, company, role, provider, url, location, score) =>
  ({ ...s.baseJob(company, role, provider, url, location, dateDaysAgo(0), description, null, "remote"), score });

function load(ashbyJobs = []) {
  const requests = [];
  const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
    exports: ["applicationUrl", "baseJob", "employerLookup", "postingIdentity", "processSource", "resultIsFresh", "state", "uniqueCandidates", "visibleCandidates"],
    globals: { fetch: async request => {
      const hostname = new URL(request).hostname;
      requests.push(hostname);
      const data = hostname === "api.ashbyhq.com" ? { name: employer, jobs: ashbyJobs } : { jobs: [
        { companyName: employer, jobTitle: title, url: intermediary, jobGeo: "USA", pubDate: dateDaysAgo(0), jobDescription: description }
      ] };
      return { ok: true, json: async () => data };
    } }
  });
  return { s, requests };
}

const ashbyPosting = () => ({ title, applyUrl: application, jobUrl: posting, location: "USA - East Coast",
  publishedAt: dateDaysAgo(48), workplaceType: "Remote", descriptionPlain: description });

test("a new Jobicy listing surfaces the still-open original Ashby application and its real date", async () => {
  const raw = ashbyPosting();
  const { s, requests } = load([raw]);
  const findEmployer = s.employerLookup([ashby, jobicy], criteria);
  const scan = await s.processSource(jobicy, settings, criteria, findEmployer);
  const matches = [...scan.main, ...scan.review];
  assert.equal(matches.length, 1, scan.suppressed.map(row => row.reason).join(", "));
  assert.equal(s.applicationUrl(matches[0]), application);
  assert.equal(matches[0].source, "ashby");
  assert.equal(matches[0].posted, raw.publishedAt);
  assert.equal(s.resultIsFresh(matches[0], 30), true);
  await s.processSource(jobicy, settings, criteria, findEmployer);
  assert.equal(requests.filter(host => host === "api.ashbyhq.com").length, 1);
});

test("an ambiguous employer match preserves the original feed link", async () => {
  const { s } = load([ashbyPosting(), { ...ashbyPosting(), applyUrl: `${posting.replace(/b0cbf19$/, "b0cbf20")}/application` }]);
  const scan = await s.processSource(jobicy, settings, criteria, s.employerLookup([ashby, jobicy], criteria));
  assert.equal(s.applicationUrl([...scan.main, ...scan.review][0]), intermediary);
});

test("the official posting wins across result lists and separate requisitions stay separate", () => {
  const { s } = load();
  const mirror = toResult(s, employer, title, "jobicy", intermediary, "United States", 98);
  const direct = toResult(s, "obsidiansystems", title, "ashby", application, "USA - East Coast", 75);
  const same = { ...direct, url: `${posting}?utm_source=board`, applyUrl: `${posting}?utm_source=board`, location: "Remote, US" };
  const other = { ...direct, applyUrl: application.replace(/b0cbf19/, "b0cbf20") };
  assert.equal(s.postingIdentity(direct), s.postingIdentity(same));
  const rows = s.uniqueCandidates([mirror], [direct, same]);
  assert.equal(rows.main.length, 0);
  assert.equal(rows.review.length, 1);
  assert.equal(rows.review[0], direct);
  assert.equal(s.uniqueCandidates([direct, other], []).main.length, 2);
  const canada = { ...mirror, location: "Canada" };
  assert.equal(s.uniqueCandidates([canada], [direct]).main.length, 1);
});

test("an anonymous Jobgether entry stays available and an explicitly named match goes direct", async () => {
  const { s } = load([ashbyPosting()]);
  const wrappedUrl = "https://jobs.lever.co/jobgether/fda2c869-1d0a-4290-afe4-67e6d2f7ea67";
  const hidden = toResult(s, "jobgether", title, "lever", wrappedUrl, "USA", 95);
  const named = { ...hidden, title: `${employer} - ${title}` };
  const attributed = { ...hidden, body: `This position is listed by Jobgether on behalf of ${employer}. ${description}` };
  const findEmployer = s.employerLookup([ashby], criteria);
  assert.equal(await findEmployer(hidden), null);
  assert.equal(s.applicationUrl(await findEmployer(named)), application);
  assert.equal(s.applicationUrl(await findEmployer(attributed)), application);
  const direct = toResult(s, employer, title, "ashby", application, "USA - East Coast", 80);
  s.state.previousCandidates = { main: [hidden, named], review: [] };
  s.state.review = [direct];
  const rows = s.visibleCandidates();
  assert.deepEqual(Array.from(rows.main, job => job.title), [title]);
  assert.equal(rows.review[0], direct);
});
