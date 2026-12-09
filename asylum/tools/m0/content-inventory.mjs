#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Archaeological tool (M0 only): decodes every Asylum data file that the SDL 0.3.2 port loads, plus the 2006 Psyche/Id
// neuron cells of the Acorn 2.02 distribution, and reports what is in them. It reads files, never writes into them.
//
//   node content-inventory.mjs <sdl-data-dir> <acorn-2.02-alllevs-dir> <out-dir>
//
// Writes <out-dir>/LEVEL-INVENTORY.csv and <out-dir>/content-inventory.json (sprites, screens, voices, music, boards).
//
// Tile classes are the named ranges of SDL maze.c/player.c, which repeat the constants at the top of the original BASIC
// source D2 (lines 80-...). A count is a count of map bytes in that range, not a count of gameplay objects: for
// instance an electric field several tiles wide counts once per tile.

import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { isHammered, unhammer } from './hammer.mjs';

const [dataDir, alllevsDir, outDir] = process.argv.slice(2);
if (!dataDir || !outDir) { console.error('usage: content-inventory.mjs <sdl-data-dir> <alllevs-dir> <out-dir>'); process.exit(2); }

const sha = (b) => createHash('sha256').update(b).digest('hex');
const decode = (raw) => (isHammered(raw) ? unhammer(raw) : null);

// ---- boards (Brain, CellN) -------------------------------------------------------------------------------------
const classes = [
  ['stars_bonus_marker', (t) => t === 15],
  ['bonus_16_31', (t) => t >= 16 && t <= 31],
  ['megabonus_32_35', (t) => t >= 32 && t <= 35],
  ['neuron_40_47', (t) => t >= 40 && t <= 47],
  ['gas_54_55', (t) => t >= 54 && t <= 55],
  ['electric_56_63', (t) => t >= 56 && t <= 63],
  ['bomb_64_71', (t) => t >= 64 && t <= 71 && t !== 68 && t !== 69],
  ['fuelair_68_69', (t) => t === 68 || t === 69],
  ['atom_72_75', (t) => t >= 72 && t <= 75],
  ['booby_76_79', (t) => t >= 76 && t <= 79],
  ['target_80_95', (t) => t >= 80 && t <= 95],
  ['weapon_96_111', (t) => t >= 96 && t <= 111],
  ['solid_112_255_other', (t) => t >= 112 && !(t >= 160 && t <= 175) && !(t >= 192 && t <= 200) && !(t >= 240 && t <= 253) && t !== 255],
  ['crumble_160_167', (t) => t >= 160 && t <= 167],
  ['crumblestand_168_175', (t) => t >= 168 && t <= 175],
  ['teleport_192_199', (t) => t >= 192 && t <= 199],
  ['shutdown_200', (t) => t === 200],
  ['alien_spawn_240_253', (t) => t >= 240 && t <= 253],
  ['player_start_255', (t) => t === 255],
];

function board(path, raw) {
  const h = decode(raw);
  const d = h ? h.data : raw;
  const first = d.readInt32LE(0), width = d.readInt32LE(4), height = d.readInt32LE(8);
  const contents = d.subarray(32, 32 + width * height);
  const counts = Object.fromEntries(classes.map(([n]) => [n, 0]));
  const aliens = new Array(14).fill(0);
  let empty = 0;
  for (const t of contents) {
    if (t === 0) { empty++; continue; }
    for (const [n, f] of classes) if (f(t)) counts[n]++;
    if (t >= 240 && t <= 253) aliens[t - 240]++;
  }
  const hdrWords = [];
  for (let o = 12; o < 32; o += 4) hdrWords.push('0x' + (d.readUInt32LE(o) >>> 0).toString(16).padStart(8, '0'));
  const hdrText = d.subarray(12, 32).toString('latin1').replace(/[^\x20-\x7e]/g, '.');
  return {
    path, rawBytes: raw.length, rawSha256: sha(raw), hammered: !!h, hmrFormat: h ? h.fmt : null,
    decodedBytes: d.length, decodedSha256: sha(d), sizeConsistent: d.length === 32 + width * height,
    first, width, height, empty, counts, aliens, hdrWords, hdrText,
    contentsSha256: sha(contents),
  };
}

// ---- FSP1 sprite banks ---------------------------------------------------------------------------------------
function fsp(path, raw) {
  const h = decode(raw); const d = h ? h.data : raw;
  const magic = d.subarray(0, 4).toString('latin1');
  const n = d.readInt32LE(12);
  const sprites = [];
  for (let i = 0; i < n; i++) {
    const off = d.readInt32LE(16 + 4 * i);
    if (off <= 0 || off + 4 > d.length) { sprites.push(null); continue; }
    sprites.push({ w: d[off], h: d[off + 1], xcen: d[off + 2], ycen: d[off + 3] });
  }
  const dims = {};
  for (const s of sprites) if (s) { const k = `${s.w}x${s.h}`; dims[k] = (dims[k] || 0) + 1; }
  return { path, rawBytes: raw.length, hammered: !!h, decodedBytes: d.length, magic, spriteCount: n,
    emptySlots: sprites.filter((s) => !s || s.w === 0 || s.h === 0).length, dimensions: dims };
}

