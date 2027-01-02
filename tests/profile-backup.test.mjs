import assert from "node:assert/strict";
import test from "node:test";
import { loadScanner } from "./scanner-sandbox.mjs";

const { readBackup } = loadScanner(undefined, { exports: ["readBackup"] });

test("current backups retain each results list's hide setting", () => {
  const backup = readBackup(JSON.stringify({
    kind: "job-boards-scanner-backup",
    entries: [{ name: "Saved search", settings: {} }],
    done: { hide: { mainResults: false, reviewResults: true } }
  }));

  assert.equal(backup.hide.mainResults, false);
  assert.equal(backup.hide.reviewResults, true);
});

test("legacy backups keep the shared hide setting and restore Done marks as Applied", () => {
  const backup = readBackup(JSON.stringify({
    kind: "job-boards-scanner-backup",
    entries: [],
    done: { hide: true, marks: { "legacy-job": 42 } }
  }));

  assert.equal(backup.hide, true);
  assert.equal(backup.applied["legacy-job"].at, 42);
});

// Marco, 2026-12-30: importing a file switches to its profile at once, and the active profile is
// the one that opens next time.
const library = "library: () => profileLibrary, active: () => activeProfileId, saved: () => JSON.parse(localStorage.getItem(PROFILES_KEY))";
const file = (names, defaultId) => ({
  kind: "job-boards-scanner-backup", defaultId,
  entries: names.map(name => ({ id: `file-${name}`, name, settings: { titleStrong: name } })), done: {}
});
const globals = { crypto: globalThis.crypto };
const nameOf = (page, id) => page.library().entries.find(p => p.id === id)?.name;

test("old profiles and backups retain Posted within but discard the retired New setting", () => {
  const page = loadScanner(undefined, { exports: ["readProfileLibrary", "readProfileUpload", "readBackup"] });
  const data = file(["Mine"], "file-Mine");
  data.entries[0].settings = { ageDays: "14", newHours: "0" };
  const text = JSON.stringify(data);
  for (const read of [raw => page.readProfileLibrary(raw).library, page.readProfileUpload, page.readBackup]) {
    const { settings } = read(text).entries[0];
    assert.equal(settings.ageDays, "14");
    assert.equal("newHours" in settings, false);
  }
});

test("an imported backup's profile becomes active and opens next time, keeping the profiles already here", () => {
  const page = loadScanner(undefined, { globals, exports: ["readBackup", "importBackup", library] });
  const before = page.library().entries.map(p => p.name);
  page.importBackup(page.readBackup(JSON.stringify(file(["First", "Second"], "file-Second"))));
  assert.equal(nameOf(page, page.active()), "Second");
  assert.equal(page.saved().defaultId, page.active());
  assert.deepEqual([...page.library().entries.map(p => p.name)], [...before, "First", "Second"]);
});

test("importing the same file again switches back to its profile without adding copies", () => {
  const page = loadScanner(undefined, { globals, exports: ["readBackup", "importBackup", "loadProfile", library] });
  const text = JSON.stringify(file(["Mine"], "file-Mine"));
  page.importBackup(page.readBackup(text));
  const mine = page.active(), count = page.library().entries.length;
  page.loadProfile(page.library().entries.find(p => p.id !== mine));
  assert.notEqual(page.active(), mine);
  assert.equal(page.saved().defaultId, page.active());
  page.importBackup(page.readBackup(text));
  assert.equal(page.active(), mine);
  assert.equal(page.saved().defaultId, mine);
  assert.equal(page.library().entries.length, count);
});

test("a backup that names no saved profile opens its first one", () => {
  const page = loadScanner(undefined, { globals, exports: ["readBackup", "importBackup", library] });
  page.importBackup(page.readBackup(JSON.stringify(file(["First", "Second"], undefined))));
  assert.equal(nameOf(page, page.active()), "First");
});

test("the exported active profile wins over an older default and survives a fresh page load", () => {
  const page = loadScanner(undefined, {
    globals, exports: ["readBackup", "importBackup", "backupData", "localStorage", library]
  });
  const backup = file(["My search", "Work"], "file-My search");
  backup.entries[0].settings = {};
  backup.activeProfileId = "file-Work";
  page.importBackup(page.readBackup(JSON.stringify(backup)));
  const saved = page.backupData();
  assert.equal(saved.activeProfileId, page.active());
  assert.equal(saved.defaultId, page.active());
  const reopened = loadScanner(undefined, {
    globals: { ...globals, localStorage: page.localStorage }, exports: [library]
  });
  assert.equal(reopened.active(), page.active());
  assert.equal(nameOf(reopened, reopened.active()), "Work");
});

test("an older blank starter default yields to a configured search, including on reimport", () => {
  const page = loadScanner(undefined, { globals, exports: ["readBackup", "importBackup", library] });
  const backup = file(["My search", "Work"], "file-My search");
  backup.entries[0].settings = { titleStrong: [] };
  const text = JSON.stringify(backup);
  page.importBackup(page.readBackup(text));
  const work = page.active();
  assert.equal(nameOf(page, work), "Work");
  page.importBackup(page.readBackup(text));
  assert.equal(page.active(), work);
  assert.equal(page.saved().defaultId, work);
});

