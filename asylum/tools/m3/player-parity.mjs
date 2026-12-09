// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M3 player parity: the JS engine's player routines against the shipped GameCode's, at the moments the game itself
// calls them. The M2b oracle plays a scenario; a hook on each compared routine's entry stops the machine there, with
// the game's own registers and memory. The routine then runs twice from that state: as ARM code on the machine (to its
// return), and as JS on the engine's copy of the state (tools/m2/state.mjs). The whole vars block, the storearea, both
// screen banks, and the registers R0-R11 it returns (and the V flag, where the routine returns one) must come out
// equal. Then the machine is put back as it was and the game goes on.
//
// The hooks also record which instructions of each routine the original executed in these runs (coverage).
//
//   node tools/m3/player-parity.mjs [outfile]   (default evidence/m3/player-parity.json)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runOracle, parseScenario, d2Layout } from '../m2b/oracle.mjs';
import { alignScenario } from '../m2b/align-scenario.mjs';
import { V, Z } from '../m2b/arm2.mjs';
import { ROOT, save, restore, stateFromMachine, diffState } from '../m2/state.mjs';
import { VARS } from '../../public/src/engine/ram.js';
import { K, VARS as VARDEFS, CODE_DATA } from '../../public/src/engine/d2.js';
import * as BO from '../../public/src/engine/bonus.js';
import * as H from '../../public/src/engine/hud.js';
import * as RE from '../../public/src/engine/render.js';
import * as P from '../../public/src/engine/player.js';
import * as B from '../../public/src/engine/board.js';
import * as I from '../../public/src/engine/input.js';
import * as C from '../../public/src/engine/collision.js';
import * as PL from '../../public/src/engine/platforms.js';
import * as G from '../../public/src/engine/game.js';
import * as W from '../../public/src/engine/wakeup.js';
import * as O from '../../public/src/engine/objects.js';
import * as PR from '../../public/src/engine/projectiles.js';
import * as BU from '../../public/src/engine/bullets.js';
import * as S from '../../public/src/engine/sound.js';
import * as E from '../../public/src/engine/explosions.js';
import * as T from '../../public/src/engine/text.js';

// D2 label, JS function (null: its instructions are counted for coverage, but it is compared through its callers),
// options: v, the routine returns the V flag; regs: false, R0-R11 are not compared on return (the routine ends after a
// FastSpr call, whose registers are the module's own)
// direct: no scenario reaches the routine (the cheat zone-skip calls it), so it is compared at every 10th plmove, on that state
const DIRECT = { direct: true };
const V_ = { v: true }, NOREGS = { regs: false }, EARLY = { early: true }; // early: called as the game starts, before play
export const ROUTINES = [
  ['plmove', P.plmove], ['keyread', I.keyread], ['windcheck', P.windcheck], ['seeifwind', P.seeifwind],
  ['colcheck', C.colcheck], ['alheadcheck', C.alheadcheck], ['headonroof', PL.headonroof], ['platfire', PL.platfire],
  ['platsurefire', PL.platsurefire], ['bcheck', P.bcheck], ['fallinggap', P.fallinggap], ['noleft', P.noleft],
  ['noright', P.noright], ['nodown', P.nodown], ['nodownifplat', P.nodownifplat], ['noup', P.noup],
  ['translate', B.translate], ['backtranslate', B.backtranslate], ['deletepoint', B.deletepoint], ['dodeletepoint', B.dodeletepoint],
  ['restartplayer', G.restartplayer], ['screenwakeup', W.screenwakeup], ['dowakeup', W.dowakeup],
  ['crumblecheck', P.crumblecheck], ['telep', P.telep], ['plattoobj', P.plattoobj], ['plattoobjins', P.plattoobjins],
  ['playerfire', P.playerfire], ['getarms', P.getarms, DIRECT], ['getrocket', P.getrocket, DIRECT], ['getmpmg', P.getmpmg, DIRECT],
  ['makeobj', O.makeobj, V_], ['softmakeobj', O.softmakeobj, V_], ['makeproj', PR.makeproj, V_], ['makebul', BU.makebul, V_],
  ['bidforsound', S.bidforsound], ['bidforsoundforce', S.bidforsoundforce],
  ['explogo', E.explogo], ['explogoquiet', E.explogoquiet], ['explogonopyro', E.explogonopyro], ['explogonopyroquiet', E.explogonopyroquiet],
  ['explocreate', E.explocreate], ['explocreatequiet', E.explocreatequiet], ['embercreate', E.embercreate], ['atomexplogo', E.atomexplogo],
  ['message', T.message], ['deathmessage', T.deathmessage],
  ['bonuscheck', BO.bonuscheck], ['deadbonuslim', null], ['bonuslim', null], ['addbonus', null], ['sortbonus', null],
  ['bonusstrength', null], ['bonusnumb', null], ['bonus1', null],
  ['weaponcheck', P.weaponcheck], ['plbombcheck', B.plbombcheck], ['bombcheck', B.bombcheck], ['atombomb', B.atombomb],
  ['procatom', null], ['normalbomb', B.normalbomb], ['shoottarget', B.shoottarget], ['elecdestroy', B.elecdestroy],
  ['eleccheck', null], ['elecdelete', null], ['deletetwin', B.deletetwin],
  ['seeifdead', P.seeifdead], ['scoreadd', H.scoreadd], ['prepstrength', RE.prepstrength],
  ['playerplot', P.playerplot, NOREGS], ['dotelep', null], ['seestars', P.seestars, NOREGS],
  // the start of a game (G.setup and what it calls; compared at the moment the game calls them)
  ['wipetexttab', G.wipetexttab, EARLY], ['wipesoundtab', G.wipesoundtab, EARLY], ['initprojtab', G.initprojtab, EARLY],
  ['initbultab', G.initbultab, EARLY], ['initweapon', G.initweapon, EARLY], ['prepfueltab', G.prepfueltab, EARLY],
  ['scorezero', G.scorezero, EARLY], ['wipealtab', G.wipealtab, EARLY], ['boardreg', G.boardreg, EARLY],
  ['initrockettab', G.initrockettab, EARLY], ['addtabinit', G.addtabinit, EARLY], ['getstrengthtab', G.getstrengthtab, EARLY],
  ['getvars', G.getvars, EARLY], ['setup', G.setup, { early: true, regs: false }], ['switchcolch', G.switchcolch, EARLY], ['findplayer', G.findplayer, EARLY],
  ['startmessage', T.startmessage, EARLY],
];