// ---- full-screen pictures (GameScreen, ChatScreen) -------------------------------------------------------------
function screen(path, raw) {
  const h = decode(raw); const d = h ? h.data : raw;
  const out = []; let i = 68;
  while (i < d.length && out.length < 320 * 256) {
    const r0 = d[i++];
    if (r0 & 0x80) { const n = (r0 & 0x7f) + 2; const v = d[i++]; for (let k = 0; k < n; k++) out.push(v); }
    else { const n = (r0 & 0x7f) + 1; for (let k = 0; k < n; k++) out.push(d[i++]); }
  }
  return { path, rawBytes: raw.length, hammered: !!h, decodedBytes: d.length, pixels: out.length,
    expectedPixels: 320 * 256, bytesConsumed: i, bytesLeft: d.length - i, pixelSha256: sha(Buffer.from(out)) };
}

// ---- voices (8-bit VIDC log samples with a 44-byte header) ----------------------------------------------------
function voice(path, raw) {
  const h = decode(raw); const d = h ? h.data : raw;
  const w = (k) => d.readInt32LE(4 * k);
  return { path, rawBytes: raw.length, hammered: !!h, decodedBytes: d.length, len: w(6), gap: w(7), rep: w(8),
    sampleBytes: d.length - 44, headerWords: Array.from({ length: 11 }, (_, k) => w(k)) };
}

// ---- BodgeMusic tunes ------------------------------------------------------------------------------------------
function music(path, raw) {
  const h = decode(raw); const d = h ? h.data : raw;
  const magic = d.subarray(0, 4).toString('latin1');
  const sections = [];
  for (let i = 8; i < d.length && sections.length < 64; i++) { if (d[i] & 0x80) break; sections.push(d[i]); }
  return { path, rawBytes: raw.length, hammered: !!h, decodedBytes: d.length, magic, sectionListLength: sections.length,
    sectionList: sections, distinctSections: new Set(sections).size };
}

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir).sort()) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}

const result = { boards: [], sprites: [], screens: [], voices: [], music: [], other: [] };
for (const p of walk(dataDir)) {
  const rel = relative(dataDir, p).replace(/\\/g, '/');
  const raw = readFileSync(p);
  const base = rel.split('/').pop();
  if (/^(Brain|Cell\d)$/.test(base)) result.boards.push({ source: 'sdl-0.3.2', ...board(rel, raw) });
  else if (/^FSP/.test(base)) result.sprites.push(fsp(rel, raw));
  else if (/^(GameScreen|ChatScreen)$/.test(base)) result.screens.push(screen(rel, raw));
  else if (rel.startsWith('Voices/')) result.voices.push(voice(rel, raw));
  else if (/^Music\d$/.test(base)) result.music.push(music(rel, raw));
  else {
    const h = decode(raw); const d = h ? h.data : raw;
    const o = { path: rel, rawBytes: raw.length, hammered: !!h, decodedBytes: d.length, decodedSha256: sha(d) };
    if (base === 'Backfile' || base === 'Boardfile') { o.headerInts = [0, 4, 8].map((k) => d.length >= k + 4 ? d.readInt32LE(k) : null); }
    result.other.push(o);
  }
}
if (alllevsDir && existsSync(alllevsDir)) {
  for (const p of walk(alllevsDir)) {
    const rel = relative(alllevsDir, p).replace(/\\/g, '/');
    result.boards.push({ source: 'acorn-2.02-alllevs-2006', ...board(rel, readFileSync(p)) });
  }
}

// map each 2006 cell to the 1994 cell it replaces and compare
for (const b of result.boards.filter((x) => x.source !== 'sdl-0.3.2')) {
  const [zone, cell] = b.path.split('/');
  const orig = result.boards.find((x) => x.source === 'sdl-0.3.2' && x.path === `${zone}/Neurons/C${cell.slice(1)}`);
  if (!orig) continue;
  let diff = 0;
  const A = readFileSync(join(dataDir, orig.path)); const B = readFileSync(join(alllevsDir, b.path));
  const a = (decode(A)?.data ?? A).subarray(32), c = (decode(B)?.data ?? B).subarray(32);
  if (a.length === c.length) for (let i = 0; i < a.length; i++) if (a[i] !== c[i]) diff++;
  b.replaces = orig.path;
  b.sameDimensions = orig.width === b.width && orig.height === b.height;
  b.tilesDiffering = a.length === c.length ? diff : null;
}

const cols = ['source', 'path', 'zone', 'kind', 'width', 'height', 'raw_bytes', 'hammered', 'decoded_bytes',
  'size_consistent', 'raw_sha256', 'contents_sha256', 'empty', ...classes.map(([n]) => n),
  ...Array.from({ length: 14 }, (_, i) => `alien${i + 1}`), 'header_words_12_31', 'header_text_12_31', 'replaces',
  'tiles_differing_from_replaced'];
const q = (s) => { s = String(s ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const lines = [cols.join(',')];
for (const b of result.boards) {
  const zone = b.path.split('/')[0];
  const kind = /Brain$/.test(b.path) ? 'main_maze' : 'neuron_cell';
  lines.push([b.source, b.path, zone, kind, b.width, b.height, b.rawBytes, b.hammered, b.decodedBytes, b.sizeConsistent,
    b.rawSha256, b.contentsSha256, b.empty, ...classes.map(([n]) => b.counts[n]), ...b.aliens, b.hdrWords.join(' '),
    b.hdrText, b.replaces ?? '', b.tilesDiffering ?? ''].map(q).join(','));
}
writeFileSync(join(outDir, 'LEVEL-INVENTORY.csv'), lines.join('\n') + '\n');
writeFileSync(join(outDir, 'content-inventory.json'), JSON.stringify(result, null, 1) + '\n');
console.log(`boards ${result.boards.length}, sprite banks ${result.sprites.length}, screens ${result.screens.length}, ` +
  `voices ${result.voices.length}, music ${result.music.length}, other ${result.other.length}`);
