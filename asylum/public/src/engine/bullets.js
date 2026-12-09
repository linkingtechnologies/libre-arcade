// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The aliens' bullets (specs/port-map.md, bullets.js row): alfire (an alien fires at the player), bullets (the handler,
// with foundbul for each live bullet) and makebul. D2:nnnnn are D2 line numbers; the register file convention is
// board.js's.
//
// The bullet table (buladr) starts with its entry count (projno, 32), then
// bulentlen-byte entries: sprite, x, y, x speed, y speed, flags. bulctr is where the next search starts.

import { K } from './d2.js';
import { codeAt } from './ram.js';
import { bidforsound, distancevolume } from './sound.js';
import { translate, fntranslate } from './board.js';
import { causeexplobullet, projoffscr, clampspeed } from './projectiles.js';
import { bankAt } from './render.js';

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;

// makebul (D2:6385-6850): a bullet R4 (sprite) at R0, R1 moving R2, R3 with flags R5 in the first free entry from
// bulctr on, wrapping round once, and a zap if the player is near enough. Returns true when the table is full (V set).
export function makebul(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = r.slice(0, 6);
  r[10] = v.buladr;
  r[9] = m.ldr(r[10]); r[10] = r[10] + 4;
  r[8] = v.bulctr;
  r[1] = K.bulentlen;
  r[0] = Math.imul(r[8], r[1]);
  r[10] = r[10] + r[0];
  r[9] = r[9] - r[8];
  let found = false;
  do { // loop72
    r[0] = m.ldr(r[10]); r[10] = r[10] + K.bulentlen;
    if (r[0] === 0) { found = true; break; }
    r[8] = r[8] + 1;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
  if (!found) {
    r[10] = v.buladr;
    r[9] = v.bulctr;
    r[10] = r[10] + 4;
    do { // loop69
      r[0] = m.ldr(r[10]); r[10] = r[10] + K.bulentlen;
      if (r[0] === 0) { found = true; break; }
      r[8] = r[8] + 1;
      r[9] = r[9] - 1;
    } while (r[9] > 0);
  }
  r.set(s, 0);
  if (!found) return true;
  // foundmakebul
  r[10] = r[10] - K.bulentlen;
  if (r[5] < 1 << 16) r[5] = r[5] | (1 << 22);
  if (r[4] >= K.bulspritebase + 8) r[5] = r[5] | (0b1001 << 12);
  if (r[4] >= K.bulspritebase + 12) { r[5] = 1 << 21; r[5] = r[5] | (1 << 10); }
  if (r[4] === K.bulspritebase + 7 || r[4] === K.bulspritebase + 8) r[5] = r[5] | (1 << 13);
  if (r[4] === K.bulspritebase + 10) r[5] = r[5] | (1 << 14);
  m.str(r[10], r[4]); r[10] = r[10] + 4; // STMIA R10!,{R4}
  m.str(r[10], r[0]); m.str(r[10] + 4, r[1]); m.str(r[10] + 8, r[2]); m.str(r[10] + 12, r[3]); m.str(r[10] + 16, r[5]);
  r[9] = v.buladr;
  r[9] = m.ldr(r[9]);
  r[8] = r[8] + 1;
  while (r[8] >= r[9]) r[8] = r[8] - r[9]; // loop68
  v.bulctr = r[8];
  // the flags are those of the last CMP R8,R9, which left the loop on LT, so NE: always taken
  r[1] = m.ldr(r[10]);
  r[2] = m.ldr(r[10] + 4);
  if (!distancevolume(g)) return false; // nozapsound
  r[2] = r[1] & 0x7f; // vol
  if (r[2] > 0x7c) r[2] = 0x7c;
  r[0] = K.Explochannel;
  r[1] = K.Sampsmallzap;
  if (r[4] >= K.bulspritebase + 8) r[1] = K.Sampbigzap;
  r[3] = v.fullpitch;
  r[3] = r[3] + 0x1000;
  if (r[4] === K.bulspritebase + 8) { r[3] = r[3] + 0x800; r[2] = r[2] - 0x10; }
  r[4] = 0;
  r[5] = v.fullpitch;
  r[5] = r[5] << 16;
  r[5] = r[5] | (0xfe << 8);
  r[6] = 2; // lifetime (frames)
  bidforsound(g);
  return false;
}

// alfire (D2:4960-5410): an alien fires at the player. A spot near the player is picked (two random numbers), and if a
// target tile is there (or just to its right) a bullet starts from it aimed at the player's body; one kind of bullet
// by chance, another for a power or nutter target.
export function alfire(g) {
  const r = g.r, m = g.ram, v = g.v;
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
  let s0 = r[0], s1 = r[1];
  translate(g);
  r[6] = m.ldrb(r[0]);
  let found = r[6] >= K.targetlowlim && r[6] <= K.targethighlim;
  if (found) { r[0] = s0; r[1] = s1; } else { // nofoundtarget: the tile to the right
    r[6] = m.ldrb(r[0] + 1);
    r[0] = s0; r[1] = s1;
    r[0] = r[0] + (1 << 12);
    if (r[6] < K.targetlowlim) return;
    if (r[6] > K.targethighlim) return;
  }
  // foundtarget
  r[1] = r[1] + (16 << 8);
  r[2] = v.xpos;
  r[3] = v.ypos;
  r[3] = r[3] + (12 << 8); // aim at body
  r[2] = r[2] - r[0];
  r[3] = r[3] - r[1];
  r[2] = r[2] >> 6;
  r[3] = r[3] >> 6;
  s0 = r[0]; s1 = r[1];
  const s2 = r[2], s3 = r[3];
  r[1] = r[1] - (8 << 8);
  r[0] = r[0] + (8 << 8);
  r[0] = r[0] + (r[2] << 4);
  r[1] = r[1] + (r[3] << 4);
  translate(g);
  r[4] = m.ldrb(r[0]);
  const blocked = r[4] > K.targethighlim;
  r[0] = s0; r[1] = s1; r[2] = s2; r[3] = s3;
  if (blocked) return;
  r[4] = v.rnseed;
  r[4] = r[4] + 156;
  r[4] = r[4] ^ ror(r[4], 14);
  v.rnseed = r[4];
  r[6] = r[6] & ~3;
  r[4] = r[4] & 7;
  if (r[4] === 7) r[4] = 6;
  const ge = r[6] >= K.powertarget, eq = r[6] === K.powertarget;
  if (ge) r[4] = r[4] - 6;
  if (eq) r[4] = r[4] & 2;
  r[4] = r[4] + K.bulspritebase;
  if (eq) r[4] = r[4] + 8;
  if (r[6] === K.nuttertarget) {
    r[4] = v.rnseed;
    r[4] = r[4] & 3;
    r[4] = r[4] + K.bulspritebase + 12;
  }
  r[5] = 1 << 24;
  makebul(g);
}

// bullets (D2:5430-5505): every live bullet is moved and drawn (the explosion sprites are the area)
export function bullets(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[3] = v.exploadr;
  r[4] = v.fspareat;
  g.fsp.area = bankAt(g, r[3]);
  r[11] = v.buladr;
  r[9] = m.ldr(r[11]); r[11] = r[11] + 4;
  do { // loop71
    r[0] = m.ldr(r[11]); r[11] = r[11] + K.bulentlen;
    if (r[0] !== 0) foundbul(g);
    r[9] = r[9] - 1;
  } while (r[9] > 0);
}

// foundbul (D2:5510-6080): the bullet whose entry ends at R11. It moves, may home on the player (bit 13), is held to
// the speed limit, and ages; out of the zone or out of time it goes (it may split: bit 10), on the player it explodes
// (bulletkill), on a block it stops (bulhit) unless the tile is gas, an electric fence or a target. Keeps R9 and R11.
function foundbul(g) {
  const r = g.r;
  const s9 = r[9], s11 = r[11];
  foundbulbody(g);
  r[9] = s9; r[11] = s11;
}

function foundbulbody(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[11] = r[11] - (K.bulentlen - 4);
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4); r[2] = m.ldr(r[11] + 8); r[3] = m.ldr(r[11] + 12); r[4] = m.ldr(r[11] + 16);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  r[5] = v.xposmax;
  r[6] = v.yposmax;
  if (!(r[0] > K.xlowlim && r[5] > r[0] && r[1] > K.ylowlim && r[6] > r[1])) { projoffscr(g); return; }
  r[5] = r[2];
  if (r[5] < 0) r[5] = -r[5];
  if (!(r[5] > 1 << 12)) { // not bulnoacc
    if (r[4] & (1 << 14)) {
      r[2] = r[2] + (r[2] >> 4);
      r[3] = r[3] + (r[3] >> 4);
    }
  }
  // bulnoacc
  if ((r[4] & (1 << 13)) && !(r[4] > 3 << 22)) {
    r[6] = 1 << 4;
    if (r[4] & (1 << 12)) r[6] = 1 << 6;
    else {
      r[2] = r[2] - (r[2] >> 5);
      r[3] = r[3] - (r[3] >> 5);
    }
    r[7] = v.xpos;
    r[8] = v.ypos;
    r[7] = r[0] - r[7];
    if (r[7] < 0) r[2] = r[2] + r[6]; else r[2] = r[2] - r[6];
    r[8] = r[1] - r[8];
    if (r[8] < 0) r[3] = r[3] + r[6]; else r[3] = r[3] - r[6];
  }
  // bulnohome
  clampspeed(g);
  r[4] = r[4] - (1 << 16); // decrement the life counter
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]); m.str(r[11] + 16, r[4]);
  if (r[4] < 0) { buldestroy(g); return; } // out of time
  r[6] = v.pllx;
  if (r[0] > r[6]) {
    r[6] = v.plhx;
    if (r[6] > r[0]) {
      r[6] = v.plly;
      if (r[1] > r[6]) {
        r[6] = v.plhy;
        if (r[6] > r[1]) { // bulletkill
          r[0] = 0;
          m.str(r[11] - 4, r[0]);
          causeexplobullet(g);
          return;
        }
      }
    }
  }
  fntranslate(g);
  r[1] = m.ldrb(r[0]);
  if (r[1] >= 16) { // bulhit
    if (r[1] >= K.translowlim && r[1] <= K.transhighlim) { bulhitins(g); return; }
    if (r[1] >= K.targetlowlim && r[1] <= K.targethighlim) { bulhitins(g); return; }
    r[2] = 0; // nobultarget
    m.str(r[11] - 4, r[2]);
    // bulnodestroy
    r[0] = m.ldr(r[11] + 16);
    if (r[0] & (1 << 15)) { causeexplobullet(g); return; }
    buldestroy(g);
    return;
  }
  bulhitins(g);
}

