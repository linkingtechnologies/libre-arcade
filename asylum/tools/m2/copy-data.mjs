// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Copies the files the shipped Asylum loads (73) from archive A, byte for byte and under their archive names, into
// public/data/, and writes public/data/manifest.json (path, RISC OS name, size, SHA-256, archive member). Run again only
// to regenerate: the committed copies are checked against archive A by test/assets.test.mjs.
//
//   node tools/m2/copy-data.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openZip } from '../m1/zip.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ARCHIVE_A = join(here, '../../reference/original-source/asylumsrc.zip');
const APP = 'AsylumSrc/Asylum/HamAsylum/!Asylum/';
const OUT = join(here, '../../public/data');

// What loads each file : the GameCode's own file names (D2:52960-53480), with the
// zone directories <PsychoEgo$Path> etc. set by !RunImage3 to !Ego, !Psyche, !Id; and the 21 samples StasisLoad-ed by
// Code/!RunImage2.
export function shippedFiles() {
  const list = [];
  for (const f of ['GameScreen', 'ChatScreen', 'FSPBloke', 'FSPExplo', 'FSPChars', 'Music1', 'Music2']) list.push({ riscos: `Resources.${f}`, by: 'GameCode' });
  for (const zone of ['Ego', 'Psyche', 'Id']) {
    for (const f of ['Brain', 'FSPBlocks', 'FSPAliens', 'Backfile', 'Music1', 'Music2', 'Neurons.Backfile']) list.push({ riscos: `!${zone}.${f}`, by: 'GameCode' });
    for (let i = 1; i <= 8; i++) list.push({ riscos: `!${zone}.Neurons.Cell${i}`, by: 'GameCode' });
  }
  for (const v of ['Jump', 'Bonus', 'Explo', 'AtomExplo', 'Cannon', 'Rocket', 'Hiss', 'Stunned', 'SmallZap', 'BigZap', 'Organ',
    'Plink', 'PlinkHard', 'Raver', 'Dome', 'NasalStr', 'BassHollow', 'NasalBass', 'BassDrum', 'Snare', 'Cymbal']) list.push({ riscos: `Voices.${v}`, by: 'Code/!RunImage2' });
  return list;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const z = openZip(ARCHIVE_A);
  // RISC OS file names are case-insensitive: find each member by its lower-case path
  const members = new Map(z.names().filter((n) => n.startsWith(APP)).map((n) => [n.slice(APP.length).toLowerCase(), n]));
  const manifest = [];
  for (const f of shippedFiles()) {
    const member = members.get(f.riscos.replace(/\./g, '/').toLowerCase());
    if (!member) throw new Error(`${f.riscos}: not in archive A`);
    const path = member.slice(APP.length);
    const bytes = z.read(member);
    mkdirSync(dirname(join(OUT, path)), { recursive: true });
    writeFileSync(join(OUT, path), bytes);
    manifest.push({ path, riscos: f.riscos, loadedBy: f.by, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), member });
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ source: 'reference/original-source/asylumsrc.zip', files: manifest }, null, 1) + '\n');
  console.log(`${manifest.length} files copied to public/data/`);
}
