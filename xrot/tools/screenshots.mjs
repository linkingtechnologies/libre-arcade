#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Writes screenshots/ from the port itself: the game window, three times its size.
//   node tools/screenshots.mjs

import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

import courses from '../public/src/courses.js';
import fonts from '../public/src/fonts.js';
import packedBackgrounds from '../public/src/backgrounds.js';
import { Game } from '../public/src/game.js';
import { decode } from '../public/src/pictures.js';
import { HEIGHT, WIDTH } from '../public/src/window.js';
import { EN } from '../public/src/words.js';
import { pictures } from './scenarios.mjs';

const SCALE = 3;

function png(px) {
  const w = WIDTH * SCALE;
  const h = HEIGHT * SCALE;
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const value = px[Math.floor(y / SCALE) * WIDTH + Math.floor(x / SCALE)];
      raw.writeUIntBE(value, y * (w * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const check = Buffer.alloc(4);
    check.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, check]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const game = new Game({
  pictures,
  backgrounds: Object.fromEntries(Object.entries(packedBackgrounds).map(([name, p]) => [name, decode(p)])),
  fonts,
  words: { ...EN, none: 'none' },
  courses,
  records: null,
  seed: 3,
});
const save = (name) => writeFileSync(new URL(`../screenshots/${name}.png`, import.meta.url), png(game.win.px));
const run = (ms) => {
  for (let t = 0; t < ms; t += 10) game.advance(10);
};

run(7000);
save('02-title');
game.key('space', true);
save('03-courses');
game.key('5', true);
run(2500);
game.key('right', true);
run(360);
game.key('right', false);
run(300);
save('01-in-play');
