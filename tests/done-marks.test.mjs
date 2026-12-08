// Done marks match the same company and title with the same places listed in any order.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const load = () => loadScanner(undefined, { exports: ["doneJobs", "isDoneJob", "setDone", "saveDone", "resultKey", "baseJob", "state"] });
const job = (s, title, location, company = "portside") =>
  s.baseJob(company, title, "greenhouse", "", location, "", "", null, "hybrid", "Portside");

test("a mark still matches when the board lists the same places in another order", () => {
  const s = load();
  const before = job(s, "Senior Product Manager", "Austin, TX; Raleigh, NC; Atlanta, GA; Nashville, TN");
  const after = job(s, "Senior Product Manager", "Nashville, TN; Atlanta, GA; Raleigh, NC; Austin, TX");
  s.doneJobs.set(s.resultKey(before), Date.now());
  s.saveDone();
  assert.equal(s.isDoneJob(after), true);
});

test("a different place, title or company is not done", () => {
  const s = load();
  s.doneJobs.set(s.resultKey(job(s, "Embedded Implementation Consultant", "New York, New York, United States", "brex")), Date.now());
  s.saveDone();
  assert.equal(s.isDoneJob(job(s, "Embedded Implementation Consultant", "Seattle, Washington, United States", "brex")), false);
  assert.equal(s.isDoneJob(job(s, "Implementation Consultant", "New York, New York, United States", "brex")), false);
  assert.equal(s.isDoneJob(job(s, "Embedded Implementation Consultant", "New York, New York, United States", "ramp")), false);
});

test("unmarking clears the mark saved under the other order too", () => {
  const s = load();
  const before = job(s, "Senior Product Manager", "Austin, TX; Raleigh, NC");
  const after = job(s, "Senior Product Manager", "Raleigh, NC; Austin, TX");
  s.doneJobs.set(s.resultKey(before), Date.now());
  s.saveDone();
  s.state.tables = {};
  s.setDone(s.resultKey(after), false, "Senior Product Manager at Portside");
  assert.equal(s.isDoneJob(after), false);
  assert.equal(s.isDoneJob(before), false);
  assert.equal(s.doneJobs.size, 0);
});
