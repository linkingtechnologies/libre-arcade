// SPDX-FileCopyrightText: 1983 Ed Fries
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND MIT

// Ant-Eater's program, ported routine by routine from Ed Fries's MAC/65 sources
// (reference/edfries-anteater/, see specs/port-map.md). Labels in the comments are the originals.
//
// The program never returns: it is written as generators that yield the processor time they would
// have used, in 6502 cycles, or WAIT when they sit on a system timer. A JMP out of a routine (the
// original resets its stack) is a thrown Jump. Everything from outside comes through `env`.

import * as A from './atari.js';
import * as D from './data.js';
import { title } from './title.js';

export const WAIT = -1;
export const TITLE = 'TITLE', BEGIN = 'BEGIN', NEXTANT = 'NEXTANT', SETDONE = 'SETDONE';
export class Jump { constructor(to) { this.to = to; } }

// Processor time of the parts of a main loop pass without MNDELAY: a least squares fit of 29,000 passes
// in tools/atari-machine.mjs. The resulting speed was checked against Altirra (specs/port-map.md).
export const COST = { pass: 350, antStep: 400, eaterTick: 50, eater: 375, eggFlash: 80 };

const {
  MXLOC, MYLOC, ROUND, EGGS, SCORE1, BONUS, ANTS, DTVOL, SCRN, TINKTIME, EXSCRN, EYSCRN, EGGFLAG, EGGX, EGGY, EGGTIME,
  ROCKX, ROCKY, ROCKTIME, CBFLAG, CUBE, DLVAR, TEMP1, TEMP2, TEMP3, TEMP4, XLOC, YLOC, ANTROT, XVEC, YVEC, XSCRN, YSCRN,
  AMYSAVE, AMXSAVE, AMOFF, AMFLAG, EXLOC, EYLOC, EATROT, EXVEC, EYVEC, EMODE, ETEMP, PTURN, NEWSCRN, ANTX, EATOVER,
  ANTOVER, ANTSPEED, STEMP, DEMOFLAG, RECORD, BONENABLE, VBENABLE, TOP, STATUS, SC2BASE, SCBASE, MBASE, PLR0, FONT,
} = A;

// 6502 decimal mode, as the score and the bonus use it
export function adcBcd(a, b, carry) {
  let lo = (a & 15) + (b & 15) + carry, hi = (a >> 4) + (b >> 4);
  if (lo > 9) { lo += 6; }
  hi += lo > 15 ? 1 : 0;
  if (hi > 9) hi += 6;
  return [((hi << 4) | (lo & 15)) & 0xff, hi > 15 ? 1 : 0];
}
export function sbcBcd(a, b, carry) {
  let lo = (a & 15) - (b & 15) - (1 - carry), hi = (a >> 4) - (b >> 4) - (lo < 0 ? 1 : 0);
  if (lo < 0) lo -= 6;
  const out = hi < 0 ? 0 : 1;
  if (hi < 0) hi -= 6;
  return [((hi << 4) | (lo & 15)) & 0xff, out];
}

export class Game {
  constructor(env) {
    this.env = env;
    this.ram = new Uint8Array(A.RAM_SIZE);
    this.ram[A.DMACTL] = 0x22; this.ram[A.CHBASE] = 0xe0;
    this.hpos = new Uint8Array(8);             // HPOSP0-3, HPOSM0-3
    this.gractl = 0;
    this.frozen = false;
    this.vbiInstalled = false;                 // the music routine of the title, once set up
  }

  read(address) { return this.env.read(address); }
  poke(register, value) { this.env.audio(register, value & 0xff); }   // $D200 + register
  hitclr() { this.env.hitclr(); }

  // the whole life of the cartridge
  *run() {
    let next = TITLE;
    for (;;) {
      try {
        if (next === TITLE) yield* title(this);
        else if (next === BEGIN) yield* this.begin();
        else if (next === SETDONE) yield* this.setdone();
        else yield* this.nextAnt();
      } catch (jump) {
        if (!(jump instanceof Jump)) throw jump;
        next = jump.to;
      }
    }
  }

  *begin() {
    const m = this.ram;
    this.env.mark('BEGIN');
    m.set(D.PLAYFIELD_FONT, FONT);             // MCMLOOP
    m[BONUS + 2] = m[BONUS + 3] = 0x10;
    let x = m[A.LEVEL];
    if (x) {
      if (x === 9) x = 8;
      do { m[BONUS + 2] += 0x10; m[BONUS + 3] = m[BONUS + 2]; x--; } while (x);
    }
    m[ROUND] = m[ROUND + 1] = m[A.LEVEL];
    m[PTURN] = m[ANTOVER] = m[BONUS] = m[BONUS + 1] = m[RECORD] = 0;
    for (let i = 0; i < 6; i++) m[SCORE1 + i] = 0;
    m.fill(0, STATUS + 0x28, STATUS + 0x100);  // in the object code only, see specs/port-map.md
    m[ANTSPEED] = 3; m[ANTS] = m[ANTS + 1] = 3;
    for (;;) {                                  // THISAGAIN
      m[NEWSCRN] = 0x40; m[NEWSCRN + 1] = m[PTURN] ? 0x18 : 0x1c;
      this.boarddraw();
      if (!m[A.PLAYER]) break;
      if (!m[PTURN]) { m[PTURN]++; continue; }
      m[PTURN]--; m[NEWSCRN + 1] = 0x1c;
      break;
    }
    yield* this.nextAnt();
  }

