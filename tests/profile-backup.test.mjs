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
