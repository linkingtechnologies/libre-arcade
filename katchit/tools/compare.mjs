// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Plays the same games on the original (tools/oracle) and on the port, state by state.
// Usage: node tools/compare.mjs "ORACLE COMMAND" [games] [--record]
//   e.g. node tools/compare.mjs "wsl /tmp/katchit-oracle/oracle" 400 --record

import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { trace, scenarios, digest } from './trace.mjs';

const [command, count = '400'] = process.argv.slice(2).filter((a) => a !== '--record');
if (!command) throw new Error('give the oracle command');
const games = scenarios(Number(count));
const [program, ...args] = command.split(' ');
// In batches: all the states of all the games do not fit in one string.
function playOriginal(batch) {
  const input = batch.map((g) => `${g.seed} ${g.difficulty} ${g.width} ${g.height} ${g.level} ${g.keys}\n`).join('');
  const run = spawnSync(program, args, { input, encoding: 'utf8', maxBuffer: 1 << 29 });
  if (run.status !== 0) throw new Error(`oracle failed: ${run.status} ${run.stderr}`);
  const blocks = run.stdout.split('END\n').slice(0, -1).map((block) => block.trimEnd().split('\n'));
  if (blocks.length !== batch.length) throw new Error(`oracle played ${blocks.length} of ${batch.length} games`);
  return blocks;
}

let states = 0, won = 0, lost = 0, topLevel = 1, failures = 0;
const recorded = [];
let original = [];
games.forEach((game, i) => {
  if (i % 20 === 0) original = playOriginal(games.slice(i, i + 20));
  const port = trace(game);
  const at = port.findIndex((l, j) => l !== original[i % 20][j]);
  if (at >= 0 || port.length !== original[i % 20].length) {
    failures++;
    if (failures < 4) console.log(`game ${i} seed ${game.seed} differs at key ${at}\n original ${original[i % 20][at]?.slice(0, 300)}\n port     ${port[at]?.slice(0, 300)}`);
  }
  if (i < 120) recorded.push({ ...game, states: original[i % 20].length, sha256: digest(original[i % 20]) });
  states += port.length;
  for (const l of port) {
    if (l.endsWith('[won]')) won++;
    if (l.endsWith('[over]')) lost++;
    topLevel = Math.max(topLevel, Number(l.slice(1, l.indexOf(' '))));
  }
});
console.log(`${games.length} games, ${states} states, ${won} levels won, ${lost} deaths, highest level ${topLevel}, ${failures} games differ`);

if (process.argv.includes('--record') && !failures) {
  writeFileSync(new URL('../test/fixtures/oracle.json', import.meta.url), `${JSON.stringify(recorded)}\n`);
  console.log(`recorded ${recorded.length} games from the original`);
}
process.exitCode = failures ? 1 : 0;
