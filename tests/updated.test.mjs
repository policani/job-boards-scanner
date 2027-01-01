// The Updated tag: an older job that changed, came back, reopened under a new number or was first
// listed in the last 24 hours. Every reason, and everything that must not earn the tag.
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const HOUR = 3600000, DAY = 24 * HOUR, now = Date.now();
const ago = h => new Date(now - h * HOUR).toISOString();
const s = loadScanner(undefined, { globals: { indexedDB: undefined }, exports: ["withUpdate", "updateReason", "isNewJob", "greenhouseJob", "boardHistory", "historyFacts", "jobAgeCell",
  "trackMainMatches", "state", "appliedJobs", "hiddenJobs", "postingMark", "setMark", "fillAppliedDetails", "saveMarks", "loadMarks", "resultKey", "hiringSummary", "hiringJob"] });

const job = (n, more = {}) => ({ company: "Acme", title: `Program Manager ${n}`, location: "Austin, TX", source: "ashby",
  url: `https://jobs.ashbyhq.com/acme/${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`, posted: ago(24 * 20), body: `Lead program ${n}. Work with every team.`, ...more });
const ten = (more = {}) => Array.from({ length: 10 }, (_, n) => job(n, more));
const WHY = ["", "edited", "first", "reposted", "again"];
// Runs checks in order, each [hours ago, jobs, options], and returns the last check's reasons by title.
function checks(...list) {
  let rec = null, tags = new Map(), jobs = [];
  for (const [hours, listed, options = {}] of list) {
    jobs = listed;
    ({ rec, tags } = s.boardHistory.update(rec, listed.map(s.historyFacts), { now: now - hours * HOUR, ...options }));
  }
  return Object.fromEntries(jobs.map(j => [j.title, WHY[tags.get(s.historyFacts(j).id)?.[1] || 0]]).filter(([, why]) => why));
}

test("a board's first check only learns its jobs", () => {
  assert.deepEqual(checks([0, ten()]), {});
});

test("edited: title, place, pay or description differs from the last check", () => {
  const changes = [{ title: "Senior Program Manager" }, { location: "Remote, US" }, { body: "A different description." }];
  for (const change of changes) {
    const after = ten(); Object.assign(after[3], change);
    assert.deepEqual(checks([5, ten()], [0, after]), { [after[3].title]: "edited" }, JSON.stringify(change));
  }
  const pay = high => ten({ comp: { low: 100000, high, currency: "USD" } });
  const raised = pay(150000); raised[2].comp = { low: 100000, high: 180000, currency: "USD" };
  assert.deepEqual(checks([5, pay(150000)], [0, raised]), { "Program Manager 2": "edited" });
  // The tag lasts 24 hours from the check that found it.
  const after = ten(); after[3].body = "A different description.";
  assert.deepEqual(checks([30, ten()], [20, after], [0, after]), { "Program Manager 3": "edited" });
  assert.deepEqual(checks([40, ten()], [25, after], [0, after]), {});
});

test("spacing, punctuation, place order and tracking links are not edits, and neither is a description read for the first time", () => {
  const before = ten({ location: "Austin, TX; Raleigh, NC", body: "Lead programs. See https://a.co/x?utm=1 #LI-AB1" });
  const after = ten({ location: "Raleigh, NC; Austin, TX", body: "Lead  programs - see https://a.co/x?utm=2 #LI-CD2" });
  after[1].title = "Program  Manager 1 ";
  assert.deepEqual(checks([5, before], [0, after]), {});
  const unread = ten({ body: "" }), one = ten({ body: "" }); one[4].body = "Now read.";
  assert.deepEqual(checks([5, unread], [0, one]), {});
});

test("listed again: gone from two checks at least six hours apart, then back", () => {
  const without = ten().slice(1);
  assert.deepEqual(checks([30, ten()], [20, without], [10, without], [0, ten()]), { "Program Manager 0": "again" });
  assert.deepEqual(checks([20, ten()], [10, without], [0, ten()]), {}, "one missed check is not a closing");
  assert.deepEqual(checks([20, ten()], [3, without], [2, without], [0, ten()]), {}, "two checks close together are not either");
});

