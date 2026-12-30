// Pace: one bad board never slows its platform, real refusals do, and a held-back platform recovers.
import test from "node:test";
import assert from "node:assert/strict";
import { loadScanner } from "./scanner-sandbox.mjs";

const load = (globals = {}) => loadScanner(undefined, { exports: ["platformQueue", "readPace", "writePace", "rememberedRate", "probeWait", "fetchJson", "fetchText"], globals: { indexedDB: undefined, ...globals } });
const boards = (n, platform = "lever") => Array.from({ length: n }, (_, i) => ({ platform, slug: "zz-" + i }));
const MIN = 60000;
// A clock the test moves, so cruise control runs without waiting.
function clock() {
  let now = Date.now();
  class Moved extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  return { Date: Moved, tick: ms => { now += ms; }, now: () => now };
}

test("one board failing over and over is not a refusal", () => {
  const q = load().platformQueue(boards(100), 16);
  const now = Date.now();
  for (let i = 0; i < 8; i++) assert.equal(q.softFail("lever", "zz-1", now + i * 1000), false);
});

test("a few slow boards among many answers are not a refusal; most boards failing is", () => {
  const list = boards(200), q = load().platformQueue(list, 16), now = Date.now();
  for (let i = 0; i < 100; i++) q.success(list[i], 200, now);
  for (let i = 0; i < 10; i++) assert.equal(q.softFail("lever", "slow-" + i, now), false);
  const r = load().platformQueue(list, 16);
  assert.equal(r.softFail("lever", "a", now), false);
  assert.equal(r.softFail("lever", "b", now), false);
  assert.equal(r.softFail("lever", "c", now), true);
});

test("a board failing alone is tried once more; a refused board up to six times", () => {
  const list = boards(100), q = load().platformQueue(list, 16);
  assert.equal(q.retry(list[0], true), true);
  assert.equal(q.retry(list[0], true), false);
  for (let i = 0; i < 6; i++) assert.equal(q.retry(list[1]), true);
  assert.equal(q.retry(list[1]), false);
});

test("a platform held back with no refusals climbs from 74 to 300 boards a minute within half an hour, and stops there", async () => {
  const c = clock(), s = load({ Date: c.Date });
  s.writePace(v => { v.limits.greenhouse = { rate: 1.54, at: c.now() }; });
  const list = boards(100000, "greenhouse"), q = s.platformQueue(list, 16);
  for (let i = 0; i < 30 * 6; i++) { c.tick(10000); const src = await q.take(); q.success(src, 100, c.now()); q.release(src); }
  assert.equal(Math.round(s.rememberedRate("greenhouse") * 0.8 * 60), 300);
  for (let i = 0; i < 60 * 6; i++) { c.tick(10000); const src = await q.take(); q.success(src, 100, c.now()); q.release(src); }
  assert.equal(Math.round(s.rememberedRate("greenhouse") * 0.8 * 60), 300);
});

test("each refusal doubles the wait before the next try, up to 20 minutes, and a quiet 6 hours clears it", () => {
  const c = clock(), s = load({ Date: c.Date });
  s.writePace(v => { v.limits.lever = { rate: 1, at: c.now() }; });
  const q = s.platformQueue(boards(1000), 16), waits = [];
  for (let i = 0; i < 4; i++) { c.tick(5 * MIN); q.pushback("lever", c.now()); q.success({ platform: "lever", slug: "x" }, 100, c.now()); waits.push(s.probeWait("lever") / MIN); }
  assert.deepEqual(waits, [6, 12, 20, 20]);
  assert.ok(s.rememberedRate("lever") <= 1);
  c.tick(6.1 * 60 * MIN);
  assert.equal(s.probeWait("lever") / MIN, 3);
});

test("a check page (HTTP 202) counts as a refusal, never as an empty board", async () => {
  const s = load({ fetch: async () => ({ ok: true, status: 202, json: async () => ({}), text: async () => "" }), AbortSignal: { timeout: () => null, any: () => null } });
  await assert.rejects(s.fetchText("https://x.test"), /HTTP 429/);
  await assert.rejects(s.fetchJson("https://x.test"), /HTTP 429/);
});

test("a pause a site asked for still holds after a quick Stop and restart", async () => {
  const c = clock(), s = load({ Date: c.Date }), stop = new AbortController();
  const q = s.platformQueue(boards(100), 16, stop.signal);
  await q.take();
  q.pushback("lever", c.now());
  stop.abort();
  const again = s.platformQueue(boards(100), 16);
  const early = again.take();
  assert.equal(await Promise.race([early, Promise.resolve("held")]), "held");
  c.tick(61000);
  again.wake();
  assert.equal((await early).platform, "lever", "and it ends on time");
});

test("Stop ends the Get on Board searches at once, and their spacing outlasts it", async () => {
  const waits = [], sent = [];
  const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
    exports: ["fetchGetOnBoard"],
    globals: { indexedDB: undefined, setTimeout: (f, ms) => { waits.push(ms); return 0; },
      fetch: async url => { sent.push(url); return new Response('{"data":[]}', { status: 200 }); } }
  });
  const criteria = { titleStrong: ["Program Manager", "Project Manager", "Chief of Staff"], titleModerate: [] };
  s.fetchGetOnBoard(criteria);
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(sent.length, 1);
  const spacing = waits.at(-1);
  assert.ok(spacing > 300 && spacing <= 500);
  waits.length = 0;
  s.fetchGetOnBoard(criteria);
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(sent.length, 1, "a restart waits out the same half second");
  assert.ok(waits.some(ms => ms > 300 && ms <= 500));
});
