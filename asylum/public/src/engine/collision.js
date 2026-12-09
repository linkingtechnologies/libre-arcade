// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Collision with objects (specs/port-map.md, collision.js row), so far colcheck (with limr2 and its platform cases)
// and alheadcheck. D2:nnnnn are D2 line numbers; the register file convention is board.js's.
//
// The collision table (colchtab to colchptr, or the previous frame's, oldcolchtab to oldcolchptr) holds five words per
// solid object: the object's address, then its box lx, ly, hx, hy.

import { K } from './d2.js';
import { translate } from './board.js';
import { noup, nodown, noleft, noright } from './player.js';
import { platfire, platsurefire, headonroof } from './platforms.js';
import { explogo } from './explosions.js';

// bulcolcheck (D2:36110-36215): is the position R0, R1 inside one of the entries of the bullet collision list
// (bulcolchtab up to bulcolchptr: five words each, the first being the alien's table address, then the box low x, low y,
// high x, high y)? Returns true on a hit (Z clear); leaves R6-R10 as the last entry loaded, R0-R4 and R11 as they were.
export function bulcolcheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  let p = v.bulcolchtab;
  const end = v.bulcolchptr;
  for (;;) { // bl10
    if (end <= p) return false; // bulcolched
    r[6] = m.ldr(p); r[7] = m.ldr(p + 4); r[8] = m.ldr(p + 8); r[9] = m.ldr(p + 12); r[10] = m.ldr(p + 16);
    p = p + 20;
    if (r[9] >= r[0] && r[10] >= r[1] && r[0] >= r[7] && r[1] >= r[8]) return true; // bullethit
  }
}

// colcheck (D2:36230-37620): the box of something at R0, R1 (the player, or an alien: colchecktype 0 is the player,
// 1 an alien, 2 an alien that is not lifted) against every box in the collision table. R2, R3 come in as the speeds
// and leave limited by what is in the way; platforms under it lift it, platforms over it are pushed (and some explode
// or fire). R11 is the alien's object (dodgypointer). Changes R0-R11 as D2 leaves them.
export function colcheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  v.dodgypointer = r[11];
  r[4] = v.colchecktype;
  const player = r[4] === 0;
  if (player) r[4] = 0;
  v.alonobj = r[4];
  if (player) {
    v.platsandstr = r[4];
    r[4] = v.colchtab; v.colchtabuse = r[4];
    r[4] = v.colchptr; v.colchptruse = r[4];
  } else {
    r[4] = v.oldcolchtab; v.colchtabuse = r[4];
    r[4] = v.oldcolchptr; v.colchptruse = r[4];
  }
  v.xtemp = r[0];
  v.ytemp = r[1];
  r[1] = r[1] + (8 << 8);
  r[4] = 24 << 8;
  r[5] = 32 << 8;
  r[0] = r[0] - (r[4] >>> 1);
  r[1] = r[1] - (r[5] >>> 1);
  r[4] = r[0] + r[4];
  r[5] = r[1] + r[5];
  r[5] = r[5] + (2 << 8); // so always in contact with platforms
  r[11] = v.colchtabuse;
  for (;;) { // l10, colchins
    r[6] = v.colchptruse;
    if (r[6] <= r[11]) return; // colched
    for (let i = 6; i <= 10; i++) { r[i] = m.ldr(r[11]); r[11] = r[11] + 4; } // LDMIA R11!,{R6-R10}
    if (r[9] < r[0] || r[10] < r[1] || r[4] < r[7] || r[5] < r[8]) continue;
    const frame = [r[0], r[1], r[4], r[5], r[6], r[11]]; // STMFD R13!,{R0,R1,R4,R5,R6,R11}
    const s2 = r[2];
    r[2] = r[10] - r[1];
    let ge = false;
    if (!(r[2] < 1 << 8)) { // lim for plat on head -> can move horiz.
      r[2] = r[5] - r[8];
      ge = r[2] >= 3 << 8; // same for standing on plat
    }
    r[2] = s2; // nolimr2
    if (ge) limr2(g);
    one: {
      r[0] = r[9] - r[0];
      if (r[0] < 6 << 8) break one; // margin for right on edge
      r[0] = r[4] - r[7];
      if (r[0] < 6 << 8) break one; // ditto
      r[0] = r[5] - r[8];
      if (r[0] <= 16 << 8) { rise(g); break one; } // safety margin for platform under pl
      r[0] = r[10] - r[1];
      if (r[0] <= 16 << 8) { platonhead(g); break one; } // ditto for plat on head
    }
    // colchcon
    [r[0], r[1], r[4], r[5], r[6], r[11]] = frame;
  }
}

