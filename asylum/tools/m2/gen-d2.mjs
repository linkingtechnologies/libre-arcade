// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Generates public/src/engine/d2.js: the named constants of D2 (BASIC lines 40-1115, evaluated by the M1 assembler on
// the canonical source, so no value is typed by hand) and the data tables the source cannot reproduce, copied from the
// shipped GameCode bytes (decision D4: strengthcol is filled with RND at assembly time, D2:59720-59765).
// test/formats.test.mjs regenerates it and checks that the committed file is the same.
//
//   node tools/m2/gen-d2.mjs

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openZip } from '../m1/zip.mjs';
import { ARCHIVE_A, d2Layout } from '../m2b/oracle.mjs';
import { detokenize } from '../m0/bbc-detokenize.mjs';
import { unhammer } from '../../public/src/engine/data.js';

const here = dirname(fileURLToPath(import.meta.url));
export const OUT = join(here, '../../public/src/engine/d2.js');

export function generate() {
  const z = openZip(ARCHIVE_A);
  const L = d2Layout();
  const text = detokenize(z.read('AsylumSrc/Asylum/Asylum/!Asylum/Sources/D2'));
  const names = [];
  for (const line of text.split('\n')) {
    const m = /^\s*(\d+) ?([A-Za-z][A-Za-z0-9_]*)=/.exec(line);
    if (m && +m[1] >= 40 && +m[1] <= 1115 && !names.includes(m[2])) names.push(m[2]);
  }
  const consts = names.filter((n) => !['code', 'vars', 'storearea'].includes(n)).map((n) => [n, L.v(n)]);
  // the variables at R12 offsets (D2:1125-2015): bytes below o (64), words from o on (plscore is two words of digit
  // bytes, D2:1985)
  const vnames = [];
  for (const line of text.split('\n')) {
    const m = /^\s*(\d+) ?([A-Za-z][A-Za-z0-9_]*)=/.exec(line);
    if (m && +m[1] >= 1125 && +m[1] <= 2015 && !vnames.includes(m[2])) vnames.push(m[2]);
  }
  const o = L.v('o');
  const vars = vnames.map((n) => [n, L.v(n), L.v(n) < o ? 1 : 4]);
  const code = unhammer(z.read('AsylumSrc/Asylum/HamAsylum/!Asylum/Code/GAMECODE'));
  const hex = (a) => a.map((b) => '0x' + b.toString(16).padStart(2, '0')).join(', ');
  // FNmessage records (D2:60175): five words, the string from +20, ended by 0; the next record starts where message
  // (D2:4815-4845) says, the first word boundary after the 0 found scanning from +24
  const records = (label, n) => {
    let p = L.labels[label];
    for (let k = 0; k < n; k++) { let q = p + 24; while (L.bytes[q++] !== 0); p = (q + 3) & ~3; }
    return p - L.labels[label];
  };
  // the data the game reads in its code area: assembled from D2 (L.bytes, identical to the GameCode there, M1), except
  // where D2 cannot reproduce the GameCode (decision D4): strengthcol (RND) and rockettab, splittab, projsplittab, rocketbursttab, alspintab (BASIC V's SIN)
  const data = [
    ['strengthcol', 'GameCode', 72, 'D2:59710-59765, 36 red then 36 grey colour bytes, RND at assembly time'],
    ['rockettab', 'GameCode', (4 + (L.v('rockettablen') - 8 + 1) + 4) * 4, 'D2:59885-59985, 4 zeros, 256*SIN over rockettablen-8 steps, 4 zeros'],
    ['addtab', 'D2', 32, 'D2:59800-59840, the powers of ten for scoreadd'],
    ['completemes', 'D2', records('completemes', 3), 'D2:47385-47400, three messages'],
    ['completedgamemes', 'D2', records('completedgamemes', 1), 'D2:47405-47410'],
    ['nostickmes', 'D2', records('nostickmes', 1), 'D2:30685-30690'],
    ['initvars', 'D2', 32, 'D2:59550-59590, the player block getvars copies into place'],
    ['boobyvectab', 'D2', 32, 'D2:41835-41895, the four booby-trap directions, two words each'],
    ['splittab', 'GameCode', 56, "D2:6090-6130, seven (256*SIN, 256*COS) pairs for a splitting bullet (BASIC V's SIN)"],
    ['projsplittab', 'GameCode', 40, 'D2:8070-8110, five pairs for a splitting projectile'],
    ['rocketbursttab', 'GameCode', 40, 'D2:8345-8385, five (256*SIN, 256*COS) pairs for a rocket burst'],
    ['alspintab', 'GameCode', 160, 'D2:18700-18745, twenty (2560*SIN, 2560*COS) pairs round a circle of sixteen steps, for the spinning aliens'],
    ['startmess', 'D2', records('startmess', 1), 'D2:4885-4890'],
    ['deathmess', 'D2', records('deathmess', 2), 'D2:4940-4950, two messages'],
    ['reincarnatemes', 'D2', records('reincarnatemes', 2), 'D2:42780-42790, two messages'],
    ...['bonus1mes', 'bonus2mes', 'bonus3mes', 'bonus5mes', 'bonus10mes'].map((l) => [l, 'D2', records(l, 1), `D2:43035-43090 (bonus4mes is never shown: megabonus sends bonushigh+4 to bonus5)`]),
    // M5: the menus' messages (FNmessage records)
    ...[['escapemes', 6, '46605-46640'], ['optionsmes', 6, '48670-48700'], ['getzonemes', 6, '48955-48985'], ['idnowaymes', 3, '49120-49135'],
      ['choosecontrolmes', 3, '49240-49250'], ['keyleftmes', 1, '49370'], ['keyrightmes', 1, '49380'], ['keyupmes', 1, '49390'],
      ['keydownmes', 1, '49400'], ['keyfiremes', 1, '49410'], ['choosestickmes', 3, '49540-49550'], ['choosestickmes2', 6, '49560-49585'],
      ['tunegamemes', 4, '49760-49775'], ['tunesoundmes', 10, '49895-49975'], ['tunevolumemes', 7, '50585-50620'],
      ['tunespeedmes', 7, '51090-51135'], ['preludemes', 3, '51890-51905'], ['preludemes2', 11, '51915-51970'],
      ['highscorepress', 1, '57410'], ['hstmes', 1, '58125']]
      .map(([l, n, at]) => [l, 'D2', records(l, n), `D2:${at}, ${n} message${n > 1 ? 's' : ''}`]),
    ['weapmestab', 'D2', L.labels.m16 + records('m16', 1) - L.labels.weapmestab, 'D2:40705-40950, sixteen offsets then messages m1-m16; weaponcheck zeroes an offset once its message is shown'],
  ];
  const bytesOf = ([label, from, len]) => [...(from === 'GameCode' ? code : L.bytes).subarray(L.labels[label], L.labels[label] + len)];
  return [
    '// SPDX-FileCopyrightText: 2026 Libre Arcade contributors',
    '// SPDX-License-Identifier: GPL-3.0-or-later',
    '//',
    '// GENERATED by tools/m2/gen-d2.mjs from D2 (the canonical source) and the shipped GameCode. Do not edit.',
    '',
    '// D2\'s named constants (BASIC lines 40-1115)',
    'export const K = Object.freeze({',
    ...consts.map(([n, v]) => `  ${n}: ${v},`),
    '});',
    '',
    '// the variables at R12 offsets (D2:1125-2015): name, offset, width in bytes',
    'export const VARS = Object.freeze({',
    ...vars.map(([n, off, w]) => `  ${n}: [${off}, ${w}],`),
    '});',
    '',
    '// the data the game reads in its code area: label: [offset from the start of the code, bytes]. Taken from the bytes',
    '// D2 assembles to, except strengthcol and rockettab, which D2 cannot reproduce and come from the shipped GameCode',
    '// (decision D4)',
    'export const CODE_DATA = Object.freeze({',
    ...data.map((d) => `  // ${d[3]}; from ${d[1] === 'GameCode' ? 'the GameCode' : 'D2'}
  ${d[0]}: [${L.labels[d[0]]}, Uint8Array.of(${hex(bytesOf(d))})],`),
    '});',
    '',
    '// the characters of the menus that D2 rewrites as options change (D2:49905-51125: the tick, 16, or its absence, 17, at the',
    '// start of a message): offsets from the start of the code, as the BASIC variables sound1 to sound7, tunevol1, speed1, speed2 hold them',
    'export const CODE_MARKS = Object.freeze({',
    ...['sound1', 'sound2', 'sound3', 'sound4', 'sound5', 'sound6', 'sound7', 'tunevol1', 'speed1', 'speed2'].map((n) => `  ${n}: ${L.v(n) - 0x3e21c},`),
    '});',
    '',
  ].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(OUT, generate());
  console.log(`wrote ${OUT}`);
}
