// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M4 world fixture: a scenario's keys replayed in the JS engine's frame loop from the start of a zone, with the world's
// routines (the aliens and the other objects, the player's projectiles, the aliens' bullets, the fuel-air clouds, waking
// aliens) now part of it. After every frame the object table, the projectile table, the bullet table, the random seed and
// the player's trace columns are compared with the same frame of the M2b oracle (the shipped GameCode running its own
// game, evidence/m2b/<scenario>/{trace,objects,rng}.tsv), and the board's writes with board.tsv. The engine starts from
// the seed the oracle has at the first frame of play (the shipped game never sets it, the machine's own state does).
//
//   node tools/m4/world-fixture.mjs [scenario id ...]   (default: all)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from '../m2/state.mjs';
import { loadgame } from '../../public/src/engine/loader.js';
import { frame } from '../../public/src/engine/game.js';
import { FIXTURES as PHYSICS, loadFiles, parseEvents } from '../m3/physics-fixture.mjs';

// the two Ego scenarios of M3, and the zone starts of Psyche and Id (the keys after the zone is chosen)
const FIXTURES = { ...PHYSICS,
  psyche: { zone: '!Psyche', scenario: 'evidence/m2b/psyche/scenario.aligned.txt', trace: 'evidence/m2b/psyche/trace.tsv' },
  id: { zone: '!Id', scenario: 'evidence/m2b/id/scenario.aligned.txt', trace: 'evidence/m2b/id/trace.tsv' } };

const COLS = ['xpos', 'ypos', 'hvec', 'vvec', 'falling', 'plface', 'plstrength', 'lives', 'neuronctr', 'snuffctr'];
const TABLES = [['al', 'aladr', 0x200, 32, true], ['proj', 'projadr', 32, 24, false], ['bul', 'buladr', 64, 24, false]];

const tsv = (p) => {
  // only the final newline goes: a row's last field may be empty (the bullet table has no sixth word)
  const rows = readFileSync(join(ROOT, p), 'utf8').replace(/\r?\n$/, '').split('\n').map((l) => l.split('\t'));
  const head = rows.shift();
  return { head, rows };
};

// the table rows the oracle writes for a frame (tools/m2b/oracle.mjs traceFrame), from the engine's memory
function tableRows(g) {
  const out = [];
  for (const [name, ptr, n, len, al] of TABLES) {
    const base = g.v[ptr];
    if (!base) continue;
    const count = g.ram.ldr(base);
    if (count < 0 || count > n) throw new Error(`${name} table: count ${count}`);
    for (let i = 0; i < count; i++) {
      const e = base + 4 + i * len;
      const t = g.ram.ldr(e);
      if (!t) continue;
      out.push([name, i, t, g.ram.ldr(e + 4), g.ram.ldr(e + 8), g.ram.ldr(e + 12), g.ram.ldr(e + 16), g.ram.ldr(e + 20), al ? g.ram.ldr(e + 24) : ''].join('\t'));
    }
  }
  return out;
}

