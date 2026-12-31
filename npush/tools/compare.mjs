#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs the original and the port over the same scripts and compares every
// screen: characters, attributes and cursor.
//
//   node tools/compare.mjs            compare
//   node tools/compare.mjs --replay   also check the stand-in terminal against
//                                     the real ncurses library
//   node tools/compare.mjs --write    and keep digests for `npm test`
//
// Needs g++ (and for --replay python3 and ncurses), on Windows through WSL.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SETS, play, scripts } from './scenarios.mjs';

const replay = process.argv.includes('--replay');
const write = process.argv.includes('--write');

// what the original writes for each screen, without the "--- frame" lines
const screens = (path) => readFileSync(path, 'utf8').split(/^--- frame \d+\n/m).slice(1).map((f) => f.replace(/\n$/, ''));
export const digest = (frames) => createHash('sha256').update(frames.join('\n')).digest('hex');

const unix = (path) => (process.platform === 'win32'
  ? path.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll('\\', '/')
  : path);

const work = mkdtempSync(join(tmpdir(), 'npush-oracle-'));
const list = scripts();
for (const script of list) {
  const dir = join(work, script.name);
  mkdirSync(join(dir, 'levels'), { recursive: true });
  for (const level of SETS[script.levels]) writeFileSync(join(dir, 'levels', level.name), level.text, 'latin1');
  writeFileSync(join(dir, 'keys'), `${script.keys}\n`);
}

const sh = [unix(fileURLToPath(new URL('oracle/oracle.sh', import.meta.url))), unix(work)];
if (replay) sh.push('--replay');
if (process.platform === 'win32') {
  execFileSync('wsl', ['-e', 'sh', ...sh], { stdio: 'inherit', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
} else {
  execFileSync('sh', sh, { stdio: 'inherit' });
}

function difference(name, what, a, b) {
  if (a.length !== b.length) console.log(`${name}: ${what}: ${a.length} screens against ${b.length}`);
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    console.log(`${name}: ${what}: screen ${i} differs`);
    const [x, y] = [a[i].split('\n'), b[i].split('\n')];
    x.forEach((line, j) => {
      if (line !== y[j]) console.log(`  line ${j}\n    ${JSON.stringify(line)}\n    ${JSON.stringify(y[j])}`);
    });
    return true;
  }
  return a.length !== b.length;
}

let total = 0;
let failed = 0;
const kept = [];
for (const script of list) {
  const original = screens(join(work, script.name, 'frames.txt'));
  const port = play(script);
  // after "Quit" the original ends; the port goes on to show its empty shell
  const shown = port.slice(0, original.length);
  let bad = difference(script.name, 'original against port', original, shown);
  if (replay) bad = difference(script.name, 'stand-in against ncurses', original, screens(join(work, script.name, 'real.txt'))) || bad;
  total += original.length;
  if (bad) failed++;
  kept.push({ ...script, screens: original.length, sha256: digest(original) });
}
console.log(`${list.length} scripts, ${total} screens compared, ${failed} scripts differ`);

if (write && !failed) {
  writeFileSync(new URL('../test/fixtures/oracle.json', import.meta.url), `${JSON.stringify(kept, null, 1)}\n`);
}
rmSync(work, { recursive: true, force: true });
process.exitCode = failed ? 1 : 0;
