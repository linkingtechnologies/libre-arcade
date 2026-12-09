// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M4 world parity: the JS engine's board-event and object routines (the aliens, platforms, bombs, bullets, projectiles,
// the collision tables, the fuel-air clouds, waking and saving objects) against the shipped GameCode's, with the same
// method as M3 (tools/m3/player-parity.mjs): the M2b oracle plays a scenario, a hook on each compared routine's entry stops
// it with the game's own registers and memory, the routine runs as ARM code and as JS from that state, and the whole vars
// block, the storearea, both screen banks, R0-R11 (unless FastSpr's own registers are in play) and the flag the routine
// returns must come out equal.
//
// The scenarios put few objects in front of the player, so the variants write objects into the tables (aliens of every
// type, platforms, bullets, projectiles, explosions, fuel-air cells, markers) at the routine's entry, and the comparison
// is repeated on the changed state.
//
//   node tools/m4/world-parity.mjs [outfile]   (default evidence/m4/world-parity.json)

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from '../m2/state.mjs';
import { K, VARS as VARDEFS } from '../../public/src/engine/d2.js';
import { VARS } from '../../public/src/engine/ram.js';
import { runPlayerParity, SCENARIOS, notExecuted, pick } from '../m3/player-parity.mjs';
import * as PL from '../../public/src/engine/platforms.js';
import * as AL from '../../public/src/engine/aliens.js';
import * as O from '../../public/src/engine/objects.js';
import * as C from '../../public/src/engine/collision.js';
import * as B from '../../public/src/engine/board.js';
import * as BU from '../../public/src/engine/bullets.js';
import * as PR from '../../public/src/engine/projectiles.js';
import * as E from '../../public/src/engine/explosions.js';
import * as W from '../../public/src/engine/wakeup.js';

const NOREGS = { regs: false }, DIRECT = { direct: true }, ZF = { z: true };
const MANY = { limit: 3000 };

// D2 label, JS function (null: counted for coverage, compared through its callers), options as in M3 (z: the answer is the
// Z flag, clear for yes; limit: more comparisons than the default)
export const ROUTINES = [
  // the object handler and the routines an alien calls with BL
  ['moval', O.moval, NOREGS], ['procal', O.procal, { regs: false, ...MANY, info: (cpu) => `type ${cpu.r[8] & 0x1f}` }],
  ['alienwander', AL.alienwander], ['jumpyalwander', AL.jumpyalwander], ['alienwanderfly', AL.alienwanderfly],
  ['alienwandernojump', AL.alienwandernojump], ['alientestplat', AL.alientestplat],
  ['alshoot', AL.alshoot], ['alshootfast', AL.alshootfast], ['alshootnutter', AL.alshootnutter],
  ['alshootnutterplus', AL.alshootnutterplus], ['alshootnuttermental', AL.alshootnuttermental], ['alshootmental', AL.alshootmental],
  ['alspinfire', AL.alspinfire], ['alspinpowerfire', AL.alspinpowerfire], ['alsleep', AL.alsleep], ['alkill', AL.alkill, NOREGS],
  ['hamsterspecial', AL.hamsterspecial],
  ['albcheck', C.albcheck], ['dvcheck', C.dvcheck], ['colchadd', C.colchadd], ['bulcolchadd', C.bulcolchadd],
  ['bulcolchaddshort', C.bulcolchaddshort], ['plcolcheck', C.plcolcheck, ZF], ['bulcolcheck', C.bulcolcheck, ZF],
  ['blowup', PL.blowup, DIRECT], ['settestal', O.settestal, DIRECT],
  // the types of object, reached through procal (aljumptab) and compared as part of it
  ['explo', null], ['ember', null], ['booby', null], ['plat1', null], ['plat2', null], ['plat3', null], ['plat4', null],
  ['plat5', null], ['scoreobj', null], ['dyingbonus', null], ['flyingbonus', null], ['decoration', null], ['extender', null],
  ['alien1', null], ['alien2', null], ['alien3', null], ['alien4', null], ['alien5', null], ['alien6', null], ['alien7', null],
  ['alien8', null], ['alien9', null], ['alien10', null], ['alien11', null], ['alien12', null], ['alien13', null], ['alien14', null],
  // waking, saving, the fuel-air clouds
  ['wakeupal', W.wakeupal], ['boxcheck', W.boxcheck], ['saveal', O.saveal, DIRECT], ['restoreal', O.restoreal, DIRECT],
  ['fuelairproc', E.fuelairproc],
  // bullets and projectiles
  ['alfire', BU.alfire], ['bullets', BU.bullets, NOREGS], ['foundbul', null], ['project', PR.project, NOREGS], ['foundproj', null],
  ['bulsplit', null], ['projsplit', null], ['rocketsplit', null],
  ['explogomaybe', E.explogomaybe], ['destroy', B.destroy],
];

