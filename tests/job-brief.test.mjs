import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const load = () => loadScanner(undefined, { exports: ["greenhouseListing", "jobBriefText", "greenhouseJob", "fetchGreenhouse", "jobDetails", "isNewJob", "jobDate", "resultIsFresh"] });
const posting = (company, id) => ({ company, source: "greenhouse", title: "Program Manager", url: `https://job-boards.greenhouse.io/${company}/jobs/${id}` });

test("a partial or unavailable Greenhouse response cannot establish that a job is missing", async () => {
  const { greenhouseListing } = load();
  const job = posting("sample", 123);
  const complete = { jobs: [{ id: 456 }], meta: { total: 1 } };
  assert.equal((await greenhouseListing(job, async () => complete)).status, "missing");
  assert.equal((await greenhouseListing(job, async () => ({ ...complete, meta: { total: 2 } }))).status, "unknown");
  assert.equal((await greenhouseListing(job, async () => ({ jobs: [], meta: { total: 0 } }))).status, "missing");
  assert.equal((await greenhouseListing(job, async () => ({ jobs: [{}], meta: { total: 1 } }))).status, "unknown");
  assert.equal((await greenhouseListing(job, async () => { throw new Error("HTTP 429"); })).status, "unknown");
  assert.equal((await greenhouseListing({ ...job, alternatePostings: [{ source: "lever" }] }, async () => complete)).status, "unknown");
});

test("a confirmed alternate keeps a grouped job actionable", async () => {
  const { greenhouseListing } = load();
  const alt = posting("alternate", 456);
  const job = { ...posting("primary", 123), alternatePostings: [alt] };
  const result = await greenhouseListing(job, async url => url.includes("/alternate/")
    ? { jobs: [{ id: 456 }], meta: { total: 2 } }
    : { jobs: [], meta: { total: 0 } });
  assert.equal(result.status, "listed");
  assert.equal(result.row, alt);
});

test("brief carries captured text and valid links, and acknowledges missing data", () => {
  const { jobBriefText } = load();
  const alt = posting("alternate", 456);
  const job = { ...posting("primary", 123), location: "Washington", body: "Job description as captured.", score: 84, alternatePostings: [alt] };
  const text = jobBriefText(job);
  assert.ok(text.includes(job.url) && text.includes(alt.url));
  assert.match(text, /Search match: 84%/);
  assert.match(text, /Job description as captured\./);
  assert.match(jobBriefText({ ...job, body: "" }), /no description for this posting/);
});

test("Greenhouse reuses the original posting date on a cache hit", async () => {
  const edited = new Date().toISOString();
  const published = new Date(Date.now() - 20 * 86400000).toISOString();
  const listJob = { id: 123, title: "Program Manager", updated_at: edited };
  const calls = [];
  const s = loadScanner(undefined, {
    exports: ["fetchGreenhouse", "jobDetails", "isNewJob", "jobDate", "resultIsFresh"],
    globals: { fetch: async url => {
      calls.push(url);
      return { ok: true, json: async () => url.includes("/123?")
        ? { ...listJob, content: "Responsibilities", first_published: published }
        : { jobs: [listJob] } };
    } }
  });
  let cached = { body: "Legacy cache entry without a separate publication date." };
  s.jobDetails.board = async () => ({ get: async () => cached, set: (_id, _stamp, data) => { cached = data; }, close: async () => {} });
  const [first] = await s.fetchGreenhouse("sample", 1);
  const [second] = await s.fetchGreenhouse("sample", 1);
  assert.equal(calls.length, 3);
  assert.equal(cached.published, published);
  for (const row of [first, second]) {
    assert.equal(s.jobDate(row), published);
    assert.equal(s.isNewJob(row), false);
    assert.equal(s.resultIsFresh(row, 1), false);
  }
  const { greenhouseJob, jobDate } = load();
  assert.equal(jobDate(greenhouseJob("sample", listJob, 1)), "");
});
