// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The 8 KB of the Romox cartridge at $A000-$BFFF, built from reference/disk. M0 found all the bytes the
// disk defines identical in the cartridge dump; the rest (gaps and vectors) is left zero.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mac65, segments } from './mac65.mjs';

const disk = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'reference', 'disk');
export const diskFile = (name) => readFileSync(join(disk, name));

export function cartridge() {
  const { assemble } = mac65(diskFile);
  const image = new Uint8Array(0x2000);
  const symbols = {};
  const place = (memory, offset = 0) => { for (const [a, v] of memory) image[a + offset - 0xa000] = v; };
  for (const name of ['DSPSEA.SRC', 'TITLE.SRC']) {
    const built = assemble(name);
    place(built.memory);
    symbols[name.slice(0, -4)] = built.symbols;
  }
  // tiles and title font are assembled for $4x00 and sit at $Ax00 in the cartridge (see CHSETMOVE)
  place(segments(diskFile('DATSEA.OBJ')), 0x6000);
  place(segments(diskFile('SETSEA.OBJ')), 0x6000);
  return { image, symbols };
}
