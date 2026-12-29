// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Random key presses on every level the port can play, run through the
// original (in WSL) and compared frame by frame.
//
//   node tools/fuzz.mjs <work-dir> [runs-per-level] [seed] [story-level,...] [candidates]
//
// With candidates, each run is the one of that many that, in the port, hangs
// from ropes the longest (then lives the longest): it only picks the keys.
//
// Needs the oracle built by tools/oracle/build.sh.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLevel } from '../public/src/formats.mjs';
import { STATE } from '../public/src/character.mjs';
import { unsupported } from '../public/src/level.mjs';
import { compare, names, openLevel, parseInput, read } from './compare.mjs';

export const playable = names
  .filter((name) => name.endsWith('.hlv') && !unsupported(parseLevel(read(name))))
  .map((name) => name.match(/^stories\/(\w+)\/level(\d+)\.hlv$/).slice(1))
  .map(([story, number]) => [story, Number(number)])
  .sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);

/** A run of key presses: walking and jumping more often than standing. */
export function randomInput(seed, frames = 1500) {
  let state = seed >>> 0;
  const next = (n) => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) % n;
  const keys = [0, 4, 4, 4, 8, 8, 8, 16, 20, 24, 1, 1, 2, 2, 5, 9, 6, 10, 17, 18];
  const input = [];
  for (let total = 0; total < frames; ) {
    const count = 1 + (next(1 << 24) >> 8) % (next(2) ? 6 : 40);
    input.push([count, keys[(next(1 << 24) >> 8) % keys.length]]);
    total += count;
  }
  return input;
}

function score(story, number, input) {
  const level = openLevel(story, number);
  let frames = 0;
  let hanging = 0;
  let result = 0;
  for (const [count, actions] of input) {
    for (let i = 0; i < count && result === 0; i++) {
      result = level.step(actions);
      frames++;
      if (level.character.state === STATE.HANG) hanging++;
    }
  }
  return hanging * 10000 + frames;
}

const wslPath = (path) => resolve(path).replace(/^(\w):/, (_, drive) => `/mnt/${drive.toLowerCase()}`).replaceAll('\\', '/');

const [work, runs = '20', seed = '1', only, candidates = '1'] = process.argv.slice(2);
if (work) {
  mkdirSync(work, { recursive: true });
  const jobs = [];
  const wanted = only && only !== 'all' ? playable.filter((level) => only.split(',').includes(level.join('-'))) : playable;
  for (const [story, number] of wanted) {
    for (let i = 0; i < Number(runs); i++) {
      const id = `${story}-${number}-${i}`;
      const base = Number(seed) * 100000 + number * 1000 + i + (story === 'milanb' ? 500 : 0);
      let input = randomInput(base);
      for (let c = 1, best = Number(candidates) > 1 ? score(story, number, input) : 0; c < Number(candidates); c++) {
        const other = randomInput(base + c * 7919);
        const points = score(story, number, other);
        if (points > best) [best, input] = [points, other];
      }
      writeFileSync(`${work}/${id}.in`, input.map((pair) => pair.join(' ')).join('\n') + '\n');
      jobs.push({ id, story, number });
    }
  }
  const data = wslPath(fileURLToPath(new URL('../public/data', import.meta.url)));
  const script = jobs.map((j) => `~/.cache/holotz-oracle/harness '${data}' ${j.story} ${j.number} '${wslPath(work)}/${j.id}.in' > '${wslPath(work)}/${j.id}.jsonl' || echo FAILED ${j.id}`);
  writeFileSync(`${work}/run.sh`, script.join('\n') + '\n');
  process.stdout.write(execFileSync('wsl', ['-d', 'Debian', '--', 'bash', `${wslPath(work)}/run.sh`], { encoding: 'utf8', env: { ...process.env, MSYS_NO_PATHCONV: '1' } }));

  const totals = {};
  for (const { id, story, number } of jobs) {
    const out = readFileSync(`${work}/${id}.jsonl`, 'utf8');
    if (!out) {
      console.log(`${id}: no output from the original`);
      continue;
    }
    const run = compare(story, number, parseInput(readFileSync(`${work}/${id}.in`, 'utf8')), out);
    const t = (totals[`${story} ${number}`] ??= { runs: 0, frames: 0, died: 0, done: 0, state: 0, pictures: 0 });
    t.runs++;
    t.frames += run.frames;
    t.died += run.result === 1;
    t.done += run.result === 2;
    t.state += Boolean(run.state);
    t.pictures += run.badPictures;
    if (run.state || run.badPictures) if (t.state + (t.pictures > 0) <= 2) console.log(`${id}: ${run.state ?? 'state identical'}; pictures differing ${run.badPictures} from ${run.firstBad?.frame}`);
  }
  console.table(totals);
}
