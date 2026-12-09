// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The player (specs/port-map.md, player.js row): movement and board collision (plmove, bcheck, fallinggap and the
// no* routines), wind, crumbling floors, teleporters, platforms taken off the board, extenders, the neuron shutdown,
// firing (playerfire, dofire, launchrocket, the get* weapons), weapons picked up (weaponcheck), death (seeifdead) and
// the drawing of the player (playerplot, with dotelep, snuffhandler and seestars). D2:nnnnn are D2 line numbers; the
// register file convention is board.js's.
//
// Positions and speeds are 8.8 fixed point (pixels); a board tile is 16 pixels (>> 12). pladr1-8 are the board
// addresses round the player: 1-6 the 2x3 tiles it covers, 7-8 the two under its feet.

import { K } from './d2.js';
import { A, codeAt } from './ram.js';
import { translate, backtranslate, deletepoint } from './board.js';
import { keyread } from './input.js';
import { colcheck } from './collision.js';
import { restartplayer } from './game.js';
import { bidforsound, bidforsoundforce } from './sound.js';
import { makeobj } from './objects.js';
import { makeproj } from './projectiles.js';
import { explogoquiet, explogonopyroquiet } from './explosions.js';
import { screenwakeup } from './wakeup.js';
import { bankAt, writeclip } from './render.js';
import { message, deathmessage } from './text.js';

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;

// plmove (D2:31215-32890): one step of the player
export function plmove(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[0] = v.shutdownctr;
  if (r[0] !== 0) { r[0] = r[0] + 1; v.shutdownctr = r[0]; }
  if (r[0] === 150) { r[0] = 0; v.plzone = r[0]; }
  if (r[0] !== 0) deletepoint(g);
  keyread(g);
  r[0] = v.snuffctr;
  const dying = r[0] !== 0;
  r[0] = 0;
  if (dying) { m.str(A.uppress, r[0]); v.fire = r[0]; } // a word store: uppress, downpress, leftpress, rightpress
  r[0] = v.vvec;
  r[0] = r[0] - (r[0] >> 5);
  v.vvec = r[0];
  r[0] = v.hvec;
  r[0] = r[0] - (r[0] >> 5);
  v.hvec = r[0];
  r[0] = v.leftpress;
  r[1] = v.rightpress;
  r[2] = 0;
  if (r[0] > r[1]) r[2] = 1;
  if (r[0] !== r[1]) v.plface = r[2];
  r[2] = 2 << 8;
  if (r[0] < 4 && r[1] < 4) r[2] = 1 << 8;
  if (r[0] > r[1]) r[2] = -r[2];
  if (r[0] === r[1]) r[2] = 0;
  r[3] = v.falling;
  r[0] = v.hvec;
  r[0] = r[0] + (r[2] >> 5);
  if (r[3] <= 4) r[0] = r[2];
  v.hvec = r[0];
  // cheatins
  r[0] = v.downpress;
  const ge32 = r[0] >= 32;
  r[0] = 1 << 10;
  if (ge32) v.windctr = r[0];
  r[0] = v.windctr;
  if (r[0] !== 0) windcheck(g);
  r[0] = v.xpos;
  r[1] = v.ypos;
  r[2] = v.hvec;
  r[3] = v.vvec;
  if (r[2] > K.speedlim) r[2] = K.speedlim;
  if (r[2] < -K.speedlim) r[2] = ~K.speedlim; // MVNLT: -(15<<8)-1 (one's complement, literal)
  if (r[3] > K.speedlim) r[3] = K.speedlim;
  if (r[3] < -K.speedlim) r[3] = ~K.speedlim;
  v.hvec = r[2];
  v.vvec = r[3];
  r[4] = v.ypos;
  v.platypos = r[4];
  r[4] = 0;
  v.colchecktype = r[4];
  colcheck(g);
  r[0] = v.platuphit;
  v.pluphit = r[0];
  r[0] = v.xpos;
  r[1] = v.ypos;
  bcheck(g);
  r[0] = v.uphit;
  v.pluphit = r[0];
  // the move uses R2, R3 as the checks left them; hvec keeps the speed from before them (M2b, literal)
  if (r[3] > 1 << 12) r[3] = 1 << 12;
  if (r[3] < -(1 << 12)) r[3] = ~(1 << 12);
  r[0] = v.xpos;
  r[1] = v.ypos;
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  v.xpos = r[0];
  v.ypos = r[1];
  r[5] = v.xposmax;
  r[6] = v.yposmax;
  {
    const s2 = r[2], s3 = r[3];
    if (!(r[0] > K.xlowlim && r[5] > r[0] && r[1] > K.ylowlim && r[6] > r[1])) restartplayer(g);
    r[2] = s2; r[3] = s3;
  }
  r[0] = v.xpos;
  r[1] = v.ypos;
  r[4] = v.snuffctr;
  if (r[4] === 0) {
    r[1] = r[1] + (6 << 8);
    v.vvec = r[3];
    r[4] = r[0] - K.plwidth / 2;
    v.pllx = r[4];
    r[4] = r[0] + K.plwidth / 2;
    v.plhx = r[4];
    r[4] = r[1] - K.plheight / 2;
    r[5] = v.plotterofs;
    r[4] = r[4] + (r[5] << 8);
    v.plly = r[4];
    r[4] = r[1] + K.plheight / 2;
    v.plhy = r[4];
    r[1] = v.ypos;
    r[1] = r[1] - (6 << 8); // - adjustment
  } else { // fakecolch
    r[4] = 0;
    v.plhx = r[4];
    v.plhy = r[4];
    r[4] = 1;
    v.pllx = r[4];
    v.plly = r[4];
  }
  // fakeins
  translate(g);
  r[5] = v.boardwidth;
  v.pladr1 = r[0];
  r[1] = r[0] + 1;
  v.pladr2 = r[1];
  r[0] = r[0] + r[5];
  v.pladr3 = r[0];
  r[1] = r[0] + 1;
  v.pladr4 = r[1];
  r[0] = r[0] + r[5];
  v.pladr5 = r[0];
  r[1] = r[0] + 1;
  v.pladr6 = r[1];
  // a jump starts only on the ground or on a platform
  r[0] = v.falling;
  if (r[0] === 0 || r[0] === 0xff) {
    r[0] = v.uppress;
    if (r[0] !== 0) {
      r[1] = v.downpress;
      if (r[1] > r[0]) { // up and down: a shorter jump
        r[0] = r[1] - r[0];
        r[0] = 0x100 - r[0];
        r[0] = ~(r[0] << 3); // MVNGT: -(x<<3)-1 (literal)
      } else r[0] = ~(19 << 7); // MVNLE: -2433 (literal)
      v.vvec = r[0];
      r[0] = 1;
      v.falling = r[0];
      const s = r.slice(4, 7);
      r[0] = K.Playerchannel;
      r[1] = K.SampJump;
      r[2] = 0x5f;
      r[3] = 0x4600;
      r[4] = 0;
      r[5] = 0;
      r[6] = 4;
      r[7] = 0;
      bidforsound(g);
      r.set(s, 4);
    }
  }
  // jumpins
  r[0] = v.xpos;
  r[1] = v.ypos;
  r[1] = r[1] + (1 << 8);
  translate(g);
  r[11] = r[0];
  r[1] = r[11] + r[5];
  v.pladr7 = r[1];
  r[1] = r[1] + 1;
  v.pladr8 = r[1];
  r[1] = v.pladr7;
  crumblecheck(g);
  r[1] = v.pladr8;
  crumblecheck(g);
  r[1] = v.pladr7;
  r[0] = m.ldrb(r[1]);
  let ground = r[0] >= K.blim;
  if (!ground) { r[1] = v.pladr8; r[0] = m.ldrb(r[1]); ground = r[0] >= K.blim; }
  let nofall = ground;
  if (!ground) {
    r[0] = v.falling;
    r[0] = r[0] + 1;
    if (r[0] !== 0xff) v.falling = r[0]; // a byte: 0xFF (on a platform) + 1 stores 0
    if (r[0] === 0x100) nofall = true; // standing on a platform
    else {
      r[1] = v.vvec;
      if (r[1] < 12 << 8) r[1] = r[1] + (8 << 4);
      if (r[0] > 1) v.vvec = r[1];
    }
  }
  if (nofall) { r[0] = 0; v.falling = r[0]; }
  // nofallins, fallins: a platform tile under the right foot puts its left half back
  r[0] = v.pladr8;
  r[1] = m.ldrb(r[0]);
  if (r[1] >= K.platlowlim + 1 && r[1] <= K.plathighlim + 1 && (r[1] & 1)) { r[1] = r[1] - 1; m.strb(r[0] - 1, r[1]); }
  // noplatrebuild: a platform tile under the left foot becomes a platform object (a hidden one after 50 frames on it)
  r[0] = v.pladr7;
  r[1] = m.ldrb(r[0]);
  if (r[1] >= K.platlowlim && r[1] <= K.plathighlim) {
    r[4] = 0;
    let take = true;
    if (r[1] !== K.plathighlim) v.hiddenplatctr = r[4];
    else {
      r[4] = v.hiddenplatctr;
      r[5] = v.frameinc;
      r[4] = r[4] + r[5];
      v.hiddenplatctr = r[4];
      take = r[4] >= 50;
    }
    if (take && (r[1] & 1) === 0) { plplattoobj(g); return; } // nohidplat
  }
  // fallinscont
  r[0] = v.pladr7;
  r[1] = m.ldrb(r[0]);
  if (!(r[1] & 1) && r[1] >= K.teleplowlim && r[1] <= K.telephighlim) telep(g);
  // notelep: a platform tile over the head becomes a platform object
  r[0] = v.pladr1;
  r[1] = v.boardwidth;
  r[0] = r[0] - r[1];
  r[1] = m.ldrb(r[0]);
  if (r[1] >= K.platlowlim && r[1] <= K.plathighlim - 1) { plplattoobj(g); return; } // not hidden platforms
  r[0] = r[0] + 1; // notelepcont1
  r[1] = m.ldrb(r[0]);
  if (r[1] >= K.platlowlim && r[1] <= K.plathighlim - 1) { plplattoobj(g); return; }
  // notelepcont2
  r[0] = v.pladr7;
  r[1] = m.ldrb(r[0]);
  if (r[1] === K.extendno + 1) { doextendfromleft(g); return; }
  r[0] = v.pladr8;
  r[1] = m.ldrb(r[0]);
  if (r[1] === K.extendno + 2) { doextendfromright(g); return; }
  r[0] = v.pladr7;
  r[1] = m.ldrb(r[0]);
  if (r[1] === K.shutdownno) { // a neuron's shutdown point
    r[1] = 14;
    m.strb(r[0], r[1]);
    r[0] = 1;
    v.shutdownctr = r[0];
    r[0] = v.neuronctr;
    r[0] = r[0] + 1;
    v.neuronctr = r[0];
    r[3] = 3;
    do { // shutloop
      const s3 = r[3];
      r[7] = r[3] << 6;
      r[7] = r[7] - 96;
      r[0] = r[3];
      r[1] = K.Samprave;
      r[2] = 0x1f;
      r[3] = r[3] << 8;
      r[3] = r[3] + 0x3000;
      r[4] = v.soundvol;
      r[4] = r[4] << 25;
      r[4] = r[4] + 0x1000;
      r[5] = 0xff00;
      r[5] = r[5] + (0x100 << 16);
      r[6] = 100;
      bidforsoundforce(g);
      r[3] = s3;
      r[3] = r[3] - 1;
    } while (r[3] > 0);
  }
  playerfire(g); // plattoins
}

