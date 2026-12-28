// SPDX-License-Identifier: GPL-3.0-only
// Bird Strike, (c) Andrew Frigaard 1984, published by Firebird Software for the BBC Micro; source released by its author under the
// GNU GPL v3 in 2021. This file is a transcription of the released program into JavaScript, routine by routine (specs/port-map.md).
//
// The port keeps the original's memory: variables, lists, sprites and the screen sit at the same addresses in a 64 KiB array, and
// each routine changes them in the same order as the 6502 did. That is what lets test/oracle.test.mjs compare the two byte by byte.
// Comments of the form &1234 give the address of the routine or variable in the original.
//
// One change of behaviour, marked FIX below: the number of bomb slots stops at 11.
import { CHUNKS } from './data.js';
import { Vdu } from './vdu.js';

// zero page
const NO = 0x70; const BFG = 0x71; const PFLG = 0x72; const BOFG = 0x73; const MOD = 0x74; const PLS = 0x75; const EXP = 0x77;
const POS = 0x78; const PSTA = 0x7a; const YO = 0x7b; const PY = 0x7c; const RA1 = 0x7d; const SD = 0x80; const SF = 0x82;
const ST = 0x84; const GUNP = 0x86; const PLF = 0x88; const BULST = 0x8a; const BOST = 0x8c; const CNT = 0x8e;
// the rest of the variables
const PICN = 0x02fc; // pigeons seen: the released game counts here ...
const OLD_PICN = 0x1d54; // ... and still clears the old address, so the count carries over from game to game
const TM = 0x1a08; // +1 bomb slot bytes, +2 delay counter, +3 and +4 where the stave reward draws
const GEX = 0x1d55; // +1 spare lives, +2 where the next life icon goes
const NOT = 0x1d59; // where the next note goes on the stave
const KILLS = 0x1d5b;
const FC = 0x1d5c; // level
const NL = 0x2382; // note lists
const TL = 0x23b2; // tune lists
const BULLETS = 0x2d0a; const PLANES = 0x2d13; const BOMBS = 0x2d47; const CLOUDS = 0x2d5f; const BIS = 0x2d68;
const XG = 0x2d70; const INB = 0x2d71; const BUF = 0x2d72; const BOF = 0x2d74; const SC = 0x2d76; const DE = 0x2d79;
const TI = 0x2d7a; const BA = 0x2d7c;
// bytes of the code that the original rewrites while it runs, kept where they were
const TOG = 0x149b; const FP0 = 0x14ad; const EXG3 = 0x151a; const SOUN = 0x1468; const BSOU = 0x15b7; const HS = 0x15c5;
const STM_LO = 0x17a0; const STM_HI = 0x17ac; const WRS = 0x18f5; const PG_HIGH = 0x240f; const PG_BASE = 0x246c; const PG_EDGE = 0x252f;
const LOWER = 0x266f; const UPPER = 0x2672; const MOVE_GUN = 0x286e; const GUN_SRC = 0x28d6; const NEW_BULLET = 0x295e;
const NEW_PLANE = 0x29f7; const PLANE_LENGTH = 0x2c1e; const NEW_BOMB = 0x2c45; const DIVISOR = 0x2d03;
const VECTOR = 0x20c;
export const MUTED = 0x1461; // the OSWORD vector points here while the sound is off

/** Negative INKEY codes of the keys the game scans. */
export const KEY = { right: 0xbd, left: 0x9e, fire: 0xb6, quiet: 0xef, sound: 0xae, rest: 0xcc, start: 0x9d };

/** The bomb list has room for 11 slots of two bytes before the next table. */
export const MAX_BOMB_BYTES = 22;

export function initialMemory() {
  const mem = new Uint8Array(65536);
  for (const [at, data] of CHUNKS) mem.set(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), at);
  mem[VECTOR] = 0xeb;
  mem[VECTOR + 1] = 0xe7;
  return mem;
}

/** The test of CMP/CPX/CPY followed by BMI: bit 7 of the 8-bit difference. */
const minus = (value, than) => ((value - than) & 0x80) !== 0;

/** 6502 decimal-mode ADC: [result, carry]. */
export function bcdAdd(a, v, carry) {
  let lo = (a & 15) + (v & 15) + carry;
  let hi = (a >> 4) + (v >> 4);
  if (lo > 9) { lo += 6; hi++; }
  if (hi > 9) hi += 6;
  return [((hi << 4) | (lo & 15)) & 0xff, hi > 15 ? 1 : 0];
}

/**
 * OSWORD 0, the line the player types: the parameter block at &15C0 names the buffer, the length and the range of characters.
 * `nextKey` returns the next typed character, or null while there is none.
 */
export function* readLine(mem, out, nextKey) {
  const buffer = mem[0x15c0] | (mem[0x15c1] << 8);
  const [max, low, high] = [mem[0x15c2], mem[0x15c3], mem[0x15c4]];
  let length = 0;
  for (;;) {
    const c = nextKey();
    if (c === null) { yield 'name'; continue; }
    if (c === 13) break;
    if (c === 127) {
      if (length > 0) { length--; out(127); }
    } else if (c >= low && c <= high && length < max) {
      mem[buffer + length++] = c;
      out(c);
    }
  }
  mem[buffer + length] = 13;
  out(10);
  out(13);
}

/**
 * The host supplies what the BBC Micro's operating system did besides drawing:
 *   keyDown(code)   is the key held (negative INKEY code)
 *   readKey()       next character from the keyboard buffer, or null          (used by the pause on R)
 *   flushKeys()     empty that buffer
 *   lineKey()       next character typed at the high score prompt, or null
 *   sound(block)    SOUND: the 8 bytes of an OSWORD 7 block
 *   envelope(block) ENVELOPE: the 14 bytes of an OSWORD 8 block
 *   soundBusy()     are notes still waiting on channel 1
 *
 * run() is a generator: it stops once for every 20 ms frame ('vsync') and once per turn of each loop that waits for something.
 */
