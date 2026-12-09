// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The player's projectiles (specs/port-map.md, projectiles.js row): project (the handler, with foundproj for each live
// projectile), makeproj, and the explosions and splits that bullets and projectiles share. D2:nnnnn are D2 line numbers;
// the register file convention is board.js's.
//
// The projectile table (projadr) starts with its entry count, then projentlen-byte entries: sprite, x, y, x speed,
// y speed, flags. projctr is where the next search starts.

import { K } from './d2.js';
import { codeAt } from './ram.js';
import { fntranslate } from './board.js';
import { bulcolcheck } from './collision.js';
import { destroy, elecdestroy } from './board.js';
import { explogo, explogonopyro, explogonopyroquiet, explogomaybe } from './explosions.js';
import { makeobj } from './objects.js';
import { bankAt } from './render.js';

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;

// makeproj (D2:8745-8970): a projectile R4 (sprite) at R0, R1 moving R2, R3 with flags R5 in the first free entry from
// projctr on, wrapping round once. Returns true when the table is full (V set; R0-R5 kept).
export function makeproj(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = r.slice(0, 6);
  r[10] = v.projadr;
  r[9] = m.ldr(r[10]); r[10] = r[10] + 4;
  r[8] = v.projctr;
  r[1] = K.projentlen;
  r[0] = Math.imul(r[8], r[1]);
  r[10] = r[10] + r[0];
  r[9] = r[9] - r[8];
  let found = false;
  do { // loop42
    r[0] = m.ldr(r[10]); r[10] = r[10] + K.projentlen;
    if (r[0] === 0) { found = true; break; }
    r[8] = r[8] + 1;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
  if (!found) {
    r[10] = v.projadr;
    r[9] = v.projctr;
    r[10] = r[10] + 4;
    do { // loop43
      r[0] = m.ldr(r[10]); r[10] = r[10] + K.projentlen;
      if (r[0] === 0) { found = true; break; }
      r[8] = r[8] + 1;
      r[9] = r[9] - 1;
    } while (r[9] > 0);
  }
  r.set(s, 0);
  if (!found) return true;
  // foundmakeproj
  r[10] = r[10] - K.projentlen;
  if (r[5] < 1 << 16) r[5] = r[5] | (1 << 22);
  m.str(r[10], r[4]); r[10] = r[10] + 4; // STMIA R10!,{R4}
  m.str(r[10], r[0]); m.str(r[10] + 4, r[1]); m.str(r[10] + 8, r[2]); m.str(r[10] + 12, r[3]); m.str(r[10] + 16, r[5]);
  r[9] = v.projadr;
  r[9] = m.ldr(r[9]);
  r[8] = r[8] + 1;
  while (r[8] >= r[9]) r[8] = r[8] - r[9]; // loop45
  v.projctr = r[8];
  return false;
}

// the speed limit on R2 and R3 (CMP #speedlim, MOVGT; CMN #speedlim, MVNLT: the low limit is one more than the high)
export function clampspeed(g) {
  const r = g.r;
  for (const i of [2, 3]) {
    if (r[i] > K.speedlim) r[i] = K.speedlim;
    const sum = (r[i] + K.speedlim) | 0; // CMN: LT is N != V
    const lt = (sum < 0) !== (((r[i] ^ sum) & (K.speedlim ^ sum)) < 0);
    if (lt) r[i] = ~K.speedlim;
  }
}

// project (D2:6875-6950): every live projectile is moved, hits what it meets, and is drawn (the bloke's sprites are
// the area)
export function project(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[3] = v.blokeadr;
  r[4] = v.fspareat;
  g.fsp.area = bankAt(g, r[3]);
  r[11] = v.projadr;
  r[9] = m.ldr(r[11]); r[11] = r[11] + 4;
  do { // loop41
    r[0] = m.ldr(r[11]); r[11] = r[11] + K.projentlen;
    if (r[0] !== 0) foundproj(g);
    r[9] = r[9] - 1;
  } while (r[9] > 0);
}

// foundproj (D2:6955-7220 and on): the projectile whose entry ends at R11. Keeps R9 and R11.
function foundproj(g) {
  const s9 = g.r[9], s11 = g.r[11];
  foundprojbody(g);
  g.r[9] = s9; g.r[11] = s11;
}

function foundprojbody(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[11] = r[11] - (K.projentlen - 4);
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4); r[2] = m.ldr(r[11] + 8); r[3] = m.ldr(r[11] + 12); r[4] = m.ldr(r[11] + 16);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  r[5] = v.xposmax;
  r[6] = v.yposmax;
  if (!(r[0] > K.xlowlim && r[5] > r[0] && r[1] > K.ylowlim && r[6] > r[1])) { projoffscr(g); return; }
  if (r[4] & (1 << 15)) {
    r[2] = r[2] + (r[2] >> 4);
    r[3] = r[3] + (r[3] >> 4);
  }
  clampspeed(g);
  r[4] = r[4] - (1 << 16); // decrement the life counter
  if (r[4] < 0) { projdestroy(g); return; } // out of time
  if (bulcolcheck(g)) { projhital(g); return; }
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]); m.str(r[11] + 16, r[4]);
  fntranslate(g);
  r[1] = m.ldrb(r[0]);
  if (r[1] >= 16) { projhit(g); return; }
  projhitins(g);
}

