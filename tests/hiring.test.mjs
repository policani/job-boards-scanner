import assert from "node:assert/strict";
import test from "node:test";
import { loadScanner } from "./scanner-sandbox.mjs";

let timers;
const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
  globals: { setTimeout: callback => { if (timers) timers.push(callback); return 0; } },
  exports: ["hiring", "hiringStart", "hiringBoard", "hiringReport", "hiringRegions", "hiringGeography", "NATIONS", "hiringCityFocus", "hiringEmployerReport", "removeHiringPosting", "postingIdentity", "miniMap", "hiringIndustryName", "hiringSector", "hiringIndustryMatch", "hasAnyTitle", "titleExcludeHits", "hiringTitleTest", "titleNorm"]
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
  const r = report({ title: "engineer", place: "Austin", type: "Full-time", industry: ["Software"], work: "Hybrid" });
  assert.equal(r.total, 1);
  assert.equal(r.counts.get("us/wa"), 1);
  assert.equal(r.counts.get("us/tx"), 1);
  assert.equal(report().rows[0].company, "Acme");
  assert.equal(report().unmapped, 1);
  assert.equal(report({ region: "us/wa" }).total, 2);
  assert.equal(report({ industry: ["unknown"] }).total, 2);
});

test("industry selection combines sectors and individual labels, including newly scanned types", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [job(1, "", { industry: "Software" }), job(2, "", { industry: "Banking" }),
    job(3, "", { industry: "Insurance" }), job(4, "")]);
  const industry = ["sector:Technology & telecom", "Insurance"];
  assert.equal(report({ industry }).total, 2);
  s.hiringBoard({ ...src, slug: "second" }, [job(5, "", { industry: "Information Technology & Services" })]);
  assert.equal(report({ industry }).total, 3);
  assert.equal(report({ industry: ["Software", "Banking", "unknown"] }).total, 3);
  assert.equal(report({ industry: [] }).total, 5);
});

test("profile titles, exclusions and industry narrow the same company and city listings", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [
    job(1, "", { title: "Sr. Program Manager", industry: "Software" }),
    job(2, "", { title: "Project Director", industry: "Software" }),
    job(3, "", { title: "Program Manager", industry: "Banking" }),
    job(4, "", { title: "Program Manager", industry: "Software", company: "Excluded" }),
    job(5, "", { title: "Program Manager Intern", industry: "Software" }),
    job(6, "", { industry: "Software" })
  ]);
  const profile = {
    enabled: { primary: true, related: true, excludeEmployers: true, excludeTitles: true },
    titles: ["Program Manager", "Project Director"],
    criteria: { employerExclude: ["Excluded"], titleExclude: ["Intern"], seniorityTerms: ["Senior"] },
    settings: {}
  };
  const filters = { industry: ["sector:Technology & telecom"], profile };
  const r = s.hiringEmployerReport({ ...filters, period: "all" });
  assert.equal(r.total, 2);
  assert.equal(r.rows.length, 1);
  assert.equal(r.cityJobs.get("us/wa/Seattle").size, 2);
  profile.enabled.level = true;
  assert.equal(s.hiringEmployerReport({ ...filters, period: "all" }).total, 1);
  assert.equal(report().total, 6);
});

test("profile geography counts only qualifying locations within a multi-city opening", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [
    job(1, "", { remote: "hybrid", secondaryLocations: ["Tacoma, WA", "Austin, TX", "Toronto, ON, Canada"] }),
    job(2, "", { remote: "onsite" }),
    job(3, "", { remote: "remote", location: "Remote, United States" })
  ]);
  const profile = {
    enabled: { place: true, work: true }, titles: [], criteria: {},
    settings: { locationCountry: "United States", regions: ["wa"], metroCities: ["Seattle"],
      locationTypes: { remote: true, hybrid: true, onsite: false } }
  };
  const r = report({ profile });
  assert.equal(r.total, 2);
  assert.equal(r.cityCounts.size, 1);
  assert.equal(r.cityCounts.get("us/wa/Seattle"), 1);
  assert.equal(r.counts.has("us/tx"), false);
  assert.equal(report({ profile, city: "us/tx/Austin" }).total, 0);
});

