// Applied and Hidden marks: they match the same company and title with the same places listed in
// any order; a job is one or the other; Applied jobs keep their details and are never dropped by
// age; Hidden marks last 90 days from the later of the posting date and the click; Done marks from
// before become Applied.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const EXPORTS = ["appliedJobs", "hiddenJobs", "markOf", "isMarkedJob", "setMark", "saveMarks", "loadMarks", "pruneHidden",
  "appliedRows", "weekStart", "resultKey", "baseJob", "state", "MARKS_KEY", "DONE_KEY", "HIDDEN_KEEP_DAYS", "POSTED_WITHIN_MAX_DAYS"];
const DAY = 24 * 60 * 60 * 1000;
const load = (seed = {}) => {
  const s = loadScanner(undefined, { exports: [...EXPORTS, "localStorage"] });
  if (Object.keys(seed).length) {
    for (const [k, v] of Object.entries(seed)) s.localStorage.setItem(k.replace("$", "jobBoardsScanner"), JSON.stringify(v));
  }
  return s;
};
const job = (s, title, location, company = "portside", posted = "") =>
  s.baseJob(company, title, "greenhouse", "https://boards.example/jobs/1", location, posted, "", null, "hybrid", "Portside");
// A Main Candidates table holding these jobs, so setMark can save an applied job's details.
const listed = (s, ...jobs) => { s.state.tables = { mainResults: { list: jobs } }; };
const clickIn = (s, kind) => ({ dataset: { mark: kind }, closest: () => ({ id: "mainResults", querySelectorAll: () => [], querySelector: () => null }) });

test("a mark still matches when the board lists the same places in another order", () => {
  const s = load();
  const before = job(s, "Senior Product Manager", "Austin, TX; Raleigh, NC; Atlanta, GA; Nashville, TN");
  const after = job(s, "Senior Product Manager", "Nashville, TN; Atlanta, GA; Raleigh, NC; Austin, TX");
  s.appliedJobs.set(s.resultKey(before), { at: Date.now() });
  s.saveMarks();
  assert.equal(s.markOf(after), "applied");
  assert.equal(s.isMarkedJob(after), true);
});

test("a different place, title or company is not marked", () => {
  const s = load();
  s.hiddenJobs.set(s.resultKey(job(s, "Embedded Implementation Consultant", "New York, New York, United States", "brex")), { at: Date.now(), posted: 0 });
  s.saveMarks();
  assert.equal(s.isMarkedJob(job(s, "Embedded Implementation Consultant", "Seattle, Washington, United States", "brex")), false);
  assert.equal(s.isMarkedJob(job(s, "Implementation Consultant", "New York, New York, United States", "brex")), false);
  assert.equal(s.isMarkedJob(job(s, "Embedded Implementation Consultant", "New York, New York, United States", "ramp")), false);
});

test("marking Applied saves the job's details; Hide replaces it; clearing removes both, in any place order", () => {
  const s = load();
  const before = job(s, "Senior Product Manager", "Austin, TX; Raleigh, NC");
  const after = job(s, "Senior Product Manager", "Raleigh, NC; Austin, TX");
  listed(s, before);
  s.setMark(s.resultKey(before), "applied", "Senior Product Manager at Portside", clickIn(s, "applied"));
  const saved = s.appliedJobs.get(s.resultKey(before));
  assert.equal(saved.title, "Senior Product Manager");
  assert.equal(saved.location, "Austin, TX; Raleigh, NC");
  assert.equal(saved.url, "https://boards.example/jobs/1");
  assert.ok(saved.at > 0);
  s.setMark(s.resultKey(before), "hidden", "Senior Product Manager at Portside", clickIn(s, "hidden"));
  assert.equal(s.appliedJobs.size, 0);
  assert.equal(s.markOf(before), "hidden");
  s.state.tables = {};
  s.setMark(s.resultKey(after), "", "Senior Product Manager at Portside");
  assert.equal(s.isMarkedJob(before), false);
  assert.equal(s.hiddenJobs.size + s.appliedJobs.size, 0);
});

