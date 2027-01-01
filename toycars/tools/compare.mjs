// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Compares the port with the recordings in evidence/oracle (see tools/oracle.mjs): the state of the race number for
// number, and the sound calls (see tools/sound.mjs).
//
// usage: node tools/compare.mjs [name ...]

import { existsSync, readFileSync } from 'node:fs';
import { replay, useOriginalMath } from './replay.mjs';
import { SCENARIOS } from './scenarios.mjs';
import { checkPicture, checkSetup, hear, pictures as soundPictures } from './sound.mjs';

const wanted = process.argv.slice(2);
let failed = 0;
for (const s of SCENARIOS.filter((x) => !wanted.length || wanted.includes(x.name))) {
  const dir = new URL(`../evidence/oracle/${s.name}/`, import.meta.url);
  if (!existsSync(new URL('trace.jsonl', dir))) {
    console.log(`${s.name}: not recorded`);
    failed++;
    continue;
  }
  const missed = useOriginalMath(readFileSync(new URL('math.bin', dir)));
  const lines = readFileSync(new URL('trace.jsonl', dir), 'utf8').split('\n');
  const sounds = soundPictures(readFileSync(new URL('sound.jsonl', dir), 'utf8'));
  const heard = { values: 0, failures: 0, first: checkSetup(sounds.flat()), started: {} };
  const { pictures, failure } = replay(s, lines, undefined, (n, game) => {
    const result = checkPicture(game, sounds[n - 1] ?? []);
    heard.values += result.values;
    if (result.failure) {
      heard.failures++;
      heard.first ??= `picture ${n}: ${result.failure}`;
    }
    for (const name of result.started) heard.started[name] = (heard.started[name] ?? 0) + 1;
  }, hear);
  if (failure || heard.first) failed++;
  console.log(`${s.name}: ${pictures} pictures, ${failure ?? 'identical'} (${missed.count} values not in the original's)`);
  console.log(`  sound: ${heard.values} values, ${heard.failures} pictures wrong; started ${JSON.stringify(heard.started)}${heard.first ? `; ${heard.first}` : ''}`);
}
process.exitCode = failed ? 1 : 0;