// projhitins (D2:7140-7220): the projectile drawn, unless the aliens are not being plotted (masterplotal)
function projhitins(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[1] = v.masterplotal;
  if (r[1] === 0) return;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4);
  r[3] = v.xpos;
  r[4] = v.ypos;
  r[1] = r[1] >> 8;
  r[2] = r[2] >> 8;
  r[1] = r[1] - (r[3] >> 8);
  r[2] = r[2] - (r[4] >> 8);
  r[1] = r[1] + K.xofs;
  r[2] = r[2] + K.yofs;
  r[0] = m.ldr(r[11] - 4);
  g.fsp.plot(r[0], r[1], r[2]);
}

// projhit (D2:7225-7420): R0 the board address of the tile hit, R1 the tile. Glass and the like let a plain projectile
// through (projhitins) unless bit 9; the special crumbling blocks go to a rocket of weapon 5; the projectile goes and
// destroy deals with the tile; atom rockets, rockets and explosive projectiles then explode.
function projhit(g) {
  const r = g.r, m = g.ram, v = g.v;
  if (r[1] >= K.translowlim && r[1] <= K.transhighlim) {
    r[1] = m.ldr(r[11] + 16);
    if (!(r[1] & (1 << 9))) { projhitins(g); return; }
  }
  // projhitcont
  if (r[1] >= K.spcrumblelowlim && r[1] <= K.spcrumblehighlim) {
    r[2] = v.plweapontype;
    if (r[2] === 5) {
      r[1] = 0;
      m.strb(r[0], r[1]);
      const s0 = r[0], s11 = r[11];
      r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4);
      r[3] = 0; r[4] = 0; r[5] = 0; r[10] = 0;
      explogo(g);
      r[0] = s0; r[11] = s11;
    }
  }
  // nospcrumble
  r[1] = 0;
  m.str(r[11] - 4, r[1]);
  {
    const s0 = r[0], s11 = r[11];
    destroy(g);
    r[1] = s0; r[11] = s11;
  }
  r[0] = m.ldr(r[11] + 16);
  if (r[0] & (1 << 9)) { atomrocket(g); return; }
  if (r[0] & (1 << 11)) { causeexplonopyro(g); return; }
  if (r[0] & (1 << 15)) { causeexplo(g); return; }
}

// projdestroy (D2:7425-7460): out of time: it may split (bit 10); it goes
function projdestroy(g) {
  const r = g.r, m = g.ram;
  r[0] = m.ldr(r[11] + 16);
  if (r[0] & (1 << 10)) { projsplit(g); return; }
  projoffscr(g);
}

// projoffscr (D2:7445-7460): the entry cleared
export function projoffscr(g) {
  g.r[0] = 0;
  g.ram.str(g.r[11] - 4, g.r[0]);
}

// atomrocket (D2:7470-7630): R1 the tile's board address. A solid block takes the explosion; anything else is cleared
// first: an electric fence or target with its fence (elecdestroy), but a neuron tile is not, and the tile goes
function atomrocket(g) {
  const r = g.r, m = g.ram;
  r[0] = m.ldrb(r[1]);
  if (r[0] >= K.solidlowlim && r[0] <= K.solidhighlim) { causeexplo(g); return; }
  // atomdest
  let elec = r[0] >= K.eleclowlim && r[0] <= K.elechighlim;
  if (!elec && r[0] >= K.targetlowlim && r[0] <= K.targethighlim) elec = true;
  if (elec) { // elecatom
    r[5] = r[1];
    const s1 = r[1], s11 = r[11];
    elecdestroy(g);
    r[1] = s1; r[11] = s11;
  }
  // noelecatom2
  if (r[0] >= K.neuronlowlim && r[0] <= K.neuronhighlim) { causeexplo(g); return; }
  r[0] = 0; // notreasatom
  m.strb(r[1], r[0]);
  causeexplo(g);
}

