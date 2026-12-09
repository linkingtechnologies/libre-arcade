// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Explosions (specs/port-map.md, explosions.js row), so far the ones the player's routines start: explogo,
// explogoquiet, explogonopyro, explogonopyroquiet, atomexplogo, explocreate, explocreatequiet (with noobject), embercreate, and fuelairproc. D2:nnnnn are D2 line
// numbers; the register file convention is board.js's.
//
// R10 is the object that explodes (it becomes the explosion), or a number below 8 for an explosion at R1, R2 that is
// a new object (noobject); R3, R4 the explosion's speed.

import { K } from './d2.js';
import { softmakeobj } from './objects.js';
import { bidforsound, distancevolume } from './sound.js';

// explogo (D2:11865-11880)
export function explogo(g) { explocreate(g); embercreate(g); }
// explogoquiet (D2:11780-11795)
export function explogoquiet(g) { explocreatequiet(g); embercreate(g); }
// explogonopyro (D2:11730-11745)
export function explogonopyro(g) { explocreate(g); }
// explogonopyroquiet (D2:11755-11765)
export function explogonopyroquiet(g) { explocreatequiet(g); }

// explogomaybe (D2:11810-11855): an explosion, with embers one time in four
export function explogomaybe(g) {
  const r = g.r, v = g.v;
  explocreate(g);
  r[0] = v.rnseed;
  r[0] = r[0] ^ (((r[0] >>> 12) | (r[0] << 20)) | 0);
  r[0] = r[0] + 124;
  v.rnseed = r[0];
  r[0] = r[0] & 3;
  if (r[0] === 0) embercreate(g);
}

// explocreate (D2:11895-12045): the explosion's sound if the player is near enough, then explocreatequiet
export function explocreate(g) {
  const r = g.r, m = g.ram;
  if (r[10] >= 8) { r[1] = m.ldr(r[10] + 4); r[2] = m.ldr(r[10] + 8); }
  const s1 = r[1], s2 = r[2], s3 = r[3], s4 = r[4], s10 = r[10];
  if (distancevolume(g)) {
    r[2] = r[1] & 0x7f; // vol
    if (r[2] > 0x7c) r[2] = 0x7c;
    r[0] = K.Explochannel;
    r[1] = K.SampExplo;
    r[3] = 0x3800; // pitch
    r[4] = 0;
    r[5] = 0;
    r[6] = 10; // lifetime (frames)
    bidforsound(g);
  }
  r[1] = s1; r[2] = s2; r[3] = s3; r[4] = s4; r[10] = s10;
  explocreatequiet(g);
}

// explocreatequiet (D2:12050-12120): the object at R10 becomes an explosion
export function explocreatequiet(g) {
  const r = g.r, m = g.ram;
  if (r[10] < 8) { noobject(g); return; }
  r[0] = K.Explo;
  m.str(r[10], r[0]);
  r[1] = m.ldr(r[10] + 4);
  r[2] = m.ldr(r[10] + 8);
  m.str(r[10] + 12, r[3]);
  m.str(r[10] + 16, r[4]);
  r[0] = 0;
  m.str(r[10] + 20, r[0]);
}

// noobject (D2:11670-11720): a new explosion object at R1, R2 + 8 pixels; R10 = 1 marks it (flags bit 15)
function noobject(g) {
  const r = g.r;
  r[0] = K.Explo;
  r[2] = r[2] + (8 << 8);
  r[5] = 0;
  if (r[10] === 1) r[5] = 1 << 15;
  const s = r.slice(1, 6);
  softmakeobj(g);
  r.set(s, 1);
}

// embercreate (D2:12125-12185): two embers at R1, R2, flying up to either side. R6 goes into them as the caller left
// it (literal).
export function embercreate(g) {
  const r = g.r;
  r[0] = K.Ember;
  r[3] = 1 << 8;
  r[4] = ~(1 << 8);
  r[5] = 0;
  const s = r.slice(0, 6);
  softmakeobj(g);
  r.set(s, 0);
  r[3] = ~r[3];
  softmakeobj(g);
}

