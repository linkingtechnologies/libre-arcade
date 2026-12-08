#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Converts the uncompressed 24/32-bit BMP screenshots that SDL_SaveBMP writes into PNG files, with Node's zlib only.
//   node tools/bmp-to-png.mjs <file.bmp>... (writes <file>.png next to each, removes nothing)

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function bmpToRgb(bmp) {
  if (bmp.toString("latin1", 0, 2) !== "BM") throw new Error("not a BMP");
  const offset = bmp.readUInt32LE(10);
  const width = bmp.readInt32LE(18);
  const rawHeight = bmp.readInt32LE(22);
  const bpp = bmp.readUInt16LE(28);
  const compression = bmp.readUInt32LE(30);
  if (bpp !== 24 && bpp !== 32) throw new Error(`unsupported BMP depth ${bpp}`);
  if (compression !== 0 && compression !== 3) throw new Error(`unsupported BMP compression ${compression}`);
  const height = Math.abs(rawHeight);
  const stride = Math.ceil((width * bpp) / 32) * 4;
  const rgb = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    const srcRow = rawHeight > 0 ? height - 1 - y : y;
    for (let x = 0; x < width; x++) {
      const s = offset + srcRow * stride + (x * bpp) / 8;
      const d = (y * width + x) * 3;
      rgb[d] = bmp[s + 2];
      rgb[d + 1] = bmp[s + 1];
      rgb[d + 2] = bmp[s];
    }
  }
  return { width, height, rgb };
}

// Lossless PNG: an indexed (palette) image when the picture has at most 256 colours, as every Caph screenshot does,
// otherwise 8-bit RGB. Each row gets the filter (none, sub, up, average, Paeth) with the smallest sum of absolute values.
export function encodePng({ width, height, rgb }) {
  const colours = new Map();
  for (let i = 0; i < rgb.length && colours.size <= 256; i += 3) {
    const c = (rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2];
    if (!colours.has(c)) colours.set(c, colours.size);
  }
  const indexed = colours.size <= 256;
  const bpp = indexed ? 1 : 3;
  const rowLen = width * bpp;
  const pix = Buffer.alloc(rowLen * height);
  if (indexed) for (let i = 0, j = 0; i < rgb.length; i += 3, j++) pix[j] = colours.get((rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2]);
  else rgb.copy(pix);
  const raw = Buffer.alloc((rowLen + 1) * height);
  const cand = [0, 1, 2, 3, 4].map(() => Buffer.alloc(rowLen));
  for (let y = 0; y < height; y++) {
    const row = pix.subarray(y * rowLen, (y + 1) * rowLen);
    const prev = y > 0 ? pix.subarray((y - 1) * rowLen, y * rowLen) : Buffer.alloc(rowLen);
    let best = 0, bestSum = Infinity;
    for (let t = 0; t < 5; t++) {
      let sum = 0;
      for (let x = 0; x < rowLen; x++) {
        const a = x >= bpp ? row[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
        let pred = 0;
        if (t === 1) pred = a;
        else if (t === 2) pred = b;
        else if (t === 3) pred = (a + b) >> 1;
        else if (t === 4) {
          const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        }
        const v = (row[x] - pred) & 0xff;
        cand[t][x] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < bestSum) { bestSum = sum; best = t; }
    }
    raw[y * (rowLen + 1)] = best;
    cand[best].copy(raw, y * (rowLen + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = indexed ? 3 : 2;
  const chunks = [chunk("IHDR", ihdr)];
  if (indexed) {
    const plte = Buffer.alloc(colours.size * 3);
    for (const [c, i] of colours) { plte[3 * i] = c >> 16; plte[3 * i + 1] = (c >> 8) & 0xff; plte[3 * i + 2] = c & 0xff; }
    chunks.push(chunk("PLTE", plte));
  }
  chunks.push(chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ...chunks]);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  for (const f of process.argv.slice(2)) {
    writeFileSync(f.replace(/\.bmp$/i, ".png"), encodePng(bmpToRgb(readFileSync(f))));
  }
}
