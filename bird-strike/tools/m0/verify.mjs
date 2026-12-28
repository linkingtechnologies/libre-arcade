#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Reproduces every measured statement of docs/m0/M0-REPORT.md from a clone of https://github.com/qurm/BirdStrike
// (commit b137045, cloned with core.autocrlf=false). Nothing is played and no pitch is printed.
//
//   node verify.mjs <path to the clone> [path to $.BirdSk2]
//
// The optional second argument is the released disc binary, 7680 bytes, from https://github.com/iainfm/BirdStrike.
// It is only compared and run; it is not part of this folder.
//
// The clone is only read; historical Build/ folders are extracted into a temporary directory.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Assembler } from './asm.mjs';
import { Machine } from './machine.mjs';
import { image1984, runBasicAsm } from './rebuild1984.mjs';

const [repo, releaseFile] = process.argv.slice(2);
if (!repo) { console.error('usage: node verify.mjs <clone of qurm/BirdStrike> [$.BirdSk2]'); process.exit(2); }
const git = (...a) => execFileSync('git', ['-C', repo, ...a]);
const sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 16);
const hex = v => '&' + v.toString(16).toUpperCase().padStart(4, '0');
const read = (...p) => fs.readFileSync(path.join(repo, ...p));
const title = t => console.log(`\n## ${t}`);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'birdstrike-m0-'));
console.log('clone at', git('rev-parse', '--short', 'HEAD').toString().trim());

