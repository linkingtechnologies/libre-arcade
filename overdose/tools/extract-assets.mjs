// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Copies the pictures, shapes and sounds the game uses from the original source
// archive into public/assets/, byte for byte.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readLha } from './lha.mjs';

// Not taken: samps/Explo3, the explosion, which no level of the game can play
// and whose origin the archive does not say; gfx/options.balk.shp, never drawn.
export const ASSETS = [
  'gfx/gameback5', 'gfx/introback.004', 'gfx/lastintro7', 'gfx/game.pal', 'gfx/options.pal',
  'gfx/lastintro7.pal', 'gfx/blocks7.shp', 'gfx/statusfont.shp', 'gfx/font4.shp2',
  'samps/ButtonClick.1', 'samps/BlockClick5.1', 'samps/Bonus3.1', 'samps/applaus2',
  'samps/superapplaus2', 'samps/lose4', 'samps/dynamite9.med',
];

export async function originalAssets() {
  const archive = await readFile(new URL('../reference/Overdose_src.lha', import.meta.url));
  const files = readLha(archive);
  return new Map(ASSETS.map((name) => {
    const data = files.get(`overdose/${name}`);
    if (!data) throw new Error(`no overdose/${name} in the archive`);
    return [name, data];
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [name, data] of await originalAssets()) {
    const target = new URL(`../public/assets/${name}`, import.meta.url);
    await mkdir(fileURLToPath(new URL('.', target)), { recursive: true });
    await writeFile(target, data);
  }
  console.log(`${ASSETS.length} files written to public/assets/`);
}
