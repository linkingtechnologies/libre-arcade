// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Object creation (specs/port-map.md, objects.js row): makeobj, softmakeobj. D2:nnnnn are D2 line numbers; the
// register file convention is board.js's.
//
// The object table (aladr) starts with its entry count, then alentlen-byte entries; an entry whose first word (the
// type) is 0 is free. alctr is where the next search starts.

import { K } from './d2.js';
import * as AL from './aliens.js';
import { plat1, plat2, plat3, plat4, plat5 } from './platforms.js';
import { wipealtab } from './game.js';
import { VARS } from './ram.js';

// 'IsOK' (D2:13045), the mark of a valid save area
const SAVEVALID = 0x4b4f7349;

// the shared end of makeobj and softmakeobj: the entry at R10 - alentlen gets R0-R6
function foundmakeal(g, s) {
  const r = g.r, m = g.ram;
  r[10] = r[10] - K.alentlen;
  r.set(s, 0); // LDMFD R13!,{R0-R6,R14}
  for (let i = 0; i <= 6; i++) m.str(r[10] + i * 4, r[i]); // STMIA R10,{R0-R6}
  r[9] = m.ldr(g.v.aladr);
  r[8] = r[8] + 1;
  if (r[8] >= r[9]) r[8] = 0;
  g.v.alctr = r[8];
  return false; // MOVS PC,R14: the caller's flags, V clear in every caller so far
}

