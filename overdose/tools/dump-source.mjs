// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Prints a tokenised Blitz Basic 2 source from the original archive, with line
// numbers and every two-byte keyword as {xxxx}. specs/port-map.md cites these
// lines and lists what the keywords stand for.
//
//   node tools/dump-source.mjs [file]      file: hihi23 (the game) or leveled4

import { readFile } from 'node:fs/promises';
import { readLha } from './lha.mjs';

const name = process.argv[2] ?? 'hihi23';
const archive = await readFile(new URL('../reference/Overdose_src.lha', import.meta.url));
const data = readLha(archive).get(`overdose/${name}`);
if (!data) throw new Error(`no overdose/${name} in the archive`);

const lines = [''];
for (let i = 0; i < data.length; i++) {
  if (data[i] === 0) lines.push('');
  else if (data[i] >= 0x80 && i + 1 < data.length) {
    lines[lines.length - 1] += `{${data[i].toString(16)}${data[++i].toString(16).padStart(2, '0')}}`;
  } else lines[lines.length - 1] += String.fromCharCode(data[i]);
}
console.log(lines.map((line, n) => `${String(n + 1).padStart(4)}  ${line.trimEnd()}`).join('\n'));