// the message tables of CODE_DATA: records of five words and a string ended by 0, padded to a word (D2:4815-4845, message
// steps over the 0 and rounds up, and nothing reads the padding); weapmestab starts with sixteen offsets. The game's
// padding holds what the assembler left in its buffer, D2's assembles zeros: the bytes after each terminator are not
// compared (they are listed, codePadding)
const MESSAGES = { completemes: 3, completedgamemes: 1, nostickmes: 1, startmess: 1, deathmess: 2, reincarnatemes: 2, bonus1mes: 1,
  bonus2mes: 1, bonus3mes: 1, bonus5mes: 1, bonus10mes: 1, weapmestab: 16,
  // the menus' (M5)
  escapemes: 6, optionsmes: 6, getzonemes: 6, idnowaymes: 3, choosecontrolmes: 3, keyleftmes: 1, keyrightmes: 1, keyupmes: 1, keydownmes: 1,
  keyfiremes: 1, choosestickmes: 3, choosestickmes2: 6, tunegamemes: 4, tunesoundmes: 10, tunevolumemes: 7, tunespeedmes: 7, preludemes: 3,
  preludemes2: 11, highscorepress: 1, hstmes: 1 };
function paddingOf(label, bytes) {
  const pad = new Set();
  if (!(label in MESSAGES)) return pad;
  let p = label === 'weapmestab' ? 64 : 0;
  for (let k = 0; k < MESSAGES[label]; k++) {
    let q = p + 20; // the five header words, then the text (a text of fewer than four characters ends before +24)
    while (bytes[q++] !== 0);
    const next = (q + 3) & ~3;
    for (let i = q; i < next; i++) pad.add(i);
    p = next;
  }
  return pad;
}

// each routine's instructions: from its offset to the next routine's (evidence/m1/d2-index.json)
function routineRanges() {
  const idx = JSON.parse(readFileSync(join(ROOT, 'evidence/m1/d2-index.json'), 'utf8'));
  const list = (idx.routines ?? idx).map((r) => ({ name: r.name, at: parseInt(r.offset, 16), labels: r.labels })).sort((a, b) => a.at - b.at);
  const out = new Map();
  list.forEach((r, i) => out.set(r.name, { at: r.at, end: i + 1 < list.length ? list[i + 1].at : r.at + 4, labels: r.labels }));
  return out;
}

