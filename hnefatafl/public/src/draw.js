// SPDX-FileCopyrightText: 2013-2014 Alexander Söderlund
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: ISC
//
// Draws the board as the X window of the original does (uicx/xlib/uixpaint.c). It draws on a
// surface with two calls, picture(name, x, y) and fill(colour, x, y, width, height), so the page
// and the comparison with the original use the same code.

export const THEMES = { 20: 14, 30: 22, 40: 30, 50: 38 }; // square size: piece size
export const WHITE = '#ffffff';
export const RED = '#ff0000';

export const pictureNames = (rules) => [
  ...new Set([
    ...rules.squareTypes.filter(Boolean).map((type) => `s${pad(type.uiBit || type.bit)}`),
    ...rules.pieceTypes.filter(Boolean).map((type) => `p${pad(type.uiBit || type.bit)}`),
  ]),
];

const pad = (bit) => String(bit).padStart(3, '0');

// A one-pixel outline of a square of side size.
function outline(surface, colour, x, y, size) {
  surface.fill(colour, x, y, size, 1);
  surface.fill(colour, x, y + size - 1, size, 1);
  surface.fill(colour, x, y + 1, 1, size - 2);
  surface.fill(colour, x + size - 1, y + 1, 1, size - 2);
}

// A straight line along a row or a column, both ends included.
function line(surface, colour, x1, y1, x2, y2) {
  surface.fill(colour, Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1) + 1, Math.abs(y2 - y1) + 1);
}

// The eight short red strokes in the corners that mark a move.
function brackets(surface, x, y, size) {
  const part = 6;
  const step = (size - 1) / part;
  const near = Math.trunc(step);
  const far = Math.trunc(step * (part - 1));
  const end = size - 1;
  line(surface, RED, x, y, x + near, y);
  line(surface, RED, x, y, x, y + near);
  line(surface, RED, x, y + end, x, y + far);
  line(surface, RED, x, y + end, x + near, y + end);
  line(surface, RED, x + end, y, x + end, y + near);
  line(surface, RED, x + end, y, x + far, y);
  line(surface, RED, x + end, y + end, x + end, y + far);
  line(surface, RED, x + end, y + end, x + far, y + end);
}

// view: { selected: position or -1, marked: positions, last: [from, to] or null }
export function drawBoard(surface, rules, pieces, theme, view) {
  const size = Number(theme);
  const inset = (size - THEMES[theme]) / 2;
  const marked = new Set(view.marked);

  const overlay = (pos, x, y) => {
    if (pos === view.selected) outline(surface, WHITE, x, y, size);
    if (marked.has(pos)) brackets(surface, x, y, size);
  };

  for (let pos = 0; pos < rules.length; pos += 1) {
    const x = (pos % rules.width) * size;
    const y = Math.floor(pos / rules.width) * size;
    const square = rules.squareType[rules.squares[pos]];
    if (square) {
      surface.picture(`s${pad(square.uiBit || square.bit)}`, x, y);
      overlay(pos, x, y);
    }
    const piece = rules.pieceType[pieces[pos]];
    if (piece) {
      surface.picture(`p${pad(piece.uiBit || piece.bit)}`, x + inset, y + inset);
      overlay(pos, x, y);
    }
  }

  if (view.last) {
    const half = Math.trunc(size / 2);
    const [a, b] = view.last.map((pos) => [(pos % rules.width) * size + half, Math.floor(pos / rules.width) * size + half]);
    line(surface, RED, a[0], a[1], b[0], b[1]);
  }
}
