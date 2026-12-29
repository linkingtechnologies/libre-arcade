#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Plays games on the port, replays the same commands on the original C++ code,
// and compares the whole state after every command. On Windows the oracle runs
// in WSL.
//   node tools/compare.mjs [games] [first]   compare (default 10000 from 0)
//   node tools/compare.mjs --record          also rewrite test/fixtures/oracle.json

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest } from './digest.mjs';
import { play } from './games.mjs';
import { createSession } from './session.mjs';

const record = process.argv.includes('--record');
const numbers = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
const games = numbers[0] ?? 10000;
const first = numbers[1] ?? 0;
const script = fileURLToPath(new URL('./oracle/run.sh', import.meta.url));

// Commands and answers go through files: large two-way pipes through wsl.exe
// can stall.
function oracle(commands) {
  const win = process.platform === 'win32';
  const unix = (p) => (win ? p.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll('\\', '/') : p);
  const dir = mkdtempSync(join(tmpdir(), 'kwappen-'));
  const input = join(dir, 'commands.txt');
  const output = join(dir, 'answers.txt');
  writeFileSync(input, `${commands.join('\n')}\n`);
  const shell = `sh '${unix(script)}' < '${unix(input)}' > '${unix(output)}'`;
  const [file, argv] = win ? ['wsl.exe', ['-e', 'sh', '-c', shell]] : ['sh', ['-c', shell]];
  try {
    const run = spawnSync(file, argv, { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8', timeout: 600000 });
    if (run.status !== 0) throw new Error(`oracle failed: ${run.error ?? run.stderr}`);
    return readFileSync(output, 'utf8').split('\n').slice(0, commands.length);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const BATCH = 500;
const tally = { games: 0, won: 0, lost: 0, unfinished: 0, ghost: 0, overflow: 0, beyondMemory: 0, originalHangs: 0 };
let total = 0;
let differences = 0;
const sample = { commands: [], lines: [] };
const count = record ? 40 : games;
for (let start = 0; start < count; start += BATCH) {
  const commands = [];
  const lines = [];
  for (let n = start; n < Math.min(count, start + BATCH); n++) {
    const run = play(createSession(), first + n, tally);
    commands.push(...run.commands);
    lines.push(...run.lines);
  }
  const expected = oracle(commands);
  let game = -1;
  let reported = -1;
  commands.forEach((command, i) => {
    if (command.startsWith('G ')) game++;
    if (lines[i] === expected[i] || game === reported) return;
    reported = game;
    differences++;
    if (differences <= 3) {
      console.error(`game ${first + start + game}, command ${i}: "${command}"\n port   ${lines[i]}\n oracle ${expected[i]}`);
    }
  });
  total += commands.length;
  if (record) sample.commands.push(...commands), sample.lines.push(...expected);
  process.stderr.write(`${tally.games} games, ${total} commands, ${differences} games differ\n`);
}
console.log({ ...tally, commands: total, differingGames: differences });
if (differences) process.exit(1);

if (record) {
  mkdirSync(new URL('../test/fixtures/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../test/fixtures/oracle.json', import.meta.url),
    `${JSON.stringify({ commands: sample.commands, expected: sample.lines.map(digest) })}\n`);
  console.log('wrote test/fixtures/oracle.json');
}
