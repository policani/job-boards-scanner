import assert from "node:assert/strict";
import test from "node:test";
import { loadScanner } from "./scanner-sandbox.mjs";

let timers;
const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
  globals: { setTimeout: callback => { if (timers) timers.push(callback); return 0; } },
  exports: ["hiringJob", "hiringMatches", "jobRow", "state", "salaryCell", "travelInfo", "travelLabel", "resultKey", "hiring", "hiringStart", "hiringBoard", "hiringReport", "hiringRegions", "hiringGeography", "NATIONS", "hiringCityFocus", "hiringEmployerReport", "boardTally", "tallyBoard", "keepTallies", "saveTallies", "restoreTallies", "removeHiringPosting", "postingIdentity", "miniMap", "hiringIndustryName", "hiringSector", "hiringIndustryMatch", "hasAnyTitle", "titleExcludeHits", "titleNorm", "hiringScreenKey", "locationMatches", "analyzeJob", "mapKm", "hiringPostedAt", "formatAge", "jobInReach", "homeGap", "reach", "saveMarks", "appliedJobs", "hiddenJobs", "mapCircle", "toRoad", "fromRoad", "hiringLocation", "hiringCities", "withMarkedJobs", "markTally", "placesInWords", "hiringMark", "hiringMarked", "placeCounts", "hiringCompanyJobs", "hiringListed", "hiringFactsMatch", "hiringFitPlaces", "prepareHiringProfile", "hiringSummary"]
});
const src = { platform: "ashby", slug: "acme" };
const now = new Date(2026, 5, 17, 12).getTime();
// What the map holds under your settings: the jobs Search lists.
const listed = (main, review = []) => s.hiringListed({ main, review });
// The settings Search and the map share.
function profileOf(settings = {}, criteria = {}) {
  const profile = {
    settings: { ageDays: 90, travelMax: 100, locationCountry: "United States", metroPreset: "", metroCities: [], compFloor: 0,
      locationTypes: { remote: true, hybrid: true, onsite: true }, ...settings },
    criteria: { titleStrong: [], seniorityTerms: [], titleExclude: [], bodyExclude: [], bodyEvidence: [],
      toolTerms: [], ...criteria }
  };
  return { ...profile, scope: s.hiringScreenKey(profile.settings, profile.criteria) };
}
const job = (id, posted, extra = {}) => ({
  source: "ashby", company: "Acme", title: "Engineer", location: "Seattle, WA", remote: "hybrid",
  url: "https://jobs.ashbyhq.com/acme/" + id, posted, ...extra
});
function report(filters = {}) {
  return s.hiringReport(s.hiring.jobs.values(), filters);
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

test("multiple locations count once per company and region", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [
    job(1, "", { company: "Alpha", remote: "hybrid", secondaryLocations: ["Tacoma, WA", "Austin, TX"] }),
    job(2, "", { location: "Remote" }), job(3, "", { title: "Analyst" })
  ]);
  const r = report();
  assert.equal(r.total, 3);
  assert.equal(r.counts.get("us/wa"), 2);
  assert.equal(r.counts.get("us/tx"), 1);
  assert.equal(r.rows[0].company, "Acme");
  assert.equal(r.unmapped, 1);
  assert.equal(report({ region: "us/wa" }).total, 2);
  assert.equal(report({ industry: ["unknown"] }).total, 3);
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

test("with your settings on, the map holds the jobs Main Candidates and the Review Queue show, and nothing else", () => {
  s.hiringStart([src]);
  const main = job(1, "", { title: "Program Manager", industry: "Software" });
  const review = job(2, "", { title: "Project Director", industry: "Banking" });
  // A recruiter's copy has no employer board, and Search lists it, so the map does too.
  const feed = job(3, "", { source: "jobicy", title: "Program Manager", company: "Beta", url: "https://jobicy.com/jobs/3" });
  s.hiringBoard(src, [main, review, job(4, "", { title: "Program Manager", company: "Not read yet" })]);
  const rows = listed([main, feed], [review]), profile = profileOf({}, { titleStrong: ["Program Manager"] });
  const r = s.hiringReport(rows.values(), { nation: "all", profile });
  assert.deepEqual([...r.rows.flatMap(row => row.jobs.map(job => job.url))].sort(), [main, review, feed].map(job => job.url).sort());
  assert.equal(r.cityJobs.get("us/wa/Seattle").size, 3);
  assert.equal(s.hiringReport(rows.values(), { profile, industry: ["Software"] }).total, 1);
  assert.equal(report().total, 3, "All openings still counts every board's openings");
  assert.equal(s.hiringReport(listed([]).values(), { profile }).total, 0);
});

test("one job posted in several places is one row with every place", () => {
  const first = job(1, "", { location: "Seattle, WA" }), second = job(2, "", { location: "Austin, TX" });
  const r = s.hiringReport(listed([{ ...first, alternatePostings: [second] }]).values(), { nation: "all" });
  assert.equal(r.total, 1);
  assert.deepEqual([...r.cityCounts.keys()].sort(), ["us/tx/Austin", "us/wa/Seattle"]);
});

test("Location & work keeps included cities, drops excluded ones, and leaves remote roles alone", () => {
  const jobs = [
    job(1, "", { remote: "hybrid", secondaryLocations: ["Tacoma, WA", "Austin, TX", "Toronto, ON, Canada"] }),
    job(2, "", { remote: "onsite" }),
    job(3, "", { remote: "remote", location: "Remote, United States" }),
    job(4, "", { remote: "hybrid", location: "Tacoma, WA" }),
    job(5, "", { remote: "remote", location: "Austin, TX" }),
    job(6, "", { remote: "remote", location: "London, United Kingdom" }),
    job(7, "", { remote: "hybrid", location: "Bellevue, WA" })
  ];
  const report = ({ profile }) => s.hiringReport(listed(jobs.filter(job => s.locationMatches(job, profile.settings))).values(), { profile });
  const place = { regions: ["wa"], metroPreset: "custom", metroCities: ["Seattle", "Bellevue"],
    locationTypes: { remote: true, hybrid: true, onsite: false } };
  const r = report({ profile: profileOf(place) });
  assert.equal(r.total, 4);
  assert.deepEqual([...r.cityCounts.keys()].sort(), ["us/tx/Austin", "us/wa/Bellevue", "us/wa/Seattle"]);
  assert.equal(r.cityCounts.get("us/wa/Seattle"), 1);
  const without = report({ profile: profileOf({ ...place, metroCities: ["Seattle"] }) });
  assert.equal(without.total, 3);
  assert.equal(without.cityCounts.has("us/wa/Bellevue"), false);
  const office = report({ profile: profileOf({ ...place, locationTypes: { remote: false, hybrid: true, onsite: true } }) });
  assert.deepEqual([...office.cityCounts.keys()].sort(), ["us/wa/Bellevue", "us/wa/Seattle"]);
  assert.equal(report({ profile: profileOf({ locationCountry: "Canada" }) }).cityCounts.size, 0);
});

test("a saved mark is judged on its place as Search judges a job", () => {
  const places = ["Seattle, WA", "Tacoma, WA", "Austin, TX", "Remote", "Remote, United States", "Toronto, ON, Canada", "Vancouver, BC",
    "Monterrey, N.L., Mexico", "Mexico City, Mexico", "London, UK", "Dublin, CA", "Remote, East Coast", "Seattle", "Berlin, Germany", ""];
  const jobs = places.flatMap((location, i) => ["remote", "hybrid", "onsite", "unclear"].map((remote, k) => job(100 * i + k, "", { location, remote, body: "" })));
  const types = [{ remote: true }, { hybrid: true }, { onsite: true }, { remote: true, hybrid: true, onsite: true }];
  for (const locationCountry of ["United States", "Canada", "Mexico", "Germany"]) {
    for (const locationTypes of types) for (const area of [{}, { regions: ["wa"] }, { metroPreset: "custom", metroCities: ["Seattle", "Toronto"] }]) {
      const profile = s.prepareHiringProfile(profileOf({ locationCountry, locationTypes, ...area }));
      for (const job of jobs) assert.equal(s.hiringFitPlaces(s.hiringSummary(job, job.location), profile) !== null, s.locationMatches(job, profile.settings), JSON.stringify([job.location, job.remote, profile.settings]));
    }
  }
});

test("Search's counts keep each board's latest result between scans", () => {
  const other = { ...src, slug: "second" };
  const read = (fetched, stale, main, stops) => ({ sourceRun: { status: "ok", fetched, stale, analyzed: fetched - stale, main, review: 0 },
    suppressed: stops.map(stop => ({ stop })) });
  s.tallyBoard(src, read(10, 4, 1, ["score", "score", "place"]));
  s.tallyBoard(other, read(5, 0, 0, ["pay"]));
  assert.equal(s.boardTally.sum.fetched, 15);
  // The same board again: its result is replaced, not added.
  s.tallyBoard(src, read(12, 4, 2, ["score"]));
  assert.equal(s.boardTally.sum.fetched, 17);
  assert.equal(s.boardTally.sum.dropScore, 1);
  assert.equal(s.boardTally.sum.dropPlace, 0);
  assert.equal(s.boardTally.sum.main, 2);
  // A board that could not be read keeps its last result; one taken off the list leaves the counts.
  s.tallyBoard(src, { sourceRun: { status: "error" }, suppressed: [] });
  assert.equal(s.boardTally.sum.fetched, 17);
  s.saveTallies();
  s.keepTallies([other]);
  assert.equal(s.boardTally.sum.fetched, 5);
  assert.equal(s.boardTally.platforms.get("ashby"), 5);
  s.keepTallies([]);
  s.restoreTallies();
  assert.equal(s.boardTally.sum.fetched, 17);
  assert.equal(s.boardTally.boards.size, 2);
});

test("a saved mark's pay and travel follow your settings", () => {
  const body = "We offer equity. Travel up to 10% required.";
  const fits = (body, settings = {}) => s.hiringFactsMatch(s.hiringSummary(job(1, "", { comp: { low: 150000, high: 155000, currency: "USD" }, body }), "Seattle, WA"),
    s.prepareHiringProfile(profileOf({ compFloor: 160000, compFloorExtra: 150000, requireSalaryRange: true, extraEquity: true, travelMax: 20, ...settings })));
  assert.equal(fits(body), true);
  assert.equal(fits(body, { extraEquity: false }), false);
  assert.equal(fits("We offer equity. Travel up to 50% required."), false);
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
  const live = () => s.hiringEmployerReport({ nation: "all" });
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
  assert.equal(s.placeCounts("cities").get("us/wa/Seattle"), 2);
  assert.equal(s.placeCounts("cities", ["onsite"]).size, 0);
  s.hiringBoard(other, Object.assign([job(204, "")], { partial: true }));
  assert.equal(live().total, 4);
  s.hiringBoard(other, []);
  assert.equal(live().total, 1);
  s.removeHiringPosting(s.postingIdentity(job(202, "")));
  assert.equal(live().total, 0);
  assert.equal(s.placeCounts("cities").size, 0);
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

test("an employer's openings keep the facts Main Candidates' columns show", () => {
  s.hiringStart([src]);
  const listed = job(1, "2026-06-10", { secondaryLocations: ["Tacoma, WA"], comp: { low: 180000, high: 220000, currency: "USD", from: "field" }, body: "Travel is 10-20% of the time." });
  s.hiringBoard(src, [listed, job(2, "", { remote: "" })]);
  const [first, second] = [...s.hiring.jobs.values()].map(s.hiringJob);
  assert.equal(s.resultKey(first), s.resultKey(listed), "a mark made here is the same mark in Search");
  assert.equal(s.postingIdentity(first), s.postingIdentity(listed));
  assert.equal(first.posted, "2026-06-10", "a date without a time stays on its own day");
  assert.equal(first.source, "ashby");
  assert.match(s.salaryCell(first), /\$180K–\$220K/);
  assert.equal(s.travelLabel(s.travelInfo(first)), "10–20%");
  const row = s.jobRow(first, "hiringRows", "");
  assert.match(row, /Seattle, WA; Tacoma, WA/);
  assert.match(row, /No score\./);
  assert.match(s.jobRow(second, "hiringRows", ""), /Location unclear/);
  assert.match(s.salaryCell(second), /Not posted/);
});

test("openings saved before pay ranges were kept show the top figure as a limit", () => {
  const old = { company: "Acme", employer: "acme", title: "Engineer", location: "Seattle, WA", url: "https://jobs.ashbyhq.com/acme/9", posted: now, work: "Hybrid", payHigh: 200000, payCurrency: "USD", travelHigh: 25 };
  const shown = s.hiringJob(old);
  assert.match(s.salaryCell(shown), /Up to \$200K/);
  assert.equal(s.travelLabel(s.travelInfo(shown)), "Up to 25%");
});

test("an opening Search lists uses Search's own row", () => {
  s.hiringStart([src]);
  const found = job(1, "2026-06-17", { score: 91 });
  s.hiringBoard(src, [found]);
  s.state.main = [found];
  const id = s.postingIdentity(found);
  assert.equal(s.hiringMatches(new Set([id])).get(id), found);
  assert.match(s.jobRow(found, "hiringRows", ""), /91%/);
  s.state.main = [];
});

// Loads its own copy, with an element per id that counts writes.
function mapPage() {
  const els = new Map();
  const el = id => {
    if (!els.has(id)) els.set(id, { id, writes: 0, html: "", hover: false, active: false, hidden: false, childElementCount: 1, firstChild: {},
      get innerHTML() { return this.html; }, set innerHTML(v) { this.html = v; this.writes += 1; },
      get textContent() { return this.html; }, set textContent(v) { this.html = v; this.writes += 1; },
      matches(sel) { return sel === ":hover" ? this.hover : this.active; } });
    return els.get(id);
  };
  // Page setup gets inert stand-ins, as in the sandbox. The counting elements take over after it.
  let ready = false;
  const stand = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => "" : k === Symbol.iterator ? function* () { yield stand; yield stand; } : k === "then" ? undefined : k === "length" ? 0 : stand, apply: () => stand, construct: () => stand, set: () => true });
  const page = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
    exports: ["drawText", "drawHtml", "hiringListHeld", "hiringHold", "LIST_HOLD_MS"],
    globals: { document: new Proxy(function () {}, { get: (_, k) => k === "getElementById" && ready ? el : stand[k], set: () => true }) }
  });
  ready = true;
  return { page, el };
}

