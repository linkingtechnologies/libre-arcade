// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// usage: node tools/compare.mjs DIR   (DIR filled by tools/oracle/run.sh)

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { replay } from './replay.mjs';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: node tools/compare.mjs DIR');
  process.exit(2);
}
let runs = 0;
let steps = 0;
let failed = 0;
for (const name of readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort()) {
  const result = replay(readFileSync(join(dir, name), 'utf8').split('\n'));
  runs++;
  steps += result.steps;
  if (result.difference) {
    failed++;
    if (failed <= 3) console.log(name, JSON.stringify(result.difference).slice(0, 700));
  }
}
console.log(`${runs} runs, ${steps} actions compared, ${failed} runs differ`);
process.exit(failed || !runs ? 1 : 0);