// doextendfromleft (D2:32900-33000): stepping on an extender's left end starts it growing right (R0 = pladr7)
function doextendfromleft(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[1] = v.extending;
  if (r[1] === 0) {
    r[1] = m.ldrb(r[0] + 1);
    if (r[1] === 0) {
      backtranslate(g);
      r[2] = r[1];
      r[1] = r[0];
      r[2] = r[2] + (15 << 8);
      r[1] = r[1] - (8 << 8);
      r[0] = K.Extender;
      r[3] = 1 << 8;
      r[4] = 0;
      r[5] = K.extendno;
      r[6] = 0;
      makeobj(g);
      r[0] = 20;
      v.extending = r[0];
    }
  }
  playerfire(g);
}

// doextendfromright (D2:33010-33115): the same from the right end (R0 = pladr8)
function doextendfromright(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[1] = v.extending;
  if (r[1] === 0) {
    r[1] = m.ldrb(r[0] - 1);
    if (r[1] === 0) {
      backtranslate(g);
      r[2] = r[1];
      r[1] = r[0];
      r[1] = r[1] + (8 << 8);
      r[2] = r[2] + (15 << 8);
      r[0] = K.Extender;
      r[3] = ~((1 << 8) - 1);
      r[4] = 0;
      r[5] = K.extendno;
      r[6] = 0;
      makeobj(g);
      r[0] = 20;
      v.extending = r[0];
    }
  }
  playerfire(g);
}

// windcheck (D2:33125-33215): wind tiles round the player push it; the wind counter runs down, fast when there is none
export function windcheck(g) {
  const r = g.r, v = g.v;
  r[1] = v.pladr1;
  if (r[1] === 0) return;
  r[4] = 0;
  seeifwind(g);
  r[1] = v.pladr2;
  seeifwind(g);
  r[1] = v.pladr3;
  seeifwind(g);
  r[1] = v.pladr4;
  seeifwind(g);
  r[0] = v.windctr;
  if (r[4] === 0) r[0] = r[0] - 64;
  r[0] = r[0] - 1;
  if (r[0] < 0) r[0] = 0;
  v.windctr = r[0];
}

