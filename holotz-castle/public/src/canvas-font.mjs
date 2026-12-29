// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The text the game draws, rendered by the browser with the original's font
// (the original uses SDL_ttf, so letters are not pixel for pixel the same).

import { rgb, surface } from './surface.mjs';

export async function loadFonts(url, sizes) {
  const face = new FontFace('holotz', `url("${url}")`);
  await face.load();
  document.fonts.add(face);
  return sizes.map((size) => canvasFont(size));
}

function canvasFont(size) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const font = `${size}px holotz, sans-serif`;
  const ascent = Math.ceil(size * 0.93);
  const lineSkip = ascent + Math.ceil(size * 0.24) + 1;

  function render(text, colour, background) {
    context.font = font;
    const width = Math.max(1, Math.ceil(context.measureText(text).width));
    canvas.width = width;
    canvas.height = lineSkip;
    context.font = font;
    context.textBaseline = 'alphabetic';
    if (background) {
      context.fillStyle = `rgb(${background})`;
      context.fillRect(0, 0, width, lineSkip);
    }
    context.fillStyle = `rgb(${colour})`;
    context.fillText(text, 0, ascent);
    return context.getImageData(0, 0, width, lineSkip);
  }

  return {
    lineSkip,
    blended(text, colour) {
      const { width, height, data } = render(text, colour);
      // The colour is exact everywhere; only the coverage comes from the canvas.
      for (let i = 0; i < data.length; i += 4) data.set(colour, i);
      return { width, height, data };
    },
    shaded(text, colour, background) {
      const { width, height, data } = render(text, colour, background);
      const image = surface(width, height);
      for (let i = 0; i < image.pixels.length; i++) image.pixels[i] = rgb(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      return image;
    },
  };
}
