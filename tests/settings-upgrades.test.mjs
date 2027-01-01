import assert from "node:assert/strict";
import test from "node:test";
import { loadScanner } from "./scanner-sandbox.mjs";

// Requirements 2027-01-01, A2: one ordered list of upgrades runs wherever saved settings enter.
const KEY = "jobSearchEngineCriteria_v1", PROFILES = `${KEY}:profiles:v1`, BEFORE = `${KEY}:beforeUpgrade`, MARKS = `${KEY}:marks`;
const library = "library: () => profileLibrary, active: () => activeProfileId, marksKey: MARKS_KEY";
const LISTS = ["titleStrong", "titleModerate", "seniorityTerms", "titleExclude", "bodyEvidence", "bodyExclude",
  "functionPhrases", "toolTerms", "employerExclude", "resumeRoles", "sourceChanges", "usStates", "compFloor", "ageDays"];

const original = {
  titleStrong: "Program Manager\nDirector, PMO", titleModerate: "Chief of Staff", seniorityTerms: "Senior", titleExclude: "Intern",
  bodyEvidence: "portfolio governance\nbenefits realization", bodyExclude: "polygraph", employerExclude: "Acme",
  usStates: "wa", compFloor: "150000", ageDays: "14", newHours: "48", sourcesOff: "adp"
};
const december12 = {
  ...original, functionPhrases: "steering committee\nPMO", toolTerms: "Jira\nSmartsheet", descriptionScoring: true,
  newHours: "0", sourceChanges: { removed: ["greenhouse|stripe"], added: [["", "lever|mine"]] }
};
const resume = {
  ...december12, aggregateDefaults: true, sourcesOff: "jobicy", resumeRoles: [
    { title: "Program Manager", related: ["Project Lead"], functions: ["run intake"], phrases: ["governance"], tools: ["Jira"], seniority: ["Senior"], specialty: "" }]
};
const current = { ...resume, settingsVersion: 1 };
delete current.newHours;
const samples = { original, december12, resume, current };

const storage = entries => {
  const map = new Map(Object.entries(entries));
  return { map, getItem: k => map.has(k) ? map.get(k) : null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k), key: () => null, length: 0 };
};
const entries = Object.entries(samples).map(([name, settings]) => ({ id: name, name, settings }));
const open = (local, exports = []) => loadScanner(undefined, { globals: { crypto: globalThis.crypto, localStorage: local }, exports: [library, ...exports] });
const plain = v => JSON.parse(JSON.stringify(v));

test("every saved profile opens with no lost entries, and upgrading twice changes nothing", () => {
  const { upgradeSettings } = loadScanner(undefined, { exports: ["upgradeSettings"] });
  for (const [name, settings] of Object.entries(samples)) {
    const before = plain(settings), once = upgradeSettings(settings, { name });
    assert.deepEqual(settings, before, `${name}: the saved object itself is not edited`);
    for (const key of LISTS) assert.deepEqual(plain(once[key] ?? null), before[key] ?? null, `${name}: ${key}`);
    assert.equal("newHours" in once, false);
    assert.equal(once.settingsVersion, 1);
    assert.equal(upgradeSettings(once, { name }), once, `${name}: a second upgrade returns the same settings`);
    // An older copy of the scanner saves without the version number, so the steps can run again.
    const { settingsVersion, ...resaved } = once;
    assert.deepEqual(plain(upgradeSettings(resaved, { name })), plain(once));
  }
});

test("aggregate boards are switched off once, and a later choice stays", () => {
  const { upgradeSettings } = loadScanner(undefined, { exports: ["upgradeSettings"] });
  assert.match(upgradeSettings(original).sourcesOff, /^adp,.*himalayas.*jobicy/);
  assert.equal(upgradeSettings(resume).sourcesOff, "jobicy");
});

test("an example's older copy gets its example's tools; other profiles do not", () => {
  const { upgradeSettings, PROFILE_TEMPLATES } = loadScanner(undefined, { exports: ["upgradeSettings", "PROFILE_TEMPLATES"] });
  const template = PROFILE_TEMPLATES.find(t => t.settings.toolTerms?.length);
  assert.deepEqual(plain(upgradeSettings({}, { name: "Mine", template: template.name }).toolTerms), plain(template.settings.toolTerms));
  assert.equal("toolTerms" in upgradeSettings({}, { name: "Mine" }), false);
});