test("Hidden marks last 90 days from the later of the posting date and the click", () => {
  const s = load();
  assert.equal(s.HIDDEN_KEEP_DAYS, s.POSTED_WITHIN_MAX_DAYS);
  const now = Date.now();
  s.hiddenJobs.set("a|old posting old click|x", { at: now - 91 * DAY, posted: now - 120 * DAY });
  s.hiddenJobs.set("a|old posting new click|x", { at: now - 5 * DAY, posted: now - 91 * DAY });
  s.hiddenJobs.set("a|young posting|x", { at: now - 80 * DAY, posted: now - 89 * DAY });
  s.hiddenJobs.set("a|undated old click|x", { at: now - 91 * DAY, posted: 0 });
  s.hiddenJobs.set("a|undated new click|x", { at: now - 10 * DAY, posted: 0 });
  assert.equal(s.pruneHidden(now), 2);
  assert.deepEqual([...s.hiddenJobs.keys()].sort(), ["a|old posting new click|x", "a|undated new click|x", "a|young posting|x"]);
});

test("Hide sticks on a listed job whose posting is already more than 90 days old", () => {
  const s = load();
  const posted = new Date(Date.now() - 91 * DAY).toISOString();
  const stale = job(s, "Executive Operator to Chief of Staff", "United States", "impact clients", posted);
  listed(s, stale);
  s.setMark(s.resultKey(stale), "hidden", "Executive Operator to Chief of Staff at Impact Clients", clickIn(s, "hidden"));
  assert.equal(s.markOf(stale), "hidden");
  s.loadMarks();
  assert.equal(s.markOf(stale), "hidden");
});

test("Applied jobs are never dropped by age and survive a reload", () => {
  const s = load();
  const now = Date.now();
  s.appliedJobs.set("acme|program manager|remote", { at: now - 400 * DAY, company: "Acme", title: "Program Manager", location: "Remote" });
  s.hiddenJobs.set("acme|other|remote", { at: now - 400 * DAY, posted: 0 });
  s.saveMarks();
  s.loadMarks();
  assert.equal(s.appliedJobs.size, 1);
  assert.equal(s.hiddenJobs.size, 0);
  assert.equal(s.appliedRows()[0].title, "Program Manager");
});

test("Done marks from before Applied and Hidden become Applied, and the old record is removed", () => {
  const s = load();
  const at = Date.now() - 200 * DAY; // older than the old 120-day Done limit: still kept as Applied
  s.localStorage.setItem(s.DONE_KEY, JSON.stringify({ marks: { "portside|senior product manager|austin tx": at }, hide: { mainResults: false, reviewResults: true }, hideChosen: true }));
  s.localStorage.removeItem(s.MARKS_KEY);
  s.loadMarks();
  assert.equal(s.markOf("portside|senior product manager|austin tx"), "applied");
  assert.equal(s.appliedJobs.get("portside|senior product manager|austin tx").at, at);
  assert.equal(s.localStorage.getItem(s.DONE_KEY), null);
  assert.ok(s.localStorage.getItem(s.MARKS_KEY));
  // Without saved details, the log reads the key's words with capitals.
  const row = s.appliedRows()[0];
  assert.deepEqual([row.company, row.title, row.location, row.partial], ["Portside", "Senior Product Manager", "Austin Tx", true]);
});

test("the log's weeks run Sunday to Saturday", () => {
  const s = load();
  const wed = new Date(2026, 11, 9, 15, 30).getTime(); // Wednesday, December 9, 2026
  assert.equal(new Date(s.weekStart(wed)).toDateString(), new Date(2026, 11, 6).toDateString());
  const sun = new Date(2026, 11, 6, 0, 5).getTime();
  assert.equal(s.weekStart(sun), new Date(2026, 11, 6).getTime());
  const sat = new Date(2026, 11, 12, 23, 59).getTime();
  assert.equal(s.weekStart(sat), new Date(2026, 11, 6).getTime());
});

test("a Main job marked Applied or Hidden does not count as new, so it does not chime", () => {
  const s = loadScanner(undefined, { exports: ["hiddenJobs", "saveMarks", "resultKey", "baseJob", "state", "trackMainMatches", "seenMainMatches"] });
  s.state.newMain = new Set();
  const marked = job(s, "Senior Program Manager", "Austin, TX; Raleigh, NC");
  s.hiddenJobs.set(s.resultKey(marked), { at: Date.now(), posted: 0 });
  s.saveMarks();
  // The repost lists the places in another order, so the match history does not know it.
  const repost = job(s, "Senior Program Manager", "Raleigh, NC; Austin, TX");
  assert.equal(s.trackMainMatches([repost]), false);
  assert.equal(s.state.newMain.size, 0);
  const fresh = job(s, "Director, PMO", "Remote, US");
  assert.equal(s.trackMainMatches([fresh]), true);
  assert.equal(s.state.newMain.size, 1);
  // Seen today, so the next scan does not count it again.
  assert.equal(s.trackMainMatches([fresh]), false);
});