  // NEXTANT and MAINLOOP
  *nextAnt() {
    const m = this.ram;
    this.env.mark('NEXTANT');
    yield* this.setup();
    this.antdraw();
    m[BONENABLE] = 1; m[EMODE] = 1; m[EXVEC] = 0xff;
    for (;;) {
      this.env.mark('MAINLOOP');
      let cost = COST.pass;
      cost += this.antmove();
      this.noise();
      cost += this.eatmove();
      if (this.frozen) for (;;) yield WAIT;     // see wander()
      cost += this.mndelay();
      yield* this.death();
      this.cubescan();
      this.cubemove();
      yield* this.rocker();
      cost = yield* this.egger(cost);
      yield* this.scheck();
      this.tinker();
      yield cost;
      if (this.read(A.CONSOL) & 4) continue;    // OPTION not pressed
      m[BONENABLE] = 0;                          // PAUSE
      while (!(this.read(A.CONSOL) & 4)) yield WAIT;
      while (this.read(A.CONSOL) & 4) yield WAIT;
      while (!(this.read(A.CONSOL) & 4)) yield WAIT;
      m[BONENABLE] = 1;
    }
  }

  // MNDELAY as a number of cycles
  mndelay() {
    const m = this.ram;
    const round = m[ROUND];
    m[ROUND] = round << 1;
    const x = ((round - 10) & 0x80) === 0 ? 5 : (0x1a - m[ROUND]) & 0xff;
    m[ROUND] >>= 1;
    return (x + 1) * 326 + 40;
  }

  *setup() {
    const m = this.ram;
    m[CBFLAG] = m[ROCKTIME] = m[EGGTIME] = m[TINKTIME] = m[ANTOVER] = m[BONENABLE] = m[DTVOL] = m[0x06ee] = 0;
    const two = m[PTURN] !== 0;
    m[A.DLBASE] = two ? 0x50 : 0x00; m[A.DLBASE + 1] = 0xac;
    m[A.CHBASE] = 0xe0;
    m[DLVAR] = 0;
    this.poke(8, 0);                             // AUDCTL
    yield WAIT;                                  // STWAIT: up to the next frame
    m[A.TIMER2] = 60; m[A.TIMER2 + 1] = 0;
    this.hitclr();
    for (let x = 255; x > 0; x--) for (let p = 0; p < 4; p++) m[PLR0 + p * 0x100 + x] = 0;
    m[A.DMACTL] = 0x3e;
    this.gractl = 3;
    m[A.PRIOR] |= 0x10;
    m.fill(0, MBASE, MBASE + 0x100);
    const x = m[PTURN];
    m[TEMP4] = m[CUBE + x];
    m[CUBE + x] = 3; m[CBFLAG] = 3;
    m[ANTX] = 4; m[XVEC] = 4;
    let y = m[PTURN] ? 7 : 3;
    for (;;) {                                   // STWCONT: draw the sugar that is still out
      m[XLOC] = m[MXLOC + y]; m[YLOC] = m[MYLOC + y];
      this.cubemove();
      if (!(y & 3)) break;
      y--; m[CUBE + m[PTURN]]--;
    }
    m[CUBE + m[PTURN]] = m[TEMP4];
    m[CBFLAG] = 0; m[XVEC] = 0;
    m[XLOC] = 0xc4; m[YLOC] = 0xb8; m[YSCRN] = 18; m[XSCRN] = 35;
    m[EXLOC] = 0xa0; m[EYLOC] = TOP; m[ANTROT] = m[EATROT] = 9; m[EGGS] = 5;
    for (let i = 2; i >= 0; i--) m[ETEMP + i] = m[EMODE + i] = m[EXVEC + i] = m[EYVEC + i] = 0;
    for (let i = 8; i >= 0; i--) m[A.COLORS + i] = D.COLTAB[i];
    m[A.PRIOR] = 0x11;
    for (let i = 39; i >= 0; i--) if (D.STTEXT[i] !== 0x02) m[STATUS + i] = D.STTEXT[i];
    this.supdate();
    this.bonusup();
    for (let i = 39; i >= 0; i--) m[SCBASE + 0x348 + i] = m[SC2BASE + 0x348 + i] = 0x40;
    this.egupdate();
    let spare = (m[ANTS + m[PTURN]] - 1) & 0xff, at = 2;
    while (spare) {                              // STANTLOOP: the ants still to come
      m[SCBASE + 0x348 + at] = m[SC2BASE + 0x348 + at] = 0x4a; at = (at + 1) & 0xff;
      m[SCBASE + 0x348 + at] = m[SC2BASE + 0x348 + at] = 0x4b; at = (at + 1) & 0xff;
      spare--;
    }
    let count = m[ROUND + m[PTURN]], col = 39, tile = 0xcc;
    for (;;) {                                   // STFLOLOOP: one mark on the surface per level
      do {
        m[SCBASE + 0x50 + col] = m[SC2BASE + 0x50 + col] = tile;
        col = (col - 1) & 0xff; count = (count - 1) & 0xff;
      } while (!(count & 0x80));
      tile = 0x40;
      if (col === 3) break;
    }
  }

  // ---- the board (BL1ANT) ----------------------------------------------------------------