export const SCENARIOS = [
  { id: 'physics-ego', scenario: 'physics-ego.txt', maxMs: 40000, zoneDir: '!Ego' },
  { id: 'tour-ego', scenario: 'tour-ego.txt', maxMs: 30000, zoneDir: '!Ego' },
  { id: 'psyche', scenario: 'zone-start.txt', maxMs: 20000, zone: 2, zoneDir: '!Psyche' },
  { id: 'id', scenario: 'zone-start.txt', maxMs: 20000, zone: 3, idpermit: true, zoneDir: '!Id' },
];

// runs one scenario; for each routine compares up to `limit` calls (all of plmove's), plus `variants` hooks: called
// with the state at a plmove entry, they may change it (in the machine, through cpu) to reach other paths, and the
// comparison is repeated on the changed state
export function runPlayerParity(sc, { limit = 400, routines = ROUTINES, variants = [] } = {}) {
  const sdl = readFileSync(join(ROOT, 'evidence/m0/sdl-0.3.2/traces', `${sc.id}.tsv`), 'utf8');
  const script = parseScenario(alignScenario(readFileSync(join(ROOT, 'tools/m0/oracle/scenarios', sc.scenario), 'utf8'), sdl));
  const ranges = routineRanges();
  const labels = d2Layout().labels;
  const stats = new Map(routines.map(([n]) => [n, { calls: 0, compared: 0, differing: 0, first: [], executed: new Set() }]));
  const variantStats = new Map(variants.map((x) => [x.name, { compared: 0, differing: 0, first: [] }]));
  // routines are compared once the game is in play (plmove has run): before that, the title and the loader call some
  // of them (translate, message) with the zone not yet loaded
  let installed = false, busy = false, frameCtx = null, inPlay = false;
  const codeInputs = new Set(), codeDataDiffs = [], codePadding = [];
  const install = (ctx) => {
    const { machine: m, code } = ctx, cpu = m.cpu;
    // coverage: every instruction of the compared routines, while a comparison runs the original
    const cover = new Map();
    for (const [name] of routines) {
      const r = ranges.get(name);
      if (r) for (let a = r.at; a < r.end; a += 4) cover.set(code + a, name);
    }
    // the code-area tables the engine holds are the game's own bytes (checked once, at the first frame, before any is
    // rewritten); the comparisons copy them as they are then (state.mjs)
    for (const [label, [off, bytes]] of Object.entries(CODE_DATA)) {
      const pad = paddingOf(label, bytes);
      for (let i = 0; i < bytes.length; i++) {
        if (bytes[i] === cpu.m8[code + off + i]) continue;
        (pad.has(i) ? codePadding : codeDataDiffs).push(`${label}+${i}`);
      }
    }
    let recording = false;
    const coverHook = (c) => { if (recording) stats.get(cover.get(c.cur)).executed.add(c.cur - code); };
    for (const a of cover.keys()) cpu.hooks.set(a, coverHook);
    const compare = (name, fn, opts, onState) => {
      const snap = save(m);
      const polls = m.polls, pollLimit = m.pollLimit, keys = m.keys.slice();
      m.pollLimit = Infinity; // keyread's key scans must not deliver a vsync inside the comparison
      try {
        const vtag = onState?.(cpu); // a variant may return a note of what it set up
        if (process.env.PPDEBUG) console.log("compare", name, "frame", frameCtx?.flips);
        const g = stateFromMachine(ctx, sc.zoneDir, { early: opts.early });
        g.io = { inkey: (n) => m.keys[n ^ 0xff] === 1, joystick: () => null };
        for (let i = 0; i < 12; i++) g.r[i] = cpu.r[i];
        // a message record in the code that the engine does not hold yet (its caller is not transcribed): the record
        // and its string are the routine's input, copied from the machine and noted (codeInputs)
        if (name === 'message' && cpu.r[0] >= code && cpu.r[0] < VARS) {
          let a = cpu.r[0], copied = false;
          const end = a + 24;
          for (; a < end || cpu.m8[a - 1] !== 0; a++) { if (g.ram.u8[a] !== cpu.m8[a]) copied = true; g.ram.u8[a] = cpu.m8[a]; }
          if (copied) codeInputs.add(cpu.r[0] - code);
        }
        const regs = cpu.r.slice(0, 12);
        const tag = opts.info?.(cpu); // what the routine was called on, for the first differences
        recording = true;
        m.callArm(code + labels[name], Object.fromEntries(regs.map((x, i) => [i, x])), true);
        recording = false;
        const armV = (cpu.flags & V) !== 0;
        const jsV = fn(g);
        const diffs = diffState(ctx, g);
        if (opts.regs !== false) for (let i = 0; i < 12; i++) if ((g.r[i] | 0) !== (cpu.r[i] | 0)) diffs.push(`R${i}: JS ${g.r[i]}, original ${cpu.r[i] | 0}`);
        if (opts.v && Boolean(jsV) !== armV) diffs.push(`V: JS ${Boolean(jsV)}, original ${armV}`);
        // z: the routine returns a yes in the Z flag, clear for yes (NE), as plcolcheck and bulcolcheck do
        if (opts.z && Boolean(jsV) !== ((cpu.flags & Z) === 0)) diffs.push(`Z: JS ${Boolean(jsV)}, original ${(cpu.flags & Z) === 0}`);
        if (tag && diffs.length) diffs.unshift(tag);
        if (vtag && diffs.length) diffs.unshift(vtag);
        return diffs;
      } finally {
        recording = false;
        restore(m, snap);
        m.polls = polls; m.pollLimit = pollLimit; m.keys.set(keys);
      }
    };
    // the routines no scenario reaches are compared on the state at every 10th plmove
    const runDirect = () => {
      for (const [dn, dfn, dopts = {}] of routines) {
        if (!dopts.direct) continue;
        const ds = stats.get(dn);
        ds.calls++; ds.compared++;
        const dd = compare(dn, dfn, dopts);
        if (dd.length) { ds.differing++; if (ds.first.length < 3) ds.first.push({ frame: frameCtx?.flips, diffs: dd }); }
      }
    };
    // a variant compares the routine it hooks, or the one it names (run), whose inputs it sets in the machine's registers
    const runVariants = (name, fn, opts, calls) => {
      for (const x of variants) {
        if ((x.at ?? 'plmove') !== name) continue;
        const vs = variantStats.get(x.name);
        if (calls % (x.every ?? 1) !== 0) continue;
        vs.compared++;
        const k = vs.compared - 1;
        const [tn, tfn, topts = {}] = x.run ? routines.find(([n]) => n === x.run) : [name, fn, opts];
        const dv = compare(tn, tfn, topts, () => x.apply(poke(ctx), k));
        if (dv.length) { vs.differing++; if (vs.first.length < 3) vs.first.push({ frame: frameCtx?.flips, diffs: dv }); }
      }
    };
    // play starts at the first plmove, whether or not plmove itself is compared
    if (!routines.some(([n, f]) => n === 'plmove' && f)) {
      const at = code + labels.plmove, prevPlay = cpu.hooks.get(at);
      let calls = 0;
      cpu.hooks.set(at, (c) => {
        if (prevPlay) prevPlay(c);
        inPlay = true;
        if (busy || cpu.r[12] !== VARS) return;
        calls++;
        busy = true;
        try { if (calls % 10 === 0) runDirect(); runVariants('plmove', null, {}, calls); } finally { busy = false; }
      });
    }
    for (const [name, fn, opts = {}] of routines) {
      if (!fn) continue;
      const entry = code + labels[name];
      const prev = cpu.hooks.get(entry);
      cpu.hooks.set(entry, (c) => {
        if (prev) prev(c);
        if (name === 'plmove') inPlay = true;
        if (busy || (!inPlay && !opts.early) || cpu.r[12] !== VARS) return;
        if (opts.direct) return; // run from plmove's hook below
        const st = stats.get(name);
        st.calls++;
        if (name !== 'plmove' && st.compared >= (opts.limit ?? limit)) return;
        busy = true;
        try {
          st.compared++;
          const d = compare(name, fn, opts);
          if (d.length) { st.differing++; if (st.first.length < 3) st.first.push({ call: st.calls, frame: frameCtx?.flips, diffs: d }); }
          if (name === 'plmove' && st.calls % 10 === 0) runDirect();
          runVariants(name, fn, opts, st.calls);
        } finally { busy = false; }
      });
    }
  };
  const run = runOracle({ script, maxMs: sc.maxMs, zone: sc.zone, idpermit: sc.idpermit,
    onFrame: (ctx) => { frameCtx = ctx; if (!installed) { installed = true; install(ctx); } } });
  if (run.error) throw run.error;
  const cov = (name) => {
    const r = ranges.get(name), st = stats.get(name);
    return { instructions: r ? (r.end - r.at) / 4 : 0, executed: st.executed.size };
  };
  return {
    routines: Object.fromEntries([...stats].map(([n, s]) => [n, { calls: s.calls, compared: s.compared, differing: s.differing, ...cov(n), executedAt: [...s.executed].sort((a, b) => a - b), first: s.first }])),
    variants: Object.fromEntries(variantStats),
    codeDataDiffs, codePadding,
    codeInputs: [...codeInputs].sort((a, b) => a - b).map((x) => `&${x.toString(16)}`),
  };
}

