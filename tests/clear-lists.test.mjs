// Clear empties Main Candidates or the Review Queue without marking jobs Applied or Hidden; each list keeps its
// own cleared record for 30 days. Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const load = () => loadScanner(undefined, { exports: ["clearedJobs", "notCleared", "pruneCleared", "clearList",
  "undoClear", "loadCleared", "saveCleared", "shownCandidates", "state", "baseJob", "resultKey", "appliedJobs", "hiddenJobs"] });
const job = (s, title) => s.baseJob("acme", title, "greenhouse", "", "Remote, US", "", "", null, "remote", "Acme");
const DAY = 24 * 60 * 60 * 1000;

test("clearing Main hides those jobs from Main only and marks nothing Applied or Hidden", () => {
  const s = load();
  const a = job(s, "Senior Program Manager"), b = job(s, "Portfolio Director");
  s.state.main = [a, b];
  s.state.review = [];
  s.state.tables = { mainResults: { list: [a, b] } };
  s.clearList("mainResults");
  assert.equal(s.clearedJobs.main.size, 2);
  assert.equal(s.clearedJobs.review.size, 0);
  assert.equal(s.appliedJobs.size + s.hiddenJobs.size, 0);
  assert.equal(s.shownCandidates().main.length, 0);
  // The same job showing up in the Review Queue (say, after a keyword change) is still listed there.
  assert.equal(s.notCleared("review", [a]).length, 1);
});

test("a job found again after Clear stays out of that list; a new job shows", () => {
  const s = load();
  const a = job(s, "Senior Program Manager");
  s.state.main = [a];
  s.state.review = [];
  s.state.tables = { mainResults: { list: [a] } };
  s.clearList("mainResults");
  const again = job(s, "Senior Program Manager");
  const fresh = job(s, "Chief of Staff");
  assert.deepEqual(s.notCleared("main", [again, fresh]).map(j => j.title), ["Chief of Staff"]);
});

test("Undo restores exactly the jobs from the last Clear", () => {
  const s = load();
  const a = job(s, "Program Manager");
  s.state.main = [];
  s.state.review = [a];
  s.state.tables = { reviewResults: { list: [a] } };
  s.clearList("reviewResults");
  assert.equal(s.clearedJobs.review.size, 1);
  s.undoClear("reviewResults");
  assert.equal(s.clearedJobs.review.size, 0);
});

test("cleared records are saved, reloaded and dropped after 90 days, the longest Posted within", () => {
  const s = load();
  const now = Date.now();
  s.clearedJobs.main.set("fresh|key|x", now - 89 * DAY);
  s.clearedJobs.review.set("old|key|x", now - 91 * DAY);
  s.saveCleared();
  s.loadCleared();
  assert.ok(s.clearedJobs.main.has("fresh|key|x"));
  assert.ok(!s.clearedJobs.review.has("old|key|x"));
});
