// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from src/sdlwin.c (Tim Martin, 2003): how one square is drawn, in
// the normal view with the grid, which is how the game starts, with the
// highlights and prices of the tool in hand.

import { drawText } from './font.js';
import { ACTION, SPECIAL } from './tools.js';

const OWNER_COLOURS = [
  [255, 255, 255], [60, 175, 80], [255, 255, 0], [255, 75, 125], [125, 100, 255], [255, 0, 255],
];

/** The corner heights as seen on the screen: top left, top right, bottom right, bottom left. */
function corners(map, x, y, dirview) {
  const square = map.heights.square(x, y);
  return [0, 1, 2, 3].map((i) => square[(i - dirview + 4) % 4]);
}

/** The four neighbours as seen on the screen: above, right, below, left. */
function neighbours(map, x, y, dirview) {
  const around = map.around(x, y);
  return [0, 1, 2, 3].map((i) => around[(i + dirview) % 4]);
}

/** A building is drawn from one of its corners, the one nearest the viewer's side. */
function drawnHere(map, x, y, sizex, sizey, dirview) {
  const [left, top] = map.tileTop(x, y);
  const right = left + sizex - 1;
  const bottom = top + sizey - 1;
  return x === [right, right, left, left][dirview] && y === [bottom, top, top, bottom][dirview];
}

/**
 * The outline of a square, or of the block of squares a building stands on.
 * A block that is not square is not the original's: see specs/port-map.md.
 */
function outline(screen, sx, sy, sizex, sizey, [tl, tr, br, bl]) {
  const { tilex, tiley, tileheight } = screen;
  if (sizex !== sizey) {
    // It covers the ground the other way round when seen from a quarter turn.
    const [across, down] = screen.dirview % 2 ? [sizey, sizex] : [sizex, sizey];
    const base = sy - Math.trunc(((across + down - 2) * tiley) / 2);
    const top = sx + Math.trunc(((down - across) * tilex) / 2) + tilex / 2;
    return {
      topx: top,
      rightx: top + Math.trunc((across * tilex) / 2),
      leftx: top - Math.trunc((down * tilex) / 2),
      botx: top + Math.trunc(((across - down) * tilex) / 2),
      topy: base - tl * tileheight,
      righty: base + Math.trunc((across * tiley) / 2) - tr * tileheight,
      lefty: base + Math.trunc((down * tiley) / 2) - bl * tileheight,
      boty: base + Math.trunc(((across + down) * tiley) / 2) - br * tileheight,
    };
  }
  const x = sx + (sizey - sizex) * tilex;
  return {
    topx: x + tilex / 2,
    rightx: x + Math.trunc((tilex * (1 + sizex)) / 2),
    leftx: x - Math.trunc((tilex * (sizey - 1)) / 2),
    botx: x + Math.trunc((tilex * (1 + sizex - sizey)) / 2),
    topy: sy - tl * tileheight,
    righty: sy + Math.trunc((tiley * sizex) / 2) - tr * tileheight,
    lefty: sy + Math.trunc((tiley * sizey) / 2) - bl * tileheight,
    boty: sy + Math.trunc((tiley * (sizex + sizey)) / 2) - br * tileheight,
  };
}

/** Every square that draws something, in drawing order. */
export function eachDrawn(screen, tiles, visit) {
  const { map, dirview } = screen;
  screen.eachSquare((x, y, sx, sy) => {
    const obj = map.at(x, y);
    const [sizex, sizey] = tiles.size(obj);
    if (!drawnHere(map, x, y, sizex, sizey, dirview)) return;
    const height = corners(map, x, y, dirview);
    visit({ x, y, sx, sy, obj, sizex, sizey, height, shape: outline(screen, sx, sy, sizex, sizey, height) });
  });
}

const BLACK = [0, 0, 0];
const RED = [255, 0, 0];

/** set_alpha(): how much of a picture shows over a highlighted square. */
function opacity(special) {
  let alpha = 255;
  if (special & SPECIAL.INVALID) alpha -= 100;
  if (special & SPECIAL.CURSOR) alpha -= 100;
  if (special & SPECIAL.SELECTED) alpha -= 60;
  return Math.max(alpha, 100);
}

/** The four corners in the order DoFilledPolygon() takes them. */
const cornersOf = (s) => [s.leftx, s.lefty, s.topx, s.topy, s.rightx, s.righty, s.botx, s.boty];

/** What lies under the picture of a square that the tool marks. */
function highlight(frame, tools, x, y, shape) {
  const special = tools.special(x, y);
  const flattening = tools.activity === ACTION.FLATTEN;
  if (special || (flattening && tools.listed(x, y))) {
    frame.fill(cornersOf(shape), special & SPECIAL.INVALID ? RED : BLACK);
  }
}

