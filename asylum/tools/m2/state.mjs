// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The JS engine's state built from the M2b machine's, and the two compared, for the parity harnesses (M2 rendering,
// M3 player). The engine keeps the game's state at the game's own addresses (public/src/engine/ram.js), so the copy
// is the vars block and the storearea as they are, plus the screen banks and FastSpr's clip window and sprite area;
// the comparison is every byte of those, reported by D2 variable or table name.
//
// The code area is not copied whole: the engine holds only the data tables it knows the game reads (d2.js CODE_DATA),
// and those are copied from the machine as they are now (weaponcheck rewrites weapmestab, D2:40675); a parity run also
// copies the strings of the messages on screen, which are set up by code later milestones port. So a routine that
// reads anything else of the code area reads zeros and shows up as a difference.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loaded, fspBank } from '../../public/src/engine/data.js';
import { FastSpr } from '../../public/src/engine/fastspr.js';
import { K, VARS as VT, CODE_DATA } from '../../public/src/engine/d2.js';
import { makeState, CODE, VARS, VARSLEN, STORE, STORELEN, SCREEN, BANK_BYTES } from '../../public/src/engine/ram.js';
import * as R from '../../public/src/engine/render.js';

export const ROOT = join(import.meta.dirname, '../..');
const file = (p) => new Uint8Array(readFileSync(join(ROOT, 'public/data', p)));

// the parts of the vars block, for naming a differing byte
const TABLES = Object.entries({
  alofs: K.alofs, colchofs: K.colchofs, bulcolchofs: K.bulcolchofs, fueltabofs: K.fueltabofs, projofs: K.projofs, bulofs: K.bulofs,
  soundtabofs: K.soundtabofs, texttabofs: K.texttabofs, saveareaofs: K.saveareaofs, highscorearea: K.highscorearea, wipescrst: K.wipescrst,
}).sort((a, b) => a[1] - b[1]);
const VAR_AT = new Map();
for (const [n, [off, w]] of Object.entries(VT)) for (let i = 0; i < (n === 'plscore' ? 8 : w); i++) if (!VAR_AT.has(off + i)) VAR_AT.set(off + i, n);
export function nameOfVarsByte(off) {
  if (VAR_AT.has(off)) return VAR_AT.get(off);
  let t = null;
  for (const [n, at] of TABLES) if (off >= at) t = [n, at];
  return t ? `${t[0]}+${off - t[1]}` : `vars+${off}`;
}

export function regions(m) {
  return [[0, 0x200000], [0x01800000, m.rmaTop], [m.svcStack - 0x10000, m.svcStack], [m.screenBase, m.screenBase + 0x28000]];
}
export function save(m) {
  const cpu = m.cpu;
  return { mem: regions(m).map(([a, b]) => cpu.m8.slice(a, b)), r: cpu.r.slice(), flags: cpu.flags, pc: cpu.pc, cur: cpu.cur, steps: cpu.steps,
    disp: m.displayBank, vdu: m.vduBank, sound: m.soundLog.length, log: m.log.length, rmaTop: m.rmaTop };
}
export function restore(m, s) {
  const cpu = m.cpu;
  regions(m).forEach(([a], i) => cpu.m8.set(s.mem[i], a));
  for (let i = 0; i < 16; i++) cpu.r[i] = s.r[i];
  // cur: PC-relative reads use it, and a hook runs after step() has set it
  cpu.flags = s.flags; cpu.pc = s.pc; cpu.cur = s.cur; cpu.steps = s.steps; m.displayBank = s.disp; m.vduBank = s.vdu;
  m.soundLog.length = s.sound; m.log.length = s.log;
}