test("compiled profile titles agree with search on whole words, abbreviations, symbols and gaps", () => {
  for (const terms of [["Senior", "C#", "Program Manager", "HR"], ["Engineer", "Équipe", "IT"]]) {
    const include = s.hiringTitleTest(terms, true);
    const exclude = s.hiringTitleTest(terms, false);
    for (const title of ["Sr. Analyst", "C# Developer", "C++ Developer", "Program Delivery Manager",
      "HR Partner", "Engineering Manager", "Equipe", "IT Lead", "Audit Director"]) {
      assert.equal(include(title, s.titleNorm(title)), Boolean(s.hasAnyTitle(title, terms).length), title);
      assert.equal(exclude(title, s.titleNorm(title)), Boolean(s.titleExcludeHits(title, terms).length), title);
    }
  }
});

test("a new filter cancels a pending report and board changes during the rebuild count once", () => {
  s.hiringStart([src]);
  const jobs = Array.from({ length: 5001 }, (_, i) => job(i, ""));
  s.hiringBoard(src, jobs);
  timers = [];
  try {
    const first = { period: "all", title: "Engineer" };
    const latest = { period: "all", title: "Analyst" };
    assert.equal(s.hiringEmployerReport(first, true), null);
    assert.equal(s.hiringEmployerReport(latest, true), null);
    timers.shift()();
    assert.equal(s.hiring.report.result, null);
    s.hiringBoard(src, Object.assign([job(0, "", { title: "Analyst" })], { partial: true }));
    while (timers.length) timers.shift()();
    const updated = s.hiringEmployerReport(latest, true);
    assert.equal(updated.total, 1);
    assert.equal(updated.cityJobs.get("us/wa/Seattle").size, 1);
    assert.equal(s.hiringEmployerReport(latest, true).total, 1);
  } finally {
    timers = undefined;
  }
});

test("age, pay and travel use compact facts and refresh even when the board size stays fixed", () => {
  s.hiringStart([src]);
  const opening = job(1, "2026-06-17", {
    comp: { low: 150000, high: 155000, currency: "USD" }, body: "We offer equity. Travel up to 10% required."
  });
  const profile = {
    enabled: { age: true, pay: true, travel: true }, titles: [], criteria: {},
    settings: { ageDays: 1, locationCountry: "United States", compFloor: 160000, compFloorExtra: 150000,
      requireSalaryRange: true, extraEquity: true, travelMax: 20 }
  };
  s.hiringBoard(src, [opening, job(2, "2026-06-14", { comp: opening.comp, body: opening.body })]);
  assert.equal(report({ profile }).total, 1);
  const saved = s.hiring.jobs.get(s.postingIdentity(opening));
  assert.equal(saved.body, undefined);
  assert.equal(saved.travelHigh, 10);
  profile.enabled.age = false;
  const filters = { period: "all", profile };
  assert.equal(s.hiringEmployerReport(filters).total, 2);
  s.hiringBoard(src, [{ ...opening, body: "We offer equity. Travel up to 50% required." }, job(2, "")]);
  assert.equal(s.hiringEmployerReport(filters).total, 0);
});

test("city focus uses configured places only and respects the map and profile regions", () => {
  const settings = { locationCountry: "United States", metroPreset: "custom", metroCities: [] };
  const focus = (metroCities, area = "all", regions) =>
    Array.from(s.hiringCityFocus({ ...settings, metroCities, regions }, area), city => city.name);
  assert.deepEqual(focus([]), []);
  assert.deepEqual(focus(["Seattle", "Bellevue", "Seattle"]), ["Seattle", "Bellevue"]);
  assert.deepEqual(focus(["Austin"], "west"), []);
  assert.deepEqual(focus(["Austin", "Seattle"], "all", ["tx"]), ["Austin"]);
  assert.deepEqual(focus(["Springfield"]), []);
  assert.deepEqual(focus(["Unrecognized place"]), []);
});

test("world counts include international employers and count a posting once per country", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [
    job(1, "", { location: "Paris, France" }), job(2, "", { location: "London, United Kingdom" }),
    job(3, "", { location: "Seattle, WA; Austin, TX; Toronto, ON" }), job(4, "", { location: "Remote" })
  ]);
  const world = report({ nation: "world" });
  assert.equal(world.total, 4);
  assert.equal(world.unmapped, 1);
  for (const code of ["fr", "gb", "us", "ca"]) assert.equal(world.counts.get("world/" + code), 1);
  assert.equal(report({ nation: "world", region: "world/fr" }).total, 1);
  assert.equal(report({ nation: "world", region: "world/us" }).total, 1);
});