test("the map writes only what changed, so a redraw never replaces a button being pressed", () => {
  const { page, el } = mapPage();
  for (const text of ["856", "856", "857"]) page.drawText("hiringTotal", text);
  assert.equal(el("hiringTotal").writes, 2);
  for (const html of ["<b>1</b>", "<b>1</b>", "<b>2</b>"]) page.drawHtml("hiringLocal", html);
  assert.equal(el("hiringLocal").writes, 2);
});

test("a list under the pointer waits for its update, but not for long and not after a click", () => {
  const { page, el } = mapPage();
  const list = el("hiringTiles");
  assert.equal(page.hiringListHeld("hiringTiles"), false, "nobody is pointing at it");
  list.hover = true;
  assert.equal(page.hiringListHeld("hiringTiles"), true);
  assert.equal(page.hiringHold.stale, true, "it catches up when the pointer leaves");
  page.hiringHold.since.set("hiringTiles", Date.now() - page.LIST_HOLD_MS - 1);
  assert.equal(page.hiringListHeld("hiringTiles"), false, "a resting pointer does not freeze the list");
  list.active = true;
  page.hiringHold.since.set("hiringTiles", Date.now() - page.LIST_HOLD_MS - 1);
  assert.equal(page.hiringListHeld("hiringTiles"), true, "a press is never interrupted");
  page.hiringHold.actedAt = Date.now();
  assert.equal(page.hiringListHeld("hiringTiles"), false, "your own click or key shows at once");
  page.hiringHold.actedAt = 0;
  list.childElementCount = 0;
  assert.equal(page.hiringListHeld("hiringTiles"), false, "an empty list fills right away");
});