// seeifwind (D2:33230-33315): the tile at R1: 2 and 3 blow left and right, 12 and 13 up and down; R4 = 1 if any
export function seeifwind(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[2] = v.hvec;
  r[3] = v.vvec;
  r[0] = m.ldrb(r[1]);
  if (r[0] === 2) { r[2] = r[2] - K.windspeed * 4; r[4] = 1; }
  if (r[0] === 3) { r[2] = r[2] + K.windspeed * 4; r[4] = 1; }
  if (r[0] === 12) { r[3] = r[3] - K.windspeed; r[4] = 1; }
  if (r[0] === 13) { r[3] = r[3] + K.windspeed; r[4] = 1; }
  v.hvec = r[2];
  v.vvec = r[3];
}

// plattoobjins (D2:33345-33480): the platform tile pair at R0 (either half) becomes a platform object, of type
// (tile - platno + 2 * Platbase) / 2, one more from Downplat on; if the object table had room the tiles are cleared.
// R4 is meant as the object's speed, but backtranslate leaves R4 at 0 before makeobj takes it, so it is 0 unless the
// platform is an exploding one (-1) (literal).
export function plattoobjins(g) {
  const r = g.r, m = g.ram;
  r[1] = m.ldrb(r[0]);
  if (r[1] & 1) r[0] = r[0] - 1;
  r[6] = m.ldrb(r[0]);
  const s0 = r[0], s1 = r[1];
  backtranslate(g);
  r[2] = r[1] + (15 << 8);
  r[1] = r[0] + (8 << 8);
  r[3] = 0;
  r[5] = 16;
  r[5] = r[5] + (32 << 16);
  r[0] = r[6] - (K.platno - 2 * K.Platbase);
  r[0] = r[0] >>> 1;
  if (r[0] === K.Exploplat) r[4] = ~(1 >> 5); // stop instant explosion
  if (r[0] >= K.Downplat) r[0] = r[0] + 1;
  const full = makeobj(g); // V set when full; otherwise the flags at the call, whose V (from CMP R0,#Downplat) is clear
  r[0] = s0; r[1] = s1;
  if (!full) { r[1] = 0; m.strb(r[0], r[1]); m.strb(r[0] + 1, r[1]); }
}

// plattoobj (D2:33335-33340)
export function plattoobj(g) { g.r[4] = 0; plattoobjins(g); }

// plplattoobj (D2:33490-33520): a platform the player touches comes off the board; the player stops falling
function plplattoobj(g) {
  const r = g.r, v = g.v;
  r[4] = v.vvec;
  r[4] = r[4] >> 3;
  plattoobjins(g);
  r[0] = 0;
  v.vvec = r[0];
  playerfire(g); // plattoins
}

// crumblecheck (D2:33530-33605): landing hard (falling 8 frames or more, at 2 pixels a frame or more) on a standing
// crumble tile at R1 wears it one step; the fourth step clears it
export function crumblecheck(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[0] = m.ldrb(r[1]);
  if (r[0] < K.crumblestandlowlim) return;
  if (r[0] > K.crumblestandhighlim) return;
  r[4] = v.falling;
  if (r[4] < 8) return;
  r[4] = v.vvec;
  if (r[4] < 2 << 8) return;
  r[0] = r[0] + 1;
  if ((r[0] & 3) === 0) r[0] = 0;
  m.strb(r[1], r[0]);
}

// telep (D2:33620-34105): standing on a teleporter, with down held 16 frames: the search runs along the board (forward
// or back by bit 1 of the tile; reversed with the left-right-fire combination) for the matching teleporter
export function telep(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[0] = v.xpos;
  v.initplx = r[0];
  r[0] = v.ypos;
  v.initply = r[0];
  r[0] = v.downpress;
  if (r[0] < 16) return;
  r[0] = v.telepctr;
  if (r[0] !== 0) return;
  r[11] = v.boardadr;
  r[0] = m.ldr(r[11] + 4);
  r[1] = m.ldr(r[11] + 8);
  r[3] = Math.imul(r[1], r[0]);
  r[11] = r[11] + K.boardhdrlen;
  r[2] = r[11];
  r[3] = r[11] + r[3];
  r[1] = v.pladr7;
  r[4] = m.ldrb(r[1]);
  r[5] = 1;
  if ((r[4] & 2) === 0) r[5] = -r[5];
  r[1] = v.downpress;
  r[0] = v.leftpress;
  combo: {
    if (r[0] < 64) break combo;
    r[0] = v.uppress;
    if (r[0] !== 0) break combo;
    r[0] = v.fire;
    if (r[0] === 0) break combo;
    if (r[0] > r[1]) break combo;
    r[0] = v.rightpress;
    if (r[0] < 64) break combo;
    r[5] = -r[5];
    const s = r.slice(2, 7);
    r[0] = K.Explochannel;
    r[1] = K.SampJump;
    r[2] = 0x7f;
    r[3] = 0x1000;
    r[4] = 0;
    r[5] = 0;
    r[6] = 50;
    r[7] = 0;
    bidforsound(g);
    r.set(s, 2);
  }
  // normtelep
  r[0] = 0;
  v.downpress = r[0];
  r[1] = v.pladr7;
  r[4] = r[4] ^ 2;
  for (;;) { // loop62
    r[1] = r[1] + r[5];
    r[0] = m.ldrb(r[1]);
    if (r[0] === r[4]) break;
    if (r[1] <= r[2]) return; // telepoffleft
    if (r[1] >= r[3]) return; // telepoffright
  }
  // telepfound
  r[0] = r[1];
  backtranslate(g);
  r[0] = r[0] + (8 << 8);
  r[1] = r[1] - (17 << 8);
  v.telepxpos = r[0];
  v.telepypos = r[1];
  r[0] = 1;
  v.telepctr = r[0];
  r[0] = K.Playerchannel;
  r[1] = K.Samporgan;
  r[2] = 0x7f;
  r[3] = 0x1000;
  r[4] = 0xff00;
  r[5] = 0x5000 << 16;
  r[5] = r[5] + 0xa00;
  r[6] = 25;
  r[7] = 127;
  bidforsound(g);
  r[0] = K.Sparechannel;
  r[1] = K.Samporgan;
  r[2] = 0x7f;
  r[3] = 0x4000;
  r[4] = 0xff00;
  r[5] = 0x1000 << 16;
  r[5] = r[5] + 0xf400;
  r[6] = 25;
  r[7] = ~126;
  bidforsound(g);
}

// ----- firing -----

// playerfire (D2:34130-34230): the big-gun charge (blamctr) going off, or the weapon firing, or a rocket leaving.
// dofire and launchrocket end with LDMFD R13!,{PC} and no frame of their own, so they return from playerfire.
export function playerfire(g) {
  const r = g.r, v = g.v;
  r[0] = v.snuffctr;
  if (r[0] !== 0) return;
  r[0] = v.blamctr;
  if (r[0] !== 0) { r[0] = r[0] + 2; v.blamctr = r[0]; }
  if (r[0] >= 224) { goblam(g); return; }
  r[0] = v.plweapontype;
  if (r[0] === 0) return;
  r[0] = v.fire;
  if (r[0] !== 0) { dofire(g); return; }
  r[0] = v.rocketflag;
  if (r[0] !== 0) launchrocket(g);
}

