// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Decodes the only kind of PNG the sprites are: 8-bit RGBA, not interlaced.
// A canvas would premultiply by alpha and lose the colour of faint pixels,
// which the colour filter and the reduction need exactly.

export async function decodePng(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (bytes[24] !== 8 || bytes[25] !== 6 || bytes[28] !== 0) throw new Error("unsupported PNG");
  const chunks = [];
  for (let p = 8; p < bytes.length; p += 12 + view.getUint32(p)) {
    if (String.fromCharCode(...bytes.subarray(p + 4, p + 8)) === "IDAT") {
      chunks.push(bytes.subarray(p + 8, p + 8 + view.getUint32(p)));
    }
  }
  const stream = new Blob(chunks).stream().pipeThrough(new DecompressionStream("deflate"));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const stride = width * 4;
  const data = new Uint8ClampedArray(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x;
      const a = x >= 4 ? data[i - 4] : 0;
      const b = y > 0 ? data[i - stride] : 0;
      const c = x >= 4 && y > 0 ? data[i - stride - 4] : 0;
      let predicted = 0;
      if (filter === 1) predicted = a;
      else if (filter === 2) predicted = b;
      else if (filter === 3) predicted = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        predicted = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      data[i] = (raw[y * (stride + 1) + 1 + x] + predicted) & 255;
    }
  }
  return { data, width, height };
}