test("map distances match real distances between cities", () => {
  s.hiringLocation("Everett, WA");
  const miles = (a, b) => s.mapKm(s.hiringCities.get(a), s.hiringCities.get(b)) / 1.609344;
  for (const [a, b, known] of [["us/wa/Everett", "us/wa/Seattle", 26.5], ["us/wa/Everett", "us/wa/Tacoma", 51.4],
    ["us/fl/Miami", "us/fl/Fort Lauderdale", 24.2], ["us/ca/San Diego", "us/ca/Los Angeles", 111.4], ["us/ak/Anchorage", "us/ak/Fairbanks", 259.3]]) {
    assert.ok(Math.abs(miles(a, b) - known) < .3, `${a} to ${b}: ${miles(a, b)}`);
  }
});

test("a pin's circle is the same distance from the pin all the way round", () => {
  for (const key of ["us/wa/Everett", "us/fl/Miami", "us/hi/Honolulu"]) {
    const pin = s.hiringCities.get(key);
    for (const point of s.mapCircle(pin, 40)) assert.ok(Math.abs(s.mapKm(pin, point) - 40) < .05);
  }
});

test("distance keeps remote roles and hybrid or onsite roles close enough to home", () => {
  s.hiringLocation("Everett, WA");
  const near = miles => { s.reach.places.clear(); const km = miles * 1.609344; return { pin: s.hiringCities.get("us/wa/Everett"), hybrid: km, onsite: km, widest: km }; };
  const kept = (work, place, miles) => s.jobInReach(work, place, near(miles));
  assert.equal(kept("onsite", "Everett, WA", 1), true);
  assert.equal(kept("hybrid", "Seattle, WA", 26), false);
  assert.equal(kept("hybrid", "Seattle, WA", 27), true, "one mile can bring a city in");
  assert.equal(kept("onsite", "Boston, MA; Everett, WA", 10), true, "any of its places counts");
  assert.equal(kept("onsite", "Everett, MA", 25), false, "the other Everett is not close");
  assert.equal(kept("onsite", "Everett", 25), true, "a shared name with no state counts when one is close");
  assert.equal(kept("hybrid", "Washington", 100), false, "no city named");
  assert.equal(kept("remote", "Austin, TX", 1), true);
});

