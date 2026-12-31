// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Shows the character screen on a canvas. A wide window shows all of it, 80 by
// 24. Where that would make the letters too small (a phone held upright), it
// shows the parts that matter one above the other: the level or the menu, then
// the rest.

import { XOFFSET, YOFFSET } from './npush.js';
import { BOLD, COLS, REVERSE, ROWS, pairOf } from './term.js';

// a character is twice as tall as it is wide
const RATIO = 2;
// below this width of a character, in CSS pixels, the parts are shown instead
export const SMALL = 6.5;
const MAP_WIDTH = 10;

// the colours of a text console: pairs are white, yellow, green, blue, red
const PLAIN = ['#b2b2b2', '#a86a1c', '#1f9d2b', '#4b55d6', '#c22222'];
const BRIGHT = ['#f4f4f4', '#f2ee4a', '#54e85c', '#7a86ff', '#ff5555'];
const FONT = 'ui-monospace, "DejaVu Sans Mono", "Cascadia Mono", Consolas, Menlo, "Liberation Mono", monospace';

// the box around the cells given by a test of each character of the map
function bounds(cells) {
  if (!cells.length) return null;
  const xs = cells.map((c) => c.x);
  const ys = cells.map((c) => c.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}

// Where the level, its title and its comments are on the screen. A comment is
// read from the map, so that the parts follow the language shown.
export function levelAreas(level, term) {
  const map = [];
  const tips = [];
  const title = [];
  level.map.forEach((row, y) => {
    const mark = row.findIndex((c) => c === ',' || c === ';');
    row.slice(0, mark < 0 ? row.length : mark).forEach((c, x) => {
      if (c !== ' ' && c !== '\n') map.push({ x: x + XOFFSET, y: y + YOFFSET });
    });
    if (mark < 0 || y + YOFFSET >= ROWS) return;
    // what is printed from the mark to the end of the screen row
    const shown = term.row(y + YOFFSET).slice(mark + XOFFSET);
    const into = y === 0 ? title : tips;
    [...shown].forEach((c, i) => {
      if (c !== ' ') into.push({ x: mark + XOFFSET + i, y: y + YOFFSET });
    });
  });
  return { map: bounds(map), title: bounds(title), tips: bounds(tips) };
}

// lines without the indentation they all share
function trimmed(lines) {
  const indent = Math.min(...lines.map((line) => line.search(/\S/)).filter((i) => i >= 0));
  return lines.map((line) => line.slice(indent).trimEnd());
}

// The part of `size` cells of which `room` fit, around `at`.
function around(start, size, at, room) {
  if (size <= room) return { start, size };
  return { start: Math.max(start, Math.min(start + size - room, at - Math.floor(room / 2))), size: room };
}

// The rectangles of the screen to show, and where, for a canvas of W by H.
export function layout(game, W, H) {
  const full = Math.min(W / COLS, H / (ROWS * RATIO));
  const { at, term } = game;
  const whole = [{ x: 0, y: 0, w: COLS, h: ROWS, cw: full, fixed: true }];
  let parts = null;

  if (full < SMALL) {
    if (at.mode === 'game' || at.mode === 'holding') {
      const areas = levelAreas(at.level, term);
      if (areas.map) {
        const map = { ...areas.map };
        const cw = Math.max(MAP_WIDTH, Math.min(18, W / map.w, H / (map.h * RATIO)));
        const across = around(map.x, map.w, at.player.x + XOFFSET, Math.floor(W / cw));
        const down = around(map.y, map.h, at.player.y + YOFFSET, Math.floor(H / (cw * RATIO)));
        parts = [{ x: across.start, y: down.start, w: across.size, h: down.size, cw, main: true }];
        if (areas.title) parts.unshift({ ...areas.title, cw: Math.min(10, W / areas.title.w) });
        if (areas.tips) parts.push({ ...areas.tips, cw: Math.min(10, W / areas.tips.w) });
      }
    } else if (at.mode === 'menu') {
      const left = at.places.filter((p) => p.x < 38);
      const right = at.places.filter((p) => p.x >= 38);
      const column = (places, x) => ({
        x, y: places[0].y, w: Math.max(...places.map((p) => p.x + p.length)) + 1 - x, h: places.at(-1).y - places[0].y + 1,
      });
      parts = [{ x: 3, y: 3, w: 24, h: 1 }, column(left, 3)];
      if (right.length) parts.push(column(right, 38));
      // one width and one size for the parts of a menu, so that they line up
      const w = Math.max(...parts.map((p) => p.w));
      parts.forEach((p) => Object.assign(p, { w: Math.min(w, COLS - p.x), cw: Math.min(14, W / w) }));
      // the title drawing alone, without the menu that is written over it
      if (at.logo) {
        const art = trimmed(game.logo);
        const width = Math.max(...art.map((line) => line.length));
        parts.push({ art, x: 0, y: 0, w: width, h: art.length, cw: Math.min(14, W / width) });
      }
    } else if (at.mode === 'message' || at.mode === 'prompt') {
      parts = [{ ...at.area, cw: Math.min(14, W / at.area.w) }];
    } else if (at.mode === 'shell') {
      parts = [{ x: 0, y: 0, w: 36, h: 3, cw: Math.min(14, W / 36) }];
    }
  }
  parts ??= whole;

  const side = sideways(parts, W, H);
  if (side) return side;

  // the parts share the height; the level keeps its size, the rest gives way
  const height = (p) => p.h * p.cw * RATIO;
  const fixed = parts.filter((p) => p.main || p.fixed).reduce((sum, p) => sum + height(p), 0);
  const rest = parts.filter((p) => !p.main && !p.fixed);
  const gap = 6;
  const room = H - fixed - gap * (parts.length - 1);
  const wanted = rest.reduce((sum, p) => sum + height(p), 0);
  if (wanted > room) rest.forEach((p) => { p.cw *= Math.max(0, room) / wanted; });
  const shown = parts.filter((p) => p.cw >= 3);

  const total = shown.reduce((sum, p) => sum + height(p), 0) + gap * (shown.length - 1);
  let top = Math.max(0, (H - total) / 2);
  return shown.map((p) => {
    const placed = { x: p.x, y: p.y, w: p.w, h: p.h, cw: p.cw, ch: p.cw * RATIO, left: (W - p.w * p.cw) / 2, top };
    if (p.art) placed.art = p.art;
    top += placed.h * placed.ch + gap;
    return placed;
  });
}

// A level on a canvas wider than tall (a phone held sideways): the level takes
// the height, its title and comments go beside it when there is room.
function sideways(parts, W, H) {
  const main = parts.find((p) => p.main);
  const rest = parts.filter((p) => !p.main);
  if (!main || !rest.length || W <= H) return null;
  const gap = 6;
  const column = Math.max(...rest.map((p) => p.w));
  const rows = rest.reduce((sum, p) => sum + p.h + 1, -1);
  // the level gives up some size, down to 12, so that the comments can be read
  const size = Math.max(Math.min(main.cw, MAP_WIDTH + 2), Math.min(main.cw, (W - gap * 2 - column * 6) / main.w));
  const width = main.w * size;
  const cw = Math.min(10, (W - width - gap * 2) / column, H / (rows * RATIO));
  if (cw < 4) return null;
  const left = Math.max(0, (W - width - gap * 2 - column * cw) / 2);
  const place = (p, x, top, size) => ({ x: p.x, y: p.y, w: p.w, h: p.h, cw: size, ch: size * RATIO, left: x, top });
  let top = (H - rows * cw * RATIO) / 2;
  const beside = rest.map((p) => {
    const placed = place(p, left + width + gap * 2, top, cw);
    top += (p.h + 1) * cw * RATIO;
    return placed;
  });
  return [place(main, left, (H - main.h * size * RATIO) / 2, size), ...beside];
}

// The screen cell under a point of the canvas.
export function cellAt(placed, px, py) {
  for (const p of placed.filter((part) => !part.art)) {
    const x = Math.floor((px - p.left) / p.cw);
    const y = Math.floor((py - p.top) / p.ch);
    if (x >= 0 && x < p.w && y >= 0 && y < p.h) return { x: p.x + x, y: p.y + y };
  }
  return null;
}

// ---- drawing ---------------------------------------------------------------

// which way each line character leaves the middle of its cell: up right down left
const LINE_ENDS = { '─': '0101', '│': '1010', '┌': '0110', '┐': '0011', '└': '1100', '┘': '1001' };

function drawLines(context, ch, x, y, cw, height, colour) {
  const [up, right, down, left] = [...LINE_ENDS[ch]].map(Number);
  const t = Math.max(1, Math.round(cw / 7));
  const mx = x + cw / 2 - t / 2;
  const my = y + height / 2 - t / 2;
  context.fillStyle = colour;
  if (up) context.fillRect(mx, y, t, height / 2 + t / 2);
  if (down) context.fillRect(mx, my, t, height / 2 + t / 2);
  if (left) context.fillRect(x, my, cw / 2 + t / 2, t);
  if (right) context.fillRect(mx, my, cw / 2 + t / 2, t);
}

export function draw(context, game, placed, W, H) {
  const { term } = game;
  context.fillStyle = '#000';
  context.fillRect(0, 0, W, H);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const p of placed) {
    const { cw, ch } = p;
    // a monospaced letter is about six tenths of its size wide
    const size = Math.min(ch * 0.86, cw / 0.6);
    for (let row = 0; row < p.h; row++) {
      for (let col = 0; col < p.w; col++) {
        const sx = p.x + col;
        const sy = p.y + row;
        const at = sy * COLS + sx;
        const char = p.art ? p.art[row][col] ?? ' ' : term.chars[at];
        const attr = p.art ? 1 << 2 : term.attrs[at];
        const x = p.left + col * cw;
        const y = p.top + row * ch;
        let colour = (attr & BOLD ? BRIGHT : PLAIN)[pairOf(attr)];
        const cursor = !p.art && sx === term.x && sy === term.y && game.at.mode !== 'holding';
        if (attr & REVERSE || cursor) {
          context.fillStyle = colour;
          context.fillRect(x, y, cw + 0.5, ch + 0.5);
          colour = '#000';
        }
        if (char === ' ') continue;
        if (LINE_ENDS[char]) {
          drawLines(context, char, x, y, cw, ch, colour);
          continue;
        }
        context.font = `${attr & BOLD ? 'bold ' : ''}${size}px ${FONT}`;
        context.fillStyle = colour;
        context.fillText(char, x + cw / 2, y + ch / 2, cw * 1.2);
      }
    }
  }
}
