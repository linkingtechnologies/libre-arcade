// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the port and the cartridge (on tools/lib/atari.mjs) side by side, with the same inputs and the
// same random numbers, and compares them after every frame: variables, screen and player/missile
// memory, registers and the picture itself.
//   node tools/lockstep.mjs [scenario ...]
import { fileURLToPath } from 'node:url';
import { TITLE_GLYPHS } from '../public/src/data.js';
import { createGame } from '../public/src/game.js';
import { FRAME_CODES, FRAME_GLYPH } from '../public/src/font.js';
import { createMachine } from './lib/atari.mjs';
import { cartridge } from './lib/cartridge.mjs';
import { scenarios } from './lib/scenarios.mjs';

const built = cartridge();
// the port draws its own frame round the title: give the cartridge the same one, so pictures can match
for (const code of FRAME_CODES) built.image.set(FRAME_GLYPH, 0x0c00 + code * 8);

const TITLE_CODES = [...TITLE_GLYPHS.map(([code]) => code), ...FRAME_CODES];

export function rng(seed) {
  let state = seed >>> 0 || 1;
  return () => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return (state >>> 16) & 255; };
}

// [name in the port, address in the original, length]
const VARIABLES = [
  ['clock', 0x14], ['fricval', 0x80], ['demo', 0x85], ['difficulty', 0x87], ['shpspd', 0x88], ['moved', 0x8a],
  ['extra', 0x8b], ['sdflag', 0x8c], ['level', 0x8d], ['fval', 0x8e, 2], ['mx', 0x90, 4], ['my', 0x94, 4],
  ['mvec', 0x98, 4], ['dcMode', 0xa0, 8], ['dcY', 0xa8, 8], ['rot', 0xb0, 4], ['dx', 0xb4, 2], ['dy', 0xb6, 2],
  ['trx', 0xb8], ['try_', 0xb9], ['loc', 0xba, 2], ['vec', 0xbc, 2], ['val', 0xbe, 2], ['subs', 0xc5],
  ['sx1', 0xc8], ['sx2', 0xc9], ['srot', 0xca], ['subex', 0xcb], ['initflag', 0xcc], ['round', 0xcd],
  ['tcount', 0xcf], ['dmode', 0xd0, 2], ['dxvec', 0xd2, 2], ['dyvec', 0xd4, 2], ['dxstor', 0xd6],
  ['dxpos', 0xd8, 2], ['dypos', 0xda, 2], ['optflag', 0xe0], ['fuel', 0xe2], ['freq0', 0xe3], ['expvol', 0xe4],
  ['shipsunk', 0xe5], ['roundover', 0xe6], ['score', 0xe7, 6], ['f3mode', 0xee], ['freq3', 0xef], ['vol3', 0xf0],
  ['polflag', 0xf1], ['polpos', 0xf2], ['polarm', 0xf3], ['pxstat', 0xf4], ['pxhold', 0xf5],
  ['highscore', 0x05f0, 3], ['bonus', 0x05f8, 3],
];

function differences(g, m, withPicture, withSound) {
  const found = [];
  const bytes = (name, mine, theirs, base) => {
    for (let i = 0; i < mine.length; i++) {
      if (mine[i] !== theirs[base + i]) {
        let n = 0;
        for (let k = i; k < mine.length; k++) if (mine[k] !== theirs[base + k]) n++;
        found.push(`${name}[${i}]: port ${mine[i]}, original ${theirs[base + i]} (${n} differ)`);
        return;
      }
    }
  };
  for (const [name, address, length] of VARIABLES) {
    if (length) bytes(name, g[name], m.ram, address);
    else if (g[name] !== m.ram[address]) found.push(`${name}: port ${g[name]}, original ${m.ram[address]}`);
  }
  if (g.dlist === 'message') bytes('aux', g.aux, m.ram, 0x2000);
  if (g.dlist === 'title') bytes('difficultyLine', g.difficultyLine, m.ram, 0x1f00);
  bytes('status', g.status, m.ram, 0x0600);
  bytes('colours', g.colours, m.ram, 0x02c0);
  bytes('hposp', g.hposp, m.reg, 0xd000);
  bytes('hposm', g.hposm, m.reg, 0xd004);
  if (withPicture) {
    bytes('screen', g.screen, m.ram, 0x2800);
    bytes('chars', g.chars, m.ram, 0x2a00);
    if (g.gractl) bytes('pm', g.pm.subarray(0, 0x500), m.ram, 0x2300);
    // only the glyphs the port carries: the rest of the original's title set is not used and not copied
    if (g.dlist === 'title') for (const code of TITLE_CODES) bytes(`titleChar ${code}`, g.titleChars.subarray(code * 8, code * 8 + 8), m.ram, 0x2c00 + code * 8);
    bytes('picture', g.frame, m.frame, 0);
  }
  if (withSound) bytes('pokey', g.pokey.subarray(0, 8), m.reg, 0xd200);
  return found;
}

