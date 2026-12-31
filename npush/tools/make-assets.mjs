#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes public/src/assets.js from the frozen original: the level files, byte
// for byte, and the title drawing kept inside npush.cpp.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const reference = new URL('../reference/npush-r37/', import.meta.url);

export function assets() {
  // the order of std::set<std::string>: by bytes
  const names = readdirSync(new URL('levels/', reference)).filter((n) => n.startsWith('Level')).sort();
  const levels = names.map((name) => ({ name, text: readFileSync(new URL(`levels/${name}`, reference), 'latin1') }));
  const source = readFileSync(new URL('npush.cpp', reference), 'latin1');
  const start = source.indexOf('std::string msg[] = {');
  const block = source.slice(start, source.indexOf('};', start));
  const logo = [...block.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, '$1'));
  return { levels, logo };
}

export function render({ levels, logo }) {
  return [
    '// SPDX-FileCopyrightText: 2008 The nPush Developers',
    '// SPDX-License-Identifier: GPL-2.0-or-later',
    '//',
    '// Written by tools/make-assets.mjs from reference/npush-r37. Do not edit.',
    '',
    `export const LEVELS = ${JSON.stringify(levels, null, 1)};`,
    '',
    `export const LOGO = ${JSON.stringify(logo, null, 1)};`,
    '',
  ].join('\n');
}

if (process.argv[1]?.endsWith('make-assets.mjs')) {
  writeFileSync(new URL('../public/src/assets.js', import.meta.url), render(assets()));
}