export class Game {
  constructor(host) {
    this.host = host;
    this.m = initialMemory();
    this.vdu = new Vdu(this.m);
  }

  // ------------------------------------------------------------------ memory and the operating system

  wr(at, value) {
    const a = at & 0xffff;
    if (a < 0x8000) this.m[a] = value; // above it is ROM
  }

  xor(at, value) {
    const a = at & 0xffff;
    if (a < 0x8000) this.m[a] ^= value;
  }

  word(at) { return this.m[at] | (this.m[at + 1] << 8); }

  setWord(at, value) {
    this.m[at] = value;
    this.m[at + 1] = value >> 8;
  }

  out(...bytes) { for (const b of bytes) this.vdu.write(b); }

  osasci(c) {
    if (c === 13) this.out(10, 13);
    else this.out(c);
  }

  sound(at) {
    if (this.word(VECTOR) !== MUTED) this.host.sound(this.m.slice(at, at + 8));
  }

  key(code) { return this.host.keyDown(code); }

  defColour(logical, physical) { this.out(19, logical, physical, 0, 0, 0); } // &281D

  // ------------------------------------------------------------------ the program

  /** &1E00 */
  *run() {
    yield* this.space();
    this.m[SOUN] = this.m[VECTOR];
    this.m[SOUN + 1] = this.m[VECTOR + 1];
    for (;;) {
      yield* this.title(); // &1819
      yield* this.startGame(); // &1E6C
      yield* this.play(); // &1E27
      yield* this.gameOver(); // &14AE
    }
  }

  /** &1E27, the main loop. Returns when the last life is lost. */
  *play() {
    for (;;) {
      this.random();
      yield 'vsync';
      this.movePlanes();
      this.newPlane();
      this.moveGun();
      this.moveBullets();
      this.newBullet();
      this.moveBombs();
      this.newBomb();
      this.pigeon();
      if (yield* this.playerHit()) return;
      yield* this.score();
      yield* this.commandKeys();
    }
  }

  /** &1819: MODE 7 title page, high score entry. */
  *title() {
    const m = this.m;
    m[HS] = 0;
    if (m[SC + 2] > m[HS + 2] || (m[SC + 2] === m[HS + 2] && m[SC + 1] >= m[HS + 1])) {
      m[HS + 1] = m[SC + 1];
      m[HS + 2] = m[SC + 2];
      m[HS] = 0xff;
    }
    this.out(22, 7);
    this.writeString(0x15d4);
    this.out(31, 5, 11);
    this.writeBcd(m[HS + 2]);
    this.writeBcd(m[HS + 1]);
    this.osasci(48);
    this.writeString(0x16a0);
    this.writeString(0x16bd);
    this.out(31, 26, 11);
    if (m[HS]) {
      this.host.flushKeys();
      yield* readLine(m, (c) => this.out(c), () => this.host.lineKey());
    } else {
      let y = 0xff;
      let c;
      do {
        y = (y + 1) & 0xff;
        c = m[0x16b4 + y];
        this.osasci(c);
      } while (!minus(c, 32));
    }
    for (let y = 2; y < 13; y++) this.out(m[0x15c8 + y]); // VDU 23: cursor off
    yield* this.delay(100);
    yield* this.space();
  }

  /** &18C3 */
  *space() {
    this.out(26);
    this.writeString(0x175c);
    while (!this.key(KEY.start)) yield 'wait';
  }

  writeString(at) { // &18EB
    this.setWord(WRS, at);
    let y = 0xff;
    let c;
    do {
      y = (y + 1) & 0xff;
      c = this.m[at + y];
      this.osasci(c);
    } while (c !== 0);
  }

  writeBcd(value) { // &18D7
    this.osasci(0x30 + (value >> 4));
    this.osasci(0x30 + (value & 15));
  }

  /** &1E6C */
  *startGame() {
    const m = this.m;
    m[NO] = 5;
    this.defineEnvelopes();
    yield* this.tune(0x49);
    this.out(22, 2);
    for (const at of [EXG3, CNT, FC, OLD_PICN, GEX, SC + 1, SC + 2, PLF]) m[at] = 0;
    m[DE] = 32;
    m[TI] = 3;
    m[TI + 1] = 42;
    m[BFG] = 2;
    this.setWord(BULST, BULLETS);
    this.setWord(BOST, BOMBS);
    this.setWord(PLS, PLANES);
    for (let colour = 15; colour > 7; colour--) this.defColour(colour, 7); // the colours clouds and planes mix into are white
    m[RA1] = 7;
    m[GEX + 1] = 3;
    m[PLF + 1] = 0x2f;
    m[INB] = 0xf0;
    m[TM + 1] = 0;
    yield* this.newLevel();
  }

  defineEnvelopes() { // &2835
    const m = this.m;
    do {
      const at = 0x2d00 + (((m[NO] << 4) + 0x70) & 0xff);
      this.host.envelope(m.slice(at, at + 14));
      m[NO]--;
    } while (m[NO] !== 0);
  }

