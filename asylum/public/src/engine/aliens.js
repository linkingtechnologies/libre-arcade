// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The objects of the zone (specs/port-map.md, aliens.js row): the wandering routines the aliens share, the 14 alien
// types, hamsterspecial, alkill, the alien's shots (alshoot*) and its going to sleep, explosions, booby traps, embers,
// flying and dying bonuses, score objects, decorations and extenders. D2:nnnnn are D2 line numbers; the register
// file convention is board.js's.
//
// procal (objects.js) enters one of the type routines with R0-R3 the object's x, y and speeds, R11 its table entry + 4
// (so [R11, #-4] is its type and [R11, #16] its flags), R9 and R11 saved on its stack; every type routine ends by
// returning to procal's caller (aldone), so here each returns normally and procal puts R9 and R11 back. R2, R3 are
// kept between the routines that follow one another: they are the speeds the alien is moving at.
//
// The object table entry (alentlen bytes): type, x, y, x speed, y speed, flags (+20 of the entry is [R11, #16]), then
// its strength ([R11, #20]).

import { K } from './d2.js';
import { codeAt } from './ram.js';
import { translate, fntranslate, backtranslate, destroy, atombomb } from './board.js';
import { colcheck, albcheck, plcolcheck, bulcolchadd, bulcolchaddshort } from './collision.js';
import { plattoobj } from './player.js';
import { makebul } from './bullets.js';
import { explogo } from './explosions.js';
import { bidforsound } from './sound.js';
import { bankAt, writeclip } from './render.js';
import { sortbonus } from './bonus.js';

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;

// ----- small pieces the routines share -----

// STR R3,[R4] with R3 an area address and R4 fspareat: FastSpr is given the sprite area
const area = (g, a) => { g.r[3] = a; g.r[4] = g.v.fspareat; g.fsp.area = bankAt(g, a); };
const plot = (g) => g.fsp.plot(g.r[0], g.r[1], g.r[2]);

// R1, R2 the object's position on the screen (8.8 to pixels, relative to the player, plus the window's offset) and R3,
// R4 the player's x and y as they leave it; yextra goes on y
function screenpos(g, yextra = 0) {
  const r = g.r, m = g.ram, v = g.v;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4);
  r[3] = v.xpos;
  r[4] = v.ypos;
  r[1] = r[1] >> 8;
  r[2] = r[2] >> 8;
  r[1] = r[1] - (r[3] >> 8);
  r[2] = r[2] - (r[4] >> 8);
  r[1] = r[1] + K.xofs;
  r[2] = r[2] + K.yofs + yextra;
}

// the CMP #limit / MOVGT / CMN / MVNLT pair on R2 or R3
function limit(g, i, lim) {
  const r = g.r;
  if (r[i] > lim) r[i] = lim;
  const sum = (r[i] + lim) | 0;
  if ((sum < 0) !== (((r[i] ^ sum) & (lim ^ sum)) < 0)) r[i] = ~lim;
}

// ----- the wandering routines (D2:14180-15020): called with R2, R3 the speeds, R5 the board address under the alien's feet
// (albcheck's signal), R11 the entry; they leave the new speeds in R2, R3 and the entry -----

// alienwander (D2:14180-14310): turn or jump when blocked, else keep on; keeps going only when slow
function alienwander(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[4] = v.righthit;
  let eq = r[4] === 1;
  if (!eq) { r[4] = v.lefthit; eq = r[4] === 1; }
  if (eq) { almightjump(g); return; }
  r[4] = m.ldrb(r[5]);
  if (r[4] === 0) { alpossjump(g); return; }
  r[4] = m.ldrb(r[5] + 1);
  if (r[4] === 0) { alpossjump(g); return; }
  r[4] = v.rnseed;
  if ((r[4] & 0x3f) === 0) { almightjump(g); return; }
  almightjumpins(g);
}

// jumpyalwander (D2:14320-14350)
function jumpyalwander(g) {
  const r = g.r, v = g.v;
  r[4] = v.righthit;
  let eq = r[4] === 1;
  if (!eq) { r[4] = v.lefthit; eq = r[4] === 1; }
  if (eq) { almightwelljump(g); return; }
  almightjumpins(g);
}

// almightjumpins (D2:14255-14310): slow enough on both axes, it may stop (alienstopped)
function almightjumpins(g) {
  const r = g.r;
  r[4] = r[2];
  if (r[2] < 0) r[4] = -r[4];
  if (r[4] > 1 << 5) return;
  r[4] = r[3];
  if (r[3] < 0) r[4] = -r[4];
  if (r[4] > 1 << 7) return;
  alienstopped(g);
}

// alienwanderfly (D2:14360-14430)
function alienwanderfly(g) {
  const r = g.r, v = g.v;
  r[4] = v.rnseed & 0xff;
  if (r[4] === 0) { alienstoppedfly(g); return; }
  r[4] = r[2];
  if (r[2] < 0) r[4] = -r[4];
  if (r[4] >= 1 << 5) return;
  r[4] = r[3];
  if (r[3] < 0) r[4] = -r[4];
  if (r[4] >= 1 << 5) return;
  alienstoppedfly(g);
}

// alienwandernojump (D2:14445-14500)
function alienwandernojump(g) {
  const r = g.r;
  r[4] = r[2];
  if (r[2] < 0) r[4] = -r[4];
  if (r[4] > 1 << 5) return;
  r[4] = r[3];
  if (r[3] < 0) r[4] = -r[4];
  if (r[4] > 1 << 8) return;
  alienstopped(g);
}

// alienstopped (D2:14510-14580): on the ground or on an object, a new x speed
function alienstopped(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[4] = v.downhit;
  let eq = r[4] === 1;
  if (!eq) { r[4] = v.alonobj; eq = r[4] === 1; }
  if (!eq) return;
  r[2] = v.rnseed;
  r[2] = r[2] ^ ror(r[2], 14);
  r[2] = r[2] + 211;
  v.rnseed = r[2];
  r[2] = r[2] & (1 << 9);
  r[2] = r[2] - (1 << 8);
  m.str(r[11] + 8, r[2]);
}

// alienstoppedfly (D2:14590-14755): a new speed, up, up or down, or sideways
function alienstoppedfly(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[2] = v.rnseed;
  r[2] = r[2] ^ ror(r[2], 14);
  r[2] = r[2] + 211;
  v.rnseed = r[2];
  if ((r[2] & 6) === 0) { // flyup
    r[3] = ~(1 << 7);
    r[2] = 0;
  } else if ((r[2] & 1) === 0) { // flyupdown
    r[3] = r[2] & (1 << 9);
    r[3] = r[3] - (1 << 8);
    r[2] = 0;
  } else {
    r[2] = r[2] & (1 << 10);
    r[2] = r[2] - (1 << 9);
    r[3] = 0;
  }
  m.str(r[11] + 8, r[2]);
  m.str(r[11] + 12, r[3]);
}

