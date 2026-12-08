// SPDX-License-Identifier: MIT
// Dev tooling only. Every level of upstream's game can be finished, at a
// 60 Hz and a 144 Hz refresh rate (the character moves a fixed distance per
// frame while gravity runs on real time, so the two are different games),
// and the ending cannot be left. See tools/solve-levels.mjs.

import { test } from "node:test";
import assert from "node:assert/strict";
import { solveLevels } from "../tools/solve-levels.mjs";

for (const fps of [60, 144]) {
  test(`levels 1 to 11 can be finished at ${fps} fps, the ending cannot be left`, () => {
    const results = solveLevels({ fps });
    assert.equal(results.length, 12);
    for (const r of results.slice(0, 11)) assert.ok(r.ok, `level ${r.level} "${r.name}"`);
    assert.equal(results[11].ok, false, "the ending boxes the hero in");
  });
}
