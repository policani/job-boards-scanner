// Symbol terms (C#, C++, .NET) and one- or two-letter terms match whole tokens, not stray letters.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const { hasAny, hasAnyTitle, titleExcludeHits, analyzeJob, baseJob } = loadScanner(undefined,
  { exports: ["hasAny", "hasAnyTitle", "titleExcludeHits", "analyzeJob", "baseJob"] });

test("C# and .NET exclusions do not remove titles that merely contain c or net", () => {
  const terms = ["C#", ".net"];
  for (const title of ["Senior Project Director", "Chief of Staff", "Technical Program Manager",
    "Network Program Manager", "Internet Services Program Manager", "Practice Director"]) {
    assert.deepEqual(titleExcludeHits(title, terms), [], title);
  }
});

test("C# and .NET exclusions still remove C# and .NET titles", () => {
  assert.deepEqual(titleExcludeHits("Senior C# Developer", ["C#"]), ["C#"]);
  assert.deepEqual(titleExcludeHits("C#/.NET Engineer", ["C#", ".net"]), ["C#", ".net"]);
  assert.deepEqual(titleExcludeHits("ASP.NET Developer", [".NET"]), [".NET"]);
  assert.deepEqual(titleExcludeHits(".NET Lead", [".net"]), [".net"]);
  assert.deepEqual(titleExcludeHits("C++ Engineer", ["C++"]), ["C++"]);
  assert.deepEqual(titleExcludeHits("C Engineer", ["C++"]), []);
});

test("a .NET body term ignores web addresses", () => {
  assert.deepEqual(hasAny("Apply at careers.example.net today", [".NET"]), []);
  assert.deepEqual(hasAny("Experience with ASP.NET and C# required", [".NET", "C#"]), [".NET", "C#"]);
});

test("one- and two-letter terms match whole words only", () => {
  assert.deepEqual(hasAnyTitle("Retail Operations Program Manager", ["AI"]), []);
  assert.deepEqual(hasAnyTitle("AI Program Manager", ["AI"]), ["AI"]);
  assert.deepEqual(titleExcludeHits("Program Manager, Three Rivers", ["HR"]), []);
  assert.deepEqual(titleExcludeHits("HR Program Manager", ["HR"]), ["HR"]);
});

test("longer exclusions still match inside longer words", () => {
  assert.deepEqual(titleExcludeHits("Engineering Manager", ["Engineer"]), ["Engineer"]);
  assert.deepEqual(titleExcludeHits("Sr. Data Analyst", ["Senior Data"]), ["Senior Data"]);
});

test("a Director title survives a C# exclusion and reaches Main", () => {
  const settings = { scoreMain: 60, scoreReview: 30 };
  const criteria = { titleStrong: ["Program Director"], titleModerate: [], seniorityTerms: [], bodyEvidence: [],
    titleExclude: ["C#", ".net"], bodyExclude: [], employerExclude: [] };
  const stats = new Proxy({}, { get: () => 0, set: () => true });
  const job = baseJob("acme", "Program Director, Practice Operations", "greenhouse", "", "Remote, US", "", "", null, "remote", "Acme");
  const out = analyzeJob(job, settings, criteria, stats);
  assert.doesNotMatch(out.reason, /title exclude/);
  assert.equal(out.titleMatch, "primary");
});
