// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Platform routines (specs/port-map.md, platforms.js row): reached from the collision check (platfire, platsurefire,
// headonroof) and the five kinds of platform object (plat1 to plat5, with platland, platins and blowup). D2:nnnnn are D2 line numbers; the register file convention is board.js's. R6 is the platform object:
// type, x, y, then at +16 its vertical speed.

import { K } from './d2.js';
import { makebul } from './bullets.js';
import { translate } from './board.js';
import { dvcheck, colchadd } from './collision.js';
import { explogo } from './explosions.js';
import { bankAt } from './render.js';

// STR R3,[R4] with R3 a sprite area's address and R4 fspareat: FastSpr is given the area; then the plot
const area = (g, a) => { g.r[3] = a; g.r[4] = g.v.fspareat; g.fsp.area = bankAt(g, a); };
const plot = (g) => g.fsp.plot(g.r[0], g.r[1], g.r[2]);

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;

// platfire (D2:37395-37490): a firing platform under the player shoots up, one time in four (rnseed). Keeps R0-R11.
export function platfire(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = r.slice(0, 12);
  r[0] = m.ldr(r[6] + 4);
  r[1] = m.ldr(r[6] + 8);
  r[1] = r[1] + (16 << 8);
  r[4] = v.rnseed;
  r[4] = r[4] + 156;
  r[4] = r[4] ^ ror(r[4], 14);
  v.rnseed = r[4];
  if ((r[4] & (3 << 24)) === 0) { // firing rate
    r[2] = r[4] & (0xfe << 2);
    r[2] = r[2] - (0xfe << 1);
    r[3] = r[4] & (0xfe << 12);
    r[3] = ~(r[3] >> 11); // best negative (up)
    r[4] = K.bulspritebase + 8;
    r[5] = 1 << 24;
    makebul(g);
  }
  r.set(s, 0);
}

// platsurefire (D2:37500-37580): as platfire, always, with the other bullet sprite. Keeps R0-R11.
export function platsurefire(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = r.slice(0, 12);
  r[0] = m.ldr(r[6] + 4);
  r[1] = m.ldr(r[6] + 8);
  r[1] = r[1] + (16 << 8);
  r[4] = v.rnseed;
  r[4] = r[4] + 156;
  r[4] = r[4] ^ ror(r[4], 14);
  v.rnseed = r[4];
  r[2] = r[4] & (0xfe << 2);
  r[2] = r[2] - (0xfe << 1);
  r[3] = r[4] & (0xfe << 12);
  r[3] = ~(r[3] >> 11); // best negative (up)
  r[4] = K.bulspritebase + 14;
  r[5] = 1 << 24;
  makebul(g);
  r.set(s, 0);
}

// headonroof (D2:37630-37805): something stands on a rising platform and has its head against the roof: the platform
// is held at the player's height (platypos), and its new speed comes back in R0. For an alien (colchecktype not 0),
// one time in eight it is also given a random sideways speed (rnseed).
export function headonroof(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[4] = v.colchecktype;
  const ne = r[4] !== 0;
  if (ne) {
    r[4] = v.rnseed;
    r[4] = r[4] ^ ror(r[4], 14);
    r[4] = r[4] + 211;
    v.rnseed = r[4];
    if ((r[4] & 7) === 0) {
      r[2] = r[4] & (1 << 9);
      r[2] = r[2] - (1 << 8);
      r[4] = v.dodgypointer;
      m.str(r[4] + 8, r[2]);
    }
    r[4] = v.colchecktype; // skipalrandload
  }
  // skipalrand: force plat to player pos
  r[1] = v.platypos;
  r[1] = r[1] + (32 << 8);
  m.str(r[6] + 8, r[1]);
  r[0] = 1 << 8;
  if (ne) r[0] = 1;
  r[1] = v.downpress;
  if (ne) r[1] = 0;
  if (r[1] > 64) r[0] = 1 << 11;
  r[1] = m.ldr(r[6]);
  if (r[1] === K.Updownplat) { r[1] = K.Downplat; m.str(r[6], r[1]); }
}

// ----- the platforms (D2:26345-27480): the five kinds of platform object (types 3 to 11) fall under gravity until they land
// (downhit from dvcheck), then are written into the board as two tiles (platland) and the object goes; until then each is
// a box in the collision table (colchadd) and drawn as two sprites -----

