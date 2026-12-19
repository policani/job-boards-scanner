import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const title = "Senior Technical Writer";
const body = "Write and maintain product documentation for pharmaceutical manufacturing teams. " +
  "Interview subject matter experts about validation workflows and translate their input into clear procedures. " +
  "Work with quality reviewers to resolve comments and publish approved materials on schedule. " +
  "Annual salary range: $150,000 to $170,000.";
const posted = new Date().toISOString();
const greenhouseUrl = "https://job-boards.greenhouse.io/examplepharma/jobs/44550123";
const ashbyUrl = "https://jobs.ashbyhq.com/examplepharma/3a0f8574-ec15-41a7-b49e-68ff217a9501/application";
const gh = { platform: "greenhouse", slug: "examplepharma" };
const ashby = { platform: "ashby", slug: "examplepharma" };
const settings = { ageDays: 30, locationCountry: "United States", locationTypes: { remote: true },
  compFloor: 0, scoreMain: 20, scoreReview: 10 };
const criteria = { titleStrong: [title], titleModerate: [], seniorityTerms: [], titleExclude: [],
  bodyEvidence: [], bodyExclude: [] };

function setup(ghChanges = {}, ashbyChanges = {}) {
  const greenhouse = { id: 44550123, requisition_id: "TW-2026-18", title, company_name: "Example Pharma",
    location: { name: "USA Remote" }, absolute_url: greenhouseUrl, content: body,
    first_published: posted, updated_at: posted, ...ghChanges };
  const ashbyJob = { title, location: "Remote", secondaryLocations: [{ location: "Boston, MA" }, { location: "New York, NY" }],
    workplaceType: "Remote", descriptionPlain: body, publishedAt: posted, applyUrl: ashbyUrl, ...ashbyChanges };
  const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
    exports: ["processSource", "groupCandidates", "postingLocations", "applicationUrl", "markOf",
      "trackMainMatches", "state", "displayCandidates", "visibleCandidates", "hiddenJobs", "resultKey"],
    globals: { indexedDB: undefined, fetch: async request => {
      const url = new URL(request);
      const data = url.hostname === "api.ashbyhq.com" ? { name: "Example Pharma", jobs: [ashbyJob] }
        : url.pathname.endsWith("/jobs") ? { jobs: [greenhouse] }
          : { ...greenhouse, requisition_id: null };
      return { ok: true, json: async () => data };
    } }
  });
  const scan = async () => {
    const results = await Promise.all([s.processSource(gh, settings, criteria), s.processSource(ashby, settings, criteria)]);
    for (const result of results) assert.equal(result.sourceRun.status, "ok", JSON.stringify(result.sourceRun));
    return { main: results.flatMap(result => result.main), review: results.flatMap(result => result.review) };
  };
  return { s, scan };
}

test("the same writer role on Greenhouse and Ashby appears once, with both links and source locations", async () => {
  const { s, scan } = setup();
  const raw = await scan();
  assert.equal(raw.main[0].source, "greenhouse");
  assert.equal(raw.review[0].source, "ashby");
  assert.equal(raw.main[0].requisitionId, "TW-2026-18");
  s.state.main = raw.main;
  s.state.review = raw.review;
  const grouped = s.displayCandidates();
  assert.equal(grouped.main.length, 1);
  assert.equal(grouped.review.length, 0);
  const job = grouped.main[0];
  assert.equal(job.duplicateMatch, "description");
  assert.equal(s.applicationUrl(job), greenhouseUrl);
  assert.equal(s.applicationUrl(job.alternatePosting), ashbyUrl);
  assert.equal(s.postingLocations(job), "USA Remote");
  assert.equal(s.postingLocations(job.alternatePosting), "Remote; Boston, MA; New York, NY");
  assert.equal(s.visibleCandidates().review.length, 1, "saved and rescored rows retain the independent posting");
});

test("an exact shared employer requisition matches changed copy, and different requisitions stay separate", async () => {
  const exact = setup({}, { descriptionPlain: "Requisition ID: TW-2026-18. See application for details." });
  const grouped = exact.s.groupCandidates(await exact.scan());
  assert.equal(grouped.main[0].duplicateMatch, "requisition");
  assert.equal(grouped.review.length, 0);
  const { s, scan } = setup();
  const raw = await scan();
  const ashby = { ...raw.review[0], requisitionId: "TW-2026-19" };
  assert.equal(s.groupCandidates({ main: raw.main, review: [ashby] }).review.length, 1);
});

test("a unique match can prefer the listing with more pay details when both qualify for Main", async () => {
  const { s, scan } = setup({}, { location: "USA Remote" });
  const raw = await scan();
  const gh = { ...raw.main[0], comp: null };
  const ashby = raw.main[1];
  for (const main of [[gh, ashby], [ashby, gh]]) {
    const grouped = s.groupCandidates({ main, review: [] });
    assert.equal(grouped.main.length, 1);
    assert.equal(grouped.main[0].source, "ashby");
    assert.equal(grouped.main[0].alternatePosting.source, "greenhouse");
  }
});

test("different job descriptions and conflicting work terms stay separate", async () => {
  const { s, scan } = setup();
  const raw = await scan();
  const gh = raw.main[0];
  const ashby = raw.review[0];
  for (const review of [
    [{ ...ashby, body: "Work on an unrelated job with the same title." }],
    [{ ...ashby, remote: "hybrid" }],
    [{ ...ashby, location: "Canada Remote" }],
    [{ ...ashby, comp: { ...ashby.comp, high: 180000 } }],
  ]) {
    const grouped = s.groupCandidates({ main: [gh], review });
    assert.equal(grouped.main[0].alternatePosting, undefined);
    assert.equal(grouped.review.length, review.length);
  }
});

test("a repost on the same board joins the cross-board group, and a board repost alone is one row", async () => {
  const { s, scan } = setup();
  const raw = await scan();
  const gh = raw.main[0];
  const ashby = raw.review[0];
  const repost = { ...ashby, applyUrl: ashbyUrl.replace("a9501", "a9502") };
  const grouped = s.groupCandidates({ main: [gh], review: [ashby, repost] });
  assert.equal(grouped.main.length, 1);
  assert.equal(grouped.review.length, 0);
  assert.equal(grouped.main[0].alternatePostings.length, 2);
  const newGh = { ...gh, applyUrl: greenhouseUrl + "4" };
  const boardOnly = s.groupCandidates({ main: [gh, newGh], review: [] }).main;
  assert.equal(boardOnly.length, 1);
  assert.equal(boardOnly[0].duplicateMatch, "repost");
});

test("an already seen Main copy does not chime again when its other board appears", async () => {
  const { s, scan } = setup({}, { location: "USA Remote" });
  const raw = await scan();
  const [original, alternate] = raw.main;
  assert.equal(s.trackMainMatches([original]), true);
  const group = s.groupCandidates(raw).main[0];
  assert.equal(s.trackMainMatches([group]), false);
  assert.equal(s.trackMainMatches([alternate]), false);
  s.hiddenJobs.set(s.resultKey(alternate), { at: Date.now() });
  assert.equal(s.markOf(group), "hidden");
  assert.equal(s.state.newMain.size, 1);
});