// goblam (D2:34240-34540): the charged shot: 32 projectiles in a fan, a flash, the sound
function goblam(g) {
  const r = g.r, v = g.v;
  r[0] = v.plweapontype;
  if (r[0] === K.rocketblamno) { rocketblam(g); return; }
  r[9] = 32;
  do { // loopa0
    r[0] = v.xpos;
    r[1] = v.ypos;
    r[1] = r[1] + (12 << 8);
    r[3] = r[9] - 16;
    r[4] = r[3];
    if (r[3] < 0) r[4] = -r[4];
    r[5] = v.plface;
    const left = r[5] === 1;
    if (!left) r[0] = r[0] + (20 << 8); else r[0] = r[0] - (20 << 8);
    r[2] = 4 << 8;
    r[2] = r[2] - (r[4] << 5);
    if (left) r[2] = -r[2];
    r[3] = r[3] << 6;
    r[4] = 57;
    r[5] = 0b1 << 15;
    const s9 = r[9];
    makeproj(g);
    r[9] = s9;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
  r[1] = v.xpos;
  r[2] = v.ypos;
  r[2] = r[2] + (4 << 8);
  r[5] = v.plface;
  const left = r[5] === 1;
  if (!left) r[1] = r[1] + (24 << 8); else r[1] = r[1] - (24 << 8);
  r[3] = 1 << 8;
  if (left) r[3] = -r[3];
  r[4] = 0;
  r[5] = 0;
  r[10] = 0;
  explogonopyroquiet(g);
  r[0] = 1;
  v.plfired = r[0];
  r[0] = 0;
  v.blamctr = r[0];
  r[0] = K.Firechannel;
  r[1] = K.SampAtomExplo;
  r[2] = 0x7f;
  r[3] = v.fullpitch;
  r[4] = 0;
  r[5] = 0;
  r[6] = 8;
  r[7] = 0;
  bidforsound(g);
}

// rocketblam (D2:34555-34985): the charged rocket shot: 32 rockets along the rocket table's curve; after the last
// charge (rocketblamctr) the weapon reverts to plain rockets with an explosion
function rocketblam(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[9] = 32;
  do { // loopa1
    r[0] = v.xpos;
    r[1] = v.ypos;
    r[1] = r[1] + (2 << 8);
    r[5] = v.plface;
    const left = r[5] === 1;
    if (!left) r[5] = 0;
    r[4] = r[5];
    if (!left) r[0] = r[0] + (12 << 8); else r[0] = r[0] - (12 << 8);
    r[2] = 4 << 8;
    if (left) r[2] = -r[2];
    r[6] = r[9] << 2;
    r[6] = r[6] + (r[9] << 1);
    r[7] = v.rockettabadr;
    r[3] = m.ldr(r[7] + (r[6] << 2));
    if (left) r[3] = -r[3];
    r[3] = r[3] << 1;
    if (r[3] > 170) r[4] = r[4] + 2;
    if (r[3] > 60) r[4] = r[4] + 2;
    if (r[3] < -60) r[4] = r[4] - 2;
    if (r[3] < -170) r[4] = r[4] - 2;
    r[4] = r[4] + 36;
    r[5] = 0b10000010 << 8;
    r[0] = r[0] + (r[2] << 1);
    r[1] = r[1] + (r[3] << 1);
    const s9 = r[9];
    makeproj(g);
    r[9] = s9;
    r[9] = r[9] - 1;
  } while (r[9] > 0);
  r[1] = v.xpos;
  r[2] = v.ypos;
  r[2] = r[2] - (8 << 8);
  r[5] = v.plface;
  const left = r[5] === 1;
  if (left) r[1] = r[1] + (24 << 8); else r[1] = r[1] - (24 << 8);
  r[3] = 1 << 9;
  if (!left) r[3] = -r[3];
  r[4] = 0;
  r[5] = 0;
  r[10] = 1;
  explogonopyroquiet(g);
  r[0] = 1;
  v.plfired = r[0];
  r[0] = 0;
  v.blamctr = r[0];
  r[0] = K.Firechannel;
  r[1] = K.SampAtomExplo;
  r[2] = 0x7f;
  r[3] = v.fullpitch;
  r[4] = 0;
  r[5] = 0;
  r[6] = 8;
  r[7] = 0;
  bidforsound(g);
  r[0] = v.rocketblamctr;
  r[0] = r[0] - 1;
  v.rocketblamctr = r[0];
  if ((r[0] & (1 << 7)) === 0) return;
  r[0] = K.rockbase;
  v.plweapontype = r[0];
  r[1] = v.xpos;
  r[2] = v.ypos;
  r[2] = r[2] + (4 << 8);
  r[3] = 0;
  r[4] = ~(1 << 7);
  r[5] = 0;
  r[10] = 0;
  explogoquiet(g);
}

// dofire (D2:34995-35325): the weapon fires, at its rate
function dofire(g) {
  const r = g.r, v = g.v;
  r[2] = v.plweapontype;
  if (r[2] >= K.rockbase) { firerocket(g); return; } // no return
  // firempmg
  if (r[2] === K.mpmgblamno) { blamfire(g); return; }
  r[0] = v.firerate;
  r[1] = v.firelastframe;
  r[2] = v.framectr;
  r[1] = r[2] - r[1];
  if (r[1] < r[0]) return;
  v.firelastframe = r[2];
  r[0] = v.xpos;
  r[1] = v.ypos;
  r[1] = r[1] + (12 << 8);
  r[4] = v.plface;
  const left = r[4] === 1;
  if (!left) { r[4] = 0; r[0] = r[0] + (14 << 8); } else r[0] = r[0] - (14 << 8);
  r[2] = v.hvec;
  r[2] = r[2] >> 1;
  r[3] = v.plweaponspeed;
  r[2] = r[2] + (r[3] << 8);
  if (left) r[2] = -r[2];
  r[3] = v.rnseed;
  r[3] = r[3] + 152;
  r[3] = r[3] ^ ror(r[3], 17);
  v.rnseed = r[3];
  r[3] = r[3] & 0xff;
  r[3] = r[3] - 0x7f;
  r[4] = r[4] + 30;
  r[6] = v.plweapontype;
  r[6] = r[6] & 7;
  r[5] = 1 << 22;
  if (r[6] >= 2) { r[5] = 1 << 18; r[5] = r[5] | (1 << 10); }
  if (r[6] === 3) r[5] = r[5] | (1 << 14);
  if (r[6] === 4) r[5] = r[5] | (3 << 13);
  if (r[6] === 5) { r[5] = r[5] | (3 << 12); r[5] = r[5] | (1 << 20); r[2] = r[2] >> 2; }
  if (r[6] === 6) r[5] = r[5] | (1 << 11);
  if (r[6] === 7) r[5] = r[5] | (0b1001 << 11);
  makeproj(g);
  r[0] = 1;
  v.plfired = r[0];
  r[0] = K.Firechannel;
  r[1] = K.SampCannon;
  r[2] = 0x7e;
  r[3] = v.fullpitch;
  r[4] = 0;
  r[5] = 0;
  r[6] = 2;
  r[7] = 0;
  bidforsound(g);
}

// blamfire (D2:35335-35425): fire held with a charging weapon starts the charge
function blamfire(g) {
  const r = g.r, v = g.v;
  r[0] = v.blamctr;
  if (r[0] !== 0) return;
  r[1] = v.plweapontype;
  r[0] = 1;
  if (r[1] === 8) r[0] = 128;
  v.blamctr = r[0];
  r[0] = K.Firechannel;
  r[1] = K.Samprave;
  r[2] = 0x7e;
  r[3] = v.fullpitch;
  r[4] = 0;
  r[5] = r[3] << 17;
  r[5] = r[5] + 0x200;
  r[6] = 40;
  r[7] = 0;
  bidforsound(g);
}

// firerocket (D2:35440-35545): fire held with rockets turns the aim along the rocket table; the rocket leaves when
// fire is let go (launchrocket)
function firerocket(g) {
  const r = g.r, v = g.v;
  if (r[2] === K.rocketblamno) { blamfire(g); return; }
  r[0] = 1;
  v.rocketflag = r[0];
  r[2] = 2;
  r[0] = v.plweapontype;
  if (r[0] >= K.rockbase + 1) r[2] = 4;
  if (r[0] === K.rockbase + 6) r[2] = 8;
  r[1] = v.rocketctr;
  r[0] = v.plface;
  if (r[0] === 1) r[1] = r[1] + r[2]; else r[1] = r[1] - r[2];
  if (r[1] >= K.rockettablen) r[1] = 0;
  if (r[1] < 0) r[1] = K.rockettablen - 1;
  v.rocketctr = r[1];
}

// launchrocket (D2:35555-35940): the rocket leaves at the aim (rocketctr), at the weapon's rate
function launchrocket(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[0] = v.firerate;
  r[1] = v.firelastframe;
  r[2] = v.framectr;
  r[1] = r[2] - r[1];
  if (r[1] < r[0]) return;
  v.firelastframe = r[2];
  r[0] = v.xpos;
  r[1] = v.ypos;
  r[1] = r[1] + (2 << 8);
  r[5] = v.plface;
  const left = r[5] === 1;
  if (!left) r[5] = 0;
  r[4] = r[5];
  if (!left) r[0] = r[0] + (12 << 8); else r[0] = r[0] - (12 << 8);
  r[2] = v.plweaponspeed;
  r[2] = r[2] << 8;
  if (left) r[2] = -r[2];
  r[6] = v.rocketctr;
  r[7] = v.rockettabadr;
  r[3] = m.ldr(r[7] + (r[6] << 2));
  if (left) r[3] = -r[3];
  if (r[3] > 170) r[4] = r[4] + 2;
  if (r[3] > 60) r[4] = r[4] + 2;
  if (r[3] < -60) r[4] = r[4] - 2;
  if (r[3] < -170) r[4] = r[4] - 2;
  r[4] = r[4] + 36;
  r[6] = v.plweapontype;
  r[6] = r[6] - K.rockbase;
  r[5] = 1 << 22;
  if (r[6] >= 6) { r[6] = v.rnseed; r[6] = r[6] & 7; }
  if (r[6] >= 6) r[6] = 0;
  if (r[6] >= 1) { r[5] = 1 << 19; r[5] = r[5] | (1 << 10); }
  if (r[6] === 1) r[5] = r[5] | (1 << 14); // split
  if (r[6] === 2) r[5] = r[5] | (3 << 13); // split twice
  if (r[6] === 3) { r[5] = r[5] | (0b1001 << 12); r[5] = r[5] ^ (0b111 << 18); } // burst, a safe distance away
  if (r[6] === 4) { r[5] = r[5] | (0b1101 << 12); r[5] = r[5] | (3 << 17); } // dual burst
  if (r[6] === 5) r[5] = r[5] | (0b1111 << 12); // quad burst!!!
  r[5] = r[5] | (1 << 15);
  r[0] = r[0] + (r[2] << 1);
  r[1] = r[1] + (r[3] << 1);
  makeproj(g);
  r[0] = 1;
  v.plfired = r[0];
  r[0] = K.Firechannel;
  r[1] = K.SampRocket;
  r[2] = 0x7e;
  r[3] = v.fullpitch;
  r[4] = 0;
  r[5] = 0;
  r[6] = 2;
  r[7] = 0;
  bidforsound(g);
  r[0] = 0;
  v.rocketflag = r[0];
}

// getarms, getrocket, getmpmg (D2:35955-36100): the weapon picked up: none, a random rocket type, a random gun
export function getarms(g) {
  const r = g.r, v = g.v;
  r[0] = 0;
  v.blamctr = r[0];
  v.plweapontype = r[0];
}
export function getrocket(g) {
  const r = g.r, v = g.v;
  r[0] = v.rnseed;
  r[0] = r[0] & 7;
  r[0] = r[0] + K.rockbase;
  v.plweapontype = r[0];
  r[0] = 2;
  v.plweaponspeed = r[0];
  r[0] = 12;
  v.firerate = r[0];
  r[0] = 0;
  v.blamctr = r[0];
}
export function getmpmg(g) {
  const r = g.r, v = g.v;
  r[0] = v.rnseed;
  r[0] = r[0] & 7;
  r[0] = r[0] + K.mpmgbase;
  v.plweapontype = r[0];
  r[0] = 8;
  v.plweaponspeed = r[0];
  r[0] = 4;
  v.firerate = r[0];
  r[0] = 0;
  v.blamctr = r[0];
}

// ----- board collision -----

// bcheck (D2:38540-38905): the move R2, R3 from (R0, R1) against the board: up, down, the falling gap, then left and
// right (short: when the player is level with a tile row, one row only), then up and down again after the move
export function bcheck(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[6] = 0;
  v.uphit = r[6];
  v.downhit = r[6];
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
  r[1] = r[1] + r[5];
  r[0] = m.ldrb(r[1]);
  ge = r[0] >= K.blim;
  if (!ge) { r[0] = m.ldrb(r[1] + 1); ge = r[0] >= K.blim; }
  if (ge) nodownifplat(g);
  fallinggap(g);
  r[0] = v.xtemp;
  r[1] = v.ytemp;
  r[0] = r[0] + r[2];
  if (r[6] === 15 << 8) { short(g); bcheckins(g); return; }
  {
    const s0 = r[0], s1 = r[1];
    translate(g);
    r[11] = r[0];
    r[0] = s0; r[1] = s1;
  }
  translate(g); // the same position again (the ADD that made it the next row is commented out, D2:38760)
  r[10] = r[0];
  // left: the tiles left of the player on its three rows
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
  bcheckins(g);
}

// short (D2:39255-39335): left and right on two rows only
function short(g) {
  const r = g.r, m = g.ram;
  translate(g);
  r[11] = r[0];
  r[1] = r[11];
  r[0] = m.ldrb(r[1]);
  let ge = r[0] >= K.blim;
  if (!ge) { r[0] = m.ldrb(r[1] + r[5]); ge = r[0] >= K.blim; }
  if (ge) noleft(g);
  // right
  r[1] = r[11] + 1;
  r[0] = m.ldrb(r[1]);
  ge = r[0] >= K.blim;
  if (!ge) { r[0] = m.ldrb(r[1] + r[5]); ge = r[0] >= K.blim; }
  if (ge) noright(g);
}

// bcheckins (D2:39345-39465): up and down at the position after the move
function bcheckins(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[0] = v.xtemp;
  r[1] = v.ytemp;
  r[0] = r[0] + r[2];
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
}

// fallinggap (D2:38915-39230): moving into a gap one tile wide between solid tiles: stopped (down or up) when the
// tiles round the gap say so. Acts only through nodown and noup (decision table #19: no return value).
export function fallinggap(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[0] = v.xtemp;
  r[1] = v.ytemp;
  r[0] = r[0] + r[2];
  if (r[3] < 0) r[1] = r[1] - (15 << 8);
  translate(g);
  r[11] = r[0];
  r[1] = 1;
  if (r[2] < 0) r[1] = 0;
  r[0] = m.ldrb(r[11] + r[1]);
  let lt = r[0] < K.blim;
  r[11] = r[11] + r[5];
  if (lt) { r[0] = m.ldrb(r[11] + r[1]); lt = r[0] < K.blim; }
  if (!lt) return;
  // stopfall
  if (r[3] > 0) { // stopfalldown
    r[11] = r[11] - (r[5] << 1);
    r[0] = m.ldrb(r[11] + r[1]);
    if (r[0] < K.blim) return;
    r[11] = r[11] + (r[5] << 1);
    r[11] = r[11] + r[5];
    r[0] = m.ldrb(r[11] + r[1]);
    if (r[0] < K.blim) return;
    r[1] = 1 - r[1];
    r[0] = m.ldrb(r[11] + r[1]);
    if (r[0] < K.blim) nodown(g);
  } else if (r[3] < 0) { // stopfallup
    r[0] = v.ytemp;
    r[0] = r[0] & (15 << 8);
    if (r[0] > 8 << 8) return;
    r[11] = r[11] - (r[5] << 1);
    r[0] = m.ldrb(r[11] + r[1]);
    if (r[0] < K.blim) return;
    r[11] = r[11] + r[5];
    r[11] = r[11] + (r[5] << 1);
    r[0] = m.ldrb(r[11] + r[1]);
    if (r[0] < K.blim) return;
    r[1] = 1 - r[1];
    r[0] = m.ldrb(r[11] + r[1]);
    if (r[0] < K.blim) noup(g);
  }
}

// noleft, noright (D2:39490-39555): no sideways speed into a wall; R4 = 1
export function noleft(g) {
  const r = g.r;
  if (r[2] >= 0) return;
  r[2] = 0;
  r[4] = 1;
  g.v.lefthit = r[4];
}
export function noright(g) {
  const r = g.r;
  if (r[2] <= 0) return;
  r[2] = 0;
  r[4] = 1;
  g.v.righthit = r[4];
}

// nodown (D2:39565-39625): falling onto a floor: the speed is cut to what reaches it
export function nodown(g) {
  const r = g.r;
  if (r[3] > 0) {
    r[0] = g.v.ytemp;
    r[0] = (16 << 8) - r[0];
    r[3] = r[0] & (15 << 8);
    r[3] = r[3] - 1;
    if (r[3] < 0) r[3] = 0;
  }
  nodownrel(g);
}
function nodownrel(g) {
  g.r[0] = 1;
  g.v.downhit = 1;
}

// nodownifplat (D2:39640-39700): as nodown, but only standing on a platform (falling = &FF)
export function nodownifplat(g) {
  const r = g.r;
  r[0] = g.v.falling;
  if (r[0] !== 0xff) return;
  if (r[3] > 0) {
    r[0] = g.v.ytemp;
    r[0] = (16 << 8) - r[0];
    r[3] = r[0] & (15 << 8);
    r[3] = r[3] - 1;
    if (r[3] < 0) r[3] = 0;
  }
  nodownrel(g);
}

// noup (D2:39705-39745): jumping into a ceiling: the speed is cut to what reaches it
export function noup(g) {
  const r = g.r;
  if (r[3] >= 0) return;
  r[0] = g.v.ytemp;
  r[0] = r[0] + (1 << 8);
  r[0] = r[0] & (15 << 8);
  r[3] = -r[0];
  r[0] = 1;
  g.v.uphit = r[0];
}


// ----- weapons picked up -----

// weaponcheck (D2:40175-40695): a weapon tile at R5 is taken: the weapon, its speed, rate and rocket charges, points
// and a score object, the sound, and the weapon's message the first time only: the table of messages is in the code
// and weaponcheck zeroes an entry once shown (decision table #12). Keeps R5.
export function weaponcheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldrb(r[5]);
  if (r[0] < K.weaplowlim) return;
  if (r[0] > K.weaphighlim) return;
  const s5 = r[5];
  r[2] = m.ldrb(r[5]);
  r[1] = 0;
  m.strb(r[5], r[1]);
  r[2] = r[2] - (K.weaplowlim - 1);
  const ge = r[2] >= K.rockbase;
  v.plweapontype = r[2];
  r[2] = r[2] - 1;
  r[0] = ge ? 2 : 8;
  v.plweaponspeed = r[0];
  r[0] = ge ? 12 : 4;
  v.firerate = r[0];
  r[0] = 5;
  v.rocketblamctr = r[0];
  r[0] = 1000;
  r[7] = K.scoresprbase + 9;
  if (r[2] & 4) { r[7] = K.scoresprbase + 10; r[0] = r[0] << 1; }
  r[2] = r[2] & 7;
  if (r[2] === 7) { r[0] = r[0] << 1; r[7] = K.scoresprbase + 12; }
  const s7 = r[7];
  r[2] = v.plscoreadd;
  r[2] = r[2] + r[0];
  v.plscoreadd = r[2];
  r[1] = v.xpos;
  r[2] = v.ypos;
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
  r[5] = 60;
  r[5] = r[5] + (r[7] << 8);
  r[0] = K.Scoreobj;
  makeobj(g);
  for (const [ch, pitch, pan] of [[K.Playerchannel, 0x3000, 127], [K.Sparechannel, 0x3800, ~126]]) {
    r[7] = s7;
    const eq = r[7] === K.scoresprbase + 12;
    r[0] = ch;
    r[1] = eq ? K.Samprave : K.Samporgan;
    r[3] = pitch;
    r[2] = 0x7f;
    r[4] = 0xff00;
    r[5] = eq ? 0x800 : 0x200;
    r[5] = r[5] + (0x6000 << 16);
    r[6] = 10;
    r[7] = pan;
    bidforsound(g);
  }
  r[2] = v.plweapontype;
  r[2] = r[2] - 1;
  r[2] = r[2] & 15;
  r[1] = codeAt('weapmestab');
  r[0] = m.ldr(r[1] + (r[2] << 2));
  if (r[0] !== 0) {
    r[3] = 0;
    m.str(r[1] + (r[2] << 2), r[3]);
    r[0] = r[0] + r[1];
    message(g);
  }
  r[5] = s5;
}

