// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Helpers for tests and measurements: start a game, read and set the game's own variables by label.
import { createMachine } from './atari.mjs';
import { cartridge } from './cartridge.mjs';

const { image, symbols } = cartridge();
export const S = symbols.DSPSEA;

export function boot(options) {
  return createMachine(image, options);
}

// Fire on the title screen and wait for the level to be set up. The button is released at once.
export function startGame(options) {
  const m = boot(options);
  m.run(60);
  m.run(2, { fire: true });
  m.until(() => m.ram[S.INITFLAG] === 0 && m.ram[S.FUEL] !== 0, 120);
  m.run(2);
  return m;
}

// Keep the submarine out of harm and fuelled, so that something else can be measured. This changes what
// the game sees: the collision latches of the submarine are cleared before each vertical blank.
export function protect(m) {
  m.beforeVblank = () => {
    m.coll.ppf[0] = 0;
    m.coll.ppl[0] &= ~0x0c;
    m.coll.mpl[2] &= ~1;
    m.coll.mpl[3] &= ~1;
    m.ram[S.FUEL] = 0x53;
  };
}

export const bcd = (v) => (v >> 4) * 10 + (v & 15);
export const toBcd = (v) => ((v / 10 | 0) << 4) | (v % 10);
// six decimal digits, two to a byte, the bytes of the two players interleaved
export const score = (m) => bcd(m.ram[S.SCORE1 + 4]) * 10000 + bcd(m.ram[S.SCORE1 + 2]) * 100 + bcd(m.ram[S.SCORE1]);
export const bonus = (m) => bcd(m.ram[S.BONUS + 2]) * 100 + bcd(m.ram[S.BONUS]);
export function setLevel(m, level) {
  const round = Math.min(level - 1, 7);
  m.ram[S.LEVEL] = level - 1;
  m.ram[S.ROUND] = round;
  m.ram[S.BONUS] = 0;
  m.ram[S.BONUS + 2] = (round + 1) << 4;
}

// ---- moving things about, for tests ----
// Put the submarine somewhere else, at rest. Its old picture has to go, or it would still collide.
export function moveSub(m, x, y) {
  m.ram.fill(0, 0x2400, 0x2500);
  m.ram[S.XLOC] = x;
  m.ram[S.YLOC] = y;
  m.ram[S.XVEC] = 0;
  m.ram[S.YVEC] = 0;
}
export function takeTreasure(m) {
  const before = m.ram[S.TCOUNT], armed = m.ram[S.POLARM];
  moveSub(m, m.ram[S.TRXLOC], m.ram[S.TRYLOC]);
  m.until(() => m.ram[S.TCOUNT] !== before || m.ram[S.POLARM] !== armed, 10);
}
// text of screen memory, from ANTIC screen codes (colour bits ignored)
export const screenText = (m, at, length) => [...m.ram.slice(at, at + length)].map((c) => String.fromCharCode((c & 63) + 32)).join('');

// Take every depth charge out of the water, so that nothing drifts into a missile's way.
export function clearCharges(m) {
  m.ram.fill(0xff, S.DCMODE, S.DCMODE + 6);
  for (const column of [2, 9, 16, 23, 30, 37]) for (let row = 1; row < 10; row++) m.ram[S.SCMEM + 40 * row + column] = 0x56;
}
