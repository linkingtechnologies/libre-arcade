#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// Records the size and SHA-256 of what the ORIGINAL said, for the tests. Run it
// after tools/oracle/run.sh, never on transcripts of the port.
//
//   node tools/record.mjs <work directory of run.sh>/out

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SCRIPTS } from './scripts.mjs';

const [out] = process.argv.slice(2);
if (!out) throw new Error('usage: node tools/record.mjs <out directory>');

const record = {};
for (const name of SCRIPTS) {
  for (const [seed, suffix] of [[1, 'zero-a'], [2, 'seed2']]) {
    const data = readFileSync(join(out, `${name}.${suffix}`));
    record[`${name} ${seed}`] = { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
  }
}
writeFileSync(new URL('../test/fixtures/oracle.json', import.meta.url), `${JSON.stringify(record, null, 2)}\n`);
console.log(`${Object.keys(record).length} transcripts recorded`);
