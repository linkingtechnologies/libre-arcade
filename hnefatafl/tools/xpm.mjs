// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Reads the XPM pictures of the original: the pixels the X server is given.

import { readFileSync } from 'node:fs';

export function readXpm(path) {
  const strings = [...readFileSync(path, 'latin1').matchAll(/"([^"]*)"/g)].map((match) => match[1]);
  const [width, height, count, wide] = strings[0].trim().split(/\s+/).map(Number);
  const palette = new Map();
  for (const line of strings.slice(1, 1 + count)) {
    const words = line.slice(wide).trim().split(/\s+/);
    const spec = words[words.indexOf('c') + 1];
    let colour = [0, 0, 0, 0];
    if (spec !== 'None') {
      // #RRGGBB or #RRRRGGGGBBBB: a 24-bit screen shows the high byte of each part.
      const size = (spec.length - 1) / 3;
      colour = [0, 1, 2].map((i) => parseInt(spec.slice(1 + i * size, 3 + i * size), 16)).concat(255);
    }
    palette.set(line.slice(0, wide), colour);
  }
  const data = new Uint8Array(width * height * 4);
  strings.slice(1 + count, 1 + count + height).forEach((row, y) => {
    for (let x = 0; x < width; x += 1) data.set(palette.get(row.slice(x * wide, (x + 1) * wide)), (y * width + x) * 4);
  });
  return { width, height, data };
}
