// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Compares, pixel by pixel, the port's 52 cards and back with the ones the
// original's Draw.c draws on an X server.
// usage: node tools/frames.mjs cards.ppm [--fixture]   (from tools/oracle/cards.sh)
// --fixture also stores the original's sheet for npm test.

import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { compareSheet } from './compare-sheet.mjs';

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error('usage: node tools/frames.mjs cards.ppm [--fixture]');
  process.exit(2);
}
const bytes = readFileSync(file);
const differences = compareSheet(bytes);
for (const { name, pixels } of differences.slice(0, 10)) console.log(`${name}: ${pixels} pixels differ`);
console.log(`53 cards compared, ${differences.length} differ`);
if (flag === '--fixture' && !differences.length) {
  writeFileSync(new URL('../test/fixtures/cards.ppm.gz', import.meta.url), gzipSync(bytes, { level: 9 }));
}
process.exit(differences.length ? 1 : 0);
