// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M5 zone-flow fixture: the whole run of the game (prelude, options, a game, the pause menu, the high scores) driven by a
// script of key presses in the JS engine, and the same keys given to the shipped GameCode on the M2b oracle from the same
// start. After every display flip (the game's OS_Byte 113) the picture on show (all 320 x 256 bytes, hashed) and the state
// the screens keep (options, controls, lives, zone, the text table, the high scores) must be equal in both.
//
// The script is a list of steps run on the JS side, which records each key event as "the n-th vertical sync after display
// flip f" (waiting for a flip would hang a menu that waits for a key, so the flip is the anchor, and a game that flips every
// frame has the keys land on the same frame). The oracle then replays those events and stops at the last flip.
//
//   node tools/m5/flow-fixture.mjs [scenario ...]    (default: all; also compares the calls to the sound system, M6)

import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from '../m2/state.mjs';
import { runOracle } from '../m2b/oracle.mjs';
import { ExitSignal } from '../m2b/machine.mjs';
import { makeGame } from '../../public/src/engine/loader.js';
import { run } from '../../public/src/engine/game.js';
import { vsync } from '../../public/src/engine/io.js';
import { memoryStore, crc, SCORE_ENTRY } from '../../public/src/engine/files.js';
import { VARS as VT, K } from '../../public/src/engine/d2.js';
import { VARS, BANK_BYTES } from '../../public/src/engine/ram.js';
import { SWI_INPUTS } from '../../public/src/engine/sound.js';

// the keys: the internal key numbers the game itself reads (D2's INKEY numbers and defaults) and ascii for the key buffer
export const KEYS = {
  space: { key: 0x62, ascii: 32 }, return: { key: 0x49, ascii: 13 }, escape: { key: 0x70, ascii: 27, escape: true },
  z: { key: 0x61, ascii: 122 }, x: { key: 0x42, ascii: 120 }, up: { key: 0x4f, ascii: 39 }, down: { key: 0x68, ascii: 47 },
  q: { key: 16, ascii: 113 }, o: { key: 54, ascii: 111 }, r: { key: 51, ascii: 114 },
  a: { key: 0x20, ascii: 97 }, b: { key: 0x64, ascii: 98 }, c: { key: 0x52, ascii: 99 }, d: { key: 0x22, ascii: 100 }, e: { key: 0x21, ascii: 101 },
  0: { key: 0x27, ascii: 48 }, 1: { key: 0x30, ascii: 49 }, 2: { key: 0x31, ascii: 50 }, 3: { key: 0x11, ascii: 51 }, 4: { key: 0x12, ascii: 52 },
  5: { key: 0x13, ascii: 53 }, 6: { key: 0x34, ascii: 54 }, 7: { key: 0x24, ascii: 55 }, 8: { key: 0x25, ascii: 56 }, 9: { key: 0x26, ascii: 57 },
  // the cheat keys of prelude (D2:52360-52440): INKEY(-11), (-6) and (-9), and the ones of cheatread
  k10: { key: 10 }, k5: { key: 5 }, k8: { key: 8 }, f2: { key: 113 }, f3: { key: 114 }, f4: { key: 115 },
};