// projhital (D2:7645-7815): the projectile hit an alien (R6 its table entry's first word, the alien's address): the
// alien loses strength (four times as much from a rocket) and the projectile goes; an alien out of strength drops a
// bonus (Flyingbonus, one of eight chosen by its type and chance) and explodes
function projhital(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldr(r[6] + 24);
  r[1] = m.ldr(r[11] + 16);
  if (r[1] & (1 << 15)) r[0] = r[0] - (K.bulletloss << 2); else r[0] = r[0] - K.bulletloss;
  m.str(r[6] + 24, r[0]);
  r[1] = 0;
  m.str(r[11] - 4, r[1]);
  if (r[0] > 0) return;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4); r[3] = m.ldr(r[11] + 8);
  r[3] = r[3] >> 2;
  r[4] = ~(1 << 10);
  r[5] = 0x200 << 16;
  r[0] = m.ldr(r[6]);
  r[6] = v.rnseed;
  r[6] = r[6] ^ ror(r[6], 12);
  r[6] = r[6] + 237;
  v.rnseed = r[6];
  r[6] = r[6] & 7;
  r[0] = r[0] - K.Alien1;
  if (r[0] < 0) r[0] = 0;
  r[6] = r[6] + r[0];
  r[6] = r[6] + K.bonuslow;
  if (r[6] > K.bonushigh) r[6] = K.bonushigh - 3;
  if (r[6] < K.bonuslow) r[6] = K.bonuslow;
  r[0] = K.Flyingbonus;
  makeobj(g);
  r[0] = m.ldr(r[11] + 16);
  if (r[0] & (1 << 15)) causeexplo(g); else causeexplonopyro(g);
}

// causeexplo (D2:7840-7890): the explosion where the projectile was (its position less its speed), in the stationary
// frame, with embers by chance (explogomaybe)
function causeexplo(g) {
  const r = g.r, m = g.ram;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4); r[3] = m.ldr(r[11] + 8); r[4] = m.ldr(r[11] + 12);
  r[1] = r[1] - r[3];
  r[2] = r[2] - r[4];
  r[2] = r[2] - (8 << 8);
  r[3] = 0; r[4] = 0; r[5] = 0;
  r[10] = 1;
  explogomaybe(g);
}

// causeexplonopyro (D2:7895-7945): the same without embers
function causeexplonopyro(g) {
  const r = g.r, m = g.ram;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4); r[3] = m.ldr(r[11] + 8); r[4] = m.ldr(r[11] + 12);
  r[1] = r[1] - r[3];
  r[2] = r[2] - r[4];
  r[2] = r[2] - (8 << 8);
  r[3] = 0; r[4] = 0; r[5] = 0;
  r[10] = 1;
  explogonopyro(g);
}

// causeexplobullet (D2:7960-8060): a bullet's blast: two small explosions flung out at right angles to each other (one
// quiet), a sixteenth of its speed
export function causeexplobullet(g) {
  const r = g.r, m = g.ram;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4); r[3] = m.ldr(r[11] + 8); r[4] = m.ldr(r[11] + 12);
  r[1] = r[1] - r[3];
  r[2] = r[2] - r[4];
  r[2] = r[2] - (8 << 8);
  r[3] = r[3] >> 4;
  r[4] = r[4] >> 4;
  r[5] = 0;
  r[10] = 0;
  const s = [r[0], r[1], r[2], r[3], r[4], r[5], r[10]];
  r[6] = r[3] + r[4];
  r[4] = r[4] - r[3];
  r[3] = r[6];
  explogonopyroquiet(g);
  [r[0], r[1], r[2], r[3], r[4], r[5], r[10]] = s;
  r[6] = r[3] - r[4];
  r[4] = r[4] + r[3];
  r[3] = r[6];
  explogonopyro(g);
}