  /** &1EE3: draw the next screen and set up its planes. */
  *newLevel() {
    const m = this.m;
    m[NL] = this.tuneOfLevel().list;
    m[FC]++;
    if (!minus(m[DE], 15) && m[FC] & 1) {
      m[DE] -= 2;
      m[INB]--;
    }
    // FIX: the original adds two bytes of bomb slots per level without a limit. From level 12 they run past the list and the game
    // crashes in level 22. Here the count stops at 11 slots.
    for (let i = 0; i < 2; i++) m[TM + 1] = Math.min(m[TM + 1] + 1, MAX_BOMB_BYTES);
    this.out(12);
    this.drawClouds();
    this.drawScenery();
    this.drawStave();
    this.drawScore();
    m[KILLS] = 0;
    m[SC] = 0;
    m[BA + 1] = 0;
    for (let y = 0x54; y > 0; y--) m[BULLETS + y] = 0;
    m[BOMBS] = m[TM + 1];
    m[BULLETS] = 6;
    m[PLANES] = 30;
    this.setWord(NOT, 0x3088);
    this.setWord(GEX + 2, 0x3280);
    let x = m[GEX + 1];
    do {
      this.lifeIcon();
      m[GEX + 2] += 0x18;
      x = (x - 1) & 0xff;
    } while (x !== 0);
    this.formPlanes();
    const p = this.word(PLS);
    m[NO] = m[p];
    let y = 0;
    do {
      y += 2;
      m[POS] = m[p + y];
      y++;
      m[POS + 1] = m[p + y];
      this.plotPlane();
      y += 2;
    } while (minus(y, m[NO]));
    this.enableControls();
    yield* this.placeGun();
  }

  /** &1F69: six planes of five bytes each: state, screen address, column, height. */
  formPlanes() {
    const m = this.m;
    m[SD + 1] = 0x3a;
    m[SF] = 0x81;
    let x = 1;
    let y = 8;
    do {
      m[PLANES + x++] = 0x81;
      const low = y + 0x50;
      m[PLANES + x++] = low;
      y = low & 0xff;
      m[SD + 1] += low >> 8;
      m[PLANES + x++] = m[SD + 1];
      m[SF] += 10;
      m[PLANES + x++] = m[SF];
      m[PLANES + x++] = 0xd0;
    } while (minus(x, 31));
  }

  /** &22E2: give back gun, bullets, planes and bombs, and take one life icon away. */
  enableControls() {
    const m = this.m;
    m[MOVE_GUN] = 0x20;
    m[NEW_PLANE] = 0xa5;
    m[NEW_BOMB] = 0xa9;
    m[NEW_BULLET] = 0xa9;
    m[GEX + 2] -= 0x18;
    this.lifeIcon();
  }

  /** &1FC1 */
  *placeGun() {
    this.m[XG] = 32;
    this.setWord(GUNP, 0x7e90);
    this.setWord(GUN_SRC, 0x2358);
    this.plotGun();
    yield* this.tune(0x40);
  }

  // ------------------------------------------------------------------ score and rewards

  addScore(value) {
    const m = this.m;
    const [low, carry] = bcdAdd(m[SC + 1], value, 0);
    m[SC + 1] = low;
    m[SC + 2] = bcdAdd(m[SC + 2], 0, carry)[0];
  }

  /** &1FE0: act on the events of this turn, flagged in sc. */
  *score() {
    const m = this.m;
    if (m[SC] === 0) { this.drawScore(); return; }
    if (m[SC] & 0x02) { // plane destroyed
      this.addScore(0x15);
      this.markKill();
    }
    if (m[SC] & 0x40) { // wing hit
      this.addScore(0x01);
      this.sound(BSOU);
    }
    if (m[SC] & 0x10) { // pigeon down: a note on the stave
      this.addScore(0x0a);
      if (this.addNote()) yield* this.bonus();
    }
    this.extraPlayer();
    if (m[SC] & 0x80) yield* this.nextLevel();
    else m[SC] = 0;
  }

  drawScore() { // &2054
    const m = this.m;
    this.setWord(SD, 0x34b0);
    m[SF + 1] = 0x1c;
    this.plotDigit(m[SC + 2] & 0xf0);
    this.plotDigit((m[SC + 2] & 15) << 4);
    this.plotDigit(m[SC + 1] & 0xf0);
    this.plotDigit((m[SC + 1] & 15) << 4);
    this.plotDigit(0);
  }

  plotDigit(offset) { // &285A
    const m = this.m;
    m[SF] = offset;
    for (let y = 15; y >= 0; y--) this.wr(this.word(SD) + y, m[this.word(SF) + y]);
    m[SD] += 0x10;
  }

  /** &14EB: a life at 5,000 points and one at 10,000. */
  extraPlayer() {
    const m = this.m;
    if (!(m[EXG3] & 1)) {
      if (minus(m[SC + 2], 0x05)) return;
      m[EXG3] |= 1;
      this.extraLife();
    }
    if (m[EXG3] & 2 || minus(m[SC + 2], 0x10)) return;
    m[EXG3] |= 2;
    this.extraLife();
  }

  extraLife() {
    const m = this.m;
    this.lifeIcon();
    m[0x2dfc] = 220;
    this.sound(0x2df8);
    m[GEX + 1]++;
    const low = m[GEX + 2] + 0x18;
    m[GEX + 2] = low;
    if (low > 0xff) m[GEX + 3]++;
  }

  /** &209D */
  *nextLevel() {
    this.m[SC] = 0;
    this.m[PLF] += 0x40; // the next of the four plane shapes
    yield* this.delay(100);
    yield* this.newLevel();
  }

  /** &153E: the stave is complete. */
  *bonus() {
    const m = this.m;
    if ((m[FC] & 3) === 0) {
      yield* this.delay(15);
      yield* this.playAllStaves();
    } else {
      yield* this.tune(this.tuneOfLevel().tune);
    }
    for (let y = 0; y < 11; y++) this.out(m[0x15ac + y]); // "BONUS!"
    for (let y = 75; y > 0; y--) {
      this.addScore(0x02);
      yield* this.delay(2);
      this.sound(0x2de8);
      this.drawScore();
    }
    m[BSOU]++;
    this.sound(BSOU);
    m[BSOU]--;
    m[SC] |= 0x80;
  }