// almightjump (D2:14760-14820): on the ground, one time in four, a jump (R3 up)
function almightjump(g) {
  const r = g.r, v = g.v;
  r[4] = v.downhit;
  if (r[4] !== 1) { r[2] = 0; almightjumpins(g); return; }
  r[4] = v.rnseed;
  r[4] = r[4] ^ ror(r[4], 13);
  r[4] = r[4] + 157;
  v.rnseed = r[4];
  r[4] = r[4] & 3;
  if (r[4] === 0) r[3] = ~(0b1000 << 8);
  almightjumpins(g);
}

// alpossjump (D2:14835-14895): the same, one time in 32, where there is no floor ahead
function alpossjump(g) {
  const r = g.r, v = g.v;
  r[4] = v.downhit;
  if (r[4] !== 1) { r[2] = 0; almightjumpins(g); return; }
  r[4] = v.rnseed;
  r[4] = r[4] ^ ror(r[4], 14);
  r[4] = r[4] + 157;
  v.rnseed = r[4];
  r[4] = r[4] & 0x1f;
  if (r[4] === 0) r[3] = ~(0b1000 << 8);
  almightjumpins(g);
}

// almightwelljump (D2:14905-14965): jumps three times in four
function almightwelljump(g) {
  const r = g.r, v = g.v;
  r[4] = v.downhit;
  if (r[4] !== 1) { r[2] = 0; almightjumpins(g); return; }
  r[4] = v.rnseed;
  r[4] = r[4] ^ ror(r[4], 4);
  r[4] = r[4] + 157;
  v.rnseed = r[4];
  r[4] = r[4] & 3;
  if (r[4] !== 0) r[3] = ~(0b1000 << 8);
  almightjumpins(g);
}

// alientestplat (D2:14975-15015): on a platform, the alien is carried by it (plattoobj)
function alientestplat(g) {
  const r = g.r;
  r[4] = g.v.alonplat;
  if (r[4] !== 1) return;
  const s = [r[0], r[1], r[2], r[3], r[11]];
  r[0] = r[5];
  plattoobj(g);
  [r[0], r[1], r[2], r[3], r[11]] = s;
}

// ----- the parts the 14 types are made of -----

// the start of every type: the alien's box against the collision table (alonobj, platforms under it), the board
// round it (albcheck), then R0, R1 its position plus its speed (D2:15650-15725 and the same in each type). colchecktype
// is 1, or 2 for an alien that is not lifted
function alprelude(g, ctype) {
  const r = g.r, m = g.ram, v = g.v;
  r[4] = ctype;
  v.colchecktype = r[4];
  r[1] = m.ldr(r[11] + 4);
  r[1] = r[1] - (8 << 8);
  v.platypos = r[1];
  {
    const s = [r[0], r[1], r[11]];
    colcheck(g);
    [r[0], r[1], r[11]] = s;
  }
  r[1] = v.platypos;
  r[1] = r[1] + (8 << 8);
  m.str(r[11] + 4, r[1]);
  albcheck(g);
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
}

// gravity (D2:15735-15745): R3 grows, to a limit
function gravity(g) {
  const r = g.r;
  r[3] = r[3] + (1 << 7);
  if (r[3] > 1 << 11) r[3] = 1 << 11;
}

// the alien and the player's box: touching costs both strength (explocontloss), and an alien out of strength is killed
// (D2:15785-15830). R2, R3 the alien's size. Returns true when it was killed (alkill has finished the object).
function alcontact(g, width, height) {
  const r = g.r, m = g.ram, v = g.v;
  r[2] = width;
  r[3] = height;
  const hit = plcolcheck(g);
  r[0] = v.plstrength;
  if (hit) {
    r[0] = r[0] - K.explocontloss;
    v.plstrength = r[0];
    r[0] = m.ldr(r[11] + 20); // alien strength
    r[0] = r[0] - K.explocontloss;
    m.str(r[11] + 20, r[0]);
  }
  r[0] = m.ldr(r[11] + 20);
  if (r[0] <= 0) { alkill(g); return true; }
  return false;
}

// an alien far from the player goes to sleep (D2:15835-15895): R0 the alien's number, the distances along x and y more
// than range (one's complement for the negative side). Note that alsleep leaves R1 as the tile it looked at, which the
// second test then reads (literal)
function alsleepcheck(g, n, range = K.sleeprange) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[2] = v.xpos;
  r[3] = v.ypos;
  r[0] = r[0] - r[2];
  if (r[0] < 0) r[0] = ~r[0];
  let gt = r[0] > range;
  r[0] = n;
  if (gt) alsleep(g);
  r[1] = r[1] - r[3];
  if (r[1] < 0) r[1] = ~r[1];
  gt = r[1] > range;
  r[0] = n;
  if (gt) alsleep(g);
}

// ----- the 14 alien types -----

// alien1 (D2:15650-16025): not lifted, no jumping; its box is half height; no shooting; sprite 8 or 10 by direction,
// flipping with the frame
function alien1(g) {
  const r = g.r, m = g.ram, v = g.v;
  alprelude(g, 2);
  gravity(g);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  alienwandernojump(g);
  m.str(r[11] + 12, r[3]);
  bulcolchaddshort(g);
  if (alcontact(g, K.alwidth, K.alheight / 2)) return;
  alsleepcheck(g, 1);
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g, 8);
  area(g, v.alspradr);
  r[0] = m.ldr(r[11] + 8);
  const gt = r[0] > 0;
  r[0] = 8;
  if (gt) r[0] = 10;
  r[5] = v.framectr;
  r[5] = r[5] & 8;
  r[0] = r[0] ^ (r[5] >>> 3);
  plot(g);
}

// alien2 (D2:16045-16410): walks and jumps; sprite 0
function alien2(g) {
  const r = g.r, m = g.ram, v = g.v;
  alprelude(g, 1);
  gravity(g);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  alienwander(g);
  alientestplat(g);
  m.str(r[11] + 12, r[3]);
  bulcolchadd(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, 2);
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.alspradr);
  const s9 = r[9];
  r[0] = 0;
  plot(g);
  r[9] = s9;
}

// alien3 (D2:16430-16825): walks and jumps, fires (alshoot) one time in 64; sprite 1
function alien3(g) {
  const r = g.r, m = g.ram, v = g.v;
  alprelude(g, 1);
  gravity(g);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  alienwander(g);
  alientestplat(g);
  m.str(r[11] + 12, r[3]);
  bulcolchadd(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, 3);
  r[0] = v.rnseed;
  r[0] = r[0] ^ ror(r[0], 17);
  r[0] = r[0] + 97;
  v.rnseed = r[0];
  r[0] = r[0] & 0x3f;
  if (r[0] === 0) alshoot(g);
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.alspradr);
  {
    const s = [r[1], r[2]];
    r[0] = 1;
    plot(g);
    [r[1], r[2]] = s;
  }
}

