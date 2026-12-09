// SPDX-License-Identifier: GPL-3.0-or-later
// M0 evaluation tooling for ONOFF. Loads the original src/levels.js (read
// only, from reference/) in a VM with a seeded Math.random, the same LCG the
// browser harness injects, so a seed gives the same three random levels
// (12, 14 and 17) here and in the page.

import { readFileSync } from "node:fs";
import vm from "node:vm";

export const LEVELS_JS = new URL("../../reference/onoff/original-source/js13k-2018-cb1e2e4/src/levels.js", import.meta.url);

export function lcg(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// random: another generator for the three random levels (M2's seed sweep).
export function loadLevels(seed = 1, random = lcg(seed)) {
  const src = readFileSync(LEVELS_JS, "utf8").replace("export default", "module.exports =");
  const math = Object.create(Math);
  math.random = random;
  const ctx = vm.createContext({ module: { exports: null }, Math: math });
  vm.runInContext(src, ctx, { filename: "levels.js" });
  // Round-trip through JSON: the same form the game reads from ?level=.
  return JSON.parse(JSON.stringify(ctx.module.exports));
}

export const RANDOM_LEVELS = [12, 14, 17]; // 1-based