test("Done marks are moved to Applied when the page first loads", () => {
  const store = new Map([["jobSearchEngineCriteria_v1:doneMarks", JSON.stringify({ marks: { "acme|program manager|remote": 1000 } })]]);
  const localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: () => null, length: 0 };
  const s = loadScanner(undefined, { exports: ["markOf"], globals: { localStorage } });
  assert.equal(s.markOf("acme|program manager|remote"), "applied");
  assert.equal(store.has("jobSearchEngineCriteria_v1:doneMarks"), false);
  assert.equal(JSON.parse(store.get("jobSearchEngineCriteria_v1:jobMarks")).applied["acme|program manager|remote"].at, 1000);
});

test("Done marks written by an older tab after the move join as Applied without changing existing marks", () => {
  const s = load();
  s.appliedJobs.set("a|kept|x", { at: 5, title: "Kept" });
  s.hiddenJobs.set("a|passed|x", { at: Date.now(), posted: 0 });
  s.saveMarks();
  s.localStorage.setItem(s.DONE_KEY, JSON.stringify({ marks: { "a|kept|x": 9, "a|passed|x": 9, "a|late|x": 7 } }));
  s.loadMarks();
  assert.equal(s.appliedJobs.get("a|kept|x").title, "Kept");
  assert.equal(s.markOf("a|passed|x"), "hidden");
  assert.equal(s.appliedJobs.get("a|late|x").at, 7);
  assert.equal(s.localStorage.getItem(s.DONE_KEY), null);
});

test("Undo takes back a mark, and an earlier Applied record returns with its date and details", () => {
  const s = loadScanner(undefined, { exports: [...EXPORTS, "undoMark"] });
  const role = job(s, "Senior Program Manager", "Remote, US");
  const key = s.resultKey(role), label = "Senior Program Manager at Portside";
  listed(s, role);
  s.setMark(key, "applied", label, clickIn(s, "applied"));
  s.undoMark();
  assert.equal(s.appliedJobs.size + s.hiddenJobs.size, 0);
  const first = { at: 1000, title: "Senior Program Manager", company: "Portside", url: "https://boards.example/jobs/1" };
  s.appliedJobs.set(key, first);
  s.setMark(key, "hidden", label, clickIn(s, "hidden"));
  assert.equal(s.markOf(role), "hidden");
  s.undoMark();
  assert.equal(s.hiddenJobs.size, 0);
  assert.deepEqual({ ...s.appliedJobs.get(key) }, first);
  // A second Undo has nothing to take back.
  s.undoMark();
  assert.equal(s.appliedJobs.size, 1);
});

test("Undo on a grouped job restores the mark that sat on another of its postings", () => {
  const s = loadScanner(undefined, { exports: [...EXPORTS, "undoMark"] });
  const austin = job(s, "Senior Program Manager", "Austin, TX"), denver = job(s, "Senior Program Manager", "Denver, CO");
  austin.alternatePostings = [denver];
  listed(s, austin);
  s.appliedJobs.set(s.resultKey(denver), { at: 1000, title: "Senior Program Manager" });
  s.setMark(s.resultKey(austin), "hidden", "Senior Program Manager at Portside", clickIn(s, "hidden"));
  assert.deepEqual([...s.appliedJobs.keys()], []);
  s.undoMark();
  assert.deepEqual([...s.appliedJobs.keys()], [s.resultKey(denver)]);
  assert.equal(s.hiddenJobs.size, 0);
});

test("each mark button names its action and its job, and shows when it is set", () => {
  const s = loadScanner(undefined, { exports: [...EXPORTS, "markButtons"] });
  const role = job(s, "Senior Program Manager", "Remote, US");
  const plain = s.markButtons(role);
  assert.match(plain, /aria-pressed="false" aria-label="I applied: Senior Program Manager at Portside"/);
  assert.match(plain, /<span>I applied<\/span>/);
  assert.match(plain, /<span>Hide<\/span>/);
  s.hiddenJobs.set(s.resultKey(role), { at: Date.now(), posted: 0 });
  s.saveMarks();
  assert.match(s.markButtons(role), /aria-pressed="true" aria-label="Hidden: [^"]+">.*<span>Hidden<\/span>/);
});
