import assert from "node:assert/strict";
import test from "node:test";
import { loadScanner } from "./scanner-sandbox.mjs";

const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
  exports: ["hiring", "hiringStart", "hiringBoard", "hiringReport", "hiringRegions", "hiringMaps", "NATIONS"]
});
const src = { platform: "ashby", slug: "acme" };
const now = new Date(2026, 5, 17, 12).getTime();
const job = (id, posted, extra = {}) => ({
  source: "ashby", company: "Acme", title: "Engineer", location: "Seattle, WA",
  url: "https://jobs.ashbyhq.com/acme/" + id, posted, ...extra
});
function report(filters = {}) {
  return s.hiringReport(s.hiring.jobs.values(), { period: "all", ...filters }, now);
}

test("only current employer listings count, independent of search and Done marks", () => {
  s.hiringStart([src, { platform: "jobicy" }]);
  const live = job(1, "2026-06-17");
  s.hiringBoard(src, [live, live, job(2, "", { closed: true }), job(3, "", { isListed: false })]);
  s.hiringBoard({ platform: "jobicy" }, [job(4, "")]);
  assert.equal(report().total, 1);
  assert.equal(s.hiring.total, 1);
  s.hiringStart([src]);
  s.hiringBoard(src, []);
  assert.equal(report().total, 0);
});

test("local calendar periods exclude unknown and edit-only dates", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [
    job(1, "2026-06-17"), job(2, "2026-06-15"), job(3, "2026-06-14"), job(4, "2026-01-01"),
    job(5, "2025-12-31"), job(6, ""), job(7, "2026-06-17", { postedDateBasis: "updated" })
  ]);
  for (const [period, total] of Object.entries({ today: 1, week: 2, month: 3, year: 4, all: 7 })) {
    assert.equal(report({ period }).total, total);
    assert.equal(report({ period }).undated, 2);
  }
});

test("filters intersect, and multiple locations count only once per company and region", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [
    job(1, "", { company: "Alpha", industry: "Software", employmentType: "FullTime", remote: "hybrid",
      secondaryLocations: ["Tacoma, WA", "Austin, TX"] }),
    job(2, "", { location: "Remote" }), job(3, "", { title: "Analyst" })
  ]);
  const r = report({ title: "engineer", place: "Austin", type: "Full-time", industry: "Software", work: "Hybrid" });
  assert.equal(r.total, 1);
  assert.equal(r.counts.get("us/wa"), 1);
  assert.equal(r.counts.get("us/tx"), 1);
  assert.equal(report().rows[0].company, "Acme");
  assert.equal(report().unmapped, 1);
  assert.equal(report({ region: "us/wa" }).total, 2);
  assert.equal(report({ industry: "unknown" }).total, 2);
});

test("map tiles cover each region once and distinguish cross-border places", () => {
  for (const [nation, rows] of Object.entries(s.hiringMaps)) {
    const codes = rows.join(" ").split(" ").filter(code => code !== ".");
    assert.deepEqual(codes.sort(), Object.keys(s.NATIONS[nation].regions).sort());
  }
  for (const [place, expected] of [
    ["Seattle, WA", ["us/wa"]], ["Washington, DC", ["us/dc"]], ["Toronto, ON, Canada", ["ca/on"]],
    ["Mexico City, CDMX, Mexico", ["mx/cmx"]], ["Remote, United States", []], ["Paris, France", []],
    ["Seattle", ["us/wa"]], ["New York, NY; Toronto, ON", ["us/ny", "ca/on"]]
  ]) assert.deepEqual([...s.hiringRegions(place)], expected, place);
});
