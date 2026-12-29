#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Plays random games on the port, replays the same commands on the original C
// code, and compares every state line. On Windows the oracle runs in WSL.
//   node tools/compare.mjs [games]      compare (default 1200)
//   node tools/compare.mjs --record     also rewrite test/fixtures/oracle.json

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSession } from './session.mjs';
import { generate } from './games.mjs';
import { digest } from './digest.mjs';

const record = process.argv.includes('--record');
const games = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? (record ? 24 : 1200));
const script = fileURLToPath(new URL('./oracle/run.sh', import.meta.url));

// Commands and answers go through files: large two-way pipes through wsl.exe
// can stall.
function oracle(commands, args = []) {
  const win = process.platform === 'win32';
  const unix = (p) => (win ? p.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll('\\', '/') : p);
  const dir = mkdtempSync(join(tmpdir(), 'xdemineur-'));
  const input = join(dir, 'commands.txt');
  const output = join(dir, 'answers.txt');
  writeFileSync(input, `${commands.join('\n')}\n`);
  const shell = `sh '${unix(script)}' ${args.join(' ')} < '${unix(input)}' > '${unix(output)}'`;
  const [file, argv] = win ? ['wsl.exe', ['-e', 'sh', '-c', shell]] : ['sh', ['-c', shell]];
  try {
    const run = spawnSync(file, argv, { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8', timeout: 120000 });
    if (run.status !== 0) throw new Error(`oracle failed: ${run.error ?? run.stderr}`);
    // demineur.c itself prints a warning when -m does not fit the board.
    return readFileSync(output, 'utf8').split('\n').filter((l) => !l.startsWith('Too many mines'))
      .slice(0, commands.length);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Batches keep the memory bounded; each one starts from a fresh board.
const BATCH = 60;
const total = { commands: 0, won: 0, lost: 0, unfinished: 0, unpatched: 0 };
let commands;
let expected;
for (let batch = 0; batch * BATCH < games; batch++) {
  const run = generate(createSession(), Math.min(BATCH, games - batch * BATCH), batch);
  commands = run.commands;
  expected = oracle(commands);
  const bad = commands.findIndex((_, i) => run.lines[i] !== expected[i]);
  if (bad >= 0) {
    console.error(`batch ${batch}, command ${bad}: "${commands[bad]}"\n port   ${run.lines[bad]}\n oracle ${expected[bad]}`);
    process.exit(1);
  }
  total.commands += commands.length;
  for (const k of ['won', 'lost', 'unfinished']) total[k] += run.tally[k];
  // The one deliberate difference: without the Debian patch the original
  // calls some lost games won.
  total.unpatched += oracle(commands, ['unpatched']).filter((l, i) => l !== run.lines[i]).length;
}
console.log(`${games} games identical to the patched original`, total);

if (record) {
  mkdirSync(new URL('../test/fixtures/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../test/fixtures/oracle.json', import.meta.url),
    `${JSON.stringify({ commands, expected: expected.map(digest) }, null, 1)}\n`);
  console.log('wrote test/fixtures/oracle.json');
}
