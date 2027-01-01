// SPDX-License-Identifier: GPL-2.0-only
// The pictures at the size each zoom needs: actual_load_image() of lib/tiles.c,
// sdlwin_loadimage() of src/sdlwin.c and the non-smoothing zoom of
// src/SDL_rotozoom.c.

import { decodePng } from './png.js';

/** zoomSurface(): nearest pixel, with the step held as a 16.16 number. */
export function zoom(picture, factor) {
  const width = Math.max(Math.trunc(picture.width * factor + 0.5), 1);
  const height = Math.max(Math.trunc(picture.height * factor + 0.5), 1);
  const stepx = Math.trunc((65536 * picture.width) / width);
  const stepy = Math.trunc((65536 * picture.height) / height);
  const from = new Uint32Array(picture.data.buffer);
  const data = new Uint8Array(width * height * 4);
  const to = new Uint32Array(data.buffer);
  for (let y = 0; y < height; y++) {
    const row = Math.floor((y * stepy) / 65536) * picture.width;
    for (let x = 0; x < width; x++) to[y * width + x] = from[row + Math.floor((x * stepx) / 65536)];
  }
  // A picture without a palette comes out with an alpha channel, so from here on
  // it is blended.
  return { width, height, data, blended: !picture.indexed, indexed: picture.indexed };
}

/** The same picture, left and right swapped. */
export function mirror(picture) {
  const { width, height } = picture;
  const data = new Uint8ClampedArray(picture.data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + width - 1 - x) * 4;
      data.set(picture.data.subarray(from, from + 4), (y * width + x) * 4);
    }
  }
  return { ...picture, data };
}

/** The file of a view direction, when a name is a list of them. */
export function fileOf(shape, dirview) {
  const files = shape.file.split(',');
  return files[Math.min(dirview, files.length - 1)];
}

export class Pictures {
  /** @param shapes Tiles#shapes: what tiles.data says about each name */
  constructor(shapes) {
    this.shapes = shapes;
    this.sources = new Map();
    this.sized = new Map();
  }

  /** @param read (file) => Promise of the bytes, relative to tiles.data */
  async load(read) {
    const files = new Set();
    for (const shape of this.shapes.values()) {
      if (shape.colour === null) for (const file of shape.file.split(',')) files.add(file);
    }
    await Promise.all([...files].map(async (file) => {
      this.sources.set(file, await decodePng(await read(file)));
    }));
    return this;
  }

  /**
   * The picture of a tile: its pixels and how far it rises above its squares.
   * @param level zoom step: 0 is the largest, the game starts at 1
   * @param flip left and right swapped
   */
  get(shape, dirview, level, flip = false) {
    const file = fileOf(shape, dirview);
    const id = `${shape.file}|${file}|${level}|${flip}`;
    let picture = this.sized.get(id);
    if (!picture) {
      const source = this.sources.get(file);
      const width = Math.trunc(shape.width / 2 ** level);
      const scaled = width === source.width ? source : zoom(source, width / source.width);
      picture = { ...(flip ? mirror(scaled) : scaled), extra: scaled.height - Math.trunc(shape.height / 2 ** level) };
      this.sized.set(id, picture);
    }
    return picture;
  }
}
