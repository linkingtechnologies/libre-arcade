// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Screen set-up and the play-area drawing of D2, transcribed routine by routine (specs/port-map.md, render.js row):
// mazeplot, backdrop, backprep/backexec, the clip routines, the screen banks, decomp and the full-screen pictures, and
// prepstrength (the port map's row puts it here).
// Names are D2's labels; line references are D2:nnnnn. Checked against the shipped GameCode running on the M2b
// machine, routine by routine on the same state (test/render-parity.test.mjs).
//
// The game state g (ram.js): g.ram the memory at the game's own addresses, g.v D2's variables in it by name, g.mem
// the two screen banks (index = address - SCREEN), g.fsp the FastSpr re-creation, g.banks the decoded sprite banks by
// the address of their file. Pointers are addresses, as in D2.

import { K } from './d2.js';
import { SCREEN } from './ram.js';
import { scorewiperead } from './hud.js';

export const bankAt = (g, a) => g.banks.get(a) ?? null; // the sprite area FastSpr is given (fspareat)

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;

// ----- clip windows -----

// setfullclip (D2:47120-47150): the play area; falls through into writeclip ("note no return")
export function setfullclip(g) {
  const v = g.v;
  v.cliplx = K.lowx; v.cliply = K.lowy; v.cliphx = K.highx; v.cliphy = K.highy;
  writeclip(g);
}

// writeclip (D2:47160-47190): the game's clip window into FastSpr's workspace
export function writeclip(g) {
  const v = g.v, f = g.fsp;
  f.lx = v.cliplx; f.ly = v.cliply; f.hx = v.cliphx; f.hy = v.cliphy;
}

// releaseclip (D2:47200-47255): cliptab 0, 0, 319, 255. FastSpr's window excludes hx and hy, so column 319 and row
// 255 stay unwritten (literal).
export function releaseclip(g) {
  const f = g.fsp;
  f.lx = 0; f.ly = 0; f.hx = 319; f.hy = 255;
}

// ----- screen banks -----

// switchbank (D2:3375-3525; mode 13, so no Blitz_ScreenExpand): shows the bank just drawn (OS_Byte 113) and draws into
// the other. Blitz_ScreenRetrieve changes nothing in mode 13 (checked by the parity test of showlives).
export function switchbank(g) {
  const v = g.v;
  v.bank = 3 - v.bank;
  g.display = v.bank; // OS_Byte 113: bank 1 or 2 on show
  g.flips = (g.flips ?? 0) + 1;
  g.onflip?.(g); // the host's: a new frame is on show
  if (v.bank === 1) { v.screenuse = v.screenstart + v.modesize; v.screennotuse = v.screenstart; } else { v.screenuse = v.screenstart; v.screennotuse = v.screenstart + v.modesize; }
}

// switchfspbank (D2:3535-3555)
export function switchfspbank(g) {
  g.fsp.screenBank(g.v.bank);
}

// copyscreen (D2:47050-47115): the first bank to the second, &14000 bytes; Blitz_ScreenFlush does nothing to memory
export function copyscreen(g) {
  const v = g.v;
  const s = v.screenstart - SCREEN;
  g.mem.copyWithin(s + v.modesize, s, s + 0x14000);
}

// ----- full-screen pictures (GameScreen, ChatScreen) -----

// decomp / decomptonot (D2:47875-48080): byte RLE after a 68-byte header, into the first bank (decomp) or the bank in
// use (decomptonot), stopping at &14000 bytes even inside a run (ChatScreen's last run is one byte too long). pic is
// the picture's address.
export function decomp(g, pic) { decompins(g, pic, g.v.screenstart); }
export function decomptonot(g, pic) { decompins(g, pic, g.v.screenuse); }
function decompins(g, pic, scr) {
  const mem = g.mem, src = g.ram.u8;
  let r10 = scr - SCREEN;
  const r9 = r10 + 0x14000;
  let p = pic + 68;
  do {
    const r0 = src[p++];
    if (r0 & 0x80) { // sequence
      let r3 = (r0 & 0x7f) + 2;
      const b = src[p++];
      do { mem[r10++] = b; } while (r9 > r10 && --r3 > 0);
    } else { // pattern
      let r3 = (r0 & 0x7f) + 1;
      do { mem[r10++] = src[p++]; } while (r9 > r10 && --r3 > 0);
    }
  } while (r10 < r9);
}

// showgamescreen (D2:47635-47675)
export function showgamescreen(g) {
  decomp(g, g.v.gamescreenadr);
  copyscreen(g);
  scorewiperead(g);
  showlives(g);
}

// showlives (D2:47685-47785): the lives digit in both banks
export function showlives(g) {
  const v = g.v;
  releaseclip(g);
  g.fsp.area = bankAt(g, v.charsadr);
  const r0 = v.lives & 7;
  g.fsp.plot(r0, 44, 234);
  switchbank(g);
  switchfspbank(g);
  g.fsp.plot(r0, 44, 234);
  writeclip(g);
}

// showchatscreen, showchatscores (D2:47805-47860)
export function showchatscreen(g) { decomp(g, g.v.chatscreenadr); copyscreen(g); }
export function showchatscores(g) { decomptonot(g, g.v.chatscreenadr); }

// ----- backdrop -----