// ----- variants: objects and table entries written at the routine's entry -----

// a small deterministic generator for the variants' choices
const rng = (k) => { let x = (Math.imul(k + 1, 2654435761) ^ 0x9e3779b9) >>> 0; return (n) => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return (x >>> 8) % n; }; };

const ALIEN_FLAGS = [0, 0x20000000, 0x80000000, 0xa0000000, 0x40, 0x0000ff00, 0x00200040, 0x01000000];
const STRENGTHS = [12 << 8, 1 << 8, 0, 255 << 8, 100];

// one object into the table at its end (entries from the last on are free in the recorded games)
function putObject(p, slot, type, x, y, xs, ys, flags, strength) {
  (p.tags ??= []).push(`${type}@${(x - p.x) >> 8},${(y - p.y) >> 8} v${xs},${ys} f${flags.toString(16)} s${strength}`);
  const al = p.get('aladr'), n = p.cpu.read32(al) | 0;
  const e = al + 4 + (n - 1 - slot) * K.alentlen;
  [type, x, y, xs, ys, flags, strength, 0].forEach((w, i) => p.cpu.write32(e + 4 * i, w));
  return e;
}

// a platform's flags: width in the high half, height in the low, in pixels
const PLATFLAGS = [(32 << 16) | 8, (16 << 16) | 16, (48 << 16) | 8, (32 << 16) | 4, 0];