// limr2 (D2:36580-36610): no sideways speed into the box
function limr2(g) {
  const r = g.r;
  if (r[9] > r[4] && r[2] > 0) r[2] = 0;
  if (r[7] < r[0] && r[2] < 0) r[2] = 0;
}

// rise (D2:36625-36910): standing on the platform at R6
function rise(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s0 = r[0], s1 = r[1]; // STMFD R13!,{R0-R1}
  r[0] = v.colchecktype;
  if (r[0] === 2) { // dontrise (no rise)
    r[3] = 0;
    r[4] = 1;
    v.alonobj = r[4];
    r[0] = s0; r[1] = s1;
    return;
  }
  r[0] = m.ldr(r[6]);
  if (r[0] === K.Fastplatfire) platfire(g);
  if (r[0] === K.Downplat || r[0] === K.Fallplat) { platfall(g, s0, s1); return; } // plat type 5 falls
  if (r[0] >= K.Fastplat) { // plat 6+ moves quickly
    r[0] = m.ldr(r[6] + 16);
    r[0] = r[0] - (1 << 7);
    m.str(r[6] + 16, r[0]);
  }
  r[4] = v.colchecktype;
  if (r[4] === 0) r[0] = v.pluphit; else alheadcheck(g);
  const hit = r[0] !== 0;
  r[0] = m.ldr(r[6] + 16);
  r[0] = r[0] - (1 << 5);
  if (hit) headonroof(g);
  if (r[0] > 1 << 5) r[0] = r[0] - (1 << 5); // plat is moving down - more speed
  if (r[0] < -(3 << 10)) {
    r[0] = ~(3 << 10);
    // platmaxspeed
    const t = m.ldr(r[6]);
    if (t === K.Fastplatstop) { platsurefire(g); r[0] = ~(1 << 9); } // platstop
    else if (t === K.Fastplatexplo || t === K.Fastplatfire) { r[0] = s0; r[1] = s1; platdestroy(g); return; } // platexplo
  }
  // platmaxspeedins
  m.str(r[6] + 16, r[0]);
  if (r[3] >= r[0]) r[3] = r[0];
  r[4] = v.colchecktype;
  if (r[4] === 0) { r[0] = 0xff; v.falling = r[0]; r[0] = r[6] + 16; v.platsandstr = r[0]; }
  r[0] = m.ldr(r[6] + 8);
  r[1] = v.platypos;
  r[0] = r[0] - (32 << 8);
  r[0] = r[0] - r[1];
  r[3] = r[3] + r[0];
  r[4] = v.colchecktype;
  if (r[4] !== 0) { r[4] = 1; v.alonobj = r[4]; r[2] = r[2] >> 2; }
  r[0] = s0; r[1] = s1;
}