// FastSpr's workspace as the harness compares it
export function readFsp(ctx, g) {
  const { machine: m, vars, layout: L } = ctx, cpu = m.cpu;
  const rd = (a) => cpu.read32(a) | 0;
  const ws = rd(vars + L.v('fspvars'));
  const area = rd(ws + 24);
  return { area: area === 0 ? null : g.banks.has(area) ? g.banks.get(area).name : `&${area.toString(16)}`,
    lx: rd(ws + 28), ly: rd(ws + 32), hx: rd(ws + 36), hy: rd(ws + 40), screen: rd(ws + 0x14) - m.screenBase };
}

// the engine's state from the machine's. Checks first that the machine's layout is the engine's and that what the
// game loaded is what the engine decodes from public/data.
// Decoded banks and checked backdrops are kept between calls (the game loads them once per zone).
const bankCache = new Map(), backCache = new Set();
// early: as the game starts, before its first loadzone: the zone's files are not in place, so the checks of the loaded
// files (sprite banks, full-screen pictures, backdrop) are skipped; the comparison of memory is the same
export function stateFromMachine(ctx, zoneDir, { early = false } = {}) {
  const { machine: m, vars, storearea, code } = ctx, cpu = m.cpu;
  if (vars !== VARS || storearea !== STORE || m.screenBase !== SCREEN) throw new Error('the machine lays the game out elsewhere than ram.js');
  const g = makeState(FastSpr);
  g.ram.u8.set(cpu.m8.subarray(VARS, VARS + VARSLEN), VARS);
  g.ram.u8.set(cpu.m8.subarray(STORE, STORE + STORELEN), STORE);
  g.mem.set(cpu.m8.subarray(SCREEN, SCREEN + 2 * BANK_BYTES));
  for (const [off, bytes] of Object.values(CODE_DATA)) g.ram.u8.set(cpu.m8.subarray(CODE + off, CODE + off + bytes.length), CODE + off);
  const v = g.v;
  const same = (bytes, at, what) => {
    for (let i = 0; i < bytes.length; i++) if (bytes[i] !== cpu.m8[at + i]) throw new Error(`${what}: the JS decoding differs from the game's memory at byte ${i}`);
  };
  for (const [k, p] of [['charsadr', 'Resources/FSPCHARS'], ['blokeadr', 'Resources/FSPBLOKE'], ['exploadr', 'Resources/FSPEXPLO'],
    ['blockadr', `${zoneDir}/FSPBLOCKS`], ['alspradr', `${zoneDir}/FSPALIENS`]]) {
    const a = v[k];
    if (early || !a || g.banks.has(a)) continue; // early: the zone's files are loaded after setup (loadzone), not yet
    const key = `${p}@${a}`;
    if (bankCache.has(key) && Buffer.compare(bankCache.get(key).bytes, cpu.m8.subarray(a, a + bankCache.get(key).bytes.length)) === 0) { g.banks.set(a, bankCache.get(key).bank); continue; }
    const bytes = loaded(file(p));
    same(bytes, a, p);
    g.banks.set(a, fspBank(bytes, p.split('/').pop()));
    bankCache.set(key, { bytes, bank: g.banks.get(a) });
  }
  const backKey = `${zoneDir}@${v.backadr}@${v.gamescreenadr}@${v.chatscreenadr}`;
  if (!early && !backCache.has(backKey)) {
  for (const [k, p] of [['gamescreenadr', 'Resources/GameScreen'], ['chatscreenadr', 'Resources/chatscreen']]) same(loaded(file(p)), v[k], p);
  // the backdrop: one of the zone's two Backfiles, then backprep's three turned copies, as the game prepared it
  const back = [`${zoneDir}/BACKFILE`, `${zoneDir}/Neurons/BACKFILE`].map((p) => loaded(file(p))).find((b) => b.every((x, i) => x === cpu.m8[v.backadr + i]));
  if (!back) throw new Error('backadr: neither Backfile of the zone');
  {
  const tmp = makeState(FastSpr);
  tmp.ram.u8.set(back, v.backadr);
  tmp.v.backadr = v.backadr;
  R.backprep(tmp);
  same(tmp.ram.u8.subarray(v.backadr, v.backadr + 4 * 1536), v.backadr, 'backprep (on loading)');
  backCache.add(backKey);
  }
  }
  // the strings of the messages on screen
  for (let e = 0; e < K.textno; e++) {
    const t = VARS + K.texttabofs + e * K.textlen;
    if (g.ram.ldr(t) === 0) continue;
    let p = g.ram.ldr(t + 20);
    if (p < code || p >= VARS) throw new Error(`text ${e}: string at &${p.toString(16)}, outside the code`);
    do g.ram.u8[p] = cpu.m8[p]; while (cpu.m8[p++] !== 0);
  }
  // FastSpr as the game left it
  const ws = cpu.read32(vars + ctx.layout.v('fspvars')) | 0;
  const f = g.fsp;
  f.screen = (cpu.read32(ws + 0x14) | 0) - SCREEN;
  f.lx = cpu.read32(ws + 28) | 0; f.ly = cpu.read32(ws + 32) | 0; f.hx = cpu.read32(ws + 36) | 0; f.hy = cpu.read32(ws + 40) | 0;
  const area = cpu.read32(ws + 24) | 0;
  f.area = g.banks.get(area) ?? (early && area ? { name: `&${area.toString(16)}` } : null); // early: banks not decoded
  g.display = m.displayBank;
  return g;
}