// ----- variants: the state at plmove's entry changed to reach the paths the recorded games do not -----

// the machine's variables and board, by name, for the variants
export function poke(ctx) {
  const { machine: m } = ctx, cpu = m.cpu;
  const def = (n) => { const d = VARDEFS[n]; if (!d) throw new Error(n); return [VARS + d[0], d[1]]; };
  const get = (n) => { const [a, w] = def(n); return w === 1 ? cpu.read8(a) : cpu.read32(a) | 0; };
  const set = (n, x) => { const [a, w] = def(n); if (w === 1) cpu.write8(a, x); else cpu.write32(a, x); };
  const board = get('boardadr'), w = cpu.read32(board + 4), h = cpu.read32(board + 8);
  const tile = (x, y) => board + K.boardhdrlen + (x >> 12) + (y >> 12) * w;
  const inBoard = (a) => a >= board + K.boardhdrlen && a < board + K.boardhdrlen + w * h;
  const put = (a, t) => { if (inBoard(a)) cpu.write8(a, t); };
  const hold = (keyVar, press, count) => { m.keys[get(keyVar) ^ 0xff] = 1; if (press) set(press, count); };
  const x = get('xpos'), y = get('ypos');
  // where plmove will look this frame, if the player does not move far: the feet (pladr7) and over the head (pladr1)
  const feet = tile(x, y + (1 << 8)) + w, head = tile(x, y - (6 << 8));
  return { m, cpu, code: ctx.code, get, set, w, h, board, tile, put, hold, x, y, feet, head };
}