  /** &1778: every fourth level, the four phrases written on four staves and played in turn. */
  *playAllStaves() {
    const m = this.m;
    for (let y = 10; y >= 0; y--) this.out(m[0x180e + y]); // a graphics window over the top, cleared
    m[STM_LO] = 0x80;
    m[STM_HI] = 0;
    m[NO] = 4;
    do { // the graphics origin goes down by 128 for each stave
      this.out(29, 0, 0);
      const low = m[STM_LO] - 0x80;
      m[STM_LO] = low;
      this.out(m[STM_LO]);
      m[STM_HI] -= low < 0 ? 1 : 0;
      this.out(m[STM_HI]);
      this.drawStave();
      m[NO]--;
    } while (m[NO] !== 0);
    m[TM] = m[FC];
    m[FC] = 0;
    m[TM + 4] = 0x26;
    m[TM + 3] = 0x88;
    do {
      m[NOT] = m[TM + 3];
      m[TM + 4] += 0x0a;
      m[NOT + 1] = m[TM + 4];
      m[NL] = this.tuneOfLevel().list;
      m[FC]++;
      while (!this.addNote());
      yield* this.tune(this.tuneOfLevel().tune);
      yield* this.delay(60);
    } while (m[FC] !== 4);
    m[FC] = m[TM];
    this.out(26);
  }

  /** &20B1: the phrase of this level, as offsets into the tune list and the note list. */
  tuneOfLevel() {
    return [{ tune: 0x33, list: 0 }, { tune: 0, list: 13 }, { tune: 17, list: 26 }, { tune: 34, list: 38 }][this.m[FC] & 3];
  }

  /** &20DE: put the next note of the list on the stave; true when it was the last one. */
  addNote() {
    const m = this.m;
    m[NL]++;
    const y = m[NL];
    m[NO] = m[NL + y];
    const height = m[NO] & 0x0e;
    let low = height + m[NOT];
    let high = m[NOT + 1];
    if (minus(height, 8)) {
      high += low >> 8;
    } else {
      low = (low & 0xff) + 0x78 + (low >> 8);
      high += 2 + (low >> 8);
    }
    m[SD] = low;
    m[SD + 1] = high;
    m[SF + 1] = 0x23;
    if (m[NO] & 0x80) m[SF] = 0; // &213E: which note shape
    else if (m[NO] & 0x40) m[SF] = 0x10;
    else if (m[NO] & 0x20) m[SF] = 0x20;
    else if (m[NO] & 0x10) m[SF] = 0x30;
    else if (m[NO] & 0x01) m[SF] = 0x40;
    this.setWord(NOT, this.word(NOT) + 0x20);
    this.plotNoteHalf();
    this.setWord(SD, this.word(SD) + 8);
    this.setWord(SF, this.word(SF) + 8);
    this.plotNoteHalf();
    return m[NL + ((y + 1) & 0xff)] === 0;
  }

  plotNoteHalf() { // &2172: OR, so the colours stay true over the stave
    const m = this.m;
    const sd = this.word(SD);
    const st = (sd + 0x278) & 0xffff;
    this.setWord(ST, st);
    const mod = (sd & 7) ^ 7;
    m[MOD] = mod;
    const sf = this.word(SF);
    let y = 7;
    if (minus(mod, 7)) {
      do {
        this.wr(st + y, m[sf + y] | m[(st + y) & 0xffff]);
        y--;
      } while (y !== mod);
    }
    for (; y >= 0; y--) this.wr(sd + y, m[sf + y] | m[(sd + y) & 0xffff]);
  }

  /** &258D: a mark on the left for each plane destroyed. */
  markKill() {
    const m = this.m;
    let y = m[KILLS];
    if (!minus(y, 9)) return;
    m[SD] = m[0x1d40 + y++];
    m[SD + 1] = m[0x1d40 + y++];
    m[KILLS] = y;
    const sd = this.word(SD);
    for (let i = 4; i >= 0; i--) this.wr(sd + i, 0x55);
    this.wr(sd + 9, 0xaa);
    this.wr(sd + 1, 0xff);
  }

  // ------------------------------------------------------------------ sprites

  lifeIcon() { // &2223
    this.setWord(SF, 0x1910);
    this.setWord(SD, this.word(GEX + 2));
    this.plotBird();
  }

  plotBird() { // &2581: 24 bytes, XOR. The pigeon and the life icon.
    const m = this.m;
    const sd = this.word(SD);
    const sf = this.word(SF);
    for (let y = 23; y >= 0; y--) this.xor(sd + y, m[sf + y]);
  }

  plotGun() { // &28D3
    const m = this.m;
    const source = this.word(GUN_SRC);
    const target = this.word(GUNP);
    for (let y = 0x27; y >= 0; y--) {
      const b = m[source + y];
      if (b !== 0) this.xor(target + y, b);
    }
  }

  plotShot() { // &29C3: six bytes, XOR, over two character rows. Bullets and bombs.
    const m = this.m;
    const sd = this.word(SD);
    const st = (sd + 0x278) & 0xffff;
    this.setWord(ST, st);
    const mod = (sd & 7) ^ 7;
    m[MOD] = mod;
    const sf = this.word(SF);
    let y = 5;
    if (minus(mod, 5)) {
      do {
        this.xor(st + y, m[sf + y]);
        y--;
      } while (y !== mod);
    }
    for (; y >= 0; y--) this.xor(sd + y, m[sf + y]);
  }