// the common start: dvcheck with R3 the y speed, then the new position and speed (gravity step, limit) stored in the entry.
// Returns downhit
function platstep(g, step, lim) {
  const r = g.r, m = g.ram, v = g.v;
  r[2] = 0;
  dvcheck(g);
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[1] = r[1] + r[3];
  r[3] = r[3] + step;
  if (r[3] > lim) r[3] = lim;
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]);
  r[2] = v.downhit;
  return r[2] !== 0;
}

// the end of every kind: landed (platland, which then does what platlandins does) or still falling (colchadd), then platins
function platend(g, landed) {
  if (landed) platland(g); else colchadd(g);
  platins(g);
}

// (R9, the tile to lay, is set after dvcheck: translate, inside it, uses R9)
export function plat1(g) { const landed = platstep(g, 1 << 4, 1 << 11); g.r[9] = K.platno; platend(g, landed); }
export function plat3(g) { const landed = platstep(g, 1 << 4, 1 << 11); g.r[9] = K.platno + 4; platend(g, landed); }
export function plat2(g) {
  const r = g.r, v = g.v;
  let hit = platstep(g, 1 << 4, 1 << 11);
  if (!hit) { r[2] = v.uphit; hit = r[2] !== 0; } // LDREQB, CMPEQ
  r[9] = K.platno + 2;
  if (hit) { blowup(g); return; } // plattoexplo
  colchadd(g);
  r[9] = K.platno + 2;
  platins(g);
}
export function plat4(g) {
  const r = g.r, m = g.ram;
  const landed = platstep(g, 1 << 4, 1 << 11);
  r[2] = m.ldr(r[11] - 4);
  r[9] = K.platno - 8;
  r[9] = r[9] + (r[2] << 1);
  if (landed) { platland(g); platins(g); return; }
  colchadd(g);
  r[2] = m.ldr(r[11] - 4);
  r[9] = K.platno - 8;
  r[9] = r[9] + (r[2] << 1);
  platins(g);
}
export function plat5(g) {
  const landed = platstep(g, 1 << 2, 1 << 9);
  g.r[9] = K.platno + 14;
  platend(g, landed);
}

// platland (D2:27315-27440): the platform comes to rest: unless there is an extender under it, its two tiles (R9, R9+1) are
// written into the board and the object ends. Either way it then goes into the collision table (platlandins, the second of
// the two labels of that name, which is what the code's second assembly pass binds)
function platland(g) {
  const r = g.r, m = g.ram;
  const s9 = r[9];
  translate(g);
  r[9] = s9;
  r[1] = m.ldrb(r[0]);
  r[4] = g.v.boardwidth;
  if (r[1] >= K.platblim) r[0] = r[0] - r[4];
  r[1] = m.ldrb(r[0] + r[4]);
  let eq = r[1] === K.extendno;
  r[4] = r[4] + 1;
  if (!eq) { r[1] = m.ldrb(r[0] + r[4]); eq = r[1] === K.extendno; }
  if (!eq) {
    r[1] = r[9];
    m.strb(r[0], r[1]);
    r[1] = r[9] + 1;
    m.strb(r[0] + 1, r[1]);
    r[1] = 0;
    m.str(r[11] - 4, r[1]);
  }
  colchadd(g); // platlandins
}

// platins (D2:26870-27000): the two halves of the platform, tiles R9 and R9+1 of the block set, 16 pixels apart
function platins(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[1] = v.plotal;
  if (r[1] === 0) return;
  r[1] = m.ldr(r[11]);
  r[2] = m.ldr(r[11] + 4);
  r[3] = v.xpos;
  r[4] = v.ypos;
  r[1] = r[1] >> 8;
  r[2] = r[2] >> 8;
  r[1] = r[1] - (r[3] >> 8);
  r[2] = r[2] - (r[4] >> 8);
  r[1] = r[1] + K.xofs;
  r[2] = r[2] + K.yofs;
  area(g, v.blockadr);
  const s = [r[1], r[2], r[9]];
  r[0] = r[9];
  r[1] = r[1] - 8;
  plot(g);
  [r[1], r[2], r[9]] = s;
  r[0] = r[9] + 1;
  r[1] = r[1] + 8;
  plot(g);
}

// blowup (D2:27490-27525): the object explodes where it is
export function blowup(g) {
  const r = g.r;
  r[10] = r[11] - 4;
  r[3] = 0;
  r[4] = 1 << 6;
  explogo(g);
}

