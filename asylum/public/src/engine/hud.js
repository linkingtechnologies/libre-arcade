// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The score and strength displays of D2 (specs/port-map.md, hud.js row): wipearea, wipearearead, scorewipe,
// scorewiperead, showscore, showstrength, scoreadd. Transcribed routine by routine; D2:nnnnn are D2 line numbers.
// Checked against the shipped GameCode on the M2b machine (test/render-parity.test.mjs, test/player-parity.test.mjs).
//
// plscore is D2's 8-byte score (one digit per byte, 0-10, from the left; "Two words", D2:1985), wipescrst the
// 16x128-byte save area (D2:885).

import { K } from './d2.js';
import { A, VARS, SCREEN } from './ram.js';
import { releaseclip, bankAt } from './render.js';

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;
const ldr = (m, a) => (m[a] | (m[a + 1] << 8) | (m[a + 2] << 16) | (m[a + 3] << 24)) | 0;
function str(m, a, w) { m[a] = w; m[a + 1] = w >>> 8; m[a + 2] = w >>> 16; m[a + 3] = w >>> 24; }

// the screen index of a 128x16 area centred on (r0, r1): r2 = width (multiple of 8), r3 = height (multiple of 2)
const wipeaddr = (g, r0, r1, r2, r3) => g.v.screenuse - SCREEN + r0 + Math.imul(r1, g.v.hbytes) - (Math.imul(g.v.hbytes, r3) >> 1) - (r2 >> 1);
const WIPESCR = VARS + K.wipescrst;

// wipearea (D2:9960-10080): the saved area back onto the screen (16 rows of 128 bytes, whatever r2 and r3 say)
export function wipearea(g, r0, r1, r2, r3) {
  let a = wipeaddr(g, r0, r1, r2, r3);
  const w = g.ram.u8;
  for (let row = 0; row < 16; row++, a += 320) g.mem.set(w.subarray(WIPESCR + row * 128, WIPESCR + row * 128 + 128), a);
}

// wipearearead (D2:10090-10210): the screen area into the save area
export function wipearearead(g, r0, r1, r2, r3) {
  let a = wipeaddr(g, r0, r1, r2, r3);
  for (let row = 0; row < 16; row++, a += 320) g.ram.u8.set(g.mem.subarray(a, a + 128), WIPESCR + row * 128);
}

// scorewipe, scorewiperead (D2:10220-10300)
export function scorewipe(g) { wipearea(g, 160, K.scoreyofs, 16 * 8, 16); }
export function scorewiperead(g) { wipearearead(g, 160, K.scoreyofs, 16 * 8, 16); }

// showscore (D2:10310-10495): eight digits from FSPChars, the first two left out (and the rest moved half a character
// left) while they are 0
export function showscore(g) {
  const sc = g.ram.u8;
  g.fsp.area = bankAt(g, g.v.charsadr);
  releaseclip(g);
  let p = A.plscore;
  let r1 = K.scorexofs;
  const r2 = K.scoreyofs;
  let r6 = 8;
  if (sc[p] === 0) {
    r1 += K.charwidth / 2; p++; r6--;
    if (sc[p] === 0) { r1 += K.charwidth / 2; p++; r6--; }
  }
  do { // loop36
    const r0 = sc[p++];
    if (r0 <= 10) g.fsp.plot(r0, r1, r2);
    r1 += K.charwidth; // scoreskip
  } while (--r6 > 0);
}

