// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Lettering and ornament drawn for this port. The original takes its status line and messages from the
// Atari ROM character set, and frames its title with boxed letters "R" that read as the publisher's mark;
// neither is used here.

// Seven rows of five dots per glyph, widened by one dot so that the strokes are two dots thick.
const DOTS = {
  ' ': '00 00 00 00 00 00 00', ':': '00 04 04 00 04 04 00', '!': '04 04 04 04 04 00 04', '-': '00 00 00 1F 00 00 00',
  '.': '00 00 00 00 00 0C 0C', '?': '0E 11 01 02 04 00 04',
  0: '0E 11 13 15 19 11 0E', 1: '04 0C 04 04 04 04 0E', 2: '0E 11 01 02 04 08 1F', 3: '1F 02 04 02 01 11 0E',
  4: '02 06 0A 12 1F 02 02', 5: '1F 10 1E 01 01 11 0E', 6: '06 08 10 1E 11 11 0E', 7: '1F 01 02 04 08 08 08',
  8: '0E 11 11 0E 11 11 0E', 9: '0E 11 11 0F 01 02 0C',
  A: '0E 11 11 1F 11 11 11', B: '1E 11 11 1E 11 11 1E', C: '0E 11 10 10 10 11 0E', D: '1C 12 11 11 11 12 1C',
  E: '1F 10 10 1E 10 10 1F', F: '1F 10 10 1E 10 10 10', G: '0E 11 10 17 11 11 0F', H: '11 11 11 1F 11 11 11',
  I: '0E 04 04 04 04 04 0E', J: '07 02 02 02 02 12 0C', K: '11 12 14 18 14 12 11', L: '10 10 10 10 10 10 1F',
  M: '11 1B 15 15 11 11 11', N: '11 11 19 15 13 11 11', O: '0E 11 11 11 11 11 0E', P: '1E 11 11 1E 10 10 10',
  Q: '0E 11 11 11 15 12 0D', R: '1E 11 11 1E 14 12 11', S: '0F 10 10 0E 01 01 1E', T: '1F 04 04 04 04 04 04',
  U: '11 11 11 11 11 11 0E', V: '11 11 11 11 11 0A 04', W: '11 11 11 15 15 15 0A', X: '11 11 0A 04 0A 11 11',
  Y: '11 11 11 0A 04 04 04', Z: '1F 01 02 04 08 10 1F',
};

// The 64 glyphs of screen codes 0-63 (ASCII $20-$5F), eight bytes each.
export function textFont() {
  const font = new Uint8Array(1024);
  for (const [ch, rows] of Object.entries(DOTS)) {
    const at = (ch.charCodeAt(0) - 32) * 8;
    rows.split(' ').forEach((hex, y) => {
      const v = parseInt(hex, 16);
      font[at + y] = (v << 2) | (v << 1);
    });
  }
  return font;
}

// The title's frame: a ring buoy in each of the four glyphs (screen codes 7-10) that the original
// scrolls up, left, right and down.
export const FRAME_GLYPH = [0x00, 0x3c, 0x66, 0x42, 0x42, 0x66, 0x3c, 0x00];
export const FRAME_CODES = [7, 8, 9, 10];
