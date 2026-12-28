// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Ed Fries's Sea Chase, transcribed routine by routine from the 6502 source (reference/disk). The names
// in capitals in the comments are the original's labels; specs/port-map.md lists them all. Values are
// bytes and positions are the hardware's, as in the original, so that every variable can be compared with
// the running cartridge. Odd-looking rules are the original's own: do not "fix" them here.

import * as data from './data.js';
import { FRAME_CODES, FRAME_GLYPH } from './font.js';
import { render } from './display.js';
import { TABLES, TITLE_COLOURS } from './tables.js';

// Offsets in the player/missile memory: the missiles, then players 0-3.
export const MISSILES = 0x000, P0 = 0x100, P1 = 0x200, P2 = 0x300, P3 = 0x400;

// SETUP and BOARDRAW take the original more than this many frames: they end while the next picture is being
// drawn (measured on the cartridge).
export const SETUP_FRAMES = 3;

const {
  DIFFRIC, DIFSPD, COLTAB, STOPTAB, STOP2TAB, XVTAB, YVTAB, ROTABLE, CHANCETAB, CHANCE2TAB,
  CGDATA, SCANLOW, SCANHIGH, BUZTAB, TXTAB, TYTAB, TRTAB, TCXTAB, TCYTAB, XOFTAB, YOFTAB, ENDTABLE,
  DROPTABLE, FUELTAB, NOTETAB, SIREN, XDATA, MVDATA, MISMASK,
} = TABLES;

const bytes = (n) => new Uint8Array(n);

function newState(random) {
  return {
    random,
    // input, as the game sees it: STICK0 (a low bit is a push), STRIG0 (0 is pressed), CONSOL
    stick: 15, trigger: 1, console: 7,
    clock: 0, frames: 0,                                    // RTCLOK+2 ($14) and frames since power on
    nmi: true, dli: false, vblank: null, timer: 0, timerFlag: 0, phase: 'display',
    busy: false, painting: false, tune: 0,

    // zero page
    fricval: 0, demo: 0, difficulty: 0, shpspd: 0, moved: 0, extra: 0, sdflag: 0, level: 0,
    fval: bytes(2), mx: bytes(4), my: bytes(4), mvec: bytes(4), dcMode: bytes(8), dcY: bytes(8),
    rot: bytes(4), dx: bytes(2), dy: bytes(2), trx: 0, try_: 0,
    loc: bytes(2), vec: bytes(2), val: bytes(2),
    temp1: 0, temp2: 0, blast: 0,
    subs: 0, sx1: 0, sx2: 0, srot: 0, subex: 0, initflag: 0, round: 0, tcount: 0,
    dmode: bytes(2), dxvec: bytes(2), dyvec: bytes(2), dxstor: 0, dxpos: bytes(2), dypos: bytes(2),
    optflag: 0, tries: 0, fuel: 0, freq0: 0, expvol: 0, shipsunk: 0, roundover: 0,
    score: bytes(6), f3mode: 0, freq3: 0, vol3: 0, polflag: 0, polpos: 0, polarm: 0, pxstat: 0, pxhold: 0,
    bonus: bytes(3), highscore: bytes(3), subBits: bytes(6), droneBits: bytes(6),

    // memory the picture is drawn from
    screen: bytes(480), chars: bytes(512), titleChars: bytes(512), status: bytes(40), aux: bytes(256),
    difficultyLine: bytes(20), pm: bytes(0x600),

    // display: the OS shadows, what the last vertical blank copied from them, and direct registers
    dlist: null, chbas: 'rom', colours: bytes(9), sdmctl: 0x22, prior: 0,
    hw: { dlist: null, chbas: 'rom', colours: bytes(9), dmactl: 0x22, prior: 0 },
    hposp: bytes(4), hposm: bytes(4), gractl: 0,
    pokey: bytes(9),
    coll: { mpf: bytes(4), ppf: bytes(4), mpl: bytes(4), ppl: bytes(4) },
    frame: bytes(160 * 240),
  };
}

// ---- small things ------------------------------------------------------------------------------

function hitclr(g) {
  g.coll.mpf.fill(0); g.coll.ppf.fill(0); g.coll.mpl.fill(0); g.coll.ppl.fill(0);
}

// PLOT and FIND: column x of row y of the playfield (SCRNCAL)
function plot(g, x, y, ch) {
  const at = y * 40 + (x & 255);
  if (at < 480) g.screen[at] = ch;
  else if (at >= 512 && at < 1024) g.chars[at - 512] = ch;   // the character set follows the screen
}
const find = (g, x, y) => g.screen[y * 40 + x] ?? 0;

// 6502 decimal mode
function bcdAdd(a, b, carry) {
  let lo = (a & 15) + (b & 15) + carry;
  if (lo > 9) lo += 6;
  let hi = (a >> 4) + (b >> 4) + (lo > 15 ? 1 : 0);
  if (hi > 9) hi += 6;
  return [((hi << 4) | (lo & 15)) & 255, hi > 15 ? 1 : 0];
}
function bcdSub(a, b) {                                       // with the carry set
  let lo = (a & 15) - (b & 15);
  let hi = (a >> 4) - (b >> 4) - (lo < 0 ? 1 : 0);
  if (lo < 0) lo -= 6;
  if (hi < 0) hi -= 6;
  return ((hi << 4) | (lo & 15)) & 255;
}