test("applied and hidden jobs leave the map's counts and return when unmarked", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [job(1, "", { title: "Planner" }), job(2, "", { title: "Buyer" }), job(3, "", { title: "Analyst" })]);
  const totals = () => { const r = report({ hideMarked: true }); return [r.total, r.cityCounts.get("us/wa/Seattle")]; };
  assert.deepEqual(totals(), [3, 3]);
  s.appliedJobs.set(s.resultKey(job(1, "", { title: "Planner" })), { at: Date.now() });
  s.hiddenJobs.set(s.resultKey(job(2, "", { title: "Buyer" })), { at: Date.now(), posted: 0 });
  s.saveMarks();
  assert.deepEqual(totals(), [1, 1]);
  assert.equal(report({ hideMarked: false }).total, 3, "all of them with Hide applied and hidden off");
  s.appliedJobs.clear();
  s.hiddenJobs.clear();
  s.saveMarks();
  assert.deepEqual(totals(), [3, 3]);
});

test("a city's jobs sort newest first by the age Search shows", () => {
  const now = new Date(2026, 11, 30, 15).getTime(), hour = 3600000;
  const rows = [{ id: "two days", posted: now - 48 * hour }, { id: "undated" }, { id: "three hours", posted: now - 3 * hour },
    { id: "today, no time", posted: new Date(2026, 11, 30).getTime(), dateOnly: true }, { id: "yesterday, no time", posted: new Date(2026, 11, 29).getTime(), dateOnly: true }];
  const order = rows.sort((a, b) => s.hiringPostedAt(b, now) - s.hiringPostedAt(a, now)).map(row => row.id);
  assert.deepEqual(order, ["today, no time", "three hours", "yesterday, no time", "two days", "undated"]);
});