  boarddraw() {
    const m = this.ram;
    m[NEWSCRN] = 0x90;
    let p = 0xb8 | (m[NEWSCRN + 1] << 8);
    for (let x = 16; x >= 0; x--) {
      // the first row is the surface, the rest is earth between two edges
      for (let col = 39; col >= 1; col--) m[p + col] = x === 16 ? 0x45 : 0x41;
      m[p] = x === 16 ? 0x45 : 0x44;
      if (x !== 16) m[p + 39] = 0x44;
      p += 40;
    }
    const screen = m[NEWSCRN] | (m[NEWSCRN + 1] << 8);
    for (let col = 39; col >= 0; col--) {
      m[screen + col] = 0x40;
      m[SCBASE + 0x28 + col] = m[SC2BASE + 0x28 + col] = 0x5e;
      m[SCBASE + col] = m[SC2BASE + col] = 0x5e;
      m[p + col] = 0x44;
    }
    m[TEMP1] = p & 0xff; m[TEMP2] = p >> 8;
    m[NEWSCRN] = 0x40;
    m[AMXSAVE] = 5;
    do {                                          // BD4LOOP: rocks and what holds them
      const i = m[AMXSAVE];
      m[TEMP4] = D.RDATY[i]; m[TEMP2] = D.RDATX[i];
      this.plot(m[TEMP2], m[TEMP4], 0xc2);
      this.plot(m[TEMP2], (m[TEMP4] + 1) & 0xff, 0x43);
      m[AMXSAVE]--;
    } while (!(m[AMXSAVE] & 0x80));
    m[AMXSAVE] = 0;
    for (let i = 0; D.SPECY[i]; i++) {            // BD5LOOP: the nest
      m[TEMP1] = D.SPECX[i];
      this.plot(D.SPECX[i], D.SPECY[i], D.TYPE[i]);
      m[AMXSAVE]++;
    }
    m.fill(0, MBASE, MBASE + 0x100);              // CUBEWIPE
    m[CUBE + m[PTURN]] = 0;
    let y = m[PTURN] ? 7 : 3;
    m[TEMP1] = 0xc0;
    for (let x = 3; x >= 0; x--, y--) {
      m[MXLOC + y] = this.hpos[4 + x] = D.MXDATA[x];
      m[MYLOC + y] = D.MYDATA[x];
    }
  }

  antdraw() {
    const m = this.ram;
    let p = (PLR0 & 0xff00) | ((m[YLOC] + 5) & 0xff);
    m[TEMP2] = PLR0 >> 8; m[TEMP1] = p;
    m[p + 11] = 0;
    let index = ((((m[ANTROT] + 1) << 1) & 0xff) - 1) & 0xff;
    if ((m[XLOC] ^ m[YLOC]) & 4) index = (index - 10) & 0xff;
    for (let y = 10; y >= 1; y--) { m[p + y] = D.ANTPIC[index]; index = (index - 1) & 0xff; }
    m[p] = 0;
    this.hpos[0] = m[XLOC];
  }

  // ---- screen addressing -----------------------------------------------------------------

  scrncal(x, y) {
    const m = this.ram;
    let hi = (y >> 5) & 1;                        // only the last carry of the three shifts survives
    let t = (y << 3) & 0xff;
    m[TEMP1] = t;
    for (let i = 0; i < 2; i++) { hi = ((hi << 1) | (t >> 7)) & 0xff; t = (t << 1) & 0xff; }
    let sum = t + m[TEMP1];
    m[TEMP1] = sum;
    if (sum > 0xff) hi = (hi + 1) & 0xff;
    sum = x + m[NEWSCRN];
    sum = (sum & 0xff) + m[TEMP1] + (sum >> 8);
    m[SCRN] = sum;
    m[SCRN + 1] = hi + m[NEWSCRN + 1] + (sum >> 8);
    return m[SCRN] | (m[SCRN + 1] << 8);
  }
  plot(x, y, tile) { this.ram[TEMP3] = tile; const at = this.scrncal(x, y); this.ram[at] = tile; }
  find(x, y) { this.ram[TEMP4] = y; return this.ram[this.scrncal(x, y)] ?? 0; }

  // ---- the ant (DSPANT) ------------------------------------------------------------------

  // returns the extra processor time of the step, if one was taken
  antmove() {
    const m = this.ram;
    m[ANTOVER]++;
    if (m[ANTOVER] !== m[ANTSPEED]) return 0;
    if (m[XLOC] === 0xc4 && m[YLOC] === 0xb8) this.cubedrop();
    m[ANTOVER] = 0;
    m[TEMP1] = m[XLOC] & 3;
    if (((m[YLOC] & 7) | m[TEMP1]) !== 0) { this.amchange(); return COST.antStep; }
    m[STEMP] = this.read(A.STICK + m[PTURN]);     // AMSCAN
    if (m[DEMOFLAG]) { m[RECORD]++; m[STEMP] = D.DEMDAT[m[RECORD]] ?? 0; }
    let bit = 1, dir = 3;
    while (bit & m[STEMP]) {                      // AMLOOP: a clear bit is a pushed direction
      bit = (bit << 1) & 0xff; dir--;
      if (dir < 0) { m[XVEC] = m[YVEC] = 0; return 0; }
    }
    m[ANTX] = dir;                                // AMDONE: 0 right, 1 left, 2 down, 3 up
    m[AMYSAVE] = m[ANTROT];
    m[ANTROT] = D.ROTABLE[dir];
    m[XVEC] = D.TABXVEC[dir]; m[YVEC] = D.TABYVEC[dir];
    m[AMOFF] = D.OFFSET[dir];
    if (dir === 1) {
      if (!m[AMFLAG]) { m[AMFLAG] = 1; m[XLOC] += 4; }
    } else {
      if (dir !== 0 && m[AMFLAG]) m[XLOC] -= 4;
      if (dir === 0 || m[AMFLAG] !== 0) m[AMFLAG] = 0;
    }
    this.amlook();
    return COST.antStep;
  }

  amlook() {
    const m = this.ram;
    this.amsub(m[XLOC], m[YLOC], m[ANTX]);
    let tile = this.find((m[XSCRN] + m[XVEC]) & 0xff, (m[YSCRN] + m[YVEC]) & 0xff);
    for (;;) {                                    // AMACONT
      if (tile === 0x40) { m[ANTSPEED] = 3; break; }
      if (tile === 0x41 || tile === 0x46 || tile === 0x47) {    // earth: dig
        m[ANTSPEED] = 5;
        if (!m[DEMOFLAG]) { m[TEMP1] = 2; m[TEMP2] = 0; this.scoreadd(); m[DTVOL] = 5; }
        break;
      }
      if (tile === 0x4f) break;                                  // an egg
      if (tile === 0x43) {                                       // what holds a rock
        m[ROCKTIME] = 0x80;
        m[ROCKX] = m[XSCRN] + m[XVEC];
        m[ROCKY] = m[YSCRN] + m[YVEC];
        m[ROCKY]--;
        break;
      }
      if (tile === 0x45) {                                       // the surface opens only up and down
        if (((m[ANTX] - 2) & 0x80) !== 0) return this.nomove();
        tile = 0x41;
        continue;
      }
      if (tile === 0x5d || tile === 0x48 || tile === 0x49) this.cubedrop();
      return this.nomove();
    }
    this.amchange();
  }

