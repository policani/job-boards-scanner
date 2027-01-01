import assert from "node:assert/strict";
import test from "node:test";
import { loadScanner } from "./scanner-sandbox.mjs";

// Requirements 2027-01-01, A3: a ZIP code, a city, or a city and state, with or without a comma.
let country = "United States", regions = [];
const page = loadScanner(undefined, { exports: ["typedPlace", "zipSpot", "pinAt", "pinName", "mapToEarth", "ZIP_CODES", "hiringCities",
  "stub: fn => { const real = $; selectedCountry = fn.country; chosenRegions = fn.regions; }"] });
page.stub({ country: () => country, regions: () => regions });
const find = text => page.typedPlace(text);
const degrees = spot => { const { lat, lon } = page.mapToEarth(spot); return [lat * 180 / Math.PI, lon * 180 / Math.PI]; };
const close = (spot, lat, lon) => { const at = degrees(spot); assert.ok(Math.abs(at[0] - lat) < .03 && Math.abs(at[1] - lon) < .03, String(at)); };

test("a city and state are found with or without a comma, and after Near in all three languages", () => {
  for (const text of ["Cedar Park, TX", "Cedar Park TX", "cedar park texas", "Near Cedar Park, Texas", "Near Cedar Park, Texas",
    "Près de Cedar Park, Texas", "Cerca de Cedar Park, Texas", "Cedar Park, Texas, USA", "Cedar Park, T.X."]) {
    assert.equal(find(text).key, "us/tx/Cedar Park", text);
  }
});

test("names that end in or look like a state are read as names first", () => {
  assert.equal(find("Kansas City, MO").key, "us/mo/Kansas City");
  assert.equal(find("Kansas City Kansas").key, "us/ks/Kansas City");
  assert.equal(find("New York").key.startsWith("us/ny/"), true);
  assert.equal(find("New York New York").key.startsWith("us/ny/"), true);
  assert.equal(find("Washington, D.C.").key, "us/dc/Washington");
  assert.equal(find("Saint Louis MO").key, find("St. Louis, Missouri").key);
  assert.notEqual(find("Saint Louis MO").key, "");
});

test("several matches are listed, and a state in Configuration settles them", () => {
  const several = find("Portland");
  assert.equal(several.key, "");
  assert.ok(several.cities.includes("us/or/Portland") && several.cities.includes("us/me/Portland"));
  regions = ["or"];
  assert.equal(find("Portland").key, "us/or/Portland");
  regions = [];
  const none = find("Nowhere at all");
  assert.equal(none.cities.length, 0);
  assert.equal(none.spot, null);
});

test("a ZIP code gives its own spot, alone or with a city and state", () => {
  for (const text of ["78613", " 78613-1234 ", "Cedar Park, TX 78613", "Austin Texas 78613", "Near 78613"]) {
    const { spot } = find(text);
    assert.equal(spot?.region, "us/tx", text);
    close(spot, 30.50, -97.83);
  }
  close(find("02139").spot, 42.364, -71.104);
  close(find("99501").spot, 61.22, -149.86);
  assert.equal(page.pinAt(0, 0, "", find("Austin, TX 78613").spot).city, "Austin");
  const pin = page.pinAt(find("78613").spot.x, find("78613").spot.y, "", find("78613").spot);
  assert.equal(pin.region, "us/tx");
  assert.equal(pin.exact, false);
});

test("a city and ZIP code far apart, and an unknown ZIP code, are not guessed", () => {
  assert.equal(find("Seattle, WA 78613").apart, true);
  assert.equal(find("00000").spot, null);
  assert.equal(find("00000").zip, "00000");
  // A ZIP code with no area of its own still finds the city beside it.
  assert.equal(find("Cedar Park, TX 00000").key, "us/tx/Cedar Park");
});

test("every state's ZIP codes land inside that state's range", () => {
  const states = Object.keys(page.ZIP_CODES);
  assert.equal(states.length, 51);
  for (const state of states) {
    const first = Number(page.ZIP_CODES[state].slice(0, 5)), spot = page.zipSpot(first);
    assert.equal(spot.region, "us/" + state);
    const [lat, lon] = degrees(spot);
    assert.ok(lat > 18 && lat < 72 && lon > -180 && lon < -66, state);
  }
});

test("five digits are a ZIP code only in the United States, and other countries still find cities", () => {
  country = "Mexico";
  assert.equal(find("06600").zip, "");
  assert.equal(find("Cerca de Monterrey, N.L.").key, "mx/nle/Monterrey");
  country = "Canada";
  assert.equal(find("Près de Toronto Ontario").key, "ca/on/Toronto");
  country = "United States";
});

test("before any openings are known, cities metro areas are named after come first", () => {
  const states = name => Array.from(find(name).cities, key => key.split("/")[1]);
  assert.deepEqual(states("Portland").slice(0, 2).sort(), ["me", "or"]);
  assert.deepEqual(states("Springfield").slice(0, 4).sort(), ["il", "ma", "mo", "oh"]);
});
