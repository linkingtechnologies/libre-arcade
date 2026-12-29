// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The little of Xlib that xdemineur uses, on an RGBA array: XCopyArea of a
// pixmap and XDrawLine of straight one-pixel lines, both ends included.

import pixmaps from './pixmaps.js';

export const COLOURS = { black: '000000', white: 'ffffff', gray: '7f7f7f', lightGray: 'b3b3b3' };

const pixel = (hex) => {
  const bytes = new Uint8Array([
    parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), 255,
  ]);
  return new Uint32Array(bytes.buffer)[0]; // in the byte order of the machine
};

const decoded = Object.fromEntries(Object.entries(pixmaps).map(([name, { width, height, palette, rows }]) => {
  const data = new Uint32Array(width * height);
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) data[y * width + x] = pixel(palette[row[x]]);
  });
  return [name, { width, height, data }];
}));

export function createScreen(width, height) {
  const data = new Uint32Array(width * height).fill(pixel(COLOURS.lightGray));
  return {
    width,
    height,
    data,
    line(colour, x1, y1, x2, y2) {
      const value = pixel(COLOURS[colour]);
      for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) {
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
          if (x >= 0 && y >= 0 && x < width && y < height) data[y * width + x] = value;
        }
      }
    },
    copy(name, x, y) {
      const source = decoded[name];
      for (let row = 0; row < source.height; row++) {
        data.set(source.data.subarray(row * source.width, (row + 1) * source.width), (y + row) * width + x);
      }
    },
  };
}
