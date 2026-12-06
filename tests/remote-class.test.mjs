// Work-arrangement rules (remoteClass). Run with: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { remoteClass, usEligibilityReason } = loadScanner();

// [location, description, the board's own workplace setting, expected]
const cases = [
  // Benefit wording is not an office requirement.
  ["Remote - United States", "Benefits: home office stipend and a $50 monthly stipend for internet.", "Remote", "remote"],
  ["Remote US", "We provide a technology stipend to help you set up your home office and a monthly allowance to cover your internet expenses.", "", "remote"],
  ["United States", "We offer a monthly stipend for office supplies and internet.", "", "unclear"],
  // A Remote board setting and a Remote location outweigh a company-wide note about hub offices.
  ["Remote - US", "People in Atlanta and London come to the office at least one day a week to collaborate.", "Remote", "remote"],
  // Real office requirements still mark a job onsite or hybrid.
  ["San Francisco, CA", "You will work in the office three days per week with your team.", "", "onsite"],
  ["New York, NY", "You must work from our office in New York.", "Remote", "onsite"],
  ["Austin, TX", "Expect to be in the office two days a week.", "Remote", "onsite"],
  ["Remote", "Our team meets in the office weekly.", "", "onsite"],
  ["Seattle, WA", "Relocation required for this position.", "", "onsite"],
  ["Remote - US", "This is a hybrid role based near our Denver hub.", "Remote", "hybrid"]
];

for (const [location, body, workplace, expected] of cases) {
  test(`${location} | ${workplace || "no setting"} | ${body.slice(0, 48)} -> ${expected}`, () => {
    assert.equal(remoteClass(location, body, workplace), expected);
  });
}

test("remote jobs abroad are still screened out of US searches", () => {
  for (const location of ["Remote - Germany", "BR-Brazil-Remote"]) {
    assert.equal(usEligibilityReason({ location, remote: "remote", title: "Manager", body: "" }), "non-US job location");
  }
  assert.equal(usEligibilityReason({ location: "Remote - United States", remote: "remote", title: "Manager", body: "" }), "");
});
