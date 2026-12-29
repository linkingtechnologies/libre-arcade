// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Parses every level, sprite and TGA in public/data and prints what each level uses.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseLevel, parseSprite, parseTga, CELL, ENEMY } from '../public/src/formats.mjs';

const data = fileURLToPath(new URL('../public/data/', import.meta.url));
const names = (await readdir(data, { recursive: true })).map((name) => name.replaceAll('\\', '/')).sort();
const name = (table, value) => Object.keys(table).find((key) => table[key] === value);
const totals = { hlv: 0, spr: 0, tga: 0, failed: 0 };
for (const file of names) {
  const kind = file.split('.').pop();
  if (!(kind in totals)) continue;
  const bytes = new Uint8Array(await readFile(data + file));
  try {
    const parsed = { hlv: parseLevel, spr: parseSprite, tga: parseTga }[kind](bytes);
    totals[kind]++;
    if (kind !== 'tga' && parsed.size !== bytes.length) console.log(`${file}: ${bytes.length - parsed.size} bytes left over`);
    if (kind === 'hlv') {
      const cells = [...new Set(parsed.cells.flat().map((c) => name(CELL, c.type)))].filter((c) => c !== 'BLANK');
      console.log(file.replace('stories/', ''), `${parsed.cols}x${parsed.rows} t=${parsed.maxTime} g=${parsed.gravity.toFixed(1)} ${parsed.theme}`,
        cells.join(','), `enemies=${parsed.enemies.map((e) => name(ENEMY, e.type)).join(',')} objects=${parsed.objects.length} ropes=${parsed.ropes.length}`);
    }
  } catch (error) {
    totals.failed++;
    console.log(`${file}: ${error.message}`);
  }
}
console.log(totals);