// the scenarios: steps run on the JS side (see above). press: a key down and, after hold frames, up; settle: until no flip for
// n frames (a menu waiting for a key); flips: n more flips (a game); frames: n more frames. down/up: a key held across steps.
export const SCENARIOS = {
  // the prelude: waits, a key ends it; the options; every menu entered and left
  menus: [
    { frames: 40 }, { press: 'space' }, { settle: 12 },
    { press: '2' }, { settle: 12 }, { press: '1' }, { settle: 12 }, { press: '4' }, { settle: 12 }, { press: '5' }, { settle: 12 },
    { press: '6' }, { settle: 12 }, { press: '7' }, { settle: 12 }, { press: '7' }, { settle: 12 }, { press: '2' }, { settle: 12 },
    { press: 'escape' }, { settle: 12 },
    { press: '2' }, { settle: 12 }, { press: '2' }, { settle: 12 }, { press: '1' }, { settle: 12 }, { press: '3' }, { settle: 12 },
    { press: '2' }, { settle: 12 }, { press: '4' }, { settle: 12 }, { press: '5' }, { settle: 12 }, { press: 'escape' }, { settle: 12 },
    { press: '2' }, { settle: 12 }, { press: '3' }, { settle: 12 }, { press: '1' }, { settle: 12 }, { press: '2' }, { settle: 12 },
    { press: 'escape' }, { settle: 12 },
    { press: '3' }, { settle: 12 }, { press: '2' }, { settle: 12 },
    { press: '3' }, { settle: 12 }, { press: '3' }, { settle: 12 }, { press: 'return' }, { settle: 12 },
    { press: '1' }, { settle: 12 }, { press: '2' }, { settle: 12 }, { press: '3' }, { settle: 12 }, { press: '5' }, { settle: 12 },
    { press: '1' }, { settle: 12 }, { press: '1' }, { settle: 12 },
    { press: 'a' }, { settle: 12 }, { press: 'b' }, { settle: 12 }, { press: 'c' }, { settle: 12 }, { press: 'd' }, { settle: 12 },
    { press: 'e' }, { settle: 12 },
    { press: '4' }, { settle: 12 }, { press: 'return' }, { frames: 30 },
  ],
  // a game: walking and jumping, the pause menu (return, options, lose a life), three deaths, the end of the game, the high scores
  play: [
    { frames: 40 }, { press: 'space' }, { settle: 12 }, { press: 'return' }, { frames: 20 },
    { down: 'x' }, { flips: 60 }, { press: 'up', hold: 12 }, { flips: 40 }, { up: 'x' }, { down: 'z' }, { flips: 50 }, { up: 'z' }, { flips: 10 },
    { press: 'escape', hold: 4 }, { settle: 90 }, { press: 'o' }, { settle: 12 }, { press: '2' }, { settle: 12 }, { press: '3' }, { settle: 12 }, { press: '2' }, { settle: 12 },
    { press: 'escape' }, { settle: 12 }, { press: 'escape' }, { flips: 20 },
    { press: 'escape', hold: 4 }, { settle: 30 }, { press: 'r' }, { flips: 40 },
    { press: 'escape', hold: 4 }, { settle: 30 }, { press: 'q' }, { flips: 400 },
    { press: 'escape', hold: 4 }, { settle: 30 }, { press: 'q' }, { flips: 400 },
    { press: 'escape', hold: 4 }, { settle: 30 }, { press: 'q' }, { flips: 400 },
    { settle: 20 }, { down: 'x' }, { flips: 6 }, { up: 'x' }, { press: 'return', hold: 3 }, { settle: 40 },
    { down: 'z' }, { flips: 9 }, { up: 'z' }, { press: 'return', hold: 3 }, { settle: 40 },
    { down: 'x' }, { flips: 4 }, { up: 'x' }, { press: 'return', hold: 3 }, { settle: 40 },
    { press: 'return' }, { settle: 40 }, { press: 'return' }, { settle: 20 },
  ],
};

// score files given to both sides before the run: a table of [score digits, initials], with the check byte, or a bad one
export function scoreFile(entries, { badCheck = false } = {}) {
  const b = new Uint8Array(66);
  entries.forEach(([score, who], i) => b.set(Buffer.from(`${score} ${who}
`, 'latin1'), i * SCORE_ENTRY));
  b[65] = (crc(b.subarray(0, 65)) & 0xff) ^ (badCheck ? 1 : 0);
  return b;
}
export const PRESETS = {
  scores: { ego: scoreFile([['00004000', 'AAA'], ['00002000', 'BBB'], ['00001000', 'CCC'], ['00000500', 'DDD'], ['00000100', 'EEE']]) },
  badscores: { ego: scoreFile([['00004000', 'AAA'], ['00002000', 'BBB'], ['00001000', 'CCC'], ['00000500', 'DDD'], ['00000100', 'EEE']], { badCheck: true }) },
};