export const VARIANTS = [
  // objects of every type near the player
  { name: 'objects', at: 'moval', every: 1, apply: (p, k) => {
    const rnd = rng(k);
    p.set('rnseed', (rnd(1 << 30) << 2) ^ rnd(1 << 20));
    for (let slot = 0; slot < 4; slot++) {
      const type = slot === 0 ? 1 + (k % 31) : 1 + rnd(31);
      const dx = (rnd(180) - 90) << 8, dy = (rnd(100) - 60) << 8;
      const xs = pick([0, 0, 40, -40, 300, -300, 1 << 9], rnd(7)), ys = pick([0, 0, 40, -40, 600, -300, 1 << 11], rnd(7));
      let flags = pick(ALIEN_FLAGS, rnd(8)) | rnd(0x4000);
      if (type >= 3 && type <= 11) flags = pick(PLATFLAGS, rnd(5));
      else if (type === K.Decoration) flags = (rnd(30) << 16) | rnd(40);
      else if (type === K.Extender) flags = pick([K.extendno, K.extendno | 0x100, 0x20], rnd(3));
      else if (type === K.Flyingbonus || type === K.Dyingbonus) flags = (rnd(20) << 16) | rnd(4);
      else if (type === K.Scoreobj) flags = 0xf60 + (rnd(5) << 8) + rnd(8);
      else if (type === K.Booby || type === K.Ember) flags = rnd(150);
      else if (type === 1) flags = rnd(60) << 2;
      const strength = type >= K.Alien1 ? pick(STRENGTHS, rnd(5)) : (type === K.Flyingbonus || type === K.Dyingbonus ? K.bonuslow + rnd(20) : rnd(120));
      putObject(p, slot, type, p.x + dx, p.y + dy, xs, ys, flags, strength);
    }
    p.set('extending', pick([0, 0, 5], k >> 3));
    if (k % 6 === 5) p.set('plstrength', pick([100 << 8, 1 << 8, 0], k >> 2));
  } },
  // an object standing on something: a floor of blocks under it, so the wander and landing paths are reached
  { name: 'on-floor', at: 'moval', every: 2, apply: (p, k) => {
    const rnd = rng(k + 1000);
    for (let slot = 0; slot < 3; slot++) {
      const type = pick([3, 4, 5, 7, 11, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 31], rnd(16));
      const dx = (rnd(120) - 60) << 8, dy = (rnd(40) - 20) << 8;
      const x = p.x + dx, y = p.y + dy;
      // blocks under the object, and a wall to one side
      const t = p.tile(x, y + (10 << 8));
      for (let i = -1; i <= 2; i++) p.put(t + (p.w * 2) + i, pick([K.blim + 2, 5, 0, K.platblim], rnd(4)));
      if (k % 3 === 0) p.put(t + 2 + p.w, K.blim + 1);
      if (k % 4 === 1) p.put(t - 1 - p.w, K.blim + 1);
      putObject(p, slot, type, x, y, pick([0, 300, -300, 40], rnd(4)), pick([0, 100, 700, -500], rnd(4)),
        type >= 3 && type <= 11 ? pick(PLATFLAGS, rnd(5)) : (rnd(0x10000) | pick(ALIEN_FLAGS, rnd(8))), pick(STRENGTHS, rnd(5)));
    }
    p.set('rnseed', rnd(1 << 30) * 3);
  } },
  // aliens close enough to the player to touch him and to fire at him; a player strength at the edge
  { name: 'contact', at: 'moval', every: 2, apply: (p, k) => {
    const rnd = rng(k + 2000);
    for (let slot = 0; slot < 3; slot++) {
      const type = pick([K.Alien1, K.Alien1 + 1, K.Alien1 + 2, K.Alien1 + 3, K.Alien1 + 4, K.Alien1 + 5, K.Alien1 + 6, K.Alien1 + 7,
        K.Alien1 + 8, K.Alien1 + 9, K.Alien1 + 10, K.Alien1 + 11, K.Alien1 + 12, K.Alien1 + 13, 1], rnd(15));
      putObject(p, slot, type, p.x + ((rnd(40) - 20) << 8), p.y + ((rnd(30) - 15) << 8), pick([0, 100, -100], rnd(3)), pick([0, 50], rnd(2)),
        pick(ALIEN_FLAGS, rnd(8)) | rnd(0x100), pick([300, 1 << 8, 12 << 8], rnd(3)));
    }
    p.set('rnseed', pick([0, 1, 0x40000000, 0x7fffffff], k >> 1) ^ (rnd(1 << 30)));
    p.set('plstrength', pick([100 << 8, 100, 5000, 0x2000], k >> 2));
    p.set('framectr', pick([0, 8, 16, 24, 5], k >> 3));
  } },
  // far away: the aliens that go to sleep
  { name: 'far', at: 'moval', every: 4, apply: (p, k) => {
    const rnd = rng(k + 3000);
    for (let slot = 0; slot < 3; slot++) {
      const type = K.Alien1 + rnd(14);
      const far = pick([K.sleeprange, K.sleeprange * 2, K.sleeprange * 4, K.sleeprange - 100], rnd(4)) + rnd(3000);
      const dx = (rnd(2) ? far : -far), dy = pick([0, far, -far], rnd(3));
      putObject(p, slot, type, p.x + dx, Math.max(K.ylowlim + 400, p.y + dy), pick([0, 100], rnd(2)), 0, rnd(0x10000), pick(STRENGTHS, rnd(5)));
    }
    p.set('rnseed', rnd(1 << 30));
  } },
  // the bullet table: bullets of every sprite near the player, near an alien's box, over blocks
  { name: 'bullets', at: 'bullets', every: 1, apply: (p, k) => {
    const rnd = rng(k + 4000);
    const bu = p.get('buladr');
    for (let slot = 0; slot < 4; slot++) {
      const e = bu + 4 + slot * K.bulentlen;
      const sprite = K.bulspritebase + rnd(15);
      const x = p.x + ((rnd(60) - 30) << 8), y = p.y + ((rnd(60) - 30) << 8);
      const flags = pick([1 << 24, 1 << 22, (1 << 21) | (1 << 10), (1 << 24) | (0b1001 << 12), (1 << 24) | (1 << 13), 1 << 21, rnd(1 << 26)], rnd(7));
      [sprite, x, y, pick([0, 300, -300, 1 << 10], rnd(4)), pick([0, 300, -300, 1 << 10], rnd(4)), flags].forEach((w, i) => p.cpu.write32(e + 4 * i, w));
      // over blocks: a bullet in a wall
      if (k % 3 === 0 && slot === 0) p.put(p.tile(x, y), pick([K.blim + 1, 5, K.bomblowlim, K.gaslowlim, K.targetlowlim], rnd(5)));
    }
    p.set('bulctr', 0);
    p.set('rnseed', rnd(1 << 30));
    if (k % 5 === 4) p.set('plstrength', pick([100 << 8, 1 << 8], k >> 2));
  } },
  // the projectile table: projectiles of the player's weapons, over blocks, bombs, targets, aliens
  { name: 'projectiles', at: 'project', every: 1, apply: (p, k) => {
    const rnd = rng(k + 5000);
    const pr = p.get('projadr');
    for (let slot = 0; slot < 4; slot++) {
      const e = pr + 4 + slot * K.projentlen;
      const sprite = rnd(40);
      const x = p.x + ((rnd(80) - 40) << 8), y = p.y + ((rnd(50) - 25) << 8);
      const flags = pick([1 << 22, (1 << 22) | rnd(0x400), rnd(1 << 26), 1 << 24, (3 << 16) | rnd(64)], rnd(5));
      [sprite, x, y, pick([0, 600, -600, 1 << 10, 40], rnd(5)), pick([0, 600, -600, 1 << 10], rnd(4)), flags].forEach((w, i) => p.cpu.write32(e + 4 * i, w));
      if (slot < 2) p.put(p.tile(x + 400, y), pick([K.blim + 1, 5, K.bomblowlim + rnd(8), K.fuelairno, K.targetlowlim + rnd(16), K.atomlowlim, K.crumblestandlowlim + rnd(8), 0, K.eleclowlim + rnd(8)], rnd(9)));
    }
    p.set('projctr', 0);
    p.set('rnseed', rnd(1 << 30));
    p.set('plweapontype', rnd(18));
  } },
  // the aliens' box table: an alien's box for the bullets and projectiles to hit
  { name: 'alien-boxes', at: 'bullets', every: 3, apply: (p, k) => {
    const rnd = rng(k + 6000);
    const al = p.get('aladr'), n = p.cpu.read32(al) | 0;
    const ptr = p.get('bulcolchptr');
    for (let i = 0; i < 2; i++) {
      const obj = al + 4 + (n - 1 - i) * K.alentlen + 4;
      const x = p.x + ((rnd(60) - 30) << 8), y = p.y + ((rnd(50) - 25) << 8);
      p.cpu.write32(obj - 4, K.Alien1 + rnd(14)); p.cpu.write32(obj, x); p.cpu.write32(obj + 4, y);
      [obj - 4, x - (16 << 8), y - (16 << 8), x + (16 << 8), y + (16 << 8)].forEach((w, j) => p.cpu.write32(ptr + i * 20 + 4 * j, w));
      p.cpu.write32(obj + 20, pick(STRENGTHS, rnd(5)));
    }
    p.set('bulcolchptr', ptr + 40);
  } },
  // alfire: aliens' bullets over the player
  { name: 'alfire', at: 'alfire', every: 2, apply: (p, k) => {
    const rnd = rng(k + 7000);
    const bu = p.get('buladr');
    for (let slot = 0; slot < 3; slot++) {
      const e = bu + 4 + slot * K.bulentlen;
      [K.bulspritebase + rnd(15), p.x + ((rnd(20) - 10) << 8), p.y + ((rnd(30) - 10) << 8), pick([0, 100], rnd(2)), pick([0, 100], rnd(2)), pick([1 << 24, 1 << 22], rnd(2))]
        .forEach((w, i) => p.cpu.write32(e + 4 * i, w));
    }
    p.set('plstrength', pick([100 << 8, 1 << 8, 0x2000], k >> 1));
  } },
  // the fuel-air clouds
  { name: 'fuel-air-clouds', at: 'fuelairproc', every: 1, apply: (p, k) => {
    const rnd = rng(k + 8000);
    const t = p.get('fueltabread');
    let a = p.tile(p.x + ((rnd(40) - 20) << 8), p.y);
    const cells = 1 + rnd(5);
    for (let i = 0; i < cells; i++) {
      p.put(a, K.gaslowlim + (i & 1));
      p.cpu.write32(t + 4 * i, a);
      a += pick([1, 2, p.w, 1 - p.w], rnd(4));
    }
    p.cpu.write32(t + 4 * cells, 0);
    p.set('fueltabctr', 1 + rnd(K.fuelairduration));
    p.set('fuelairlastframe', p.get('framectr') - pick([0, 10, 30], rnd(3)));
  } },
  // markers on the board's edge ring: sleeping aliens waking, bad markers
  { name: 'markers', at: 'wakeupal', every: 1, apply: (p, k) => {
    const rnd = rng(k + 9000);
    for (let i = 0; i < 8; i++) {
      p.put(p.tile(p.x + ((rnd(24) - 12) << 12) , p.y + ((rnd(20) - 10) << 12)), pick([240, 241, 245, 253, 254, 200, 193, 194, 252], rnd(9)));
    }
  } },
];

