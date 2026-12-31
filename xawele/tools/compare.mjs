// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Plays the same scripts on the original window and on the port and compares every redraw.
//   node tools/compare.mjs [--scripts N] [--write]
// Needs WSL with gcc (for the original C code) and Python 3.12 with tkinter. --write keeps the scripts for npm test.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEngine } from './oracle/engine.mjs';
import { play, walk } from './scenarios.mjs';
import { hashScreen } from './state.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const count = Number(process.argv[process.argv.indexOf('--scripts') + 1]) || 90;
const scripts = Array.from({ length: count }, (_, i) => walk(i));
(await startEngine()).close(); // compiles it

const work = mkdtempSync(join(tmpdir(), 'xawele-'));
const python = process.env.PYTHON ? [process.env.PYTHON] : ['py', '-3.12'];
const runOriginal = (dump) => {
  writeFileSync(join(work, 'scripts.json'), JSON.stringify(scripts));
  execFileSync(python[0], [...python.slice(1), '-I', join(root, 'tools', 'oracle', 'window.py'), join(work, 'scripts.json'), join(work, 'out.json'),
    ...(dump === undefined ? [] : ['--dump', String(dump)])], { stdio: ['ignore', 'inherit', 'inherit'] });
  return JSON.parse(readFileSync(join(work, 'out.json'), 'utf8'));
};

const wanted = runOriginal();
let screens = 0;
const differing = [];
scripts.forEach((script, i) => {
  const ours = play(script).hashes;
  const theirs = wanted[i].hashes;
  screens += theirs.length;
  const at = theirs.findIndex((h, k) => h !== ours[k]);
  if (at >= 0 || theirs.length !== ours.length) differing.push([i, at, theirs.length, ours.length]);
});
console.log(`${count} scripts, ${screens} screens compared, ${differing.length} scripts differ`);

if (differing.length) {
  const [number, at] = differing[0];
  console.log('script, first differing screen, screens in original and port:', JSON.stringify(differing.slice(0, 10)));
  const original = JSON.parse(runOriginal(number)[number].screens[at]);
  const port = JSON.parse(play(scripts[number], { keep: true }).screens[at]);
  for (const key of Object.keys(original)) {
    const a = JSON.stringify(original[key]);
    const b = JSON.stringify(port[key]);
    if (a === b) continue;
    const i = [...a].findIndex((ch, k) => ch !== b[k]);
    console.log(key, '\n  original', a.slice(Math.max(0, i - 60), i + 160), '\n  port    ', b.slice(Math.max(0, i - 60), i + 160));
  }
  process.exitCode = 1;
} else if (process.argv.includes('--write')) {
  mkdirSync(join(root, 'test', 'fixtures'), { recursive: true });
  // one value per script keeps the file small: this tool finds the screen that differs
  const kept = scripts.slice(0, 40).map((script, i) => ({ script, screens: wanted[i].hashes.length, digest: hashScreen(wanted[i].hashes.join()) }));
  writeFileSync(join(root, 'test', 'fixtures', 'window.json'), `${JSON.stringify(kept)}\n`);
  console.log('wrote test/fixtures/window.json');
}
