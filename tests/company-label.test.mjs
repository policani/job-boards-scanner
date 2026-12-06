// Employer names shown in results (companyLabel). Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { companyLabel, baseJob, employerExcludeHit } = loadScanner(undefined, { exports: ["companyLabel", "baseJob", "employerExcludeHit"] });

test("the board's own employer name is shown when it gives one", () => {
  const job = baseJob("AECOM2", "Project Manager", "smartrecruiters", "", "", "", "", null, "onsite", "AECOM");
  assert.equal(job.company, "AECOM2", "the board ID stays the job's identity");
  assert.equal(job.companyName, "AECOM");
  assert.equal(companyLabel(job), "AECOM");
});

test("a board name that matches its ID is shown as the board wrote it", () => {
  const job = baseJob("AbbVie", "Engineer", "smartrecruiters", "", "", "", "", null, "hybrid", "AbbVie");
  assert.equal(companyLabel(job), "AbbVie");
});

test("a job with no board name keeps no empty name field", () => {
  assert.equal(baseJob("plaid", "Analyst", "lever", "", "", "", "", null, "remote").companyName, undefined);
});

const ids = [
  ["AECOM2", "AECOM"],
  ["CityAndCountyOfSanFrancisco1", "CityAndCountyOfSanFrancisco"],
  ["AbbVie", "AbbVie"],
  ["casm-limitlessli", "Casm Limitlessli"],
  ["snowflake", "Snowflake"],
  ["23andme", "23andme"],
  ["15five", "15five"],
  ["1001", "1001"],
  ["ab2", "Ab2"],
  ["data_dog", "Data Dog"],
  ["23andMe Research Institute", "23andMe Research Institute"]
];
for (const [id, label] of ids) {
  test(`board ID ${id} reads as ${label}`, () => assert.equal(companyLabel({ company: id }), label));
}

test("an excluded employer the board ID can't match is caught by the employer name", () => {
  // Greenhouse's "doordashusa" board names its employer "DoorDash USA"; analyzeJob checks both.
  assert.equal(employerExcludeHit("doordashusa", ["DoorDash"]), "");
  assert.equal(employerExcludeHit("DoorDash USA", ["DoorDash"]), "DoorDash");
});