// ---- SCORER.SRC --------------------------------------------------------------------------------

function scoreAdd(g, low, middle) {                           // SCOREADD
  const [a, carry] = bcdAdd(g.score[0], low, 0);
  g.score[0] = a;
  const [b, carry2] = bcdAdd(g.score[2], middle, carry);
  g.score[2] = b;
  if (carry2) g.score[4] = bcdAdd(g.score[4], 1, 0)[0];
  if (g.score[4] !== 1 || !g.extra) return;
  // 10,000: one more submarine. EXTRA then counts the jingle, so points scored during it add another.
  g.subs = (g.subs + 1) & 255;
  const x = (((g.subs << 1) & 255) + 3 + (g.subs >> 7)) & 255;
  plot(g, x, 11, 0x58);
  plot(g, x + 1, 11, 0x59);
  g.extra = 0xf5;
}

function scoreUpdate(g) {                                     // SUPDATE
  for (let x = 5, y = 0; x >= 0; y += 2) {
    g.status[20 + x--] = (g.score[y] & 15) + 0x50;
    g.status[20 + x--] = (g.score[y] >> 4) + 0x50;
  }
}

function bonusUpdate(g) {                                     // BONUSUP
  g.status[38] = (g.bonus[0] & 15) + 0x50;
  g.status[37] = (g.bonus[0] >> 4) + 0x50;
  g.status[36] = (g.bonus[2] & 15) + 0x50;
  g.status[35] = (g.bonus[2] >> 4) + 0x50;
}

// ---- BRDSEA.SRC --------------------------------------------------------------------------------

function boardDraw(g) {                                       // BOARDRAW
  for (let x = 39; x >= 0; x--) for (let y = 11; y >= 0; y--) plot(g, x, y, 0x56);
  plot(g, 39, 1, 0x56);
  for (let x = 38; x > 0; x--) plot(g, x, 1, x & 1 ? 0x44 : 0x43);
  for (let y = 8; y > 0; y -= 2) {
    for (let x = 34; x >= 0; x -= 7) { plot(g, x, y, 0x42); plot(g, x - 1, y, 0x41); }
  }
  for (let x = 39, ch = 0xc5; x >= 0; x--) {
    ch = ch + 1 === 0xcb ? 0xc5 : ch + 1;
    plot(g, x, 10, ch);
  }
  for (let n = 0, x = 2; n < g.subs; n++) { plot(g, x++, 11, 0x58); plot(g, x++, 11, 0x59); }
  for (let x = 39; x >= 0; x--) if (!(data.STATUS_TEXT[x] & 0x80)) g.status[x] = data.STATUS_TEXT[x] + 0x20;
  for (let x = 0, y = 32; x < 3; x++) {
    g.status[y--] = (g.highscore[x] & 15) + 0x50;
    g.status[y--] = (g.highscore[x] >> 4) + 0x50;
  }
  plot(g, 16, 11, 0x5a);
  for (let x = 17; x <= 37; x++) plot(g, x, 11, 0x60);
  plot(g, 38, 11, 0x5b);
  g.status[35] = (g.round + 0x51) & 255;
}

// ---- DSPSEA.SRC: setting a level up ------------------------------------------------------------

function shipDraw(g) {                                        // BDRAW
  for (let half = 0; half < 2; half++) {
    const from = (g.srot * 2 + half) * 11;
    for (let y = 0; y < 11; y++) g.pm[P2 + half * 0x100 + 0x45 + y] = data.SHIP_SHAPES[from + y];
  }
}

function treasureInit(g) {                                    // TRESINIT
  let shape = (g.roundover ? 8 : g.level & 7) * 8 + 7;
  let x;
  do {
    let r;
    do r = g.random() & 7; while (r >= 5);
    x = (28 * r + 0x43) & 255;
  } while (x === g.trx);
  g.hposp[1] = x;
  g.trx = x;
  let y;
  do y = (((g.random() & 3) << 5) + 0x64) & 255; while (y === g.try_);
  g.try_ = y;
  for (let row = 7; row >= 0; row--) g.pm[P1 + y + row] = data.TREASURE_SHAPES[shape--];
}

function setup(g) {                                           // SETUP
  g.dcMode.fill(0xff); g.dcY.fill(0xff);
  hitclr(g);
  g.rot.fill(0); g.vec.fill(0); g.val.fill(0); g.dx.fill(0); g.dy.fill(0);
  g.trx = 0; g.try_ = 0; g.loc.fill(0); g.mx.fill(0); g.mvec.fill(0); g.dxvec.fill(0); g.dyvec.fill(0);
  g.pokey.fill(0, 0, 8);
  g.f3mode = 0; g.freq3 = 0; g.vol3 = 0; g.polflag = 0;
  g.srot = 0; g.subex = 0; g.expvol = 0; g.freq0 = 0; g.shipsunk = 0; g.optflag = 0; g.pxhold = 0;
  for (const base of [MISSILES, P0, P1, P2, P3]) g.pm.fill(0, base + 1, base + 256);
  g.dmode[0] = 0;                                             // only the first drone's: DMODE+1 is left
  g.sdmctl = 0x3e;
  g.gractl = 3;
  g.hw.prior = g.prior | 0x10;
  g.fuel = 0x53;
  g.loc[0] = 0x88; g.loc[1] = 0x88; g.sx2 = 0x88; g.sx1 = 0x80;
  shipDraw(g);
  g.colours.set(COLTAB);
  g.prior = 2;
  if (g.polarm) g.colours[0] = 0x1f;
  else treasureInit(g);
}