// the same game with a score poked in after the start (so the player is third on a saved table), with a table whose check
// byte is wrong (the defaults load), and with a table the score of nothing enters (not on the table: no initials)
const POKE = { poke: 'plscore', bytes: [0, 0, 0, 0, 1, 5, 0, 0] };
SCENARIOS.scores = [...SCENARIOS.play.slice(0, 5), POKE, ...SCENARIOS.play.slice(5)];
SCENARIOS.badscores = SCENARIOS.scores;
// a machine without an ARM3: what setdefaults gives it (explospeed 2, no gear change, sound quality 0) and the menus that show them. No game: without the ARM3 the original's frame step is 2 (25 frames a second), which the owner chose not to reproduce
SCENARIOS.noarm3 = [{ frames: 40 }, { press: 'space' }, { settle: 12 }, { press: '2' }, { settle: 12 }, { press: '2' }, { settle: 12 }, { press: '3' }, { settle: 12 },
  { press: '1' }, { settle: 12 }, { press: 'escape' }, { settle: 12 }, { press: '4' }, { settle: 12 }, { frames: 20 }];
PRESETS.noarm3 = { arm3: false };
// the cheat: three keys together at the prelude, then a digit typed as the game starts picks the zone, F2 and F3 give weapons,
// F4 full strength
SCENARIOS.cheat = [{ frames: 40 }, { down: 'k10' }, { down: 'k5' }, { down: 'k8' }, { frames: 8 }, { up: 'k10' }, { up: 'k5' }, { up: 'k8' }, { settle: 12 }, { press: 'space' }, { settle: 12 },
  { down: 'return' }, { down: '5' }, { frames: 3 }, { up: 'return' }, { up: '5' }, { frames: 40 }, { press: 'f2', hold: 6 }, { flips: 20 }, { press: 'f3', hold: 6 }, { flips: 20 },
  { down: 'x' }, { flips: 40 }, { press: 'return', hold: 20 }, { flips: 20 }, { up: 'x' }, { press: 'f4', hold: 6 }, { flips: 20 },
  { press: 'escape', hold: 4 }, { settle: 40 }, { press: 'q' }, { settle: 30 }];
// the zone menu: the Id without the permit (the message), the Psyche, a game there, the Ego again, a game there, the escape key out
const GAME = (flips) => [{ press: 'return' }, { frames: 30 }, { down: 'x' }, { flips }, { up: 'x' }, { press: 'escape', hold: 4 }, { settle: 40 }, { press: 'q' }, { settle: 30 }];
SCENARIOS.zones = [{ frames: 40 }, { press: 'space' }, { settle: 12 },
  { press: '3' }, { settle: 12 }, { press: '3' }, { settle: 12 }, { press: 'return' }, { settle: 12 },
  { press: '3' }, { settle: 12 }, { press: '2' }, { settle: 12 }, ...GAME(60),
  { press: '3' }, { settle: 12 }, { press: '1' }, { settle: 12 }, ...GAME(40),
  { press: 'escape' }, { settle: 20 }];
// with the permit file: the Id can be chosen, and a game is played there
SCENARIOS.idzone = [{ frames: 40 }, { press: 'space' }, { settle: 12 }, { press: '3' }, { settle: 12 }, { press: '3' }, { settle: 12 }, ...GAME(60), { press: 'escape' }, { settle: 20 }];
// (the permit is looked for only when there is a Config file: the shipped code's quirk, D2:52751)
const CONFIG = Uint8Array.from([97 ^ 0xff, 66 ^ 0xff, 79 ^ 0xff, 104 ^ 0xff, 73 ^ 0xff, 2, 1, 1, 1, 0x7f, 0x7f, 0, 1]);
PRESETS.idzone = { idpermit: true, config: CONFIG };
// the last neuron of a zone: neuronctr at the count, then a switch (the restart that follows is where the game sees it): the
// zone is done, the Id permit is written, the high scores follow (the entry keys are in the tail)
SCENARIOS.zonedone = [...SCENARIOS.play.slice(0, 5), { flips: 30 }, { poke: 'neuronctr', bytes: [8, 0, 0, 0] }, { poke: 'plscore', bytes: [0, 0, 0, 0, 0, 7, 0, 0] }, { poke: 'plzone', bytes: [2, 0, 0, 0] },
  { flips: 300 }, { settle: 20 }, { press: 'return', hold: 3 }, { settle: 20 }, { press: 'return', hold: 3 }, { settle: 20 }, { press: 'return', hold: 3 }, { settle: 20 }, { press: 'return', hold: 3 }, { settle: 20 }, { press: 'return', hold: 3 }, { settle: 60 }];
