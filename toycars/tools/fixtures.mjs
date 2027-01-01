// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Makes from evidence/oracle the small recordings that the tests replay (test/fixtures): every key and the length of
// every picture, the original's state each STEP pictures and at the end, and those results of sin, cos, atan, atan2
// and exp where the original's library and this JavaScript's differ. Of the sound calls: the setting up, the pictures
// where a sound starts and those whose state is kept.
//
// usage: node tools/fixtures.mjs

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { M } from '../public/src/math.js';
import { FUNCTIONS, replay, useOriginalMath, useOwnMath } from './replay.mjs';
import { SCENARIOS } from './scenarios.mjs';
import { checkPicture, checkSetup, hear, pictures as soundPictures } from './sound.mjs';

const STEP = 100;
/** JSON would write -0 as 0 and forget infinities: those go as words. */
const exact = (v) => (Object.is(v, -0) ? '-0' : Number.isFinite(v) ? v : String(v));
const out = new URL('../test/fixtures/', import.meta.url);
mkdirSync(out, { recursive: true });

for (const scenario of SCENARIOS) {
  const dir = new URL(`../evidence/oracle/${scenario.name}/`, import.meta.url);
  const lines = readFileSync(new URL('trace.jsonl', dir), 'utf8').split('\n').filter(Boolean);
  useOwnMath();
  const own = { ...M };
  const missed = useOriginalMath(readFileSync(new URL('math.bin', dir)));
  const math = new Map();
  FUNCTIONS.forEach((name, f) => {
    const original = M[name];
    M[name] = (a, b) => {
      const result = original(a, b);
      if (!Object.is(result, own[name](a, b))) math.set(`${f} ${exact(a)} ${exact(b ?? 0)}`, [f, exact(a), exact(b ?? 0), exact(result)]);
      return result;
    };
  });
  const sounds = soundPictures(readFileSync(new URL('sound.jsonl', dir), 'utf8'));
  let heard = checkSetup(sounds.flat());
  const { pictures, failure } = replay(scenario, lines, undefined, (n, game) => {
    heard ??= checkPicture(game, sounds[n - 1]).failure;
  }, hear);
  if (failure || heard || missed.count) {
    throw new Error(`${scenario.name}: ${failure ?? heard ?? `${missed.count} values missing`}`);
  }

  let picture = 0;
  // The lines are kept as the original wrote them, so that -0 stays -0.
  const kept = lines.flatMap((line) => {
    const record = JSON.parse(line);
    if (record.shot) return [];
    if (record.key !== undefined) return [line];
    picture++;
    return [picture % STEP === 0 || picture === pictures ? line : JSON.stringify({ us: record.us })];
  });
  const sound = {
    setup: sounds.flat().filter(([what]) => ['sound', 'distance'].includes(what)),
    pictures: Object.fromEntries(
      sounds.slice(0, pictures).flatMap((calls, i) =>
        (i + 1) % STEP === 0 || i + 1 === pictures || calls.some(([what]) => what === 'play') ? [[i + 1, calls]] : []),
    ),
  };
  const packed = gzipSync(JSON.stringify({ pictures, math: [...math.values()], lines: kept, sound }), { level: 9 });
  writeFileSync(new URL(`${scenario.name}.json.gz`, out), packed);
  console.log(`${scenario.name}: ${pictures} pictures, ${math.size} values of its own, ${packed.length} bytes`);
}
