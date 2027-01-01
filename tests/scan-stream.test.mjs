// The scan animation's stream: starts wide, narrows at every check, ends in Main and Review lanes.
// Run with: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadScanner, SCANNER_HTML } from "./scanner-sandbox.mjs";

const { streamHeights } = loadScanner(undefined, { exports: ["streamHeights"], globals: { indexedDB: undefined } });
const order = [0, 1, 2, 3, 4, 5];
const scans = {
  large: [[498210, 67390, 21840, 14630, 9120, 412, 692], 186],
  "no Main jobs": [[41900, 4490, 890, 702, 210, 0, 18], 0],
  "one filter does everything": [[612480, 0, 0, 0, 0, 0, 0], 0],
  "nothing read yet": [[0, 0, 0, 0, 0, 0, 0], 0],
};

for (const [name, [counts, main]] of Object.entries(scans)) {
  test(`${name}: the stream fills its height, narrows visibly at each check and ends in two thin lanes`, () => {
    for (const height of [60, 110, 160]) {
      const H = streamHeights(counts, main, order, height);
      assert.ok(Math.abs(H[0] - height) < 0.001);
      for (let i = 0; i < 6; i++) assert.ok(H[i] - H[i + 1] >= height * 0.08, `check ${i + 1} of ${name} at ${height}`);
      assert.ok(H[7] >= 4 && H[6] - H[7] >= 4, "both lanes can be seen");
      assert.ok(H[6] <= 12);
    }
  });
}

test("the larger of Main and Review gets the wider lane", () => {
  const lanes = (main, review) => { const H = streamHeights([9, 9, 9, 9, 9, 9, review], main, order, 110); return [H[7], H[6] - H[7]]; };
  const more = lanes(10, 500), fewer = lanes(500, 10);
  assert.ok(more[1] > more[0]);
  assert.ok(fewer[0] > fewer[1]);
});

test("Main and Review are labeled together, and Review is not one of the filters below", () => {
  const html = fs.readFileSync(SCANNER_HTML, "utf8");
  const line = html.match(/<div class="ds-hud ds-r">.*<\/div>/)[0];
  assert.ok(line.indexOf('id="dsMain"') > 0 && line.indexOf('id="dsReview"') > line.indexOf('id="dsMain"'));
  assert.ok(html.includes("gates.slice(0, 6).map((g, k) => `<div class=\"ds-lab\""));
});