// ----- death -----

// seeifdead (D2:9775-9950): no strength left and not dead yet: dead (snuffctr 1), three pieces of the player flying
// off, the message
export function seeifdead(g) {
  const r = g.r, v = g.v;
  r[0] = v.plstrength;
  const gt = r[0] > 0;
  r[0] = v.snuffctr;
  if (gt || r[0] > 0) return;
  r[0] = 1;
  v.snuffctr = r[0];
  r[0] = K.Decoration;
  r[1] = 1 << 8;
  r[2] = 2 << 8;
  r[3] = 0;
  r[4] = ~(2 << 8);
  r[5] = 250 << 16;
  r[6] = 24;
  const st = [r[0], r[1], r[2], r[5], r[6]];
  r[5] = r[5] + (K.deadsprbase - 3);
  r[2] = r[2] - (12 << 8);
  makeobj(g);
  [r[0], r[1], r[2], r[5], r[6]] = st; // no writeback
  r[1] = r[1] - (5 << 8);
  r[3] = ~(1 << 8);
  r[4] = ~(3 << 8);
  r[5] = r[5] + (K.deadsprbase + 1);
  makeobj(g);
  [r[0], r[1], r[2], r[5], r[6]] = st;
  r[1] = r[1] + (6 << 8);
  r[3] = 1 << 8;
  r[4] = ~(3 << 8);
  r[5] = r[5] + (K.deadsprbase + 2);
  makeobj(g);
  deathmessage(g);
}