// every difference between the engine's state and the machine's: the vars block by name, the storearea by offset,
// the screens by bank and position, FastSpr, the bank on show
export function diffState(ctx, g, { limit = 12 } = {}) {
  const { machine: m } = ctx, cpu = m.cpu;
  const out = [];
  const bytes = (a, b, at, name) => {
    let n = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (n++ < limit) out.push(name(i, at + i)); }
    if (n > limit) out.push(`... ${n - limit} more bytes`);
    return n;
  };
  const hex = (x) => `&${(x >>> 0).toString(16)}`;
  bytes(g.ram.u8.subarray(VARS, VARS + VARSLEN), cpu.m8.subarray(VARS, VARS + VARSLEN), VARS,
    (i, a) => `${nameOfVarsByte(i)} (${hex(a)}): JS ${g.ram.u8[a]}, original ${cpu.m8[a]}`);
  bytes(g.ram.u8.subarray(STORE, STORE + STORELEN), cpu.m8.subarray(STORE, STORE + STORELEN), STORE,
    (i, a) => `storearea+${hex(i)}: JS ${g.ram.u8[a]}, original ${cpu.m8[a]}`);
  let px = 0, first = -1;
  const scr = cpu.m8.subarray(SCREEN, SCREEN + 2 * BANK_BYTES);
  for (let i = 0; i < g.mem.length; i++) if (g.mem[i] !== scr[i]) { px++; if (first < 0) first = i; }
  if (px) out.push(`screen: ${px} bytes differ, first at bank ${first >= BANK_BYTES ? 2 : 1} (${(first % BANK_BYTES) % 320}, ${Math.floor((first % BANK_BYTES) / 320)})`);
  const arm = readFsp(ctx, g), f = g.fsp;
  const jf = { area: f.area ? f.area.name : null, lx: f.lx, ly: f.ly, hx: f.hx, hy: f.hy, screen: f.screen };
  for (const k of Object.keys(jf)) if (jf[k] !== arm[k]) out.push(`FastSpr ${k}: JS ${jf[k]}, original ${arm[k]}`);
  if (g.display !== m.displayBank) out.push(`displayed bank: JS ${g.display}, original ${m.displayBank}`);
  return out;
}

// the names of the vars-block items that differ between two copies of it (what a routine changed)
export function varsChanged(before, after) {
  const s = new Set();
  for (let i = 0; i < before.length; i++) if (before[i] !== after[i]) s.add(nameOfVarsByte(i).replace(/\+\d+$/, ''));
  return [...s];
}