test("the road map puts every place where the outline map does", () => {
  for (const key of ["us/wa/Seattle", "us/tx/Austin", "ca/on/Toronto"]) {
    const city = s.hiringCities.get(key), flat = s.toRoad(city.x, city.y), back = s.fromRoad(flat.x, flat.y);
    assert.ok(Math.hypot(back.x - city.x, back.y - city.y) < 1e-9 * Math.max(1, Math.abs(city.x)), key);
  }
  const north = s.toRoad(...["x", "y"].map(k => s.hiringCities.get("us/wa/Seattle")[k]));
  const south = s.toRoad(...["x", "y"].map(k => s.hiringCities.get("us/tx/Austin")[k]));
  assert.ok(north.y < south.y && north.x < south.x, "north is up and west is left");
});

test("a mark saved as plain words finds its cities, and never guesses", () => {
  const cities = text => [...s.placesInWords(text).cities].sort();
  assert.deepEqual(cities("seattle wa seattle wa us"), ["us/wa/Seattle"]);
  assert.deepEqual(cities("new york new york united states"), ["us/ny/New York City"]);
  assert.deepEqual(cities("irvine ca fairfax va irvine ca us"), ["us/ca/Irvine", "us/va/Fairfax"]);
  assert.deepEqual(cities("washington d c"), cities("washington dc us"));
  assert.equal(cities("washington d c").length, 1);
  assert.deepEqual(cities("toronto on canada"), ["ca/on/Toronto"]);
  for (const text of ["remote united states", "united states or canada remote", "us remote", "", "london england united kingdom", "concord technologies", "remote role in"]) assert.deepEqual(cities(text), [], text);
  assert.ok(s.placesInWords("london england united kingdom").countries.has("world/gb"));
  assert.deepEqual(cities("virginia"), [], "the state, not the city in Minnesota");
  assert.ok(s.placesInWords("pennsylvania").regions.has("us/pa"));
});

