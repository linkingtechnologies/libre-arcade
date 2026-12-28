// SPDX-FileCopyrightText: 2003-2014 Mikhail Kryshen
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// PlayerColorFilter, plus the area-averaging reduction that Java applies for
// Image.SCALE_SMOOTH. Both work on plain RGBA arrays (not premultiplied).

export const COLORS = {
  white: [255, 255, 255], // nobody
  green: [0, 255, 0],
  blue: [0, 0, 255],
  red: [255, 0, 0],
  black: [0, 0, 0],
};

/** Grey pixels are averaged with the player's colour; the others are kept. */
export function tint(rgba, [cr, cg, cb]) {
  const out = Uint8ClampedArray.from(rgba);
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    if (r !== out[i + 1] || r !== out[i + 2]) continue;
    out[i] = (cr + r) >> 1;
    out[i + 1] = (cg + r) >> 1;
    out[i + 2] = (cb + r) >> 1;
  }
  return out;
}

/**
 * Reduces an image by averaging the source area under each target pixel,
 * weighting colours by alpha (java.awt.image.AreaAveragingScaleFilter).
 */
export function areaScale(rgba, width, height, toWidth, toHeight) {
  const out = new Uint8ClampedArray(toWidth * toHeight * 4);
  // In units of 1/(width*toWidth) of a source pixel column, and likewise rows.
  for (let dy = 0; dy < toHeight; dy++) {
    const top = dy * height;
    const bottom = top + height;
    for (let dx = 0; dx < toWidth; dx++) {
      const left = dx * width;
      const right = left + width;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = Math.floor(top / toHeight); sy * toHeight < bottom; sy++) {
        const h = Math.min(bottom, (sy + 1) * toHeight) - Math.max(top, sy * toHeight);
        for (let sx = Math.floor(left / toWidth); sx * toWidth < right; sx++) {
          const w = Math.min(right, (sx + 1) * toWidth) - Math.max(left, sx * toWidth);
          const i = (sy * width + sx) * 4;
          const weight = w * h * rgba[i + 3];
          r += weight * rgba[i];
          g += weight * rgba[i + 1];
          b += weight * rgba[i + 2];
          a += weight;
        }
      }
      const alpha = Math.round(a / (width * height));
      if (alpha === 0) continue; // nothing to see: left as zeros
      const o = (dy * toWidth + dx) * 4;
      out[o] = Math.round(r / a);
      out[o + 1] = Math.round(g / a);
      out[o + 2] = Math.round(b / a);
      out[o + 3] = alpha;
    }
  }
  return out;
}

export const SPRITE_FILES = {
  head: [0, 1, 2, 3, 4, 5, 6, 7].map((n) => `0100sharik-head${n}.png`),
  tail: "0101sharik-tail.png",
  crazy: "0102sharik-crazy.png",
  background: "0050background.jpg",
};