// the spinning aliens (4 to 6): jumpy or not, they spin and fire in a ring of bullets (alspinfire, alspinpowerfire). R0
// holds the flags word plus itself shifted up 16: bit 29 fires, bit 31 is the direction the spin goes
// alien4 (D2:16835-17440)
function alien4(g) {
  const r = g.r, m = g.ram;
  alprelude(g, 1);
  gravity(g);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  jumpyalwander(g);
  alientestplat(g);
  m.str(r[11] + 12, r[3]);
  bulcolchadd(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, 4);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] + (r[0] << 16);
  if (r[0] & (1 << 29)) alspinfire(g);
  if (r[0] & (1 << 31)) r[0] = r[0] - 8; else r[0] = r[0] + 4;
  if ((r[0] & (0xff << 8)) === 0 && (r[0] & 0xff) === 0) r[0] = 0;
  m.str(r[11] + 16, r[0]);
  spinplot(g, 2, 'ring4');
}

// alien5 (D2:17455-18060)
function alien5(g) {
  const r = g.r, m = g.ram;
  alprelude(g, 1);
  gravity(g);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  alienwander(g);
  alientestplat(g);
  m.str(r[11] + 12, r[3]);
  bulcolchadd(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, 5);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] + (r[0] << 16);
  const fire = (r[0] & (1 << 29)) !== 0;
  r[7] = 0;
  if (fire) alspinpowerfire(g);
  if (r[0] & (1 << 31)) r[0] = r[0] - 2; else r[0] = r[0] + 2;
  if ((r[0] & (0xff << 8)) === 0 && (r[0] & 0xff) === 0) r[0] = 0;
  m.str(r[11] + 16, r[0]);
  spinplot(g, 2, 'ring5');
}

// alien6 (D2:18075-18680)
function alien6(g) {
  const r = g.r, m = g.ram;
  alprelude(g, 1);
  gravity(g);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  alienwander(g);
  alientestplat(g);
  m.str(r[11] + 12, r[3]);
  bulcolchadd(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, 6);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] + (r[0] << 16);
  const fire = (r[0] & (1 << 29)) !== 0;
  r[7] = 1;
  if (fire) alspinpowerfire(g);
  if (r[0] & (1 << 31)) r[0] = r[0] - 2; else r[0] = r[0] + 8;
  if ((r[0] & (0xff << 8)) === 0 && (r[0] & 0xff) === 0) r[0] = 0;
  m.str(r[11] + 16, r[0]);
  spinplot(g, 3, 'ring6');
}

// the drawing of the spinning aliens (the end of alien4 to alien6): the body (sprite `body`), a small sprite over it
// from the flags' top byte, and, unless bit 31 is set, the ring of four bullets round it
function spinplot(g, body, kind) {
  const r = g.r, m = g.ram, v = g.v;
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.alspradr);
  {
    const s = [r[1], r[2]];
    r[0] = body;
    plot(g);
    [r[1], r[2]] = s;
  }
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] >> 24;
  r[2] = r[2] - 7;
  const s = [r[0], r[1], r[2]];
  r[0] = r[0] & 3;
  r[0] = r[0] + 4;
  plot(g);
  r[0] = v.exploadr;
  r[1] = v.fspareat;
  g.fsp.area = bankAt(g, r[0]);
  [r[0], r[1], r[2]] = s;
  r[4] = m.ldr(r[11] + 16);
  if (r[4] & (1 << 31)) return;
  r[5] = r[0] & (3 << 2);
  r[5] = r[5] >> 2;
  r[0] = r[0] & 3;
  r[3] = codeAt('alspintab');
  r[3] = r[3] + (r[0] << 3);
  r[4] = 4;
  do { // loop81, loop83, loop85
    const t = [r[1], r[2], r[3], r[4], r[5]];
    r[0] = m.ldr(r[3]);
    r[1] = r[1] + (r[0] >> 8);
    r[0] = m.ldr(r[3] + 4);
    r[2] = r[2] + (r[0] >> 8);
    r[0] = r[4] + r[5];
    if (kind === 'ring4') { r[0] = r[0] & 3; r[0] = r[0] + K.bulspritebase; } else { r[0] = r[0] & 1; r[0] = r[0] + K.bulspritebase + (kind === 'ring5' ? 8 : 10); }
    plot(g);
    [r[1], r[2], r[3], r[4], r[5]] = t;
    r[3] = r[3] + 32;
    r[4] = r[4] - 1;
  } while (r[4] > 0);
}

// alien7 to alien10 (D2:19385-20634): walk and jump, shoot: 7, 8 mostly the plain shot, 9, 10 the nutter shots
function alien7(g) { alienshooter(g, 7, 0x3f, 16, alshootnutter, alshootfast); }
function alien8(g) { alienshooter(g, 8, 0x3f, 16, alshootnutter, alshootmental); }
function alien9(g) { alienshooter(g, 9, 0x1f, 17, alshootnutterplus); }
function alien10(g) { alienshooter(g, 10, 0x1f, 17, alshootnuttermental); }

// first fires when the masked random number is 0; with a second shot (alien7, alien8: ADD R14,PC,#8 makes the first a call
// that returns past the second test) the second fires when 16 of it is
function alienshooter(g, n, mask, sprite, first, second) {
  const r = g.r, m = g.ram, v = g.v;
  alprelude(g, 1);
  if (n >= 9) { r[3] = r[3] + (1 << 2); if (r[3] > 1 << 11) r[3] = 1 << 11; } else gravity(g);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  alienwander(g);
  alientestplat(g);
  m.str(r[11] + 12, r[3]);
  bulcolchadd(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, n);
  r[0] = v.rnseed;
  r[0] = r[0] ^ ror(r[0], 17);
  r[0] = r[0] + 97;
  v.rnseed = r[0];
  r[0] = r[0] & mask;
  if (r[0] === 0) first(g);
  else if (second) {
    r[0] = r[0] & 0xf;
    if (r[0] === 0) second(g);
  }
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.alspradr);
  {
    const s = [r[1], r[2]];
    r[0] = sprite;
    plot(g);
    [r[1], r[2]] = s;
  }
}

// alien11 (D2:21045-21430): flies (no gravity), twice the sleep range, shoots fast; sprite 12 to 15
function alien11(g) {
  const r = g.r, m = g.ram, v = g.v;
  alprelude(g, 1);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  alienwanderfly(g);
  bulcolchadd(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, 11, K.sleeprange * 2);
  r[0] = v.rnseed;
  r[0] = r[0] ^ ror(r[0], 17);
  r[0] = r[0] + 97;
  v.rnseed = r[0];
  r[0] = r[0] & 0x1f;
  if (r[0] === 0) alshootfast(g);
  flyplot(g);
}

// alien12 (D2:21440-21880): the same, speeding up, four times the sleep range, the nutter-mental shot
function alien12(g) {
  const r = g.r, m = g.ram, v = g.v;
  alprelude(g, 1);
  r[2] = r[2] + (r[2] >> 6);
  r[3] = r[3] + (r[3] >> 6);
  limit(g, 2, K.speedlim);
  limit(g, 3, K.speedlim);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]);
  alienwanderfly(g);
  bulcolchadd(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, 12, K.sleeprange * 4);
  r[0] = v.rnseed;
  r[0] = r[0] ^ ror(r[0], 17);
  r[0] = r[0] + 97;
  v.rnseed = r[0];
  r[0] = r[0] & 0x1f;
  if (r[0] === 0) alshootnuttermental(g);
  flyplot(g);
}