// into a neuron and out: plzone set to a cell (the game's own switch happens at the top of the next frame), then to one with no
// file (the way down to a cell that has one, and out), then to 0; the objects are saved on the way in and restored on the way out
const P = (n) => ({ poke: 'plzone', bytes: [n, 0, 0, 0] });
SCENARIOS.neuron = [...SCENARIOS.play.slice(0, 5), { flips: 30 }, P(2), { flips: 40 }, { down: 'x' }, { flips: 30 }, { up: 'x' }, P(0), { flips: 40 }, P(1), { flips: 30 }, P(9), { flips: 30 }, P(0), { flips: 40 },
  { press: 'escape', hold: 4 }, { settle: 30 }, { press: 'q' }, { flips: 10 }];
// a fight (M6: the sounds): the cheat's weapons, fire held down while walking both ways and jumping through the Ego's first screens;
// with the shipped default sound (4 channels and music) and with the 8 channels of sound type 3, where explosions bid for five channels
const FIGHT = [{ frames: 40 }, { down: 'k10' }, { down: 'k5' }, { down: 'k8' }, { frames: 8 }, { up: 'k10' }, { up: 'k5' }, { up: 'k8' }, { settle: 12 }, { press: 'space' }, { settle: 12 },
  { down: 'return' }, { down: '5' }, { frames: 3 }, { up: 'return' }, { up: '5' }, { frames: 40 }, { press: 'f2', hold: 6 }, { flips: 10 }, { press: 'f3', hold: 6 }, { flips: 10 },
  { down: 'x' }, ...Array.from({ length: 25 }, () => [{ press: 'return', hold: 2 }, { frames: 7 }]).flat(), { press: 'up', hold: 12 }, ...Array.from({ length: 20 }, () => [{ press: 'return', hold: 2 }, { frames: 7 }]).flat(), { up: 'x' }, { down: 'z' }, ...Array.from({ length: 25 }, () => [{ press: 'return', hold: 2 }, { frames: 7 }]).flat(), { up: 'z' }, { down: 'x' }, ...Array.from({ length: 40 }, () => [{ press: 'return', hold: 2 }, { frames: 7 }]).flat(),
  { press: 'up', hold: 12 }, ...Array.from({ length: 30 }, () => [{ press: 'return', hold: 2 }, { frames: 7 }]).flat(), { up: 'x' }, { down: 'z' }, ...Array.from({ length: 30 }, () => [{ press: 'return', hold: 2 }, { frames: 7 }]).flat(), { up: 'z' },
  { press: 'escape', hold: 4 }, { settle: 40 }, { press: 'q' }, { settle: 30 }];
SCENARIOS.fight = FIGHT;
SCENARIOS.fight8 = FIGHT;
PRESETS.fight8 = { config: Uint8Array.from([97 ^ 0xff, 66 ^ 0xff, 79 ^ 0xff, 104 ^ 0xff, 73 ^ 0xff, 3, 1, 1, 1, 0x7f, 0x7f, 0, 1]) };
const lastQ = SCENARIOS.play.map((x) => x.press).lastIndexOf('q');
SCENARIOS.noscore = [...SCENARIOS.play.slice(0, lastQ + 1), { frames: 400 }, { press: 'return' }, { settle: 60 }, { press: 'return' }, { settle: 30 }];
PRESETS.noscore = PRESETS.scores;

const walk = (dir, base = '') => readdirSync(join(dir, base)).flatMap((n) => {
  const rel = base ? `${base}/${n}` : n;
  return statSync(join(dir, rel)).isDirectory() ? walk(dir, rel) : [rel];
});
export function allFiles() {
  const files = new Map();
  const dir = join(ROOT, 'public/data');
  for (const rel of walk(dir)) if (!rel.startsWith('Voices/') && rel !== 'manifest.json' && !/Music\d$/.test(rel)) files.set(rel, new Uint8Array(readFileSync(join(dir, rel))));
  return files;
}

// FNV-1a of a byte range
function fnv(bytes) {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193) >>> 0;
  return h;
}

