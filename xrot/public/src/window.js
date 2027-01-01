// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The 300x225 window of the original, with the few X requests XRot uses:
// copy a picture, fill a rectangle, draw a string with a bitmap font, stipple.
// One number (0xRRGGBB) per pixel.

export const WIDTH = 300;
export const HEIGHT = 225;

export class XWindow {
  constructor() {
    this.px = new Int32Array(WIDTH * HEIGHT);
  }

  clear() {
    this.px.fill(0);
  }

  fillRect(x, y, w, h, colour) {
    for (let j = Math.max(0, y); j < Math.min(HEIGHT, y + h); j++) {
      this.px.fill(colour, j * WIDTH + Math.max(0, x), j * WIDTH + Math.min(WIDTH, x + w));
    }
  }

  // XCopyArea / XPutImage of a whole picture, pixels of no colour as black
  copy(source, sw, sh, x, y, w = sw, h = sh) {
    for (let j = 0; j < Math.min(h, sh); j++) {
      if (y + j < 0 || y + j >= HEIGHT) continue;
      for (let i = 0; i < Math.min(w, sw); i++) {
        if (x + i < 0 || x + i >= WIDTH) continue;
        const value = source[j * sw + i];
        this.px[(y + j) * WIDTH + x + i] = value < 0 ? 0 : value;
      }
    }
  }

  picture(picture, x, y, w, h) {
    this.copy(picture.px, picture.w, picture.h, x, y, w, h);
  }

  // XClearWindow-style stipple of the goal fade: black where the 5x5 mask is set
  stipple(mask) {
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        if (mask[(y % 5) * 5 + (x % 5)]) this.px[y * WIDTH + x] = 0;
      }
    }
  }

  // XDrawString
  text(font, x, y, string, colour) {
    let pen = x;
    for (const ch of string) {
      const glyph = font.glyphs[ch.charCodeAt(0)];
      if (!glyph) continue;
      const [advance, left, base, w, h, rows] = glyph;
      if (h) {
        rows.split(' ').forEach((hex, row) => {
          const py = y - base - h + row;
          if (py < 0 || py >= HEIGHT) return;
          for (let i = 0; i < w; i++) {
            const nibble = parseInt(hex[i >> 2], 16);
            const px = pen + left + i;
            if (nibble & (8 >> (i & 3)) && px >= 0 && px < WIDTH) this.px[py * WIDTH + px] = colour;
          }
        });
      }
      pen += advance;
    }
  }
}

// XTextExtents: left and right bearing of a string
export function extents(font, string) {
  let pen = 0;
  let left = null;
  let right = null;
  for (const ch of string) {
    const glyph = font.glyphs[ch.charCodeAt(0)];
    if (!glyph) continue;
    const [advance, bearing, , w] = glyph;
    left = left === null ? pen + bearing : Math.min(left, pen + bearing);
    right = right === null ? pen + bearing + w : Math.max(right, pen + bearing + w);
    pen += advance;
  }
  return { left: left ?? 0, right: right ?? 0 };
}

// the x that XRot computes to centre a string
export function centred(font, string) {
  const { left, right } = extents(font, string);
  return Math.trunc((WIDTH - (right - left)) / 2) - left;
}