  nomove() {
    const m = this.ram;
    m[XVEC] = m[YVEC] = 0;
    m[ANTROT] = m[AMYSAVE];
  }

  amchange() {
    const m = this.ram;
    const dir = m[ANTX];
    let a, carry = 0, y;
    if (m[XVEC]) {
      let sum = m[XVEC] + m[XLOC];
      m[XLOC] = sum; carry = sum >> 8;
      sum = (sum & 0xff) + m[AMOFF] + carry;      // ADC without CLC, as in the original
      a = sum & 0xff; carry = sum >> 8;
    } else a = m[XLOC];
    m[TEMP1] = a;
    if (m[YVEC]) {
      let sum = m[YVEC] + m[YLOC];
      m[YLOC] = sum; carry = sum >> 8;
      y = (((sum & 0xff) + m[AMOFF] + carry) & 0xff);
    } else y = m[YLOC];
    this.amsub(m[TEMP1], y, dir);
    this.antdraw();
    this.plot(m[XSCRN], m[YSCRN], 0x40);
  }

  amsub(x, y, dir) {
    const m = this.ram;
    m[XSCRN] = (x >> 2) - 0x0b;
    if (dir === 1) m[XSCRN]--;
    m[YSCRN] = (y >> 3) - 5;
  }

  // ---- the sugar -------------------------------------------------------------------------

  cubescan() {
    const m = this.ram;
    if (!m[CBFLAG]) {
      if (this.read(A.M0PL + m[CUBE + m[PTURN]]) & 1) {
        m[CBFLAG] = 1; m[TINKTIME] = 75; this.poke(0, 20);
      }
    }
    this.hitclr();
  }

  cubemove() {
    const m = this.ram;
    if (!m[CBFLAG]) return;
    if (((m[XVEC] + m[YVEC]) & 0xff) === 0) return;
    let turn = m[PTURN];
    let mask = 3;
    for (let n = m[CUBE + turn]; n > 0; n--) mask = (mask << 2) & 0xff;
    m[TEMP1] = mask; m[TEMP2] = mask ^ 0xff;
    let slot = (((turn << 2) & 0xff) + m[CUBE + turn]) & 0xff;
    let y = m[MYLOC + slot];
    for (let i = 0; i < 3; i++, y = (y + 1) & 0xff) m[MBASE + y] &= m[TEMP2];   // erase
    const dir = m[ANTX];
    turn = m[PTURN];
    slot = (((turn << 2) & 0xff) + m[CUBE + turn]) & 0xff;
    m[MXLOC + slot] = m[TEMP2] = D.CXTAB[dir] + m[XLOC];
    m[TEMP3] = slot;
    this.hpos[4 + (m[CUBE + turn] & 3)] = m[TEMP2];
    m[MYLOC + slot] = D.CYTAB[dir] + m[YLOC];
    y = m[MYLOC + slot];
    for (let i = 0; i < 3; i++, y = (y + 1) & 0xff) m[MBASE + y] |= m[TEMP1];   // draw
  }

  cubedrop() {
    const m = this.ram;
    if (!m[CBFLAG]) return;
    const x = m[CUBE + m[PTURN]];
    m[ANTX] = 4;
    const keepX = m[XLOC], keepY = m[YLOC];
    m[XVEC] = 1; m[XLOC] = D.CBXDAT[x]; m[YLOC] = D.CBYDAT[x];
    this.cubemove();
    m[XVEC] = 0; m[YLOC] = keepY; m[XLOC] = keepX;
    m[CBFLAG] = 0;
    m[CUBE + m[PTURN]]++;
    if (m[CUBE + m[PTURN]] === 4) throw new Jump(SETDONE);
    m[TINKTIME] = 75; this.poke(0, 20);
  }

  // the four lumps are home: count the bonus into the score and go to the next level
  *setdone() {
    const m = this.ram;
    for (;;) {                                    // SETDONE
      this.env.mark('SETDONE');
      m[VBENABLE] = 0; m[BONENABLE] = 0;
      m[TEMP4] = m[ROUND + m[PTURN]] + 1;
      let done = false;
      for (;;) {                                  // SELLOOP
        const x = m[PTURN];
        const [lo, c] = sbcBcd(m[BONUS + x], 0x07, 1);
        m[BONUS + x] = lo;
        m[BONUS + 2 + x] = sbcBcd(m[BONUS + 2 + x], 0, c)[0];
        m[TEMP1] = 7; m[TEMP2] = 0;
        this.scoreadd();
        this.poke(0, 0x10); this.poke(1, 0xa8);
        this.bonusup();
        yield 2300;
        if (!m[BONUS + 2 + m[PTURN]] && m[BONUS + m[PTURN]] < 7) { done = true; break; }
        m[TEMP4]--;
        if (!m[TEMP4]) break;
      }
      if (done) break;
      yield* this.wait3(2);
      this.poke(1, 0xa2);
      yield* this.wait3(2);
    }
    this.poke(1, 0xa0);                            // SELEXIT
    let x = m[PTURN];
    m[TEMP1] = m[BONUS + x]; m[TEMP2] = 0;
    this.scoreadd();
    this.boarddraw();
    x = m[PTURN];
    m[ROUND + x]++;
    if (m[ROUND + x] >= 34) m[ROUND + x] = 34;
    let next = (m[ROUND + x] + 1) & 0xff;
    if (((next - 10) & 0x80) === 0) next = 9;
    x = m[PTURN];
    m[BONUS + 2 + x] = next << 4;
    m[BONUS + x] = 0;
    m[ANTS + x]++;
    m[VBENABLE]++;
    throw new Jump(NEXTANT);
  }