// makeobj (D2:9140-9350): a new object R0 (type), R1, R2 (x, y), R3, R4 (speeds), R5, R6 in the first free entry from
// alctr on, wrapping round once. Returns true when there was none (D2 returns with V set; R0-R6 kept).
export function makeobj(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = r.slice(0, 7);
  r[10] = v.aladr;
  r[9] = m.ldr(r[10]); r[10] = r[10] + 4;
  r[8] = v.alctr;
  if (r[8] >= r[9]) r[8] = 0;
  r[1] = K.alentlen;
  r[0] = Math.imul(r[8], r[1]);
  r[10] = r[10] + r[0];
  r[9] = r[9] - r[8];
  do { // loop52
    r[0] = m.ldr(r[10]); r[10] = r[10] + K.alentlen;
    if (r[0] === 0) return foundmakeal(g, s);
    r[8] = r[8] + 1;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
  r[10] = v.aladr;
  r[9] = v.alctr;
  r[10] = r[10] + 4;
  do { // loop53
    r[0] = m.ldr(r[10]); r[10] = r[10] + K.alentlen;
    if (r[0] === 0) return foundmakeal(g, s);
    r[8] = r[8] + 1;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
  r.set(s, 0);
  return true;
}

// softmakeobj (D2:8985-9125): as makeobj, but looks at ten entries only (from alctr, or from the start when fewer than
// ten are left); explosions and embers use it
export function softmakeobj(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = r.slice(0, 7);
  r[10] = v.aladr;
  r[9] = m.ldr(r[10]); r[10] = r[10] + 4;
  r[8] = v.alctr;
  if (r[8] >= r[9]) r[8] = 0;
  r[1] = K.alentlen;
  r[0] = Math.imul(r[8], r[1]);
  r[10] = r[10] + r[0];
  r[9] = r[9] - r[8];
  const lt = r[9] < 10; // check 10 object spaces
  r[9] = 10;
  if (lt) { r[8] = 0; r[10] = v.aladr; r[10] = r[10] + 4; }
  do { // softloop
    r[0] = m.ldr(r[10]); r[10] = r[10] + K.alentlen;
    if (r[0] === 0) return foundmakeal(g, s);
    r[8] = r[8] + 1;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
  v.alctr = r[8];
  r.set(s, 0);
  return true;
}

// the routine of each type of object (D2:13925-14120, aljumptab): the low five bits of the entry's type; 0 and 32 to 36 are aljerr
const ALIEN_TYPES = {
  1: AL.explo, 2: AL.ember, 3: plat1, 4: plat2, 5: plat3, 6: plat3, 7: plat4, 8: plat4, 9: plat4, 10: plat4, 11: plat5,
  12: AL.scoreobj, 13: AL.dyingbonus, 14: AL.flyingbonus, 15: AL.booby, 16: AL.decoration, 17: AL.extender,
  18: AL.alien1, 19: AL.alien2, 20: AL.alien3, 21: AL.alien4, 22: AL.alien5, 23: AL.alien6, 24: AL.alien7, 25: AL.alien8,
  26: AL.alien9, 27: AL.alien10, 28: AL.alien11, 29: AL.alien12, 30: AL.alien13, 31: AL.alien14,
};

// settestal (D2:27875-27960): a test alien (type Alien1 + 13) 65 tiles to the left and 24 above the player
export function settestal(g) {
  const r = g.r, v = g.v;
  r[0] = K.Alien1 + 13;
  r[1] = v.xpos;
  r[2] = v.ypos;
  r[2] = r[2] - (24 << 8);
  r[1] = r[1] - (65 << 8);
  r[3] = 0;
  r[4] = 0;
  r[5] = 16 << 16;
  r[5] = r[5] + 32;
  r[6] = 1 << 10;
  makeobj(g);
}

// moval (D2:13535-13780): every object, in table order: the window the sprites are drawn in (sprlx..sprhy) and the extender
// counter first, then each non-empty entry through procal. R11 is the table's address plus 4, then walks entries
export function moval(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = v.extending;
  if (r[0] !== 0) { r[0] = r[0] - 1; v.extending = r[0]; }
  v.fuelexploctr = r[0];
  r[1] = v.xpos;
  r[0] = r[1] - K.windowxsize;
  v.sprlx = r[0];
  r[0] = r[1] + K.windowxsize;
  v.sprhx = r[0];
  r[1] = v.ypos;
  r[0] = r[1] - K.windowysize;
  v.sprly = r[0];
  r[0] = r[1] + K.windowysize;
  v.sprhy = r[0];
  r[11] = v.aladr;
  r[9] = m.ldr(r[11]); r[11] = r[11] + 4;
  do { // l8: eight entries each time round
    for (let i = 0; i < 8; i++) {
      r[8] = m.ldr(r[11]); r[11] = r[11] + K.alentlen;
      if (r[8] !== 0) procal(g);
    }
    r[9] = r[9] - 8;
  } while (r[9] > 0);
}

// procal (D2:13790-14130): one object (R8 its type, R11 the next entry's address): off the screen's range it is deleted
// (aloffscr; a decoration is not), else plotal says whether it is inside the sprite window, and the object's own routine
// is jumped to through aljumptab by the type's low five bits. Keeps R9 and R11, as the routines end by popping them
export function procal(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s9 = r[9], s11 = r[11];
  r[11] = r[11] - (K.alentlen - 4);
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4); r[2] = m.ldr(r[11] + 8); r[3] = m.ldr(r[11] + 12);
  r[4] = v.xposmax;
  r[5] = v.yposmax;
  if (!(r[0] > K.xlowlim && r[4] > r[0] && r[1] > K.ylowlim && r[5] > r[1])) { // aloffscr
    r[4] = m.ldr(r[11] - 4);
    if (r[4] !== K.Decoration) {
      r[0] = 0;
      m.str(r[11] - 4, r[0]);
      r[9] = s9; r[11] = s11;
      return;
    }
  }
  // noaloffscr
  r[4] = v.sprlx; r[5] = v.sprly; r[6] = v.sprhx; r[7] = v.sprhy;
  const inside = r[0] >= r[4] && r[6] >= r[0] && r[1] >= r[5] && r[7] >= r[1];
  r[4] = 0;
  if (inside) r[4] = v.masterplotal;
  v.plotal = r[4];
  r[8] = r[8] & 0x1f;
  const routine = ALIEN_TYPES[r[8]];
  if (routine) routine(g);
  r[9] = s9; r[11] = s11;
}

// saveal (D2:13060-13380): the state a restart comes back to: the bonus and weapon, then 'IsOK', the player's six words
// and the objects worth keeping (not explosions, score objects or bonuses) as eight words each, ended by -1
export function saveal(g) {
  const r = g.r, m = g.ram, v = g.v;
  v.bonusstore = v.bonusctr;
  v.plweaponstore = v.plweapontype;
  r[10] = VARS + K.saveareaofs;
  r[7] = r[10] + K.savearealen;
  r[0] = SAVEVALID;
  m.str(r[10], r[0]); r[10] = r[10] + 4;
  const pl = VARS + K.pl;
  for (let i = 0; i < 6; i++) r[i] = m.ldr(pl + i * 4); // LDMIA R4,{R0-R5}: R4 itself is loaded too
  for (let i = 0; i < 6; i++) { m.str(r[10], r[i]); r[10] = r[10] + 4; }
  r[11] = v.aladr;
  r[9] = m.ldr(r[11]); r[11] = r[11] + 4;
  do { // sl8
    for (let i = 0; i < 8; i++) {
      r[8] = m.ldr(r[11]); r[11] = r[11] + K.alentlen;
      if (r[8] !== 0) procsaveal(g);
    }
    r[9] = r[9] - 8;
  } while (r[9] > 0);
  r[0] = -1;
  m.str(r[10], r[0]); // end marker
}

function procsaveal(g) {
  const r = g.r, m = g.ram;
  if (r[8] === K.Explo || r[8] === K.Scoreobj || r[8] === K.Flyingbonus || r[8] === K.Dyingbonus) return; // don't save these
  if (r[10] >= r[7]) return;
  let p = r[11] - K.alentlen;
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 4; i++) { r[i] = m.ldr(p); p = p + 4; }
    for (let i = 0; i < 4; i++) { m.str(r[10], r[i]); r[10] = r[10] + 4; }
  }
}

// restoreal (D2:13390-13525): the reverse: if the area is valid, the player's words and the objects are put back
export function restoreal(g) {
  const r = g.r, m = g.ram, v = g.v;
  v.bonusctr = v.bonusstore;
  v.plweapontype = v.plweaponstore;
  wipealtab(g);
  r[11] = VARS + K.saveareaofs;
  r[0] = SAVEVALID;
  r[1] = m.ldr(r[11]);
  if (r[0] !== r[1]) return;
  r[0] = 0;
  m.str(r[11], r[0]); r[11] = r[11] + 4;
  r[8] = VARS + K.pl;
  for (let i = 0; i < 6; i++) { r[i] = m.ldr(r[11]); r[11] = r[11] + 4; }
  for (let i = 0; i < 6; i++) m.str(r[8] + i * 4, r[i]);
  r[10] = v.aladr;
  r[10] = r[10] + 4;
  for (;;) { // sl1
    for (let i = 0; i < 8; i++) { r[i] = m.ldr(r[11]); r[11] = r[11] + 4; }
    if ((r[0] >>> 0) > 32) return; // restored: the -1 marker
    for (let i = 0; i < 8; i++) { m.str(r[10], r[i]); r[10] = r[10] + 4; }
  }
}
