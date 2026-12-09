// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The board routines of D2 (specs/port-map.md, board.js row) used so far: translate, backtranslate, deletepoint,
// dodeletepoint, and the bombs and targets the player touches (plbombcheck and what it calls: bombcheck, normalbomb,
// boobybomb, fuelairbomb, atombomb, procatom, shoottarget, elecdestroy, eleccheck, elecdelete, deletetwin). D2:nnnnn
// are D2 line numbers.
//
// The routines from M3 on are transcribed onto a register file, g.r (R0-R11 as D2 uses them; R12 is always `vars`),
// because D2 passes values between routines in registers and relies on which ones a routine leaves alone. A routine's
// STMFD/LDMFD becomes a save and restore of those registers. Condition flags are written out as the comparisons they
// come from; where a caller tests flags a routine leaves behind, the routine returns them and the comment says so.

import { K } from './d2.js';
import { makeobj } from './objects.js';
import { codeAt } from './ram.js';
import { bidforsound } from './sound.js';
import { explogo, explogonopyro, atomexplogo } from './explosions.js';

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;

// translate (D2:39760-39805): the board address of position (R0, R1), in 8.8 pixels (>> 12 is the tile).
// Changes R0, R1, R8, R9.
export function translate(g) {
  const r = g.r, m = g.ram;
  r[1] = r[1] >> 12;
  r[8] = g.v.boardadr;
  r[9] = m.ldr(r[8] + 4);
  r[9] = Math.imul(r[1], r[9]);
  r[8] = r[8] + 32;
  r[8] = r[8] + (r[0] >> 12);
  r[0] = r[8] + r[9];
}

// FNtranslate (D2:60100-60160): translate written out in line, for the point (R0 + 8, R1 - 8) pixels: the same
// registers changed (R0, R1, R8, R9)
export function fntranslate(g) {
  g.r[0] = g.r[0] + (8 << 8);
  g.r[1] = g.r[1] - (8 << 8);
  translate(g);
}

// backtranslate (D2:39815-39910): the position of the tile at board address R0, by a 32-step shift-and-subtract
// division by the board width: R0 = column << 12, R1 = row << 12; R2 is left holding the row, R3 the column, R4 0.
export function backtranslate(g) {
  const r = g.r;
  r[1] = g.v.boardadr + K.boardhdrlen;
  r[0] = r[0] - r[1];
  r[1] = g.v.boardwidth;
  r[2] = 0; r[3] = 0; r[4] = 1 << 31;
  do { // l9
    const c = r[0] >>> 31; // MOVS R0,R0,ASL #1: the bit shifted out is the carry
    r[0] = r[0] << 1;
    r[3] = r[3] + r[3] + c; // ADC R3,R3,R3
    if (r[3] >= r[1]) { r[3] = r[3] - r[1]; r[2] = r[2] | r[4]; }
    r[4] = r[4] >>> 1;
  } while (r[4] !== 0);
  r[0] = r[3] << 12;
  r[1] = r[2] << 12;
}

// deletepoint (D2:44840-44885): after a neuron is shut down, sixteen random board points near the player are cleared
export function deletepoint(g) {
  const r = g.r;
  r[3] = 16;
  do { // delloop
    const s3 = r[3];
    dodeletepoint(g);
    r[3] = s3;
    r[3] = r[3] - 1;
  } while (r[3] > 0);
}

// dodeletepoint (D2:44895-45160): a tile at a random place up to 11 tiles left or 4 right and 7 up or 8 down of the
// player is cleared; a non-empty one becomes a dying bonus object showing it
export function dodeletepoint(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[0] = v.xpos;
  r[1] = v.ypos;
  r[3] = v.rnseed;
  r[3] = r[3] ^ ror(r[3], 13);
  r[3] = r[3] + 137;
  v.rnseed = r[3];
  r[2] = r[3] & 15;
  r[4] = r[3] & (7 << 4);
  r[2] = r[2] + (r[4] >> 4);
  r[2] = r[2] - 11;
  r[0] = r[0] + (r[2] << 12);
  if (r[0] < 1 << 12) return;
  r[3] = r[3] ^ ror(r[3], 13);
  r[3] = r[3] + 137;
  v.rnseed = r[3];
  r[2] = r[3] & 15;
  r[2] = r[2] - 7;
  r[1] = r[1] + (r[2] << 12);
  if (r[1] < 1 << 12) return;
  r[2] = v.xposmax;
  r[2] = r[2] - (1 << 12);
  if (r[0] > r[2]) return;
  r[2] = v.yposmax;
  r[2] = r[2] - (1 << 12);
  if (r[1] > r[2]) return;
  r[0] = r[0] & ~0xff;
  r[1] = r[1] & ~0xff;
  r[0] = r[0] & ~(0x0f << 8);
  r[1] = r[1] & ~(0x0f << 8);
  const s0 = r[0], s1 = r[1];
  translate(g);
  r[3] = m.ldrb(r[0]);
  const eq = r[3] === 0;
  r[2] = 0;
  m.strb(r[0], r[2]);
  r[0] = s0; r[1] = s1;
  if (eq) return;
  r[2] = r[1];
  r[1] = r[0];
  r[2] = r[2] + (8 << 8);
  r[2] = r[2] + (7 << 8);
  r[5] = r[3] | (1 << 20);
  r[0] = K.Dyingbonus;
  r[3] = 0;
  r[4] = 0;
  makeobj(g);
}

