#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Differential run against the original Java classes.
//   npm run oracle                 the full campaign (needs a JDK)
//   npm run oracle -- --fixtures   also rewrite the small fixtures that
//                                  `npm test` replays without Java

import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

import { CHECKS } from "../test/support/compare.mjs";
import { compileOracle, runOracle } from "../test/support/java.mjs";

// mode, first seed, count, level (0: the seed picks it)
const CAMPAIGN = [
  ["geometry", 1, 200000],
  ["graphs", 1000, 5000, 0],
  ["games", 0, 600, 0],
  ["synthetic", 1, 5000],
  ["select", 7, 5, 0],
];
const FIXTURES = [
  ["geometry", 2, 2000],
  ["graphs", 20, 25, 0],
  ["games", 0, 15, 0],
  ["synthetic", 1, 200],
  ["select", 3, 1, 0],
];

compileOracle();

for (const [mode, ...args] of CAMPAIGN) {
  const started = Date.now();
  const totals = {};
  const records = runOracle(mode, ...args);
  for (const record of records) {
    for (const [key, value] of Object.entries(CHECKS[mode](record))) {
      totals[key] = (totals[key] ?? 0) + value;
    }
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`${mode}: ${records.length} records identical ${JSON.stringify(totals)} (${seconds} s)`);
}

if (process.argv.includes("--fixtures")) {
  const fixtures = Object.fromEntries(FIXTURES.map(([mode, ...args]) => [mode, runOracle(mode, ...args)]));
  const file = new URL("../test/fixtures/oracle.json.gz", import.meta.url);
  writeFileSync(file, gzipSync(JSON.stringify(fixtures), { level: 9 }));
  console.log("fixtures written");
}
