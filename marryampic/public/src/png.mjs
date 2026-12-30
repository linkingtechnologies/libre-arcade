// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// A small PNG reader (8 bits per channel, RGB or RGBA, not interlaced). A canvas would premultiply the alpha
// and change the pixel values of the fonts; this keeps them exact, in the browser and in Node.

import { Surface } from "./screen.mjs";

export async function decodePng(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0;
  let height = 0;
  let channels = 0;
  const parts = [];
  for (let at = 8; at < bytes.length;) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      const [depth, colour, , , interlace] = body.subarray(8);
      channels = colour === 6 ? 4 : colour === 2 ? 3 : 0;
      if (depth !== 8 || channels === 0 || interlace !== 0) throw new Error("unsupported PNG");
    } else if (type === "IDAT") {
      parts.push(body);
    }
    at += length + 12;
  }
  const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream("deflate"));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const stride = width * channels;
  const lines = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x;
      const left = x >= channels ? lines[i - channels] : 0;
      const up = y ? lines[i - stride] : 0;
      const corner = y && x >= channels ? lines[i - stride - channels] : 0;
      let predict = 0;
      if (filter === 1) predict = left;
      else if (filter === 2) predict = up;
      else if (filter === 3) predict = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - corner);
        predict = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      }
      lines[i] = raw[y * (stride + 1) + 1 + x] + predict;
    }
  }
  const surface = new Surface(width, height);
  surface.alpha = channels === 4;
  for (let i = 0; i < width * height; i++) {
    surface.data.set(lines.subarray(i * channels, i * channels + channels), i * 4);
    if (channels === 3) surface.data[i * 4 + 3] = 255;
  }
  return surface;
}