test("with the box cleared the map holds every applied and hidden job, open or closed, once each", () => {
  s.hiringStart([src]);
  const open = job(1, "", { title: "Planner" });
  s.hiringBoard(src, [open, job(2, "", { title: "Analyst" })]);
  const past = (title, location) => s.resultKey({ company: "Gone Co", title, location });
  s.appliedJobs.set(s.resultKey(open), { at: now });
  s.appliedJobs.set(past("Closed role", "Boise, ID"), { at: now, title: "Closed role", company: "Gone Co", location: "Boise, ID", remote: "hybrid", url: "https://example.com/1", posted: "2026-05-01" });
  s.appliedJobs.set(past("Remote role", "United States"), { at: now });
  s.hiddenJobs.set(past("Hidden role", "Seattle, WA"), { at: Date.now(), posted: now });
  s.hiddenJobs.set(past("Abroad", "London, United Kingdom"), { at: Date.now(), posted: 0 });
  s.saveMarks();
  const filters = { hideMarked: false, nation: "all" }, base = report(filters);
  const map = s.withMarkedJobs(base, filters);
  assert.equal(map.total, 2, "openings stay the openings");
  assert.equal(map.cityCounts.get("us/wa/Seattle"), 3);
  assert.equal(map.cityCounts.get("us/id/Boise"), 1);
  assert.equal(base.cityCounts.get("us/wa/Seattle"), 2, "the shared report is untouched");
  assert.equal(map.unplaced.size, 2);
  assert.deepEqual({ ...s.markTally(map.marks) }, { applied: 3, hidden: 2 }, "as many as were marked");
  assert.deepEqual({ ...s.markTally(map.cityJobs.get("us/id/Boise")) }, { applied: 1, hidden: 0 });
  const [closed] = map.cityJobs.get("us/id/Boise");
  assert.equal(s.resultKey(s.hiringJob(closed)), past("Closed role", "Boise, ID"), "its buttons act on the saved mark");
  assert.equal(s.hiringMark(closed), "applied");
  const world = s.withMarkedJobs(report({ hideMarked: false, nation: "world" }), { hideMarked: false, nation: "world" });
  assert.equal(world.counts.get("world/gb"), 1);
  const hidden = { hideMarked: true, nation: "all" }, without = report(hidden);
  assert.equal(s.withMarkedJobs(without, hidden), without, "with the box checked they stay off the map");
  s.hiringBoard(src, [job(2, "", { title: "Analyst" })]);
  const later = s.withMarkedJobs(report(filters), filters);
  assert.deepEqual({ ...s.markTally(later.marks) }, { applied: 3, hidden: 2 }, "a posting that closes keeps its mark on the map");
  assert.equal(later.cityCounts.get("us/wa/Seattle"), 3);
  s.appliedJobs.clear();
  s.hiddenJobs.clear();
  s.saveMarks();
});