// bulhitins (D2:5830-5950): the bullet drawn, unless the aliens are not being plotted (masterplotal); the two kinds
// that flicker swap their sprite with the frame
function bulhitins(g) {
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
  if (r[0] === K.bulspritebase + 8 || r[0] === K.bulspritebase + 10) {
    r[5] = v.framectr;
    r[5] = r[5] & 4;
    r[0] = r[0] ^ (r[5] >> 2);
  }
  g.fsp.plot(r[0], r[1], r[2]);
}

// buldestroy (D2:6050-6080): out of time (or stopped, bit 15 clear): it may split (bit 10), else it goes
function buldestroy(g) {
  const r = g.r, m = g.ram;
  r[0] = m.ldr(r[11] + 16);
  if (r[0] & (1 << 10)) { bulsplit(g); return; }
  r[0] = 0;
  m.str(r[11] - 4, r[0]);
}

// bulsplit (D2:6145-6330): seven bullets in a fan (splittab) at a quarter of its speed, of a kind chosen at random or
// following its own kind; the bullet goes
function bulsplit(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4); r[2] = m.ldr(r[11] + 8); r[3] = m.ldr(r[11] + 12);
  r[2] = r[2] >> 2;
  r[3] = r[3] >> 2;
  r[6] = v.rnseed;
  r[6] = r[6] ^ ror(r[6], 22);
  r[6] = r[6] + (56 << 8);
  v.rnseed = r[6];
  r[4] = r[6] & 7;
  if (r[4] === 7) r[4] = 0;
  r[7] = m.ldr(r[11] - 4);
  if (r[7] === K.bulspritebase + 13) r[4] = 7;
  if (r[7] === K.bulspritebase + 14) r[4] = 10;
  if (r[7] === K.bulspritebase + 15) { r[4] = r[4] & 3; r[4] = r[4] + 12; }
  if (r[4] === 15) r[4] = 0;
  r[4] = r[4] + K.bulspritebase;
  r[5] = 1 << 22;
  r[10] = codeAt('splittab');
  r[9] = 7;
  do { // loop75
    r[6] = m.ldr(r[10]); r[7] = m.ldr(r[10] + 4); r[10] = r[10] + 8;
    const s = [r[0], r[1], r[2], r[3], r[4], r[5], r[9], r[10], r[11]];
    r[2] = r[2] + r[6];
    r[3] = r[3] + r[7];
    makebul(g);
    [r[0], r[1], r[2], r[3], r[4], r[5], r[9], r[10], r[11]] = s;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
  r[0] = 0;
  m.str(r[11] - 4, r[0]);
}
