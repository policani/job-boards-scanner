// Lower minimum with extra pay (2026-12-12): a posted range that tops out below the salary
// minimum still passes when it reaches the lower minimum and the description offers a checked
// kind of extra pay (equity or bonus). Words that only look like extra pay do not count.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { analyzeJob, baseJob, extraPayKinds } = loadScanner(undefined, { exports: ["analyzeJob", "baseJob", "extraPayKinds"] });

const stats = () => new Proxy({}, { get: () => 0, set: () => true });
const criteria = {
  titleStrong: ["Project Manager"], titleModerate: [], seniorityTerms: ["Senior", "Director"],
  bodyEvidence: ["roadmap", "dependencies", "risk management"],
  titleExclude: [], bodyExclude: [], employerExclude: []
};
const settings = (extra = {}) => ({ scoreMain: 75, scoreReview: 30, compFloor: 170000, compFloorExtra: 150000, extraEquity: true, extraBonus: true,
  locationCountry: "United States", locationTypes: { remote: true }, ...extra });
const pay = (low, high) => ({ low, high, display: `$${low} - $${high}`, currency: "USD", from: "field" });
const duties = "Own the roadmap, track dependencies and lead risk management.";
const job = (title, comp, extraText = "") => baseJob("acme", title, "greenhouse", "", "Remote, US", "", `${duties} ${extraText}`, comp, "remote", "Acme");
const kinds = (text, extra = {}) => [...extraPayKinds(text, settings(extra))];

test("pay below the minimum passes at the lower minimum when the job offers equity", () => {
  const out = analyzeJob(job("Senior Project Manager", pay(130000, 160000), "This role will receive a competitive salary + benefits + equity."), settings(), criteria, stats());
  assert.notEqual(out.bucket, "suppressed");
  assert.equal(out.gates.salary, true);
  assert.deepEqual([...out.parts.pay.extra], ["equity"]);
  assert.ok(out.signals.includes("posted salary meets the minimum with equity"));
});

test("a bonus counts the same way, and both kinds are listed when both are offered", () => {
  const bonus = analyzeJob(job("Senior Project Manager", pay(120000, 160000), "Salary range of $120,000 - $160,000 + bonus + benefits."), settings(), criteria, stats());
  assert.deepEqual([...bonus.parts.pay.extra], ["bonus"]);
  const both = analyzeJob(job("Senior Project Manager", pay(120000, 160000), "We provide a competitive mix of salary, performance bonus, and equity."), settings(), criteria, stats());
  assert.deepEqual([...both.parts.pay.extra], ["equity", "bonus"]);
});

test("pay below the minimum with no extra pay is still screened out", () => {
  const out = analyzeJob(job("Senior Project Manager", pay(130000, 160000), "Medical, dental and vision coverage."), settings(), criteria, stats());
  assert.equal(out.bucket, "suppressed");
  assert.equal(out.stop, "pay");
});

test("pay below the lower minimum is screened out even with equity", () => {
  const out = analyzeJob(job("Senior Project Manager", pay(110000, 140000), "Salary plus equity."), settings(), criteria, stats());
  assert.equal(out.bucket, "suppressed");
});

test("with the lower minimum off, extra pay changes nothing", () => {
  const out = analyzeJob(job("Senior Project Manager", pay(130000, 160000), "Salary plus equity."), settings({ compFloorExtra: 0 }), criteria, stats());
  assert.equal(out.bucket, "suppressed");
});

test("an unchecked kind of extra pay does not count", () => {
  const out = analyzeJob(job("Senior Project Manager", pay(130000, 160000), "Annual bonus included."), settings({ extraBonus: false }), criteria, stats());
  assert.equal(out.bucket, "suppressed");
  assert.deepEqual(kinds("Annual bonus and RSUs.", { extraBonus: false }), ["equity"]);
});

test("pay at the minimum is unchanged and carries no extra-pay note", () => {
  const out = analyzeJob(job("Senior Project Manager", pay(150000, 180000), "Salary plus equity."), settings(), criteria, stats());
  assert.equal(out.gates.salary, true);
  assert.equal(out.parts.pay.extra, undefined);
  assert.ok(out.signals.includes("posted salary meets minimum"));
});

test("pay that passes only with extra pay does not stand in for level", () => {
  const out = analyzeJob(job("Project Manager", pay(130000, 160000), "Salary plus equity."), settings(), criteria, stats());
  assert.equal(out.gates.salary, true);
  assert.equal(out.gates.seniority, false);
  assert.equal(out.parts.level.byPay, undefined);
});

test("words that only look like extra pay are not counted", () => {
  for (const text of [
    "Bonus points for SQL experience.",
    "Experience with Tableau is a bonus.",
    "We are committed to diversity, equity and inclusion.",
    "We review internal pay equity every year.",
    "Prior private equity portfolio work preferred.",
    "Our Employee Referral Bonus program rewards you for bringing great people.",
    "We value inclusion and equity across our teams.",
  ]) assert.deepEqual(kinds(text), [], text);
});

test("common ways postings name equity and bonuses are found", () => {
  assert.deepEqual(kinds("Competitive compensation + bonus + stock options + benefits."), ["equity", "bonus"]);
  assert.deepEqual(kinds("Potential target bonus and restricted stock units (RSUs)."), ["equity", "bonus"]);
  assert.deepEqual(kinds("US base salary range: $160,000 - $275,000, plus equity."), ["equity"]);
  assert.deepEqual(kinds("Eligible for an annual bonus."), ["bonus"]);
});

test("ambiguous or excluded equity does not qualify for the lower salary floor", () => {
  const onlyEquity = settings({ extraBonus: false });
  for (const description of [
    "Promote accessibility and equity across our programs.",
    "Our health equity plan reduces barriers to care.",
    "Our mission centers fairness, inclusion, and equity.",
    "We value fair compensation and equity across the organization.",
    "Experience designing equity compensation programs.",
    "Administer stock options and RSUs for our clients.",
    "No equity compensation is offered.",
    "This role is not eligible for stock options.",
    "Stock options: N/A.",
    "RSUs are not available for this role."
  ]) {
    assert.deepEqual([...extraPayKinds(description, onlyEquity)], [], description);
    const out = analyzeJob(job("Senior Project Manager", pay(130000, 160000), description), onlyEquity, criteria, stats());
    assert.equal(out.stop, "pay", description);
  }
});

test("explicit equity offers qualify even when the posting also mentions inclusion", () => {
  for (const description of [
    "Promote accessibility and equity across the company. We offer equity to all employees.",
    "This role is eligible for equity grants.",
    "Equity: Included.",
    "Senior Project Manager - base salary and equity.",
    "Base salary range: $130,000.50 to $160,000.75, plus benefits and equity."
  ]) assert.deepEqual(kinds(description, { extraBonus: false }), ["equity"], description);
});