  plotPlane() { // &2C08: XOR, zero bytes skipped, over two character rows. Planes, explosions and scenery.
    const m = this.m;
    const pos = this.word(POS);
    const st = (pos + 0x278) & 0xffff;
    this.setWord(ST, st);
    const mod = (st & 7) ^ 7;
    m[MOD] = mod;
    const source = this.word(PLF);
    let y = m[PLANE_LENGTH];
    do {
      let x = 7;
      while (x !== mod) {
        const b = m[(source + y) & 0xffff];
        if (b !== 0) this.xor(st + y, b);
        y = (y - 1) & 0xff;
        x--;
      }
      for (; x >= 0; x--) {
        const b = m[(source + y) & 0xffff];
        if (b !== 0) this.xor(pos + y, b);
        y = (y - 1) & 0xff;
      }
    } while (!(y & 0x80));
  }

  // ------------------------------------------------------------------ the sky

  drawClouds() { // &261A
    const m = this.m;
    this.setWord(POS, 0x4400);
    for (let x = 5; x > 0; x--) { // a white band
      for (let y = 0; y < 256; y++) this.wr(this.word(POS) + y, 0xff);
      m[POS + 1]++;
    }
    for (let y = 31; y >= 0; y--) this.wr(this.word(POS) + y, m[0x2ee0 + y]);
    m[PSTA + 1] = 0x2e; // psta is used as a pointer here
    m[POS] = 0x20;
    for (let x = 8; x >= 0; x--) { // the lower edge, nine pieces
      m[PSTA] = m[CLOUDS + x];
      for (let y = 63; y >= 0; y--) this.wr(this.word(POS) + y, m[this.word(PSTA) + y]);
      this.setWord(POS, this.word(POS) + 0x40);
    }
    for (let y = 31; y >= 0; y--) this.wr(this.word(POS) + y, m[0x2ec0 + y]);
    let y;
    do { // the upper edge mirrors the lower one
      y = 0;
      do {
        for (let x = 7; x >= 0; x--) this.wr(this.word(UPPER) + x, m[this.word(LOWER) + y++]);
        const low = m[UPPER] + 8;
        m[UPPER] = low;
        if (low > 0xff) m[UPPER + 1]++;
      } while (y !== 0x80);
      m[LOWER] ^= 0x80;
      if (!(m[LOWER] & 0x80)) m[LOWER + 1]++;
    } while (m[UPPER + 1] !== 0x44);
    m[UPPER] = y;
    m[LOWER] = 0;
    m[LOWER + 1] = 0x49;
    m[UPPER + 1] = 0x41;
  }

  drawScenery() { // &25C9
    const m = this.m;
    for (let y = 0; y < 256; y++) this.out(m[0x26b0 + y]); // the landscape, as VDU codes
    m[SF] = m[PLF];
    m[SF + 1] = m[PLF + 1];
    m[PLANE_LENGTH] = 0x1f;
    m[NO] = 0xe0;
    let y = 0;
    do { // a list of sprite addresses, each followed by the screen addresses where it goes
      y++;
      let low = m[0x27c3 + y];
      y++;
      let high = m[0x27c3 + y];
      if (!(high & m[NO])) {
        m[PLF + 1] = high;
        m[PLF] = low;
        y++;
        low = m[0x27c3 + y];
        y++;
        high = m[0x27c3 + y];
      }
      m[POS] = low;
      m[POS + 1] = high;
      this.plotPlane();
    } while (minus(y, m[0x27c3]));
    m[PLANE_LENGTH] = 0x3f;
    m[PLF] = m[SF];
    m[PLF + 1] = m[SF + 1];
  }

  drawStave() { // &21EE
    for (let y = 0; y < 9; y++) this.out(this.m[0x220e + y]);
    for (let line = 5; line > 0; line--) for (let y = 9; y < 21; y++) this.out(this.m[0x220e + y]);
  }

  // ------------------------------------------------------------------ chance

  random() { // &25B8: a shift register of 24 bits
    const m = this.m;
    let carry = (((m[RA1] & 0x48) + 0x38) >> 6) & 1;
    for (const at of [RA1 + 2, RA1 + 1, RA1]) {
      const next = m[at] >> 7;
      m[at] = (m[at] << 1) | carry;
      carry = next;
    }
  }

  modulo() { // &2CFD: py mod the divisor, as the original computes it
    const divisor = this.m[DIVISOR];
    let a = this.m[PY] & 0x7f;
    let carry = 1;
    do {
      const r = a - divisor - (1 - carry);
      carry = r >= 0 ? 1 : 0;
      a = r & 0xff;
    } while (!(a & 0x80));
    return (a + divisor + carry) & 0xff;
  }

  // ------------------------------------------------------------------ the gun and its bullets

  moveGun() { // &286E
    const m = this.m;
    if (m[MOVE_GUN] === 0x60) return;
    this.plotGun();
    if (this.key(KEY.right)) {
      if (m[XG] !== 71) {
        m[XG]++;
        this.setWord(GUNP, this.word(GUNP) + 8);
      }
    } else if (this.key(KEY.left) && m[XG] !== 1) {
      m[XG]--;
      this.setWord(GUNP, this.word(GUNP) - 8);
    }
    m[POS] = 0;
    for (let y = 0x24; y >= 0; y -= 8) { // anything already on the screen where the gun goes is a hit
      const b = m[(this.word(GUNP) + y) & 0xffff];
      if (b !== 0) m[POS] = b;
    }
    if (m[POS] !== 0) m[SC] |= 0x20;
    this.plotGun();
  }

