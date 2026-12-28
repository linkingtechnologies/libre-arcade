// SPDX-License-Identifier: GPL-3.0-or-later
// Replays the recorded output of the original Java classes on the port. No
// Java needed here; `npm run oracle` runs the Java live, on far more cases.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";

import { CHECKS } from "./support/compare.mjs";

const fixtures = JSON.parse(
  gunzipSync(readFileSync(new URL("./fixtures/oracle.json.gz", import.meta.url))),
);

const WHAT = {
  geometry: "segment crossing and rounded distance",
  graphs: "generated graph, node by node and edge by edge",
  games: "whole games: AI choice, edge values, paths and winner",
  synthetic: "AI on arbitrary graphs with contracted edges",
  select: "edge selection by proximity, every board point",
};

test("the fixtures cover every comparison", () => {
  assert.deepEqual(Object.keys(fixtures).sort(), Object.keys(CHECKS).sort());
});

for (const [mode, records] of Object.entries(fixtures)) {
  test(`same as the Java original: ${WHAT[mode]}`, () => {
    assert.ok(records.length > 0);
    for (const record of records) CHECKS[mode](record);
  });
}