// ---- DSPSEA.SRC: the vertical blank (VB) -------------------------------------------------------

function draw(g) {                                            // DRAW
  g.hposp[0] = g.loc[0];
  let from = ((g.rot[0] << 3) & 255) + 7;
  for (let y = 7; y >= 0; y--) g.pm[P0 + g.loc[1] + y] = data.SUB_SHAPES[from--];
}

function subMove(g) {                                         // SUBMOVE
  if (g.fuel && !g.demo) {
    for (let i = 0; i < 4; i++) {
      if (g.stick & (8 >> i)) continue;
      for (let twice = 0; twice < 2; twice++) {
        const vx = (g.vec[0] + XVTAB[i]) & 255;
        if (vx !== 0x80) g.vec[0] = vx;
        const vy = (g.vec[1] + YVTAB[i]) & 255;
        if (vy !== 0x80) g.vec[1] = vy;
        if (ROTABLE[i] < 0x80) g.rot[0] = ROTABLE[i];
      }
    }
    for (let a = 1; a >= 0; a--) {                            // STMFRON: 1 is up and down
      const v = g.vec[a];
      if (!v) continue;
      if (v < 0x80) {
        const sum = g.val[a] + v;
        g.val[a] = sum;
        if (sum <= 255) continue;
        if (g.loc[a] === STOPTAB[a]) g.loc[a] = STOP2TAB[a];
        else { g.loc[a]++; g.moved = 1; }
      } else {
        const sum = g.val[a] + v + 1;
        g.val[a] = sum;
        if (sum > 255) continue;
        if (g.loc[a] !== STOP2TAB[a]) { g.loc[a]--; g.moved = 1; }
        else if (a === 1) g.vec[1] = 0;                        // the surface is a ceiling
        else g.loc[0] = STOPTAB[0];
      }
    }
  }
  draw(g);
}

function missileInit(g, n) {                                  // MISSINIT, from TEMP1 (x) and TEMP2 (y)
  if (g.mx[n]) { g.temp1 = 0xff; return; }
  const y = (g.temp2 + 4) & 255;
  g.my[n] = y;
  g.pm[MISSILES + y] |= MISMASK[n];
  g.mx[n] = g.temp1;
  g.temp1 = 2;
  g.mvec[n] = g.rot[n] ? 0xfe : 2;
}

function missileHit(g, n) {                                   // MHIT
  g.pm[MISSILES + g.my[n]] &= ~MISMASK[n];
  const at = g.mx[n];
  g.mx[n] = 0;
  const own = n === 0;
  if (own) { g.freq0 = 0; g.pokey[1] = 0; }
  for (let i = 5; i >= 0; i--) {
    if (at < SCANLOW[i]) continue;
    if (at >= SCANHIGH[i] || g.dcMode[i] & 0x80) return;
    const ch = (g.dcMode[i] * 2 + 0x61) & 255;
    g.dcMode[i] = 0x90;                                        // a torpedoed depth charge
    plot(g, CGDATA[i], g.dcY[i], ch);
    plot(g, CGDATA[i], g.dcY[i] + 1, ch + 1);
    g.expvol = 0x0a;
    if (own) scoreAdd(g, 0x05, 0);
    return;
  }
}

function missiles(g) {                                        // MISSER: a hit ends the loop
  for (let n = 3; n >= 0; n--) {
    if (g.coll.mpf[n] & 0x0b) { missileHit(g, n); return; }
    if (!g.mx[n]) continue;
    g.mx[n] += g.mvec[n];
    g.hposm[n] = g.mx[n];
    if (g.mx[n] >= 0xd0 || g.mx[n] < 0x30) { missileHit(g, n); return; }
  }
}

function friction(g) {                                        // FRICTION
  for (let pass = 0; pass <= g.fricval; pass++) {
    for (let a = 1; a >= 0; a--) {
      const v = g.vec[a];
      if (!v) continue;
      if (v < 0x80) {
        const sum = v + g.fval[a];
        g.fval[a] = sum;
        if (sum > 255) g.vec[a]--;
      } else {
        const sum = v + g.fval[a] + 1;
        g.fval[a] = sum;
        if (sum <= 255) g.vec[a]++;
      }
    }
  }
}

function waves(g) {                                           // WAVER: rows 5-7 of the two wave tiles
  if (g.clock & 1) return;
  for (let x = 2; x >= 0; x--) {
    let left = g.chars[0x1d + x], right = g.chars[0x25 + x], a = left;
    for (let bit = 0; bit < 2; bit++) {
      const c1 = left & 1; left >>= 1;
      const c2 = right & 1; right = (c1 << 7) | (right >> 1);
      a = (c2 << 7) | (a >> 1);
    }
    g.chars[0x1d + x] = a;
    g.chars[0x25 + x] = right;
  }
}