// the drawing of the flying aliens: one of four sprites by chance
function flyplot(g) {
  const r = g.r, v = g.v;
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.alspradr);
  const s = [r[1], r[2]];
  r[0] = v.rnseed;
  r[0] = r[0] & 3;
  r[0] = r[0] + 12;
  plot(g);
  [r[1], r[2]] = s;
}

// alien13 (D2:21890-22270): a flyer that is not lifted, half height, never shoots, drawn like alien1
function alien13(g) {
  const r = g.r, m = g.ram, v = g.v;
  alprelude(g, 2);
  if (r[3] > 1 << 11) r[3] = 1 << 11;
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  alienwanderfly(g);
  m.str(r[11] + 12, r[3]);
  bulcolchaddshort(g);
  if (alcontact(g, K.alwidth, K.alheight / 2)) return;
  alsleepcheck(g, 13);
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g, 8);
  area(g, v.alspradr);
  r[0] = m.ldr(r[11] + 8);
  const gt = r[0] > 0;
  r[0] = 8;
  if (gt) r[0] = 10;
  r[5] = v.framectr;
  r[5] = r[5] & 8;
  r[0] = r[0] ^ (r[5] >>> 3);
  plot(g);
}

// alien14 (D2:22275-22640): the hamster: falls and sinks, turns into a different alien when it lands (hamsterspecial)
function alien14(g) {
  const r = g.r, m = g.ram, v = g.v;
  alprelude(g, 1);
  r[3] = r[3] + 1;
  if (r[3] > 1 << 9) r[3] = 1 << 8;
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]);
  bulcolchadd(g);
  r[0] = v.downhit;
  if (r[0] === 1) hamsterspecial(g);
  if (alcontact(g, K.alwidth, K.alheight)) return;
  alsleepcheck(g, 14);
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.alspradr);
  {
    const s = [r[1], r[2]];
    r[0] = 18;
    plot(g);
    [r[1], r[2]] = s;
  }
}

// hamsterspecial (D2:22650-22690): the hamster becomes Alien1+11, still
function hamsterspecial(g) {
  const r = g.r, m = g.ram;
  r[0] = K.Alien1 + 11;
  m.str(r[11] - 4, r[0]);
  r[0] = 12 << 8;
  m.str(r[11] + 20, r[0]);
  r[0] = 0;
  m.str(r[11] + 8, r[0]);
  m.str(r[11] + 12, r[0]);
}

// alkill (D2:22710-22800): the alien dies: its score (100 per type number), an explosion over it, then the explosion
// is drawn (exploins) in its place
function alkill(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s = [r[0], r[1], r[11]];
  r[3] = m.ldr(r[11] - 4);
  r[3] = r[3] - (K.Alien1 - 1);
  r[3] = r[3] & 0x1f;
  r[4] = 100;
  r[3] = Math.imul(r[4], r[3]);
  r[4] = v.plscoreadd;
  r[4] = r[4] + r[3];
  v.plscoreadd = r[4];
  r[10] = r[11] - 4;
  r[3] = 0;
  r[4] = 0;
  explogo(g);
  [r[0], r[1], r[11]] = s;
  exploins(g);
}

// ----- the aliens' shots (D2:22810-23960): each fires when the player is within firerange (x and y), at a spot aimed at
// the body, makes the bullet (makebul) and its sound -----

// the range test: true if the player is within firerange of the point R2, R3 away
function inrange(g) {
  const r = g.r;
  if (r[2] > K.firerange || r[3] > K.firerange) return false;
  if (r[2] < -K.firerange || r[3] < -K.firerange) return false;
  return true;
}

// the sound of a shot: channel Explochannel, the sample, volume R2, pitch R3 (set by the caller); R5 the pitch in the high
// half and &FE00
function shotsound(g, sample, vol, pitchadd) {
  const r = g.r, v = g.v;
  r[0] = K.Explochannel;
  r[1] = sample;
  r[2] = vol;
  r[3] = v.fullpitch;
  if (pitchadd) r[3] = r[3] + pitchadd;
  r[4] = 0;
  r[5] = v.fullpitch;
  r[5] = r[5] << 16;
  r[5] = r[5] | (0xfe << 8);
  r[6] = 2;
  r[7] = 0;
  bidforsound(g);
}

// alshoot (D2:22810-23015)
function alshoot(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s11 = r[11];
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[1] = r[1] - (6 << 8);
  r[2] = v.xpos;
  r[3] = v.ypos;
  r[3] = r[3] + (8 << 8); // aim at body
  r[2] = r[2] - r[0];
  r[3] = r[3] - r[1];
  if (inrange(g)) {
    r[2] = r[2] >> 6;
    r[3] = r[3] >> 6;
    r[4] = v.rnseed;
    r[4] = r[4] & (7 << 8);
    r[4] = r[4] >> 8;
    if (r[4] === 7) r[4] = 6;
    r[4] = r[4] + K.bulspritebase;
    r[5] = 1 << 24;
    makebul(g);
    shotsound(g, K.Sampsmallzap, 0x78, 0x1000);
  }
  r[11] = s11;
}

// alshootfast (D2:23025-23215)
function alshootfast(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s11 = r[11];
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[1] = r[1] - (6 << 8);
  r[2] = v.xpos;
  r[3] = v.ypos;
  r[3] = r[3] + (8 << 8);
  r[2] = r[2] - r[0];
  r[3] = r[3] - r[1];
  if (inrange(g)) {
    r[2] = r[2] >> 5;
    r[3] = r[3] >> 5;
    r[4] = v.rnseed;
    r[4] = r[4] & (7 << 8);
    r[4] = r[4] >> 8;
    if (r[4] === 7) r[4] = 6;
    r[4] = r[4] + K.bulspritebase;
    r[5] = 1 << 24;
    makebul(g);
    shotsound(g, K.Sampsmallzap, 0x6f, 0x1000);
  }
  r[11] = s11;
}

// the nutter shots fire straight up from a spot over the alien
function nutterstart(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[1] = r[1] - (8 << 8); // fire from sensible place
  r[2] = v.xpos;
  r[3] = v.ypos;
  r[3] = r[3] + (12 << 8);
  r[2] = r[2] - r[0];
  r[3] = r[3] - r[1];
  return inrange(g);
}

// alshootnutter (D2:23235-23395)
function alshootnutter(g) {
  const r = g.r;
  const s11 = r[11];
  if (nutterstart(g)) {
    r[2] = 0;
    r[3] = ~(1 << 10);
    r[4] = K.bulspritebase + 12;
    r[5] = 1 << 22;
    makebul(g);
    shotsound(g, K.Sampbigzap, 0x6f, 0);
  }
  r[11] = s11;
}

