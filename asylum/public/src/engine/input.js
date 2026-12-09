// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reading the controls (specs/port-map.md, input.js row): keyread, and the cheat keys (zonecheatread, cheatread). D2:nnnnn are D2 line numbers; the register
// file convention is board.js's.
//
// The keyboard and joystick are the host's (g.io, ram.js): g.io.inkey(n) answers OS_Byte 129 with the negative INKEY
// number n (the key variables leftkey..firekey hold them), g.io.joystick(n) Joystick_Read for joystick n, or null when
// that call fails (no joystick module), as it does on the reference machine.

import { A, codeAt } from './ram.js';
import { message } from './text.js';
import { getmpmg, getrocket } from './player.js';
import { prepstrength } from './render.js';

// keyread (D2:30740-31195): each control's press counter counts the frames it has been held (up to 255), or is 0;
// keypressed is set when any is held
export function keyread(g) {
  const r = g.r, v = g.v, m = g.ram;
  r[4] = ~0;
  r[0] = v.joyno;
  if (r[0] !== 0) {
    r[0] = r[0] - 1;
    const j = g.io.joystick(r[0]);
    if (j === null) { // nostickerr
      r[0] = codeAt('nostickmes');
      message(g);
      r[4] = ~0;
      r[0] = 0;
      v.joyno = r[0];
    } else { // Joystick_Read: R0 = y (bits 0-7), x (bits 8-15), signed; buttons from bit 16
      r[0] = j;
      r[4] = ~0;
      r[1] = r[0] << 24;
      if (r[1] < -(32 << 24)) r[4] = r[4] & ~8; // down
      if (r[1] > 32 << 24) r[4] = r[4] & ~4; // up
      r[0] = r[0] & ~0xff;
      r[1] = r[0] << 16;
      if (r[1] < -(32 << 24)) r[4] = r[4] & ~1; // left
      if (r[1] > 32 << 24) r[4] = r[4] & ~2; // right
      if (r[0] & (1 << 16)) r[4] = r[4] & ~16; // fire
      if (r[0] & (1 << 17)) r[4] = r[4] & ~4; // up on fire button 2
    }
  }
  // nojoystick: each key, or its joystick bit (cleared when the joystick has it)
  for (const [key, press, bit] of [['leftkey', 'leftpress', 1], ['rightkey', 'rightpress', 2], ['upkey', 'uppress', 4],
    ['downkey', 'downpress', 8], ['firekey', 'fire', 16]]) {
    r[2] = 0xff;
    r[1] = v[key];
    r[1] = g.io.inkey(r[1]) ? 0xff : 0; // OS_Byte 129: R1 = R2 = &FF when held
    r[2] = r[1];
    const held = r[1] === 0xff || (r[4] & bit) === 0;
    r[0] = v[press];
    if (held) { r[0] = r[0] + 1; if (r[0] !== 0x100) v[press] = r[0]; } else { r[0] = 0; v[press] = r[0]; }
  }
  r[1] = 1;
  r[0] = m.ldr(A.leftpress); // "use word-aligned property": leftpress is not word aligned, so the ARM turns the word at
  // uppress round and the test covers uppress, downpress, leftpress and rightpress alike (literal)
  if (r[0] !== 0) v.keypressed = r[1];
  r[0] = v.fire;
  if (r[0] !== 0) v.keypressed = r[1];
}


// zonecheatread (D2:30450-30520): with the cheat on, a digit 0 to 8 typed at the start of a game is the zone to start in
// (OS_Byte 129 with no time limit)
export function zonecheatread(g) {
  if (g.io.escape()) return;
  const k = g.io.getchar();
  if (k === null) return;
  const d = k - 48;
  if (d < 0 || d > 8) return;
  g.v.plzone = d;
}

// cheatread (D2:30525-30675): F2 and F3 give weapons, one key a picture of the screen (the host's hook), one full strength
// (the key numbers are D2's INKEY(-113) and so on)
export function cheatread(g) {
  if (g.io.inkey(~113)) getmpmg(g);
  if (g.io.inkey(~114)) getrocket(g);
  if (g.io.inkey(~20)) g.io.screensave?.(g);
  if (g.io.inkey(~115)) prepstrength(g);
}