// ----- drawing -----

// the FastSpr calls of playerplot: the sprite area (STR to [fspareat]) and a plot (LDR PC,[R12,#fspplot]) of sprite R0
// at R1, R2 (pixels in the play area); fspareat goes through R1, or R3 in the charging weapons' plots
const area = (g, a, reg = 1) => { g.r[0] = a; g.r[reg] = g.v.fspareat; g.fsp.area = bankAt(g, a); };
const plot = (g) => g.fsp.plot(g.r[0], g.r[1], g.r[2]);

// playerplot (D2:28245-28735): the player at the middle of the play area (160, 104 + plotterofs): dead, teleporting
// (plotterofs sinks it into the floor and back), electrocuted (the skeleton), or body, legs, face and weapon; then
// seestars and the clip window back. On the teleport's middle frame dotelep leaves R1 as screenwakeup left it and
// the flags of its last SUBS (not GT), so that R1 becomes plotterofs (literal).
export function playerplot(g) {
  const r = g.r, v = g.v;
  r[0] = v.fspvars;
  r[1] = 120;
  g.fsp.hy = r[1];
  r[0] = v.snuffctr;
  if (r[0] !== 0) { snuffhandler(g); playerplotins(g); return; }
  r[1] = v.telepctr;
  if (r[1] !== 0) {
    r[2] = v.frameinc;
    if (r[2] > 2) r[2] = 2;
    if (r[1] === 31) r[2] = 1;
    r[1] = r[1] + r[2];
    if (r[1] > 64) r[1] = 0;
    v.telepctr = r[1];
    if (r[1] === 32) dotelep(g);
    else if (r[1] > 32) r[1] = 64 - r[1];
  }
  // telepskip
  r[10] = r[1];
  v.plotterofs = r[10];
  area(g, v.blokeadr);
  r[0] = v.xpos;
  r[0] = r[0] >>> 10;
  r[0] = r[0] & 3;
  r[1] = r[0];
  if (r[0] === 2) r[1] = 0;
  if (r[0] === 3) r[1] = 2;
  r[0] = v.plface;
  if (r[0] === 1) r[1] = r[1] + 3;
  v.plframe = r[1];
  r[0] = v.electrocuting;
  if (r[0] === 1) { plotskel(g); playerplotins(g); return; }
  r[0] = 0;
  r[1] = v.plface;
  if (r[1] === 1) r[0] = 1;
  r[1] = 160;
  r[2] = r[10] + 104;
  plot(g);
  r[0] = v.plframe;
  r[0] = r[0] + 6;
  r[1] = 160;
  r[2] = r[10] + 115;
  plot(g);
  r[0] = v.plstrength;
  r[1] = v.laststrength;
  if (r[0] < r[1]) { // a funny face while losing strength
    r[0] = v.framectr;
    r[0] = r[0] >> 2;
    r[0] = r[0] & 3;
    r[0] = r[0] + K.funnyfacesprbase;
  } else { // nofunnyface
    r[1] = v.plface;
    r[0] = 12;
    if (r[1] === 1) r[0] = 15;
  }
  // plotface
  r[1] = 160;
  r[2] = r[10] + 94; // head
  plot(g);
  r[0] = v.plweapontype;
  if (r[0] === 0) plotarms(g);
  else if (r[0] === K.mpmgblamno) plotmpmgblam(g);
  else if (r[0] === K.rocketblamno) plotrocketblam(g);
  else if (r[0] < K.rockbase) plotmpmg(g);
  else plotrocket(g);
  playerplotins(g);
}