// platfall (D2:36955-37075): a falling platform speeds up under the weight
function platfall(g, s0, s1) {
  const r = g.r, m = g.ram, v = g.v;
  const fall = r[0] === K.Fallplat;
  r[0] = m.ldr(r[6] + 16);
  if (!fall) r[0] = r[0] + (1 << 4);
  if (r[0] < -(1 << 5)) r[0] = r[0] + (1 << 5); // plat is moving up - more speed
  if (r[0] > 1 << 11) r[0] = 1 << 11;
  m.str(r[6] + 16, r[0]);
  if (r[3] > r[0]) r[3] = r[0];
  r[4] = v.colchecktype;
  if (r[4] === 0) { r[0] = 0xff; v.falling = r[0]; r[0] = r[6] + 16; v.platsandstr = r[0]; }
  r[0] = m.ldr(r[6] + 8);
  r[1] = v.platypos;
  r[0] = r[0] - (32 << 8);
  r[0] = r[0] - r[1];
  r[3] = r[3] + r[0];
  r[0] = s0; r[1] = s1;
}

// platonhead (D2:37085-37170): a platform over the head is pushed up; an exploding one explodes
function platonhead(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldr(r[6]);
  if (r[0] === K.Exploplat) { platdestroy(g); return; }
  r[0] = m.ldr(r[6] + 16);
  if (r[0] >= 0) r[0] = ~r[0];
  if (r[0] > r[3]) r[0] = r[0] + (r[3] >> 1);
  m.str(r[6] + 16, r[0]);
  r[0] = 1;
  v.platuphit = r[0];
  if (r[3] < 0) r[3] = 0;
  r[0] = v.falling;
  if (r[0] === 0xff) { // platsandwich
    r[4] = v.colchecktype;
    if (r[4] !== 0) return;
    r[0] = v.platsandstr;
    r[1] = 1 << 8;
    if (r[0] !== 0) m.str(r[0], r[1]);
  }
}

// platdestroy (D2:37180-37215)
function platdestroy(g) {
  const r = g.r;
  const s2 = r[2], s3 = r[3];
  r[10] = r[6];
  r[3] = 0;
  r[4] = ~(1 << 6);
  explogo(g);
  r[2] = s2; r[3] = s3;
}

// alheadcheck (D2:37820-37900): R0 = 1 if the tile row over the alien at (xtemp, ytemp) is solid. Keeps R1-R3, R6.
export function alheadcheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = [r[1], r[2], r[3], r[6]];
  r[0] = v.xtemp;
  r[1] = v.ytemp;
  translate(g);
  r[5] = v.boardwidth;
  r[1] = r[0] - r[5];
  r[0] = m.ldrb(r[1]);
  let ge = r[0] >= K.blim;
  if (!ge) { r[0] = m.ldrb(r[1] + 1); ge = r[0] >= K.blim; }
  r[0] = ge ? 1 : 0;
  [r[1], r[2], r[3], r[6]] = s;
}

