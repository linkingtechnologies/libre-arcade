// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M2b oracle: runs the four M0 evidence scenarios on the ARM2 oracle (the shipped GameCode), each aligned to the SDL
// 0.3.2 run's logic steps (align-scenario.mjs), compares the player traces with the M0 SDL traces (compare-traces.mjs)
// and writes everything to evidence/m2b/. Also re-runs physics-ego with the code loaded at another address and checks
// that no output changes.
//
//   node tools/m2b/run-all.mjs [outdir]   (default evidence/m2b)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { runOracle, writeRun, parseScenario } from './oracle.mjs';
import { alignScenario } from './align-scenario.mjs';
import { compareTraces, COMPARED } from './compare-traces.mjs';
import { decodePng, diffPng, sideBySide } from './png-diff.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '../..');
const OUT = process.argv[2] ?? join(ROOT, 'evidence/m2b');
const SC = join(ROOT, 'tools/m0/oracle/scenarios');
const SDL = join(ROOT, 'evidence/m0/sdl-0.3.2/traces');

const runs = [
  { id: 'tour-ego', scenario: 'tour-ego.txt', maxMs: 30000, shots: [100, 140, 300, 600, 900, 1200], sdlFrame: ['06-ego-in-play.png', 1000] },
  { id: 'physics-ego', scenario: 'physics-ego.txt', maxMs: 40000, shots: [] },
  { id: 'psyche', scenario: 'zone-start.txt', maxMs: 20000, zone: 2, shots: [400], sdlFrame: ['08-psyche-in-play.png', 500] },
  { id: 'id', scenario: 'zone-start.txt', maxMs: 20000, zone: 3, idpermit: true, shots: [400], sdlFrame: ['09-id-in-play.png', 500] },
];
const FRAMES = join(ROOT, 'evidence/m0/sdl-0.3.2/frames');

// every step that differs, per column, as ranges "a-b"
function diffRanges(sdlText, oraText) {
  const rows = (t) => {
    const [h, ...l] = t.trim().split('\n');
    const c = h.split('\t');
    const m = new Map();
    for (const x of l) { const v = x.split('\t'); const r = Object.fromEntries(c.map((k, i) => [k, v[i]])); if (!(r.lives === '0' && r.framectr === '0')) m.set(+r.framectr, r); }
    return m;
  };
  const a = rows(sdlText), b = rows(oraText);
  const out = {};
  for (const col of COMPARED) {
    const ks = [...a.keys()].filter((k) => k >= 1 && b.has(k) && a.get(k)[col] !== b.get(k)[col]).sort((x, y) => x - y);
    if (!ks.length) continue;
    const ranges = [];
    for (const k of ks) { const r = ranges[ranges.length - 1]; if (r && r[1] === k - 1) r[1] = k; else ranges.push([k, k]); }
    out[col] = { steps: ks.length, ranges: ranges.map(([x, y]) => (x === y ? `${x}` : `${x}-${y}`)) };
  }
  return out;
}

mkdirSync(OUT, { recursive: true });
const summary = { generated: 'tools/m2b/run-all.mjs', oracle: 'shipped GameCode (HamAsylum, 1995-01-30) on tools/m2b', runs: {} };
for (const r of runs) {
  const sdlText = readFileSync(join(SDL, `${r.id}.tsv`), 'utf8');
  const aligned = alignScenario(readFileSync(join(SC, r.scenario), 'utf8'), sdlText);
  const dir = join(OUT, r.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'scenario.aligned.txt'), aligned);
  // the SDL frame of M0 at a given flip shows the game at the framectr of that trace row; the oracle shoots the same
  const sdlCtr = r.sdlFrame ? +sdlText.trim().split('\n').find((l) => l.split('\t')[0] === String(r.sdlFrame[1])).split('\t')[2] : null;
  const t0 = Date.now();
  const out = runOracle({ script: parseScenario(aligned), maxMs: r.maxMs, zone: r.zone, idpermit: r.idpermit, shots: r.shots, shotsCtr: sdlCtr ? [sdlCtr] : [] });
  writeRun(out, dir);
  const oraText = readFileSync(join(dir, 'trace.tsv'), 'utf8');
  const cmp = compareTraces(sdlText, oraText);
  summary.runs[r.id] = {
    status: out.status, frames: out.trace.length, vsyncs: out.machine.vsyncs, instructions: out.machine.cpu.steps,
    safetyVsyncs: out.machine.safetyVsyncs, pollVsyncs: out.machine.pollVsyncs, seconds: (Date.now() - t0) / 1000,
    comparedSteps: cmp.steps, identicalSteps: cmp.identical, firstDivergence: cmp.firstDivergence, differences: diffRanges(sdlText, oraText),
  };
  if (sdlCtr !== null) {
    const a = decodePng(readFileSync(join(FRAMES, r.sdlFrame[0]))), b = decodePng(readFileSync(join(dir, `c${sdlCtr}.png`)));
    const d = diffPng(a, b);
    writeFileSync(join(dir, `c${sdlCtr}-vs-sdl.png`), sideBySide(a, b, d.mask));
    summary.runs[r.id].frameCheck = { sdlFrame: r.sdlFrame[0], sdlFlip: r.sdlFrame[1], framectr: sdlCtr, differingPixels: d.differing, box: d.box };
  }
  console.log(`${r.id}: ${out.status}; ${cmp.steps} steps compared, ${cmp.identical} identical, first divergence ${cmp.firstDivergence}`);
}

// layout check: the same physics-ego run with the code at &A000 instead of &9500
{
  const a = join(OUT, 'physics-ego');
  const aligned = readFileSync(join(a, 'scenario.aligned.txt'), 'utf8');
  const out = runOracle({ script: parseScenario(aligned), maxMs: 40000, codeAddr: 0xa000 });
  const tmp = join(OUT, '.layout-check');
  writeRun(out, tmp);
  const same = {};
  for (const f of ['trace.tsv', 'objects.tsv', 'board.tsv', 'rng.tsv', 'sound.tsv']) same[f] = readFileSync(join(a, f)).equals(readFileSync(join(tmp, f)));
  summary.layoutCheck = { codeAddresses: ['&9500', '&A000'], scenario: 'physics-ego', identical: same };
  console.log('layout check:', JSON.stringify(same));
}
writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 1) + '\n');