// atomexplogo (D2:12200-12460): an atom bomb's five explosions round R1, R2, and its sound if the player is near
export function atomexplogo(g) {
  const r = g.r, v = g.v;
  const save = () => [r[1], r[2], r[3], r[4], r[10]];
  const load = (s) => { [r[1], r[2], r[3], r[4], r[10]] = s; };
  let s = save();
  explogoquiet(g);
  load(s);
  r[2] = r[2] - (16 << 8);
  r[4] = ~(1 << 6);
  const xy = [r[1], r[2]];
  s = save();
  explogoquiet(g);
  load(s);
  r[4] = ~(1 << 7);
  r[2] = r[2] - (16 << 8);
  s = save();
  explogoquiet(g);
  load(s);
  r[4] = ~(3 << 5);
  r[3] = 1 << 6;
  r[2] = r[2] + (8 << 8);
  r[1] = r[1] + (12 << 8);
  s = save();
  explogoquiet(g);
  load(s);
  r[1] = r[1] - (24 << 8);
  r[3] = ~(1 << 6);
  explogoquiet(g);
  [r[1], r[2]] = xy;
  r[0] = v.xpos;
  r[1] = r[1] - r[0];
  r[7] = r[1] >> 9;
  if (r[1] < 0) r[1] = ~r[1];
  r[0] = v.ypos;
  r[2] = r[2] - r[0];
  if (r[2] < 0) r[2] = ~r[2];
  r[1] = r[1] + r[2];
  r[1] = r[1] >> 12;
  r[1] = 0x8f - r[1];
  if (r[1] > 0x7f) r[1] = 0x7f;
  if (r[1] < 60) return; // noatomsound
  r[0] = K.Explochannel;
  r[2] = r[1] & 0x7f;
  r[2] = 0x7f;
  r[1] = K.SampAtomExplo;
  r[3] = 0x2800;
  r[4] = 0;
  r[5] = 0;
  r[6] = 50;
  bidforsound(g); // R7 is the x distance >> 9 from above (literal)
}

// fuelairproc (D2:11365-11660): the fuel-air clouds spread: every frameinc-th round (a longer wait the fuller the table),
// the two tables (fueltabread, fueltabwrite) swap and each cell of the old one lays gas (gaslowlim) on its free
// neighbours, listing them in the new one; the new table ends with a 0
export function fuelairproc(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = v.fuelairlastframe;
  r[1] = v.fueltabctr;
  r[2] = v.framectr;
  r[1] = K.fuelairduration - r[1];
  r[0] = r[0] + (r[1] >> 1);
  if (r[0] > r[2]) return;
  v.fuelairlastframe = r[2];
  r[11] = v.fueltabread;
  r[10] = v.fueltabwrite;
  v.fueltabread = r[10];
  v.fueltabwrite = r[11];
  r[0] = v.fueltabctr;
  r[0] = r[0] - 1;
  if (r[0] >= 0) {
    v.fueltabctr = r[0];
    r[9] = v.boardwidth;
    r[7] = r[10] + K.fueltablim;
    r[2] = K.gaslowlim;
    for (;;) { // loop22
      r[8] = m.ldr(r[11]); r[11] = r[11] + 4;
      if (r[8] === 0) break;
      r[0] = m.ldrb(r[8]);
      r[0] = r[0] & ~1;
      if (r[0] === K.gaslowlim) {
        for (const d of [-1, r[9], 1, -r[9]]) {
          r[1] = r[8] + d;
          r[0] = m.ldrb(r[1]);
          if (r[0] === 0) { m.strb(r[1], r[2]); m.str(r[10], r[1]); r[10] = r[10] + 4; }
        }
      }
      if (!(r[10] < r[7])) break;
    }
  }
  r[0] = 0;
  m.str(r[10], r[0]); // fuelprocdone
}
