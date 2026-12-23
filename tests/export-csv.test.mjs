// The results CSV: jobs still to review and jobs marked Applied, from Main Candidates and the
// Review Queue. Hidden jobs are left out, and cleared jobs too unless they were applied to.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const load = () => loadScanner(undefined, { exports: ["exportRows", "appliedAt", "markOf", "clearedJobs", "state", "baseJob",
  "resultKey", "appliedJobs", "hiddenJobs", "saveMarks"] });
const job = (s, title, location = "Remote, US", titleMatch = "primary") =>
  Object.assign(s.baseJob("acme", title, "greenhouse", "", location, "", "", null, "remote", "Acme"), { titleMatch });
const listed = s => s.exportRows().map(({ job, list }) => `${list}: ${job.title}: ${s.markOf(job) || "open"}`);

function seeded() {
  const s = load();
  const mainJobs = ["Program Manager", "Portfolio Director", "Chief of Staff"].map(t => job(s, t));
  const reviewJobs = [job(s, "Operations Lead"), job(s, "Delivery Director"), job(s, "PMO Analyst"), job(s, "Office Planner", "Remote, US", "")];
  s.state.main = mainJobs;
  s.state.review = reviewJobs;
  const apply = j => s.appliedJobs.set(s.resultKey(j), { at: Date.UTC(2026, 11, 22, 20) });
  const hide = j => s.hiddenJobs.set(s.resultKey(j), { at: Date.now(), posted: 0 });
  return { s, mainJobs, reviewJobs, apply, hide };
}

test("exports applied and unmarked jobs from both lists, never hidden ones", () => {
  const { s, mainJobs, reviewJobs, apply, hide } = seeded();
  apply(mainJobs[0]); hide(mainJobs[1]);
  apply(reviewJobs[0]); hide(reviewJobs[1]);
  s.saveMarks();
  assert.deepEqual([...listed(s)].sort(), [
    "Main: Chief of Staff: open", "Main: Program Manager: applied",
    "Review: close match: Operations Lead: applied", "Review: close match: PMO Analyst: open",
    "Review: other role: Office Planner: open"
  ]);
});

test("with every job marked, the applied ones still export; with every job hidden, nothing does", () => {
  const { s, mainJobs, reviewJobs, apply, hide } = seeded();
  apply(mainJobs[0]);
  [...mainJobs.slice(1), ...reviewJobs].forEach(hide);
  s.saveMarks();
  assert.deepEqual([...listed(s)], ["Main: Program Manager: applied"]);
  s.appliedJobs.clear();
  hide(mainJobs[0]);
  s.saveMarks();
  assert.equal(s.exportRows().length, 0);
});

test("clearing a list drops its unmarked jobs from the export and keeps the applied ones", () => {
  const { s, mainJobs, apply } = seeded();
  apply(mainJobs[0]);
  s.saveMarks();
  for (const j of mainJobs) s.clearedJobs.main.set(s.resultKey(j), Date.now());
  assert.deepEqual([...listed(s)].filter(x => x.startsWith("Main")), ["Main: Program Manager: applied"]);
});

test("the applied date is found when the board lists the places in another order", () => {
  const s = load();
  s.appliedJobs.set(s.resultKey(job(s, "Program Manager", "Austin, TX; Raleigh, NC")), { at: 1234 });
  s.saveMarks();
  assert.equal(s.appliedAt(job(s, "Program Manager", "Raleigh, NC; Austin, TX")), 1234);
  assert.equal(s.appliedAt(job(s, "Program Manager", "Boston, MA")), 0);
});
