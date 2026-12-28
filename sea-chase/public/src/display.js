// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The picture of the game's three screens, one Atari colour byte per colour clock, 160 by 240. It also
// fills the collision registers: the original has no hit boxes, it asks the video chip which pixels met,
// so drawing is part of the rules.

import { TITLE_SCREEN } from './data.js';
import { textFont } from './font.js';
import { TABLES } from './tables.js';

export const WIDTH = 160, HEIGHT = 240;
const TOP = 8;                                    // scan line of the first line here
const LEFT = 48;                                  // hardware position of the left edge of the playfield
const font = textFont();

// A display list: lines of the picture, each from a piece of screen memory.
function lines(list) {
  const out = [];
  for (let [mode, source, offset, count = 1] of list) {
    for (let i = 0; i < count; i++) {
      const height = mode === 0 ? source : mode === 5 || mode === 7 ? 16 : 8;
      for (let row = 0; row < height; row++) out.push({ mode, source, offset, row });
      offset += mode >= 6 ? 20 : 40;
    }
  }
  return out;
}
const LISTS = {                                   // DLIST, DSPLST, AUXLIST ([0, n] is n blank lines)
  game: lines([[0, 24], [6, 'status', 0, 2], [5, 'screen', 0, 10], [4, 'screen', 400], [0, 3], [4, 'screen', 440]]),
  title: lines([[0, 24], [7, 'title', 0, 11], [0, 3], [6, 'difficulty', 0]]),
  message: lines([[0, 24], [6, 'status', 0, 2], [7, 'aux', 0], [6, 'aux', 20], [7, 'aux', 40, 6]]),
};

// Where the two display list interrupts of the game's screen take effect.
const BELOW_STATUS = 40;                          // DLINT: the game's characters, the ship's position
const BELOW_SHIP = 72;                            // DLINT2: the drones' position and colour
// The main program repaints the sky on these lines (SKYTAB, in half scan lines).
const SKY = TABLES.SKYTAB.map((half, i) => [half * 2 - TOP + 1, TABLES.SKYCOL[i]]);

const who = new Uint8Array(256), shot = new Uint8Array(256);
const field = new Int8Array(WIDTH), row = new Uint8Array(WIDTH);

export function render(g) {
  const list = LISTS[g.hw.dlist];
  const colours = Uint8Array.from(g.hw.colours);    // [players 0-3, playfield 0-3, background]
  const game = g.hw.dlist === 'game';
  let chbas = g.hw.chbas, sky = 0;
  // while a submarine explodes, the main program makes background and water flash
  const hurt = g.painting && g.subex ? TABLES.BAKDAT[(g.clock & 8) >> 3] : -1;
  if (hurt >= 0) { colours[8] = hurt; colours[6] = hurt; }
  const players = g.gractl & 2 && g.hw.dmactl & 8, missiles = g.gractl & 1 && g.hw.dmactl & 0x0c;

  for (let y = 0; y < HEIGHT; y++) {
    if (game && g.dli) {
      if (y === BELOW_STATUS) { chbas = 'game'; g.hposp[2] = g.sx1; g.hposp[3] = g.sx2; }
      if (y === BELOW_SHIP) {
        if (hurt < 0) colours[6] = g.clock;
        g.hposp[2] = g.dx[0]; g.hposp[3] = g.dx[1];
        colours[2] = 0x4a; colours[3] = 0x4a;
      }
    }
    if (g.painting && hurt < 0) while (sky < SKY.length && y >= SKY[sky][0]) colours[8] = SKY[sky++][1];

    row.fill(colours[8]);
    field.fill(-1);
    const line = list?.[y];
    if (line && line.mode) drawLine(g, line, colours, chbas);
    if (players || missiles) drawObjects(g, y + TOP, colours, players, missiles);
    g.frame.set(row, y * WIDTH);
  }
}

function drawLine(g, line, colours, chbas) {
  const memory = line.source === 'screen' ? g.screen : line.source === 'status' ? g.status
    : line.source === 'aux' ? g.aux : line.source === 'difficulty' ? g.difficultyLine : TITLE_SCREEN;
  const glyphs = chbas === 'game' ? g.chars : chbas === 'title' ? g.titleChars : font;
  const sub = line.mode === 5 || line.mode === 7 ? line.row >> 1 : line.row;
  if (line.mode < 6) {                            // forty characters of four two-wide pixels
    for (let c = 0; c < 40; c++) {
      const ch = memory[line.offset + c];
      // the game's set starts at glyph $40: the glyphs below it are read out of the screen itself
      const n = ch & 0x7f;
      const bits = chbas !== 'game' ? glyphs[n * 8 + sub] : n >= 0x40 ? glyphs[(n - 0x40) * 8 + sub] : g.screen[n * 8 + sub];
      for (let i = 0; i < 4; i++) {
        let v = (bits >> (6 - 2 * i)) & 3;
        if (!v) continue;
        v = v === 3 && ch & 0x80 ? 3 : v - 1;
        const x = c * 4 + i * 2;
        row[x] = colours[4 + v]; row[x + 1] = colours[4 + v];
        field[x] = v; field[x + 1] = v;
      }
    }
  } else {                                        // twenty characters of one colour each
    for (let c = 0; c < 20; c++) {
      const ch = memory[line.offset + c], v = ch >> 6;
      const bits = glyphs[(ch & 63) * 8 + sub];
      for (let i = 0; i < 8; i++) {
        if (bits & (128 >> i)) { row[c * 8 + i] = colours[4 + v]; field[c * 8 + i] = v; }
      }
    }
  }
}

function drawObjects(g, scan, colours, players, missiles) {
  who.fill(0);
  shot.fill(0);
  for (let p = 0; p < 4; p++) {
    if (players) {
      const bits = g.pm[0x100 + p * 0x100 + scan], x = g.hposp[p];
      for (let i = 0; i < 8; i++) if (bits & (128 >> i) && x + i < 256) who[x + i] |= 1 << p;
    }
    if (missiles) {
      const bits = (g.pm[scan] >> (p * 2)) & 3, x = g.hposm[p];
      for (let i = 0; i < 2; i++) if (bits & (2 >> i) && x + i < 256) shot[x + i] |= 1 << p;
    }
  }
  const c = g.coll;
  for (let h = 34; h < 222; h++) {                // outside this the beam is blanked: no collisions
    if (!(who[h] | shot[h])) continue;
    const x = h - LEFT, under = x >= 0 && x < WIDTH ? field[x] : -1;
    for (let p = 0; p < 4; p++) {
      if (who[h] & (1 << p)) { if (under >= 0) c.ppf[p] |= 1 << under; c.ppl[p] |= who[h] & ~(1 << p); }
      if (shot[h] & (1 << p)) { if (under >= 0) c.mpf[p] |= 1 << under; c.mpl[p] |= who[h]; }
    }
    if (x < 0 || x >= WIDTH) continue;
    const shown = who[h] | shot[h];
    const p = 31 - Math.clz32(shown & -shown);    // the lowest numbered one wins
    // PRIOR 2, the game's: players 0 and 1 pass in front of the scenery, 2 and 3 behind it
    if (under < 0 || p < 2 || !(g.hw.prior & 2)) row[x] = colours[p];
  }
}