const SCALARS = ['mentalzone', 'soundtype', 'soundquality', 'soundvol', 'musicvol', 'gearchange', 'explospeed', 'joyno', 'leftkey', 'rightkey',
  'upkey', 'downkey', 'firekey', 'lives', 'plzone', 'currentzone', 'cheatpermit', 'idpermit', 'savedornot', 'gameon', 'hstindex',
  'neuronctr', 'plstrength', 'snuffctr', 'framectr', 'xpos', 'ypos', 'bonusctr', 'bonustimer', 'telepctr', 'rnseed', 'lifeseed1', 'lifeseed2'];
// the tables inside the variable block: the objects, the fuel-air clouds, the projectiles, the bullets
const TABLES = { objects: [K.alofs, K.colchofs], fuelair: [K.fueltabofs, K.projofs], projectiles: [K.projofs, K.bulofs], bullets: [K.bulofs, K.soundtabofs], sound: [K.soundtabofs, K.soundtabofs + 8 * K.soundentlen] };

// what is compared after each flip, from a reader of the memory of the variable block (an offset, a width in bytes)
export const DUMP = { flip: +(process.env.FLOW_DUMP ?? 0), js: null, oracle: null };
function snapshot(read, shown, who, flip) {
  if (flip === DUMP.flip) DUMP[who] = Uint8Array.from(shown);
  const row = { shown: fnv(shown) };
  for (const n of SCALARS) { const [off, w] = VT[n]; row[n] = read(off, w); }
  const tt = readBytes(read, K.texttabofs, K.textno * K.textlen);
  if (flip === DUMP.flip) DUMP[who + 'Text'] = tt;
  row.text = fnv(tt);
  for (const [n, [a, b]] of Object.entries(TABLES)) row[n] = fnv(readBytes(read, a, b - a));
  row.scores = fnv(readBytes(read, K.highscorearea, 66));
  const ps = readBytes(read, VT.plscore[0], 8);
  if (flip === DUMP.flip) { DUMP[who + 'Plscore'] = ps; DUMP[who + 'Scores'] = readBytes(read, K.highscorearea, 66); }
  row.plscore = fnv(ps);
  return row;
}
function readBytes(read, off, n) { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = read(off + i, 1); return b; }

// the JS engine: the script's steps run, each key event recorded as {flip, dv, key, down}
export function recordJS(steps, { files = allFiles(), preset = {} } = {}) {
  const g = makeGame(files, { seed: 0 }); // the oracle's memory starts with a zero seed
  g.store = memoryStore();
  if (preset.ego) g.store.set('scores-ego', preset.ego);
  if (preset.arm3 === false) g.arm3 = false;
  if (preset.config) g.store.set('config', preset.config);
  if (preset.idpermit) g.store.set('idpermit', Buffer.from('permit\n'));
  g.flips = 4; // init's two bank switches and the two of the loading message (getfiles) count as flips in the original
  const events = [], rows = [];
  let lastFlip = 4, sinceFlip = 0, held = new Set();
  g.onflip = () => {
    lastFlip = g.flips; sinceFlip = 0;
    const shown = g.mem.subarray((g.display - 1) * BANK_BYTES, g.display * BANK_BYTES);
    const rd = (off, w) => (w === 1 ? g.ram.u8[VARS + off] : g.ram.dv.getInt32(VARS + off, true));
    rows[g.flips] = snapshot(rd, shown, 'js', g.flips);
  };
  const gen = run(g);
  let ended = false, stepNo = 0;
  let endedAt = null;
  const stepGen = () => { if (!gen.next().done) return; ended = true; endedAt ??= stepNo; };
  const key = (name, down) => {
    const k = KEYS[name];
    events.push({ flip: lastFlip, dv: sinceFlip + 1, key: name, down }); // seen by the code that runs after the next vsync
    if (down) g.io.keyDown(k.key, k.ascii, !!k.escape); else g.io.keyUp(k.key);
  };
  const tick = () => { vsync(g); sinceFlip++; };
  const tickRun = () => { tick(); stepGen(); };
  stepGen(); // up to the first wait
 
  const advance = (until) => { let n = 0; while (!ended && !until(n)) { tickRun(); n++; if (n > 5000) throw new Error(`step ${stepNo} (${JSON.stringify(steps[stepNo])}) does not end: flip ${g.flips} lives ${g.v.lives} gameon ${g.v.gameon} hst ${g.v.hstindex} plscore ${[...g.ram.u8.subarray(VARS + VT.plscore[0], VARS + VT.plscore[0] + 8)]} vs ${g.vs}`); } };
  for (const s of steps) {
    stepNo = steps.indexOf(s);
    if (s.frames !== undefined) advance((n) => n >= s.frames);
    else if (s.flips !== undefined) { const f0 = g.flips; advance(() => g.flips >= f0 + s.flips); }
    else if (s.settle !== undefined) advance((n) => n >= s.settle);
    else if (s.press) { key(s.press, true); advance((n) => n >= (s.hold ?? 8)); key(s.press, false); tick(); stepGen(); }
    else if (s.poke) {
      const [off] = VT[s.poke];
      events.push({ flip: lastFlip, dv: sinceFlip + 1, poke: off, bytes: s.bytes });
      g.ram.u8.set(s.bytes, VARS + off);
    } else if (s.down) { key(s.down, true); held.add(s.down); }
    else if (s.up) { key(s.up, false); held.delete(s.up); }
    else throw new Error(`step ${JSON.stringify(s)}`);
  }
  return { events, rows, flips: g.flips, vsyncs: g.vs, ended, endedAt, store: g.store, soundLog: g.soundLog, cliLog: g.cliLog };
}

