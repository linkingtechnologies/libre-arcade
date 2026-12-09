// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M1 index of the canonical engine source: the final D2 with d2-shipped-patch.json applied in memory, which assembles
// to the shipped GameCode (see d2-compare.mjs). Writes, for every label: its offset in the code, its D2 line, the
// routine it belongs to; and for every routine (a label some BL reaches, plus the entry point): its line span, the
// routines it calls (BL), the routines it jumps into (B to another routine), the SWIs it calls, and the variables of
// the random generators it touches.
//
//   node tools/m1/d2-index.mjs <asylumsrc.zip> <out.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openZip } from './zip.mjs';
import { detokenize } from '../m0/bbc-detokenize.mjs';
import { assembleD2, moduleSwis } from './d2-asm.mjs';

const [zipPath, outPath] = process.argv.slice(2);
if (!zipPath || !outPath) { console.error('usage: d2-index.mjs <asylumsrc.zip> <out.json>'); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
const zip = openZip(zipPath);
const patch = JSON.parse(readFileSync(join(here, 'd2-shipped-patch.json'), 'utf8'));

let text = detokenize(zip.read('AsylumSrc/' + patch.source), true);
{
  const lines = text.split('\n');
  for (const e of patch.edits) {
    const k = lines.findIndex((l) => +(/^\s*(\d+)/.exec(l)?.[1]) === e.line);
    if (k < 0 || lines[k].replace(/^\s*\d+ ?/, '').trim() !== e.expect) throw new Error(`patch: line ${e.line} differs`);
    lines.splice(k, 1, ...e.replace.map((r) => r.replace(/^(\d+) /, (_, n) => n.padStart(5) + ' ')));
  }
  text = lines.join('\n');
}
const srcLines = text.split('\n').filter(Boolean).map((l) => { const m = /^\s*(\d+) ?(.*)$/.exec(l); return { n: +m[1], t: m[2] }; });

const swis = {};
for (const m of ['Blitz', 'FastSpr', 'BodgeMusic', 'Stasis']) Object.assign(swis, moduleSwis(zip.read(`AsylumSrc/Asylum/HamAsylum/!Asylum/Modules/${m}`)));
const r = assembleD2(text, { swis });

// the end of assembly: everything after the OSCLI "SAVE" line is BASIC that is never assembled
const lastAsmLine = Math.max(...r.lineAt);
const labels = Object.entries(r.labelLines).map(([name, line]) => ({ name, line, offset: r.labels[name] }))
  .sort((a, b) => a.line - b.line || a.offset - b.offset);

// routines: targets of BL, and entries of the jump tables (EQUD label-base, as aljumptab), found in the source text
const reBL = /^(?:\.[\w@`]+\s+)?BL(EQ|NE|CS|CC|HS|LO|MI|PL|VS|VC|HI|LS|GE|LT|GT|LE|AL)?\s+([A-Za-z_][\w@`]*)/;
const reB = /^(?:\.[\w@`]+\s+)?B(EQ|NE|CS|CC|HS|LO|MI|PL|VS|VC|HI|LS|GE|LT|GT|LE|AL)?\s+([A-Za-z_][\w@`]*)/;
const callTargets = new Set();
for (const { t } of srcLines) {
  for (const part of t.split(':')) { const m = reBL.exec(part.trim()); if (m && m[2] in r.labelLines) callTargets.add(m[2]); }
}
const tableTargets = new Set();
for (const { t } of srcLines) { const m = /^\s*(?:\.[\w@`]+\s+)?EQUD\s+([A-Za-z_][\w@`]*)\s*-\s*([A-Za-z_][\w@`]*)\s*$/.exec(t.replace(/;.*$/, '')); if (m && m[1] in r.labelLines) tableTargets.add(m[1]); }
const entry = labels[0]?.name;
const routineNames = new Set([entry, ...callTargets, ...tableTargets]);
const routines = labels.filter((l) => routineNames.has(l.name));
const routineAtLine = (line) => { let best = null; for (const x of routines) if (x.line <= line) best = x; else break; return best; };

const info = new Map(routines.map((x, k) => [x.name, {
  name: x.name, line: x.line, endLine: (routines[k + 1]?.line ?? lastAsmLine + 1) - 1, offset: '0x' + x.offset.toString(16).padStart(5, '0'),
  reachedBy: [callTargets.has(x.name) ? 'BL' : null, tableTargets.has(x.name) ? 'jump table' : null, x.name === entry ? 'entry' : null].filter(Boolean),
  calls: new Set(), jumpsInto: new Set(), calledBy: new Set(), swis: new Set(), random: new Set(), labels: [],
}]));
for (const l of labels) { const rt = routineAtLine(l.line); if (rt && l.name !== rt.name) info.get(rt.name).labels.push(l.name); }
for (const { n, t } of srcLines) {
  if (n > lastAsmLine) break;
  const rt = routineAtLine(n); if (!rt) continue;
  const I = info.get(rt.name);
  for (const raw of t.split(':')) {
    const part = raw.replace(/;.*$/, '').trim();
    let m = reBL.exec(part);
    if (m && m[2] in r.labelLines) { I.calls.add(m[2]); info.get(m[2])?.calledBy.add(rt.name); continue; }
    m = reB.exec(part);
    if (m && routineNames.has(m[2]) && m[2] !== rt.name) I.jumpsInto.add(m[2]);
    m = /SWI[A-Z]*\s+"([^"]+)"/.exec(part); if (m) I.swis.add(m[1].replace(/^X/, ''));
    for (const v of ['rnseed', 'lifeseed1', 'lifeseed2']) if (new RegExp(`#${v}\\b`).test(part)) I.random.add(v);
  }
}
const out = {
  source: patch.source + ' + tools/m1/d2-shipped-patch.json (assembles to the shipped GameCode)',
  labelCount: labels.length,
  routineCount: routines.length,
  lastAssembledLine: lastAsmLine,
  routines: [...info.values()].map((I) => ({ ...I, calls: [...I.calls], jumpsInto: [...I.jumpsInto], calledBy: [...I.calledBy], swis: [...I.swis], random: [...I.random] })),
  labels: labels.map((l) => ({ ...l, offset: '0x' + l.offset.toString(16).padStart(5, '0'), routine: routineAtLine(l.line)?.name ?? null })),
};
writeFileSync(outPath, JSON.stringify(out, null, 1) + '\n');
console.log(`${labels.length} labels, ${routines.length} routines, last assembled line ${lastAsmLine}`);