// ---------------------------------------------------------------- Clean/
title('Clean/ against the committed binary');
const committed = read('Clean', 'BIRDS');
const assembleClean = dir => { const a = new Assembler().build(path.join(dir, 'build_birdstrike.asm')); const s = a.saves[0]; return { a, bin: Buffer.from(a.mem.slice(s.start, s.end)) }; };
console.log('committed BIRDS          ', committed.length, sha(committed));
console.log('assembled from source    ', assembleClean(path.join(repo, 'Clean')).bin.length, sha(assembleClean(path.join(repo, 'Clean')).bin));
const variantDir = path.join(tmp, 'clean-debug');
fs.cpSync(path.join(repo, 'Clean'), variantDir, { recursive: true });
const mainLoop = path.join(variantDir, 'SS-03.asm');
fs.writeFileSync(mainLoop, fs.readFileSync(mainLoop, 'latin1').replace(/\\ (LDA #&00\+\([01] EOR 7\):STA &FE21)/g, '$1'), 'latin1');
const clean = assembleClean(variantDir);
console.log('with the 2 debug lines on', clean.bin.length, sha(clean.bin), clean.bin.equals(committed) ? '= committed BIRDS' : '');

// ---------------------------------------------------------------- Build/ history
title('Build/ at each commit');
const defs = { mini_gun_sprite_addr: 0x1910, explosion_sprite_addr: 0x1928, plane_sprite_addr: 0x2f00 };
const builds = {};
for (const h of git('log', '--reverse', '--format=%h', '--', 'Build').toString().trim().split('\n')) {
  const dir = path.join(tmp, h);
  fs.mkdirSync(dir);
  for (const f of git('ls-tree', '--name-only', h, 'Build/').toString().trim().split('\n')) fs.writeFileSync(path.join(dir, path.basename(f)), git('show', `${h}:${f}`));
  const make = predefined => new Assembler().build(path.join(dir, 'build_birdstrike.asm'), predefined);
  const why = e => /undefined symbol \S+/.exec(e.message)?.[0] ?? (/ENOENT.*'(.+)'/.exec(e.message) ? `missing file ${path.basename(/ENOENT.*'(.+)'/.exec(e.message)[1])}` : e.message);
  let asIs;
  try { make({}); asIs = 'assembles'; } catch (e) { asIs = why(e); }
  try { builds[h] = make({ ...defs }); console.log(h, '| as committed:', asIs, '| with 3 constants supplied: assembles'); }
  catch (e) { console.log(h, '| as committed:', asIs, '| with 3 constants supplied:', why(e)); }
}
const first = Object.keys(builds)[0], head = Object.keys(builds).at(-1);

// ---------------------------------------------------------------- 1984 program
title('1984 program rebuilt from Original/ against Build/');
const ref = image1984(repo);
console.log('patches applied by S to the loaded G code:', ref.patches.map(p => hex(p.at)).join(' '));
const isCode = l => !/^(EQU|INCBIN)/i.test(l.src);
for (const [h, b] of Object.entries(builds)) {
  let same = 0, total = 0; const diff = [];
  for (const l of b.listing) for (let i = 0; i < l.len; i++) {
    const a = l.addr + i;
    if (a < 0x21ee || a >= 0x2d00) continue;
    total++; if (b.mem[a] === ref.mem[a]) same++; else diff.push(a);
  }
  console.log(h, `game code area &21EE-&2CFF: ${same}/${total} bytes identical; differing at`, diff.map(hex).join(' '));
}
for (const [h, b] of [[first, builds[first]], [head, builds[head]]]) {
  console.log(`\ninstruction differences, code assembled from S, against Build ${h}:`);
  for (const [from, to] of [[0x1400, 0x15bf], [0x1778, 0x1900], [0x1e00, 0x21ee]]) {
    const pick = list => list.filter(l => l.addr >= from && l.addr < to && isCode(l));
    const A = pick(ref.a.listing), B = pick(b.listing);
    const key = (mem, l) => mem[l.addr] + (l.len === 2 && !/^B(CC|CS|EQ|MI|NE|PL|VC|VS)/i.test(l.src) ? ':' + mem[l.addr + 1] : '');
    const ka = A.map(l => key(ref.mem, l)), kb = B.map(l => key(b.mem, l));
    const t = Array.from({ length: A.length + 1 }, () => new Int32Array(B.length + 1));
    for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) t[i][j] = ka[i] === kb[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    console.log(` region ${hex(from)}: 1984 ${A.length} instructions, Build ${B.length}, common ${t[0][0]}`);
    let i = 0, j = 0;
    while (i < A.length || j < B.length) {
      if (i < A.length && j < B.length && ka[i] === kb[j]) { i++; j++; }
      else if (j >= B.length || (i < A.length && t[i + 1][j] >= t[i][j + 1])) { console.log('   only 1984 ', hex(A[i].addr), A[i].src); i++; }
      else { console.log('   only Build', hex(B[j].addr), B[j].src); j++; }
    }
  }
}

// ---------------------------------------------------------------- provenance of the G routines
title('Which routines of $.G have a 1984 source (share of instructions in runs of 4+ opcodes found in it)');
const sources = {};
for (const name of ['PIGSRCE', 'OLDSRCE']) {
  const mem = new Uint8Array(65536);
  const r = runBasicAsm(name, mem);
  sources[name] = r.a.listing.filter(isCode).map(l => mem[l.addr]);
}
const g = builds[first];
const routines = [[0x21ee, 'draw_stave'], [0x2223, 'mini (spare-life icon)'], [0x2238, 'gun_hit_display'], [0x22e2, 're-enable after death'],
  [0x240e, 'pg (pigeon)'], [0x2581, 'pb (pigeon plot)'], [0x258d, 'plane_hit (kill markers)'], [0x25b8, 'random1'], [0x25c9, 'draw_backgnd_art'], [0x261a, 'plot_clouds'],
  [0x281d, 'def_log_colour'], [0x2835, 'def_envelopes'], [0x284a, 'scr (vsync)'], [0x285a, 'plot_score'], [0x286e, 'mg (move gun)'], [0x28d3, 'gun (plot gun)'],
  [0x28e2, 'mb (move bullets)'], [0x295e, 'nb (new bullet)'], [0x29c3, 's5 (plot bullet/bomb)'], [0x29f7, 'np (new plane)'], [0x2a38, 'pxp (explosion)'], [0x2a94, 'mp (move planes)'],
  [0x2be1, 'fo (store plane)'], [0x2c08, 'pp (plot plane)'], [0x2c45, 'nbo (new bomb)'], [0x2c98, 'mbo (move bombs)'], [0x2cfa, 'ra2 (modulo)'], [0x2d0a]];
console.log('routine                      addr   instr  PIGSRCE OLDSRCE');
for (let k = 0; k + 1 < routines.length; k++) {
  const [from, name] = routines[k];
  const ops = g.listing.filter(l => l.addr >= from && l.addr < routines[k + 1][0] && isCode(l)).map(l => g.mem[l.addr]);
  const pct = Object.values(sources).map(src => {
    const n = Math.min(4, ops.length), hay = ',' + src.join() + ',', hit = new Set();
    for (let i = 0; i + n <= ops.length; i++) if (hay.includes(',' + ops.slice(i, i + n).join() + ',')) for (let j = i; j < i + n; j++) hit.add(j);
    return Math.round(100 * hit.size / ops.length);
  });
  console.log(name.padEnd(28), hex(from), String(ops.length).padStart(5), ...pct.map(p => (p + '%').padStart(7)));
}

// ---------------------------------------------------------------- level progression
/** Play `levels` levels, forcing completion after `perLevel` frames and keeping the player alive. */
function run(image, s, { levels, perLevel = 600, poke = {}, onLevel = () => {}, onWrite }) {
  const mc = new Machine(image);
  for (const [a, v] of Object.entries(poke)) mc.m[a] = v;
  mc.pc = s.entry; mc.keys.add(0x9d);
  let frames = 0, level = 0, steps = 0;
  if (onWrite) mc.onWrite = a => { if (level) onWrite(a, level, mc.pc); };
  try {
    for (;;) {
      if (mc.pc === s.GO) {
        if (mc.m[s.fc] !== level) { level = mc.m[s.fc]; frames = 0; onLevel(mc.m, level); }
        frames++; mc.m[s.lives] = 3;
        if (frames >= perLevel) { if (level >= levels) return `reached level ${level} without crashing`; mc.m[s.sc] |= 0x80; }
      }
      mc.step();
      if (++steps > 4e8) return `stopped at level ${level}: step budget exhausted`;
    }
  } catch (e) { return `CRASH in level ${level}, frame ${frames}: ${e.message}`; }
}
const symbolsOf = a => ({ entry: a.globals.get('game'), GO: a.globals.get('GO'), sc: 0x2d76, lives: 0x1d56, fc: 0x1d5c });
const programs = [
  ['1984 (rebuilt from Original/)', ref.mem, { entry: 0x1e00, GO: ref.a.globals.get('GO'), sc: 0x2d76, lives: 0x1d56, fc: 0x1d5c }],
  [`Build ${first} + constants`, builds[first].mem, symbolsOf(builds[first])],
  [`Build ${head} + constants`, builds[head].mem, symbolsOf(builds[head])],
];
for (const [name, image, s] of programs) {
  title(`Levels: ${name}`);
  const rows = [], firstWrite = new Map();
  const watch = [['cloud table &2D5F', 0x2d5f, 0x2d67], ['pigeon frames &2D68', 0x2d68, 0x2d6f], ['bullet/bomb sprite pointers &2D72', 0x2d72, 0x2d75], ['sound envelopes &2D80', 0x2d80, 0x2dcf]];
  const end = run(image, s, {
    levels: 30,
    onLevel: (m, level) => rows.push(`L${level}: tracking=${m[0x2d79]} bombInterval=${m[0x2d71]} bombSlots=${m[0x2d47] / 2} bulletBytes=${m[0x2d0a]}`),
    onWrite: (a, level, pc) => { for (const [n, lo, hi] of watch) if (a >= lo && a <= hi && !firstWrite.has(n)) firstWrite.set(n, `level ${level} (pc ${hex(pc)})`); },
  });
  console.log(rows.filter((_, i) => i < 2 || [11, 12, 15, 16, 17, 20, 21].includes(i)).join('\n'));
  for (const [n, where] of firstWrite) console.log('first gameplay write into', n + ':', where);
  console.log(end);
}
for (const perLevel of [100, 1500]) console.log(`1984, ${perLevel} frames per level:`, run(ref.mem, programs[0][2], { levels: 30, perLevel }));
title(`Build ${head}: effect of "LDY cloud_sprite_offset_list-bullet_list" (reads zero page &55)`);
for (const v of [0x00, 0x54, 0xff]) {
  let seen = '';
  const end = run(builds[head].mem, programs[2][2], { levels: 30, poke: { 0x55: v }, onLevel: (m, level) => { if (level === 1) seen = `level 1: tracking=${m[0x2d79]} envelope1=${m[0x2d80]}`; } });
  console.log(`&55=${hex(v)}:`, seen, '|', end);
}

title('Levels: Clean/ (committed BIRDS)');
const cs = clean.a.globals;
const image = new Uint8Array(65536);
image.set(committed, 0x1200);
const at = n => cs.get(n);
for (const n of ['level_de', 'level_bullet_count', 'level_bomb_count']) console.log(n.padEnd(20), 'entries 1-8:', [...image.slice(at(n), at(n) + 8)].join(' '), '| "entry 9":', image[at(n) + 8]);
const cleanSym = { entry: at('game'), GO: at('GO'), sc: at('sc'), lives: at('gex') + 1, fc: at('fc') };
for (const perLevel of [100, 600, 1500]) console.log(`${perLevel} frames per level:`, run(image, cleanSym, { levels: 30, perLevel }));

// ---------------------------------------------------------------- waves (level 1, 1984)
title('Waves and collisions, level 1 of the 1984 program');
for (const [label, fire] of [['player idle', false], ['fire held, sweeping', true]]) {
  const mc = new Machine(ref.mem);
  mc.pc = 0x1e00; mc.keys.add(0x9d);
  const s = programs[0][2];
  let frames = 0, steps = 0, flying = 0, bullets = 0, bombs = 0;
  const events = { 'plane kills': 0x02, 'wing hits': 0x40, 'pigeons shot': 0x10, 'player hits': 0x20 }, count = Object.fromEntries(Object.keys(events).map(k => [k, 0]));
  mc.onWrite = (a, v) => { if (a === s.sc) for (const [k, bit] of Object.entries(events)) if (v & bit && !(mc.m[a] & bit)) count[k]++; };
  while (frames < 6000 && steps++ < 3e8) {
    if (mc.pc === s.GO) {
      frames++; mc.m[s.lives] = 3;
      if (fire) mc.keys = new Set([0xb6, (frames >> 7) & 1 ? 0xbd : 0x9e]); else if (frames > 2) mc.keys.clear();
      flying = Math.max(flying, [0, 1, 2, 3, 4, 5].filter(k => (mc.m[0x2d14 + 5 * k] & 0xc0) && !(mc.m[0x2d17 + 5 * k] & 0x80)).length);
      bullets = Math.max(bullets, [0x2d0d, 0x2d11].filter(x => mc.m[x]).length);
      bombs = Math.max(bombs, Array.from({ length: mc.m[0x2d47] / 2 }, (_, i) => mc.m[0x2d49 + 2 * i]).filter(Boolean).length);
    }
    mc.step();
  }
  console.log(`${label}: max planes flying ${flying}, max bullets ${bullets}, max bombs ${bombs};`, Object.entries(count).map(([k, n]) => `${k} ${n}`).join(', '));
}

// ---------------------------------------------------------------- music and disc image
title('Music tables (structure only)');
const split = (from, to, size) => { const out = []; let cur = [], start = from; for (let i = from; i < to;) { if (ref.mem[i] === 0) { if (cur.length) out.push({ at: start, items: cur }); cur = []; start = ++i; } else { cur.push([...ref.mem.slice(i, i + size)]); i += size; } } return out; };
const tunes = split(0x23b2, 0x240e, 2);
for (const t of tunes) {
  const shared = u => { let k = 0; while (k < t.items.length && k < u.items.length && t.items[k][0] === u.items[k][0]) k++; return k; };
  console.log(`tune at offset ${t.at - 0x23b2}: ${t.items.length} notes, ${(t.items.reduce((n, x) => n + x[1], 0) / 20).toFixed(2)} s`, tunes.filter(u => u !== t && shared(u) >= 3).map(u => `(opens like offset ${u.at - 0x23b2}: ${shared(u)} notes)`).join(' '));
}
// the first byte of the table is the running index, not data
console.log('stave lists (elements = pigeons needed):', split(0x2383, 0x23b2, 1).map(l => `offset ${l.at - 0x2382}: ${l.items.length}`).join(', '));
title('Disc image Clean/BS_Clean.ssd (DFS catalogue)');
const d = read('Clean', 'BS_Clean.ssd');
for (let e = 8; e <= d[0x105]; e += 8) {
  const info = 0x100 + e, len = d[info + 4] | d[info + 5] << 8 | ((d[info + 6] >> 4) & 3) << 16, sector = d[info + 7] | (d[info + 6] & 3) << 8;
  console.log(String.fromCharCode(d[e + 7] & 127) + '.' + d.subarray(e, e + 7).toString('latin1').trim(), len, 'bytes', sha(d.subarray(sector * 256, sector * 256 + len)));
}
// ---------------------------------------------------------------- the released disc binary (optional)
if (releaseFile) {
  title('Released disc binary ($.BirdSk2, loaded at &1200, started with CALL &1300)');
  const file = fs.readFileSync(releaseFile);
  console.log(file.length, 'bytes, sha256', crypto.createHash('sha256').update(file).digest('hex'));
  const rel = new Uint8Array(65536);
  rel.set(file, 0x1200);
  const differing = (other, from, to) => { const d = []; for (let a = from; a < to; a++) if (rel[a] !== other[a]) d.push(a); return d; };
  const ranges = d => { const r = []; for (const x of d) { const l = r.at(-1); if (l && x - l[1] === 1) l[1] = x; else r.push([x, x]); } return r.map(([a, b]) => a === b ? hex(a) : hex(a) + '-' + hex(b)).join(' '); };
  const g1984 = differing(ref.mem, 0x21ee, 0x2d00);
  console.log(`rebuilt 1984, &21EE-&2CFF: ${0x2d00 - 0x21ee - g1984.length}/${0x2d00 - 0x21ee} identical; differ at`, ranges(g1984));
  for (const h of [first, head]) {
    const d = differing(builds[h].mem, 0x1400, 0x3000);
    console.log(`Build ${h}, &1400-&2FFF: ${0x1c00 - d.length}/${0x1c00} identical`, h === first ? '; differ at ' + ranges(d) : '');
  }
  const text = (a, n) => String.fromCharCode(...rel.slice(a, a + n));
  console.log('title credit in the release: "' + text(0x1665, 28) + '"');
  console.log('title credit in $.HSTRS:     "' + String.fromCharCode(...ref.mem.slice(0x1665, 0x1665 + 28)) + '"');
  const loader = { 0x3527: 0xa4, 0x3528: 0xe0, 0x3529: 0xa6, 0x352a: 0xff }; // left in memory by the loader, per McLaren's README
  const s = { ...symbolsOf(builds[first]), entry: 0x1300 };
  const firstWrite = new Map();
  const watch = [['cloud table &2D5F', 0x2d5f, 0x2d67], ['pigeon frames &2D68', 0x2d68, 0x2d6f], ['bullet/bomb sprite pointers &2D72', 0x2d72, 0x2d75]];
  const end = run(rel, s, { levels: 30, poke: loader, onWrite: (a, level) => { for (const [n, lo, hi] of watch) if (a >= lo && a <= hi && !firstWrite.has(n)) firstWrite.set(n, level); } });
  for (const [n, level] of firstWrite) console.log('first gameplay write into', n + ': level', level);
  console.log(end);
}
fs.rmSync(tmp, { recursive: true, force: true });
