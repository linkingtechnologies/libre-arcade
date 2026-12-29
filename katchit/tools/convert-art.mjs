// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Turns the original PPM pictures and PBM masks into the PNG files of public/assets.
// Pixels are copied as they are; each animation becomes one horizontal strip.

import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const source = new URL('../reference/katchit-0.2/katchit/pics/', import.meta.url);
const target = new URL('../public/assets/', import.meta.url);

// PPM/PNM (P3, P6, P2, P5) and PBM (P1, P4).
export function readPnm(bytes) {
  let at = 0;
  const token = () => {
    for (;;) {
      while (/\s/.test(String.fromCharCode(bytes[at]))) at++;
      if (bytes[at] !== 35) break;
      while (bytes[at] !== 10) at++;
    }
    const from = at;
    while (at < bytes.length && !/\s/.test(String.fromCharCode(bytes[at]))) at++;
    return bytes.toString('latin1', from, at);
  };
  const magic = token();
  const width = Number(token()), height = Number(token());
  const bitmap = magic === 'P1' || magic === 'P4';
  if (!bitmap && Number(token()) !== 255) throw new Error('only 8 bits per sample');
  const channels = magic === 'P3' || magic === 'P6' ? 3 : 1;
  let sample;
  if (magic === 'P4') {
    at++;
    const stride = Math.ceil(width / 8);
    const data = bytes.subarray(at);
    sample = (x, y) => (data[y * stride + (x >> 3)] >> (7 - (x & 7))) & 1;
  } else if (magic === 'P5' || magic === 'P6') {
    at++;
    const data = bytes.subarray(at);
    sample = (x, y, c) => data[(y * width + x) * channels + c];
  } else {
    const values = bytes.toString('latin1', at).match(bitmap ? /[01]/g : /\d+/g).map(Number);
    sample = (x, y, c = 0) => values[(y * width + x) * channels + c];
  }
  return { width, height, channels, bitmap, sample };
}

export function png(width, height, rgba) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const load = (name) => readPnm(readFileSync(new URL(name, source)));

/** Frames side by side, each centred in a cell of the largest size, as the sprite's hot spot is its centre. */
function strip(files) {
  const frames = files.map(([picture, mask]) => ({ picture: load(picture), mask: mask && load(mask) }));
  const cell = { width: Math.max(...frames.map((f) => f.picture.width)), height: Math.max(...frames.map((f) => f.picture.height)) };
  const width = cell.width * frames.length;
  const rgba = Buffer.alloc(width * cell.height * 4);
  frames.forEach(({ picture, mask }, i) => {
    const left = i * cell.width + Math.floor(cell.width / 2) - Math.floor(picture.width / 2);
    const top = Math.floor(cell.height / 2) - Math.floor(picture.height / 2);
    for (let y = 0; y < picture.height; y++) {
      for (let x = 0; x < picture.width; x++) {
        const o = ((top + y) * width + left + x) * 4;
        for (let c = 0; c < 3; c++) rgba[o + c] = picture.sample(x, y, picture.channels === 3 ? c : 0);
        // In a PBM a set bit is black: that is what the sprite library draws.
        rgba[o + 3] = !mask || mask.sample(x, y) === 1 ? 255 : 0;
      }
    }
  });
  return { width, height: cell.height, rgba };
}

export const SPRITES = {
  player: 'player/player', target: 'target/target', blue: 'enemyblue/blue', yellow: 'enemyyellow/yellow', orange: 'enemyorange/orange',
  bonus1: 'bonus1/bonus1', bonus2: 'bonus2/bonus2', bonus3: 'bonus3/bonus3', penguin: 'penguin/penguin',
};
export const TILES = {
  land: 'bg_normal.ppm', water: 'bg_water.pnm', mine: 'bg_bomb.ppm', score: 'bg_score.ppm',
  'icon-water': 'others/action_water.pnm', 'icon-land': 'others/action_land.pnm', 'icon-mine': 'others/action_bomb.pnm',
};

export function convert() {
  const out = {};
  for (const [name, stem] of Object.entries(SPRITES)) {
    out[name] = strip(Array.from({ length: 32 }, (_, i) => [`${stem}${i}.ppm`, `${stem}${i}.pbm`]));
  }
  for (const [name, file] of Object.entries(TILES)) out[name] = strip([[file, null]]);
  return out;
}

if (process.argv[1]?.endsWith('convert-art.mjs')) {
  for (const [name, image] of Object.entries(convert())) {
    writeFileSync(new URL(`${name}.png`, target), png(image.width, image.height, image.rgba));
    console.log(name, `${image.width}x${image.height}`);
  }
}