// projsplit (D2:8125-8335): a projectile that splits (bit 10) makes five or three small ones (projsplittab) at half its
// speed (more, or fewer, by its other flags); a rocket splits into a burst or a pair
function projsplit(g) {
  const r = g.r, m = g.ram;
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4); r[2] = m.ldr(r[11] + 8); r[3] = m.ldr(r[11] + 12);
  r[2] = r[2] >> 1;
  r[3] = r[3] >> 1;
  r[5] = m.ldr(r[11] + 16);
  if (r[5] & (1 << 15)) { rocketsplit(g); return; }
  r[7] = m.ldr(r[11] - 4);
  r[4] = K.projsmallno;
  r[6] = 1 << 22;
  r[10] = codeAt('projsplittab');
  r[9] = 5;
  if (!(r[5] & (1 << 14))) { r[10] = r[10] + 8; r[9] = 3; } else r[4] = r[4] + 1;
  if (!(r[5] & (1 << 13))) r[2] = r[2] >> 1;
  if (r[5] & (1 << 12)) { r[4] = K.projsmallno + 2; r[2] = r[2] << 2; }
  if (r[5] & (1 << 11)) { r[6] = r[6] | (1 << 15); r[4] = K.projsmallno + 3; }
  r[5] = r[6];
  splitloop(g);
  r[0] = 0;
  m.str(r[11] - 4, r[0]);
}

// the loop of projsplit and rocketburst (loop76, loop77): R9 projectiles, R6, R7 the next pair of the table at R10 added
// to the speed
function splitloop(g) {
  const r = g.r, m = g.ram;
  do {
    r[6] = m.ldr(r[10]); r[7] = m.ldr(r[10] + 4); r[10] = r[10] + 8;
    const s = [r[0], r[1], r[2], r[3], r[4], r[5], r[9], r[10], r[11]];
    r[2] = r[2] + r[6];
    r[3] = r[3] + r[7];
    makeproj(g);
    [r[0], r[1], r[2], r[3], r[4], r[5], r[9], r[10], r[11]] = s;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
}

// rocketsplit (D2:8400-8530): a rocket bursts into five (rocketbursttab) or, with bit 14, splits into a pair
function rocketsplit(g) {
  const r = g.r, m = g.ram;
  if (r[5] & (1 << 14)) { rocketpair(g); return; }
  r[4] = K.projsmallno + 3; // rocketburst
  r[2] = r[2] >> 3;
  r[3] = r[3] >> 3;
  r[5] = 1 << 22;
  r[5] = r[5] | (1 << 15);
  r[5] = r[5] | (1 << 11);
  r[10] = codeAt('rocketbursttab');
  r[9] = 5;
  splitloop(g);
  r[0] = 0;
  m.str(r[11] - 4, r[0]);
  causeexplonopyro(g);
}

// rocketpair (D2:8535-8725): the rocket's two halves, the sprites a step either side, drifting apart
function rocketpair(g) {
  const r = g.r, m = g.ram;
  r[4] = m.ldr(r[11] - 4);
  r[6] = 1 << 22;
  if (r[5] & (1 << 12)) { r[6] = 1 << 20; r[6] = r[6] | (0b101 << 10); }
  if (r[5] & (1 << 13)) { // continue splitting
    r[6] = r[6] | (1 << 20);
    r[6] = r[6] & ~(1 << 22);
    r[6] = r[6] | (0b10001 << 10);
  }
  r[6] = r[6] | (1 << 15);
  r[5] = r[6];
  const s = [r[0], r[1], r[2], r[3], r[4], r[5], r[9], r[10], r[11]];
  if ((r[4] & 1) === 0) { r[2] = r[2] + (r[3] >> 2); r[3] = r[3] - (r[2] >> 2); } else { r[2] = r[2] - (r[3] >> 2); r[3] = r[3] + (r[2] >> 2); }
  r[4] = r[4] - 2;
  if (r[4] < K.rocketspriteno) r[4] = r[4] + 2;
  makeproj(g);
  [r[0], r[1], r[2], r[3], r[4], r[5], r[9], r[10], r[11]] = s;
  if ((r[4] & 1) === 0) { r[2] = r[2] - (r[3] >> 2); r[3] = r[3] + (r[2] >> 2); } else { r[2] = r[2] + (r[3] >> 2); r[3] = r[3] - (r[2] >> 2); }
  r[4] = r[4] + 2;
  if (r[4] > K.rocketspritelim) r[4] = r[4] - 2;
  makeproj(g);
  r[0] = 0;
  m.str(r[11] - 4, r[0]);
}
