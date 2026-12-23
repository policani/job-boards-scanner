import assert from "node:assert/strict";
import test from "node:test";
import { loadScanner } from "./scanner-sandbox.mjs";

const s = loadScanner(process.env.SCANNER_TEST_HTML || undefined, {
  exports: ["AGGREGATE_ABOUT", "AGGREGATE_PLATFORMS", "DEFAULT_SOURCE_LIST", "PLATFORM_APPLY", "RUN_DEFAULTS", "withAggregatesOff"]
});
const AGGREGATES = ["arbeitnow", "himalayas", "jobicy", "remotive"];
const list = value => String(value).split(",").filter(Boolean);

test("aggregate boards start off and stay in the default source list", () => {
  assert.deepEqual([...s.AGGREGATE_PLATFORMS], AGGREGATES);
  for (const platform of AGGREGATES) assert.ok(list(s.RUN_DEFAULTS.sourcesOff).includes(platform), platform);
  for (const platform of ["arbeitnow", "jobicy", "remotive"]) {
    assert.ok(s.DEFAULT_SOURCE_LIST.some(line => line.startsWith(`${platform}|`)), platform);
  }
});

test("employer boards and Get on Board are not treated as aggregates", () => {
  for (const platform of ["greenhouse", "ashby", "lever", "getonbrd"]) {
    assert.equal(list(s.RUN_DEFAULTS.sourcesOff).includes(platform), false, platform);
  }
});

test("every aggregate board has a description", () => {
  for (const platform of AGGREGATES) assert.ok(s.AGGREGATE_ABOUT[platform], platform);
});

test("settings saved before the change get aggregate boards switched off once", () => {
  assert.deepEqual(list(s.withAggregatesOff({ sourcesOff: "" }, "")), AGGREGATES);
  assert.deepEqual(list(s.withAggregatesOff({ sourcesOff: "adp" }, "adp")), ["adp", ...AGGREGATES]);
});

test("a later choice to turn an aggregate board on is kept", () => {
  assert.equal(s.withAggregatesOff({ aggregateDefaults: true }, "remotive"), "remotive");
  assert.equal(s.withAggregatesOff({ aggregateDefaults: true }, ""), "");
});

test("a source list made only of aggregate boards keeps them on", () => {
  assert.equal(s.withAggregatesOff({ sourceList: "jobicy|remote-board\nremotive|remote-keyword-discovery" }, ""), "");
  assert.deepEqual(list(s.withAggregatesOff({ sourceList: ["jobicy|remote-board", "greenhouse|acme"] }, "")), AGGREGATES);
});
