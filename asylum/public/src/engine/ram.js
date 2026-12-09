// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The memory the game keeps its state in, at the addresses the shipped game has it at (port-map rule 2, as built from
// M3 on). D2 is assembler: its variables sit at fixed offsets from R12 (`vars`), its tables at fixed offsets in the
// same block, the loaded files in `storearea`, and they point at each other by address (the player's board addresses
// pladr1-8, the object and collision tables, the text table's strings in the code). Keeping the same addresses lets
// every routine be transcribed as D2 wrote it, pointers included, and lets the parity harness compare the whole state
// byte for byte with the original's.
//
// The layout is the one the shipped launcher (!RunImage3) gives the GameCode (tools/m2b/oracle.mjs): the code at
// &9500, `vars` (&D900 bytes) and `storearea` (&5C000 bytes) after it, word aligned. Of the code area only the data
// tables the game reads are filled in (placeCodeData). The screen is apart (g.mem), at the address RISC OS 3 maps it.
//
// g.v gives D2's variables by name (v.xpos, v.falling), as bytes or words as D2 declares them (D2:1125-2015); A gives
// their addresses. A routine that reads a variable at another width than its declaration (LDR of a byte variable, as
// D2 does in a few places) uses ram.ldr / ram.str on A.name, so the neighbouring bytes come along as on the ARM.

import { VARS as VT, CODE_DATA, CODE_MARKS } from './d2.js';

const align = (a) => (a + 3) & ~3;
export const CODE = 0x9500;
export const CODELEN = 0xb400;
export const VARS = align(CODE + CODELEN + 1);
export const VARSLEN = 0xd900;
export const STORE = align(VARS + VARSLEN + 1);
export const STORELEN = 0x5c000;
// the text of a language other than the game's own English (i18n.js) is built here, after the storearea; the original has no such area
export const TEXTAREA = align(STORE + STORELEN + 1);
export const TEXTAREALEN = 0x3000;
export const RAM_END = TEXTAREA + TEXTAREALEN;
export const SCREEN = 0x01fd8000; // 160K of screen memory ending at &2000000, as RISC OS 3 maps it
export const BANK_BYTES = 320 * 256;

const ror = (x, n) => (n === 0 ? x | 0 : ((x >>> n) | (x << (32 - n))) | 0);

export class Ram {
  constructor() {
    this.buf = new ArrayBuffer(RAM_END);
    this.u8 = new Uint8Array(this.buf);
    this.dv = new DataView(this.buf);
  }
  ldrb(a) { return this.u8[a]; }
  strb(a, x) { this.u8[a] = x; }
  // LDR: the aligned word, turned right by 8 bits per byte of misalignment (ARM2)
  ldr(a) { return ror(this.dv.getInt32(a & ~3, true), (a & 3) * 8); }
  // STR: the ARM2 ignores the low two address bits
  str(a, x) { this.dv.setInt32(a & ~3, x | 0, true); }
}

// the address of each variable
export const A = Object.freeze(Object.fromEntries(Object.entries(VT).map(([n, [off]]) => [n, VARS + off])));

// the variables by name, read and written in the memory
export function makeVars(ram) {
  const v = {};
  for (const [n, [off, w]] of Object.entries(VT)) {
    const a = VARS + off;
    Object.defineProperty(v, n, w === 1
      ? { get: () => ram.u8[a], set: (x) => { ram.u8[a] = x; }, enumerable: true }
      : { get: () => ram.dv.getInt32(a, true), set: (x) => { ram.dv.setInt32(a, x | 0, true); }, enumerable: true });
  }
  return Object.freeze(v);
}

// the data the game reads from its own code area, where the GameCode has it (d2.js CODE_DATA)
export function placeCodeData(ram) {
  for (const [at, bytes] of Object.values(CODE_DATA)) ram.u8.set(bytes, CODE + at);
}
// where a language other than English has put a label's text (i18n.js setTextAddresses); empty for the game's own text
const moved = new Map();
export function setTextAddresses(map) { moved.clear(); for (const [k, a] of Object.entries(map ?? {})) moved.set(k, a); }
// the address of a label in the code area that holds data
export const codeAt = (label) => moved.get(label) ?? CODE + CODE_DATA[label][0];
// the address of the first character of a message that the menus rewrite as options change (D2's sound1 and so on)
export const markAddr = (name) => moved.get(`mark:${name}`) ?? CODE + CODE_MARKS[name];

// a fresh state: memory, variables, the register file (g.r, board.js), the two screen banks (g.mem, index = address -
// SCREEN), the sprite banks by the address their file is at (g.banks; FastSpr is given the decoded bank), the bank on
// show, and the machine's keyboard and joystick (g.io: inkey(n) for OS_Byte 129's negative INKEY n, joystick(n) for
// Joystick_Read, null when there is none), which the host sets
export function makeState(FastSpr) {
  const ram = new Ram();
  placeCodeData(ram);
  const mem = new Uint8Array(2 * BANK_BYTES);
  return { ram, v: makeVars(ram), r: new Int32Array(16), mem, fsp: new FastSpr(mem, SCREEN), banks: new Map(), display: 1,
    io: { inkey: () => false, joystick: () => null } };
}
