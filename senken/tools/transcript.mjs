#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-only
// Does in JavaScript what tools/oracle/harness.c does with the original: reads a
// script of commands and writes what the server says.
//
//   node tools/transcript.mjs SEED TRANSCRIPT < script

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from '../public/src/rules/server.js';

const DUMP = ['refreshboard', 'stats', 'finances', 'populationstats', 'gethappiness'];
const data = fileURLToPath(new URL('../public/data/', import.meta.url));

export function loadData() {
  const games = {};
  for (const file of readdirSync(`${data}games`)) games[file] = readFileSync(`${data}games/${file}`, 'latin1');
  return { tilesData: readFileSync(`${data}img/tiles.data`, 'latin1'), games };
}

/** The whole transcript of a script, one byte per character. */
export function play(seed, script) {
  const server = new Server({ ...loadData(), seed });
  const parts = [];
  for (const line of script.split(/\r?\n/)) {
    if (line === '' || line.startsWith('#')) continue;
    const days = /^!days (\d+)/.exec(line);
    if (days) for (let i = 0; i < Number(days[1]); i++) server.passDay();
    else if (line === '!dump') DUMP.forEach((command) => server.command(command));
    else server.command(line);
    parts.push(server.read());
  }
  return parts.join('');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [seed, out] = process.argv.slice(2);
  writeFileSync(out, play(Number(seed), readFileSync(0, 'latin1')), 'latin1');
}