function drawSquare(frame, screen, tiles, pictures, square, tools) {
  const { map, dirview, level } = screen;
  const { x, y, sx, sy, obj, sizex, sizey, height, shape: s } = square;
  const alpha = tools ? opacity(tools.special(x, y)) : 255;
  if (tools) highlight(frame, tools, x, y, s);

  if (level < 3) {
    const colour = OWNER_COLOURS[map.ownerBits(x, y)] ?? OWNER_COLOURS[0];
    frame.line(s.leftx, s.lefty, s.topx, s.topy, colour);
    frame.line(s.topx, s.topy, s.rightx, s.righty, colour);
    frame.line(s.rightx, s.righty, s.botx, s.boty, colour);
    frame.line(s.botx, s.boty, s.leftx, s.lefty, colour);
  }

  const name = tiles.picture(obj, neighbours(map, x, y, dirview), height);
  if (name === null) return;
  const what = tiles.shape(name);
  if (what.colour) {
    frame.fill([s.leftx + 1, s.lefty, s.topx, s.topy + 1, s.rightx - 1, s.righty, s.botx, s.boty - 1], what.colour, alpha);
    return;
  }
  // A block that is not square, seen from a quarter turn, shows its picture
  // mirrored: the original has one picture for every direction.
  const turned = sizex !== sizey && dirview % 2 === 1;
  const picture = pictures.get(what, dirview, level, turned);
  if (what.pattern) {
    frame.pattern(cornersOf(s), picture, alpha);
    return;
  }
  const { tilex, tiley, tileheight } = screen;
  // The squares of the block that lie to the left of the one it is drawn from.
  const left = (dirview % 2 ? sizey : sizex) - 1;
  frame.blit(picture, 0, 0, picture.width, picture.height,
    sx - Math.trunc((left * tilex) / 2),
    sy - height[0] * tileheight - picture.extra - Math.trunc(((sizex - 1 + sizey - 1) * tiley) / 2),
    alpha);
}

/** display_land_value(): the price in the middle of a square. */
function drawPrice(frame, screen, tools, font, { x, y, shape: s }) {
  if (screen.level >= 2) return;
  const value = tools.price(x, y);
  if (value === null) return;
  const text = `$${value}`.slice(0, 9);
  drawText(frame, font, text,
    Math.trunc((s.leftx + s.rightx) / 2) - Math.trunc((text.length * font.wide) / 2),
    Math.trunc((s.lefty + s.righty) / 2) - 6);
}

/**
 * draw_grid() of src/callbacks.c: the whole window.
 * @param tools the Tools in use and the font of their prices, if any
 */
export function drawMap(frame, screen, tiles, pictures, tools = null, font = null) {
  frame.clear();
  eachDrawn(screen, tiles, (square) => {
    drawSquare(frame, screen, tiles, pictures, square, tools);
    if (tools && font) drawPrice(frame, screen, tools, font, square);
  });
}

/** Whether screen_viewarea_set() would give this point to a square. */
function covers(s, px, py) {
  if (py < s.topy || py >= s.boty) return false;
  const upper = py < s.lefty;
  const slope = (sign, dx, dy) => Math.fround((sign * Math.fround(dx)) / Math.fround(dy));
  const dy1 = upper ? slope(-1, s.topx - s.leftx, s.topy - s.lefty) : slope(1, s.botx - s.leftx, s.boty - s.lefty);
  const dy2 = upper ? slope(1, s.topx - s.rightx, s.topy - s.righty) : slope(-1, s.botx - s.rightx, s.boty - s.righty);
  const start = Math.trunc(Math.fround(s.leftx + Math.fround((s.lefty - py) * dy1)));
  const end = Math.trunc(Math.fround(s.rightx - Math.fround((s.righty - py) * dy2)));
  return px >= start && px < end;
}

/**
 * The square under each of some points of the window, or null. The original has
 * no answer for a point outside its window; it reads past its table.
 */
export function squaresAt(screen, tiles, points) {
  const found = points.map(() => null);
  eachDrawn(screen, tiles, ({ x, y, shape }) => {
    for (let i = 0; i < points.length; i++) {
      const [px, py] = points[i];
      if (px >= 0 && px < screen.width && py >= 0 && py < screen.height && covers(shape, px, py)) found[i] = [x, y];
    }
  });
  return found;
}

export const squareAt = (screen, tiles, px, py) => squaresAt(screen, tiles, [[px, py]])[0];
