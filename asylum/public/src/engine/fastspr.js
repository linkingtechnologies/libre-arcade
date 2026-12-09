// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The FastSpr module, re-created (port-map rule 7): the game plots every sprite and tile through it. The module is
// ARM code of unstated authorship (docs/m0/LICENSE-AUDIT.md), so nothing of it is ported: this reproduces what it does,
// worked out by watching it and reading its code as evidence, and is checked against the module itself, run as ARM
// code on the M2b machine, on random sprites, positions and clip windows of every bank (test/fastspr.test.mjs).
//
// D2 talks to it through its workspace (fspvars): word 6 the sprite area (fspareat), words 7-10 the clip window
// (fsplx..fsphy, D2:455-470), and through the plot entry (fspplot) with R0 = sprite, R1 = x, R2 = y.
//
// What the module does, and so this code:
// - a sprite wholly inside the window [lx, hx) x [ly, hy) is plotted whole; one wholly outside (or touching it only
//   from outside) not at all;
// - otherwise rows above ly and from hy on are left out, and if columns must be cut too, each row's pixel words are
//   tested against thresholds (row*320 + edge) << 8, on the whole word, colour included. So on the right a pixel
//   exactly at hx is still drawn when its colour is 0 (its word equals the threshold);
// - the tests run on groups of words, and a row is given up after a group whose last word failed: six words a group
//   when one side is cut (from the row's start for the right edge, from its end for the left), five words when both
//   are, where the last word fails if it is outside on either side. A row starting left of lx is then given up after
//   its first group, so a sprite cut on both sides loses most of its rows (literal).

export const SCREEN_BYTES = 320 * 256;
const ROW = 320 << 8;

export class FastSpr {
  // mem: the screen memory, two banks of 320x256 bytes; origin: the address of mem[0] (D2's screenstart). this.screen
  // is an index into mem.
  constructor(mem, origin = 0) {
    this.mem = mem;
    this.origin = origin;
    this.base = 0;
    this.bankSize = SCREEN_BYTES;
    this.screen = 0;
    this.area = null; // fspareat: the bank D2 stored last
    this.slots = []; // the other sprite areas (FastSpr_SpritesAreAt), chosen by bits 24-29 of the sprite number; D2 sets none
    this.lx = 0; this.ly = 0; this.hx = 320; this.hy = 256;
  }

  // FastSpr_ScreenBank: 1 selects the second bank, any other number below &8000 the first, an address the address
  screenBank(r0) {
    this.screen = r0 === 1 ? this.base + this.bankSize : r0 >= 0x8000 ? r0 - this.origin : this.base;
  }

  // FastSpr_SetClipWindow: the window as given (hx and hy excluded); one that is not inside the screen, or empty, becomes the whole
  // screen (measured on the module run by the oracle, tools/m5/clear-probe.mjs; the game only gives valid windows)
  setClipWindow(lx, ly, hx, hy) {
    if (lx < 0 || ly < 0 || hx > 320 || hy > 256 || hx <= lx || hy <= ly || (hx - lx < 3 && lx - (3 - (hx - lx)) < 0)) { lx = 0; ly = 0; hx = 320; hy = 256; }
    this.lx = lx; this.ly = ly; this.hx = hx; this.hy = hy;
  }

  // FastSpr_ClearWindow: the window in the bank being drawn into set to colour 0, rows ly to hy-1 and columns lx to hx-1;
  // a window narrower than three pixels is widened to the three the module clears with its first word (columns lx-(3-w) to lx+2)
  clearWindow() {
    const { lx, ly, hx, hy } = this;
    const w = hx - lx;
    const x0 = w < 3 ? lx - (3 - w) : lx, x1 = w < 3 ? lx + 3 : hx;
    for (let y = ly; y < hy; y++) this.mem.fill(0, this.screen + y * 320 + x0, this.screen + y * 320 + x1); // not clipped: a narrow window at the right edge spills into the next row
  }

  // the plot entry: the sprite's (xcen, ycen) goes to (x, y)
  plot(n, x, y) {
    const slot = (n >>> 24) & 0x3f;
    const bank = slot ? this.slots[slot] : this.area;
    n &= 0xffffff;
    if (!bank || n >= bank.count) return; // the module returns an error; nothing is drawn
    const s = bank.sprites[n];
    if (!s) return;
    const { w, h, rows } = s, P = bank.words, mem = this.mem;
    const ox = x - s.xcen, oy = y - s.ycen;
    const { lx, ly, hx, hy } = this;
    const at = this.screen + oy * 320 + ox;
    const put = (p) => { mem[at + (p >>> 8)] = p & 0xff; };
    let top = 0, end = h, right = 0, left = 0;
    if (!(ox >= lx && oy >= ly && hx - w >= ox && hy - h >= oy)) {
      if (!(ox > lx - w && oy > ly - h && hx > ox && hy > oy)) return;
      if (oy > hy - h) end = hy - oy;
      if (oy < ly) top = ly - oy;
      if (ox >= hx - w) right = hx - ox; // the visible width (taken even when the sprite just reaches hx)
      if (ox < lx) left = lx - ox;
    }
    if (right === 0 && left === 0) { // rows top..end-1, every word
      const a = rows[top], b = rows[end];
      if (b <= a) return;
      let k = a;
      for (; b - k >= 11; k += 11) for (let j = 0; j < 11; j++) put(P[k + j]);
      for (let j = b - 1; j >= k; j--) put(P[j]); // the last words, from the end back
      return;
    }
    let tr = (top * 320 + right) << 8, tl = (top * 320 + left) << 8;
    for (let r = top; r < end; r++, tr += ROW, tl += ROW) {
      let a = rows[r], e = rows[r + 1];
      if (a >= e) continue;
      if (left === 0) { // the right edge only: from the row's start, groups of six
        let gaveUp = false;
        while (e - a >= 6) {
          let ok = false;
          for (let j = 0; j < 6; j++) { const p = P[a++]; ok = tr >= p; if (ok) put(p); }
          if (!ok) { gaveUp = true; break; }
        }
        if (!gaveUp) for (let j = e - 1; j >= a; j--) if (tr >= P[j]) put(P[j]);
      } else if (right === 0) { // the left edge only: from the row's end, groups of six
        let gaveUp = false;
        while (e - a >= 6) {
          e -= 6;
          let ok = false;
          for (let j = 0; j < 6; j++) { const p = P[e + j]; ok = tl <= p; if (ok) put(p); }
          if (!ok) { gaveUp = true; break; }
        }
        if (!gaveUp) for (let j = a; j < e; j++) if (tl <= P[j]) put(P[j]);
      } else { // both edges: from the row's start, groups of five
        let gaveUp = false;
        while (e - a >= 5) {
          let ok = false;
          for (let j = 0; j < 5; j++) { const p = P[a++]; ok = tr >= p && p >= tl; if (ok) put(p); }
          if (!ok) { gaveUp = true; break; }
        }
        if (!gaveUp) for (let j = e - 1; j >= a; j--) if (tr >= P[j] && P[j] >= tl) put(P[j]);
      }
    }
  }
}
