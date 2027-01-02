// Pay read from job descriptions (parseComp). Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { parseComp, payRange } = loadScanner(undefined, { exports: ["parseComp", "payRange"] });
const range = text => { const c = parseComp(text); return c ? [c.low, c.high] : null; };

test("Colorado's pay law number is not read as pay (Ping Identity posting)", () => {
  assert.deepEqual(range("Compensation Range: $150,000 - $170,000 In accordance with Colorado's Equal Pay for Equal Work Act (SB 19-085) the approximate compensation range for this role in Colorado is listed above."), [150000, 170000]);
});

test("bare small numbers beside pay words are not hourly pay", () => {
  assert.equal(parseComp("Pay band 10-15 applies to this level."), null);
});

test("a pay mention does not turn nearby dates, legal codes or counts into pay", () => {
  assert.equal(parseComp("See our compensation policy under Colorado law SB 19-085."), null);
  assert.equal(parseComp("We offer competitive pay. Expect 10-15 visits per year."), null);
  assert.equal(parseComp("Compensation is competitive. Scale the platform from 40,000-80,000 requests."), null);
});

test("a directly labeled bare range is pay, but explicit currency takes priority", () => {
  assert.deepEqual(range("Base salary for this role is 120,000–140,000."), [120000, 140000]);
  assert.deepEqual(range("Base salary: $150,000. Pay band: 180,000–200,000."), [150000, 150000]);
  assert.equal(parseComp("Salary: $120,000–$140,000", "field").from, "field");
});

test("percentages, counts and weights near pay words are not pay", () => {
  assert.equal(parseComp("Base pay is competitive. Up to 40-50% onsite time at partner sites."), null);
  assert.equal(parseComp("Be responsible for the success of 40-60 accounts within your customer base."), null);
  assert.equal(parseComp("Pay is hourly. Lift up to 25 to 30 pounds."), null);
  assert.deepEqual(range("Salary band is $157,000 OTE (75-25 split)."), [157000, 157000]);
});

test("bonuses and stipends added on to a salary do not hide the salary", () => {
  assert.deepEqual(range("Salary Range: $180,000-235,000 Signing Bonus: $10,000 for candidates with an active BI."), [180000, 235000]);
  assert.deepEqual(range("Compensation Starting base pay (Cash + RSU): $125,000 + sign on bonus in Boston."), [125000, 125000]);
  assert.deepEqual(range("Compensation: The monthly rate for this internship is $12,500 + a housing stipend."), [150000, 150000]);
});

test("deal sizes, stipends and funding after a figure are not pay", () => {
  assert.equal(parseComp("You will close $30K-$150K+ ARR deals with buying committees."), null);
  assert.equal(parseComp("Pay includes a $500 - $1,000 stipend for your home office."), null);
  assert.deepEqual(range("Base salary: $120,000 - $140,000. We raised $50M - $60M in funding."), [120000, 140000]);
});

test("bare small numbers without a pay period are not pay", () => {
  assert.equal(parseComp("Salary range: 150-170 depending on experience."), null);
});

test("a range with a currency beats a higher bare range", () => {
  assert.deepEqual(range("Salary: $150,000 - $170,000. Pay range for level 2: 160-200."), [150000, 170000]);
});

// Pay that was read before is still read.
const kept = [
  ["$150,000 - $170,000 base salary", [150000, 170000]],
  ["The pay range is $45 - $60 per hour.", [93600, 124800]],
  ["Pay: 25-30 per hour, paid weekly.", [52000, 62400]],
  ["Salary: 150-170 per year, based on experience.", [150000, 170000]],
  ["Compensation: USD 120,000 - 140,000 per year", [120000, 140000]],
  ["Base pay $130K-$160K plus equity", [130000, 160000]]
];
for (const [text, want] of kept) {
  test(`still reads: ${text}`, () => assert.deepEqual(range(text), want));
}

test("benefits that end just before the pay line do not hide the pay", () => {
  assert.deepEqual(range("medical, dental, and vision benefits; and wellness stipends. Compensation Range $135,000—$160,000 USD"), [135000, 160000]);
  assert.deepEqual(range("Remote work flexibility and home office stipends Starting Pay Range $143,000—$164,000 USD"), [143000, 164000]);
  assert.deepEqual(range("health insurance, and 401(k)). Pay range: $165,000-$185,000"), [165000, 185000]);
  assert.deepEqual(range("contingent on future funding. Salary: $70,000 - $85,000"), [70000, 85000]);
});

test("benefits, budgets and bonuses are still not pay", () => {
  assert.equal(parseComp("Relocation compensation: $20,000 - $30,000 for eligible moves."), null);
  assert.equal(parseComp("You will manage revenue of $150,000 - $250,000 per account."), null);
  assert.equal(parseComp("We closed our funding. $200,000 - $400,000 grants go to partners. Our budget grew."), null);
  assert.equal(parseComp("Experience scaling approximately $50K-$250K+ per month in paid media across channels."), null);
});

test("a salary-sized range beside 'hourly' or 'weekly' is a yearly figure", () => {
  assert.deepEqual(range("Employment Type: Full-Time | Hourly, Nonexempt Compensation: $90,000–$98,000 Annualized Base + Overtime"), [90000, 98000]);
  assert.deepEqual(range("Base Salary/Hourly Range for this position is: $123,000 to $184,600 annually"), [123000, 184600]);
  assert.deepEqual(range("Hourly pay: $50 - $60 per hour"), [104000, 124800]);
});

test("a period that belongs to a bonus is not the salary's period", () => {
  for (const [text, low, high] of [
    ["Compensation: $72,500 - $80,000 salary + monthly bonus", 72500, 80000],
    ["Base salary $60,000-$75,000 plus monthly commissions", 60000, 75000],
    ["Pay: $45,000 with quarterly reviews and monthly performance bonuses", 45000, 45000]
  ]) { const c = parseComp(text); assert.deepEqual([c?.low, c?.high], [low, high], text); }
  assert.equal(parseComp("Salary: $6,000 - $7,000 monthly").low, 72000);
  assert.equal(parseComp("Pay: $30 - $35 hourly").low, 62400);
});

test("a board's yearly pay field holding short figures means thousands", () => {
  assert.deepEqual([payRange(80, 90, "year").low, payRange(80, 90, "year").high], [80000, 90000]);
  assert.match(payRange(105, 160, "year").display, /105,000/);
  assert.equal(payRange(1, 2, "year"), null);
  assert.equal(payRange(70, 85, "hour").low, 145600);
  assert.equal(payRange(70000, 85000, "year").low, 70000);
});