function dropCharge(g, i) {                                   // DROPCHARGE, DROPDRONE
  if (g.dcMode[i] === 0xff) { g.dcY[i] = 1; g.dcMode[i] = 3; return; }
  const odds = (g.round + g.demo + g.difficulty) & 255;
  let n = -1;
  if (!g.dx[0]) {
    const mask = CHANCETAB[odds] ?? 0;
    if (mask & 0x80) return;
    if (!(mask & g.random())) n = 0;
  }
  if (n < 0) {
    if (g.dx[1]) return;
    const mask = CHANCE2TAB[odds] ?? 0;
    if (mask & 0x80) return;
    if (mask & g.random()) return;
    n = 1;
  }
  g.dxpos[n] = CGDATA[i];                                      // a drone is dropped instead
  g.dypos[n] = 3;
  g.dy[n] = 0x57;
  g.dx[n] = g.sx2 - 2;
  g.dyvec[n] = 1;
  g.dmode[n] = 1;
}

function shipMove(g) {                                        // BATMOVE
  if (g.clock & g.shpspd) return;
  const step = g.srot ? 1 : 0xff;
  g.sx1 = (g.sx1 + step) & 255;
  g.sx2 = (g.sx2 + step) & 255;
  if (g.sx2 === ENDTABLE[g.srot]) { g.srot ^= 1; shipDraw(g); }
  for (let i = 5; i >= 0; i--) {
    if (DROPTABLE[i] === g.sx2) { dropCharge(g, i); return; }
  }
}

function charges(g) {                                         // CHARGER: one column per frame
  if (g.clock & 8) return;
  const i = g.clock & 7;
  let mode = g.dcMode[i];
  if (mode === 0xff) return;
  const column = CGDATA[i];
  if (mode & 0x80) {                                           // CGEXPL
    let y = g.dcY[i];
    if (mode & 0x40) {
      g.dcMode[i] = 0x80;
      plot(g, column - 1, y, 0x4d);
      plot(g, column, y, 0x4e);
      plot(g, column + 1, y, 0x4f);
    } else if (mode === 0x90) {
      g.dcMode[i] = 0x80;
    } else {
      g.dcMode[i] = 0xff;
      for (let x = column - 1; x <= column + 1; x++) plot(g, x, y, 0x56);
      y++;
      if (y !== 0x0a) for (let x = column + 1; x >= column - 1; x--) plot(g, x, y, 0x56);
    }
    return;
  }
  mode = (mode + 1) & 3;
  g.dcMode[i] = mode;
  let burst = false;
  if (!mode) {
    g.dcY[i]++;
    burst = g.dcY[i] === 9 || !(g.random() & 7);
  }
  const y = g.dcY[i];
  if (burst) {                                                 // CGEXINIT
    g.dcMode[i] = 0xc0;
    plot(g, column, y, 0x4c);
    g.expvol = 0x0f;
    return;
  }
  const tile = (g.dcMode[i] << 1) & 255;                       // CGNOMOVE: a charge between two cells
  plot(g, column, y, tile | 0x50);
  plot(g, column, y + 1, ((tile + 1) & 255) | 0x50);
}

function fuelBurn(g) {                                        // FUELER
  if (g.clock & 3) return;
  if (!g.fuel) { g.loc[1]++; return; }                         // out of fuel: sinking
  if (g.clock & 0x0f) return;
  g.fuel--;
  if (g.fuel === 0x10) { g.f3mode = 0xff; g.vol3 = 0x0a; }
  plot(g, (0x25 - (g.fuel >> 2)) & 255, 11, (g.fuel & 3) + 0x5c);
}

function refuel(g) {                                          // REFUEL
  let cells = g.fuel >> 2;
  let x = (0x25 - cells) & 255;
  let more = FUELTAB[g.round];
  for (;;) {
    plot(g, x, 11, 0x60);
    x = (x - 1) & 255;
    cells++;
    if (x === 0x10) break;
    more = (more - 1) & 255;
    if (more & 0x80) break;
  }
  g.fuel = (cells << 2) & 255;
  if (g.fuel >= 0x10 && g.f3mode & 0x80) { g.f3mode = 0; g.vol3 = 0; g.freq3 = 0; }
}

function sounds(g) {                                          // SOUNDER; the POKEY registers
  if (g.freq0) {
    g.freq0 = (g.freq0 + 1) & 255;
    g.pokey[0] = g.freq0;
    g.pokey[1] = 0x88;
  }
  if (!(g.clock & 3)) {
    if (g.extra & 0x80) {
      g.extra = (g.extra + 1) & 255;
      g.pokey[3] = 0xaf;
      g.pokey[2] = XDATA[g.extra & 1];
    } else if (g.expvol) {
      g.expvol--;
      g.pokey[3] = g.expvol;
      g.pokey[2] = 0x50;
    }
  }
  if (g.f3mode) {
    if (g.f3mode & 0x80) g.freq3 = SIREN[(g.clock & 0x10) >> 4];
    else {
      g.vol3 = (g.vol3 - 1) & 255;
      if (!g.vol3) {
        g.f3mode--;
        g.freq3 = NOTETAB[g.f3mode];
        g.vol3 = 7;
      }
    }
    g.pokey[4] = g.freq3;
    g.pokey[5] = g.vol3 | 0xa0;
  }
  if (g.clock & 1) {
    g.pokey[6] = MVDATA[g.moved];
    g.pokey[7] = 0xa2;
    g.moved = 0;
  } else g.pokey[6] = 0;
}

