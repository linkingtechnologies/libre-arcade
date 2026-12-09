// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M2 rendering parity: each drawing routine of the JS engine against the same routine of the shipped GameCode, on the
// same state. The M2b oracle plays a scenario; at chosen frames the whole machine is saved, the D2 routine is called
// as ARM code (with the real FastSpr and Blitz modules), its effect is read back and the machine restored; the JS
// routine runs on a state built from the saved machine, with sprite banks, backdrop and pictures decoded by the JS
// engine from public/data/ (each checked against what the game had in memory). Both screen banks, FastSpr's clip and
// sprite area and the routine's variables must come out equal.
//
//   node tools/m2/parity.mjs [outfile]   (default evidence/m2/render-parity.json)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runOracle, parseScenario } from '../m2b/oracle.mjs';
import { alignScenario } from '../m2b/align-scenario.mjs';
import { K } from '../../public/src/engine/d2.js';
import { A, VARS, VARSLEN, SCREEN, BANK_BYTES } from '../../public/src/engine/ram.js';
import * as R from '../../public/src/engine/render.js';
import * as H from '../../public/src/engine/hud.js';
import * as T from '../../public/src/engine/text.js';
import { ROOT, save, restore, stateFromMachine, diffState, varsChanged } from './state.mjs';

export { ROOT };

// the routines compared: D2 label, JS function
export const ROUTINES = [
  ['setfullclip', R.setfullclip], ['writeclip', R.writeclip], ['releaseclip', R.releaseclip],
  ['backdrop', R.backdrop], ['mazeplot', R.mazeplot], ['copyscreen', R.copyscreen],
  ['showchatscreen', R.showchatscreen], ['showchatscores', R.showchatscores], ['showgamescreen', R.showgamescreen],
  ['showlives', R.showlives], ['switchbank', R.switchbank], ['switchfspbank', R.switchfspbank], ['backprep', R.backprep],
  ['scorewipe', H.scorewipe], ['scorewiperead', H.scorewiperead], ['showscore', H.showscore], ['showstrength', H.showstrength],
  ['texthandler', T.texthandler],
];