// albcheck (D2:37920-38525): the board round an alien at R0, R1 moving R2, R3: lefthit, righthit, uphit, downhit and
// alonplat. Like the player's (bcheck) but for an alien's body: the box is one tile less to the left and eight pixels up;
// when the alien is not at a tile boundary in y (R6 is not 15<<8) the sides are looked at in three rows, else in two.
// R5 leaves as the address under its feet (the caller's signal); R0-R4, R6 as D2 leaves them. R11 is kept.
export function albcheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s11 = r[11];
  r[6] = 0;
  v.lefthit = r[6]; v.righthit = r[6]; v.uphit = r[6]; v.downhit = r[6]; // STR: wipe all four
  v.alonplat = r[6];
  r[0] = r[0] - (1 << 8);
  r[1] = r[1] - (8 << 8);
  v.xtemp = r[0];
  v.ytemp = r[1];
  r[6] = r[1] & (15 << 8);
  r[1] = r[1] + r[3];
  translate(g);
  r[11] = r[0];
  r[5] = v.boardwidth;
  // up
  r[1] = r[11] - r[5];
  r[0] = m.ldrb(r[1]);
  let ge = r[0] >= K.blim;
  if (!ge) { r[0] = m.ldrb(r[1] + 1); ge = r[0] >= K.blim; }
  if (ge) noup(g);
  // down
  r[1] = r[11] + r[5];
  r[0] = m.ldrb(r[1]);
  ge = r[0] >= K.blim;
  if (!ge) { r[0] = m.ldrb(r[1] + 1); ge = r[0] >= K.blim; }
  if (ge) nodown(g);
  r[0] = v.xtemp;
  r[1] = v.ytemp;
  r[0] = r[0] + r[2];
  if (r[6] === 15 << 8) { // alshort
    translate(g);
    r[11] = r[0];
    r[1] = r[11];
    r[0] = m.ldrb(r[1]);
    ge = r[0] >= K.blim;
    if (!ge) { r[0] = m.ldrb(r[1] + r[5]); ge = r[0] >= K.blim; }
    if (ge) noleft(g);
    // right
    r[1] = r[11] + 1;
    r[0] = m.ldrb(r[1]);
    ge = r[0] >= K.blim;
    if (!ge) { r[0] = m.ldrb(r[1] + r[5]); ge = r[0] >= K.blim; }
    if (ge) noright(g);
  } else {
    const s = [r[0], r[1]]; // STMFD R13!,{R0,R1}
    translate(g);
    r[11] = r[0];
    [r[0], r[1]] = s;
    translate(g);
    r[10] = r[0];
    // left
    r[1] = r[10] - r[5];
    r[0] = m.ldrb(r[1]);
    ge = r[0] >= K.blim;
    r[1] = r[11] - r[5];
    if (!ge) { r[0] = m.ldrb(r[1] + r[5]); ge = r[0] >= K.blim; }
    if (!ge) { r[0] = m.ldrb(r[1] + (r[5] << 1)); ge = r[0] >= K.blim; }
    if (ge) noleft(g);
    // right
    r[1] = r[10] - r[5];
    r[1] = r[1] + 1;
    r[0] = m.ldrb(r[1]);
    ge = r[0] >= K.blim;
    r[1] = r[11] - r[5];
    r[1] = r[1] + 1;
    if (!ge) { r[0] = m.ldrb(r[1] + r[5]); ge = r[0] >= K.blim; }
    if (!ge) { r[0] = m.ldrb(r[1] + (r[5] << 1)); ge = r[0] >= K.blim; }
    if (ge) noright(g);
  }
  // albcheckins
  r[0] = v.xtemp;
  r[1] = v.ytemp;
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  translate(g);
  r[11] = r[0];
  r[5] = v.boardwidth;
  r[1] = r[11] - r[5];
  r[0] = m.ldrb(r[1]);
  ge = r[0] >= K.blim;
  if (!ge) { r[0] = m.ldrb(r[1] + 1); ge = r[0] >= K.blim; }
  if (ge) noup(g);
  r[1] = r[11] + r[5];
  r[0] = m.ldrb(r[1]);
  ge = r[0] >= K.blim;
  if (!ge) { r[0] = m.ldrb(r[1] + 1); ge = r[0] >= K.blim; }
  if (ge) nodown(g);
  r[1] = r[11] + (r[5] << 1);
  r[0] = m.ldrb(r[1]);
  r[5] = r[1]; // signal position to caller
  if (r[0] <= K.alplathighlim && r[0] >= K.platlowlim) {
    r[0] = 1;
    v.alonplat = r[0];
  }
  r[11] = s11;
}

// dvcheck (D2:27965-28095): for a platform at R0, R1 moving R3 in y: uphit and downhit, from the board row over and
// under it (a platblim tile or more stops it)
export function dvcheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  v.xtemp = r[0];
  v.ytemp = r[1];
  r[6] = 0;
  v.uphit = r[6];
  v.downhit = r[6];
  r[1] = r[1] + r[3];
  translate(g);
  r[6] = r[0];
  r[5] = v.boardwidth;
  // up
  r[1] = r[6] - r[5];
  r[0] = m.ldrb(r[1]);
  let ge = r[0] >= K.platblim;
  if (!ge) { r[0] = m.ldrb(r[1] + 1); ge = r[0] >= K.platblim; }
  if (ge) noup(g);
  // down
  r[1] = r[6];
  r[0] = m.ldrb(r[1]);
  ge = r[0] >= K.platblim;
  if (!ge) { r[0] = m.ldrb(r[1] + 1); ge = r[0] >= K.platblim; }
  if (ge) nodown(g);
}