// the oracle: the same events at the same vertical syncs after the same flips
export function recordOracle(events, lastFlip, extraFiles = [], { arm3 = true } = {}) {
  const rows = [];
  let pos = 0, lastF = 0, since = 0, inited = false;
  let machine;
  const apply = () => {
    while (pos < events.length && events[pos].flip === lastF && events[pos].dv <= since) {
      const e = events[pos++];
      if (e.poke !== undefined) { for (let i = 0; i < e.bytes.length; i++) machine.cpu.write8(ctxv + e.poke + i, e.bytes[i]); } else machine.applyKey({ acorn: KEYS[e.key], down: e.down });
    }
  };
  let ctxv;
  const root = 'adfs::hd4.$.!asylum.';
  // the archive ships the authors' own HighScores files; the engine's store starts empty, so the oracle's disk hides them
  const hidden = ['!ego', '!psyche', '!id'].map((z) => [`${root}${z}.highscores`, null]);
  const out = runOracle({ maxMs: 60 * 60 * 1000, script: [], arm3, files: [...hidden, ...extraFiles], onFrame: (ctx) => {
    if (!inited) {
      inited = true; machine = ctx.machine; ctxv = ctx.vars; machine.onVsync = () => { since++; apply(); };
      const log = machine.soundLog, push = log.push.bind(log); // the sound calls are tagged with the flip they are made in
      log.push = (e) => push([...e, lastF]);
    }
    lastF = ctx.flips; since = 0;
    const cpu = ctx.machine.cpu;
    const rd = (off, w) => (w === 1 ? cpu.read8(ctxv + off) : cpu.read32(ctxv + off) | 0);
    const m = ctx.machine;
    const start = m.screenBase + (m.displayBank - 1) * 81920;
    rows[ctx.flips] = snapshot(rd, cpu.m8.subarray(start, start + 81920), 'oracle', ctx.flips);
    apply();
    if (ctx.flips >= lastFlip) throw new ExitSignal();
  } });
  return { rows, status: out.status, error: out.error, machine: out.machine, vsyncs: out.machine.vsyncs, soundLog: out.machine.soundLog, cliLog: out.machine.cliLog ?? [] };
}

export function compare(a, b, upTo) {
  const diffs = [];
  for (let f = 5; f <= upTo; f++) {
    const x = a[f], y = b[f];
    if (!x && !y) continue;
    if (!x || !y) { diffs.push({ flip: f, what: x ? 'oracle has no such flip' : 'engine has no such flip' }); continue; }
    const bad = Object.keys(x).filter((k) => x[k] !== y[k]);
    if (bad.length) diffs.push({ flip: f, fields: bad.map((k) => `${k}: engine ${x[k]}, original ${y[k]}`) });
  }
  return diffs;
}