export function parityAtFrame(ctx, zoneDir, routines = ROUTINES) {
  const { machine: m, code, layout: L } = ctx;
  const cpu = m.cpu;
  const snap = save(m);
  const g0 = stateFromMachine(ctx, zoneDir); // also checks the loaded files against public/data
  const v = g0.v;
  const activeTexts = Array.from({ length: K.textno }, (_, e) => g0.ram.ldr(VARS + K.texttabofs + e * K.textlen)).filter((x) => x !== 0).length;

  // states the scenarios do not reach on their own, set in both machines before the call: tiles of every animated
  // class in view (mazeplot's random site), the strength bar at every column phase with and without lager, scores with
  // leading zeros, all lives digits, text at several frameinc values
  const boardA = v.boardadr, bw = g0.ram.ldr(boardA + 4), bh = g0.ram.ldr(boardA + 8);
  const tiles = g0.ram.u8.subarray(boardA + 32, boardA + 32 + bw * bh);
  const at = (test) => { const k = tiles.findIndex(test); return k < 0 ? null : { xpos: ((k % bw) * 16 + 8) << 8, ypos: (Math.floor(k / bw) * 16 + 8) << 8 }; };
  const places = [at((t) => t === K.gaslowlim || t === K.gashighlim), at((t) => t > K.gashighlim && t <= K.animhighlim),
    at((t) => t >= K.crumblelowlim && t <= K.crumblestandhighlim), at((t) => (t & ~7) === K.neuronlowlim),
    at((t) => t > K.weaplowlim && t <= K.weaplowlim + 6), { xpos: 3 << 8, ypos: 2 << 8 }, { xpos: -(40 << 8), ypos: -(30 << 8) },
    { xpos: (bw * 16 - 2) << 8, ypos: (bh * 16 - 2) << 8 }].filter(Boolean);
  const variants = (label) => {
    const list = [{ name: 'as played' }];
    if (label === 'mazeplot' || label === 'backdrop') for (const p of places) list.push({ name: `at ${p.xpos >> 8},${p.ypos >> 8}`, vars: p });
    if (label === 'mazeplot') { // the shipped boards hold no tile 54-63 (they appear in play, as fuel-air gas): put all ten in view
      const r = (v.ypos >> 12) | 0, c = (v.xpos >> 12) | 0, set = [];
      for (let k = 0; k < 10; k++) for (const dr of [-2, 1]) { const rr = r + dr, cc = c - 5 + k; if (rr >= 0 && cc >= 0 && cc < bw) set.push([rr * bw + cc, K.animlowlim + k]); }
      list.push({ name: 'tiles 54-63 in view', board: set });
    }
    if (label === 'showstrength') {
      for (const st of [-256, 0, 1 << 8, 2 << 8, 3 << 8, 4 << 8, 7 << 8, (50 << 8) + 77, 104 << 8, 105 << 8, 108 << 8, 200 << 8]) {
        list.push({ name: `strength ${st}`, vars: { plstrength: st, laststrengthframe: v.framectr - 1 } });
        list.push({ name: `strength ${st}, lager`, vars: { plstrength: st, laststrength: st - 300, lagerctr: 3, laststrengthframe: v.framectr - 5, frameinc: 2 } });
      }
    }
    if (label === 'showscore') for (const sc of [[0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 1, 2, 3, 4, 5, 6], [0, 7, 8, 9, 10, 0, 1, 2], [1, 2, 3, 4, 5, 6, 7, 8], [10, 11, 255, 0, 3, 0, 9, 10]]) list.push({ name: `score ${sc.join('')}`, plscore: sc });
    if (label === 'showlives' || label === 'showgamescreen') for (const n of [0, 1, 5, 8, 9, 255]) list.push({ name: `lives ${n}`, vars: { lives: n } });
    if (['setfullclip', 'writeclip', 'releaseclip', 'showscore', 'showlives', 'mazeplot'].includes(label)) list.push({ name: 'other clip', vars: { cliplx: 3, cliply: 50, cliphx: 101, cliphy: 77 } });
    if (label === 'texthandler') for (const f of [0, 1, 3, 6]) list.push({ name: `frameinc ${f}`, vars: { frameinc: f } });
    return list;
  };
  const poisonScreen = (mem, at0) => { let x = 0x1234567; for (let i = 0; i < 2 * BANK_BYTES; i++) { x = (Math.imul(x, 1103515245) + 12345) | 0; mem[at0 + i] = x >>> 24; } };
  // a variant, applied to the machine (through the same named variables, so at the same addresses) or to the engine
  const apply = (variant, gv, w8) => {
    for (const [k, x] of Object.entries(variant.vars ?? {})) gv[k] = x;
    if (variant.plscore) variant.plscore.forEach((x, i) => w8(A.plscore + i, x));
    for (const [k, t] of variant.board ?? []) w8(boardA + 32 + k, t);
  };
  const machineVars = (() => { // g.v's names over the machine's memory
    const o = {};
    for (const k of Object.keys(v)) {
      const a = A[k], byte = a - VARS < 64;
      Object.defineProperty(o, k, { set: (x) => { if (byte) cpu.write8(a, x); else cpu.write32(a, x); } });
    }
    return o;
  })();

  const results = [];
  for (const [label, fn] of routines) for (const variant of variants(label)) for (const poison of [false, true]) {
    // ----- the original -----
    restore(m, snap);
    apply(variant, machineVars, (a, x) => cpu.write8(a, x));
    if (poison) poisonScreen(cpu.m8, SCREEN);
    const before = cpu.m8.slice(SCREEN, SCREEN + 2 * BANK_BYTES);
    const varsBefore = cpu.m8.slice(VARS, VARS + VARSLEN);
    const g = stateFromMachine(ctx, zoneDir); // the engine's copy of the same state
    const err = m.callArm(code + L.labels[label], { 12: VARS });
    let changed = 0;
    for (let i = 0; i < before.length; i++) if (cpu.m8[SCREEN + i] !== before[i]) changed++;
    const vc = varsChanged(varsBefore, cpu.m8.subarray(VARS, VARS + VARSLEN));
    // ----- the JS engine -----
    fn(g);
    const diffs = diffState(ctx, g);
    results.push({ label, variant: variant.name, poison, error: err ? cpu.readString(err + 4) : null, screenBytesChanged: changed, varsChanged: vc, diffs });
  }
  restore(m, snap);
  return { activeTexts, lagerctr: v.lagerctr, boardWidth: bw, results };
}