// A scenario is a list of steps [frames, input] or a function (state) => input or null.
export function lockstep(scenario, { seed = 1, report = () => {} } = {}) {
  const port = createGame({ random: rng(seed) });
  const original = createMachine(built.image, { seed });
  const g = port.state;
  const stats = { frames: 0, compared: 0, pictures: 0, sounds: 0, events: {} };
  // what a scripted scenario may do, to both sides alike
  const cheat = {
    poke(name, value, index = 0) {
      const [, address, length] = VARIABLES.find(([n]) => n === name);
      if (length) g[name][index] = value;
      else g[name] = value;
      original.ram[address + index] = value;
    },
    register(name, value, index) {                           // hposp or hposm
      g[name][index] = value;
      original.reg[(name === 'hposp' ? 0xd000 : 0xd004) + index] = value;
    },
    shield(change) {                                          // edit the collisions before the game reads them
      port.beforeBlank = () => change(g.coll);
      original.beforeVblank = () => change(original.coll);
    },
  };
  const count = (event) => { stats.events[event] = (stats.events[event] ?? 0) + 1; };
  let before = {};
  let settled = 0;
  for (const input of scenario(g, cheat)) {
    port.frame(input);
    original.run(1, {
      stick: 15 & ~((input.up ? 1 : 0) | (input.down ? 2 : 0) | (input.left ? 4 : 0) | (input.right ? 8 : 0)),
      fire: input.fire,
      console: (input.start ? 1 : 0) | (input.select ? 2 : 0) | (input.option ? 4 : 0),
    });
    stats.frames++;
    // what has happened, to show what a scenario really reaches
    const now = { subs: g.subs, level: g.level, polflag: g.polflag, shipsunk: g.shipsunk, dlist: g.dlist, dx0: g.dmode[0], dx1: g.dmode[1], fuel: g.fuel, extra: g.extra, tcount: g.tcount };
    if (now.level > before.level) count('level done');
    if (now.subs < before.subs) count('submarine lost');
    if (now.subs > before.subs && now.extra >= 0xf5) count('extra submarine');
    if (now.polflag && !before.polflag) count('missile fired');
    if (now.shipsunk && !before.shipsunk) count('ship hit');
    if (now.dlist === 'message' && before.dlist !== 'message') count('message screen');
    if (now.dlist === 'title' && before.dlist !== 'title') count('title');
    if (now.dx0 === 0xff && before.dx0 !== 0xff) count('drone destroyed');
    if (now.dx1 === 0xff && before.dx1 !== 0xff) count('drone destroyed');
    if (now.tcount > before.tcount) count('pickup');
    if (!now.fuel && before.fuel) count('out of fuel');
    before = now;
    // While a level is being set up the original is part way through drawing it: nothing to compare.
    if (g.busy) { settled = 0; continue; }
    const withPicture = ++settled > 2;
    const withSound = withPicture && g.dlist !== 'title';
    const found = differences(g, original, withPicture, withSound);
    stats.compared++;
    if (withPicture) stats.pictures++;
    if (withSound) stats.sounds++;
    if (found.length) {
      report(`frame ${stats.frames}, ${g.dlist} screen:`);
      found.forEach((line) => report(`  ${line}`));
      return { ...stats, found, port, original };
    }
  }
  return { ...stats, found: [], port, original };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const names = process.argv.slice(2);
  let failed = false;
  for (const [name, { seed, steps }] of Object.entries(scenarios)) {
    if (names.length && !names.includes(name)) continue;
    const started = Date.now();
    const result = lockstep(steps, { seed, report: console.log });
    failed ||= result.found.length > 0;
    console.log(`${result.found.length ? 'DIFF' : 'ok  '} ${name}: ${result.frames} frames, ${result.compared} compared, ${result.pictures} pictures, ${result.sounds} with sound (${((Date.now() - started) / 1000).toFixed(0)} s)`);
    console.log(`     ${Object.entries(result.events).map(([event, n]) => `${event} ${n}`).join(', ')}`);
  }
  process.exitCode = failed ? 1 : 0;
}
