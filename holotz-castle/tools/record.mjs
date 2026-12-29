// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Keeps runs of a fuzz work folder as test fixtures: the longest winning and
// losing run of each level.
//
//   node tools/record.mjs <fuzz-work-dir>

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const work = process.argv[2];
const fixtures = new URL('../test/fixtures/', import.meta.url);
const best = new Map();
for (const file of readdirSync(work).filter((name) => name.endsWith('.jsonl'))) {
  const text = readFileSync(`${work}/${file}`, 'utf8').trim();
  if (!text) continue;
  const lines = text.split('\n');
  const result = JSON.parse(lines.at(-1)).r;
  const id = file.slice(0, -'.jsonl'.length);
  const key = `${id.replace(/-\d+$/, '')}-${result}`;
  if (!best.has(key) || best.get(key).frames < lines.length) best.set(key, { id, frames: lines.length, text });
}
// Only the level runs: fixtures/app/ belongs to tools/app-record.mjs.
mkdirSync(fixtures, { recursive: true });
for (const name of readdirSync(fixtures)) if (/\.(in|jsonl\.gz)$/.test(name)) rmSync(new URL(name, fixtures));
for (const { id, text } of best.values()) {
  writeFileSync(new URL(`${id}.in`, fixtures), readFileSync(`${work}/${id}.in`));
  writeFileSync(new URL(`${id}.jsonl.gz`, fixtures), gzipSync(`${text}\n`, { level: 9 }));
}
console.log(`${best.size} runs kept`);