// ----- variants aimed at the paths the plain ones rarely reach -----
VARIANTS.push(
  // projectiles inside an alien's box (hit it, wear its strength down, kill it), and ones off the screen
  { name: 'projectile-hits-alien', at: 'project', every: 1, apply: (p, k) => {
    const rnd = rng(k + 10000);
    const pr = p.get('projadr');
    let ptr = p.get('bulcolchptr');
    for (let i = 0; i < 3; i++) {
      const x = p.x + ((rnd(60) - 30) << 8), y = p.y + ((rnd(40) - 20) << 8);
      const e = putObject(p, i, K.Alien1 + rnd(14), x, y, 0, 0, rnd(0x100), pick([1 << 8, 100, 20 << 8, 3, 0x7fff << 8, 0], rnd(6)));
      [e, x - (16 << 8), y - (16 << 8), x + (16 << 8), y + (16 << 8)].forEach((w, j) => p.cpu.write32(ptr + 4 * j, w));
      ptr += 20;
      const q = pr + 4 + i * K.projentlen;
      [rnd(40), x + ((rnd(20) - 10) << 8), y + ((rnd(20) - 10) << 8), pick([0, 40, -40], rnd(3)), pick([0, 40, -40], rnd(3)),
        pick([1 << 22, (1 << 22) | (1 << 15), (1 << 22) | (1 << 9), rnd(1 << 26)], rnd(4))].forEach((w, j) => p.cpu.write32(q + 4 * j, w));
    }
    p.set('bulcolchptr', ptr);
    p.set('projctr', 0);
    p.set('plweapontype', rnd(18));
    p.set('rnseed', rnd(1 << 30));
  } },
  { name: 'projectile-offscreen', at: 'project', every: 2, apply: (p, k) => {
    const rnd = rng(k + 11000);
    const pr = p.get('projadr');
    for (let i = 0; i < 3; i++) {
      const q = pr + 4 + i * K.projentlen;
      const x = pick([-(3 << 8), p.get('xposmax') + (4 << 8), p.x + (rnd(60) << 8)], rnd(3));
      const y = pick([K.ylowlim - (3 << 8), p.get('yposmax') + (4 << 8), p.y + (rnd(40) << 8)], rnd(3));
      [rnd(40), x, y, pick([0, 500, -500], rnd(3)), pick([0, 500, -500], rnd(3)), pick([1 << 22, rnd(1 << 26)], rnd(2))].forEach((w, j) => p.cpu.write32(q + 4 * j, w));
    }
    p.set('projctr', 0);
    p.set('plweapontype', rnd(18));
  } },
  // projectiles over the special tiles: special crumble (with the weapon it takes), translucent, bombs, targets
  { name: 'projectile-tiles', at: 'project', every: 1, apply: (p, k) => {
    const rnd = rng(k + 12000);
    const pr = p.get('projadr');
    const tiles = [K.spcrumblelowlim, K.spcrumblehighlim, K.translowlim, K.transhighlim, K.bomblowlim + rnd(8), K.atomlowlim + rnd(4), K.fuelairno, K.fuelairno + 1,
      K.targetlowlim + rnd(16), K.powertarget + rnd(4), K.gaslowlim, K.crumblestandlowlim + rnd(8), K.eleclowlim + rnd(8), K.shutdownno, K.extendno, 7, K.blim + 2, K.bonuslow + rnd(10), K.neuronlowlim, K.neuronhighlim];
    for (let i = 0; i < 3; i++) {
      const q = pr + 4 + i * K.projentlen;
      const x = p.x + ((rnd(40) - 20) << 8), y = p.y + ((rnd(30) - 15) << 8);
      const xs = pick([0, 200, -200, 700], rnd(4));
      [rnd(40), x, y, xs, pick([0, 200], rnd(2)), pick([1 << 22, (1 << 22) | (1 << 9), (1 << 22) | (1 << 15), rnd(1 << 26)], rnd(4))].forEach((w, j) => p.cpu.write32(q + 4 * j, w));
      p.put(p.tile(x + xs, y), pick(tiles, rnd(tiles.length)));
      p.put(p.tile(x, y), pick(tiles, rnd(tiles.length)));
    }
    p.set('projctr', 0);
    p.set('plweapontype', pick([5, 5, 0, 12, 13, 17, K.rockbase, K.rockbase + 1], rnd(8)));
    p.set('rnseed', rnd(1 << 30));
  } },
  // embers and booby traps going into bombs, atom bombs, fuel-air, gas, targets
  { name: 'ember-bombs', at: 'moval', every: 1, apply: (p, k) => {
    const rnd = rng(k + 13000);
    const tiles = [K.bomblowlim + rnd(8), K.bomblowlim + rnd(8), K.atomlowlim + rnd(4), K.fuelairno, K.fuelairno + 1, K.gaslowlim, K.gaslowlim + 1,
      K.targetlowlim + rnd(16), K.boobylowlim + rnd(4), K.blim + 3, 7, 0];
    for (let i = 0; i < 3; i++) {
      const x = p.x + ((rnd(50) - 25) << 8), y = p.y + ((rnd(30) - 15) << 8);
      const xs = pick([0, 300, -300, 1 << 9], rnd(4)), ys = pick([0, 300, -300, 40], rnd(4));
      putObject(p, i, pick([K.Ember, K.Booby, K.Ember], rnd(3)), x, y, xs, ys, rnd(150), 0);
      p.put(p.tile(x + xs, y), pick(tiles, rnd(tiles.length)));
      p.put(p.tile(x + xs, y + ys), pick(tiles, rnd(tiles.length)));
      p.put(p.tile(x, y), pick(tiles, rnd(tiles.length)));
    }
  } },
  // an object on a platform's tiles: carried by it (plattoobj)
  { name: 'on-platform', at: 'moval', every: 2, apply: (p, k) => {
    const rnd = rng(k + 14000);
    for (let i = 0; i < 3; i++) {
      const x = p.x + ((rnd(60) - 30) << 8), y = p.y + ((rnd(30) - 15) << 8);
      const t = p.tile(x, y + (10 << 8));
      for (let d = -1; d <= 2; d++) {
        p.put(t + p.w * 2 + d, pick([K.platlowlim, K.platlowlim + 1, K.platlowlim + 2, 0], rnd(4)));
        p.put(t + p.w + d, pick([0, 0, K.blim + 1], rnd(3)));
      }
      putObject(p, i, pick([K.Alien1 + 1, K.Alien1 + 2, K.Alien1 + 3, K.Alien1 + 4, K.Alien1 + 6, K.Alien1 + 8], rnd(6)), x, y, pick([0, 100, -100], rnd(3)), pick([0, 100], rnd(2)), rnd(0x100), 1 << 14);
    }
  } },
  // destroy on a tile of each kind (run directly: R0 the board address of the tile)
  { name: 'destroy-tiles', at: 'plmove', run: 'destroy', every: 5, apply: (p, k) => {
    const rnd = rng(k + 15000);
    const tiles = [K.bonuslow + rnd(10), K.bonushigh, K.targetlowlim + rnd(16), K.powertarget + rnd(4), K.crumblestandlowlim + rnd(8), K.crumblestandhighlim,
      K.gaslowlim, K.bomblowlim + rnd(8), K.atomlowlim + rnd(4), K.fuelairno, K.fuelairno + 1, K.eleclowlim + rnd(4), K.neuronlowlim + rnd(4), 7, 0, K.blim + 1];
    const a = p.tile(p.x + ((rnd(30) - 15) << 8), p.y + ((rnd(20) - 10) << 8));
    p.put(a, pick(tiles, rnd(tiles.length)));
    p.put(a + 1, pick(tiles, rnd(tiles.length)));
    p.cpu.r[0] = a;
    p.set('rnseed', rnd(1 << 30));
    return `destroy tile ${p.cpu.read8(a)}`;
  } },
);

