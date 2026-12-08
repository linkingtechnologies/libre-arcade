// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// A small PNG decoder for the game's two images (paper.png, brush.png), so that their pixels are exactly the bytes in
// the files, as libpng gives them to the original (draw.c's img_load_png: palette expanded to RGB, no gamma or colour
// management, 16-bit stripped). A browser's own decoder may colour-manage; this one never does.
//
// Supports 8-bit (and 16-bit, stripped to 8) grey, RGB, palette, grey+alpha and RGBA images, not interlaced.
// Returns { width, height, channels, data } with data in RGB (channels 3) or RGBA (channels 4), the same choice
// libpng 1.2 makes in img_load_png: RGBA when the image has an alpha channel, or when it is a palette image with a
// tRNS chunk (png_set_palette_to_rgb also expands tRNS to alpha). paper.png comes out RGB, brush.png RGBA.

const SIG = [137, 80, 78, 71, 13, 10, 26, 10];

async function inflate(bytes) {
  if (typeof DecompressionStream === "function") {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const { inflateSync } = await import("node:zlib");
  return new Uint8Array(inflateSync(bytes));
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

export async function decodePng(input) {
  const buf = input instanceof Uint8Array ? input : new Uint8Array(input);
  for (let i = 0; i < 8; i++) if (buf[i] !== SIG[i]) throw new Error("not a PNG file");
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let pos = 8;
  let width = 0, height = 0, depth = 0, type = 0, interlace = 0;
  let palette = null;
  let trns = null;
  const idat = [];
  while (pos < buf.length) {
    const len = view.getUint32(pos);
    const name = String.fromCharCode(...buf.subarray(pos + 4, pos + 8));
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (name === "IHDR") {
      width = view.getUint32(pos + 8);
      height = view.getUint32(pos + 12);
      depth = body[8];
      type = body[9];
      interlace = body[12];
    } else if (name === "PLTE") {
      palette = body;
    } else if (name === "tRNS") {
      trns = body;
    } else if (name === "IDAT") {
      idat.push(body);
    } else if (name === "IEND") {
      break;
    }
    pos += 12 + len;
  }
  if (interlace) throw new Error("interlaced PNG not supported");
  const samples = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!samples) throw new Error(`PNG colour type ${type} not supported`);
  if (type === 3 ? depth > 8 : depth < 8) throw new Error(`PNG bit depth ${depth} not supported for type ${type}`);
  const total = idat.reduce((n, b) => n + b.length, 0);
  const zdata = new Uint8Array(total);
  let off = 0;
  for (const b of idat) { zdata.set(b, off); off += b.length; }
  const raw = await inflate(zdata);

  const bitsPerPixel = samples * depth;
  const bpp = Math.max(1, bitsPerPixel >> 3);
  const stride = Math.ceil((width * bitsPerPixel) / 8);
  const rows = new Uint8Array(stride * height);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = rows.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? out[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) v += paeth(a, b, c);
      out[i] = v & 255;
    }
    prev = out;
  }

  const alpha = type === 4 || type === 6 || (type === 3 && trns !== null);
  const channels = alpha ? 4 : 3;
  const data = new Uint8Array(width * height * channels);
  const sample = (row, index) => {
    // index counts samples along the row; 16-bit samples keep their high byte (png_set_strip_16)
    if (depth === 16) return rows[row * stride + index * 2];
    if (depth === 8) return rows[row * stride + index];
    const bitPos = index * depth;
    const byte = rows[row * stride + (bitPos >> 3)];
    return (byte >> (8 - depth - (bitPos & 7))) & ((1 << depth) - 1);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = (y * width + x) * channels;
      if (type === 3) {
        const p = sample(y, x) * 3;
        data[d] = palette[p]; data[d + 1] = palette[p + 1]; data[d + 2] = palette[p + 2];
        if (alpha) data[d + 3] = p / 3 < trns.length ? trns[p / 3] : 255;
      } else if (type === 0 || type === 4) {
        const g = sample(y, x * samples);
        data[d] = data[d + 1] = data[d + 2] = g;
        if (alpha) data[d + 3] = sample(y, x * samples + 1);
      } else {
        for (let k = 0; k < channels; k++) data[d + k] = sample(y, x * samples + k);
      }
    }
  }
  return { width, height, channels, data };
}