test("missing IDs do not cause the last blank profile to override a saved search", () => {
  const page = loadScanner(undefined, { globals, exports: ["readBackup", "importBackup", library] });
  const backup = file(["Work", "Blank"], undefined);
  for (const entry of backup.entries) delete entry.id;
  backup.entries[1].settings = {};
  page.importBackup(page.readBackup(JSON.stringify(backup)));
  assert.equal(nameOf(page, page.active()), "Work");
});

test("profile-only uploads reuse saved profiles and leave job history alone", () => {
  const page = loadScanner(undefined, {
    globals, exports: ["readProfileUpload", "importBackup", "backupData", library]
  });
  const incoming = file(["First", "Second"], "file-Second");
  incoming.done = { applied: { imported: { at: 123 } }, hidden: { hidden: { at: Date.now() } }, hide: true };
  const before = JSON.stringify(page.backupData().done);
  const data = page.readProfileUpload(JSON.stringify(incoming));
  page.importBackup(data);
  const count = page.library().entries.length;
  page.importBackup(data);
  assert.equal(page.library().entries.length, count);
  assert.equal(nameOf(page, page.active()), "Second");
  assert.equal(JSON.stringify(page.backupData().done), before);
  assert.equal(page.readProfileUpload(JSON.stringify(incoming.entries[0])).entries[0].name, "First");
  assert.throws(() => page.readProfileUpload(JSON.stringify({ entries: [incoming.entries[0], {}] })));
  assert.throws(() => page.readProfileUpload(JSON.stringify({ name: "Bad", settings: { titleStrong: [{}] } })));
});

test("an old backup's Done marks don't turn hidden jobs back into applications", () => {
  const page = loadScanner(undefined, { globals, exports: ["readBackup", "importBackup", "appliedJobs", "hiddenJobs"] });
  const done = Date.UTC(2026, 11, 5), later = Date.UTC(2026, 11, 20);
  for (const key of ["passed", "applied later"]) page.hiddenJobs.set(key, { at: Date.now(), posted: 0 });
  const backup = file(["First"], "file-First");
  backup.done = { applied: { passed: { at: done }, "applied later": { at: later }, "not here": { at: done } }, hidden: {} };
  page.importBackup(page.readBackup(JSON.stringify(backup)));
  assert.deepEqual([...page.appliedJobs.keys()].sort(), ["applied later", "not here"]);
  assert.deepEqual([...page.hiddenJobs.keys()], ["passed"]);
});

test("deleting a profile keeps the active search, and importing after deleting them all replaces the blank one", () => {
  const exports = ["readProfileUpload", "importBackup", "backupData", "removeProfiles", "localStorage", library];
  const page = loadScanner(undefined, { globals, exports });
  page.importBackup(page.readProfileUpload(JSON.stringify(file(["First", "Second"], "file-Second"))));
  const active = page.active();
  const first = page.library().entries.find(p => p.name === "First");
  page.removeProfiles(new Set([first.id]));
  assert.equal(page.active(), active);
  const saved = page.backupData();
  page.removeProfiles(new Set(page.library().entries.map(p => p.id)));
  assert.equal(page.library().entries.length, 1);
  assert.equal(page.library().entries[0].settings.titleStrong.length, 0);
  const reopened = loadScanner(undefined, { globals: { ...globals, localStorage: page.localStorage }, exports });
  reopened.importBackup(reopened.readProfileUpload(JSON.stringify(saved)));
  assert.deepEqual(Array.from(reopened.library().entries, p => p.name), Array.from(saved.entries, p => p.name));
  assert.equal(nameOf(reopened, reopened.active()), "Second");
  assert.equal(reopened.active(), reopened.saved().defaultId);
});

// Marco, 2027-01-02: one list of profiles, opened by Edit profiles and shown under Profiles & backup.
test("any profile can be renamed in place, and the name must be unique", () => {
  const page = loadScanner(undefined, { globals, exports: ["readBackup", "importBackup", "renameProfile", library] });
  page.importBackup(page.readBackup(JSON.stringify(file(["First", "Second"], "file-Second"))));
  const active = page.active(), first = page.library().entries.find(p => p.name === "First").id;
  page.renameProfile(first, "  Operations ");
  assert.equal(nameOf(page, first), "Operations");
  assert.equal(page.active(), active, "renaming another profile does not switch to it");
  for (const name of ["second", "   "]) page.renameProfile(first, name);
  assert.equal(nameOf(page, first), "Operations");
  assert.deepEqual(page.saved().entries.map(p => p.name), page.library().entries.map(p => p.name));
});

test("deleting the active profile opens another one, and deleting the last leaves a blank search", async () => {
  const page = loadScanner(undefined, { globals, exports: ["readBackup", "importBackup", "deleteProfile", library] });
  page.importBackup(page.readBackup(JSON.stringify(file(["First", "Second"], "file-Second"))));
  const count = page.library().entries.length;
  await page.deleteProfile(page.active());
  assert.equal(page.library().entries.length, count - 1);
  assert.ok(nameOf(page, page.active()));
  for (let i = page.library().entries.length; i > 0; i--) await page.deleteProfile(page.library().entries[0].id);
  assert.equal(page.library().entries.length, 1);
  assert.equal(page.library().entries[0].settings.titleStrong.length, 0);
});
