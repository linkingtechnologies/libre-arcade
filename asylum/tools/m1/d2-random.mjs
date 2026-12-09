// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M1: every random-number site of the canonical engine source (final D2 + d2-shipped-patch.json), with the exact
// generator step it applies and how the result is used, joined with the random() calls of the SDL 0.3.2 port by
// function name.
//
//   node tools/m1/d2-random.mjs <asylumsrc.zip> <d2-index.json> <sdl-src-dir> <out.json>

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openZip } from './zip.mjs';
import { detokenize } from '../m0/bbc-detokenize.mjs';

const [zipPath, indexPath, sdlDir, outPath] = process.argv.slice(2);
if (!outPath) { console.error('usage: d2-random.mjs <asylumsrc.zip> <d2-index.json> <sdl-src-dir> <out.json>'); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
const patch = JSON.parse(readFileSync(join(here, 'd2-shipped-patch.json'), 'utf8'));
const index = JSON.parse(readFileSync(indexPath, 'utf8'));
let text = detokenize(openZip(zipPath).read('AsylumSrc/' + patch.source), true);
{
  const lines = text.split('\n');
  for (const e of patch.edits) {
    const k = lines.findIndex((l) => +(/^\s*(\d+)/.exec(l)?.[1]) === e.line);
    if (k < 0 || lines[k].replace(/^\s*\d+ ?/, '').trim() !== e.expect) throw new Error(`patch: line ${e.line} differs`);
    lines.splice(k, 1, ...e.replace.map((r) => r.replace(/^(\d+) /, (_, n) => n.padStart(5) + ' ')));
  }
  text = lines.join('\n');
}
// one entry per assembler statement, comments removed
const stmts = [];
for (const l of text.split('\n').filter(Boolean)) {
  const m = /^\s*(\d+) ?(.*)$/.exec(l);
  if (+m[1] > index.lastAssembledLine) break;
  for (const p of m[2].split(':')) { const s = p.replace(/;.*$/, '').replace(/^\.[\w@`]+\s*/, '').trim(); if (s) stmts.push({ line: +m[1], s }); }
}
const routineOf = (line) => { let best = null; for (const r of index.routines) if (r.line <= line) best = r.name; return best; };

const sites = [];
for (let k = 0; k < stmts.length; k++) {
  const m = /^LDR\s+(R\d+),\s*\[R12,#(rnseed|lifeseed1|lifeseed2)\]$/.exec(stmts[k].s);
  if (!m) continue;
  const [, reg, seed] = m;
  const step = [];
  let store = null;
  for (let j = k + 1; j < Math.min(stmts.length, k + 8); j++) {
    const s = stmts[j].s;
    if (new RegExp(`^STR\\s+${reg},\\s*\\[R12,#${seed}\\]$`).test(s)) { store = stmts[j].line; break; }
    if (new RegExp(`^(EOR|ADD|SUB|MOV|ORR)\\s+${reg},`).test(s)) step.push(s); else break;
  }
  // how the value is used: the next statements that read the register, up to the next write of it or a branch
  const uses = [];
  const from = store ? stmts.findIndex((x, q) => q > k && x.line === store) + 1 : k + 1 + step.length;
  for (let j = from; j < Math.min(stmts.length, from + 6); j++) {
    const s = stmts[j].s;
    if (new RegExp(`\\b${reg}\\b`).test(s.replace(/^\w+\s+R\d+,/, ''))) uses.push(`${stmts[j].line} ${s}`);
    if (/^B/.test(s) || new RegExp(`^\\w+\\s+${reg},`).test(s) && !new RegExp(`^(CMP|TST|TEQ|CMN|STR)`).test(s)) break;
  }
  const variant = step.map((s) => s.replace(new RegExp(`\\b${reg}\\b`, 'g'), 'x')).join('; ');
  sites.push({ seed, line: stmts[k].line, routine: routineOf(stmts[k].line), register: reg, step: variant || '(read only)', storedAt: store, uses });
}

// SDL random() calls by function
const sdl = {};
for (const f of readdirSync(sdlDir).filter((x) => x.endsWith('.c'))) {
  let fn = null;
  readFileSync(join(sdlDir, f), 'latin1').split('\n').forEach((l, n) => {
    const d = /^[A-Za-z_][\w\s*]*?\b([A-Za-z_]\w*)\s*\([^;]*$/.exec(l);
    if (d && !/^\s/.test(l) && !/^(if|while|for|switch|return)\b/.test(l)) fn = d[1];
    const c = (l.replace(/\/\/.*$/, '').match(/\brandom\s*\(\s*\)/g) ?? []).length;
    if (c && fn) (sdl[fn] ??= []).push({ file: f, line: n + 1, calls: c });
  });
}
const variants = {};
for (const s of sites) variants[`${s.seed}: ${s.step}`] = (variants[`${s.seed}: ${s.step}`] ?? 0) + 1;
const byRoutine = {};
for (const s of sites) (byRoutine[s.routine] ??= []).push(s.line);
const join2 = Object.entries(byRoutine).map(([routine, lines]) => ({
  routine, d2Sites: lines.length, d2Lines: lines,
  sdlCalls: (sdl[routine] ?? []).reduce((a, x) => a + x.calls, 0), sdlLines: (sdl[routine] ?? []).map((x) => `${x.file}:${x.line}`),
}));
const sdlOnly = Object.entries(sdl).filter(([fn]) => !(fn in byRoutine)).map(([fn, v]) => ({ function: fn, calls: v.reduce((a, x) => a + x.calls, 0), lines: v.map((x) => `${x.file}:${x.line}`) }));
writeFileSync(outPath, JSON.stringify({
  source: index.source, siteCount: sites.length, variants, sites, byRoutine: join2, sdlFunctionsWithoutD2Site: sdlOnly,
  sdlRandomCallsTotal: Object.values(sdl).flat().reduce((a, x) => a + x.calls, 0),
}, null, 1) + '\n');
console.log(`${sites.length} D2 sites in ${join2.length} routines; variants:`, variants);
console.log('SDL random() calls:', Object.values(sdl).flat().reduce((a, x) => a + x.calls, 0), 'SDL-only functions:', sdlOnly.map((x) => x.function).join(' '));