function treasureSound(g) {                                   // TRESOUND
  g.f3mode = 5;
  g.freq3 = NOTETAB[5];
  g.vol3 = 8;
}

function treasure(g) {                                        // TREASURE
  g.pm.fill(0, P1 + g.try_, P1 + g.try_ + 8);
  refuel(g);
  const value = ((g.round + 1) << 4) & 255;
  const [points, carry] = bcdAdd(value, value, 0);
  scoreAdd(g, points, carry);
  g.tcount = (g.tcount + 1) & 255;
  if (g.tcount > 11) {                                         // the missile is aboard
    g.polarm = 0xff;
    g.colours[0] = 0x1f;
    treasureSound(g);
    return;
  }
  if (g.tcount === 11) g.roundover = 0xff;                     // the next pickup is the missile
  treasureInit(g);
  if (!(g.f3mode & 0x80)) treasureSound(g);
}

function subHit(g) {                                          // SUBHIT
  if (g.subex) return;
  g.subex = 7;
  g.blast = 1;
  for (let i = 0; i < 6; i++) g.subBits[i] = g.loc[1] + i;
  g.pokey[0] = 55;
  g.expvol = 0x4f;
  g.pokey[3] = 0;
  g.pokey[5] = 0;
}

function droneHit(g, n) {                                     // DRONEHIT
  if (g.dmode[n] & 0x80) return;
  g.dxvec[n] = 0;
  g.dyvec[n] = 0;
  g.dmode[n] = 0xff;
  g.dxstor = 1;
  for (let i = 5, y = g.dy[n]; i >= 0; i--) g.droneBits[i] = y++;
  scoreAdd(g, 0x50, 0x02);
}

function shipHit(g) {                                         // SHIPHIT
  if (!g.roundover) return;
  g.shipsunk = 0x0a;
  g.freq0 = 20;
  g.pokey[0] = 20;
  g.pokey[1] = 0xa7;
  g.pokey[3] = 0;
  g.pokey[5] = 0;
  g.polflag = 0;
  g.pxstat = 2;
}

function missileMissed(g) {                                   // POL2MIS
  g.polarm = 0;
  g.tcount = 0;
  g.initflag = 0xff;
  g.sdflag = 0xff;
}

function missileBurst(g) {                                    // POLXPLODE
  if (g.clock & 7 || g.pxstat & 0x80) return;
  let from = g.pxstat * 8 + 7;
  g.pxstat = (g.pxstat - 1) & 255;
  for (let y = 7; y >= 0; y--) g.pm[P1 + g.polpos + y] = data.MISSILE_BLAST[from--] ?? 0;
}

function missileGone(g) {                                     // POLMIS
  missileBurst(g);
  if (g.pxstat & 0x80) missileMissed(g);
}

function missileCheck(g) {                                    // POLCHECK
  if (!g.polflag) return;
  if (g.coll.ppf[1] & 0x0b) { g.pxstat = 2; g.pxhold = 2; g.polarm = 0; }
  if (g.coll.ppl[1] & 0x0c && g.polpos < 0x50) shipHit(g);
}

function hitTest(g) {                                         // HITEST, from the collision registers
  const c = g.coll;
  if (c.ppf[0] & 0x0b || (c.mpl[2] | c.mpl[3]) & 1) { subHit(g); return; }
  if (g.polarm) missileCheck(g);
  else if (c.ppl[1] & 1) { treasure(g); return; }
  if (c.ppl[0] & 0x0c) { subHit(g); return; }
  for (let n = 1; n >= 0; n--) {
    if (c.ppf[2 + n] & 0x0b) { droneHit(g, n); return; }
    if (c.mpl[0] & (4 << n)) {                                 // the submarine's torpedo
      g.freq0 = 0;
      g.pokey[1] = 0;
      droneHit(g, n);
      return;
    }
  }
}

function subExplode(g) {                                      // SUBXPLODE
  for (let i = 5; i >= 0; i--) g.pm[P0 + g.subBits[i]] = 0;
  g.subex--;
  if (!g.subex) {
    g.subs = (g.subs - 1) & 255;
    if (g.subs & 0x80) g.initflag = 0xff;                      // GAMEOVER
    else if (g.polflag) missileGone(g);
    else g.initflag = 0xff;
    return;
  }
  const middle = (g.loc[1] + 2) & 255;
  for (let i = 2; i >= 0; i--) {
    g.blast = (g.blast << 1) & 255;
    const below = (middle + g.blast) & 255, above = (middle - g.blast) & 255;
    g.subBits[i] = below;
    g.pm[P0 + below] = data.SUB_BLAST[i];
    g.subBits[3 + i] = above;
    g.pm[P0 + above] = data.SUB_BLAST[i];
  }
  g.blast >>= 2;
}

function deadSub(g) {                                         // DEADSUB
  if (g.clock & 3) return;
  if (g.expvol & 0x0f) { g.expvol--; g.pokey[1] = g.expvol; }
  if (!(g.clock & 7)) subExplode(g);
}