// the calls to the sound system (sound.js): the engine's log and the original's (the oracle's recorders), each as the call's name
// and the registers it reads, in order, and the display flip it is made in once the game has started flipping (a call before the
// first flip after the loading is not tagged on the original's side)
export function soundCalls(js, or, upTo) {
  const mask = (name, regs) => `${name} ${regs.slice(0, SWI_INPUTS[name]).map((x) => (typeof x === 'string' ? JSON.stringify(x) : x | 0)).join(' ')}`;
  const a = js.soundLog.filter((c) => c[0] <= upTo).map((c) => ({ text: mask(c[1], c.slice(2)), flip: c[0] }));
  const b = or.soundLog.filter((c) => typeof c[1] === 'string' && SWI_INPUTS[c[1]] !== undefined && (c[7] ?? 0) <= upTo).map((c) => ({ text: mask(c[1], c.slice(2, 6)), flip: c[7] ?? null }));
  const diffs = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    if (!x || !y || x.text !== y.text || (y.flip >= 5 && x.flip !== y.flip)) { diffs.push({ index: i, engine: x ?? null, original: y ?? null }); if (diffs.length >= 6) break; }
  }
  return { engine: a.length, original: b.length, diffs };
}

export function runScenario(name, { files } = {}) {
  const preset = PRESETS[name.split(':')[0]] ?? {};
  const js = recordJS(SCENARIOS[name], { files, preset });
  const t0 = Date.now();
  const or = recordOracle(js.events, js.flips, [...(preset.ego ? [['adfs::hd4.$.!asylum.!ego.highscores', Buffer.from(preset.ego)]] : []),
    ...(preset.config ? [['adfs::hd4.$.!asylum.resources.config', Buffer.from(preset.config)]] : []),
    ...(preset.idpermit ? [['adfs::hd4.$.!asylum.resources.idpermit', Buffer.from('permit\n')]] : [])], { arm3: preset.arm3 !== false });
  const diffs = compare(js.rows, or.rows, js.flips);
  // the files each side wrote: the settings and the score table of the Ego zone
  const wrote = (name, path) => {
    const a = js.store.get(name), b = or.machine.overlay.get(path);
    return { engine: a ? Buffer.from(a).toString('hex') : null, original: b ? Buffer.from(b).toString('hex') : null };
  };
  const written = { idpermit: wrote('idpermit', 'adfs::hd4.$.!asylum.resources.idpermit'), config: wrote('config', 'adfs::hd4.$.!asylum.resources.config'), scores: wrote('scores-ego', 'adfs::hd4.$.!asylum.!ego.highscores') };
  const filesEqual = Object.values(written).every((f) => f.engine === f.original);
  const sound = soundCalls(js, or, js.flips);
  const cliEqual = JSON.stringify(js.cliLog) === JSON.stringify(or.cliLog.filter((s) => s.startsWith('StasisTune')));
  const flipsCompared = js.rows.filter(Boolean).length;
  return { name, events: js.events.length, flips: js.flips, flipsCompared, engineVsyncs: js.vsyncs, oracleStatus: or.status, oracleError: or.error?.message ?? null,
    safetyVsyncs: or.machine.safetyVsyncs, differing: diffs.length, soundCalls: sound.engine, soundCallsOriginal: sound.original, soundDiffs: sound.diffs, cliEqual, filesEqual, filesWritten: Object.fromEntries(Object.entries(written).map(([k, f]) => [k, f.engine ? f.engine.length / 2 : 0])), filesDiffer: filesEqual ? undefined : written, firstDiffs: diffs.slice(0, 6), oracleMs: Date.now() - t0 };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENARIOS);
  const files = allFiles();
  const results = names.map((n) => runScenario(n, { files }));
  for (const r of results) console.log(JSON.stringify(r, null, 1));
  mkdirSync(join(dirname(fileURLToPath(import.meta.url)), '../../evidence/m5'), { recursive: true });
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../evidence/m5/flow-fixture.json'), JSON.stringify(results, null, 1));
  // M6: the calls to the sound system, engine against original, per scenario
  mkdirSync(join(dirname(fileURLToPath(import.meta.url)), '../../evidence/m6'), { recursive: true });
  writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../evidence/m6/sound-trigger.json'), JSON.stringify(results.map((r) => ({ name: r.name, flips: r.flips, engineCalls: r.soundCalls, originalCalls: r.soundCallsOriginal, differing: r.soundDiffs.length, osCommandsEqual: r.cliEqual })), null, 1));
}
