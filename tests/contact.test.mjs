// The Contact tab: inquiry types, their prompts and their links.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { loadScanner, SCANNER_HTML } from "./scanner-sandbox.mjs";

const html = fs.readFileSync(SCANNER_HTML, "utf8");
const { BUSINESS_INQUIRIES } = loadScanner(SCANNER_HTML, { exports: ["BUSINESS_INQUIRIES"] });
const options = [...html.match(/<select id="fbType">([\s\S]*?)<\/select>/)[1].matchAll(/<option value="([^"]+)">/g)].map(m => m[1]);

test("support and business inquiries are both offered", () => {
  assert.deepEqual(options, ["Bug report", "Feature request", "Question", "Media inquiry", "Investor inquiry", "Commercial license"]);
});
test("every business inquiry is on the menu with its own link", () => {
  const types = Object.keys(BUSINESS_INQUIRIES);
  assert.ok(types.every(type => options.includes(type)));
  assert.equal(new Set(types.map(type => BUSINESS_INQUIRIES[type].link)).size, types.length);
});
test("every type and prompt has French and Spanish", () => {
  const texts = [...options, ...Object.values(BUSINESS_INQUIRIES).map(b => b.prompt)];
  assert.deepEqual(texts.filter(text => !html.includes(`\n  [${JSON.stringify(text)}, "`)), []);
});
test("the license page links to the license inquiry", () => {
  const license = fs.readFileSync(new URL("../LICENSE.md", import.meta.url), "utf8");
  assert.ok(license.includes(`?contact=${BUSINESS_INQUIRIES["Commercial license"].link}`));
});
