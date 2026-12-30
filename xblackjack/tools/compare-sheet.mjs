// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { createSurface, drawCard, drawCardBack } from '../public/src/draw.js';
import { CELL, readSheet } from './sheet.mjs';

const RANKS = 'A23456789TJQK';
const SUITS = 'cdhs';

/** The cards that differ from the original's sheet, with how many pixels. */
export function compareSheet(bytes) {
  const sheet = readSheet(bytes);
  const differences = [];
  const check = (name, column, row, draw) => {
    const surface = createSurface(CELL.width, CELL.height);
    draw(surface);
    let pixels = 0;
    for (let y = 0; y < CELL.height; y++) {
      for (let x = 0; x < CELL.width; x++) {
        const i = (y * CELL.width + x) * 4;
        const want = sheet.at(column * CELL.width + x, row * CELL.height + y);
        if (want.some((value, k) => surface.data[i + k] !== value)) pixels++;
      }
    }
    if (pixels) differences.push({ name, pixels });
  };
  for (let suit = 0; suit < 4; suit++) {
    for (let rank = 0; rank < 13; rank++) {
      check(RANKS[rank] + SUITS[suit], rank, suit, (s) => drawCard(s, 1, 1, rank, suit));
    }
  }
  check('back', 13, 0, (s) => drawCardBack(s, 1, 1));
  return differences;
}
