// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The few drawing operations the original uses, on bitmaps of colour numbers,
// and the files they draw with.

import { readPalette, readPicture, readShapes, readSample } from './formats.js';

export const WIDTH = 320;
export const HEIGHT = 212;

export class Bitmap {
  constructor(width = WIDTH, height = HEIGHT) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height);
  }

  /** `CopyBitMap`, or a picture from a file; the picture may be shorter. */
  copy(from) {
    this.pixels.fill(0);
    this.pixels.set(from.pixels.subarray(0, Math.min(from.pixels.length, this.pixels.length)));
    return this;
  }

  /** `Blit`: colour 0 of the shape lets the picture through. */
  blit(shape, x, y) {
    for (let j = 0; j < shape.height; j++) {
      const ty = y + j;
      if (ty < 0 || ty >= this.height) continue;
      for (let i = 0; i < shape.width; i++) {
        const tx = x + i;
        const colour = shape.pixels[j * shape.width + i];
        if (colour && tx >= 0 && tx < this.width) this.pixels[ty * this.width + tx] = colour;
      }
    }
  }

  /** `Boxf`: filled, both corners included. */
  fill(x1, y1, x2, y2, colour) {
    for (let y = y1; y <= y2; y++) this.pixels.fill(colour, y * this.width + x1, y * this.width + x2 + 1);
  }

  /** `Box`: the outline only. */
  box(x1, y1, x2, y2, colour) {
    this.fill(x1, y1, x2, y1, colour);
    this.fill(x1, y2, x2, y2, colour);
    this.fill(x1, y1, x1, y2, colour);
    this.fill(x2, y1, x2, y2, colour);
  }
}

/** The files `loadAssets` needs, under public/assets/. */
export const ASSET_FILES = Object.freeze({
  gameback: 'gfx/gameback5',
  introback: 'gfx/introback.004',
  title: 'gfx/lastintro7',
  gamePalette: 'gfx/game.pal',
  optionsPalette: 'gfx/options.pal',
  introPalette: 'gfx/lastintro7.pal',
  blocks: 'gfx/blocks7.shp',
  digits: 'gfx/statusfont.shp',
  font: 'gfx/font4.shp2',
  click: 'samps/ButtonClick.1',
  block: 'samps/BlockClick5.1',
  bonus: 'samps/Bonus3.1',
  applause: 'samps/applaus2',
  cheer: 'samps/superapplaus2',
  lose: 'samps/lose4',
  tune: 'samps/dynamite9.med',
});

/** `read(path)` returns the bytes of one file. */
export async function loadAssets(read) {
  const names = Object.keys(ASSET_FILES);
  const files = await Promise.all(names.map((name) => read(ASSET_FILES[name])));
  const raw = Object.fromEntries(names.map((name, i) => [name, files[i]]));
  return {
    gameback: readPicture(raw.gameback),
    introback: readPicture(raw.introback),
    title: readPicture(raw.title),
    palettes: {
      game: readPalette(raw.gamePalette),
      options: readPalette(raw.optionsPalette),
      intro: readPalette(raw.introPalette),
    },
    blocks: readShapes(raw.blocks),
    digits: readShapes(raw.digits),
    font: readShapes(raw.font),
    samples: Object.fromEntries(['click', 'block', 'bonus', 'applause', 'cheer', 'lose']
      .map((name) => [name, readSample(raw[name])])),
    tune: raw.tune,
  };
}
