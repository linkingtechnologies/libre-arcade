#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Builds the oracle (the original twind.c on a virtual clock) and compares it
// with the engine after every command of many random games: six skill levels,
// with and without gravity.
//
//   node tools/compare.mjs [games-per-combination] [--write-fixtures]
//
// Needs gcc; on Windows it runs through WSL.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { playRandomGame } from '../test/support.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const windows = process.platform === 'win32';
const sh = (script, input) => {
  const [cmd, args] = windows ? ['wsl', ['-e', 'bash', '-c', script]] : ['bash', ['-c', script]];
  const result = spawnSync(cmd, args, { cwd: root, input, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (result.status !== 0) throw new Error(`${script}\n${result.stderr || result.error}`);
  return result.stdout;
};

sh(`mkdir -p /tmp/twind && sed -e 's/^int game_over() {/int original_game_over() {/' \
  -e 's/^void display_high_scores(int skill_level) {/void original_display_high_scores(int skill_level) {/' \
  reference/twind-1.1.0/twind.c > /tmp/twind/twind_oracle.c && \
  gcc -O1 -fno-strict-aliasing -w -I tools/oracle -I /tmp/twind tools/oracle/oracle.c -lm -o /tmp/twind/oracle`);

const games = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 20);
const writeFixtures = process.argv.includes('--write-fixtures');
const names = ['Kids', 'Easy', 'Normal', 'Hard', 'Very Hard', 'Insane'];
const fixtures = [];
let failed = 0;
let outOfBounds = 0;
const total = { games: 0, commands: 0, states: 0, levels: 0, over: 0, penalties: 0, shuffles: 0, sets: 0, paths: 0, removals: 0 };

for (let skill = 0; skill < 6; skill++) {
  for (const gravity of [0, 1]) {
    const row = { commands: 0, states: 0, levels: 0, over: 0, penalties: 0, shuffles: 0, outOfBounds: 0, different: 0 };
    for (let n = 0; n < games; n++) {
      const seed = 1000 * (skill * 2 + gravity) + n + 1;
      // every third game is played carefully, long enough to finish levels;
      // one in fifteen is much longer and reaches the later ones
      const careful = n % 3 === 0;
      const length = n % 15 === 0 ? 6000 : careful ? 900 : 350;
      const options = { skill, gravity, seed, commands: length, careless: careful ? 0.02 : 0.3 };
      const { script, lines, sim } = playRandomGame(options);
      const out = sh(`/tmp/twind/oracle ${skill} ${gravity} ${seed}`, `${script.join('\n')}\n`).trimEnd().split('\n');
      const at = lines.findIndex((line, i) => line !== out[i]);
      // After a penalty twind.c can reuse a path number and then read grid[-1],
      // which it records as a removed block in column -1. That is undefined
      // behaviour in the original and is not reproduced.
      const original = at >= 0 ? out[at] : '';
      const known = /\|elim=[^|]*-1\./.test(original);
      if (known) {
        outOfBounds++;
        row.outOfBounds++;
      } else if (at >= 0 || out.length !== lines.length) {
        row.different++;
        failed++;
        const i = at >= 0 ? at : Math.min(out.length, lines.length);
        console.log(`DIFF skill=${skill} gravity=${gravity} seed=${seed} at command ${i} (${script[i]})`);
        console.log(`  original: ${out[i]}\n  port:     ${lines[i]}`);
      }
      row.commands += script.length;
      row.states += known ? at : out.length;
      row.levels += sim.levelsDone;
      row.over += sim.game.over ? 1 : 0;
      row.penalties += sim.counts.penalties;
      row.shuffles += sim.counts.shuffles;
      total.games++;
      for (const key of ['sets', 'paths', 'removals']) total[key] += sim.counts[key];
      if (writeFixtures && n > 0 && n < 5 && !known) {
        fixtures.push({ skill, gravity, seed, script, states: out.length,
          sha256: createHash('sha256').update(out.join('\n')).digest('hex'), last: out.at(-1) });
      }
    }
    for (const key of Object.keys(row)) if (key in total) total[key] += row[key];
    console.log(`${names[skill].padEnd(9)} gravity=${gravity} ${JSON.stringify(row)}`);
  }
}
console.log(`total ${JSON.stringify(total)} different games: ${failed}, cut short at the original's out-of-bounds read: ${outOfBounds}`);
if (writeFixtures && !failed) {
  writeFileSync(new URL('../test/fixtures/oracle.json', import.meta.url), `${JSON.stringify(fixtures)}\n`);
  console.log(`wrote ${fixtures.length} fixtures`);
}
process.exit(failed ? 1 : 0);
