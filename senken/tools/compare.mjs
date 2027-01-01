#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// Plays the scripts with the port and compares the result with what the
// original said, byte for byte.
//
//   node tools/compare.mjs <work directory of run.sh>/out [name ...]

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { play } from './transcript.mjs';
import { SCRIPTS, scriptOf } from './scripts.mjs';

const [out, ...names] = process.argv.slice(2);
if (!out) throw new Error('usage: node tools/compare.mjs <out directory> [name ...]');
let failed = 0;

for (const name of names.length ? names : SCRIPTS) {
  for (const [seed, suffix] of [[1, 'zero-a'], [2, 'seed2']]) {
    const expected = readFileSync(join(out, `${name}.${suffix}`), 'latin1');
    const start = Date.now();
    let actual;
    try {
      actual = play(seed, scriptOf(name));
    } catch (error) {
      console.log(`${name} seed ${seed}: ${error.stack.split('\n').slice(0, 6).join('\n')}`);
      failed++;
      continue;
    }
    const seconds = ((Date.now() - start) / 1000).toFixed(1);
    if (actual === expected) {
      console.log(`${name} seed ${seed}: identical, ${expected.length} bytes (${seconds} s)`);
      continue;
    }
    failed++;
    writeFileSync(join(out, `${name}.${suffix}.js`), actual, 'latin1');
    const a = expected.split('\n');
    const b = actual.split('\n');
    let at = a.findIndex((line, i) => line !== b[i]);
    if (at < 0) at = a.length;
    let column = 0;
    while (column < (a[at]?.length ?? 0) && a[at][column] === b[at]?.[column]) column++;
    const cut = (line) => JSON.stringify((line ?? '<end>').slice(Math.max(0, column - 40), column + 80));
    console.log(`${name} seed ${seed}: differs at line ${at + 1} of ${a.length}, column ${column + 1} (${seconds} s)`);
    console.log(`  original ${cut(a[at])}\n  port     ${cut(b[at])}`);
  }
}
process.exitCode = failed ? 1 : 0;
