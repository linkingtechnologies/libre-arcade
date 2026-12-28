// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The picture: what ANTIC and GTIA make of the game's memory, limited to what Ant-Eater uses
// (modes 4, 6 and 7, blank lines, display list interrupts, players, missiles, collisions).
// The two display list interrupt routines are the game's own (BL1ANT), ported here.

import * as D from './data.js';

export const WIDTH = 160, HEIGHT = 240;

// the parts of the cartridge the display reads
const ROM = [
  [0xac00, D.DSPLIST], [0xac30, D.AUXLIST], [0xac50, D.DSP2LIST], [D.TITLELIST_ADDRESS, D.TITLELIST],
  [0xbc00, D.CAPITALS_FONT], [0xe000, D.CAPITALS_FONT],   // the OS font is replaced by the game's capitals
];

function peek(ram, address) {
  if (address < ram.length) return ram[address];
  for (const [base, bytes] of ROM) if (address >= base && address < base + bytes.length) return bytes[address - base];
  return 0;
}

// latched: the registers as the vertical blank leaves them
// { dl, chbase, dmactl, prior, colors: 9 bytes }; hpos: 8 bytes; gractl
export function render(ram, latched, hpos, gractl, picture, hits) {
  const colors = Uint8Array.from(latched.colors);   // players 0-3, playfield 0-3, background
  let chbase = latched.chbase, dl = latched.dl, screen = 0, mode = null, row = 0, ended = false;
  let second = false, dlvar = 0, dma = 0, interrupts = 0;
  const next = () => { const v = peek(ram, dl); dl = (dl + 1) & 0xffff; return v; };
  const field = new Int8Array(WIDTH), who = new Uint8Array(WIDTH), mis = new Uint8Array(WIDTH);

  const interrupt = () => {
    interrupts++;
    if (!second) {                                  // DLINT
      chbase = 0x2a;
      colors[8] = D.SKYTAB[dlvar];
      dlvar++;
      if (dlvar === 4) { dlvar = 0; second = true; }
      return;
    }
    dlvar++;                                        // DL2INT
    let index = dlvar;
    if (dlvar === 8) { dlvar = 0; second = false; index = -1; }
    if (index === 2) colors[8] = 0;
    colors[5] = index < 0 ? D.DLDAT_OVERRUN[0] : D.DLDAT[index];
  };

  for (let y = 0; y < HEIGHT; y++) {
    if (!ended && (latched.dmactl & 0x20) && (!mode || row >= mode.h)) {
      const op = next(), m = op & 15;
      dma += 1; row = 0;
      if (m === 0) mode = { m: 0, h: ((op >> 4) & 7) + 1, dli: op & 128 };
      else if (m === 1) { dma += 2; dl = peek(ram, dl) | peek(ram, dl + 1) << 8; if (op & 64) ended = true; mode = { m: 0, h: 1, dli: op & 128 }; }
      else {
        if (op & 64) { screen = next(); screen |= next() << 8; dma += 2; }
        const n = m === 4 ? 40 : 20;
        mode = { m, h: m === 7 ? 16 : 8, n, at: screen, dli: op & 128 };
        screen += n;
      }
    }
    const line = y * WIDTH;
    picture.fill(colors[8], line, line + WIDTH);
    field.fill(-1);
    if (mode && mode.m) {
      dma += mode.n * (row === 0 ? 2 : 1);
      const sub = mode.m === 7 ? row >> 1 : row;
      for (let c = 0; c < mode.n; c++) {
        const ch = peek(ram, mode.at + c);
        if (mode.m === 4) {
          const bits = peek(ram, ((chbase & 0xfc) << 8) + (ch & 127) * 8 + sub);
          for (let i = 0; i < 4; i++) {
            let v = (bits >> (6 - 2 * i)) & 3;
            if (!v) continue;
            v = v === 3 && ch & 128 ? 3 : v - 1;
            picture[line + c * 4 + i] = colors[4 + v]; field[c * 4 + i] = v;
          }
        } else {
          const bits = peek(ram, ((chbase & 0xfe) << 8) + (ch & 63) * 8 + sub), v = ch >> 6;
          for (let i = 0; i < 8; i++) if (bits & (128 >> i)) { picture[line + c * 8 + i] = colors[4 + v]; field[c * 8 + i] = v; }
        }
      }
    }
    if (gractl && (latched.dmactl & 0x0c)) {
      const scan = y + 8;
      who.fill(0); mis.fill(0);
      for (let p = 0; p < 4; p++) {
        const bits = ram[0x2400 + p * 0x100 + scan];
        for (let i = 0; i < 8; i++) { const x = hpos[p] - 48 + i; if (bits & (128 >> i) && x >= 0 && x < WIDTH) who[x] |= 1 << p; }
        const mb = (ram[0x2300 + scan] >> (p * 2)) & 3;
        for (let i = 0; i < 2; i++) { const x = hpos[4 + p] - 48 + i; if (mb & (2 >> i) && x >= 0 && x < WIDTH) mis[x] |= 1 << p; }
      }
      const fifth = latched.prior & 0x10;
      for (let x = 0; x < WIDTH; x++) {
        if (!who[x] && !mis[x]) continue;
        for (let p = 0; p < 4; p++) {
          // $D000 missile-playfield, $D004 player-playfield, $D008 missile-player, $D00C player-player
          if (who[x] & (1 << p)) { if (field[x] >= 0) hits[4 + p] |= 1 << field[x]; hits[12 + p] |= who[x] & ~(1 << p); }
          if (mis[x] & (1 << p)) { if (field[x] >= 0) hits[p] |= 1 << field[x]; hits[8 + p] |= who[x]; }
        }
        if (mis[x]) picture[line + x] = fifth ? colors[7] : colors[31 - Math.clz32(mis[x] & -mis[x])];
        if (who[x]) picture[line + x] = colors[31 - Math.clz32(who[x] & -who[x])];
      }
    }
    if (mode && row === mode.h - 1 && mode.dli) interrupt();
    if (mode && !ended) row++; else if (ended) mode = null;
  }
  return { dma, interrupts };
}
