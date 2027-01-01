// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Play the same scripts on the original and on the port and compare every screen.
//
//   node tools/compare.mjs [--scripts N] [--only N] [--write]
//
// --write stores the scripts and the original's screen hashes in test/fixtures/oracle.json, which `npm test` replays.
// Needs Python 3.12 or older (lib2to3); set PYTHON to its path if `py -3.12` is not there.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { play, scripts, walk } from './scenarios.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const original = join(root, 'reference', 'SourGumdropK-2.10', 'SourGumdropK.pyw');
const [python, ...pythonArgs] = process.env.PYTHON ? [process.env.PYTHON] : ['py', '-3.12'];

export function runOriginal(list, dump = null) {
  const work = mkdtempSync(join(tmpdir(), 'sourgum-'));
  try {
    writeFileSync(join(work, 'scripts.json'), JSON.stringify(list));
    const args = [...pythonArgs, '-I', join(root, 'tools', 'oracle', 'replay.py'), original, join(work, 'scripts.json'), join(work, 'out.json')];
    if (dump !== null) args.push('--dump', String(dump));
    execFileSync(python, args, { stdio: 'inherit' });
    return JSON.parse(readFileSync(join(work, 'out.json'), 'utf8'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** The first place where two JSON values differ. */
function difference(a, b, path = '') {
  if (a === b) return null;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return `${path}: original ${JSON.stringify(a)?.slice(0, 200)} port ${JSON.stringify(b)?.slice(0, 200)}`;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const found = difference(a[key], b[key], `${path}.${key}`);
    if (found) return found;
  }
  return null;
}

const count = Number(process.argv[process.argv.indexOf('--scripts') + 1]) || 80;
const only = process.argv.includes('--only') ? Number(process.argv[process.argv.indexOf('--only') + 1]) : null;
const list = only === null ? await scripts(count) : [await walk(only)];
const port = [];
for (const script of list) port.push(await play(script));
const wanted = runOriginal(list);

let screens = 0;
const differing = [];
wanted.forEach((result, i) => {
  screens += result.hashes.length;
  const at = result.hashes.findIndex((h, k) => h !== port[i].hashes[k]);
  if (at >= 0 || result.hashes.length !== port[i].hashes.length) differing.push([i, at]);
});
console.log(`${list.length} scripts, ${screens} screens compared, ${differing.length} scripts differ`);

if (differing.length) {
  const [number, at] = differing[0];
  console.log('first difference: script', number, 'screen', at, 'of puzzle', list[number].puzzle);
  const original = runOriginal(list, number)[number];
  const ours = await play(list[number], { keep: true, debug: true });
  console.log('original hashes around', original.hashes.slice(Math.max(0, at - 1), at + 2), 'port', ours.hashes.slice(Math.max(0, at - 1), at + 2));
  if (original.screens[at] && ours.screens[at]) console.log(difference(JSON.parse(original.screens[at]), JSON.parse(ours.screens[at])));
  console.log('actions up to there:', JSON.stringify(list[number].actions.slice(Math.max(0, at - 4), at + 1)).slice(0, 1200));
  console.log('others:', differing.slice(1, 20).map(([n, a]) => `${n}@${a}`).join(' '));
  process.exitCode = 1;
} else if (process.argv.includes('--write')) {
  mkdirSync(join(root, 'test', 'fixtures'), { recursive: true });
  const fixtures = list.map((script, i) => ({ script, hashes: wanted[i].hashes }));
  writeFileSync(join(root, 'test', 'fixtures', 'oracle.json'), `${JSON.stringify(fixtures)}\n`);
  console.log('wrote test/fixtures/oracle.json');
}
