// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The original's pictures and font, made into textures.

import { CARS } from '../data/data.js';
import { parseFont } from './font.js';
import { BOMB_FRAMES, SHEETS } from './sprites.js';

const COLUMNS = 16;

async function picture(name, base) {
  const response = await fetch(new URL(`${name}.png`, base));
  if (!response.ok) throw new Error(`${name}.png: ${response.status}`);
  // The bytes of the file, unchanged: no colour management, colour not multiplied by opacity.
  return createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

export async function loadAssets(painter, base = new URL('../data/', import.meta.url)) {
  /** A whole picture as a texture. */
  const single = async (name) => {
    const bitmap = await picture(name, base);
    const texture = painter.createTexture(bitmap.width, bitmap.height);
    painter.upload(texture, 0, 0, bitmap.width, bitmap.height, bitmap);
    return { texture, width: bitmap.width, height: bitmap.height };
  };

  /** A column of frames, set out in rows and columns so that it fits a texture. */
  const sheet = async (name, size, count) => {
    const bitmap = await picture(name, base);
    const columns = Math.min(count, COLUMNS);
    const width = columns * size;
    const height = Math.ceil(count / columns) * size;
    const texture = painter.createTexture(width, height);
    for (let i = 0; i < count; i++) {
      painter.upload(texture, (i % columns) * size, Math.floor(i / columns) * size, size, size, bitmap, 0, i * size);
    }
    const uv = (i) => {
      const u = ((i % columns) * size) / width;
      const v = (Math.floor(i / columns) * size) / height;
      return [u, v, u + size / width, v + size / height];
    };
    return { texture, size, uv };
  };

  // The ground tiles sit in the corner of a texture whose sides are powers of two, as in the original.
  const tiles = await picture('tiles', base);
  const ground = { texture: painter.createTexture(256, 512), width: 256, height: 512 };
  painter.upload(ground.texture, 0, 0, tiles.width, tiles.height, tiles);

  const cars = {};
  for (const car of CARS) {
    cars[car.id] = {
      body: await sheet(car.id, car.frame, SHEETS[car.id].body),
      wheel: await sheet(`${car.id}-wheel`, car.wheelFrame, SHEETS[car.id].wheel),
    };
  }

  const font = await fetch(new URL('cricket1.glf', base));
  if (!font.ok) throw new Error(`cricket1.glf: ${font.status}`);

  return {
    ground,
    cars,
    title: await single('title'),
    signs: await sheet('signs', 64, 10),
    bomb: await sheet('bombsprite', 64, BOMB_FRAMES),
    needle: await single('needle'),
    kph: await single('kph'),
    rpm: await single('rpm'),
    lights: [await single('yellow1'), await single('yellow2'), await single('green')],
    font: parseFont(await font.arrayBuffer()),
  };
}
