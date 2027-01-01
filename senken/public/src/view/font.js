// SPDX-License-Identifier: GPL-2.0-only
// The fixed-width bitmap font of the prices: load_fixed_font() and write_text()
// of src/sdl.c, and as much of the BMP format as the original's file uses.

const FIRST = 32;

/**
 * An 8-bit uncompressed BMP, stored bottom up. The colour of its first pixel is
 * the transparent one.
 */
export function decodeFont(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = view.getUint32(10, true);
  const header = view.getUint32(14, true);
  const width = view.getInt32(18, true);
  const height = view.getInt32(22, true);
  if (view.getUint16(28, true) !== 8 || view.getUint32(30, true) !== 0 || height < 0) {
    throw new Error('not the font this reads');
  }
  const stride = (width + 3) & ~3;
  const index = (x, y) => bytes[start + (height - 1 - y) * stride + x];
  const key = index(0, 0);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const colour = index(x, y);
      if (colour === key) continue;
      const at = 14 + header + colour * 4;
      data.set([bytes[at + 2], bytes[at + 1], bytes[at], 255], (y * width + x) * 4);
    }
  }
  return { width, height, data, blended: false, wide: 8 };
}

export function drawText(frame, font, text, x, y) {
  for (let i = 0; i < text.length; i++) {
    frame.blit(font, (text.charCodeAt(i) - FIRST) * font.wide, 0, font.wide, font.height, x + i * font.wide, y);
  }
}