// colchadd (D2:27020-27110): the entry's box (width and height halved in the flags' two halves, in 128ths... the code's own
// scaling) goes into the collision table (colchtab, up to colchlim bytes)
export function colchadd(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[10] = v.colchptr;
  r[1] = v.colchtab;
  r[1] = r[10] - r[1];
  if (r[1] >= K.colchlim) return;
  r[0] = r[11] - 4;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4);
  r[3] = m.ldr(r[11] + 16);
  r[4] = r[3] << 16;
  r[4] = r[4] >>> 16;
  r[3] = r[3] >>> 16;
  r[1] = r[1] - (r[3] << 7);
  r[2] = r[2] - (r[4] << 7);
  r[3] = r[1] + (r[3] << 8);
  r[4] = r[2] + (r[4] << 8);
  for (let i = 0; i < 5; i++) { m.str(r[10], r[i]); r[10] = r[10] + 4; }
  v.colchptr = r[10];
}

// bulcolchadd (D2:27120-27205): the same into the bullet table, a 32 by 32 box; keeps R0-R3
export function bulcolchadd(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = [r[0], r[1], r[2], r[3]];
  r[10] = v.bulcolchptr;
  r[1] = v.bulcolchtab;
  r[1] = r[10] - r[1];
  if (r[1] < K.bulcolchlim) {
    r[0] = r[11] - 4;
    r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4);
    r[3] = 32;
    r[4] = 32;
    r[1] = r[1] - (r[3] << 7);
    r[2] = r[2] - (r[4] << 7);
    r[3] = r[1] + (r[3] << 8);
    r[4] = r[2] + (r[4] << 8);
    for (let i = 0; i < 5; i++) { m.str(r[10], r[i]); r[10] = r[10] + 4; }
    v.bulcolchptr = r[10];
  }
  [r[0], r[1], r[2], r[3]] = s;
}

// bulcolchaddshort (D2:27215-27305): a 32 by 16 box, eight pixels lower
export function bulcolchaddshort(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = [r[0], r[1], r[2], r[3]];
  r[10] = v.bulcolchptr;
  r[1] = v.bulcolchtab;
  r[1] = r[10] - r[1];
  if (r[1] < K.bulcolchlim) {
    r[0] = r[11] - 4;
    r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4);
    r[2] = r[2] + (8 << 8);
    r[3] = 32;
    r[4] = 16;
    r[1] = r[1] - (r[3] << 7);
    r[2] = r[2] - (r[4] << 7);
    r[3] = r[1] + (r[3] << 8);
    r[4] = r[2] + (r[4] << 8);
    for (let i = 0; i < 5; i++) { m.str(r[10], r[i]); r[10] = r[10] + 4; }
    v.bulcolchptr = r[10];
  }
  [r[0], r[1], r[2], r[3]] = s;
}

// plcolcheck (D2:27780-27860): does the box at R0, R1 of size R2, R3 (its half each side) overlap the player's
// (pllx.. plhy)? Returns true on overlap (Z clear): the code's CMPLE R0,R0 sets Z for 'no overlap'. Keeps R0-R3; leaves
// R4 and R6 as the last comparison had them
export function plcolcheck(g) {
  const r = g.r, v = g.v;
  r[4] = r[0] + (r[2] >> 1);
  r[6] = v.pllx;
  let gt = r[4] > r[6];
  if (gt) { r[4] = r[0] - (r[2] >> 1); r[6] = v.plhx; gt = r[6] > r[4]; }
  if (!gt) return false;
  r[4] = r[1] + (r[3] >> 1);
  r[6] = v.plly;
  gt = r[4] > r[6];
  if (gt) { r[4] = r[1] - (r[3] >> 1); r[6] = v.plhy; gt = r[6] > r[4]; }
  return gt;
}