  *wait3(frames) {
    const m = this.ram;
    m[A.TIMER3] = frames; m[A.TIMER3 + 1] = 0; m[A.TIMER3FLAG] = frames;
    while (m[A.TIMER3FLAG]) { this.env.waiting(); yield WAIT; }
  }

  // AUXDELAY
  *auxdelay() { yield 38500; }

  // ---- death, score, bonus ---------------------------------------------------------------

  *death() {
    const m = this.ram;
    if (this.read(A.P0PL)) yield* this.antdead();
    const x = m[PTURN];
    if ((m[BONUS + x] + m[BONUS + 2 + x]) & 0xff) return;
    m[BONUS + 2 + x] = 5; m[BONUS + x] = 0;
    yield* this.antdead();
  }

  // ANTDEAD: never comes back
  *antdead() {
    const m = this.ram;
    this.env.mark('ANTDEAD');
    m[BONENABLE] = 0;
    this.poke(3, 0xa0);
    for (let x = 4; x >= 0; x--) {
      for (let y = 7; y >= 0; y--) {
        this.poke(0, y + 0x10);
        this.poke(1, y | 0xc0);
        m[A.COLORS] = (y << 1) | 0x40;
        yield 83200;
      }
    }
    this.poke(1, 0);
    if (m[DEMOFLAG]) return yield* this.gameover();
    m[ANTS + m[PTURN]]--;
    if (!m[ANTS + m[PTURN]]) return yield* this.gameover();
    if (m[CBFLAG]) {                               // put the sugar it carried back
      const x = m[CUBE + m[PTURN]];
      m[ANTX] = 4; m[XVEC] = 4;
      m[XLOC] = D.MXDATA[x]; m[YLOC] = D.MYDATA[x];
      this.cubemove();
    }
    if (m[0x06ee]) this.plot(m[ROCKX], m[ROCKY], 0x40);
    if (m[ROCKTIME]) this.plot(m[ROCKX], m[ROCKY], 0x41);
    if (m[EGGTIME]) this.plot(m[EGGX], m[EGGY], 0x40);
    if (m[A.PLAYER]) {
      m[PTURN] ^= 1;
      if (!m[ANTS + m[PTURN]]) { m[PTURN] ^= 1; throw new Jump(NEXTANT); }
      yield* this.okycont();
    }
    throw new Jump(NEXTANT);
  }

  *okycont() {
    yield* this.plrprint();
    this.ram[NEWSCRN + 1] = this.ram[PTURN] ? 0x18 : 0x1c;
  }

  *gameover() {
    const m = this.ram;
    this.env.mark('GAMEOVER');
    m[A.TIMER2] = 0; m[BONENABLE] = 1;
    let x = m[PTURN];
    const better = (a, b) => (a === b ? 0 : a > b ? 1 : -1);
    let order = better(m[SCORE1 + 4 + x], m[A.HSCORE + 2]) || better(m[SCORE1 + 2 + x], m[A.HSCORE + 1]) || better(m[SCORE1 + x], m[A.HSCORE]);
    if (order >= 0) {
      for (let i = 5; i >= 0; i--) m[0x061b + i] = m[0x0614 + i];
      x = m[PTURN];
      m[A.HSCORE + 2] = m[SCORE1 + 4 + x]; m[A.HSCORE + 1] = m[SCORE1 + 2 + x]; m[A.HSCORE] = m[SCORE1 + x];
    }
    this.hpos.fill(0);                              // GOAWAY
    m[A.DLBASE] = 0x30; m[A.DLBASE + 1] = 0xac;
    for (let i = 8; i >= 0; i--) m[0x0669 + i] = D.GAMDAT[i] + 0x20;
    yield* this.wait3(180);
    if (!m[DEMOFLAG] && m[A.PLAYER]) {
      m[PTURN] ^= 1;
      if (m[ANTS + m[PTURN]]) { yield* this.okycont(); throw new Jump(NEXTANT); }
    }
    throw new Jump(TITLE);
  }

  *plrprint() {
    const m = this.ram;
    for (let x = 8; x >= 0; x--) { this.hpos[x & 7] = 0; m[0x0669 + x] = 0; }
    this.supdate();
    this.bonusup();
    let y = m[PTURN] ? 0x13 : 9;
    m[A.DLBASE] = 0x30; m[A.DLBASE + 1] = 0xac;
    for (let x = 9; x >= 0; x--, y--) m[0x0655 + x] = D.PLRDAT[y];
    yield* this.wait3(180);
  }

  scoreadd() {
    const m = this.ram;
    const x = m[PTURN];
    let [v, c] = adcBcd(m[SCORE1 + x], m[TEMP1], 0);
    m[SCORE1 + x] = v;
    [v, c] = adcBcd(m[SCORE1 + 2 + x], m[TEMP2], c);
    m[SCORE1 + 2 + x] = v;
    if (c) m[SCORE1 + 4 + x] = adcBcd(m[SCORE1 + 4 + x], 1, 0)[0];
    this.supdate();
  }

  supdate() {
    const m = this.ram;
    let y = m[PTURN];
    for (let x = 5; x >= 0; y += 2) {
      m[0x0614 + x--] = (m[SCORE1 + y] & 15) + 0x50;
      m[0x0614 + x--] = (m[SCORE1 + y] >> 4) + 0x50;
    }
  }

