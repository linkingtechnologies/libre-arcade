// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Waking objects as the screen scrolls (specs/port-map.md, wakeup.js row), so far the screen-wide wake-up of a player
// (re)start: screenwakeup, linecheck, dowakeup. D2:nnnnn are D2 line numbers; the register file convention is
// board.js's.
//
// A board byte from 240 to 253 is a sleeping alien: woken, it becomes an object of type Alien1 + (byte - 240) and the
// byte is cleared.

import { K } from './d2.js';
import { translate, backtranslate } from './board.js';
import { makeobj } from './objects.js';

// screenwakeup (D2:12470-12590): every alien marker in the 2*boxwidth by 2*boxheight tiles round the player
export function screenwakeup(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = v.xpos;
  r[1] = v.ypos;
  translate(g);
  r[7] = r[0];
  r[8] = v.boardadr; // set up outer limits
  r[1] = m.ldr(r[8] + 4);
  r[2] = m.ldr(r[8] + 8);
  r[9] = Math.imul(r[1], r[2]);
  r[8] = r[8] + K.boardhdrlen; // start
  r[9] = r[8] + r[9]; // end
  r[6] = v.boardwidth;
  r[7] = r[7] - K.boxwidth;
  r[7] = r[7] - (r[6] << 4);
  r[5] = K.boxheight * 2;
  do { // loopa4
    r[4] = K.boxwidth * 2;
    const s = [r[5], r[6], r[7]];
    linecheck(g);
    [r[5], r[6], r[7]] = s;
    r[7] = r[7] + r[6];
    r[5] = r[5] - 1;
  } while (r[5] > 0);
}

// linecheck (D2:12600-12650): R4 board bytes from R7, inside the board (R8 to R9)
function linecheck(g) {
  const r = g.r, m = g.ram;
  r[5] = 1;
  do { // loopa3
    let gt = r[7] > r[8];
    if (gt) gt = r[9] > r[7];
    r[0] = m.ldrb(r[7]); r[7] = r[7] + r[5];
    if (gt) gt = r[0] > K.triggerlim;
    if (gt) dowakeup(g);
    r[4] = r[4] - 1;
  } while (r[4] > 0);
}

// dowakeup (D2:12915-13035): the marker R0 just read (at R7 - R5) wakes. Keeps R4-R9.
export function dowakeup(g) {
  const r = g.r, m = g.ram;
  if (r[0] < 240) return;
  if (r[0] > 253) return;
  const s = r.slice(4, 10);
  const s0 = r[0];
  r[7] = r[7] - r[5];
  r[0] = 0;
  m.strb(r[7], r[0]);
  r[0] = r[7];
  backtranslate(g);
  r[2] = r[1];
  r[1] = r[0];
  r[1] = r[1] + (8 << 8);
  r[2] = r[2] + (7 << 8);
  r[3] = 0;
  r[4] = 0;
  r[5] = 0;
  r[0] = s0;
  r[0] = r[0] - (240 - K.Alien1);
  r[6] = r[0] << 9;
  r[6] = r[6] - ((K.Alien1 - 1) << 9);
  makeobj(g);
  r.set(s, 4);
}

// wakeupal (D2:12665-12800): the ring of tiles round the window's edge, four sides of boxcheck, waking what the player is about to see
export function wakeupal(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = v.xpos;
  r[1] = v.ypos;
  translate(g);
  r[7] = r[0];
  r[8] = v.boardadr; // set up outer limits
  r[1] = m.ldr(r[8] + 4);
  r[2] = m.ldr(r[8] + 8);
  r[9] = Math.imul(r[1], r[2]);
  r[8] = r[8] + K.boardhdrlen; // start
  r[9] = r[8] + r[9]; // end
  r[6] = v.boardwidth;
  r[7] = r[7] - (K.boxwidth >> 1);
  r[7] = r[7] - (r[6] << 3);
  r[5] = 1;
  r[4] = K.boxwidth;
  boxcheck(g);
  r[5] = r[6];
  r[4] = K.boxheight;
  boxcheck(g);
  r[5] = -1;
  r[4] = K.boxwidth;
  boxcheck(g);
  r[5] = -r[6];
  r[4] = K.boxheight;
  boxcheck(g);
}

// boxcheck (D2:12810-12865): R4 tiles from R7 in steps of R5, inside the board (R8 to R9); the byte is read whether or not
// it is inside, as the code does, so that R7 moves on
export function boxcheck(g) {
  const r = g.r, m = g.ram;
  do { // loop80
    let gt = r[7] > r[8];
    if (gt) gt = r[9] > r[7];
    r[0] = m.ldrb(r[7]); r[7] = r[7] + r[5];
    if (gt) gt = r[0] > K.triggerlim;
    if (gt) dowakeup(g);
    r[4] = r[4] - 1;
  } while (r[4] > 0);
}
