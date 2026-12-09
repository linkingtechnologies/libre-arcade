// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Sorts the pixel differences between the M2b oracle's frames (the shipped game) and the SDL 0.3.2 frames of M0 at the
// same logic step (evidence/m2b/*/c<N>-vs-sdl.png) into classes:
//  - rounding: every colour channel within 1 of the original (SDL draws through a scaled, filtered path);
//  - strength bar: rows 239-244, x 108-215, where SDL scrolls two pre-made bitmaps instead of D2's noise (#10);
//  - the rest, grouped into areas (8-pixel neighbourhoods joined), each with the objects of the oracle's frame that
//    overlap it: the player (always drawn at the screen centre) or an alien (objects.tsv, by board position).
//
//   node tools/m2/classify-frames.mjs [outfile]   (default evidence/m2/sdl-frame-classes.json)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from '../m2b/png-diff.mjs';
import { K } from '../../public/src/engine/d2.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '../..');
const FRAMES = [
  { run: 'tour-ego', ctr: 729, sdl: '06-ego-in-play.png' },
  { run: 'psyche', ctr: 231, sdl: '08-psyche-in-play.png' },
  { run: 'id', ctr: 231, sdl: '09-id-in-play.png' },
];
const BAR = { x0: K.strengthxofs, x1: K.strengthxofs + 108 - 1, y0: K.strengthyofs, y1: K.strengthyofs + 5 };

const tsv = (p) => { const [h, ...l] = readFileSync(p, 'utf8').trim().split('\n'); const c = h.split('\t'); return l.map((x) => Object.fromEntries(x.split('\t').map((v, i) => [c[i], v]))); };

export function classify({ run, ctr, sdl }) {
  const a = decodePng(readFileSync(join(ROOT, 'evidence/m2b', run, `c${ctr}.png`)));
  const b = decodePng(readFileSync(join(ROOT, 'evidence/m0/sdl-0.3.2/frames', sdl)));
  const trace = tsv(join(ROOT, 'evidence/m2b', run, 'trace.tsv'));
  const row = trace.find((r) => +r.framectr === ctr);
  const objects = tsv(join(ROOT, 'evidence/m2b', run, 'objects.tsv')).filter((o) => o.flip === row.flip && o.table === 'al');
  const xpos = +row.xpos, ypos = +row.ypos;
  // screen position of a board position: mazeplot puts xpos at screen x 16 + 144, ypos at y 8 + 96 (D2:45250-45290)
  const toScreen = (x, y) => [((x - xpos) >> 8) + 160, ((y - ypos) >> 8) + 104];
  const out = { run, framectr: ctr, flip: +row.flip, total: 0, rounding: 0, strengthBar: 0, areas: [] };
  const rest = [];
  for (let y = 0; y < 256; y++) for (let x = 0; x < 320; x++) {
    const i = (y * 320 + x) * 3;
    const d = [0, 1, 2].map((k) => Math.abs(a.rgb[i + k] - b.rgb[i + k]));
    if (!d[0] && !d[1] && !d[2]) continue;
    out.total++;
    if (Math.max(...d) <= 1) out.rounding++;
    else if (x >= BAR.x0 && x <= BAR.x1 && y >= BAR.y0 && y <= BAR.y1) out.strengthBar++;
    else rest.push([x, y]);
  }
  // join differing pixels closer than 8 pixels into areas
  const parent = rest.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const grid = new Map();
  rest.forEach(([x, y], i) => { const k = `${x >> 3},${y >> 3}`; (grid.get(k) ?? grid.set(k, []).get(k)).push(i); });
  rest.forEach(([x, y], i) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const j of grid.get(`${(x >> 3) + dx},${(y >> 3) + dy}`) ?? []) {
      if (Math.abs(rest[j][0] - x) <= 8 && Math.abs(rest[j][1] - y) <= 8) parent[find(i)] = find(j);
    }
  });
  const groups = new Map();
  rest.forEach((p, i) => { const r = find(i); (groups.get(r) ?? groups.set(r, []).get(r)).push(p); });
  for (const ps of groups.values()) {
    const box = { x0: Math.min(...ps.map((p) => p[0])), y0: Math.min(...ps.map((p) => p[1])), x1: Math.max(...ps.map((p) => p[0])), y1: Math.max(...ps.map((p) => p[1])) };
    const near = (sx, sy, r) => sx >= box.x0 - r && sx <= box.x1 + r && sy >= box.y0 - r && sy <= box.y1 + r;
    const over = [];
    if (near(160, 104, 16)) over.push('player');
    for (const o of objects) { const [sx, sy] = toScreen(+o.x, +o.y); if (near(sx, sy, 16)) over.push(`alien slot ${o.slot} type ${o.type}`); }
    if (box.y0 >= 205) over.push('status panel');
    out.areas.push({ pixels: ps.length, box, overlaps: over });
  }
  out.areas.sort((p, q) => q.pixels - p.pixels);
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const outFile = process.argv[2] ?? join(ROOT, 'evidence/m2/sdl-frame-classes.json');
  const res = FRAMES.map(classify);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify({ generated: 'tools/m2/classify-frames.mjs', frames: res }, null, 1) + '\n');
  for (const r of res) {
    console.log(`${r.run} c${r.framectr}: ${r.total} pixels = ${r.rounding} rounding + ${r.strengthBar} strength bar + ${r.total - r.rounding - r.strengthBar} in ${r.areas.length} areas`);
    for (const a of r.areas) console.log(`   ${String(a.pixels).padStart(6)} px  (${a.box.x0},${a.box.y0})-(${a.box.x1},${a.box.y1})  ${a.overlaps.join(', ') || '-'}`);
  }
}