// ----- bombs and targets the player touches -----

// plbombcheck (D2:40990-41060): the tile at R5 under the player: a bomb goes off (bombcheck), a target explodes as a
// plain bomb; the player loses the strength the bomb leaves in R1 (0 if none). Keeps R5.
export function plbombcheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s5 = r[5];
  bombcheck(g);
  r[5] = s5;
  r[0] = m.ldrb(r[5]);
  if (r[0] >= K.targetlowlim && r[0] <= K.targethighlim) normalbomb(g);
  // nopltarg
  r[0] = v.plstrength;
  r[0] = r[0] - r[1];
  v.plstrength = r[0];
}

// bombcheck (D2:41065-41145): the bomb at R5, by kind; R1 = the strength it takes (0 if no bomb)
export function bombcheck(g) {
  const r = g.r, m = g.ram;
  r[1] = 0;
  r[0] = m.ldrb(r[5]);
  if (r[0] < K.bomblowlim) return;
  if (r[0] > K.bombhighlim) return;
  if (r[0] === K.fuelairno || r[0] === K.fuelairno + 1) { fuelairbomb(g); return; }
  if (r[0] >= K.boobylowlim) { boobybomb(g); return; }
  if (r[0] < K.atomlowlim || r[0] > K.atomhighlim) { normalbomb(g); return; }
  atombomb(g);
}

// atombomb (D2:41150-41425): the 2x2 atom bomb round R5 is cleared, the 12 tiles round it hit (procatom: targets shot,
// other atom bombs set off, recursively, at most 32 deep); R1 = atomloss. Keeps R5.
export function atombomb(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s5 = r[5];
  r[0] = v.atombombctr;
  r[0] = r[0] + 1;
  if (r[0] < 0x20) {
    v.atombombctr = r[0];
    r[1] = v.boardwidth;
    r[0] = m.ldrb(r[5]);
    r[0] = r[0] - K.atomlowlim;
    if (r[0] & 1) r[5] = r[5] - 1;
    if (r[0] & 2) r[5] = r[5] - r[1];
    r[2] = 0;
    m.strb(r[5], r[2]);
    m.strb(r[5] + 1, r[2]);
    r[5] = r[5] + r[1];
    m.strb(r[5], r[2]);
    m.strb(r[5] + 1, r[2]); // delete this a-bomb
    r[2] = 0;
    r[5] = r[5] - (r[1] << 1);
    procatom(g);
    procatom(g);
    r[5] = r[5] + r[1];
    r[5] = r[5] - 3;
    procatom(g);
    r[5] = r[5] + 2;
    procatom(g);
    r[5] = r[5] + r[1];
    r[5] = r[5] - 4;
    procatom(g);
    r[5] = r[5] + 2;
    procatom(g);
    r[5] = r[5] + r[1];
    r[5] = r[5] - 3;
    procatom(g);
    procatom(g);
    r[5] = r[5] - (r[1] << 1);
    r[5] = r[5] - 2; // get R5 back
    r[0] = r[5];
    backtranslate(g);
    r[2] = r[1] + (24 << 8);
    r[1] = r[0] + (8 << 8);
    r[3] = 0;
    r[4] = 0;
    r[5] = 0;
    r[10] = 0; // signal no existing object
    atomexplogo(g);
  }
  // atomabandon
  r[1] = K.atomloss;
  r[5] = s5;
}

// procatom (D2:41440-41550): the tile at R5 in an atom bomb's blast (R1 the board width, R2 0): a target is shot, the
// tile cleared, another atom bomb's part set off; R5 moves on one
function procatom(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldrb(r[5]);
  if (r[0] >= K.targetlowlim && r[0] <= K.targethighlim) {
    const s = [r[0], r[1], r[2]];
    shoottarget(g);
    [r[0], r[1], r[2]] = s;
  }
  // noatomtarget
  m.strb(r[5], r[2]);
  r[5] = r[5] + 1;
  if (r[0] < K.atomlowlim) return;
  if (r[0] > K.atomhighlim) return;
  r[5] = r[5] - 1;
  m.strb(r[5], r[0]); // replace bomb segment
  atombomb(g);
  r[5] = r[5] + 1;
  r[1] = v.boardwidth; // restore R1
  r[2] = 0; // restore R2
}

