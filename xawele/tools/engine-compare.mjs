// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Plays games with the original C code and with engine.js, command by command, and compares every answer.
//   node tools/engine-compare.mjs [--games N] [--write]
// The original is compiled and run under WSL (gcc). --write keeps a sample of the games for npm test.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEngine } from './oracle/engine.mjs';
import { runCommand } from './commands.mjs';
import { createRandom } from '../public/src/random.js';
import { str2awele, LEVELS } from '../public/src/engine.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const games = Number(process.argv[process.argv.indexOf('--games') + 1]) || 300;
const START = '12060000040404040404040404040404';
const names = Object.keys(LEVELS);
// how many games at each level: the deep ones take long
const share = [0.3, 0.25, 0.2, 0.13, 0.08, 0.04];

const engine = await startEngine();
const sample = [];
let commands = 0;
let differ = 0;
let number = 0;
for (let level = 0; level < names.length; level++) {
  for (let g = 0; g < Math.max(1, Math.round(games * share[level])); g++, number++) {
    const choose = createRandom(7000 + number);
    const seed = 100 + number;
    const port = createRandom(seed);
    const log = [`seed ${seed}`];
    await engine.run(log[0]);
    let awcur = START;
    const both = async (command) => {
      const [theirs] = (await engine.run(command)).split(' ');
      const ours = runCommand(command, port);
      commands++;
      log.push(command, ours);
      if (theirs !== ours && ++differ <= 5) console.log('game', number, command, '\n  original', theirs, '\n  port    ', ours);
      awcur = ours;
    };
    await both(`setlevel ${names[level]} ${awcur}`);
    if (number % 3 === 0) await both(`computer_rand_play ${awcur}`);
    for (let turn = 0; turn < 120; turn++) {
      const { a } = str2awele(awcur);
      const holes = [0, 1, 2, 3, 4, 5].filter((i) => a.board[i]);
      if (!holes.length || a.p1 + a.p2 === 48) break;
      await both(`human_play ${holes[choose.lrand48() % holes.length]} ${awcur}`);
      await both(turn === 0 && number % 3 ? `computer_rand_play ${awcur}` : `computer_play ${awcur}`);
    }
    if (g < 4) sample.push(log);
  }
  console.log(names[level], 'done:', commands, 'commands,', differ, 'differ');
}
engine.close();
console.log(`${number} games, ${commands} commands compared, ${differ} differ`);
if (differ) process.exitCode = 1;
else if (process.argv.includes('--write')) {
  mkdirSync(join(root, 'test', 'fixtures'), { recursive: true });
  writeFileSync(join(root, 'test', 'fixtures', 'engine.json'), `${JSON.stringify(sample)}\n`);
  console.log('wrote test/fixtures/engine.json');
}
