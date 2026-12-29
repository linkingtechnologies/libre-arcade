// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later

// The part of SDL 1.2 the game draws with: 16-bit (565) surfaces, one
// transparent colour, and clipped blits.

export function surface(width, height, pixels = new Uint16Array(width * height), key = null) {
  return { width, height, pixels, key };
}

export function blit(source, target, x, y, width = source.width, height = source.height) {
  const w = Math.min(width, source.width);
  const h = Math.min(height, source.height);
  const fromX = Math.max(0, -x);
  const toX = Math.min(w, target.width - x);
  const fromY = Math.max(0, -y);
  const toY = Math.min(h, target.height - y);
  const { key } = source;
  for (let j = fromY; j < toY; j++) {
    let from = j * source.width + fromX;
    let to = (y + j) * target.width + x + fromX;
    for (let i = fromX; i < toX; i++, from++, to++) {
      const pixel = source.pixels[from];
      if (pixel !== key) target.pixels[to] = pixel;
    }
  }
}

/** C's (s16) of a float. */
export const s16 = (value) => (Math.trunc(value) << 16) >> 16;

export const rgb = (red, green, blue) => ((red >> 3) << 11) | ((green >> 2) << 5) | (blue >> 3);

/** SDL's 5-bit blend of two 565 pixels, all three channels in one word. */
function mix(source, target, weight) {
  const s = (source | (source << 16)) & 0x07e0f81f;
  let d = (target | (target << 16)) & 0x07e0f81f;
  d = ((d + (Math.imul(s - d, weight) >>> 5)) >>> 0) & 0x07e0f81f;
  return (d | (d >>> 16)) & 0xffff;
}

/**
 * A blit with SDL 1.2's alpha for a whole surface: 255 copies, 128 averages,
 * anything else blends in 32 steps. The source's colour key is respected.
 */
export function fade(source, target, x, y, alpha) {
  if (alpha === 255) return blit(source, target, x, y);
  const { key, width, pixels } = source;
  const weight = alpha >> 3;
  for (let j = Math.max(0, -y); j < Math.min(source.height, target.height - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, target.width - x); i++) {
      const s = pixels[j * width + i];
      if (s === key) continue;
      const to = (y + j) * target.width + x + i;
      const d = target.pixels[to];
      target.pixels[to] = alpha === 128 ? (((s & 0xf7de) + (d & 0xf7de)) >> 1) + (s & d & 0x0821) : mix(s, d, weight);
    }
  }
}

/** A blit of RGBA pixels (rendered text) by each pixel's own alpha. */
export function blend(source, target, x, y) {
  const { width, data } = source;
  for (let j = Math.max(0, -y); j < Math.min(source.height, target.height - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, target.width - x); i++) {
      const from = (j * width + i) * 4;
      const weight = data[from + 3] >> 3;
      if (!weight) continue;
      const s = rgb(data[from], data[from + 1], data[from + 2]);
      const to = (y + j) * target.width + x + i;
      target.pixels[to] = weight === 31 ? s : mix(s, target.pixels[to], weight);
    }
  }
}