function droneDraw(g, n) {                                    // DRDRAW
  let from = (((g.rot[n + 2] << 4) & 255) + (g.dmode[n] & 1) * 8 + 7) & 255;
  for (let y = 7; y >= 0; y--) g.pm[P2 + n * 0x100 + g.dy[n] + y] = data.DRONE_SHAPES[from--] ?? 0;
}

function droneThink(g, n) {                                   // THINKER
  g.tries = 3;
  let way, x, y;
  for (;;) {
    way = g.random() & 3;
    if (g.dx[n] === TCXTAB[way] || g.dy[n] === TCYTAB[way]) continue;
    x = (g.dxpos[n] + XOFTAB[way]) & 255;
    y = (g.dypos[n] + YOFTAB[way]) & 255;
    if (find(g, x, y) === 0x56) break;                         // open water that way
    g.tries = (g.tries - 1) & 255;
    if (g.tries & 0x80) break;
  }
  g.dxpos[n] = x;
  g.dypos[n] = y;
  g.dyvec[n] = TYTAB[way];
  g.dxvec[n] = TXTAB[way];
  g.rot[n + 2] = TRTAB[way];
  g.dmode[n] = 0;
  g.temp1 = g.dx[n];
  const r = g.random() & 7;
  g.temp2 = (r - 3 + (r >= 3 ? 1 : 0) + g.dy[n]) & 255;
  missileInit(g, n + 2);                                       // and fires, if its torpedo is gone
  droneDraw(g, n);
}

function droneExplode(g, n) {                                 // DXPLODE
  if (g.clock & 2) return;
  const base = P2 + n * 0x100;
  for (let i = 5; i >= 0; i--) g.pm[base + g.droneBits[i]] = 0;
  if (g.dxstor === 0x20) {
    g.dx[n] = 0;
    g.dy[n] = 0;
    g.dmode[n] = 0;
    return;
  }
  const middle = g.dy[n];
  for (let i = 2; i >= 0; i--) {
    g.dxstor = (g.dxstor << 1) & 255;
    const below = (middle + g.dxstor) & 255;
    let above = (middle - g.dxstor) & 255;
    g.droneBits[i] = below;
    g.pm[base + below] = data.SUB_BLAST[i];
    if (above < 0x58) above = 0;
    g.droneBits[3 + i] = above;
    g.pm[base + above] = data.SUB_BLAST[i];
  }
  g.dxstor >>= 2;
}

function drones(g) {                                          // DRONER: one drone per frame
  const n = g.clock & 1;
  if (g.dmode[n] & 0x80) { droneExplode(g, n); return; }
  if (g.dyvec[n]) {
    g.dy[n] += g.dyvec[n];
    g.dmode[n]++;
    if (g.dmode[n] === 0x10) droneThink(g, n);
    else droneDraw(g, n);
  } else if (g.dxvec[n]) {
    g.dx[n] += g.dxvec[n];
    g.dy[n] += BUZTAB[g.dmode[n]] ?? 0;
    g.dmode[n]++;
    if (g.dmode[n] === 0x0e) droneThink(g, n);
    else droneDraw(g, n);
  }
}

function playerMissile(g) {                                   // POLARIS
  if (!g.polflag) {
    if (g.trigger) return;
    g.freq0 = 1;
    g.polflag = 1;
    g.polpos = g.loc[1] & 0xfe;
    g.hposp[1] = g.loc[0] + 2;
    g.colours[1] = 0x0c;
  }
  g.polpos = (g.polpos - 2) & 255;
  if (g.polpos === 0x30) { missileMissed(g); return; }
  for (let y = 9; y >= 0; y--) g.pm[P1 + g.polpos + y] = data.MISSILE_SHAPE[y];
}

function levelDone(g) {                                       // SETDONE
  g.round++;
  g.level = (g.level + 1) & 255;
  if (g.round === 8) g.round = 7;
  g.roundover = 0;
  g.polarm = 0;
  g.tcount = 0;
  scoreAdd(g, g.bonus[0], g.bonus[2]);                         // the time left is the bonus
  g.bonus[2] = ((g.round + 1) << 4) & 255;
  g.bonus[0] = 0;
  g.initflag = 0xff;
  g.sdflag = 0xff;
}

function shipSink(g) {                                        // SINKSHIP
  g.freq0 = (g.freq0 + 1) & 255;
  g.pokey[0] = g.freq0;
  if (g.clock & 7) return;
  missileBurst(g);
  g.shipsunk--;
  if (!g.shipsunk) { levelDone(g); return; }
  for (let y = 0x0a; y >= 0; y--) {
    for (const base of [P2, P3]) g.pm[base + 0x44 + y + 1] = g.pm[base + 0x44 + y];
  }
}

function timeLimit(g) {                                       // the end of VB: the bonus counts down
  g.round = (g.round + 1) & 255;
  if (!g.bonus[0]) {
    g.bonus[2] = bcdSub(g.bonus[2], 1);
    if (g.bonus[2] === 0x99) {                                 // time is up (ROUND is left one higher)
      g.subs = 0xff;
      g.initflag = 0xff;
      return;
    }
  }
  g.bonus[0] = bcdSub(g.bonus[0], g.round);                    // the borrow is lost: it can climb back
  g.round = (g.round - 1) & 255;
}