// the M0 scenarios, aligned to their SDL runs as in M2b, with the frames at which every routine is compared (play
// starts at frame 159-161, evidence/m2b/*/trace.tsv)
export const SCENARIOS = [
  { id: 'tour-ego', scenario: 'tour-ego.txt', maxMs: 30000, zoneDir: '!Ego', frames: [165, 200, 300, 450, 600, 750, 900, 1050, 1200] },
  { id: 'psyche', scenario: 'zone-start.txt', maxMs: 20000, zone: 2, zoneDir: '!Psyche', frames: [165, 300, 500, 700] },
  { id: 'id', scenario: 'zone-start.txt', maxMs: 20000, zone: 3, idpermit: true, zoneDir: '!Id', frames: [165, 300, 500, 700] },
];

export function runParity(sc, routines = ROUTINES) {
  const sdl = readFileSync(join(ROOT, 'evidence/m0/sdl-0.3.2/traces', `${sc.id}.tsv`), 'utf8');
  const script = parseScenario(alignScenario(readFileSync(join(ROOT, 'tools/m0/oracle/scenarios', sc.scenario), 'utf8'), sdl));
  const want = new Set(sc.frames);
  const out = [];
  const run = runOracle({ script, maxMs: sc.maxMs, zone: sc.zone, idpermit: sc.idpermit,
    onFrame: (ctx) => {
      if (!want.has(ctx.flips)) return;
      const framectr = ctx.machine.cpu.read32(ctx.vars + ctx.layout.v('framectr')) | 0;
      out.push({ frame: ctx.flips, framectr, ...parityAtFrame(ctx, sc.zoneDir, routines) });
    } });
  if (run.error) throw run.error;
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const outFile = process.argv[2] ?? join(ROOT, 'evidence/m2/render-parity.json');
  const all = {};
  let bad = 0, total = 0;
  for (const sc of SCENARIOS) {
    const t0 = Date.now();
    const res = runParity(sc);
    all[sc.id] = res;
    for (const f of res) for (const r of f.results) { total++; if (r.diffs.length || r.error) { bad++; console.log(sc.id, 'frame', f.frame, r.label, r.variant, r.poison ? 'poisoned' : '', r.error ?? '', r.diffs.join('; ')); } }
    console.log(`${sc.id}: ${res.length} frames, ${Date.now() - t0} ms`);
  }
  mkdirSync(dirname(outFile), { recursive: true });
  // per routine: comparisons, screen bytes the original changed over all of them, variables it changed
  const per = {};
  for (const res of Object.values(all)) for (const f of res) for (const r of f.results) {
    const q = (per[r.label] ??= { comparisons: 0, screenBytesChanged: 0, varsChanged: new Set() });
    q.comparisons++; q.screenBytesChanged += r.screenBytesChanged; r.varsChanged.forEach((x) => q.varsChanged.add(x));
  }
  // one line per frame, one compact entry per comparison: [routine, variant, poisoned, screen bytes the original
  // changed, variables it changed, differences]
  const lines = [];
  for (const [id, res] of Object.entries(all)) for (const f of res) {
    lines.push(JSON.stringify({ run: id, frame: f.frame, framectr: f.framectr, activeTexts: f.activeTexts,
      results: f.results.map((r) => [r.label, r.variant, r.poison, r.screenBytesChanged, r.varsChanged.join(' '), r.error ? [r.error, ...r.diffs] : r.diffs]) }));
  }
  const perText = Object.entries(per).map(([k, q]) => `  ${JSON.stringify(k)}: ${JSON.stringify({ ...q, varsChanged: [...q.varsChanged] })}`).join(',\n');
  writeFileSync(outFile, `{"generated": "tools/m2/parity.mjs", "comparisons": ${total}, "differing": ${bad},\n "perRoutine": {\n${perText}\n },\n "frames": [\n${lines.join(',\n')}\n]}\n`);
  console.log(`${total} comparisons, ${bad} differing`);
  for (const [k, q] of Object.entries(per)) console.log(k.padEnd(16), String(q.comparisons).padStart(4), 'comparisons; screen bytes changed by the original:', String(q.screenBytesChanged).padStart(9), ' vars:', [...q.varsChanged].join(' '));
}
