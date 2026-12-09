// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M2b oracle tool: compares two player traces (trace.tsv of the SDL harness and of the ARM2 oracle) step by step.
// Rows are matched by framectr, the game's own logic-step counter (each side's last row with that value), so the two
// programs' different frame rates and menu timings do not matter. Only steps where both games are in play are compared.
//
//   node tools/m2b/compare-traces.mjs <a/trace.tsv> <b/trace.tsv> [--from K] [--to K] [--json]

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const COMPARED = ['frameinc', 'plzone', 'xpos', 'ypos', 'hvec', 'vvec', 'falling', 'plface', 'plstrength', 'lives', 'neuronctr', 'snuffctr', 'weapon', 'bonusctr'];

function byCtr(text) {
  const [head, ...lines] = text.trim().split('\n');
  const cols = head.split('\t');
  const m = new Map();
  for (const l of lines) {
    const v = l.split('\t');
    const row = Object.fromEntries(cols.map((c, i) => [c, v[i]]));
    if (row.lives === '0' && row.framectr === '0') continue; // before the game sets up
    m.set(+row.framectr, row);
  }
  return m;
}

export function compareTraces(aText, bText, { from = 1, to = Infinity } = {}) {
  const a = byCtr(aText), b = byCtr(bText);
  const steps = [...a.keys()].filter((k) => b.has(k) && k >= from && k <= to).sort((x, y) => x - y);
  const firstDiff = {};
  let identical = 0;
  for (const k of steps) {
    let same = true;
    for (const c of COMPARED) {
      if (a.get(k)[c] !== b.get(k)[c]) {
        same = false;
        if (!firstDiff[c]) firstDiff[c] = { framectr: k, a: a.get(k)[c], b: b.get(k)[c] };
      }
    }
    if (same) identical++;
  }
  const firstAny = Object.values(firstDiff).reduce((m, d) => Math.min(m, d.framectr), Infinity);
  return { steps: steps.length, from: steps[0], to: steps[steps.length - 1], identical, firstDivergence: Number.isFinite(firstAny) ? firstAny : null, firstDiff };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [fa, fb, ...rest] = process.argv.slice(2);
  const o = {};
  for (let i = 0; i < rest.length; i++) if (rest[i] === '--from') o.from = +rest[++i]; else if (rest[i] === '--to') o.to = +rest[++i];
  const r = compareTraces(readFileSync(fa, 'utf8'), readFileSync(fb, 'utf8'), o);
  if (rest.includes('--json')) console.log(JSON.stringify(r, null, 1));
  else {
    console.log(`steps compared: ${r.steps} (framectr ${r.from}-${r.to}); identical in every column: ${r.identical}`);
    console.log(r.firstDivergence === null ? 'no divergence' : `first divergence at framectr ${r.firstDivergence}`);
    for (const [c, d] of Object.entries(r.firstDiff)) console.log(`  ${c}: first differs at ${d.framectr} (${d.a} vs ${d.b})`);
  }
}