VARIANTS.push(
  // rockets (their own sprites, with the pair and burst flags) over aliens and over neurons
  { name: 'rockets', at: 'project', every: 1, apply: (p, k) => {
    const rnd = rng(k + 16000);
    const pr = p.get('projadr');
    let ptr = p.get('bulcolchptr');
    for (let i = 0; i < 3; i++) {
      const x = p.x + ((rnd(40) - 20) << 8), y = p.y + ((rnd(30) - 15) << 8);
      const q = pr + 4 + i * K.projentlen;
      const sprite = K.rocketspriteno + rnd(K.rocketspritelim - K.rocketspriteno + 1);
      const flags = pick([0, 0, 1 << 22], rnd(3)) | (rnd(2) << 11) | (rnd(2) << 12) | (rnd(2) << 13) | (rnd(2) << 14) | (rnd(2) << 15) | (rnd(2) << 10) | rnd(1 << 10);
      [sprite, x, y, pick([0, 400, -400], rnd(3)), pick([0, 400, -400], rnd(3)), flags].forEach((w, j) => p.cpu.write32(q + 4 * j, w));
      if (i === 0) {
        const e = putObject(p, 0, K.Alien1 + rnd(14), x, y, 0, 0, 0, pick([1 << 8, 20 << 8, 0], rnd(3)));
        [e, x - (16 << 8), y - (16 << 8), x + (16 << 8), y + (16 << 8)].forEach((w, j) => p.cpu.write32(ptr + 4 * j, w));
        ptr += 20;
      } else p.put(p.tile(x, y), pick([K.neuronlowlim, K.neuronhighlim, K.neuronlowlim + 2, K.bomblowlim, K.targetlowlim], rnd(5)));
    }
    p.set('bulcolchptr', ptr);
    p.set('projctr', 0);
    p.set('plweapontype', pick([K.rockbase, K.rockbase + 1, 12, 17], rnd(4)));
    p.set('rnseed', rnd(1 << 30));
  } },
  // restoreal with a valid save area: the player's words, then objects of types up to 32, then -1
  { name: 'restore-valid', at: 'plmove', run: 'restoreal', every: 10, apply: (p, k) => {
    const rnd = rng(k + 17000);
    let a = VARS + K.saveareaofs;
    const put = (w) => { p.cpu.write32(a, w); a += 4; };
    put(0x4b4f7349);
    for (let i = 0; i < 6; i++) put(rnd(1 << 20));
    const count = 1 + rnd(6);
    for (let i = 0; i < count; i++) { put(1 + rnd(31)); for (let j = 1; j < 8; j++) put(rnd(1 << 18)); }
    put(-1);
    p.set('bonusstore', rnd(16)); p.set('plweaponstore', rnd(18));
    return `${count} objects`;
  } },
);