// backprep / backexec (D2:59160-59300): three more copies of the 48x32 backdrop tile after the first, each with every
// row turned one byte to the left, so a copy exists for each of the four byte alignments
export function backprep(g) {
  const b = g.ram.u8, a = g.v.backadr;
  for (let k = 0; k < 3; k++) backexec(b, a + k * 1536, a + (k + 1) * 1536);
}
function backexec(b, r11, r10) {
  for (let r4 = 32; r4 > 0; r4--) {
    const r2 = b[r11++];
    for (let r3 = 47; r3 > 0; r3--) b[r10++] = b[r11++];
    b[r10++] = r2;
  }
}

// backdrop (D2:45915-46595): fills the play area (288x192 from (16, 8)) with the backdrop tile, scrolled at 3/4 of
// the player's speed. D2 patches two LDMIA instructions into the copy loop (modpos, from backtab) to turn each row by
// a whole number of words; here that is the word rotation j.
export function backdrop(g) {
  const v = g.v, mem = g.mem, back = g.ram.u8;
  v.screentop = v.screenuse + 320 * 8 + 16;
  let r3 = v.xpos >> 8;
  r3 = (r3 + 3072) | 0;
  r3 = (r3 - (r3 >>> 2)) | 0; // parallax
  v.backuse = v.backadr + (r3 & 3) * 1536;
  let r2 = r3 >>> 2;
  while (r2 >= 6144) r2 -= 6144; // l7 (r2 >= 0 here, so the signed tests of D2 hold)
  for (const s of [3072, 1536, 768, 384, 192, 96, 48, 24, 12]) if (r2 >= s) r2 -= s;
  const j = 11 - r2; // backtab entry: registers R(j)..R11 take row words 0.., R0..R(j-1) the rest
  let r4 = v.ypos >> 8;
  r4 = (r4 - (r4 >>> 2)) & 31; // parallax
  const row = new Uint8Array(48);
  for (let line = 0; line <= 31; line++) {
    const src = v.backuse + r4 * 48;
    for (let i = 0; i < 12; i++) {
      const w = (i - j + 12) % 12;
      row[i * 4] = back[src + w * 4]; row[i * 4 + 1] = back[src + w * 4 + 1];
      row[i * 4 + 2] = back[src + w * 4 + 2]; row[i * 4 + 3] = back[src + w * 4 + 3];
    }
    let dst = v.screentop - SCREEN + line * v.hbytes;
    for (let band = 0; band < 6; band++) { // six groups of six STMIA (D2:46350-46550)
      for (let c = 0; c < 6; c++) mem.set(row, dst + c * 48);
      dst += 320 * 32;
    }
    r4 = r4 + 1 > 31 ? 0 : r4 + 1;
  }
}

// ----- the maze -----

// mazeplot (D2:45180-45750): backdrop, then every non-empty tile of the 21x14 window around the player, animated
// tiles changed with rnseed (one generator step per animated tile drawn: a random site)
export function mazeplot(g) {
  const v = g.v;
  writeclip(g);
  backdrop(g);
  g.fsp.area = bankAt(g, v.blockadr);
  const board = g.ram.u8, b0 = v.boardadr; // R10; the tiles start at boardhdrlen (R11)
  const width = g.ram.ldr(b0 + 4), height = g.ram.ldr(b0 + 8);
  let r0 = (v.xpos - (144 << 8)) >> 8;
  let r1 = (v.ypos - (96 << 8)) >> 8;
  const r8 = 15 - (r0 & 15), r9 = 15 - (r1 & 15);
  let r5 = 0, r7 = r1 >> 4;
  if (r7 < 0) { r5 = -r7; r7 = 0; } // MVNMI R5,R7 / ADDMI R5,R5,#1 / MOVMI R7,#0
  while (r5 < 14 && r7 < height) { // ins2
    r0 = (v.xpos >> 8) - 144; // l2
    let r4 = 0, r6 = r0 >> 4;
    if (r6 < 0) { r4 = -r6; r6 = 0; }
    while (r4 < 21 && r6 < width) { // ins1
      let t = board[b0 + K.boardhdrlen + ((r6 + Math.imul(r7, v.boardwidth)) | 0)]; // l1
      if (t !== 0) {
        if ((t & ~7) === K.neuronlowlim) t = K.neuronlowlim + ((v.framectr & (7 << 2)) >>> 2);
        if (t <= K.crumblestandhighlim) {
          if (t >= K.crumblelowlim) t &= ~8; // alter for crumbles
          if (t >= K.animlowlim && t <= K.animhighlim) {
            v.rnseed = ((v.rnseed ^ ror(v.rnseed, 13)) + 213) | 0;
            const r = v.rnseed & 7;
            if (t === K.gaslowlim || t === K.gashighlim) t ^= r >>> 2; else t ^= r >>> 1;
          }
        }
        if (t >= K.weaplowlim + 1 && t <= K.weaplowlim + 6) t = K.weaplowlim + 1; // noanimate
        g.fsp.plot(t, (r4 << 4) + r8, (r5 << 4) + r9);
      }
      r4++; r6++; // skip1
    }
    r5++; r7++;
  }
}

// prepstrength (D2:59365-59400): full strength, alive, sober
export function prepstrength(g) {
  const r = g.r, v = g.v;
  r[0] = K.strengthinit;
  v.plstrength = r[0];
  v.laststrength = r[0];
  r[0] = 0;
  v.snuffctr = r[0];
  v.lagerctr = r[0];
}
