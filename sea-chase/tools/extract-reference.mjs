// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Writes reference/ from a clone of savetz/edfries-seachase: the upstream text files, and from the disk
// image only Fries's own files. The image itself, with its third-party tools, stays outside.
//   node tools/extract-reference.mjs <path-to-clone>
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileOf, readXfd } from './lib/xfd.mjs';

const clone = process.argv[2];
if (!clone) throw new Error('usage: node tools/extract-reference.mjs <path-to-clone>');
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'reference');
const UPSTREAM = ['LICENSE', 'README.md', ...['bonus', 'brdsea', 'dspsea', 'player', 'scorer', 'title'].map((n) => `Source/Readable/${n}.src`)];
const DISK = [
  'DSPSEA.SRC', 'TITLE.SRC', 'DATSEA.SRC', 'BRDSEA.SRC', 'PLAYER.SRC', 'SCORER.SRC', 'BONUS.SRC', // the program
  'DSPSEA.BAK', 'TITLE.BAK', 'DATSEA.BAK', // earlier states
  'DSPSEA.OBJ', 'TITLE.OBJ', 'DATSEA.OBJ', 'SETSEA.OBJ', // assembled objects
];

const sums = [];
function keep(path, data) {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), data);
  sums.push(`${createHash('sha256').update(data).digest('hex')}  ${path}`);
}
for (const path of UPSTREAM) keep(`edfries-seachase/${path}`, readFileSync(join(clone, path)));
const file = fileOf(readXfd(readFileSync(join(clone, 'Source', 'seachase.xfd'))));
for (const name of DISK) keep(`disk/${name}`, file(name));
writeFileSync(join(out, 'SHA256SUMS'), `${sums.join('\n')}\n`);
console.log(`${sums.length} files written to reference/`);