// alshootnutterplus (D2:23405-23570)
function alshootnutterplus(g) {
  const r = g.r;
  const s11 = r[11];
  if (nutterstart(g)) {
    r[2] = 0;
    r[3] = ~(1 << 10);
    r[4] = K.bulspritebase + 13;
    r[5] = 1 << 21;
    makebul(g);
    shotsound(g, K.Sampbigzap, 0x6f, 0);
  }
  r[11] = s11;
}

// alshootnuttermental (D2:23575-23760): a sideways or an upward shot by chance
function alshootnuttermental(g) {
  const r = g.r, v = g.v;
  const s11 = r[11];
  if (nutterstart(g)) {
    r[2] = 1 << 10;
    r[4] = v.rnseed;
    if (!(r[4] & (1 << 10))) r[2] = -r[2];
    r[3] = 0;
    if (!(r[4] & (1 << 11))) { r[2] = 0; r[3] = ~(1 << 10); }
    r[4] = K.bulspritebase + 14;
    r[5] = 1 << 21;
    makebul(g);
    shotsound(g, K.Sampbigzap, 0x6f, 0);
  }
  r[11] = s11;
}

// alshootmental (D2:23775-23955)
function alshootmental(g) {
  const r = g.r, m = g.ram, v = g.v;
  const s11 = r[11];
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[1] = r[1] - (6 << 8);
  r[2] = v.xpos;
  r[3] = v.ypos;
  r[3] = r[3] + (8 << 8);
  r[2] = r[2] - r[0];
  r[3] = r[3] - r[1];
  if (inrange(g)) {
    r[2] = r[2] >> 6;
    r[3] = r[3] >> 6;
    r[4] = v.rnseed;
    r[4] = r[4] & (2 << 8);
    r[4] = r[4] >> 8;
    r[4] = r[4] + K.bulspritebase + 8;
    r[5] = 1 << 24;
    makebul(g);
    shotsound(g, K.Sampsmallzap, 0x6f, 0x1000);
  }
  r[11] = s11;
}

// alspinfire (D2:18750-19070): a ring of four bullets from the spinning alien (the ring the drawing shows, as spun by
// alspintab), and the sound by distance. Returns R0 set to 8*32 + bit 31, the new flags' spin (the caller tests it); R1-R3
// as they came
function alspinfire(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = 8 * 32;
  r[0] = r[0] | (1 << 31);
  const keep = [r[0], r[1], r[2], r[3]];
  r[0] = v.rnseed;
  r[0] = r[0] + 27;
  r[0] = r[0] ^ ror(r[0], 17);
  v.rnseed = r[0];
  r[5] = r[0] & 3;
  r[0] = r[0] & 3;
  r[6] = codeAt('alspintab');
  r[6] = r[6] + (r[0] << 3);
  r[4] = 4;
  do { // loop82
    const t = [r[1], r[2], r[3], r[4], r[5], r[6]];
    r[0] = m.ldr(r[6]);
    r[1] = m.ldr(r[6] + 4);
    r[1] = r[1] - (7 << 8);
    r[2] = m.ldr(r[11]);
    r[3] = m.ldr(r[11] + 4);
    r[0] = m.ldr(r[6]);
    r[0] = r[0] + r[2];
    r[1] = r[1] + r[3];
    r[2] = m.ldr(r[6] + 32);
    r[3] = m.ldr(r[6] + 36);
    r[2] = r[2] >> 2;
    r[3] = r[3] >> 2;
    r[4] = r[4] + r[5];
    r[4] = r[4] & 3;
    r[4] = r[4] + K.bulspritebase;
    r[5] = 1 << 24;
    makebul(g);
    [r[1], r[2], r[3], r[4], r[5], r[6]] = t;
    r[6] = r[6] + 32;
    r[4] = r[4] - 1;
  } while (r[4] > 0);
  r[6] = r[6] - 32;
  spinsound(g, K.Sampsmallzap, 0x1000);
  [r[0], r[1], r[2], r[3]] = keep;
}

// alspinpowerfire (D2:19080-19375): the same with the bigger bullets (the kind in R7: 0 or 1), always the same four
function alspinpowerfire(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = 2 * 32;
  r[0] = r[0] | (1 << 31);
  const keep = [r[0], r[1], r[2], r[3]];
  r[0] = v.rnseed;
  r[0] = r[0] + 27;
  r[0] = r[0] ^ ror(r[0], 17);
  v.rnseed = r[0];
  r[5] = r[0] & 3;
  r[0] = r[0] & 3;
  r[6] = codeAt('alspintab');
  r[6] = r[6] + (r[0] << 3);
  r[4] = 4;
  do { // loop84
    const t = [r[1], r[2], r[3], r[4], r[5], r[6], r[7]];
    r[0] = m.ldr(r[6]);
    r[1] = m.ldr(r[6] + 4);
    r[1] = r[1] - (7 << 8);
    r[2] = m.ldr(r[11]);
    r[3] = m.ldr(r[11] + 4);
    r[0] = r[0] + r[2];
    r[1] = r[1] + r[3];
    r[2] = m.ldr(r[6] + 32);
    r[3] = m.ldr(r[6] + 36);
    r[2] = r[2] >> 2;
    r[3] = r[3] >> 2;
    r[4] = K.bulspritebase + 8;
    r[4] = r[4] + (r[7] << 1);
    r[5] = 1 << 24;
    makebul(g);
    [r[1], r[2], r[3], r[4], r[5], r[6], r[7]] = t;
    r[6] = r[6] + 32;
    r[4] = r[4] - 1;
  } while (r[4] > 0);
  r[6] = r[6] - 32;
  spinsound(g, K.Sampbigzap, 0);
  [r[0], r[1], r[2], r[3]] = keep;
}

// the sound of a spin fire: its volume falls with the distance from the player (alspinfire's own formula, literal: the
// sum is not scaled and not made positive, so it is 0x7F less the plain sum of the signed differences), none if
// 0x40 or less
function spinsound(g, sample, pitchadd) {
  const r = g.r, v = g.v;
  r[0] = g.ram.ldr(r[6]);
  r[1] = g.ram.ldr(r[6] + 4);
  r[1] = r[1] - (7 << 8);
  r[2] = v.xpos;
  r[3] = v.ypos;
  r[0] = r[0] - r[2];
  r[7] = r[1] >> 9;
  r[1] = r[1] - r[3];
  r[2] = r[1] + r[0];
  r[2] = 0x7f - r[2];
  if (r[2] <= 0x40) return;
  r[0] = K.Explochannel;
  r[1] = sample;
  r[3] = v.fullpitch;
  if (pitchadd) r[3] = r[3] + pitchadd;
  r[4] = 0;
  r[5] = 0;
  r[6] = 2;
  bidforsound(g);
}

// alsleep (D2:23975-24050): R0 the alien's number: the alien is put back on the board as a marker (240 + number - 1)
// where it stands, if there is nothing there, and the object goes
function alsleep(g) {
  const r = g.r, m = g.ram;
  r[2] = r[0] - 1;
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[0] = r[0] - (4 << 8);
  r[1] = r[1] - (8 << 8);
  translate(g);
  r[1] = m.ldrb(r[0]);
  if (r[1] !== 0) return;
  r[1] = r[2] + 240;
  m.strb(r[0], r[1]);
  r[0] = 0;
  m.str(r[11] - 4, r[0]);
}

