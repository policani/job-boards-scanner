// Work-arrangement rules (remoteClass). Run with: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { remoteClass, usEligibilityReason, baseJob } = loadScanner(undefined, { exports: ["remoteClass", "usEligibilityReason", "baseJob"] });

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
  ["Remote - US", "This is a hybrid role based near our Denver hub.", "Remote", "hybrid"],
  // Build 2027-01-02.8, from postings the employers mark remote. An office rule for people near an
  // office, a remote choice, a company policy or a mix of duties leaves a remote job remote.
  ["Remote", "While we are a remote first company, if you are based in San Francisco this will be a hybrid role.", "", "remote"],
  ["Remote, US", "This role can be 100% remote from select locations, with the option to work a hybrid schedule.", "", "remote"],
  ["US - Remote", "Based in Austin, TX with a hybrid schedule, or anywhere in the U.S. East Coast with a remote setup.", "", "remote"],
  ["Remote, US", "Our hybrid work model combines the convenience of remote work with time together.", "", "remote"],
  ["Remote - USA", "The Program Manager is a hybrid role that provides high-level administrative support.", "", "remote"],
  ["New York, NY (Hybrid) or Remote USA", "This role will be based at our HQ in NYC or remote in the US.", "", "remote"],
  ["United States", "Work is expected to be remote; however, the company reserves the right to require onsite work.", "Remote", "remote"],
  ["Remote - US", "For employees located within a one-hour commute of an office, we require in-person attendance in the office two days per week.", "", "remote"],
  ["Newark or Remote, US hybrid", "Build payment products.", "", "hybrid"],
  ["Herndon, VA", "Title: Administrator. Location: Herndon, VA (Hybrid). Employment Type: Full-time.", "Remote", "hybrid"],
  ["Remote, US", "Location: New York, NY (Hybrid) or remote in the US.", "", "remote"],
  ["Remote, US", "Location: Hybrid/Remote. Run programs.", "", "remote"],
  ["Anywhere, USA", "Ability to work independently.", "", "remote"],
  ["Anywhere", "", "", "remote"],
  // Requirements about this job still count, whatever the location says.
  ["Remote", "This role will be onsite 1-2 days a week in our Chicago office.", "", "onsite"],
  ["Remote, US", "This position supports our Texas market on a hybrid schedule (average 3 days/week in office).", "", "hybrid"],
  ["Remote, US", "This is a hybrid position that includes both remote work and time in the Columbia office.", "Remote", "hybrid"],
  ["Remote, US", "Position may be performed in a hybrid work arrangement. Travel to the office three days per week.", "", "hybrid"],
  ["Baltimore, MD", "Weigh all options. Candidates must be willing to work on-site in Woodlawn, MD 5 days a week.", "Remote", "onsite"],
  ["Remote, US", "Our ideal candidate is based in Austin and able to work a hybrid schedule from our Austin office 2 days per week.", "Remote", "hybrid"],
  ["Houston, TX", "Office-based with regular jobsite visits; not a remote position.", "", "onsite"]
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

test("a title that says Remote counts, and one about remote things does not", () => {
  const arrangement = title => baseJob("x", title, "oracle", "u", "Scottsdale, AZ, United States", "", "Grow the business.", null, remoteClass("Scottsdale, AZ, United States", "Grow the business.")).remote;
  for (const title of ["Senior Advisor, Business Development - Remote (Mid-Atlantic)", "Program Manager (Remote)", "Remote - Project Manager", "Analyst (US Remote)"]) assert.equal(arrangement(title), "remote", title);
  for (const title of ["Program Manager", "Remote Sensing Lead", "Technician, Remote Support", "Program Manager (Hybrid/Remote)", "Manager - Non-Remote"]) assert.equal(arrangement(title), "onsite", title);
});