test("page load upgrades every saved profile, keeps one copy of the old text and leaves job marks alone", () => {
  const raw = JSON.stringify({ defaultId: "december12", entries });
  const marksKey = open(storage({})).marksKey;
  const marks = JSON.stringify({ applied: { "a|1": { at: 1798000000000, title: "Lead" } }, hidden: { "b|2": { at: Date.now(), posted: 0 } } });
  const local = storage({ [PROFILES]: raw, [marksKey]: marks });
  const page = open(local, ["appliedJobs", "hiddenJobs"]);
  assert.equal(page.active(), "december12");
  const saved = JSON.parse(local.map.get(PROFILES)).entries;
  assert.deepEqual(saved.map(p => p.settings.settingsVersion), [1, 1, 1, 1]);
  const kept = JSON.parse(local.map.get(BEFORE));
  assert.equal(kept.raw, raw);
  assert.equal(kept.key, PROFILES);
  assert.deepEqual([...page.appliedJobs.keys()], ["a|1"]);
  assert.deepEqual([...page.hiddenJobs.keys()], ["b|2"]);
  // Opening again upgrades nothing and keeps the first copy.
  const after = local.map.get(PROFILES);
  open(local);
  assert.equal(local.map.get(PROFILES), after);
  assert.equal(JSON.parse(local.map.get(BEFORE)).savedAt, kept.savedAt);
});

test("with no room for the copy, the upgraded profile still opens and the saved text stays", () => {
  const raw = JSON.stringify({ defaultId: "original", entries });
  const local = storage({ [PROFILES]: raw });
  const set = local.setItem;
  local.setItem = (k, v) => { if (k === BEFORE) throw new Error("full"); set(k, v); };
  const page = open(local);
  assert.equal(page.library().entries[0].settings.settingsVersion, 1);
  assert.equal(local.map.get(PROFILES), raw);
});

test("settings from before profiles are upgraded and copied", () => {
  const local = storage({ [KEY]: JSON.stringify(original) });
  const page = open(local, ["loadSearchSettings"]);
  const kept = JSON.parse(local.map.get(BEFORE));
  assert.equal(kept.key, KEY);
  assert.equal(JSON.parse(kept.raw).newHours, "48");
  assert.equal(page.library().entries.length, 1);
});

test("an unreadable profile is reported and kept as it is, and the others still open and save", () => {
  const broken = { id: "broken", name: "Broken", settings: "not settings", note: 7 };
  const local = storage({ [PROFILES]: JSON.stringify({ defaultId: "broken", entries: [broken, ...entries] }) });
  const page = open(local, ["unreadableNote", "createProfile", "profileSnapshot", "unreadable: () => unreadableProfiles"]);
  assert.equal(page.active(), "original");
  assert.equal(page.unreadable().length, 1);
  assert.match(page.unreadableNote(1), /could not be read/);
  page.createProfile("Another", { titleStrong: "Analyst" });
  const saved = JSON.parse(local.map.get(PROFILES)).entries;
  assert.deepEqual(saved.at(-1), broken);
  assert.equal(saved.length, entries.length + 2);
});

test("saved text that is not profiles at all is left untouched", () => {
  for (const raw of ["{oops", JSON.stringify({ entries: [] }), JSON.stringify({ defaultId: "x", entries: [{ id: "x" }] })]) {
    const local = storage({ [PROFILES]: raw });
    open(local);
    assert.equal(local.map.get(PROFILES), raw);
  }
});

test("imported files are upgraded, and unreadable profiles in a backup are counted", () => {
  const page = open(storage({}), ["readBackup", "readProfileUpload"]);
  const text = JSON.stringify({ kind: "job-boards-scanner-backup", entries: [...entries, { name: "Bad" }] });
  const backup = page.readBackup(text);
  assert.equal(backup.unreadable, 1);
  assert.deepEqual([...backup.entries.map(p => p.settings.settingsVersion)], [1, 1, 1, 1]);
  assert.equal(page.readProfileUpload(JSON.stringify(entries[0])).entries[0].settings.settingsVersion, 1);
  assert.throws(() => page.readProfileUpload(text));
});