  /** &28E2 */
  moveBullets() {
    const m = this.m;
    const b = this.word(BULST);
    let y = 0;
    m[NO] = m[b];
    this.setWord(SF, this.word(BUF));
    do {
      m[EXP] = m[b + ++y];
      m[SD] = m[b + ++y];
      m[SD + 1] = m[b + ++y];
      if (m[SD + 1] === 0) {
        y++;
        m[BFG] &= 0xfe;
      } else {
        y++;
        this.plotShot();
        if (m[b + y] & 0x80) {
          m[SD + 1] = 0; // it hit something
        } else {
          if (minus(m[SD] & 7, 5)) {
            const low = m[SD] - 0x7e;
            m[SD] = low;
            m[SD + 1] -= 2 + (low < 0 ? 1 : 0);
          } else {
            m[SD] -= 5;
          }
          m[EXP] -= 5;
          if (m[EXP] === 2) m[SD + 1] = 0; // top of the screen
          else this.plotShot();
        }
      }
      y -= 3;
      this.wr(b + y, m[EXP]);
      this.wr(b + ++y, m[SD]);
      this.wr(b + ++y, m[SD + 1]);
      y++;
    } while (minus(y, m[NO]));
  }

  /** &295E: two bullets, and at most one every 19 turns while the key is held. */
  newBullet() {
    const m = this.m;
    if (m[NEW_BULLET] === 0x60 || m[BFG] & 1) return;
    if (!this.key(KEY.fire)) { m[FP0] = 0; return; }
    if (m[FP0] !== 0) { m[FP0]--; return; }
    m[FP0] = 18;
    const b = this.word(BULST);
    let y = 0xff;
    do y = (y + 4) & 0xff; while (m[b + y] !== 0);
    y -= 2;
    this.wr(b + y, 0x9d);
    const low = m[GUNP] - 0x6e;
    this.wr(b + ++y, low);
    m[SD] = low;
    const high = m[GUNP + 1] - 2 - (low < 0 ? 1 : 0);
    this.wr(b + ++y, high);
    m[SD + 1] = high;
    this.wr(b + ++y, m[XG] + 3);
    this.plotShot();
    m[BFG] |= 3;
    m[SC] |= 1;
    this.sound(0x2dd0);
  }

  // ------------------------------------------------------------------ planes

  movePlanes() { // &2A94
    const m = this.m;
    const p = this.word(PLS);
    let y = 0;
    m[NO] = m[p];
    m[PFLG] = 0;
    do {
      m[EXP] = m[p + ++y];
      m[POS] = m[p + ++y];
      m[POS + 1] = m[p + ++y];
      m[PSTA] = m[p + ++y];
      m[YO] = m[p + ++y];
      this.movePlane(p, y);
    } while (y !== m[NO]);
  }

  storePlane(p, y) {
    const m = this.m;
    let i = y - 4;
    for (const at of [EXP, POS, POS + 1, PSTA, YO]) this.wr(p + i++, m[at]);
  }

  movePlane(p, y) {
    const m = this.m;
    if (!(m[EXP] & 0xc0)) { this.explode(p, y); return; }
    if (m[PSTA] & 0x80) return; // still in formation
    m[EXP]--;
    if (this.shotPlane()) {
      this.plotPlane();
      this.explode(p, y);
      return;
    }
    m[BOFG] &= 0xbf;
    m[PFLG]++;
    this.plotPlane(); // take it off the screen
    if (m[YO] === 0xaf) { // reached the ground: back to the top
      const low = m[POS] - 0x87;
      m[POS] = low;
      m[POS + 1] -= 0x48 + (low < 0 ? 1 : 0);
      m[YO] = 0xc0;
      if (m[GEX] !== 0) { // &14D9: the player is exploding, so the plane waits
        m[PSTA] ^= 0x80;
        m[EXP]++;
        this.storePlane(p, y);
        return;
      }
    }
    if (!(m[EXP] & 0x3f)) this.steerPlane();
    this.advancePlane();
    this.plotPlane();
    this.storePlane(p, y);
  }

  /** &2ACA: the bullets against this plane. True when it is destroyed. */
  shotPlane() {
    const m = this.m;
    const b = this.word(BULST);
    m[SD] = m[b];
    let i = 0;
    do {
      i++;
      let d = (m[b + i] - m[YO]) & 0xff;
      if (d & 0x80 || !minus(d, 8)) { i += 3; continue; }
      i += 2;
      if (m[b + i] === 0) { i++; continue; }
      i++;
      d = (m[b + i] - m[PSTA]) & 0xff;
      if (d & 0x80 || !minus(d, 7)) continue;
      if (d === 3) { // dead centre
        m[EXP] = 25;
        this.wr(b + i, 0xd8);
        this.sound(0x2dd8);
        m[SC] |= 0x02;
        return true;
      }
      m[SC] |= 0x40; // wing
      this.wr(b + i, m[SC] << 1);
    } while (minus(i, m[SD]));
    return false;
  }

  /** &2B52: a new heading, towards the gun or at random. */
  steerPlane() {
    const m = this.m;
    const d = m[PSTA] - m[XG];
    m[EXP] = d;
    m[SD] = d >= 0 ? 0x80 : 0x40;
    let a = m[EXP];
    if (a === 0) { // &20D0
      if (m[RA1] & 0x80) m[SD] ^= 0xc0;
      a = m[DE];
    }
    if (a & 0x80) a = ((a ^ 0xff) + 1) & 0xff;
    if (!minus(a, 2)) {
      m[DIVISOR] = a;
      const r = this.modulo();
      m[DIVISOR] >>= 1;
      a = (r + m[DIVISOR]) & 0x3f;
    }
    m[EXP] = a | m[SD];
  }