// fuelairbomb (D2:41560-41730): the bomb (both halves) cleared, the two tiles over it become gas and go into the
// fuel-air table at fueltabread (which is not moved on, literal); R1 = 0. Keeps R5.
export function fuelairbomb(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s5 = r[5];
  deletetwin(g);
  r[1] = v.boardwidth;
  r[2] = v.fueltabread;
  r[0] = r[5] - r[1];
  r[4] = K.gaslowlim;
  m.strb(r[0], r[4]);
  r[3] = m.ldr(r[2]);
  let ne = r[3] !== 0;
  m.str(r[2], r[0]);
  r[2] = r[2] + 4;
  r[0] = r[0] + 1;
  m.strb(r[0], r[4]);
  if (ne) { r[3] = m.ldr(r[2]); ne = r[3] !== 0; }
  m.str(r[2], r[0]);
  r[2] = r[2] + 4;
  r[0] = 0;
  if (!ne) m.str(r[2], r[0]); // replace end marker if overwritten
  r[0] = K.fuelairduration;
  v.fueltabctr = r[0];
  r[0] = K.Explochannel;
  r[1] = K.SampHiss;
  r[2] = 0x6f;
  r[3] = 0x6000;
  r[4] = 0xff00;
  r[4] = r[4] + 0x80;
  r[5] = 0xff00;
  r[5] = r[5] + (0x2000 << 16);
  r[6] = 50;
  r[7] = 0;
  bidforsound(g);
  r[1] = 0;
  r[5] = s5;
}

// normalbomb (D2:41745-41830): the bomb at R5 cleared, with any electric fence next to it, and an explosion there;
// R1 = bombloss. Keeps R5.
export function normalbomb(g) {
  const r = g.r, m = g.ram;
  const s5 = r[5];
  elecdestroy(g);
  r[0] = 0;
  m.strb(r[5], r[0]);
  r[0] = r[5];
  backtranslate(g);
  r[2] = r[1] + (8 << 8);
  r[1] = r[0];
  r[3] = 0;
  r[4] = 0;
  r[5] = 0;
  r[10] = 0; // signal no existing object
  explogo(g);
  r[1] = K.bombloss;
  r[5] = s5;
}

// boobybomb (D2:41905-42045): the booby trap R0 at R5 cleared; a blast one way (boobyvectab, a quarter speed, turned
// round) and a Booby object the other; R1 = bombloss. Keeps R5. The Booby's R6 is the table entry's address (literal).
export function boobybomb(g) {
  const r = g.r, m = g.ram;
  const s5 = r[5];
  r[1] = codeAt('boobyvectab');
  r[0] = r[0] - K.boobylowlim;
  r[0] = r[0] & 3;
  r[6] = r[1] + (r[0] << 3);
  r[0] = 0;
  m.strb(r[5], r[0]);
  r[0] = r[5];
  backtranslate(g);
  r[2] = r[1] + (8 << 8);
  r[1] = r[0];
  r[3] = m.ldr(r[6]);
  r[4] = m.ldr(r[6] + 4);
  r[3] = r[3] >> 2;
  r[4] = r[4] >> 2;
  r[3] = -r[3];
  r[4] = -r[4];
  r[5] = 0;
  r[10] = 0; // signal no existing object
  const s = [r[1], r[2], r[6]];
  explogonopyro(g);
  [r[1], r[2], r[6]] = s;
  r[0] = K.Booby;
  r[3] = m.ldr(r[6]);
  r[4] = m.ldr(r[6] + 4);
  r[5] = 0;
  r[10] = 0;
  makeobj(g);
  r[1] = K.bombloss;
  r[5] = s5;
}