export const pick = (list, k) => list[k % list.length];
export const VARIANTS = [
  { name: 'wind', every: 3, apply: (p, k) => {
    p.set('windctr', pick([1 << 10, 1, 64, 65, 3], k));
    if (k % 7 === 6) p.set('pladr1', 0);
    else for (let i = 0; i < 4; i++) p.put(p.get(`pladr${i + 1}`), pick([2, 3, 12, 13, 0, 5], k + i));
    if (k % 5 === 4) p.hold('downkey', 'downpress', 40);
  } },
  { name: 'jump', every: 3, apply: (p, k) => {
    p.set('falling', pick([0, 0xff, 1], k));
    p.hold('upkey', 'uppress', pick([0, 5], k >> 1));
    if (k % 3 === 0) p.hold('downkey', 'downpress', pick([50, 3, 255], k >> 2));
  } },
  { name: 'teleport', every: 3, apply: (p, k) => {
    const t = K.teleplowlim + 2 * (k % 4);
    p.set('hvec', 0); p.set('vvec', 0); p.set('falling', 0);
    p.put(p.feet, t); p.put(p.feet + 1, 50);
    const dir = (t & 2) ? 1 : -1;
    if (k % 3 === 0) p.put(p.feet + dir * (37 + k % 50), t ^ 2);
    if (k % 3 === 2) p.put(p.feet - dir * 9, t ^ 2);
    p.set('telepctr', k % 6 === 5 ? 3 : 0);
    if (k % 5 !== 4) p.hold('downkey', 'downpress', pick([20, 15, 100], k >> 1));
    if (k % 4 === 3) { p.hold('leftkey', 'leftpress', 70); p.hold('rightkey', 'rightpress', pick([70, 10], k >> 2)); p.hold('firekey', 'fire', pick([10, 0, 200], k >> 3)); }
  } },
  { name: 'platform-feet', every: 3, apply: (p, k) => {
    const j = k % 8, t = K.platlowlim + 2 * j;
    p.set('falling', pick([0, 0xff, 3, 10], k >> 3));
    p.set('vvec', pick([0, 600, -300], k));
    if (k % 5 === 4) { p.put(p.feet, 0); p.put(p.feet + 1, t + 1); } else { p.put(p.feet, t); p.put(p.feet + 1, t + 1); }
    if (k % 7 === 6) p.put(p.feet, t + 1);
    p.set('hiddenplatctr', pick([0, 49, 60, 10], k >> 2));
  } },
  { name: 'platform-head', every: 3, apply: (p, k) => {
    const t = K.platlowlim + 2 * (k % 8);
    p.put(p.head - p.w + (k & 1), t);
    p.put(p.head - p.w + (k & 1) + 1, t + 1);
    p.set('vvec', pick([-800, 0, 300], k >> 3));
  } },
  { name: 'extender', every: 3, apply: (p, k) => {
    p.set('extending', pick([0, 0, 20], k >> 2));
    if (k % 2 === 0) { p.put(p.feet, K.extendno + 1); p.put(p.feet + 1, pick([0, 5], k >> 1)); } else { p.put(p.feet + 1, K.extendno + 2); p.put(p.feet, pick([0, 5], k >> 1)); }
  } },
  { name: 'shutdown', every: 5, apply: (p, k) => {
    if (k % 2 === 0) p.put(p.feet, K.shutdownno);
    else p.set('shutdownctr', pick([1, 148, 149, 150, 151, 200], k >> 1));
    if (k % 3 === 0) p.set('neuronctr', pick([7, 0], k >> 2));
  } },
  { name: 'crumble', every: 3, apply: (p, k) => {
    p.put(p.feet, K.crumblestandlowlim + k % 8); p.put(p.feet + 1, K.crumblestandlowlim + (k + 3) % 8);
    p.set('falling', pick([8, 7, 20, 0xfe], k));
    p.set('vvec', pick([512, 511, 1024, -600, 3000], k >> 1));
  } },
  { name: 'bounds', every: 7, apply: (p, k) => {
    const c = k % 6;
    // the limits plmove tests after the move (xlowlim, xposmax, ylowlim, yposmax), crossed or just not
    if (c === 0) p.set('xpos', pick([-300, 1], k >> 3)); else if (c === 1) p.set('xpos', p.get('xposmax') + pick([300, -1], k >> 3));
    else if (c === 2) p.set('ypos', K.ylowlim + pick([-300, 1], k >> 3)); else if (c === 3) p.set('ypos', p.get('yposmax') + pick([300, -1], k >> 3));
    else if (c === 4) { p.set('xpos', 1 << 8); p.set('hvec', -(15 << 8)); } else { p.set('ypos', p.get('yposmax') - (1 << 8)); p.set('vvec', 15 << 8); }
    p.set('neuronctr', pick([0, 8, 8, 9], k >> 1));
    p.set('mentalzone', pick([1, 3], k >> 2));
  } },
  { name: 'dying', every: 9, apply: (p, k) => {
    p.set('snuffctr', pick([1, 30], k));
    p.hold('upkey', 'uppress', 3); p.hold('leftkey', 'leftpress', 3); p.hold('firekey', 'fire', 3);
  } },
  { name: 'fire', every: 2, apply: (p, k) => {
    p.set('plweapontype', k % 18);
    p.set('plface', (k >> 1) & 1);
    if (k % 3 !== 2) p.hold('firekey', 'fire', pick([1, 9], k >> 3)); else p.set('fire', 0);
    p.set('rocketflag', (k >> 2) & 1);
    p.set('blamctr', pick([0, 1, 222, 223, 128, 0], k >> 1));
    p.set('rocketblamctr', pick([0, 1, 5], k >> 4));
    p.set('firelastframe', p.get('framectr') - pick([20, 0, 4, 12], k >> 2));
    p.set('rocketctr', (k * 7) % K.rockettablen);
    p.set('hvec', pick([0, 700, -900], k >> 5));
  } },
  { name: 'joystick', every: 25, apply: (p) => { p.set('joyno', 1); } },
  // --- at bonuscheck: the four tiles the player covers (pladr1-4, as plmove left them this frame) ---
  { name: 'pickups', at: 'bonuscheck', every: 1, apply: (p, k) => {
    const tiles = [
      K.bonuslow + (k % 20), K.bonushigh + 1 + (k % 4), K.neuronlowlim + (k % 8), K.eleclowlim + (k % 8),
      K.weaplowlim + (k % 16), K.bomblowlim + (k % 16), K.targetlowlim + (k % 16), 0, 7, K.megabonuslim,
    ];
    for (let i = 0; i < 4; i++) p.put(p.get(`pladr${i + 1}`), pick(tiles, (k >> (i + 1)) + i * 3 + k));
    p.set('bonusctr', pick([0, k % 16, 15, 13], k >> 2));
    if (k % 9 === 0) { p.set('snuffctr', pick([5, 0], k >> 4)); p.set('plstrength', pick([100, 0, -50], k >> 3)); }
    if (k % 7 === 3) { // a fence through the tile, across or up and down
      const a = p.get('pladr1') + 2, vert = (k >> 3) & 1;
      for (let i = -3; i <= 3; i++) p.put(a + i * (vert ? p.w : 1), vert ? K.elecvertlowlim + (k % 4) : K.eleclowlim + (k % 4));
    }
  } },
  { name: 'atom-bombs', at: 'bonuscheck', every: 5, apply: (p, k) => {
    // an atom bomb (2x2, parts atomlowlim..+3) under the player, with targets and other atom bombs in its blast
    const a = p.get(`pladr${1 + (k % 4)}`);
    const at = (dx, dy) => a + dx + dy * p.w;
    const part = (x, y, i) => p.put(at(x, y), K.atomlowlim + i);
    const ox = -(k & 1), oy = -((k >> 1) & 1);
    part(ox, oy, 0); part(ox + 1, oy, 1); part(ox, oy + 1, 2); part(ox + 1, oy + 1, 3);
    if (k % 3 !== 0) p.put(at(ox - 1, oy), K.targetlowlim + (k % 16));
    if (k % 3 === 1) { part(ox + 2, oy, 0); part(ox + 3, oy, 1); part(ox + 2, oy + 1, 2); part(ox + 3, oy + 1, 3); }
    if (k % 5 === 2) p.put(at(ox, oy - 1), K.powertarget + (k % 4));
    if (k % 4 === 3) p.set('atombombctr', 0x1f);
  } },
  { name: 'fuel-air', at: 'bonuscheck', every: 7, apply: (p, k) => {
    const a = p.get(`pladr${1 + (k % 4)}`);
    p.put(a, K.fuelairno + (k & 1)); p.put(a + ((k & 1) ? -1 : 1), K.fuelairno + 1 - (k & 1));
    const t = p.get('fueltabread');
    p.cpu.write32(t, pick([0, 1, 1], k >> 1)); p.cpu.write32(t + 4, pick([0, 0, 1], k >> 1)); p.cpu.write32(t + 8, 1);
  } },
  { name: 'weapon-messages', at: 'bonuscheck', every: 11, apply: (p, k) => {
    // a weapon tile, its message shown already or not (weapmestab is the game's, in the code)
    p.put(p.get('pladr1'), K.weaplowlim + (k % 16));
    if (k & 16) p.cpu.write32(p.code + CODE_DATA.weapmestab[0] + 4 * (k % 16), 0);
  } },
  // --- at playerplot, seeifdead, scoreadd ---
  { name: 'plot', at: 'playerplot', every: 1, apply: (p, k) => {
    p.set('telepctr', pick([0, 0, 1, 30, 31, 32, 33, 63, 64], k));
    p.set('frameinc', pick([1, 2, 3], k >> 1));
    p.set('plweapontype', (k >> 2) % 18);
    p.set('plface', (k >> 3) & 1);
    p.set('plfired', (k >> 4) & 1);
    p.set('blamctr', (k * 37) & 0xff);
    p.set('rocketctr', (k * 11) % K.rockettablen);
    p.set('rocketflag', (k >> 5) & 1);
    if (k % 6 === 5) p.set('electrocuting', 1);
    if (k % 7 === 6) p.set('snuffctr', pick([1, 95, 150, 300], k >> 3));
    if (k % 3 === 1) p.set('laststrength', p.get('plstrength') + pick([1, 300, 0x2000], k >> 2));
  } },
  { name: 'death', at: 'seeifdead', every: 3, apply: (p, k) => {
    p.set('plstrength', pick([0, -100, 1, 5000], k));
    p.set('snuffctr', pick([0, 0, 3, -1], k >> 2));
    p.set('lives', pick([0, 2], k >> 1));
  } },
  { name: 'score', at: 'scoreadd', every: 2, apply: (p, k) => {
    p.set('plscoreadd', pick([1, 9, 10, 99999, 123456789, 500, 1000, 0x7fffffff, -5], k));
    if (k % 4 === 3) for (let i = 0; i < 8; i++) p.cpu.write8(VARS + VARDEFS.plscore[0] + i, 9);
  } },
  { name: 'platform-object', every: 2, apply: (p, k) => {
    // a platform's object and box appended to the collision table, under, over or beside the player
    const al = p.get('aladr'), n = p.cpu.read32(al) | 0;
    const obj = al + 4 + (n - 1) * 32;
    const type = K.Platbase + k % 9;
    const lx = p.x - (16 << 8) + pick([0, 0, 0, 20 << 8, -(20 << 8)], k >> 3), hx = lx + (32 << 8);
    let ly, hy;
    const c = (k >> 1) % 3;
    if (c === 0) { ly = p.y + (26 << 8) - (pick([2, 8, 15, 20], k >> 2) << 8); hy = ly + (16 << 8); } // under
    else if (c === 1) { hy = p.y - (8 << 8) + (pick([2, 8, 15, 20], k >> 2) << 8); ly = hy - (16 << 8); } // over
    else { ly = p.y - (4 << 8); hy = ly + (16 << 8); } // beside
    p.cpu.write32(obj, type); p.cpu.write32(obj + 4, lx + (16 << 8)); p.cpu.write32(obj + 8, ly + (32 << 8));
    p.cpu.write32(obj + 12, 0); p.cpu.write32(obj + 16, pick([0, -(3 << 10), 1 << 11, -100, 200], k >> 4));
    const ptr = p.get('colchptr');
    [obj, lx, ly, hx, hy].forEach((x, i) => p.cpu.write32(ptr + 4 * i, x));
    p.set('colchptr', ptr + 20);
    p.set('falling', pick([0, 0xff], k >> 5));
    if (k % 4 === 1) p.set('platsandstr', 0);
  } },
];

