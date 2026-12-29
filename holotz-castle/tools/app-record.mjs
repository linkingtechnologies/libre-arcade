// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Keeps the original's traces of the scenarios as test fixtures.
//
//   node tools/app-record.mjs <app-compare-work-dir>

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { scenarios } from './scenarios.mjs';

const fixtures = new URL('../test/fixtures/app/', import.meta.url);
mkdirSync(fixtures, { recursive: true });
for (const name of Object.keys(scenarios)) {
  writeFileSync(new URL(`${name}.jsonl.gz`, fixtures), gzipSync(readFileSync(`${process.argv[2]}/${name}.jsonl`), { level: 9 }));
}
console.log(`${Object.keys(scenarios).length} scenarios kept`);
