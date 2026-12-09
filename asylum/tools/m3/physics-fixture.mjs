// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M3 physics fixture: a scenario's keys replayed in the JS engine's frame loop from the start of a zone, the player's
// state after every frame compared with the same frame of the M2b oracle's trace (the shipped GameCode running its own
// game). The engine's loop runs only the player's part (the aliens, projectiles and bullets are M4), so the fixture
// holds as long as nothing the player meets is moved by those: the report says how far it holds and where and why it
// stops. The first rows are the "M0 jump table": a short jump tap, a held jump, walks and taps, as measured in M0.
//
//   node tools/m3/physics-fixture.mjs [scenario id ...]   (default physics-ego)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from '../m2/state.mjs';
import { SDL_TO_ACORN } from '../m2b/machine.mjs';
import { loadgame, FILES } from '../../public/src/engine/loader.js';
import { frame } from '../../public/src/engine/game.js';

export const FIXTURES = {
  'physics-ego': { zone: '!Ego', scenario: 'evidence/m2b/physics-ego/scenario.aligned.txt', trace: 'evidence/m2b/physics-ego/trace.tsv' },
  'tour-ego': { zone: '!Ego', scenario: 'evidence/m2b/tour-ego/scenario.aligned.txt', trace: 'evidence/m2b/tour-ego/trace.tsv' },
};
const COLS = ['xpos', 'ypos', 'hvec', 'vvec', 'falling', 'plface'];

export function loadFiles(zone) {
  const files = new Map();
  for (const p of [FILES.gamescreen, FILES.chatscreen, FILES.chars, FILES.bloke, FILES.explo, FILES.blocks(zone), FILES.aliens(zone), FILES.back(zone), FILES.brain(zone)]) {
    files.set(p, new Uint8Array(readFileSync(join(ROOT, 'public/data', p))));
  }
  return files;
}

// the scenario's events: ms events happen before play (menus), c<K> events once framectr has reached K
export function parseEvents(text) {
  const pre = [], byCtr = [];
  for (const line of text.split('\n')) {
    const t = line.replace(/#.*/, '').trim();
    if (!t) continue;
    const [when, key, dir] = t.split(/\s+/);
    const e = { key: SDL_TO_ACORN[+key].key, down: dir === 'down' };
    if (when.startsWith('c')) byCtr.push({ ...e, ctr: +when.slice(1) }); else pre.push(e);
  }
  return { pre, byCtr };
}

export function runFixture(id, { frames = Infinity } = {}) {
  const fx = FIXTURES[id];
  const { pre, byCtr } = parseEvents(readFileSync(join(ROOT, fx.scenario), 'utf8'));
  const rows = readFileSync(join(ROOT, fx.trace), 'utf8').trim().split('\n').map((l) => l.split('\t'));
  const head = rows.shift();
  const col = (n) => head.indexOf(n);
  const first = rows.findIndex((r) => +r[col('xpos')] !== 0); // the first row of play: the state the game starts in
  const g = loadgame(loadFiles(fx.zone), fx.zone);
  const keys = new Uint8Array(256);
  for (const e of pre) keys[e.key] = e.down ? 1 : 0;
  g.io.inkey = (n) => keys[n ^ 0xff] === 1;
  let pos = 0;
  const diffs = [];
  let compared = 0, equalFrames = 0, firstBad = null;
  const same = (j) => {
    const row = rows[first + j];
    const out = [];
    for (const c of COLS) if ((g.v[c] | 0) !== (+row[col(c)] | 0)) out.push(`${c}: engine ${g.v[c] | 0}, original ${+row[col(c)]}`);
    return out;
  };
  const d0 = same(0);
  if (d0.length) throw new Error(`the start state differs: ${d0.join('; ')}`);
  for (let j = 1; first + j < rows.length && j <= frames; j++) {
    frame(g);
    while (pos < byCtr.length && byCtr[pos].ctr <= g.v.framectr) { keys[byCtr[pos].key] = byCtr[pos].down ? 1 : 0; pos++; }
    const d = same(j);
    compared++;
    if (d.length === 0) equalFrames++;
    else { if (!firstBad) firstBad = { frame: j, framectr: g.v.framectr, diffs: d }; if (diffs.length < 5) diffs.push({ frame: j, diffs: d }); }
    if (firstBad && j > firstBad.frame + 0) break; // after the first divergence the states are no longer comparable
  }
  return { id, rowsOfPlay: rows.length - first, compared, equalFrames, firstBad, startRow: first };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['physics-ego'];
  const out = {};
  for (const id of ids) {
    out[id] = runFixture(id);
    const r = out[id];
    console.log(`${id}: ${r.equalFrames}/${r.compared} frames equal of ${r.rowsOfPlay} of play${r.firstBad ? `; first difference at frame ${r.firstBad.frame} (framectr ${r.firstBad.framectr}): ${r.firstBad.diffs.join('; ')}` : ''}`);
  }
  const f = join(ROOT, 'evidence/m3/physics-fixture.json');
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(out, null, 1) + '\n');
}