// showstrength (D2:10760-11345): the lager top-up, then the strength bar, one 4-pixel column at a time for 6 rows:
// red noise (lifeseed1, new every frame) up to the strength, grey noise (lifeseed2, kept for two frames) after it, and
// one masked column where the strength ends inside a column.
export function showstrength(g) {
  const v = g.v, mem = g.mem;
  if (v.lagerctr !== 0) {
    const r1 = v.frameinc;
    let r0 = v.lagerctr - r1;
    if (r0 < 0) r0 = 0;
    v.lagerctr = r0;
    r0 = (v.plstrength + (r1 << 6)) | 0;
    if (r0 > K.strengthinit) r0 = K.strengthinit;
    let r2 = (v.laststrength + (r1 << 6)) | 0;
    if (r2 > K.strengthinit) r2 = K.strengthinit;
    v.laststrength = r2;
    v.plstrength = r0;
  }
  // nolager
  const r5 = v.hbytes;
  const start = v.screenuse - SCREEN + Math.imul(K.strengthyofs, r5) + K.strengthxofs;
  let r10 = start;
  let r9 = (v.lifeseed1 + 137) | 0;
  r9 = (r9 ^ ror(r9, 13)) | 0;
  v.lifeseed1 = r9;
  let r11 = v.strengthcoltab; // D2:10915; the red half of strengthcol
  let r3 = v.plstrength;
  if (r3 > K.strengthmax) r3 = K.strengthmax;
  if (r3 < 0) r3 = 0;
  r3 >>= 8;
  let r7 = 0;
  while (r3 > 0) { // loop31
    let r4 = r10;
    for (let r6 = 6; r6 > 0; r6--) { // loop32
      r9 = (r9 + 137) | 0;
      r9 = (r9 ^ ror(r9, 13)) | 0;
      str(mem, r4, g.ram.ldr(r11 + (r9 & 0x1f)));
      r4 += r5;
    }
    r10 += 4; r7++; r3 -= 4;
  }
  // writeblue
  r10 = start + (K.spstrengthmax >> 8);
  r11 += 0x24;
  r9 = (v.lifeseed2 + 137) | 0;
  r9 = (r9 ^ ror(r9, 13)) | 0;
  if ((v.framectr - v.laststrengthframe) >>> 0 > 2) { v.lifeseed2 = r9; v.laststrengthframe = v.framectr; }
  while (r7 <= (K.spstrengthmax >> 8) / 4) { // loop35
    let r4 = r10;
    for (let r6 = 6; r6 > 0; r6--) { // loop34
      r9 = (r9 + 137) | 0;
      r9 = (r9 ^ ror(r9, 13)) | 0;
      str(mem, r4, g.ram.ldr(r11 + (r9 & 0x1f)));
      r4 += r5;
    }
    r10 -= 4; r7++;
  }
  // writemaskedlife
  let r2 = 0; // the mask
  if (r3 >= -3) r2 += 0xff;
  if (r3 >= -2) r2 += 0xff << 8;
  if (r3 >= -1) r2 += 0xff << 16;
  if (r3 >= 0) return;
  let r4 = r10;
  for (let r6 = 6; r6 > 0; r6--) { // loop33
    r9 = (r9 + 137) | 0;
    r9 = (r9 ^ ror(r9, 13)) | 0;
    const r0 = g.ram.ldr(r11 + (r9 & 0x1f)) & ~r2;
    str(mem, r4, r0 | (ldr(mem, r4) & r2));
    r4 += r5;
  }
}

// scoreadd (D2:10510-10745): plscoreadd added into the eight score digits (plscore, one byte a digit, most significant
// first), by the powers of ten in addtab, then the carries; on the register file (M3)
export function scoreadd(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[5] = v.plscoreadd;
  if (r[5] === 0) return;
  r[0] = 0;
  v.plscoreadd = r[0];
  r[6] = 8;
  r[10] = A.plscore;
  r[11] = v.addtabadr;
  do { // loop37
    r[0] = m.ldr(r[11]);
    r[11] = r[11] + 4;
    if (!(r[5] < r[0])) {
      r[1] = 0;
      if (r[5] >= r[0] << 3) { r[1] = r[1] + 8; r[5] = r[5] - (r[0] << 3); }
      if (r[5] >= r[0] << 2) { r[1] = r[1] + 4; r[5] = r[5] - (r[0] << 2); }
      if (r[5] >= r[0] << 1) { r[1] = r[1] + 2; r[5] = r[5] - (r[0] << 1); }
      if (r[5] >= r[0]) { r[1] = r[1] + 1; r[5] = r[5] - r[0]; }
      r[0] = m.ldrb(r[10]);
      r[0] = r[0] + r[1];
      m.strb(r[10], r[0]);
    }
    // scoreaddskip
    r[10] = r[10] + 1;
    r[6] = r[6] - 1;
  } while (r[6] > 0);
  r[6] = 8; // now handle carries
  r[1] = 0;
  do { // loop38
    r[10] = r[10] - 1;
    r[0] = m.ldrb(r[10]);
    r[0] = r[0] + r[1];
    if (r[0] >= 10) { r[0] = r[0] - 10; r[1] = 1; } else r[1] = 0;
    m.strb(r[10], r[0]);
    r[6] = r[6] - 1;
  } while (r[6] > 0);
}
