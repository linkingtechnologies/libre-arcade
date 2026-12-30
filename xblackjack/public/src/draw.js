// SPDX-FileCopyrightText: 1992 Kirk Erickson and Silicon Graphics Inc.
// SPDX-FileCopyrightText: 1990 Heather Rose and Sun Microsystems, Inc.
// SPDX-FileCopyrightText: 1990 David Lemke and Network Computing Devices Inc.
// SPDX-FileCopyrightText: 1989 Donald R. Woods and Sun Microsystems, Inc.
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Draw.c of xblackjack 2.2, translated: it draws into an array of RGBA pixels
// instead of an X window, pixel for pixel like the original.
// The original's notice is in ../CREDITS.md.

import { BITMAPS } from './bitmaps.js';
import { SHAPES } from './shapes.js';

export const CARD_WIDTH = 79;
export const CARD_HEIGHT = 123;

const FACECARD_WIDTH = 47;
const FACECARD_HEIGHT = 92;
const RANK_X = 4;
const RANK_Y = 7;
const SMALL_X = 4;
const SMALL_Y = 14 + RANK_Y + 3;
const MID_X = 39;
const MID_Y = 61;
const COL1 = Math.floor((3 * CARD_WIDTH) / 10);
const COL3 = Math.floor((7 * CARD_WIDTH) / 10);
const ROW1 = Math.floor(CARD_HEIGHT / 5);
const ROW2 = Math.floor((2 * CARD_HEIGHT) / 5);
const ROW3 = Math.floor(CARD_HEIGHT / 2);
const ROW4 = CARD_HEIGHT - ROW2;
const ROW5 = CARD_HEIGHT - ROW1;
const SEVEN_Y = Math.floor((7 * CARD_HEIGHT) / 20);
const EIGHT_Y = CARD_HEIGHT - SEVEN_Y;
const TEN_Y1 = Math.floor((3 * CARD_HEIGHT) / 10);
const TEN_Y2 = CARD_HEIGHT - TEN_Y1;

export const BLACK = [0, 0, 0];
export const WHITE = [255, 255, 255];
export const RED = [204, 0, 0];
export const TABLE = [34, 139, 34]; // "Forest Green"
const BACK = [46, 139, 87]; // "Sea Green"

// Card.h's suit numbers: clubs, diamonds, hearts, spades.
const SUITS = ['club', 'diamond', 'heart', 'spade'];
const LETTERS = ['c', 'd', 'h', 's'];
const FACES = { 10: 'jack', 11: 'queen', 12: 'king' };
// draw_pip() shifts these suits by a pixel.
const PIP_SHIFT = { spade: [0, 0], diamond: [1, 0], heart: [0, 1], club: [0, 1] };

const decoded = new Map();

function bitmap(name) {
  let found = decoded.get(name);
  if (!found) {
    const [width, height, text] = BITMAPS[name];
    const bytes = atob(text);
    const stride = Math.ceil(width / 8);
    const bits = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) bits[y * width + x] = (bytes.charCodeAt(y * stride + (x >> 3)) >> (x & 7)) & 1;
    }
    found = { width, height, bits };
    decoded.set(name, found);
  }
  return found;
}

/** A picture: `data` is width*height RGBA bytes. */
export function createSurface(width, height, color = TABLE) {
  const surface = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  clear(surface, color);
  return surface;
}

export function clear(surface, color = TABLE) {
  const { data } = surface;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = color[0];
    data[i + 1] = color[1];
    data[i + 2] = color[2];
    data[i + 3] = 255;
  }
}

function set(surface, x, y, color) {
  if (x < 0 || y < 0 || x >= surface.width || y >= surface.height) return;
  const i = (y * surface.width + x) * 4;
  surface.data[i] = color[0];
  surface.data[i + 1] = color[1];
  surface.data[i + 2] = color[2];
}

// XCopyPlane(): the 1 bits take the foreground, the 0 bits are painted white.
// `turn` is 'flip' (upside down) or 'rotate' (by half a turn).
function copyPlane(surface, name, x, y, color, turn) {
  const { width, height, bits } = bitmap(name);
  for (let j = 0; j < height; j++) {
    const row = turn ? height - 1 - j : j;
    for (let i = 0; i < width; i++) {
      const column = turn === 'rotate' ? width - 1 - i : i;
      set(surface, x + i, y + j, bits[row * width + column] ? color : WHITE);
    }
  }
}

function pip(surface, suit, color, x, y, turn) {
  const name = SUITS[suit];
  const { width, height } = bitmap(name);
  const [dx, dy] = PIP_SHIFT[name];
  copyPlane(surface, name, x + dx - (width >> 1), y + dy - (height >> 1), color, turn);
}

/** XDrawRectangle(): one pixel larger each way than its width and height. */
function rectangle(surface, x, y, width, height, color) {
  for (let i = 0; i <= width; i++) {
    set(surface, x + i, y, color);
    set(surface, x + i, y + height, color);
  }
  for (let j = 0; j <= height; j++) {
    set(surface, x, y + j, color);
    set(surface, x + width, y + j, color);
  }
}