// playerplotins, plotskelins (D2:28715-28735)
function playerplotins(g) {
  seestars(g);
  writeclip(g);
}

// snuffhandler (D2:28150-28230): dead: snuffctr counts on; after 96 frames the body sinks
function snuffhandler(g) {
  const r = g.r, v = g.v;
  r[1] = v.frameinc;
  r[0] = r[0] + r[1];
  v.snuffctr = r[0];
  r[0] = r[0] - 96;
  if (r[0] < 0) r[0] = 0;
  r[10] = r[0] >> 1;
  v.plotterofs = r[10];
  area(g, v.blokeadr);
  r[0] = 70;
  r[1] = 160;
  r[2] = r[10] + 104;
  plot(g);
}

// dotelep (D2:28105-28140): the teleport's middle frame: the player moves to the other teleporter
function dotelep(g) {
  const r = g.r, v = g.v;
  r[0] = v.telepxpos;
  v.xpos = r[0];
  r[1] = v.telepypos;
  v.ypos = r[1];
  screenwakeup(g);
}

// plotskel (D2:28745-28795)
function plotskel(g) {
  const r = g.r, v = g.v;
  r[0] = v.plface;
  const eq = r[0] === 1;
  r[0] = eq ? K.skelspriteno + 1 : K.skelspriteno;
  r[1] = 160;
  r[2] = r[10] + 104;
  plot(g);
}