  bonusup() {
    const m = this.ram;
    let y = m[PTURN] ? 1 : 0;
    for (let x = 3; x >= 0; y += 2) {
      m[0x0623 + x--] = (m[BONUS + y] & 15) + 0x50;
      m[0x0623 + x--] = (m[BONUS + y] >> 4) + 0x50;
    }
  }

  // BONUSER, on system timer 2: once a second the bonus loses five
  bonuser() {
    const m = this.ram;
    if (m[BONENABLE]) {
      const x = m[PTURN];
      const [lo, c] = sbcBcd(m[BONUS + x], 0x05, 1);
      m[BONUS + x] = lo;
      m[BONUS + 2 + x] = sbcBcd(m[BONUS + 2 + x], 0, c)[0];
      this.bonusup();
    }
    m[A.TIMER2] = 60; m[A.TIMER2 + 1] = 0;
  }

  // ---- console ---------------------------------------------------------------------------

  *scheck() {
    if (!(this.read(A.CONSOL) & 1)) return yield* this.restart();
    if (!(this.read(A.CONSOL) & 2)) throw new Jump(TITLE);
    if (!this.ram[DEMOFLAG]) return;
    if (!this.read(A.STRIG)) yield* this.restart();
  }

  *restart() {
    yield this.mndelay();
    this.ram[DEMOFLAG] = 0;
    this.poke(7, 0xa2);
    throw new Jump(BEGIN);
  }

  // ---- sounds ----------------------------------------------------------------------------

  tinker() {
    const m = this.ram;
    if (!m[TINKTIME]) return;
    m[TINKTIME] -= 15;
    this.poke(1, ((m[TINKTIME] >> 3) << 1) | 0xa0);
  }

  noise() {
    const m = this.ram;
    if (!m[DTVOL]) return;
    m[DTVOL]--;
    this.poke(3, 0xa0 | m[DTVOL]);
    this.poke(2, 0x30);
  }

  // ---- anteaters (BL2ANT) ----------------------------------------------------------------

  eatdraw(x) {
    const m = this.ram;
    m[AMXSAVE] = x;
    const p = (D.EDTABLE[x] << 8) | ((m[EYLOC + x] + 6) & 0xff);
    m[TEMP2] = D.EDTABLE[x]; m[TEMP1] = p;
    m[p + 11] = 0;
    let index = ((((m[EATROT + x] + 1) << 1) & 0xff) - 1) & 0xff;
    if ((m[EXLOC + x] ^ m[EYLOC + x]) & 4) index = (index - 10) & 0xff;
    for (let y = 10; y >= 1; y--) { m[p + y] = D.EATPIC[index] ?? 0; index = (index - 1) & 0xff; }
    m[p] = 0;
    this.hpos[1 + x] = m[EXLOC + x];
  }

  eatmove() {
    const m = this.ram;
    m[EATOVER]++;
    if (m[EATOVER] !== 4) return 0;
    m[EATOVER] = 0;
    let cost = COST.eaterTick;
    for (let x = 2; x >= 0; x--) {
      if (!m[EMODE + x]) continue;
      cost += COST.eater;
      if ((m[EXLOC + x] & 3) || (m[EYLOC + x] & 7)) { this.emchange(x); continue; }
      const mode = m[EMODE + x];
      if (mode === 1) { if (this.topmove(x)) return cost; }
      else if (mode === 2) this.leftie(x);
      else if (mode === 3) this.wander(x);
      else return cost;
      if (this.frozen) return cost;
    }
    return cost;
  }

  emchange(x) {
    const m = this.ram;
    m[EXLOC + x] += m[EXVEC + x];
    m[EYLOC + x] += m[EYVEC + x];
    if (m[EYLOC + x] === TOP && m[EMODE + x] !== 1) {      // back up on the surface
      m[EMODE + x] = 1; m[EATROT + x] = 9;
      if (this.read(A.RANDOM) & 1) { m[EXVEC + x] = 0xff; m[ETEMP + x] = 0; }
      else { m[EATROT + x] = 0x1d; m[EXVEC + x] = 1; m[ETEMP + x] = 1; m[EXLOC + x]++; }
      m[EYVEC + x] = 0;
    }
    this.eatdraw(x);
  }

  emcon(x) {
    const m = this.ram;
    m[EXSCRN] = (m[EXLOC + x] >> 2) - 0x0b;
    if (m[EATROT + x] === 9) m[EXSCRN]--;
    m[EYSCRN] = (m[EYLOC + x] >> 3) - 5;
  }

  // patrol of the surface; true when it went down a hole, which ends EATMOVE for this pass
  topmove(x) {
    const m = this.ram;
    if (m[YLOC] === TOP) {                                  // TMSPEC: the ant is up here
      m[EXVEC + x] = 1; m[EYVEC + x] = 0; m[EATROT + x] = 0x1d;
      if (m[XLOC] < m[EXLOC + x]) { m[EXVEC + x] = 0xff; m[EATROT + x] = 9; }
      this.emchange(x);
      return false;
    }
    if (m[EXLOC + x] < 0x40 || m[EXLOC + x] >= 0xc8) {     // TM1: turn round
      m[ETEMP + x] ^= 1;
      const y = m[ETEMP + x];
      m[EXVEC + x] = D.TMXVEC[y] ?? 0; m[EYVEC + x] = 0; m[EATROT + x] = D.TMROT[y] ?? 0;
    }
    m[AMXSAVE] = x;
    this.emcon(x);
    if (this.find(m[EXSCRN], (m[EYSCRN] + 1) & 0xff) !== 0x40) { this.emchange(x); return false; }
    this.doom(x);
    return true;
  }

