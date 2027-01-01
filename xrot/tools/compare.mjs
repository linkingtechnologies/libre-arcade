#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Runs the original (tools/oracle/oracle.sh, under WSL on Windows) and the
// port on the same input and compares every state and picture.
//   node tools/compare.mjs            compare
//   node tools/compare.mjs --write    also record test/fixtures/oracle.json

import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { fixed, play, runs } from './scenarios.mjs';

const script = fileURLToPath(new URL('./oracle/oracle.sh', import.meta.url));
const windows = process.platform === 'win32';
const wslPath = (p) => p.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll('\\', '/');

const list = runs();
const input = [
  ...list.map((r) =>
    [`run ${r.name} ${r.seed} ${r.course} ${r.ticks} ${r.events.length}`, ...r.events.map((e) => e.join(' '))].join('\n')),
  'screens',
].join('\n');

const oracle = windows
  ? spawnSync('wsl', ['-e', 'sh', wslPath(script)], { input, maxBuffer: 1 << 28, encoding: 'utf8' })
  : spawnSync('sh', [script], { input, maxBuffer: 1 << 28, encoding: 'utf8' });
if (oracle.status !== 0) {
  console.error(oracle.stderr || oracle.error);
  process.exit(1);
}
const theirs = oracle.stdout.trim().split('\n').map((line) => JSON.parse(line));
const ours = [...list.map(play), ...fixed()];

let differences = 0;
let states = 0;
let goals = 0;
ours.forEach((mine, i) => {
  const real = theirs[i];
  const label = mine.run ?? mine.screen;
  if (!real) {
    console.log(`${label}: the oracle printed nothing`);
    differences++;
    return;
  }
  if (mine.screen) {
    if (mine.win !== real.win) {
      console.log(`${label}: picture differs`);
      differences++;
    }
    return;
  }
  for (const field of ['course', 'back', 'start', 'win', 'goal', 'end']) {
    if (JSON.stringify(mine[field]) !== JSON.stringify(real[field])) {
      console.log(`${label}: ${field} differs, port ${JSON.stringify(mine[field])} original ${JSON.stringify(real[field])}`);
      differences++;
    }
  }
  const n = Math.max(mine.states.length, real.states.length);
  for (let t = 0; t < n; t++) {
    if (JSON.stringify(mine.states[t]) !== JSON.stringify(real.states[t])) {
      console.log(`${label}: tick ${t}, port ${JSON.stringify(mine.states[t])} original ${JSON.stringify(real.states[t])}`);
      differences++;
      break;
    }
  }
  states += mine.states.length;
  goals += mine.goal;
});

const screens = ours.filter((o) => o.screen).length;
console.log(`${list.length} runs, ${states} steps, ${goals} goals reached, ${screens} screens: ${differences} differences`);
if (process.argv.includes('--write') && !differences) {
  const fixtures = {
    runs: list.map((r, i) => ({ ...r, expect: theirs[i] })),
    screens: theirs.slice(list.length),
  };
  writeFileSync(new URL('../test/fixtures/oracle.json', import.meta.url), `${JSON.stringify(fixtures)}\n`);
  console.log('test/fixtures/oracle.json written');
}
process.exit(differences ? 1 : 0);