function outline(surface, shape, x, y, tile) {
  let j = -1;
  for (const [count, line] of shape) {
    for (let n = 0; n < count; n++, j++) {
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '#') set(surface, x + i - 1, y + j, BLACK);
        else if (c === '.') set(surface, x + i - 1, y + j, WHITE);
        else if (c === 't') set(surface, x + i - 1, y + j, tile(x + i - 1, y + j));
      }
    }
  }
}

/** draw_cardback(): the pattern's tile is centred on the card. */
export function drawCardBack(surface, x, y) {
  const { width, height, bits } = bitmap('logo');
  const originX = x + Math.floor((CARD_WIDTH - width) / 2);
  const originY = y + Math.floor((CARD_HEIGHT - height) / 2);
  const mod = (a, b) => ((a % b) + b) % b;
  outline(surface, SHAPES.back, x, y, (px, py) =>
    bits[mod(py - originY, height) * width + mod(px - originX, width)] ? BACK : WHITE);
}

/** draw_card(). `rank` is 0 (ace) to 12 (king), `suit` as in Card.h. */
export function drawCard(surface, x, y, rank, suit) {
  const color = suit === 1 || suit === 2 ? RED : BLACK;
  const up = (dx, dy) => pip(surface, suit, color, x + dx, y + dy);
  const down = (dx, dy) => pip(surface, suit, color, x + dx, y + dy, 'flip');
  const two = () => {
    up(MID_X, ROW1);
    down(MID_X, ROW5);
  };
  const four = () => {
    for (const column of [COL1, COL3]) {
      up(column, ROW1);
      down(column, ROW5);
    }
  };
  const six = () => {
    up(COL1, ROW1);
    up(COL3, ROW1);
    up(COL1, ROW3);
    down(COL1, ROW5);
    up(COL1, ROW3);
    up(COL3, ROW3);
    down(COL3, ROW5);
  };
  const eight = () => {
    up(COL1, ROW1);
    up(COL3, ROW1);
    for (const column of [COL1, COL3]) {
      up(column, ROW2);
      down(column, ROW4);
      down(column, ROW5);
    }
  };

  outline(surface, SHAPES.face, x, y);

  if (rank >= 10) {
    const left = x + Math.floor((CARD_WIDTH - FACECARD_WIDTH) / 2);
    const top = y + Math.floor((CARD_HEIGHT - FACECARD_HEIGHT) / 2);
    copyPlane(surface, `${FACES[rank]}_${LETTERS[suit]}`, left, top, color);
    rectangle(surface, left, top, FACECARD_WIDTH, FACECARD_HEIGHT, color);
  } else if (rank === 9) {
    up(MID_X, TEN_Y1);
    down(MID_X, TEN_Y2);
    eight();
  } else if (rank === 8) {
    up(MID_X, MID_Y);
    eight();
  } else if (rank >= 5) {
    if (rank === 7) down(MID_X, EIGHT_Y);
    if (rank >= 6) up(MID_X, SEVEN_Y);
    six();
  } else if (rank >= 3) {
    if (rank === 4) up(MID_X, MID_Y);
    four();
  } else if (rank >= 1) {
    if (rank === 2) up(MID_X, MID_Y);
    two();
  } else {
    const name = suit === 3 ? 'spade_lg' : SUITS[suit];
    const { width, height } = bitmap(name);
    copyPlane(surface, name, x + MID_X - (width >> 1), y + MID_Y - (height >> 1), color);
  }

  // The rank and the small suit, again upside down in the opposite corner.
  const index = `rank_${rank}`;
  const { width: rankWidth, height: rankHeight } = bitmap(index);
  copyPlane(surface, index, x + RANK_X, y + RANK_Y, color);
  copyPlane(surface, index, x + CARD_WIDTH - rankWidth - RANK_X, y + CARD_HEIGHT - rankHeight - RANK_Y, color,
    'rotate');

  const small = `${SUITS[suit]}_sm`;
  const { width, height } = bitmap(small);
  const left = SUITS[suit] === 'diamond' ? x + 1 : x;
  copyPlane(surface, small, left + SMALL_X, y + SMALL_Y, color);
  copyPlane(surface, small, left + CARD_WIDTH - width - SMALL_X, y + CARD_HEIGHT - height - SMALL_Y, color, 'flip');
}

/** card_x(): where the n-th card of a hand goes, in an area `width` wide. */
export function cardX(n, width) {
  if (width >= 10 + 7 * (10 + CARD_WIDTH)) return 10 + (n - 1) * (10 + CARD_WIDTH);
  return 10 + Math.trunc(((n - 1) * (width - 20 - CARD_WIDTH)) / 6);
}

/** card_y(). */
export const cardY = (height) => Math.trunc((height - CARD_HEIGHT) / 2);

/** Draws one card area from the game's steps, "n:suit:rank" or "n:back". */
export function drawArea(surface, steps) {
  clear(surface);
  const y = cardY(surface.height);
  for (const step of steps) {
    const [n, suit, rank] = step.split(':');
    const x = cardX(Number(n), surface.width);
    if (suit === 'back') drawCardBack(surface, x, y);
    else drawCard(surface, x, y, Number(rank), Number(suit));
  }
}