  advancePlane() { // &2B88 and &146A
    const m = this.m;
    const x = m[PSTA];
    if (minus(x, 1)) m[EXP] = (m[EXP] | 0x40) & 0x7f;
    else if (!minus(x, 72)) m[EXP] = (m[EXP] | 0x80) & 0xbf;
    m[YO]++;
    if ((m[POS] & 7) === 7) this.setWord(POS, this.word(POS) + 0x279);
    else m[POS]++;
    if (m[TOG] !== 0) { // sideways every other turn
      if (m[EXP] & 0x80) {
        m[PSTA]--;
        this.setWord(POS, this.word(POS) - 8);
      } else {
        m[PSTA]++;
        this.setWord(POS, this.word(POS) + 8);
      }
    }
    m[TOG] ^= 1;
  }

  /** &2A38: the four frames of a plane blowing up. */
  explode(p, y) {
    const m = this.m;
    if (m[EXP] !== 0) {
      m[PLF + 1] = 0x19;
      const low = m[PLF];
      const frames = { 21: [0x40], 12: [0x40, 0x80], 6: [0x80, 0xc0], 1: [0xc0] }[m[EXP]] ?? [];
      for (const frame of frames) {
        m[PLF] = frame;
        this.plotPlane();
      }
      m[PLF + 1] = 0x2f;
      m[PLF] = low;
      m[EXP]--;
    }
    this.storePlane(p, y);
  }

  /** &29F7: send one plane of the formation down; with none left the level is over. */
  newPlane() {
    const m = this.m;
    if (m[NEW_PLANE] === 0x60 || !minus(m[PFLG], 1)) return;
    m[TI]--;
    if (m[TI] !== 0) return;
    m[TI] = m[TI + 1];
    m[DIVISOR] = m[NO];
    let y = this.modulo();
    let x = y;
    do x = (x - 5) & 0xff; while (!(x & 0x80));
    do {
      y = (y + 1) & 0xff;
      x = (x + 1) & 0xff;
    } while (x !== 0);
    y = (y - 1) & 0xff;
    const p = this.word(PLS);
    if (!(m[p + y] & 0x80)) {
      y = m[NO];
      for (;;) {
        y = (y - 1) & 0xff;
        if (m[p + y] & 0x80) break;
        y = (y - 4) & 0xff;
        if (y === 0) { m[SC] |= 0x80; return; }
      }
    }
    this.wr(p + y, m[p + y] ^ 0x80);
  }

  // ------------------------------------------------------------------ bombs

  newBomb() { // &2C45
    const m = this.m;
    if (m[NEW_BOMB] === 0x60) return;
    if (!(m[BOFG] & 0xc0)) {
      m[BOFG]--;
      if (m[BOFG] === 0) this.dropBomb();
    }
    m[BOFG] |= 0xc0;
  }

  dropBomb() {
    const m = this.m;
    const p = this.word(PLS);
    let y = 0xff;
    for (;;) { // the first plane in the air
      y = (y + 5) & 0xff;
      if (m[p + y] & 0x80) continue;
      y = (y - 3) & 0xff;
      if (m[p + y] & 0xc0) break;
      y = (y + 3) & 0xff;
    }
    const low = m[p + ++y] + 0x9d;
    m[SD] = low;
    m[SD + 1] = m[p + ++y] + 2 + (low >> 8);
    this.plotShot();
    const b = this.word(BOST);
    let slot = 0;
    do slot = (slot + 2) & 0xff; while (m[b + slot] !== 0);
    this.wr(b + slot, m[SD + 1]);
    this.wr(b + slot - 1, m[SD]);
    m[BOFG] = m[INB];
  }

  moveBombs() { // &2C98
    const m = this.m;
    const b = this.word(BOST);
    let y = 0;
    m[NO] = m[b];
    this.setWord(SF, this.word(BOF));
    do {
      m[SD] = m[b + ++y];
      m[SD + 1] = m[b + ++y];
      if (m[SD + 1] === 0) {
        m[BOFG] &= 0x7f; // a free slot: another bomb may fall
      } else {
        this.plotShot();
        if (minus(m[SD] & 7, 6)) {
          m[SD] += 2;
        } else {
          const low = m[SD] + 0x7a;
          m[SD] = low;
          m[SD + 1] += 2 + (low >> 8);
        }
        if (!minus(m[SD + 1], 0x80)) {
          this.wr(b + y, 0); // off the bottom
        } else {
          this.plotShot();
          this.wr(b + y - 1, m[SD]);
          this.wr(b + y, m[SD + 1]);
        }
      }
    } while (minus(y, m[NO]));
  }

  // ------------------------------------------------------------------ the pigeon

  pigeon() { // &240E
    const m = this.m;
    m[SF + 1] = m[PG_HIGH];
    if (m[BA + 1] === 0) { this.releasePigeon(); return; }
    this.setWord(SD, this.word(BA));
    if (m[BA + 1] & 0x80) { // shot: shown for a while, then a note
      m[BA + 2]--;
      if (m[BA + 2] !== 0) return;
      m[SD + 1] = m[BA + 1] ^ 0x80;
      m[SC] |= 0x10;
      m[BA + 1] = 0;
      this.plotDeadPigeon();
      return;
    }
    m[SF] = m[BIS + (m[BA + 2] & 0x7f)];
    if (this.shotPigeon()) return;
    m[BA + 2] ^= 0x80;
    if (m[BA + 2] & 0x80) return; // it moves every other turn
    this.plotBird();
    if (m[BA + 3] === m[PG_EDGE]) { // gone off the other side
      m[SC] |= 0x04;
      m[BA + 1] = 0;
      return;
    }
    if (!(m[BA + 3] & 31)) this.sound(0x2df0);
    let frame = (m[BA + 2] - 1) & 0xff;
    if (frame & 0x80) frame = 7;
    m[BA + 2] = frame;
    m[SF] = m[BIS + frame];
    const right = m[PG_EDGE] !== 0;
    m[BA + 3] += right ? 1 : -1;
    const low = m[BA] + (right ? 8 : -8);
    m[BA] = low;
    m[SD] = low;
    const carry = low > 0xff ? 1 : low < 0 ? -1 : 0;
    m[BA + 1] += carry;
    m[SD + 1] += carry;
    this.plotBird();
  }

