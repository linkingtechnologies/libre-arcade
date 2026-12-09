// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The moving messages of D2 (specs/port-map.md, text.js row): texthandler, textproc, message, startmessage,
// deathmessage. D2:nnnnn are D2 line numbers. Checked against the shipped GameCode on the M2b machine
// (test/render-parity.test.mjs, and test/player-parity.test.mjs from M3).
//
// The text table (texttabofs, D2:865) holds textno entries of textlen bytes, six words each: time left (frames), x
// and y (8.8), x and y speed (8.8), and the address of the string. A message is one of D2's FNmessage blocks
// (D2:60175) in the code area: five words, then the string in FSPChars codes (sprite + 1), ended by 0 and padded to a
// word.

import { K } from './d2.js';
import { VARS, codeAt } from './ram.js';
import { bankAt } from './render.js';

const TEXTTAB = VARS + K.texttabofs;

// texthandler (D2:4390-4460)
export function texthandler(g) {
  g.fsp.area = bankAt(g, g.v.charsadr);
  for (let e = 0; e < K.textno; e++) if (g.ram.ldr(TEXTTAB + e * K.textlen) !== 0) textproc(g, TEXTTAB + e * K.textlen);
}

// textproc (D2:4475-4675): counts the time down, moves the text frameinc steps (at least one) and draws it
function textproc(g, i) {
  const m = g.ram, s = m.u8;
  let r4 = g.v.frameinc;
  if (r4 > 4) r4 = 4;
  let r0 = (m.ldr(i) - r4) | 0;
  if (r0 < 0) r0 = 0;
  m.str(i, r0);
  let x = m.ldr(i + 4), y = m.ldr(i + 8);
  do { x = (x + m.ldr(i + 12)) | 0; y = (y + m.ldr(i + 16)) | 0; } while (--r4 > 0); // loopb1
  m.str(i + 4, x); m.str(i + 8, y);
  let r1 = x >> 8;
  const r2 = y >> 8;
  let p = m.ldr(i + 20);
  let c = s[p++];
  while (c !== 0) { // loopa7
    g.fsp.plot(c - 1, r1, r2);
    r1 += 14;
    if (c <= 10) r1 += 2;
    if (c > 43) r1 -= 6;
    c = s[p++];
  }
}

// message (D2:4705-4850): puts the message at address R0 into the first free entry of the text table (textadr; none
// free: it is dropped) and returns in R0 the address of the message after it (dropped: R0 unchanged, literal).
// Changes R1-R4, R9-R11.
export function message(g) {
  const r = g.r, m = g.ram;
  const s0 = r[0];
  r[10] = r[0];
  r[9] = K.textno;
  r[11] = g.v.textadr;
  for (;;) { // loopa8
    r[0] = m.ldr(r[11]);
    if (r[0] === 0) break;
    r[11] = r[11] + K.textlen;
    r[9] = r[9] - 1;
    if (!(r[9] > 0)) { r[0] = s0; return; }
  }
  // messageproc
  for (let i = 0; i < 5; i++) r[i] = m.ldr(r[10] + i * 4);
  for (let i = 0; i < 5; i++) m.str(r[11] + i * 4, r[i]);
  r[10] = r[10] + 20;
  m.str(r[11] + 20, r[10]);
  r[0] = s0;
  r[0] = r[0] + 24;
  do { r[1] = m.ldrb(r[0]); r[0] = r[0] + 1; } while (r[1] !== 0); // loopb0
  r[0] = r[0] + 3;
  r[0] = r[0] & ~3;
}

// startmessage (D2:4860-4880)
export function startmessage(g) {
  g.r[0] = codeAt('startmess');
  message(g);
}

// deathmessage (D2:4900-4935): "Snuffed It!", and "GAME OVER" with no lives left (the second record follows the first)
export function deathmessage(g) {
  const r = g.r;
  r[0] = codeAt('deathmess');
  message(g);
  r[1] = g.v.lives;
  if (r[1] === 0) message(g);
}
