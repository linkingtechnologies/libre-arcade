// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Where the parts of the 320 x 212 screen go on the page. A wide page shows the
// whole screen. A tall one, such as a phone held upright, shows a level with the
// board across the top and the wanted board and the panel under it.

const whole = { x: 0, y: 0, width: 320, height: 212 };
// Source rectangles of a level: the largest board is 12 cells with its border.
const BOARD = { x: 9, y: 9, width: 194, height: 194 };
const TARGET = { x: 209, y: 12, width: 98, height: 100 };
const PANEL = { x: 209, y: 112, width: 98, height: 100 };
// The letter boards leave the sides of the screen empty.
const LETTERS = { x: 28, y: 6, width: 264, height: 200 };

/**
 * The pieces to draw for a `view` in a space of `width` x `height`: the size of
 * the whole drawing and, for each piece, its source and where it goes, in the
 * same units.
 */
export function arrange(view, width, height) {
  const tall = height > width * 0.95;
  if (!tall) return fit(width, height, whole.width, whole.height, [{ from: whole, x: 0, y: 0, scale: 1 }]);
  if (view === 'letters') return fit(width, height, LETTERS.width, LETTERS.height, [{ from: LETTERS, x: 0, y: 0, scale: 1 }]);
  if (view !== 'game') return fit(width, height, whole.width, whole.height, [{ from: whole, x: 0, y: 0, scale: 1 }]);
  const across = TARGET.width + PANEL.width;
  return fit(width, height, BOARD.width, BOARD.height + (TARGET.height * BOARD.width) / across, [
    { from: BOARD, x: 0, y: 0, scale: 1 },
    { from: TARGET, x: 0, y: BOARD.height, scale: BOARD.width / across },
    { from: PANEL, x: (TARGET.width * BOARD.width) / across, y: BOARD.height, scale: BOARD.width / across },
  ]);
}

function fit(width, height, w, h, pieces) {
  const scale = Math.min(width / w, height / h);
  return {
    width: w * scale,
    height: h * scale,
    pieces: pieces.map(({ from, x, y, scale: s }) => ({
      from,
      x: x * scale,
      y: y * scale,
      width: from.width * s * scale,
      height: from.height * s * scale,
    })),
  };
}

/** The screen pixel under a point of the drawing, or null outside every piece. */
export function locate(layout, x, y) {
  for (const p of layout.pieces) {
    if (x < p.x || y < p.y || x >= p.x + p.width || y >= p.y + p.height) continue;
    return {
      x: Math.floor(p.from.x + ((x - p.x) * p.from.width) / p.width),
      y: Math.floor(p.from.y + ((y - p.y) * p.from.height) / p.height),
    };
  }
  return null;
}
