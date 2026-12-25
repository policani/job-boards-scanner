// Jobs that name a part of the United States instead of a city. Run with: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { remoteClass, usEligibilityReason, locationMatches, namesOnlyUsArea } = loadScanner(undefined, { exports: ["remoteClass", "usEligibilityReason", "locationMatches", "namesOnlyUsArea"] });
const UNVERIFIED = "US hiring eligibility unverified";
const settings = (types, more = {}) => ({ locationCountry: "United States", locationTypes: types, metroCities: [], regions: [], usTimeZones: ["pacific", "mountain", "central", "eastern"], ...more });
const REMOTE = { remote: true, hybrid: false, onsite: false }, ALL = { remote: true, hybrid: true, onsite: true }, ONSITE = { remote: false, hybrid: false, onsite: true };
const job = (location, more = {}) => ({ title: "Program Manager", body: "", location, remote: remoteClass(location, more.body || "", more.workplace || ""), ...more });

test("a remote job in a US region counts as a US job", () => {
  for (const location of ["Remote, East Coast", "Remote - West Coast", "East Coast (Remote)", "Remote - Midwest", "Remote US (East Coast)", "Remote, Pacific Northwest"]) {
    const j = job(location);
    assert.equal(j.remote, "remote", location);
    assert.equal(usEligibilityReason(j), "", location);
    assert.equal(locationMatches(j, settings(REMOTE)), true, location);
  }
});

test("regions and time zones also used abroad stay unverified without a US name", () => {
  for (const location of ["Remote, South East", "Remote - EST", "Remote (Eastern Time)", "Remote"]) assert.equal(usEligibilityReason(job(location)), UNVERIFIED, location);
});

test("a region abroad, or pay in another currency, is not a US job", () => {
  for (const location of ["Remote, East coast of Australia & New Zealand", "Canada - East Coast", "Southeast Asia (Remote)", "West Coast, Ireland"]) {
    assert.notEqual(usEligibilityReason(job(location)), "", location);
    assert.equal(namesOnlyUsArea(location), false, location);
  }
  assert.equal(usEligibilityReason(job("Remote, East Coast", { comp: { low: 90000, high: 120000, currency: "CAD" } })), UNVERIFIED);
  assert.equal(usEligibilityReason(job("Remote, East Coast", { body: "Candidates must be based in Australia." })), "non-US residency required");
});

test("a US region with no arrangement stated is unclear, not onsite", () => {
  for (const location of ["US East Coast", "USA - East Coast", "West Coast - United States", "Southeast, United States", "US, CST", "East Coast"]) {
    const j = job(location);
    assert.equal(j.remote, "unclear", location);
    assert.equal(locationMatches(j, settings(REMOTE)), true, location);
    assert.equal(locationMatches(j, settings(ALL)), true, location);
    assert.equal(locationMatches(j, settings(ONSITE)), true, location);
  }
  assert.equal(remoteClass("US East Coast", "You must work from our office.", ""), "onsite");
  assert.equal(remoteClass("US East Coast", "", "Hybrid"), "hybrid");
});

test("a city stays a city", () => {
  for (const location of ["New York, NY", "Midwest City, OK", "East Hartford, CT", "Eastern, KY", "West Palm Beach, FL", "Central, LA"]) {
    assert.equal(namesOnlyUsArea(location), false, location);
    assert.equal(remoteClass(location, "", ""), "onsite", location);
  }
});

test("saying relocation is not required doesn't mark a job onsite", () => {
  for (const body of ["No relocation required.", "No travel or relocation required.", "Relocation required: No", "Apply without relocation required."]) assert.equal(remoteClass("Remote - US", body, ""), "remote", body);
  for (const body of ["Relocation required.", "There is no remote option, relocation required.", "Relocation required - no remote work.", "Relocation required: Yes"]) assert.equal(remoteClass("Remote - US", body, ""), "onsite", body);
});