function pauseKeys(g) {                                       // OPTPRESS
  if (!(g.console & 4)) {                                      // OPTION held: the next release counts
    if (g.optflag & 0x80) g.optflag = 0x30;
    return;
  }
  g.optflag = g.optflag === 0x30 ? 0 : 0xff;
}

function playBlank(g) {                                       // VB
  if (g.pxhold) missileGone(g);
  if (g.optflag) { pauseKeys(g); return; }
  if (g.console !== 7) {                                       // KEYHIT
    if (g.console & 2 && !(g.console & 4)) g.optflag = 1;
    return;
  }
  if (!g.polflag) g.colours[1] = (g.colours[1] + 1) & 255;     // the treasure flashes
  if (g.shipsunk) { shipSink(g); return; }
  hitTest(g);
  if (g.subex) { deadSub(g); return; }
  subMove(g);
  subMove(g);
  drones(g);
  if (g.polarm) playerMissile(g);
  else if (!g.trigger && !g.demo) {
    g.temp1 = g.loc[0];
    g.temp2 = g.loc[1];
    missileInit(g, 0);
    if (!(g.temp1 & 0x80)) g.freq0 = 1;
  }
  missiles(g);
  friction(g);
  waves(g);
  shipMove(g);
  charges(g);
  fuelBurn(g);
  sounds(g);
  if (!(g.clock & 7)) timeLimit(g);
}

function gameVblank(g) {
  if (!g.initflag) playBlank(g);
  hitclr(g);                                                   // VBEXIT
}

// ---- TITLE.SRC ---------------------------------------------------------------------------------

function titleVblank(g) {                                     // the frame runs round, the text glows
  const c = g.titleChars;
  for (let x = 7; x >= 0; x--) {
    c[0x40 + x] = (c[0x40 + x] << 1) | (c[0x40 + x] >> 7);
    c[0x48 + x] = (c[0x48 + x] >> 1) | ((c[0x48 + x] & 1) << 7);
  }
  const top = c[0x38];
  c.copyWithin(0x38, 0x39, 0x40);
  c[0x3f] = top;
  const bottom = c[0x57];
  c.copyWithin(0x51, 0x50, 0x57);
  c[0x50] = bottom;
  g.colours[5] = ((g.colours[5] + 1) & 0x0f) | 0xc0;
  if (g.tune) g.tune--;                                        // PLAYER, without the tune
}

// ---- BONUS.SRC and the main program ------------------------------------------------------------

const flash = (g) => { g.colours[4] = (((g.clock & 0x1e) << 3) | 4) & 255; };

// Waiting. A frame resumes the program twice: while the picture is drawn, and after the vertical blank.
function* blanks(g, count) {
  while (count) {
    yield;
    if (g.phase === 'blank') count--;
  }
}
function* untilClockWraps(g, each) {
  for (;;) {
    each?.();
    if (!g.clock) return;
    yield;
  }
}

// Clearing the message screen takes longer than what is left of the frame that asked for it.
function* clearMessageScreen(g) {
  g.busy = true;
  yield;
  g.busy = false;
  g.painting = false;
  g.dlist = 'message';
  g.aux.fill(0);
  g.hposp.fill(0);
  g.hposm.fill(0);
  g.pokey.fill(0, 0, 8);
  g.gractl = 0;
  g.sx1 = 0;
  g.sx2 = 0;
}

function* showMessage(g) {                                    // SHOWMESS
  yield* clearMessageScreen(g);
  g.sdflag = 0;
  const text = g.roundover ? data.MESSAGE_LOST : data.MESSAGE_WON;
  g.roundover = 0;
  let x = text[0];
  for (let y = 1; !(text[y] & 0x80);) {
    if (text[y] === 2) {                                       // a pause
      g.clock = 0xc0;
      yield* untilClockWraps(g, () => flash(g));
      y++;
    } else if (text[y] === 1) {                                // a new position
      x = text[y + 1];
      y += 2;
    } else {                                                   // one letter, with its beep
      g.aux[x++] = text[y++];
      g.timer = 6;
      g.timerFlag = 6;
      g.pokey[0] = 0x0c;
      for (;;) {
        g.pokey[1] = g.timer | 0xc0;
        flash(g);
        if (!g.timerFlag) break;
        yield;
      }
      g.pokey[1] = 0;
      g.pokey[0] = 0;
    }
  }
  const number = g.level + 1;
  if (number >= 10) g.aux[x++] = 0x50 + Math.floor(number / 10);
  g.aux[x] = 0x50 + (number % 10);
  g.clock = 1;
  yield* untilClockWraps(g, () => flash(g));
  g.dlist = 'game';
}

function* gameOver(g) {                                       // NOMORE
  yield* clearMessageScreen(g);
  for (let i = 0; i < 10; i++) g.aux[65 + i] = data.GAME_OVER[i];
  const mine = (g.score[4] << 16) | (g.score[2] << 8) | g.score[0];
  const best = (g.highscore[2] << 16) | (g.highscore[1] << 8) | g.highscore[0];
  if (mine >= best) {
    g.status.copyWithin(27, 20, 26);
    g.highscore.set([g.score[0], g.score[2], g.score[4]]);
  }
  g.clock = 1;
  yield* untilClockWraps(g);
}