  doom(x) {
    const m = this.ram;
    m[EMODE + x] = 2;
    if (m[EATROT + x] === 9) m[EXLOC + x] -= 4;
    const n = x + 1, round = m[ROUND + m[PTURN]];
    const none = n === 3 || (n === 2 && round === 1) || (n === 1 && round === 0);
    if (!none && !m[EMODE + n]) {                           // wake the next one
      m[EMODE + n] = 1; m[EYLOC + n] = TOP; m[EXLOC + n] = 0xc0;
      m[EXVEC + n] = 1; m[ETEMP + n] = 1; m[EATROT + n] = 0x1d;
    }
    m[ETEMP + x] = 0;
    m[EATROT + x] = D.LFROT[0];
    m[EXVEC + x] = 0;
    m[EYVEC + x] = D.LFYDAT[0];
    m[EYLOC + x] += D.LFYDAT[0];
    this.eatdraw(x);
  }

  lfsub(x, y) {
    const m = this.ram;
    m[AMYSAVE] = y; m[AMXSAVE] = x;
    return this.find((D.LFXDAT[y] + m[EXSCRN]) & 0xff, (D.LFYDAT[y] + m[EYSCRN]) & 0xff);
  }

  // chase: try one axis towards the ant, then the other
  leftie(x) {
    const m = this.ram;
    this.emcon(x);
    m[0x06ff] = this.read(A.RANDOM) & 1;
    let horizontalFirst = m[0x06ff] !== 0;
    for (;;) {
      if (!horizontalFirst) {                                // BACKTOME: up or down
        if (m[EYLOC + x] !== m[YLOC]) {
          const y = m[EYLOC + x] < m[YLOC] ? 0 : 2;
          if (this.lfsub(x, y) === 0x40) return this.lfend(x, y);
        }
        if (m[0x06ff]) break;
      }
      horizontalFirst = false;
      if (m[EXLOC + x] !== m[XLOC]) {                        // MEFIRST: left or right
        const y = m[EXLOC + x] < m[XLOC] ? 1 : 3;
        if (this.lfsub(x, y) === 0x40) return this.lfend(x, y);
      }
      if (!m[0x06ff]) break;
    }
    this.lfb5(x);
  }

  lfb5(x) {
    const m = this.ram;
    m[EMODE + x] = 3; m[EXVEC + x] = 0; m[EYVEC + x] = 0;
    this.wander(x);
  }

  lfend(x, y) {
    const m = this.ram;
    if (m[EMODE + x] !== 3) {
      m[TEMP1] = (m[ETEMP + x] + 2) & 3;                     // the way it came
      if (y === m[TEMP1] && !(this.read(A.RANDOM) & 3)) return this.lfb5(x);
    }
    if (m[ETEMP + x] === 3) { if (y !== 3) m[EXLOC + x] -= 4; }
    else if (y === 3) m[EXLOC + x]++;
    m[ETEMP + x] = y;
    m[EXVEC + x] = D.LFXDAT[y]; m[EYVEC + x] = D.LFYDAT[y]; m[EATROT + x] = D.LFROT[y];
    this.emchange(x);
  }

  // true when the anteater is walled in on all four sides: the original then loops for ever
  wander(x) {
    const m = this.ram;
    this.emcon(x);
    for (;;) {
      let y = (m[ETEMP + x] + 1) & 3;
      m[TEMP2] = y;
      if (this.lfsub(x, y) === 0x40 && !(this.read(A.RANDOM) & 3)) return this.wanwin(x, y);
      y = (m[ETEMP + x] - 1) & 3;
      m[TEMP3] = y;
      if (this.lfsub(x, y) === 0x40 && !(this.read(A.RANDOM) & 3)) return this.wanwin(x, y);
      for (const way of [m[ETEMP + x], m[TEMP3], m[TEMP2], (m[ETEMP + x] + 2) & 3]) {
        if (this.lfsub(x, way) === 0x40) return this.wanwin(x, way);
      }
      this.frozen = true;
      return true;
    }
  }

  wanwin(x, y) {
    if (!(this.read(A.RANDOM) & 0x1f)) this.ram[EMODE + x] = 2;
    this.lfend(x, y);
    return false;
  }

  // ---- rocks and eggs (BL3ANT) -----------------------------------------------------------

  *rocker() {
    const m = this.ram;
    if (!m[ROCKTIME]) return;
    m[ROCKTIME]--;
    if (!m[ROCKTIME]) return yield* this.rfall();
    if (m[ROCKTIME] >= 0x70) return;
    this.plot(m[ROCKX], m[ROCKY], m[ROCKTIME] & 8 ? 0xdc : 0xc2);
  }

  *rfall() {
    const m = this.ram;
    this.env.mark('RFALL');
    this.hitclr();
    this.poke(3, 0xa0);
    m[0x06ee] = 0x41;
    while (this.find(m[ROCKX], (m[ROCKY] + 1) & 0xff) === 0x40) {
      m[ROCKY]++;
      this.plot(m[ROCKX], m[ROCKY], 0xda);
      this.plot(m[ROCKX], (m[ROCKY] - 1) & 0xff, m[0x06ee]);
      m[0x06ee] = 0x40;
      yield* this.auxdelay();
      yield* this.auxdelay();
      m[0x06f0] = 8;
      yield* this.edeath();
    }
    this.plot(m[ROCKX], m[ROCKY], 0xdb);
    yield* this.auxdelay();
    yield* this.auxdelay();
    this.plot(m[ROCKX], m[ROCKY], 0x40);
    m[0x06ee] = 0;
  }

  // who is under the rock or in the blast; $06F0 holds the playfield colour to test
  *edeath() {
    const m = this.ram;
    for (let x = 2; x >= 0; x--) {
      if (m[0x06f0] === 8 && m[EYLOC + x] < 0x48) continue;
      if (this.read(0xd005 + x) & m[0x06f0]) yield* this.dedeat(x);
    }
    if (this.read(A.P0PF) & m[0x06f0]) yield* this.antdead();
    this.hitclr();
  }

