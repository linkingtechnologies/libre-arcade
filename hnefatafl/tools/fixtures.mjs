// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Keeps the beginning of some games of the last comparison as test fixtures, so the tests can
// check the port against the original without a C compiler. Run `npm run compare` first.
//
// usage: node tools/fixtures.mjs

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { parseRules } from '../public/src/rules.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const games = `${root}evidence/compare/games`;
const out = `${root}test/fixtures`;

// The lines up to and including the legal moves of position number `positions`.
function beginning(text, positions) {
  const kept = [];
  let seen = 0;
  for (const line of text.split('\n')) {
    if (line.startsWith('S ')) seen += 1;
    if (seen > positions) break;
    if (line) kept.push(line);
  }
  return `${kept.join('\n')}\n`;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const rules of readdirSync(`${root}public/data/rules`).sort()) {
  const { width } = parseRules(readFileSync(`${root}public/data/rules/${rules}`, 'utf8'));
  const big = width >= 19;
  const wanted = [
    ['random-1', big ? 30 : 60],
    ['computer-2-1', big ? 12 : 30],
    ['computer-3-1', big ? 0 : width > 11 ? 10 : 30],
    ['computer-4-1', width > 9 ? 0 : 14],
  ];
  for (const [kind, positions] of wanted) {
    const path = `${games}/${rules}-${kind}.txt`;
    if (positions === 0 || !existsSync(path)) continue;
    writeFileSync(`${out}/${rules}-${kind}.txt.gz`, gzipSync(beginning(readFileSync(path, 'utf8'), positions), { level: 9 }));
  }
}
console.log(`${readdirSync(out).length} games kept`);