// ----- explosions, embers, booby traps (D2:24060-24940) -----

// explo (D2:24060-24300): moves; hurts the player while young; ages by explospeed; drawn by frame
function explo(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]);
  r[2] = K.expwidth;
  r[3] = K.expheight;
  r[4] = m.ldr(r[11] + 16);
  r[5] = v.explospeed;
  r[5] = r[5] << 2;
  if (!(r[4] > r[5])) {
    const hit = plcolcheck(g);
    r[0] = v.plstrength;
    if (hit) {
      r[0] = r[0] - K.explocontloss;
      v.plstrength = r[0];
    }
  }
  exploins(g);
}

// exploins (D2:24135-24300): the explosion's age, its end, its drawing
function exploins(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldr(r[11] + 16);
  r[5] = v.explospeed;
  r[0] = r[0] + r[5];
  if (r[0] < 0) r[0] = 50 << 8; // trap negatives
  m.str(r[11] + 16, r[0]);
  r[0] = r[0] & 0xff;
  if (r[0] >= 8 << 2) { // explo frame length
    r[0] = 0;
    m.str(r[11] - 4, r[0]);
    return;
  }
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.exploadr);
  const s9 = r[9];
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] & 0xff;
  r[0] = r[0] >> 2;
  plot(g);
  r[9] = s9;
}

// emberbooby (D2:27535-27570): R0 the board address, R1 the tile an ember or booby trap hit: an atom bomb goes off,
// anything else is destroyed (normbombsurvive)
function emberbooby(g) {
  const r = g.r;
  if (r[1] < K.atomlowlim || r[1] > K.atomhighlim) { normbombsurvive(g); return; }
  r[5] = r[0];
  atombomb(g);
}

// emberbomb (D2:27585-27620): as emberbooby, but a plain bomb also removes the ember
function emberbomb(g) {
  const r = g.r, m = g.ram;
  if (r[1] < K.atomlowlim || r[1] > K.atomhighlim) {
    r[4] = 0; // normbomb
    m.str(r[11] - 4, r[4]);
    normbombsurvive(g);
    return;
  }
  r[5] = r[0];
  atombomb(g);
}

// normbombsurvive (D2:27640-27680): a fuel-air bomb goes up (fuelbomb), anything else is destroyed
function normbombsurvive(g) {
  const r = g.r, m = g.ram;
  if (r[1] === K.fuelairno || r[1] === K.fuelairno + 1) { // fuelbomb
    if (r[1] !== K.fuelairno) r[0] = r[0] - 1;
    r[1] = 0;
    m.strb(r[0], r[1]);
    m.strb(r[0] + 1, r[1]);
    backtranslate(g);
    const s = [r[0], r[1]];
    r[2] = r[1];
    r[1] = r[0] + (8 << 8);
    r[3] = 0;
    r[4] = ~(1 << 7);
    r[5] = 0;
    r[10] = 0;
    explogo(g);
    [r[0], r[1]] = s;
    return;
  }
  const s = [r[0], r[11]];
  destroy(g);
  [r[0], r[11]] = s;
}

// booby (D2:24310-24610): a booby trap bounces on blocks, goes off on bombs, targets and other booby traps, and ends after 140
function booby(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = r[0] + r[2];
  fntranslate(g);
  r[1] = m.ldrb(r[0]);
  if (r[1] >= K.bomblowlim && r[1] < K.targethighlim) { emberbooby(g); return; }
  if (r[1] >= K.blim) r[2] = ~(r[2] >> 1); // noboobybomb
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  fntranslate(g);
  r[1] = m.ldrb(r[0]);
  if (r[1] >= K.boobylowlim && r[1] <= K.boobyhighlim) { emberbooby(g); return; }
  if (r[1] >= K.blim) r[3] = ~(r[3] >> 1); // noboobybooby
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  r[3] = r[3] + (1 << 4); // gravity
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] + 1;
  if (r[0] < 0) r[0] = 1 << 8; // trap negatives
  m.str(r[11] + 16, r[0]);
  if (r[0] >= 140) { // booby lifetime
    r[0] = 0;
    m.str(r[11] - 4, r[0]);
    return;
  }
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.exploadr);
  const s9 = r[9];
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] >> 2;
  r[0] = r[0] & 3;
  r[0] = r[0] + 12;
  plot(g);
  r[9] = s9;
}

// ember (D2:24620-24935): the same, falling, ending after 70
function ember(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = r[0] + r[2];
  fntranslate(g);
  r[1] = m.ldrb(r[0]);
  if (r[1] >= K.bomblowlim && r[1] < K.bombhighlim) { emberbomb(g); return; }
  if (r[1] >= K.blim) r[2] = ~(r[2] >> 1); // noemberbomb
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  fntranslate(g);
  r[1] = m.ldrb(r[0]);
  if (r[1] >= K.gaslowlim && r[1] < K.gashighlim) { emberbomb(g); return; }
  if (r[1] >= K.blim) r[3] = ~(r[3] >> 1); // noembergas
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  r[3] = r[3] + (1 << 4);
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] + 1;
  if (r[0] < 0) r[0] = 1 << 8;
  m.str(r[11] + 16, r[0]);
  if (r[0] >= 70) { // ember lifetime
    r[0] = 0;
    m.str(r[11] - 4, r[0]);
    return;
  }
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.exploadr);
  const s9 = r[9];
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] >> 2;
  r[0] = r[0] & 3;
  r[0] = r[0] + 8;
  plot(g);
  r[9] = s9;
}

// ----- bonuses and scores (D2:24945-26340) -----