  *dedeat(x) {
    const m = this.ram;
    this.env.mark('DEDEAT');
    m[TEMP3] = x;
    this.poke(3, 0xa0);
    m[TEMP2] = 0x40; m[TEMP1] = 0x0f;
    do {                                                     // DEDSLOOP
      do {
        this.poke(1, 0xa0 | m[TEMP1]);
        this.poke(0, m[TEMP2]);
        yield 1500;
        m[TEMP2]--;
      } while (m[TEMP2] !== 10);
      m[TEMP2] = 40;
      m[A.COLORS + 1 + m[TEMP3]] = m[TEMP1];
      m[TEMP1]--;
    } while (!(m[TEMP1] & 0x80));
    m[EMODE + x] = 1;
    this.hpos[1 + x] = 1;
    m[A.COLORS + 1 + x] = D.COLTAB[1 + x];
    m[TEMP4] = D.EDTABLE[x];
    m[TEMP3] = m[EYLOC + x] + 6;
    for (let y = 11; y >= 0; y--) m[(m[TEMP4] << 8 | m[TEMP3]) + y] = 0;
    m[EYLOC + x] = TOP; m[EXLOC + x] = 0xb0; m[EXVEC + x] = 0xff; m[EYVEC + x] = 0; m[ETEMP + x] = 0;
    m[EATROT + x] = 9;
    if (!m[DEMOFLAG]) { m[TEMP4] = x; m[TEMP1] = 0; m[TEMP2] = 2; this.scoreadd(); }
    this.supdate();
  }

  *egger(cost) {
    const m = this.ram;
    if (m[EATOVER] === 2) {                                  // the egg in the stores blinks
      m[EGGFLAG] ^= 1;
      let x = ((m[EGGFLAG] << 2) + 3) & 0xff;
      for (let y = 3; y >= 0; y--, x--) m[FONT + 0x7a + y] = D.EGDAT[x] ?? 0;
      cost += COST.eggFlash;
    }
    if (m[EGGTIME]) {
      m[EGGTIME]--;
      if (!m[EGGTIME]) { yield* this.egsplosion(); return cost; }
      this.plot(m[EGGX], m[EGGY], 0x4f);
      return cost;
    }
    if (m[DEMOFLAG]) { if (!((D.DEMDAT[m[RECORD]] ?? 0) & 0x80)) return cost; }
    else if (this.read(A.STRIG + m[PTURN])) return cost;
    if (!m[EGGS]) return cost;
    m[EGGS]--;
    this.egupdate();
    m[EGGTIME] = 0xc0; m[EGGX] = m[XSCRN]; m[EGGY] = m[YSCRN];
    return cost;
  }

  egupdate() {
    const m = this.ram;
    let y = m[EGGS], tile = 0x4f;
    for (let x = 4; x >= 0; x--) {
      y = (y - 1) & 0xff;
      if (y & 0x80) tile = 0x40;
      m[SCBASE + 0x368 + x] = m[SC2BASE + 0x368 + x] = tile;
    }
  }

  *egsplosion() {
    const m = this.ram;
    this.env.mark('EGSPLOSION');
    this.hitclr();
    this.plot(m[EGGX], m[EGGY], 0x50);
    this.poke(0, 0x40); this.poke(1, 0x0f);
    yield* this.auxdelay();
    this.poke(1, 0x0f);
    yield* this.auxdelay();
    m[EGGX]--; m[EGGY]--;
    const around = (act) => {
      m[0x06e0] = 2; m[0x06e2] = 8;
      do {
        m[0x06e1] = 2;
        do {
          act((m[EGGX] + m[0x06e1]) & 0xff, (m[EGGY] + m[0x06e0]) & 0xff, m[0x06e2]);
          m[0x06e2]--; m[0x06e1]--;
        } while (!(m[0x06e1] & 0x80));
        m[0x06e0]--;
      } while (!(m[0x06e0] & 0x80));
    };
    around((x, y, i) => { m[0x06f0 + i] = this.find(x, y); this.plot(x, y, 0x51 + i); });   // save and burst
    this.poke(1, 0x8a);
    yield* this.auxdelay();
    yield* this.auxdelay();
    around((x, y, i) => { m[TEMP1] = m[0x06f0 + i]; this.plot(x, y, m[TEMP1]); });           // restore
    this.poke(1, 7);
    yield* this.auxdelay();
    this.poke(1, 3);
    yield* this.auxdelay();
    this.poke(1, 0);
    m[EGGX]++; m[EGGY]++;
    this.plot(m[EGGX], m[EGGY], 0x40);
    m[0x06f0] = 4;
    yield* this.edeath();
  }

  // ---- music (TITLE), run by the vertical blank -------------------------------------------

  vbirout() {
    const m = this.ram;
    if (!m[VBENABLE]) { this.env.music(6, 0); return; }
    m[A.VBIDEL]--;
    if (m[A.VBIDEL]) return;
    for (;;) {                                               // VBEGIN
      m[A.VBIPL]++;
      if (!m[A.VBIPL]) m[A.VBIPL + 1]++;
      const note = D.NOTES[(m[A.VBIPL] | m[A.VBIPL + 1] << 8) - D.NOTES_ADDRESS] ?? 0;
      if (note === 0xff) {
        m[A.VBIPL] = D.NOTES_ADDRESS & 0xff; m[A.VBIPL + 1] = D.NOTES_ADDRESS >> 8;
        m[A.VBIDEL] = 3;
        return;
      }
      if (note === 1 || note === 2) { m[A.VBRYTH] = note - 1; continue; }
      m[A.VBIDEL] = 7;
      if (m[A.VBRYTH]) m[A.VBIDEL] <<= 1;
      this.env.music(6, note);
      return;
    }
  }
}
