// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later

import { rgb, surface } from '../public/src/surface.mjs';

/** The oracle's stand-in for SDL_ttf (tools/oracle/stubs.cc). */
export function stubFont(size) {
  const width = (text) => new TextEncoder().encode(text).length * Math.trunc(size / 2);
  return {
    lineSkip: size + 3,
    blended(text, colour) {
      const w = width(text);
      const data = new Uint8ClampedArray(w * size * 4);
      for (let i = 0; i < w * size; i++) {
        const k = ((i % w) + Math.trunc(i / w)) & 3;
        data.set([...colour, k === 0 ? 255 : k === 1 ? 128 : 0], i * 4);
      }
      return { width: w, height: size, data };
    },
    shaded(text, colour, background) {
      const image = surface(width(text), size);
      for (let i = 0; i < image.pixels.length; i++) {
        const k = ((i % image.width) + Math.trunc(i / image.width)) & 3;
        image.pixels[i] = rgb(...(k < 2 ? colour : background));
      }
      return image;
    },
  };
}