// flyingbonus (D2:24945-25635): a bonus flying out of a killed alien: it bounces off blocks (the board, four looks each
// with the flags the code uses: a solid tile turns the speed over), falls, slows when it bounced; its life counts
// down in the flags (bonusdowngrade makes it a dying bonus); the player touching it takes it (bonusobjgot)
function flyingbonus(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[4] = 0; // hit wall marker
  r[6] = v.boardwidth;
  const solid = () => r[1] >= K.bonuslow;
  // a column look: the tile at R0 and the one under it; if either is solid and R2 points into it, R2 turns over
  const xlook = () => {
    r[1] = m.ldrb(r[0]);
    let ge = solid();
    if (!ge) { r[1] = m.ldrb(r[0] + r[6]); ge = solid(); }
    if (ge && r[2] <= 0) { r[1] = -r[2]; r[2] = ~r[2]; r[4] = 1; }
    r[0] = r[0] + 1;
    r[1] = m.ldrb(r[0]);
    ge = solid();
    if (!ge) { r[1] = m.ldrb(r[0] + r[6]); ge = solid(); }
    if (ge && r[2] >= 0) { r[2] = ~r[2]; r[4] = 1; }
  };
  const ylook = () => {
    r[1] = m.ldrb(r[0]);
    let ge = solid();
    if (!ge) { r[1] = m.ldrb(r[0] + 1); ge = solid(); }
    if (ge && r[3] <= 0) { r[1] = -r[3]; r[3] = ~r[3]; r[4] = 1; }
    r[0] = r[0] + r[6];
    r[1] = m.ldrb(r[0]);
    ge = solid();
    if (!ge) { r[1] = m.ldrb(r[0] + 1); ge = solid(); }
    if (ge && r[3] >= 0) { r[3] = ~r[3]; r[4] = 1; }
  };
  const at = (addx, addy) => {
    r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
    if (addx) r[0] = r[0] + r[2];
    if (addy) r[1] = r[1] + r[3];
    r[0] = r[0] - (8 << 8);
    r[1] = r[1] - (8 << 8);
    fntranslate(g);
  };
  at(true, false); xlook();
  at(true, true); ylook(); // flyingskip
  at(true, true); xlook(); // flyingvertskip
  at(true, true); ylook();
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  r[3] = r[3] + (1 << 5); // gravity
  if (r[4] !== 0) { // not flyingnoslow
    r[2] = r[2] - (r[2] >> 2);
    r[3] = r[3] - (r[3] >> 2);
  }
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]);
  r[4] = m.ldr(r[11] + 16);
  r[4] = r[4] - (1 << 16);
  m.str(r[11] + 16, r[4]);
  if (r[4] < 0) bonusdowngrade(g);
  r[6] = v.pllx;
  r[6] = r[6] - (8 << 8);
  let gt = r[0] > r[6];
  if (gt) r[6] = v.plhx;
  r[6] = r[6] + (8 << 8);
  if (gt) gt = r[6] > r[0];
  if (gt) r[6] = v.plly;
  if (gt) gt = r[1] > r[6];
  if (gt) r[6] = v.plhy;
  if (gt) gt = r[6] > r[1];
  if (gt) bonusobjgot(g);
  r[1] = v.plotal;
  if (r[1] === 0) return;
  r[8] = r[8] >>> 17;
  r[8] = 8 - r[8];
  screenpos(g);
  area(g, v.blockadr);
  r[0] = m.ldr(r[11] + 20);
  r[0] = r[0] & 0xff;
  plot(g);
}

// bonusdowngrade (D2:25640-25670): the flying bonus runs out of time and becomes a dying one
function bonusdowngrade(g) {
  const r = g.r, m = g.ram;
  r[5] = m.ldr(r[11] + 20);
  r[0] = K.Dyingbonus;
  m.str(r[11] - 4, r[0]);
  r[5] = r[5] | (1 << 20);
  m.str(r[11] + 16, r[5]);
}

// bonusobjgot (D2:42065-42285): the player takes a flying bonus: it flies on as a score object showing the points
// (100 for each step of the bonus, at most 1000), the bonus is kept (sortbonus), and the sound
function bonusobjgot(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4); r[3] = m.ldr(r[11] + 8); r[4] = m.ldr(r[11] + 12);
  r[0] = v.rnseed;
  r[0] = r[0] + 137;
  r[0] = r[0] ^ ror(r[0], 13);
  r[0] = r[0] & (0xfe << 1);
  r[0] = r[0] - 0xfe;
  m.str(r[11] + 8, r[0]);
  r[0] = r[0] + 137;
  r[0] = r[0] ^ ror(r[0], 13);
  v.rnseed = r[0];
  r[0] = r[0] & (0xfe << 2);
  r[0] = r[0] + (1 << 9);
  r[0] = ~r[0];
  m.str(r[11] + 12, r[0]);
  r[0] = m.ldr(r[11] + 20);
  {
    const s = [r[0], r[1], r[2], r[3], r[4], r[11]];
    sortbonus(g);
    [r[0], r[1], r[2], r[3], r[4], r[11]] = s;
  }
  r[0] = r[0] - (K.bonuslow - 2);
  r[0] = r[0] >> 1;
  if (r[0] > 10) r[0] = 10;
  r[2] = v.plscoreadd;
  r[1] = 100;
  r[1] = Math.imul(r[0], r[1]);
  r[2] = r[2] + r[1];
  v.plscoreadd = r[2];
  r[1] = 0xf60;
  r[1] = r[1] + (r[0] << 8);
  m.str(r[11] + 16, r[1]);
  r[0] = K.Scoreobj;
  m.str(r[11] - 4, r[0]);
  r[3] = r[0] << 6;
  r[3] = r[3] + 0x3000;
  r[0] = K.Playerchannel;
  r[1] = K.SampBonus;
  r[2] = 0x6e;
  r[4] = 0;
  r[5] = 0;
  r[6] = 3;
  r[7] = 0;
  bidforsound(g);
}

// dyingbonus (D2:25680-26150): the bonus's last moments: it shrinks, drawn as two slices that close in on each other,
// each through its own clip window set in FastSpr's workspace
function dyingbonus(g) {
  const r = g.r, m = g.ram, v = g.v, f = g.fsp;
  r[8] = m.ldr(r[11] + 16);
  r[8] = r[8] - (1 << 16);
  m.str(r[11] + 16, r[8]);
  if (r[8] < 0) { deleteobj(g); return; }
  r[1] = v.plotal;
  if (r[1] === 0) return;
  r[8] = r[8] >>> 17;
  r[8] = 8 - r[8];
  screenpos(g);
  area(g, v.blockadr);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] & ~(0xff << 16);
  r[0] = r[0] & ~(0xff << 24);
  r[2] = r[2] + r[8];
  const s = [r[0], r[1], r[2], r[8]];
  const popAll = () => { [r[0], r[1], r[2], r[8]] = s; };
  r[10] = v.fspvars;
  f.hy = r[2];
  r[3] = v.cliphy;
  let skiptop = r[2] > r[3];
  if (!skiptop) { r[3] = f.ly; skiptop = r[3] >= r[2]; }
  if (!skiptop) {
    f.hx = r[1];
    r[3] = v.cliphx;
    let lt = false;
    let le = r[1] <= r[3];
    if (le) { r[3] = f.lx; lt = r[3] < r[1]; }
    r[1] = r[1] + r[8];
    r[2] = r[2] + r[8];
    if (lt) plot(g);
    r[1] = v.cliphx;
    f.hx = r[1];
    popAll();
    f.lx = r[1];
    r[3] = v.cliplx;
    let gt = r[1] >= r[3];
    if (gt) { r[3] = f.hx; gt = r[3] > r[1]; }
    r[1] = r[1] - r[8];
    r[2] = r[2] + r[8];
    if (gt) plot(g);
  }
  // nodyingtop
  popAll();
  r[3] = v.cliphy;
  f.hy = r[3];
  r[3] = v.cliplx;
  f.lx = r[3];
  f.ly = r[2];
  r[3] = v.cliply;
  if (!(r[2] < r[3])) {
    r[3] = f.hy;
    if (!(r[2] >= r[3])) {
      f.hx = r[1];
      r[3] = v.cliphx;
      let lt = false;
      if (r[1] <= r[3]) { r[3] = f.lx; lt = r[3] < r[1]; }
      r[1] = r[1] + r[8];
      r[2] = r[2] - r[8];
      if (lt) plot(g);
      r[1] = v.cliphx;
      f.hx = r[1];
      popAll();
      f.lx = r[1];
      r[3] = v.cliplx;
      let gt = r[1] >= r[3];
      if (gt) { r[3] = f.hx; gt = r[3] > r[1]; }
      r[1] = r[1] - r[8];
      r[2] = r[2] - r[8];
      if (gt) plot(g);
    }
  }
  // nodyingbot
  popAll();
  writeclip(g);
}

