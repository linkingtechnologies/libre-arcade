// SPDX-FileCopyrightText: 2000 Roman Podobedov (GLF library, freely distributable)
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The GLF vector font the original writes with: every letter is a handful of triangles.

const SPACE = 2.0;
const GAP = 0.2;

export function parseFont(buffer) {
  const view = new DataView(buffer);
  if (String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2)) !== 'GLF') throw new Error('not a font');
  const symbols = new Map();
  const total = view.getUint8(99);
  let at = 128;
  for (let n = 0; n < total; n++) {
    const code = view.getUint8(at);
    const vertices = view.getUint8(at + 1);
    const facets = view.getUint8(at + 2);
    const lines = view.getUint8(at + 3);
    at += 4;
    const points = [];
    let left = 10;
    let right = -10;
    for (let i = 0; i < vertices; i++, at += 8) {
      const x = view.getFloat32(at, true);
      points.push([x, view.getFloat32(at + 4, true)]);
      if (x < left) left = x;
      if (x > right) right = x;
    }
    const triangles = new Uint8Array(buffer, at, facets * 3);
    at += facets * 3 + lines;
    symbols.set(code, { points, triangles, left, right });
  }
  return symbols;
}

/** Calls back with each letter and where its centre goes, as glfDrawSolidString lays them out. */
export function layout(font, text, each) {
  let x = 0;
  for (let i = 0; i < text.length; i++) {
    const symbol = text[i] === ' ' ? undefined : font.get(text.charCodeAt(i));
    if (!symbol) {
      x += SPACE;
      continue;
    }
    each(symbol, x);
    if (i === text.length - 1) continue;
    if (text[i + 1] === ' ') x += GAP;
    else {
      const next = font.get(text.charCodeAt(i + 1));
      if (next) x += symbol.right - next.left + GAP;
    }
  }
}

export function drawString(painter, font, text) {
  layout(font, text, ({ points, triangles }, x) => {
    for (let i = 0; i < triangles.length; i += 3) {
      const a = points[triangles[i]];
      const b = points[triangles[i + 1]];
      const c = points[triangles[i + 2]];
      painter.triangle(a[0] + x, a[1], b[0] + x, b[1], c[0] + x, c[1]);
    }
  });
}

/** From the middle of the first letter to the middle of the last, plus that letter's right half. */
export function stringWidth(font, text) {
  let width = 0;
  layout(font, text, (symbol, x) => {
    width = x + symbol.right;
  });
  return width;
}