  releasePigeon() {
    const m = this.m;
    if (!(m[SC] & 0x42)) return; // a plane hit releases one
    const fromRight = m[PICN] & 2;
    const high = fromRight ? 0x1b : 0x1a;
    m[SF + 1] = high;
    m[PG_HIGH] = high;
    m[BA] = fromRight ? 0x68 : 0;
    m[SD] = m[BA];
    m[PG_EDGE] = fromRight ? 0 : 76;
    m[BA + 3] = fromRight ? 76 : 0;
    m[PG_BASE] = fromRight ? 0x4b : 0x49;
    m[PY] = 0;
    m[PICN]++;
    let row = m[PG_BASE];
    for (let x = m[RA1] & 7; x >= 0; x--) {
      row = (row + 5) & 0xff;
      m[PY] += 16;
    }
    m[BA + 1] = row;
    m[SD + 1] = row;
    m[BA + 2] = 2;
    m[SF] = m[BIS + 2];
    this.plotBird();
  }

  shotPigeon() {
    const m = this.m;
    const b = this.word(BULST);
    let y = 0;
    m[NO] = m[b];
    do {
      y++;
      let d = (m[b + y] - m[PY]) & 0xff;
      if (d & 0x80 || !minus(d, 7)) { y += 3; continue; }
      y += 2;
      if (m[b + y] === 0) { y++; continue; }
      y++;
      d = (m[b + y] - m[BA + 3]) & 0xff;
      if (d & 0x80 || !minus(d, 3)) continue;
      this.wr(b + y, 0xe8);
      this.sound(0x2de8);
      m[BA + 2] = 0x10;
      m[BA + 1] |= 0x80;
      this.plotBird();
      this.plotDeadPigeon();
      return true;
    } while (minus(y, m[NO]));
    return false;
  }

  plotDeadPigeon() { // &24FE
    this.setWord(SF, 0x1b70);
    this.plotBird();
  }

  // ------------------------------------------------------------------ the player is hit

  /** &2238: true when that was the last life. */
  *playerHit() {
    const m = this.m;
    if (m[SC] & 0x20) {
      this.defColour(0, 7); // the sky flashes
      this.sound(0x2de0);
      m[GEX] = 0xff;
      m[NEW_BOMB] = m[NEW_PLANE] = m[MOVE_GUN] = m[NEW_BULLET] = 0x60; // switched off with an RTS
      this.plotGun();
      this.setWord(GUN_SRC, 0x1a10);
      this.plotGun();
      return false;
    }
    if (m[GEX] === 0) return false;
    m[GEX]--;
    if (m[GEX] === 254) this.defColour(0, 0);
    else if (m[GEX] === 0xdc || m[GEX] === 0x8c) { // next frame of the explosion
      const frame = m[GEX] === 0xdc ? 0x38 : 0x60;
      this.plotGun();
      m[GUN_SRC] = frame;
      this.plotGun();
    } else if (m[GEX] === 1) {
      m[GEX + 1]--;
      if (m[GEX + 1] === 0) return true;
      this.plotGun();
      yield* this.placeGun();
      this.returnDivingPlanes();
      this.enableControls();
    }
    return false;
  }

  /** &22BC: the planes that were sent back to the top while the player blew up dive again. */
  returnDivingPlanes() {
    const m = this.m;
    const p = this.word(PLS);
    let y = m[PLANES];
    do {
      if (m[p + y] === 0xc0) {
        y--;
        if (m[p + y] & 0x80) { // waiting at the top: it dives again
          this.wr(p + y, m[p + y] ^ 0x80);
          m[POS + 1] = m[p + --y];
          m[POS] = m[p + --y];
          this.plotPlane();
        } else {
          y -= 2;
        }
        y -= 2;
      } else {
        y -= 5;
      }
    } while (y !== 0);
  }

  /** &14AE */
  *gameOver() {
    let y = 0xff;
    let c;
    do {
      y = (y + 1) & 0xff;
      yield* this.delay(10);
      c = this.m[0x14ca + y];
      this.out(c);
    } while (c !== 82); // the R of "OVER"
    yield* this.delay(150);
  }

  // ------------------------------------------------------------------ time, sound and the other keys

  /** &208D: n frames. */
  *delay(n) {
    const m = this.m;
    m[TM + 2] = n;
    do {
      yield 'vsync';
      m[TM + 2]--;
    } while (m[TM + 2] !== 0);
  }

  /** &21A6: queue a phrase and wait until its last note has started. */
  *tune(start) {
    const m = this.m;
    m[NO] = start;
    while (m[TL + m[NO]] !== 0) {
      let y = m[NO];
      m[0x2dfc] = m[TL + y];
      y = (y + 1) & 0xff;
      m[0x2dfe] = m[TL + y];
      this.sound(0x2df8);
      m[NO] += 2;
    }
    while (this.host.soundBusy()) yield 'wait';
  }

  /** &1426: Q quiet, S sound, R rest until another key. */
  *commandKeys() {
    if (this.key(KEY.quiet)) this.setWord(VECTOR, MUTED);
    if (this.key(KEY.sound)) this.setWord(VECTOR, this.word(SOUN));
    if (this.key(KEY.rest)) {
      for (;;) {
        const c = this.host.readKey();
        if (c !== null && c !== 82) break;
        yield 'wait';
      }
    }
  }
}