test("reposted: the same title and place under a new number, after the old one left", () => {
  const again = [...ten().slice(1), { ...job(50), title: "Program Manager 0" }];
  assert.deepEqual(checks([5, ten()], [0, again]), { "Program Manager 0": "reposted" });
  // Two openings with one title, both still listed: the second is not a repost.
  const both = [...ten(), { ...job(50), title: "Program Manager 0", posted: ago(26) }];
  assert.deepEqual(checks([5, ten()], [0, both]), {});
});

test("first listed: an older date, yet absent when the board was last checked", () => {
  assert.deepEqual(checks([5, ten()], [0, [...ten(), job(60, { posted: ago(24 * 9) })]]), { "Program Manager 60": "first" });
  assert.deepEqual(checks([5, ten()], [0, [...ten(), job(60, { posted: ago(26) })]]), {}, "the date could be the day it was published");
  assert.deepEqual(checks([24 * 5, ten()], [0, [...ten(), job(60, { posted: ago(24 * 9) })]]), {}, "after days without a check, when it appeared is unknown");
});

test("a board-wide save tags only the jobs whose own content changed", () => {
  const saved = ten({ updatedAt: ago(2) });
  assert.deepEqual(checks([0, saved]), {});
  const one = ten({ updatedAt: ago(2) }); one[6].title = "Lead Program Manager";
  assert.deepEqual(checks([5, ten()], [0, one]), { "Lead Program Manager": "edited" });
  // A company paragraph added to every description is a board-wide change too.
  assert.deepEqual(checks([5, ten()], [0, ten({ body: "New company paragraph." })]), {});
  // A few edited jobs are each tagged from the board's own date, without an earlier check.
  const few = ten(); few[1].updatedAt = ago(3); few[2].updatedAt = ago(30);
  assert.deepEqual(checks([0, few]), { "Program Manager 1": "edited" });
});

test("a failed, empty or partial check never counts as closing", () => {
  assert.deepEqual(checks([30, ten()], [20, []], [10, []], [0, ten()]), {});
  const some = ten().slice(5);
  assert.deepEqual(checks([30, ten()], [20, some, { full: false }], [10, some, { full: false }], [0, ten()]), {});
  const rec = s.boardHistory.update(null, ten().map(s.historyFacts), { now }).rec;
  assert.equal(s.boardHistory.update(rec, [], { now }).rec, rec);
});

test("a new scanner version may read a board differently, so its first check compares no text", () => {
  const after = ten(); after[3].location = "Austin, Texas";
  assert.deepEqual(checks([5, ten(), { readers: "1" }], [0, after, { readers: "2" }]), {});
});

test("an unchanged board is not saved again for hours, and closed jobs are dropped after 90 days", () => {
  const facts = ten().map(s.historyFacts);
  const first = s.boardHistory.update(null, facts, { now: now - 3 * HOUR });
  assert.equal(first.save, true);
  assert.equal(s.boardHistory.update(first.rec, facts, { now }).save, false);
  assert.equal(s.boardHistory.update(first.rec, facts, { now: now + 4 * HOUR }).save, true);
  let rec = s.boardHistory.update(first.rec, facts.slice(1), { now }).rec;
  assert.equal(rec.gone.length, 1);
  rec = s.boardHistory.update(rec, facts.slice(1), { now: now + 91 * DAY }).rec;
  assert.equal(rec.gone.length, 0);
});

test("a New job is never also Updated, and the posting date and age stay the board's", () => {
  const changed = { changedAt: ago(1), changeWhy: "edited" };
  assert.equal(s.updateReason({ posted: ago(2), ...changed }), "");
  assert.equal(s.updateReason({ posted: ago(48), ...changed }), "edited");
  assert.equal(s.updateReason({ posted: ago(48), changedAt: ago(25), changeWhy: "edited" }), "");
  const cell = s.jobAgeCell({ posted: ago(24 * 20), ...changed });
  assert.match(cell, /20d.*title="The job was edited in the last 24 hours\.">Updated</);
  assert.doesNotMatch(cell, /tag-new|Newly seen/);
  for (const [why, words] of [["again", /left this board, then came back/], ["reposted", /under a new number/], ["first", /First listed/]])
    assert.match(s.jobAgeCell({ posted: ago(99), changedAt: ago(1), changeWhy: why }), words);
});

