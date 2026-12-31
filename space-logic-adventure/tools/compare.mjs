// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Plays every scenario with the original (tools/oracle) and with the port and compares every picture and every call to
// the sounds. Needs g++, SFML 2.5 and Xvfb; on Windows it runs the original through WSL.
//
// usage: node tools/compare.mjs [--keep] [--record] [--again]
//   --record  writes the original's hashes and sound calls to test/fixtures/oracle.json
//   --keep    leaves the scripts, logs and pictures in evidence/compare
//   --again   compares with what an earlier run with --keep left there, without running the original
// SFML_ROOT: the folder (inside WSL, when used) where SFML's packages are unpacked, if it is not installed.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets, parseScript, replay, hashPixels } from './replay.mjs';
import { scenarios } from './scenarios.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const work = join(root, 'evidence', 'compare');
const jobs = join(work, 'jobs');
const windows = process.platform === 'win32';

// Runs a script of tools/oracle. The build goes to the home folder, where it is compiled much faster than on a
// Windows disk.
function oracle(script, ...args) {
  const sfml = process.env.SFML_ROOT ? `export SFML_ROOT=${process.env.SFML_ROOT}; ` : '';
  const shown = (path) => relative(root, path).replaceAll('\\', '/') || '.';
  const quoted = args.map((a) => (typeof a === 'string' ? `"$PWD/${shown(a)}"` : `"${a.raw}"`)).join(' ');
  const command = `${sfml}sh tools/oracle/${script} ${quoted}`;
  const [program, ...before] = windows ? ['wsl.exe', '-e', 'sh'] : ['sh'];
  execFileSync(program, [...before, '-c', command], { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] });
}

const data = await assets();
const { list } = scenarios(data.levels);

if (!process.argv.includes('--again')) {
  rmSync(work, { recursive: true, force: true });
  mkdirSync(jobs, { recursive: true });
  for (const { name, script, end, dump } of list) {
    writeFileSync(join(jobs, `${name}.script`), script);
    writeFileSync(join(jobs, `${name}.meta`), `${end} ${dump.join(' ')}\n`);
  }
  const build = { raw: '$HOME/space-logic-oracle/build' };
  oracle('build.sh', join(root, 'reference', 'space-logic-adventure'), build);
  oracle('run.sh', build, jobs);
}

const recorded = [];
let frames = 0;
let pictures = 0;
let failures = 0;
for (const { name, script, end, dump } of list) {
  const log = readFileSync(join(jobs, `${name}.log`), 'utf8').split('\n');
  const theirs = log.filter((line) => line.startsWith('F')).map((line) => line.split(' ')[2]);
  let theirSounds = log.filter((line) => line.startsWith('S'));
  // A run that ends early chose "quit": the original closes its window, still shows one (empty) picture and stops its
  // sounds while it is torn down. None of that is the game's.
  if (theirs.length < end) {
    theirs.pop();
    theirSounds = theirSounds.filter((line) => Number(line.split(' ')[1]) < theirs.length);
  }
  const differing = [];
  let played = 0;
  const sounds = replay(data, parseScript(script), end, {
    frame: (n, screen) => {
      played++;
      if (hashPixels(screen.pixels) !== theirs[n]) differing.push(n);
      if (!dump.includes(n) || n >= theirs.length) return;
      const want = readFileSync(join(jobs, `${name}.frames`, `${n}.rgb`));
      pictures++;
      for (let i = 0; i < want.length / 3; i++) {
        for (let c = 0; c < 3; c++) {
          if (want[3 * i + c] !== screen.pixels[4 * i + c]) {
            differing.push(`${n} (pixel ${i % 860},${Math.floor(i / 860)})`);
            return;
          }
        }
      }
    },
  });
  frames += theirs.length;
  const same = differing.length === 0 && played === theirs.length;
  const sameSounds = JSON.stringify(sounds) === JSON.stringify(theirSounds);
  if (!same || !sameSounds) failures++;
  console.log(`${same && sameSounds ? 'same ' : 'DIFF '} ${name}: ${theirs.length} frames, ${theirSounds.length} sound calls`
    + (same ? '' : ` | pictures differ from frame ${differing.slice(0, 5).join(', ')} (port played ${played})`)
    + (sameSounds ? '' : ' | sound calls differ'));
  // Equal pictures one after the other are written once, with their number.
  const hashes = [];
  for (const hash of theirs) {
    const last = hashes.at(-1);
    if (last?.[0] === hash) last[1]++;
    else hashes.push([hash, 1]);
  }
  recorded.push({ name, script, end, hashes, sounds: theirSounds });
  if (theirs.length < end) console.log(`      (quits at frame ${theirs.length})`);
}
console.log(`${list.length - failures} of ${list.length} scenarios agree; ${frames} frames, ${pictures} of them also pixel by pixel`);

if (process.argv.includes('--record') && failures === 0) {
  mkdirSync(join(root, 'test', 'fixtures'), { recursive: true });
  writeFileSync(join(root, 'test', 'fixtures', 'oracle.json'), `[\n${recorded.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
  console.log('recorded in test/fixtures/oracle.json');
}
if (!process.argv.includes('--keep') && failures === 0) rmSync(work, { recursive: true, force: true });
process.exitCode = failures ? 1 : 0;
