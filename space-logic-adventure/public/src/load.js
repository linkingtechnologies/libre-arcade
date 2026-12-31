// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reads the pictures, the glyphs and the levels. read(path) returns the bytes of a file of public/.

import { decodePng } from './png.js';
import { parseList, WIDTH, HEIGHT } from './game.js';
import { Screen } from './screen.js';

export async function load(read) {
  const text = async (path) => new TextDecoder().decode(await read(path));
  const image = async (path) => {
    const picture = await decodePng(await read(path));
    if (picture.channels !== 4) throw new Error(`${path} has no transparency`);
    return picture;
  };
  const levels = parseList(await text('data/levels/_list.txt'));
  for (const level of levels) level.text = await text(`data/levels/${level.file}`);
  const screen = new Screen({
    width: WIDTH,
    height: HEIGHT,
    background: await image('assets/background.png'),
    tileset: await image('assets/tileset.png'),
    atlas: await image('assets/glyphs.png'),
    glyphs: JSON.parse(await text('data/glyphs.json')),
  });
  return { levels, screen };
}
