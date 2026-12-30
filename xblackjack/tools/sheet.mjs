// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reads the PPM written by tools/oracle/cards.c.

/** One card's place on the sheet; the card itself starts at (1, 1) in it. */
export const CELL = { width: 81, height: 125, columns: 14, rows: 4 };

export function readSheet(file) {
  const header = file.toString('latin1', 0, 32).match(/^P6\n(\d+) (\d+)\n255\n/);
  const width = Number(header[1]);
  const height = Number(header[2]);
  const data = file.subarray(header[0].length);
  if (width !== CELL.width * CELL.columns || height !== CELL.height * CELL.rows) throw new Error('not a card sheet');
  return {
    width,
    height,
    data,
    at: (x, y) => [...data.subarray((y * width + x) * 3, (y * width + x) * 3 + 3)],
  };
}