// the D2 lines of a routine's words that no comparison executed, over several runs' executedAt (offsets in the code)
export function notExecuted(name, executedAt) {
  const r = routineRanges().get(name), L = d2Layout(), done = new Set(executedAt);
  if (!r) return [];
  const lines = [];
  for (let a = r.at; a < r.end; a += 4) if (!done.has(a)) { const n = L.lineAt[a]; if (n && !lines.includes(n)) lines.push(n); }
  return lines;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const outFile = process.argv[2] ?? join(ROOT, 'evidence/m3/player-parity.json');
  const runs = {};
  for (const sc of SCENARIOS) {
    const t0 = Date.now();
    runs[sc.id] = runPlayerParity(sc, { variants: VARIANTS });
    const bad = Object.entries(runs[sc.id].routines).filter(([, s]) => s.differing);
    console.log(`${sc.id}: ${Date.now() - t0} ms; differing: ${bad.map(([n, s]) => `${n} ${s.differing}/${s.compared}`).join(', ') || 'none'}`);
    for (const [n, s] of bad) console.log(' ', n, JSON.stringify(s.first[0]).slice(0, 600));
    for (const [n, s] of Object.entries(runs[sc.id].variants)) if (s.differing) console.log(`  variant ${n}: ${s.differing}/${s.compared}`, JSON.stringify(s.first[0]).slice(0, 600));
  }
  // per routine over all runs: calls seen, comparisons, differing, and the D2 lines no comparison executed
  const total = {};
  let comparisons = 0, differing = 0;
  for (const [name] of ROUTINES) {
    const t = { calls: 0, compared: 0, differing: 0, instructions: 0, executed: 0, notExecutedLines: [] };
    const at = new Set();
    for (const r of Object.values(runs)) {
      const s = r.routines[name];
      t.calls += s.calls; t.compared += s.compared; t.differing += s.differing; t.instructions = s.instructions;
      s.executedAt.forEach((x) => at.add(x));
    }
    t.executed = at.size;
    t.notExecutedLines = notExecuted(name, [...at]);
    total[name] = t;
    comparisons += t.compared; differing += t.differing;
  }
  const variants = {};
  for (const r of Object.values(runs)) for (const [n, s] of Object.entries(r.variants)) {
    const t = variants[n] ??= { compared: 0, differing: 0 };
    t.compared += s.compared; t.differing += s.differing; comparisons += s.compared; differing += s.differing;
  }
  for (const [n, t] of Object.entries(total)) console.log(n.padEnd(20), `${t.differing}/${t.compared} of ${t.calls}`, `${t.executed}/${t.instructions}`, t.notExecutedLines.join(' '));
  for (const [n, t] of Object.entries(variants)) console.log(`variant ${n}`.padEnd(28), `${t.differing}/${t.compared}`);
  console.log(`comparisons ${comparisons}, differing ${differing}`);
  const codeInputs = [...new Set(Object.values(runs).flatMap((r) => r.codeInputs))];
  const codeDataDiffs = [...new Set(Object.values(runs).flatMap((r) => r.codeDataDiffs))];
  const codePadding = [...new Set(Object.values(runs).flatMap((r) => r.codePadding))];
  console.log(`code-area tables equal to the game's: ${codeDataDiffs.length ? 'no: ' + codeDataDiffs.slice(0, 10).join(' ') : 'yes'} (not compared: ${codePadding.length} padding bytes after message terminators)`);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify({ comparisons, differing, codeDataDiffs, codePadding, routines: total, variants, codeInputs,
    scenarios: Object.fromEntries(Object.entries(runs).map(([id, r]) => [id, { routines: Object.fromEntries(Object.entries(r.routines).map(([n, s]) => [n, { calls: s.calls, compared: s.compared, differing: s.differing, first: s.first }])), variants: r.variants }])) }, null, 1) + '\n');
}