test("under your settings the map holds only the marked jobs that pass them", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, []);
  const key = (title, company, location) => s.resultKey({ company, title, location });
  // A mark from the old Done button saved only its key, and a later one saved the job's details.
  s.appliedJobs.set(key("Delivery Driver", "Pizza Place", "Lubbock, TX, US"), { at: now });
  s.appliedJobs.set(key("Program Manager", "Gone Co", "Remote, United States"), { at: now });
  s.appliedJobs.set(key("Senior Program Manager", "Gone Co", "Seattle, WA"), { at: now, title: "Senior Program Manager",
    company: "Gone Co", location: "Seattle, WA", remote: "hybrid", url: "https://example.com/1", posted: "2026-01-02" });
  s.hiddenJobs.set(key("Program Manager", "Left Out Inc", "Seattle, WA"), { at: Date.now(), posted: now });
  s.hiddenJobs.set(key("Program Manager", "Gone Co", "Boise, ID"), { at: Date.now(), posted: now });
  s.hiddenJobs.set(key("Project Manager", "Gone Co", "Seattle, WA, US"), { at: Date.now(), posted: now });
  s.saveMarks();
  const marks = profile => {
    const filters = { hideMarked: false, nation: "all", profile };
    return [...s.withMarkedJobs(report(filters), filters).marks].map(row => row.title).sort();
  };
  const criteria = { titleStrong: ["program manager", "project manager"], employerExclude: ["left out"] };
  assert.deepEqual(marks(profileOf({ requireSalaryRange: true, ageDays: 1, regions: ["wa"] }, criteria)),
    ["Program Manager", "Project Manager", "Senior Program Manager"], "neither age nor unsaved pay removes a mark");
  assert.deepEqual(marks(profileOf({ regions: ["tx"] }, { ...criteria, titleStrong: ["delivery driver"] })), ["Delivery Driver"], "new settings apply at once");
  assert.equal(marks(null).length, 6, "All openings holds every mark");
  s.appliedJobs.clear();
  s.hiddenJobs.clear();
  s.saveMarks();
});

test("the work arrangement applies to every opening too, and an unstated one stays", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, ["remote", "hybrid", "onsite", "unclear"].map((remote, i) => job(700 + i, "", { remote })));
  const works = work => report({ work }).rows.flatMap(row => row.jobs.map(j => j.work)).sort().join();
  assert.equal(works(null), "Hybrid,Onsite,Remote,Unknown");
  assert.equal(works(["remote", "hybrid"]), "Hybrid,Remote,Unknown");
  assert.equal(works(["onsite"]), "Onsite,Unknown");
  assert.equal(works([]), "");
  assert.equal(s.placeCounts("cities", ["remote", "hybrid"]).get("us/wa/Seattle"), 3);
  // Closing a filtered-out opening leaves the running totals alone.
  const live = () => s.hiringEmployerReport({ nation: "all", work: ["remote", "hybrid"] }).total;
  assert.equal(live(), 3);
  s.hiringBoard(src, [job(700, "", { remote: "remote" }), job(703, "", { remote: "unclear" })]);
  assert.equal(live(), 2);
});

test("Companies is one list: companies A to Z, newest first inside each, or any column across the table", () => {
  s.hiringStart([src]);
  s.hiringBoard(src, [
    job(801, "2026-06-10", { company: "zeta", title: "Zed" }), job(802, "2026-06-10", { company: "Beta", title: "Older" }),
    job(803, "2026-06-16", { company: "Beta", title: "Newer" }), job(804, "2026-06-12", { company: "Alpha", title: "Only" })
  ]);
  const rows = report().rows, titles = () => s.hiringCompanyJobs(rows, "hiringRows").list.map(({ job }) => job.title).join();
  s.state.tableSort = {};
  assert.equal(titles(), "Only,Newer,Older,Zed");
  assert.equal(s.hiringCompanyJobs(rows, "hiringRows").list.filter(row => row.first).length, 2);
  s.state.tableSort.hiringRows = { key: "company", dir: "desc" };
  assert.equal(titles(), "Zed,Newer,Older,Only");
  s.state.tableSort.hiringRows = { key: "age", dir: "asc" };
  assert.equal(titles().split(",")[0], "Newer");
  s.state.tableSort = {};
  s.hiring.jobLimit = 2;
  const part = s.hiringCompanyJobs(rows, "hiringRows");
  assert.equal(part.list.length, 2);
  assert.equal(part.more, true);
  s.hiring.jobLimit = 100;
  assert.equal(s.hiringCompanyJobs(rows, "hiringRows").more, false);
});
