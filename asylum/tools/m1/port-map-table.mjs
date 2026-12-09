// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M1: writes the routine table of specs/port-map.md (between its BEGIN/END markers) from evidence/m1/d2-index.json,
// the SDL 0.3.2 sources and the module plan below. Every D2 label appears once: as a routine row, or in the
// "internal labels" cell of the routine it belongs to.
//
//   node tools/m1/port-map-table.mjs <d2-index.json> <sdl-src-dir> <port-map.md> <notes.json>

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [indexPath, sdlDir, mapPath, notesPath] = process.argv.slice(2);
if (!notesPath) { console.error('usage: port-map-table.mjs <d2-index.json> <sdl-src-dir> <port-map.md> <notes.json>'); process.exit(2); }
const index = JSON.parse(readFileSync(indexPath, 'utf8'));
const notes = JSON.parse(readFileSync(notesPath, 'utf8'));

// planned JS modules, by the D2 line where their part of the source starts (D2 is laid out by subsystem)
const MODULES = [
  [2050, 'game'], [3275, 'collision'], [3565, 'sound'], [4355, 'text'], [4960, 'bullets'], [6875, 'projectiles'],
  [8985, 'objects'], [9360, 'player'], [9960, 'hud'], [11365, 'explosions'], [12470, 'wakeup'], [13060, 'objects'],
  [14120, 'aliens'], [26345, 'platforms'], [27020, 'collision'], [27490, 'player'], [29585, 'bonus'], [30450, 'input'],
  [31215, 'player'], [36110, 'collision'], [37395, 'platforms'], [37820, 'collision'], [38540, 'player'],
  [39760, 'board'], [40020, 'bonus'], [40175, 'player'], [40795, 'player'], [40990, 'board'], [42065, 'bonus'],
  [44050, 'board'], [45180, 'render'], [46650, 'game'], [47050, 'render'], [47265, 'game'], [47635, 'render'],
  [48090, 'input'], [48175, 'menus'], [52500, 'files'], [56650, 'platform'], [57210, 'game'], [57420, 'menus'],
  [58365, 'game'], [59160, 'render'], [59410, 'game'],
];
const moduleOf = (line) => { let m = null; for (const [l, n] of MODULES) if (l <= line) m = n; return m; };

// SDL function definitions and goto labels
const fns = new Map(); const gotoLabels = new Map();
for (const f of readdirSync(sdlDir).filter((x) => x.endsWith('.c'))) {
  let fn = null;
  readFileSync(join(sdlDir, f), 'latin1').split('\n').forEach((l, n) => {
    const d = /^[A-Za-z_][\w\s*]*?\b([A-Za-z_]\w*)\s*\([^;]*$/.exec(l);
    if (d && !/^\s/.test(l) && !/^(if|while|for|switch|return|else)\b/.test(l)) { fn = d[1]; if (!fns.has(fn)) fns.set(fn, `${f}:${n + 1}`); }
    for (const m of l.matchAll(/(?:^|[;{}\s])([A-Za-z_]\w*):(?!:)/g)) {
      if (['default', 'public', 'private', 'case', 'http', 'https'].includes(m[1])) continue;
      if (!gotoLabels.has(m[1].toLowerCase())) gotoLabels.set(m[1].toLowerCase(), `${f}:${n + 1} (in ${fn})`);
    }
  });
}
const sdlOf = (name) => {
  if (fns.has(name)) return `\`${name}\` ${fns.get(name)}`;
  const g = gotoLabels.get(name.toLowerCase());
  if (g) return `label ${g}`;
  return '-';
};

const rows = [];
for (const r of index.routines) {
  const mod = moduleOf(r.line);
  const internal = r.labels.length ? r.labels.map((l) => `\`${l}\``).join(' ') : '';
  const note = notes[r.name] ?? '';
  rows.push(`| \`${r.name}\` | ${r.line}-${r.endLine} | ${r.reachedBy.join(', ')} | \`${mod}.js\` | ${sdlOf(r.name)} | ${internal} | ${note} |`);
}
const table = [
  '| D2 routine | D2 lines | Reached by | Planned JS module | SDL 0.3.2 counterpart | Internal labels (same JS function) | Notes |',
  '|---|---|---|---|---|---|---|',
  ...rows,
].join('\n');
const md = readFileSync(mapPath, 'utf8');
const begin = '<!-- BEGIN ROUTINE TABLE (tools/m1/port-map-table.mjs) -->';
const end = '<!-- END ROUTINE TABLE -->';
const a = md.indexOf(begin), b = md.indexOf(end);
if (a < 0 || b < 0) throw new Error('markers not found');
writeFileSync(mapPath, md.slice(0, a + begin.length) + '\n' + table + '\n' + md.slice(b));
const labelled = index.routines.reduce((n, r) => n + 1 + r.labels.length, 0);
const unknownNotes = Object.keys(notes).filter((k) => !index.routines.some((r) => r.name === k));
console.log(`${rows.length} routine rows; ${labelled} of ${index.labelCount} labels placed; SDL name matches: ${index.routines.filter((r) => fns.has(r.name)).length}; notes for unknown routines: ${unknownNotes.join(' ') || 'none'}`);