// plotarms (D2:28805-28855): no weapon
function plotarms(g) {
  const r = g.r, v = g.v;
  r[0] = v.plframe;
  r[0] = r[0] + 2;
  r[1] = 160;
  r[2] = r[10] + 105;
  if (r[0] > 4) { r[0] = r[0] - 3; r[1] = r[1] + 1; }
  plot(g);
}

// plotmpmg (D2:28865-28985): a gun, kicking back one pixel when it fired
function plotmpmg(g) {
  const r = g.r, v = g.v;
  r[0] = 42;
  r[3] = v.plface;
  const eq = r[3] === 1;
  if (eq) r[0] = r[0] + 1;
  r[1] = 160 - 6;
  if (!eq) r[1] = r[1] + 12;
  r[4] = v.plfired;
  if (r[4] !== 0) { r[1] = r[1] - 1; r[1] = r[1] + (r[3] << 1); }
  r[2] = r[10] + 106;
  plot(g);
  r[0] = 44;
  r[3] = v.plface;
  if (r[3] === 1) r[0] = r[0] + 1;
  r[1] = 160;
  r[2] = r[10] + 104;
  plot(g);
  r[0] = 0;
  v.plfired = r[0];
}

// the charging guns' shake: blamctr's low four bits as -7..7
function blamshake(g) {
  const r = g.r;
  r[2] = g.v.blamctr;
  r[2] = r[2] & 15;
  if (r[2] >= 8) r[2] = r[2] - 15;
}

// plotmpmgblam (D2:28995-29200): the charging gun (from the zone's blocks) shaking as it charges
function plotmpmgblam(g) {
  const r = g.r, v = g.v;
  area(g, v.blockadr, 3);
  r[0] = K.weaplowlim + 6;
  r[3] = v.plface;
  const eq = r[3] === 1;
  if (eq) r[0] = r[0] + 1;
  r[1] = 160 - 6;
  if (!eq) r[1] = r[1] + 12;
  blamshake(g);
  r[4] = v.plfired;
  if (r[4] !== 0) { r[1] = r[1] - 1; r[1] = r[1] + (r[3] << 1); }
  const s2 = r[2];
  r[2] = r[10] + (r[2] >> 1);
  r[2] = r[2] + 107;
  plot(g);
  r[2] = s2;
  area(g, v.blokeadr, 3);
  r[0] = 44;
  r[3] = v.plface;
  if (r[3] === 1) r[0] = r[0] + 1;
  r[1] = 160;
  r[2] = r[10] + (r[2] >> 2);
  r[2] = r[2] + 104;
  plot(g);
  r[0] = 0;
  v.plfired = r[0];
}

// plotrocket (D2:29210-29395): the launcher, pointing along the rocket table at rocketctr; the aim goes back to level
// when the rocket has left
function plotrocket(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[2] = 50;
  r[0] = v.rocketctr;
  r[1] = v.rockettabadr;
  r[0] = m.ldr(r[1] + (r[0] << 2));
  if (r[0] > 170) r[2] = r[2] + 1;
  if (r[0] > 60) r[2] = r[2] + 1;
  if (r[0] < -60) r[2] = r[2] - 1;
  if (r[0] < -170) r[2] = r[2] - 1;
  r[0] = r[2];
  r[3] = v.plface;
  r[1] = 160;
  r[4] = v.plfired;
  if (r[4] !== 0) { r[1] = r[1] - 1; r[1] = r[1] + (r[3] << 1); }
  r[2] = r[10] + 97;
  plot(g);
  r[0] = 53;
  r[3] = v.plface;
  r[1] = r[3] + 160;
  r[2] = r[10] + 102;
  plot(g);
  r[0] = 0;
  v.plfired = r[0];
  r[0] = v.rocketflag;
  const eq = r[0] === 0;
  r[0] = 0;
  if (eq) v.rocketctr = r[0];
}

// plotrocketblam (D2:29405-29570): the charging launcher (from the zone's blocks) shaking as it charges
function plotrocketblam(g) {
  const r = g.r, v = g.v;
  area(g, v.blockadr, 3);
  r[0] = K.weaplowlim + 15;
  r[3] = v.plface;
  r[1] = 160;
  blamshake(g);
  r[4] = v.plfired;
  if (r[4] !== 0) { r[1] = r[1] - 1; r[1] = r[1] + (r[3] << 1); }
  const s2 = r[2];
  r[2] = r[10] + (r[2] >> 1);
  r[2] = r[2] + 96;
  plot(g);
  r[2] = s2;
  area(g, v.blokeadr, 3);
  r[0] = 53;
  r[1] = 160;
  r[2] = r[10] + (r[2] >> 2);
  r[2] = r[2] + 102;
  plot(g);
  r[0] = 0;
  v.plfired = r[0];
}

// seestars (D2:9360-9760): while the strength is falling, stars round the head and the stunned sound (louder for a
// bigger loss), or the electric sound when electrocuted; the strength shown follows it down a step a frame
export function seestars(g) {
  const r = g.r, v = g.v;
  r[0] = v.plstrength;
  r[1] = v.laststrength;
  if (r[0] >= r[1]) { v.laststrength = r[0]; return; }
  r[1] = r[1] - (1 << 8);
  v.laststrength = r[1];
  area(g, v.blokeadr);
  r[1] = v.framectr;
  r[1] = r[1] >> 1;
  r[0] = r[1] & 7;
  r[0] = r[0] + K.starssprbase;
  r[1] = r[1] & 7;
  r[2] = 91;
  if (r[1] === 0 || r[1] === 4) r[2] = 90;
  else if (r[1] > 4) r[2] = 89;
  r[3] = v.plotterofs;
  r[2] = r[2] + r[3];
  r[1] = 160;
  plot(g);
  r[0] = v.plstrength;
  r[1] = v.laststrength;
  r[4] = r[1] - r[0];
  if (r[4] === 0) return;
  r[0] = v.electrocuting;
  if (r[0] === 0) {
    r[0] = K.Playerchannel;
    r[1] = K.SampStunned;
    r[2] = 0x70;
    r[3] = 0x4000;
    if (r[4] > 0x1000) r[4] = 0x1000;
    r[3] = r[3] - r[4];
    r[4] = 0;
    r[5] = 0;
    r[6] = 50;
    r[7] = 0;
    bidforsound(g);
    return;
  }
  // elecsound
  for (const [ch, pitch, pan] of [[K.Playerchannel, 0x2000, 0], [K.Firechannel, 0x2400, 127], [K.Sparechannel, 0x2800, ~126]]) {
    r[0] = ch;
    r[1] = K.Samprave;
    r[2] = 0x7f;
    r[3] = pitch;
    r[4] = 0xff << 8;
    r[5] = 0;
    r[6] = 10;
    r[7] = pan;
    bidforsound(g);
  }
}