// the objects a variant wrote are noted with the first differences
for (const x of VARIANTS) { const f = x.apply; x.apply = (p, k) => { f(p, k); return p.tags?.join(' | '); }; }

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const outFile = process.argv[2] ?? join(ROOT, 'evidence/m4/world-parity.json');
  const only = process.env.M4_ONLY?.split(',');
  const runs = {};
  for (const sc of SCENARIOS.filter((s) => !only || only.includes(s.id))) {
    const t0 = Date.now();
    runs[sc.id] = runPlayerParity(sc, { routines: ROUTINES, variants: VARIANTS, limit: Number(process.env.M4_LIMIT ?? 400) });
    const bad = Object.entries(runs[sc.id].routines).filter(([, s]) => s.differing);
    console.log(`${sc.id}: ${Date.now() - t0} ms; differing: ${bad.map(([n, s]) => `${n} ${s.differing}/${s.compared}`).join(', ') || 'none'}`);
    for (const [n, s] of bad) console.log(' ', n, JSON.stringify(s.first[0]).slice(0, 700));
    for (const [n, s] of Object.entries(runs[sc.id].variants)) if (s.differing) console.log(`  variant ${n}: ${s.differing}/${s.compared}`, JSON.stringify(s.first[0]).slice(0, 700));
  }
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
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify({ comparisons, differing, routines: total, variants,
    scenarios: Object.fromEntries(Object.entries(runs).map(([id, r]) => [id, { routines: Object.fromEntries(Object.entries(r.routines).map(([n, s]) => [n, { calls: s.calls, compared: s.compared, differing: s.differing, first: s.first }])), variants: r.variants }])) }, null, 1) + '\n');
}
void VARS; void VARDEFS;