test("an edit within a day of posting is part of publishing", () => {
  assert.notEqual(s.withUpdate({ posted: ago(24 * 18) }, ago(3)).updatedAt, undefined);
  assert.equal(s.withUpdate({ posted: ago(24 * 18) }, ago(24 * 18 - 2)).updatedAt, undefined);
  assert.equal(s.withUpdate({ posted: "" }, ago(3)).updatedAt, undefined);
});

test("note tags a Greenhouse job the board says was edited, and leaves feeds alone", async () => {
  const read = (id, edited) => s.greenhouseJob("acme", { id, title: "Program Manager", first_published: ago(24 * 18), updated_at: ago(edited), location: { name: "Remote" }, absolute_url: `https://job-boards.greenhouse.io/acme/jobs/${id}` }, 30);
  const jobs = [read(1, 5), read(2, 200), read(3, 200), read(4, 200)];
  await s.boardHistory.note({ platform: "greenhouse", slug: "acme" }, jobs);
  assert.deepEqual(jobs.map(s.updateReason), ["edited", "", "", ""]);
  const feed = [job(1, { updatedAt: ago(1) })];
  await s.boardHistory.note({ platform: "remotive", slug: "all" }, feed);
  assert.equal(feed[0].changeWhy, undefined);
});

test("an Updated job never plays the new-match sound", () => {
  s.state.newMain = new Set();
  assert.equal(s.trackMainMatches([job(70, { changedAt: ago(1), changeWhy: "again" })]), false);
  assert.equal(s.trackMainMatches([job(71)]), true);
  assert.equal(s.trackMainMatches([job(72, { posted: ago(1), changedAt: ago(1), changeWhy: "edited" })]), true);
});

test("Applied and Hidden stay when the employer edits the title or place, and removing the mark works", () => {
  for (const mark of ["applied", "hidden"]) {
    const before = job(80 + mark.length), after = { ...before, title: "Retitled role", location: "Boston, MA" };
    s.setMark(s.resultKey(before), mark, before.title, null, before);
    s.loadMarks(); // as after a page reload
    assert.equal(s.postingMark(after), mark);
    assert.equal(s.postingMark(job(99)), "");
    s.setMark(s.resultKey(after), "", after.title, null, after);
    assert.equal(s.postingMark(after), "");
    assert.equal(s.postingMark(before), "");
  }
});

test("marks saved before this release learn their posting the next time the job is listed", () => {
  const before = job(90), after = { ...before, title: "Retitled role" };
  s.hiddenJobs.set(s.resultKey(before), { at: now, posted: now });
  s.saveMarks();
  assert.equal(s.postingMark(after), "");
  s.fillAppliedDetails([before]);
  assert.equal(s.postingMark(after), "hidden");
});

test("the map's rows carry the same reason", () => {
  const row = s.hiringSummary(job(95, { remote: "onsite", changedAt: ago(1), changeWhy: "reposted" }), "Austin, TX");
  assert.equal(s.updateReason(s.hiringJob({ ...row, id: "x" })), "reposted");
});

test("a fresh Greenhouse job is New on the map too", () => {
  const row = s.hiringSummary(job(96, { source: "greenhouse", postedDateBasis: "published", remote: "onsite", posted: ago(3), changedAt: ago(1), changeWhy: "edited" }), "Austin, TX");
  const shown = s.hiringJob({ ...row, source: undefined, id: "y" });
  assert.equal(s.isNewJob({ ...shown, source: "greenhouse" }), true);
  assert.equal(s.updateReason({ ...shown, source: "greenhouse" }), "");
});
