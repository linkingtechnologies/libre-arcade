// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M2b oracle tool: compares two PNG frames pixel by pixel (8-bit indexed or RGB/RGBA, not interlaced: what
// tools/m0/bmp-to-png.mjs writes) and optionally writes a side-by-side image: the first frame on the left, the second on
// the right darkened, with every differing pixel in red.
//
//   node tools/m2b/png-diff.mjs <a.png> <b.png> [side-by-side.png]

import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../m0/bmp-to-png.mjs';

export function decodePng(buf) {
  let i = 8, w, h, depth, ct, interlace, pal = null;
  const idat = [];
  while (i < buf.length) {
    const n = buf.readUInt32BE(i), t = buf.toString('latin1', i + 4, i + 8), d = buf.subarray(i + 8, i + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ct = d[9]; interlace = d[12]; }
    if (t === 'PLTE') pal = Buffer.from(d);
    if (t === 'IDAT') idat.push(d);
    i += 12 + n;
  }
  if (depth !== 8 || interlace || ![2, 3, 6].includes(ct)) throw new Error(`unsupported PNG (depth ${depth}, type ${ct}, interlace ${interlace})`);
  const bpp = ct === 6 ? 4 : ct === 3 ? 1 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const rgb = Buffer.alloc(w * h * 3);
  let prev = Buffer.alloc(w * bpp);
  for (let y = 0; y < h; y++) {
    const o = y * (w * bpp + 1), f = raw[o];
    const line = Buffer.from(raw.subarray(o + 1, o + 1 + w * bpp));
    for (let x = 0; x < w * bpp; x++) {
      const a = x >= bpp ? line[x - bpp] : 0, up = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += up;
      else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      line[x] = v & 255;
    }
    for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) rgb[(y * w + x) * 3 + k] = ct === 3 ? pal[line[x] * 3 + k] : line[x * bpp + k];
    prev = line;
  }
  return { width: w, height: h, rgb };
}

export function diffPng(a, b) {
  if (a.width !== b.width || a.height !== b.height) throw new Error('different sizes');
  const mask = new Uint8Array(a.width * a.height);
  let n = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const i = (y * a.width + x) * 3;
    if (a.rgb[i] !== b.rgb[i] || a.rgb[i + 1] !== b.rgb[i + 1] || a.rgb[i + 2] !== b.rgb[i + 2]) {
      mask[y * a.width + x] = 1; n++;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  return { differing: n, box: n ? { x0, y0, x1, y1 } : null, mask };
}

export function sideBySide(a, b, mask) {
  const W = a.width * 2 + 4, H = a.height, rgb = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < a.width; x++) {
    const i = (y * a.width + x) * 3, d = mask[y * a.width + x];
    for (let k = 0; k < 3; k++) {
      rgb[(y * W + x) * 3 + k] = a.rgb[i + k];
      rgb[(y * W + x + a.width + 4) * 3 + k] = d ? (k === 0 ? 255 : 0) : b.rgb[i + k] >> 1;
    }
  }
  return encodePng({ width: W, height: H, rgb });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [fa, fb, out] = process.argv.slice(2);
  const a = decodePng(readFileSync(fa)), b = decodePng(readFileSync(fb));
  const d = diffPng(a, b);
  console.log(`differing pixels: ${d.differing}${d.box ? ` in x ${d.box.x0}-${d.box.x1}, y ${d.box.y0}-${d.box.y1}` : ''}`);
  if (out) writeFileSync(out, sideBySide(a, b, d.mask));
}