function newGameVariables(g, initflag) {                      // NOTREAL
  g.initflag = initflag;
  g.bonus[2] = 0x10;
  g.extra = 0x10;
  g.round = 0;
  g.level = 0;
  g.tcount = 0;
  g.polarm = 0;
  g.roundover = 0;
  g.sdflag = 0;
  g.bonus[0] = 0;
  g.score.fill(0);
}

function* play(g) {                                           // from SEACHASE+$11 to the end of a game
  g.fricval = DIFFRIC[g.difficulty];
  g.shpspd = DIFSPD[g.difficulty];
  g.chbas = 'rom';
  g.dli = true;
  g.vblank = gameVblank;
  g.nmi = false;                                               // the next vertical blank is let go by
  g.busy = true;
  do yield; while (g.phase !== 'blank');
  g.nmi = true;
  g.dlist = 'game';
  g.subs = 0;
  if (g.demo) newGameVariables(g, g.demo);
  else { g.subs = 4; newGameVariables(g, 0xff); }
  for (;;) {
    g.busy = true;                                             // REINIT
    yield* blanks(g, SETUP_FRAMES);
    yield;
    g.busy = false;
    setup(g);
    boardDraw(g);
    g.initflag = 0;
    let restart = false;                                       // MNLOOP
    for (;;) {
      if (!(g.console & 1)) { restart = true; break; }         // START
      if (g.initflag) break;
      yield;
      // the sky and the status line are painted as the beam goes down, from the frame after the set-up
      if (g.phase === 'blank') g.painting = true;
    }
    g.painting = false;
    if (restart) { g.subs = 4; g.demo = 0; newGameVariables(g, 0xff); continue; }
    if (g.subs & 0x80) { yield* gameOver(g); return; }
    if (g.sdflag) yield* showMessage(g);
  }
}

function* title(g) {                                          // TITLE, until a game starts
  g.dlist = 'title';
  g.chbas = 'title';
  g.fricval = 8;
  g.colours.set(TITLE_COLOURS, 4);
  g.tune = data.TUNE_FRAMES;
  g.vblank = titleVblank;
  g.pokey.fill(0);
  g.hposp.fill(0);
  g.hposm.fill(0);
  g.demo = 0;
  g.difficulty = 0;
  g.difficultyLine.set(data.DIFFICULTY_LINE);
  for (;;) {                                                   // WAIT
    if (!g.trigger) break;
    if (!(g.console & 1)) {                                    // STARTGAME: on release
      while (g.console !== 7) yield;
      break;
    }
    if (!(g.console & 2)) {                                    // CHANGEDIF
      g.difficulty = (g.difficulty + 1) & 3;
      g.difficultyLine[16] = 0xa1 + g.difficulty;
      g.clock = 0xfa;
      yield* untilClockWraps(g);
      while (g.console !== 7) yield;
      g.demo = 0;
      continue;
    }
    if (!g.tune) { g.demo = 5; return; }                       // the game plays itself
    yield;
  }
  g.demo = 0;
}

function* program(g) {                                        // SEACHASE
  g.initflag = 0xff;
  g.chars.set(data.GAME_CHARS);                                // CHSETMOVE
  for (const [code, glyph] of data.TITLE_GLYPHS) g.titleChars.set(glyph, code * 8);
  for (const code of FRAME_CODES) g.titleChars.set(FRAME_GLYPH, code * 8);
  for (;;) {
    yield* title(g);
    yield* play(g);
  }
}

// ---- the machine around it ---------------------------------------------------------------------

function verticalBlank(g) {                                   // what the operating system does
  if (!g.nmi) return;
  g.clock = (g.clock + 1) & 255;
  g.hw.dlist = g.dlist;
  g.hw.chbas = g.chbas;
  g.hw.colours.set(g.colours);
  g.hw.dmactl = g.sdmctl;
  g.hw.prior = g.prior;
  if (g.timer && !--g.timer) g.timerFlag = 0;
  g.vblank?.(g);
}

// random() must return a byte: it stands for the POKEY register the original reads.
export function createGame({ random }) {
  const g = newState(random);
  const main = program(g);
  return {
    state: g,
    beforeBlank: null,                                        // for the tests: the collisions are read next
    // One frame of 1/59.92 s. stick: bits 1 up, 2 down, 4 left, 8 right held; console: 1 START,
    // 2 SELECT, 4 OPTION held.
    frame({ up = false, down = false, left = false, right = false, fire = false, start = false, select = false, option = false } = {}) {
      g.stick = 15 & ~((up ? 1 : 0) | (down ? 2 : 0) | (left ? 4 : 0) | (right ? 8 : 0));
      g.trigger = fire ? 0 : 1;
      g.console = 7 & ~((start ? 1 : 0) | (select ? 2 : 0) | (option ? 4 : 0));
      g.phase = 'display';
      main.next();
      render(g);
      this.beforeBlank?.(g);
      if (g.painting && !g.subex) { scoreUpdate(g); bonusUpdate(g); }
      g.phase = 'blank';
      verticalBlank(g);
      main.next();
      g.frames++;
    },
  };
}