test("geographic boundaries cover each region once and distinguish cross-border places", () => {
  for (const nation of ["us", "ca", "mx"]) {
    const codes = Object.keys(s.hiringGeography.regions).filter(key => key.startsWith(nation + "/")).map(key => key.split("/")[1]);
    assert.deepEqual(codes.sort(), Object.keys(s.NATIONS[nation].regions).sort());
  }
  for (const [place, expected] of [
    ["Seattle, WA", ["us/wa"]], ["Washington, DC", ["us/dc"]], ["Toronto, ON, Canada", ["ca/on"]],
    ["Mexico City, CDMX, Mexico", ["mx/cmx"]], ["Remote, United States", []], ["Paris, France", []],
    ["Seattle", ["us/wa"]], ["New York, NY; Toronto, ON", ["us/ny", "ca/on"]]
  ]) assert.deepEqual([...s.hiringRegions(place)], expected, place);
});

test("city counts distinguish ambiguous places and deduplicate multiple locations", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [
    job(10, "", { secondaryLocations: ["Seattle, WA", "Portland, OR"] }),
    job(11, "", { location: "Springfield" }),
    job(12, "", { location: "Remote" }),
    job(13, "", { location: "Toronto, ON, Canada" }),
    job(14, "", { location: "Mexico City, CDMX, Mexico" })
  ]);
  const r = report();
  assert.equal(r.cityCounts.get("us/wa/Seattle"), 1);
  assert.equal(r.cityCounts.get("ca/on/Toronto"), 1);
  assert.equal(r.cityCounts.get("mx/cmx/Mexico City"), 1);
  assert.equal(r.withoutCity, 2);
  assert.equal(report({ nation: "west" }).total, 1);
  assert.equal(report({ nation: "west" }).cityCounts.size, 2);
  assert.equal(report({ city: "us/or/Portland" }).total, 1);
});

test("a refresh reconciles board snapshots and same-size edits in the map and employer totals", () => {
  const other = { ...src, slug: "second" };
  const live = () => s.hiringEmployerReport({ period: "all", nation: "all" });
  s.hiringStart([src, other]);
  const first = job(201, "");
  s.hiringBoard(src, [first, job(202, "")]);
  s.hiringBoard(other, [first, job(203, "")]);
  assert.equal(live().total, 3);
  s.hiringStart([src, other]);
  assert.equal(live().total, 3);
  s.hiringBoard(src, [job(202, "", { location: "Tacoma, WA" })]);
  assert.equal(live().total, 3);
  assert.equal(live().cityCounts.get("us/wa/Tacoma"), 1);
  assert.equal(live().cityJobs.get("us/wa/Tacoma").size, 1);
  assert.equal(live().cityJobs.get("us/wa/Seattle").size, 2);
  assert.equal(s.miniMap.counts.get("us/wa/Seattle"), 2);
  s.hiringBoard(other, Object.assign([job(204, "")], { partial: true }));
  assert.equal(live().total, 4);
  s.hiringBoard(other, []);
  assert.equal(live().total, 1);
  s.removeHiringPosting(s.postingIdentity(job(202, "")));
  assert.equal(live().total, 0);
  assert.equal(s.miniMap.counts.size, 0);
  assert.equal(live().cityJobs.size, 0);
});

test("industry aliases share a label and a sector across cached and current openings", () => {
  const variants = ["Computer And Network Security", "computer & NETWORK security", "Computer and Network Security"];
  const names = variants.map(s.hiringIndustryName);
  assert.equal(new Set(names).size, 1);
  assert.equal(s.hiringSector("Information Services"), "Technology & telecom");
  assert.equal(s.hiringSector("Biotechnology"), "Healthcare & life sciences");
  for (const industry of variants) assert.ok(s.hiringIndustryMatch({ industry }, [names[0]]));
  s.hiringStart([src]);
  s.hiringBoard(src, variants.map((industry,i) => job(i, "", { industry })));
  assert.equal(report({industry:[names[0]]}).total, 3);
  assert.equal(report({industry:["sector:Technology & telecom"]}).total, 3);
});
