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
  backup.entries[0].settings = { titleStrong: [], titleModerate: [] };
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
