import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const s = loadScanner(undefined, { exports: ["withUpdate", "isUpdatedJob", "isNewJob", "setNewWindow", "greenhouseJob"] });
const ago = h => new Date(Date.now() - h * 3600000).toISOString();

test("an edit more than a day after posting is kept; publishing edits are not", () => {
  assert.equal(s.withUpdate({ posted: ago(24 * 18) }, ago(3)).updatedAt !== undefined, true);
  assert.equal(s.withUpdate({ posted: ago(24 * 18) }, ago(24 * 18 - 2)).updatedAt, undefined);
  assert.equal(s.withUpdate({ posted: "" }, ago(3)).updatedAt, undefined);
  assert.equal(s.withUpdate({ posted: ago(48) }, "").updatedAt, undefined);
});

test("Updated shows while the edit is inside the New window, never on a New job", () => {
  s.setNewWindow(24);
  assert.equal(s.isUpdatedJob(s.withUpdate({ posted: ago(24 * 18) }, ago(3))), true);
  assert.equal(s.isUpdatedJob(s.withUpdate({ posted: ago(24 * 18) }, ago(30))), false);
  const fresh = s.withUpdate({ posted: ago(2) }, ago(1));
  assert.equal(s.isUpdatedJob(fresh), false);
  s.setNewWindow(0);
  assert.equal(s.isUpdatedJob(s.withUpdate({ posted: ago(24 * 18) }, ago(3))), false);
  s.setNewWindow(24);
});

test("Greenhouse jobs carry the board's edit date", () => {
  const j = s.greenhouseJob("acme", { id: 1, title: "Program Manager", first_published: ago(24 * 18), updated_at: ago(5), location: { name: "Remote" }, absolute_url: "https://job-boards.greenhouse.io/acme/jobs/1" }, 30);
  assert.equal(s.isUpdatedJob(j), true);
});
