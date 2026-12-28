// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The cartridge image and its symbols, from a clone of the upstream repository. The clone is named by
// the ANTEATER_CLONE environment variable; its disk image is not kept in this collection.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readDisk } from './m0/lib/xfd.mjs';
import { assemble } from './m0/lib/asm.mjs';
import { cartridge } from './m0/lib/obj.mjs';

export const IMAGE_SHA256 = 'ab783987c4beb0c7cee470d8be22e2997d42fa4697d0291acdc4da6b4fbc195d';

export function loadRom(clone = process.env.ANTEATER_CLONE) {
  if (!clone) throw new Error('set ANTEATER_CLONE to a clone of github.com/savetz/edfries-anteater');
  const image = readFileSync(`${clone}/anteater.xfd`);
  if (createHash('sha256').update(image).digest('hex') !== IMAGE_SHA256) throw new Error('anteater.xfd is not the audited image');
  const { files } = readDisk(image);
  const { cart } = cartridge((name) => files.find((f) => f.name === name && !f.deleted).data);
  const reference = new URL('../reference/edfries-anteater/', import.meta.url);
  const source = (name) => readFileSync(new URL(name.toLowerCase(), reference), 'latin1');
  const edits = JSON.parse(readFileSync(new URL('./m0/cartridge-edits.json', import.meta.url), 'utf8'));
  return {
    cart,
    game: assemble(source, 'dspant.src', [], edits).sym,
    title: assemble(source, 'title.src').sym,
  };
}
