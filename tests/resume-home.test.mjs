// The home pin from the address line of a resume (Marco, 2027-01-01).
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const fields = {};
let ready = false;
const inert = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => "" : k === Symbol.iterator ? function* () { yield inert; yield inert; } : k === "then" ? undefined : k === "length" ? 0 : inert,
  apply: () => inert, construct: () => inert, set: () => true, has: () => true
});
const field = id => fields[id] ??= new Proxy({ value: "", textContent: "", hidden: false, disabled: false, checked: false }, { get: (o, k) => k in o ? o[k] : inert });
const document = new Proxy({}, { set: () => true, get: (_, k) => k === "getElementById" ? id => ready ? field(id) : inert : inert });
const s = loadScanner(undefined, { globals: { document }, exports: ["resumeHome", "showResumeRoles", "showResumeHome", "pinName", "mapKm", "hiringCities"] });
ready = true;
const country = name => { field("countryPreset").value = name; };
country("United States");
const home = text => { const pin = s.resumeHome(text); return pin && s.pinName(pin); };
const work = "\n\nWork Experience\nCashier | Market, Austin, TX | 2020 - Present\nHandled cash";

test("a city and state in the contact lines become the home", () => {
  for (const line of ["Seattle, WA", "Seattle, Washington", "Seattle WA", "Seattle, WA, USA", "Address: Seattle, WA", "Greater Seattle Area, WA",
    "Seattle, WA | (206) 555-0100 | pat@example.com", "pat@example.com • 206-555-0100 • Seattle, WA", "Seattle, WA - 206.555.0100 - www.example.com",
    "123 Main St, Seattle, WA", "123 Main St Seattle, WA", "**Seattle, WA**"]) {
    assert.equal(home("Pat Example\n" + line + work), "Seattle, Washington", line);
  }
  assert.equal(home("Pat Example | Seattle, WA" + work), "Seattle, Washington");
  assert.equal(home("Contact\nPortland, OR\nSummary\nClerk" + work), "Portland, Oregon");
  assert.equal(home("Pat Example\nPortland, ME" + work), "Portland, Maine");
});

test("a ZIP code places the pin in its own part of the city", () => {
  const pin = s.resumeHome("Pat Example\n123 Main St, Seattle, WA 98118 206-555-0100" + work);
  assert.equal(pin.city, "Seattle");
  assert.equal(pin.exact, false);
  assert.ok(s.mapKm(pin, s.hiringCities.get("us/wa/Seattle")) < 15);
  assert.equal(s.resumeHome("Pat Example\nSeattle, WA 98118-1234, United States" + work).city, "Seattle");
  assert.equal(s.resumeHome("Pat Example\n98118" + work).region, "us/wa");
  // A ZIP code far from the city is a typing mistake, so the city is used.
  assert.equal(home("Pat Example\nSeattle, WA 73301" + work), "Seattle, Washington");
});

test("only the address is kept out of a street line", () => {
  const pin = s.resumeHome("Pat Example\n4821 Hidden Lane, Austin, TX 78701" + work);
  assert.deepEqual(Object.keys(pin).sort(), ["city", "exact", "region", "x", "y"]);
  assert.ok(!JSON.stringify(pin).includes("Hidden"));
});

test("names, employers, job lines and places to move to are never home", () => {
  for (const text of ["Pat Example" + work, "Pat Example\npat@example.com\n206-555-0100" + work, "James Salisbury, MD\npat@example.com" + work,
    "Austin Example\nProject Manager, PMO" + work, "Pat Example\nOpen to relocation: Austin, TX" + work, "Pat Example\nCashier, Market, Austin, TX 2020 - Present",
    "Pat Example\nAustin" + work, "Pat Example\nEducation\nAustin, TX", "", null, "Pat Example\nNowhere Town, WA" + work, "Pat Example\n12345 Main Street" + work]) {
    assert.equal(home(text), null, String(text).slice(0, 60));
  }
});

test("the city must be in the country being searched", () => {
  country("Canada");
  assert.equal(s.resumeHome("Pat Example\n10 King St, Toronto, ON M5V 2T6" + work)?.region, "ca/on");
  assert.equal(home("Pat Example\nSeattle, WA" + work), null);
  country("United States");
  assert.equal(home("Pat Example\nToronto, ON" + work), null);
});

test("it is checked when no home is set, and never replaces one by itself", () => {
  const offer = now => {
    field("homePlace").value = now ? JSON.stringify(now) : "";
    s.showResumeRoles("");
    s.showResumeRoles("Pat Example\nSeattle, WA");
    return [!field("resumeHomeRow").hidden, field("resumeHome").checked];
  };
  const seattle = s.resumeHome("Pat Example\nSeattle, WA"), portland = s.resumeHome("Pat Example\nPortland, OR");
  assert.deepEqual(offer(null), [true, true]);
  assert.deepEqual(offer(portland), [true, false]);
  assert.match(field("resumeHomeText").textContent, /Seattle, Washington.*Portland, Oregon/);
  assert.deepEqual(offer(seattle)[0], false);
  // Unchecking it holds while the rest of the review changes.
  offer(null);
  field("resumeHome").checked = false;
  s.showResumeHome();
  assert.equal(field("resumeHome").checked, false);
});