export function runWorldFixture(id, { frames = Infinity } = {}) {
  const fx = FIXTURES[id];
  const dir = dirname(fx.trace);
  const { pre, byCtr } = parseEvents(readFileSync(join(ROOT, fx.scenario), 'utf8'));
  const trace = tsv(fx.trace), objects = tsv(`${dir}/objects.tsv`), rng = tsv(`${dir}/rng.tsv`), board = tsv(`${dir}/board.tsv`);
  const col = (n) => trace.head.indexOf(n);
  const first = trace.rows.findIndex((r) => +r[col('xpos')] !== 0);
  const byFlip = new Map();
  for (const r of objects.rows) { const f = +r[0]; if (!byFlip.has(f)) byFlip.set(f, []); byFlip.get(f).push(r.slice(1).join('\t')); }
  const boardWrites = new Map();
  for (const r of board.rows) if (r[1] === 'write') { const f = +r[0]; boardWrites.set(f, (boardWrites.get(f) ?? 0) + 1); }
  const seedAt = (flip) => +rng.rows.find((r) => +r[0] === flip)[1];
  const g = loadgame(loadFiles(fx.zone), fx.zone, { seed: seedAt(+trace.rows[first][0]) >>> 0 });
  // D2:48275: explospeed is 1 where checkifarm3 says ARM3 and 2 elsewhere; the oracle machine answers as an ARM3 (corrected in M5)
  g.v.explospeed = 1;
  const keys = new Uint8Array(256);
  for (const e of pre) keys[e.key] = e.down ? 1 : 0;
  g.io.inkey = (n) => keys[n ^ 0xff] === 1;
  let pos = 0, compared = 0, equalFrames = 0, firstBad = null, objectsSeen = 0, maxLive = 0;
  const kinds = new Set();
  const same = (j) => {
    const row = trace.rows[first + j], flip = +row[0];
    const out = [];
    for (const c of COLS) if ((g.v[c] | 0) !== (+row[col(c)] | 0)) out.push(`${c}: engine ${g.v[c] | 0}, original ${+row[col(c)]}`);
    const seed = seedAt(flip);
    if ((g.v.rnseed >>> 0) !== seed >>> 0) out.push(`rnseed: engine ${(g.v.rnseed >>> 0).toString(16)}, original ${(seed >>> 0).toString(16)}`);
    const mine = tableRows(g), theirs = byFlip.get(flip) ?? [];
    objectsSeen += theirs.length;
    maxLive = Math.max(maxLive, theirs.length);
    for (const t of theirs) kinds.add(`${t.split('\t')[0]}:${t.split('\t')[2]}`);
    if (mine.length !== theirs.length || mine.some((x, i) => x !== theirs[i])) {
      const i = mine.findIndex((x, k) => x !== theirs[k]);
      out.push(`objects: engine ${mine.length} rows, original ${theirs.length}; first difference at row ${i < 0 ? Math.min(mine.length, theirs.length) : i}: engine [${mine[i] ?? '-'}], original [${theirs[i] ?? '-'}]`);
    }
    return out;
  };
  const d0 = same(0);
  if (d0.length) throw new Error(`the start state differs: ${d0.join('; ')}`);
  let stoppedAt = null;
  for (let j = 1; first + j < trace.rows.length && j <= frames; j++) {
    // the original shows a frame without having run one (framectr unchanged): its game has stopped (the scenario is over)
    if (+trace.rows[first + j][col('framectr')] === +trace.rows[first + j - 1][col('framectr')]) { stoppedAt = { flip: +trace.rows[first + j][0], framectr: +trace.rows[first + j][col('framectr')] }; break; }
    frame(g);
    while (pos < byCtr.length && byCtr[pos].ctr <= g.v.framectr) { keys[byCtr[pos].key] = byCtr[pos].down ? 1 : 0; pos++; }
    const d = same(j);
    compared++;
    if (d.length === 0) equalFrames++;
    else { firstBad = { frame: j, framectr: g.v.framectr, diffs: d }; break; }
  }
  return { id, rowsOfPlay: trace.rows.length - first, compared, equalFrames, firstBad, stoppedAt, objectRows: objectsSeen, maxLiveObjects: maxLive,
    objectKinds: [...kinds].sort(), boardWrites: [...boardWrites.values()].reduce((a, b) => a + b, 0) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(FIXTURES);
  const out = {};
  for (const id of ids) {
    out[id] = runWorldFixture(id);
    const r = out[id];
    console.log(`${id}: ${r.equalFrames}/${r.compared} frames equal of ${r.rowsOfPlay} of play${r.stoppedAt ? ` (the original's game stops advancing at flip ${r.stoppedAt.flip}, framectr ${r.stoppedAt.framectr})` : ''}; ${r.objectRows} object rows in the original, at most ${r.maxLiveObjects} live${r.firstBad ? `; first difference at frame ${r.firstBad.frame} (framectr ${r.firstBad.framectr}): ${r.firstBad.diffs.join('; ')}` : ''}`);
  }
  const f = join(ROOT, 'evidence/m4/world-fixture.json');
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(out, null, 1) + '\n');
}
