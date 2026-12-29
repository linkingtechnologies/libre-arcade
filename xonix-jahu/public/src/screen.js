// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The few Xlib drawing calls of the game, on a pixel buffer of 0xRRGGBB
// values, with the X server's rules for which pixels belong to a shape.
// Like an X graphics context, it remembers the last foreground colour.

import { ASCENT, DESCENT, GLYPHS, WIDTH as CHAR_WIDTH } from "./font10x20.js";

export const WINDOW_WIDTH = 800;
export const WINDOW_HEIGHT = 500 + ASCENT + DESCENT;

// The marker is the only arc, always 8 x 8: the pixels the X server paints
// for XFillArc and XDrawArc at that size (measured, see tools/pixels.mjs).
const ARC_FILL = [
  "000010000",
  "001111100",
  "011111110",
  "011111110",
  "111111110",
  "011111110",
  "011111110",
  "001111100",
];
const ARC_DRAW = [
  "000111000",
  "011000110",
  "010000010",
  "100000001",
  "100000001",
  "100000001",
  "010000010",
  "011000110",
  "000111000",
];

export function createScreen(background = 0x87ceeb, width = WINDOW_WIDTH, height = WINDOW_HEIGHT) {
  const pixels = new Uint32Array(width * height).fill(background);
  let foreground = 0;
  let dirty = true;

  function span(x0, x1, y) {
    if (y < 0 || y >= height) return;
    const a = Math.max(x0, 0);
    const b = Math.min(x1, width);
    if (a < b) pixels.fill(foreground, y * width + a, y * width + b);
    dirty = true;
  }

  function rect(x, y, w, h) {
    for (let j = 0; j < h; j++) span(x, x + w, y + j);
  }

  function mask(rows, x, y) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === "1") span(x + i, x + i + 1, y + j);
    });
  }

  return {
    pixels,
    width,
    height,
    markDirty() {
      dirty = true;
    },
    takeDirty() {
      const was = dirty;
      dirty = false;
      return was;
    },
    setForeground(c) {
      foreground = c;
    },
    fillRectangle(c, x, y, w, h) {
      foreground = c;
      rect(x, y, w, h);
    },
    fillRectangleGC: rect,
    // A pixel is inside if its centre (integer coordinates) is inside; on the
    // boundary, only if the inside lies to its right, or below for a
    // horizontal edge.
    fillPolygon(points) {
      const ys = points.map((p) => p[1]);
      const bottom = Math.max(...ys);
      for (let y = Math.min(...ys); y < bottom; y++) {
        const cuts = [];
        for (let i = 0; i < points.length; i++) {
          const [ax, ay] = points[i];
          const [bx, by] = points[(i + 1) % points.length];
          if ((ay <= y && y < by) || (by <= y && y < ay)) cuts.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
        }
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) span(Math.ceil(cuts[i]), Math.ceil(cuts[i + 1]), y);
      }
    },
    fillArc(c, x, y) {
      foreground = c;
      mask(ARC_FILL, x, y);
    },
    drawArc(c, x, y) {
      foreground = c;
      mask(ARC_DRAW, x, y);
    },
    // Only horizontal and vertical lines are ever drawn; both ends included.
    drawLine(x1, y1, x2, y2) {
      rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1) + 1, Math.abs(y2 - y1) + 1);
    },
    fontHeight: () => ASCENT + DESCENT,
    textWidth: (text) => text.length * CHAR_WIDTH,
    drawString(c, x, y, text) {
      foreground = c;
      for (let k = 0; k < text.length; k++) {
        const glyph = GLYPHS[text.charCodeAt(k) - 32];
        if (!glyph) continue;
        for (let row = 0; row < ASCENT + DESCENT; row++) {
          const bits = parseInt(glyph.substr(row * 3, 3), 16);
          if (!bits) continue;
          for (let i = 0; i < CHAR_WIDTH; i++)
            if (bits & (1 << (CHAR_WIDTH - 1 - i))) {
              const px = x + k * CHAR_WIDTH + i;
              span(px, px + 1, y - ASCENT + row);
            }
        }
      }
    },
    putImage(image, sx, sy, dx, dy, w, h) {
      for (let j = 0; j < h; j++) {
        const ty = dy + j;
        const fy = sy + j;
        if (ty < 0 || ty >= height || fy < 0 || fy >= image.height) continue;
        for (let i = 0; i < w; i++) {
          const tx = dx + i;
          const fx = sx + i;
          if (tx < 0 || tx >= width || fx < 0 || fx >= image.width) continue;
          pixels[ty * width + tx] = image.data[fy * image.width + fx];
        }
      }
      dirty = true;
    },
  };
}
