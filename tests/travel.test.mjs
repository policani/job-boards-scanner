// Travel: how much travel a posting asks for, read from its description, and the Travel limit.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const s = loadScanner(undefined, { exports: ["travelOf", "travelLabel", "travelPercent", "travelBucket", "analyzeJob", "baseJob", "words", "TRAVEL_STOPS"] });
const read = text => s.travelLabel(s.travelOf(s.words(text)));

test("percentages, ranges and caps are read as written", () => {
  assert.equal(read("This position requires travel up to 30% of the time."), "Up to 30%");
  assert.equal(read("<p>Ability to travel 10%–20%</p>"), "10–20%");
  assert.equal(read("Willing to travel 20-30% of the time."), "20–30%");
  assert.equal(read("Travel expectation: Approximately 25%"), "About 25%");
  assert.equal(read("Travel to customers 20% of the time."), "20%");
  assert.equal(read("approximately 25% travel is anticipated to help you connect in person."), "About 25%");
  assert.equal(read("Field sales role with 25% travel required."), "25%");
  assert.equal(read("The role offers flexibility for travel (up to ~30%) when needed."), "Up to 30%");
});

test("wording without a percentage", () => {
  assert.equal(read("No travel required."), "None");
  assert.equal(read("Occasional travel will be required."), "Occasional");
  assert.equal(read("Role requires regular travel to client sites."), "Frequent");
  assert.equal(read("Ability to travel as needed to support customers."), "Yes");
  assert.equal(read("Travel as necessary to build customer relationships."), "Yes");
  assert.equal(read("We build great software."), "Unknown");
});

test("travel that isn't a requirement is skipped", () => {
  assert.equal(read("Benefits: Employee Travel Credits, health coverage and more."), "Unknown");
  assert.equal(read("Global Travel Medical Insurance. Life & Accident Insurance."), "Unknown");
  assert.equal(read("Budget for intra-office travel. Weekly coffee stipend. 100% medical, dental & vision insurance coverage."), "Unknown");
  assert.equal(read("Arrange domestic and international travel and manage candidate reimbursements."), "Unknown");
  assert.equal(read("Experience in the Tech, Travel, or Gig Economy sectors."), "Unknown");
});

test("the limit compares a reading's highest figure; no percentage counts as 0%", () => {
  const pct = text => s.travelPercent(s.travelOf(s.words(text)));
  assert.equal(pct("Ability to travel 10-25%."), 25);
  assert.equal(pct("Travel up to 50% is required."), 50);
  assert.equal(pct("Role requires regular travel to client sites."), 0);
  assert.equal(pct("Nothing about it."), 0);
  assert.deepEqual([...s.TRAVEL_STOPS], [0, 5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
});

test("a job above the Travel limit is screened out; unstated travel always passes", () => {
  const stats = new Proxy({}, { get: () => 0, set: () => true });
  const criteria = { titleStrong: ["Program Manager"], titleModerate: [], seniorityTerms: [], bodyEvidence: [], titleExclude: [], bodyExclude: [], employerExclude: [] };
  const pay = { low: 180000, high: 200000, display: "$180,000 - $200,000", currency: "USD", from: "field" };
  const settings = travelMax => ({ scoreMain: 60, scoreReview: 30, compFloor: 170000, locationCountry: "United States", locationTypes: { remote: true }, travelMax });
  const job = body => s.baseJob("acme", "Program Manager", "greenhouse", "", "Remote, US", "", body, pay, "remote", "Acme");
  const heavy = job("Travel up to 40% is required.");
  assert.equal(s.analyzeJob(heavy, settings(30), criteria, stats).reason, "more travel than your Travel limit");
  assert.equal(s.analyzeJob(heavy, settings(30), criteria, stats).stop, "travel");
  // Salary, location and travel each count as their own stop.
  const lowPay = s.baseJob("acme", "Program Manager", "greenhouse", "", "Remote, US", "", "Travel up to 40% is required.", { ...pay, low: 90000, high: 100000 }, "remote", "Acme");
  assert.equal(s.analyzeJob(lowPay, settings(30), criteria, stats).stop, "pay");
  // Salary is checked before location: a low-paying job outside your location stops at salary.
  const lowPayAbroad = s.baseJob("acme", "Program Manager", "greenhouse", "", "London, United Kingdom", "", "", { ...pay, low: 90000, high: 100000 }, "onsite", "Acme");
  assert.equal(s.analyzeJob(lowPayAbroad, settings(100), criteria, stats).stop, "pay");
  const paidAbroad = s.baseJob("acme", "Program Manager", "greenhouse", "", "London, United Kingdom", "", "", pay, "onsite", "Acme");
  assert.equal(s.analyzeJob(paidAbroad, settings(100), criteria, stats).stop, "place");
  // Score comes first: a job off your title lists stops at score even when it is also excluded,
  // underpaid or outside your location; a job that scores stops at the hard stop.
  const offList = s.baseJob("acme", "Warehouse Associate", "greenhouse", "", "London, United Kingdom", "", "", { ...pay, low: 30000, high: 40000 }, "onsite", "Acme");
  const excluding = { ...criteria, titleExclude: ["Warehouse", "Program Manager"] };
  assert.equal(s.analyzeJob(offList, settings(100), excluding, stats).stop, "score");
  const listedExcluded = s.baseJob("acme", "Program Manager, Warehouse", "greenhouse", "", "Remote, US", "", "", pay, "remote", "Acme");
  assert.equal(s.analyzeJob(listedExcluded, settings(100), { ...criteria, employerExclude: ["acme"] }, stats).stop, "hard");
  const kept = s.analyzeJob(heavy, settings(40), criteria, stats);
  assert.notEqual(kept.bucket, "suppressed");
  assert.equal(kept.travel.kind, "upto");
  assert.equal(s.analyzeJob(heavy, settings(100), criteria, stats).bucket, kept.bucket);
  assert.notEqual(s.analyzeJob(job("Frequent travel to client sites."), settings(0), criteria, stats).bucket, "suppressed");
  assert.notEqual(s.analyzeJob(job("A great team."), settings(0), criteria, stats).bucket, "suppressed");
});

test("Analytics groups readings into travel bands", () => {
  const band = text => s.travelBucket(s.travelOf(s.words(text)));
  assert.equal(band("Travel up to 25%."), "25% or less");
  assert.equal(band("Ability to travel 25-50%."), "26–50%");
  assert.equal(band("Travel 60% of the time."), "Over 50%");
  assert.equal(band("Ability to travel as needed."), "Yes, amount not stated");
});