// destroy (D2:44050-44580): the block at R0 (a board address) is shot: a bomb there goes off, gas goes up (normalbomb,
// then the tile is looked at again), a bonus becomes a Dyingbonus object, a target is shot (shoottarget), a crumbling
// block takes a step towards crumbling. Keeps R5. After a bonus R5 and R0 are what makeobj leaves (literal).
export function destroy(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[1] = v.boardlowlim;
  r[1] = v.boardhighlim;
  r[5] = r[0];
  const s5 = r[5];
  bombcheck(g);
  r[5] = s5;
  for (;;) {
    r[0] = m.ldrb(r[5]);
    if (r[0] !== K.gaslowlim && r[0] !== K.gashighlim) break;
    normalbomb(g); // normalbomb returns into destroy just after bombcheck
    r[5] = s5;
  }
  if (r[0] >= K.bonuslow && r[0] <= K.bonushigh) {
    r[0] = r[5];
    backtranslate(g);
    r[2] = r[1];
    r[1] = r[0];
    r[2] = r[2] + (8 << 8);
    const s12 = [r[1], r[2]];
    r[2] = r[2] + (7 << 8);
    r[3] = m.ldrb(r[5]);
    r[0] = 0;
    m.strb(r[5], r[0]);
    r[5] = r[3] | (1 << 20);
    r[0] = K.Dyingbonus;
    r[3] = 0;
    r[4] = 0;
    makeobj(g);
    [r[1], r[2]] = s12;
  }
  // noshootbonus
  if (r[0] >= K.targetlowlim && r[0] <= K.targethighlim) {
    shoottarget(g);
  } else if (r[0] >= K.crumblelowlim && r[0] <= K.crumblehighlim) { // crumble
    r[0] = r[0] + 1;
    if ((r[0] & 3) === 0) r[0] = 0;
    m.strb(r[5], r[0]);
  }
  r[5] = s5; // nocrumble
}

// shoottarget (D2:44270-44505, then nocrumble): the target at R5 cleared and scored (with its electric fence if it is
// a power target), an explosion and a score object there. Keeps R5.
export function shoottarget(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s5 = r[5];
  r[3] = m.ldrb(r[5]);
  r[0] = 0;
  m.strb(r[5], r[0]);
  r[0] = K.targetscore / 100;
  r[1] = 100;
  r[0] = Math.imul(r[1], r[0]);
  r[2] = v.plscoreadd;
  r[2] = r[2] + r[0];
  v.plscoreadd = r[2];
  if (r[3] >= K.powertarget) elecdestroy(g);
  r[0] = r[5];
  backtranslate(g);
  const s01 = [r[0], r[1]];
  r[2] = r[1] + (8 << 8);
  r[1] = r[0];
  r[3] = 0;
  r[4] = 0;
  r[5] = 0;
  r[10] = 0; // signal no existing object
  explogo(g);
  [r[1], r[2]] = s01;
  r[0] = v.rnseed;
  r[0] = r[0] + 137;
  r[0] = r[0] ^ ror(r[0], 13);
  r[4] = r[0];
  r[0] = r[0] + 137;
  r[0] = r[0] ^ ror(r[0], 13);
  v.rnseed = r[0];
  r[0] = r[0] & (0xfe << 1);
  r[0] = r[0] - 0xfe;
  r[3] = v.hvec;
  r[3] = r[0] + (r[3] >> 2);
  r[4] = r[4] & (0xfe << 2);
  r[4] = ~r[4];
  r[5] = 0xf60;
  r[5] = r[5] + ((K.targetscore / 100) << 8);
  r[0] = K.Scoreobj;
  makeobj(g);
  r[5] = s5; // nocrumble
}

// elecdestroy (D2:44590-44650): the electric fences touching R5 (above, left, right, below) are cleared
export function elecdestroy(g) {
  const r = g.r, v = g.v;
  r[0] = v.boardwidth;
  r[10] = r[5] - r[0];
  eleccheck(g);
  r[10] = r[5] - 1;
  eleccheck(g);
  r[10] = r[5] + 1;
  eleccheck(g);
  r[0] = v.boardwidth;
  r[10] = r[5] + r[0];
  eleccheck(g);
}

// eleccheck (D2:44655-44720): a fence at R10 is cleared both ways along it (across, or up and down from elecvertlowlim)
function eleccheck(g) {
  const r = g.r, m = g.ram;
  r[0] = m.ldrb(r[10]);
  if (r[0] < K.eleclowlim) return;
  if (r[0] > K.elechighlim) return;
  r[4] = 1;
  if (r[0] >= K.elecvertlowlim) r[4] = g.v.boardwidth;
  elecdelete(g);
  r[4] = -r[4];
  elecdelete(g);
}

// elecdelete (D2:44725-44775): fence tiles from R10 in steps of R4 cleared, up to the first that is not fence
function elecdelete(g) {
  const r = g.r, m = g.ram;
  r[0] = 0;
  r[1] = r[10];
  for (;;) { // loop78
    m.strb(r[1], r[0]);
    r[1] = r[1] + r[4];
    r[2] = m.ldrb(r[1]);
    if (r[2] < K.eleclowlim) return;
    if (r[2] > K.elechighlim) return;
  }
}

// deletetwin (D2:44795-44830): both halves of the two-tile thing at R5 cleared; R5 moves to the left half
export function deletetwin(g) {
  const r = g.r, m = g.ram;
  r[0] = m.ldrb(r[5]);
  if (r[0] & 1) r[5] = r[5] - 1;
  r[0] = 0;
  m.strb(r[5], r[0]);
  m.strb(r[5] + 1, r[0]);
}