// deleteobj (D2:27465-27480)
function deleteobj(g) {
  g.r[0] = 0;
  g.ram.str(g.r[11] - 4, g.r[0]);
}

// scoreobj (D2:26175-26330): the points rising from a killed alien; drawn as a sprite of the bloke's set
function scoreobj(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4); r[2] = m.ldr(r[11] + 8); r[3] = m.ldr(r[11] + 12); r[4] = m.ldr(r[11] + 16);
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  r[3] = r[3] + (1 << 5);
  r[4] = r[4] - 1;
  m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]); m.str(r[11] + 16, r[4]);
  r[4] = r[4] & 0xff;
  if (r[4] === 0) {
    r[0] = 0;
    m.str(r[11] - 4, r[0]);
    return;
  }
  r[1] = v.plotal;
  if (r[1] === 0) return;
  screenpos(g);
  area(g, v.blokeadr);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] >> 8;
  plot(g);
}

// decoration (D2:15025-15170): a still sprite on the screen (not on the board: its position is the window's), drawn
// for as long as its counter says; it counts down the flags, and moves once the first counter has run out
function decoration(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[4] = m.ldr(r[11] + 20);
  r[4] = r[4] - 1;
  m.str(r[11] + 20, r[4]);
  if (r[4] < 0) {
    r[0] = r[0] + r[2];
    r[1] = r[1] + r[3];
    r[3] = r[3] + (1 << 4);
    m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); m.str(r[11] + 8, r[2]); m.str(r[11] + 12, r[3]);
  }
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] - (1 << 16);
  m.str(r[11] + 16, r[0]);
  const mi = r[0] < 0;
  r[0] = 0;
  if (mi) m.str(r[11] - 4, r[0]);
  r[1] = v.masterplotal;
  if (r[1] === 0) return;
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4);
  r[1] = r[1] >> 8;
  r[2] = r[2] >> 8;
  r[1] = r[1] + K.xofs;
  r[2] = r[2] + K.yofs + 8;
  area(g, v.blokeadr);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] & 0xff;
  plot(g);
}

// extender (D2:15270-15630): a platform that grows (the board's tiles, in extendno steps) as it goes, backing off when it
// meets something, and shrinking back (bit 8 of its flags); it stops at gas
function extender(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = r[0] + r[2];
  r[1] = r[1] + r[3];
  {
    const s = [r[0], r[1]];
    r[2] = 32 << 8; // horiz. size
    r[3] = 8 << 8; // vert. size
    const hit = plcolcheck(g);
    [r[0], r[1]] = s;
    if (!hit) { m.str(r[11], r[0]); m.str(r[11] + 4, r[1]); }
  }
  fntranslate(g);
  r[1] = m.ldrb(r[0]);
  r[2] = m.ldr(r[11] + 16);
  if (r[2] & (1 << 8)) {
    // contracting
    r[2] = r[2] & 0xff;
    let eq = r[1] === r[2] || r[1] === 0;
    if (eq) { r[2] = 0; m.strb(r[0], r[2]); }
    r[2] = r[2] + 1;
    if (!eq) eq = r[1] === r[2];
    r[2] = r[2] + 1;
    if (!eq) eq = r[1] === r[2] || r[1] === K.gaslowlim || r[1] === K.gashighlim;
    if (!eq) {
      r[0] = 0;
      m.str(r[11] - 4, r[0]);
      return; // BNE aldone
    }
  } else {
    r[2] = r[2] & 0xff;
    let eq = r[1] === 0;
    if (eq) m.strb(r[0], r[2]);
    if (!eq) eq = r[1] === r[2];
    r[2] = r[2] + 1;
    if (!eq) eq = r[1] === r[2];
    r[2] = r[2] + 1;
    if (!eq) eq = r[1] === r[2] || r[1] === K.gaslowlim || r[1] === K.gashighlim;
    if (!eq) {
      r[2] = m.ldr(r[11] + 8);
      r[2] = -r[2];
      m.str(r[11] + 8, r[2]);
      r[2] = m.ldr(r[11] + 16);
      r[2] = r[2] | (1 << 8);
      m.str(r[11] + 16, r[2]);
    }
  }
  // nostopextend
  r[1] = v.plotal;
  if (r[1] === 0) return;
  r[0] = m.ldr(r[11]); r[1] = m.ldr(r[11] + 4); r[2] = m.ldr(r[11] + 8);
  r[0] = r[0] + (r[2] << 4);
  r[0] = r[0] - r[2];
  fntranslate(g);
  r[1] = m.ldrb(r[0]);
  let eq = r[1] === 0;
  if (!eq) {
    r[0] = m.ldr(r[11] + 16);
    r[0] = r[0] & 0xff;
    eq = r[0] === r[1];
    r[0] = r[0] + 1;
    if (!eq) eq = r[0] === r[1];
    r[0] = r[0] + 1;
    if (!eq) eq = r[0] === r[1];
  } else {
    r[0] = r[0] + 1;
    r[0] = r[0] + 1;
  }
  if (!eq) return; // BNE aldone
  r[1] = m.ldr(r[11]); r[2] = m.ldr(r[11] + 4);
  r[3] = v.xpos;
  r[4] = m.ldr(r[11] + 8);
  r[3] = r[3] - (r[4] << 3);
  r[3] = r[3] + r[4];
  r[4] = v.ypos;
  r[1] = r[1] >> 8;
  r[2] = r[2] >> 8;
  r[1] = r[1] - (r[3] >> 8);
  r[2] = r[2] - (r[4] >> 8);
  r[1] = r[1] + K.xofs;
  r[2] = r[2] + K.yofs;
  area(g, v.blockadr);
  r[0] = m.ldr(r[11] + 16);
  r[0] = r[0] & 0xff;
  plot(g);
}


export { explo, ember, booby, scoreobj, dyingbonus, flyingbonus, decoration, extender,
  alien1, alien2, alien3, alien4, alien5, alien6, alien7, alien8, alien9, alien10, alien11, alien12, alien13, alien14 };
export { alkill, alsleep, hamsterspecial, exploins, emberbooby, emberbomb, normbombsurvive, deleteobj, bonusobjgot, bonusdowngrade };
export { alienwander, jumpyalwander, alienwanderfly, alienwandernojump, alientestplat };
export { alshoot, alshootfast, alshootnutter, alshootnutterplus, alshootnuttermental, alshootmental, alspinfire, alspinpowerfire };
