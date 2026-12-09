// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The wait model of engine/io.js (Blitz_Wait: n frames since the last wait returned, one at least) against the Blitz module
// itself, run on the M2b machine: each sequence of waits and vertical syncs is given to the module and to the model, and the
// number of syncs each wait takes is compared. (Every sequence starts with a wait of 0 on both sides, which fixes the
// moment the last wait returned.)
//
//   node tools/m5/blitz-probe.mjs

import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { runOracle } from '../m2b/oracle.mjs';
import { ExitSignal } from '../m2b/machine.mjs';
import { save, restore } from '../m2/state.mjs';
import { wait, vsync } from '../../public/src/engine/io.js';

// a step is a wait of n frames {w: n} or k vertical syncs with no wait {v: k}
export const SEQUENCES = [
  [{ w: 5 }], [{ v: 2 }, { w: 5 }], [{ w: 2 }, { w: 2 }, { w: 2 }], [{ w: 20 }], [{ v: 1 }, { w: 0 }], [{ w: 3 }, { w: 0 }, { w: 1 }],
  [{ v: 6 }, { w: 5 }], [{ w: 1 }, { w: 1 }, { v: 1 }, { w: 1 }], [{ v: 3 }, { w: 2 }, { v: 1 }, { w: 4 }], [{ w: 4 }, { v: 2 }, { w: 4 }, { v: 9 }, { w: 3 }],
  [{ w: 0 }, { w: 0 }, { w: 0 }], [{ v: 40 }, { w: 20 }, { w: 20 }], [{ w: 7 }, { v: 7 }, { w: 7 }, { v: 6 }, { w: 7 }],
];

// the model: each wait counts the syncs it took
export function modelWaits(seq) {
  const g = { vs: 0, lastWait: 0, polls: 0 };
  const out = [];
  const run = (gen) => { let r = gen.next(); while (!r.done) { vsync(g); r = gen.next(); } }; // the generator starts, and resumes after each sync
  run(wait(g, 0)); // the normalising wait of 0
  for (const s of seq) {
    if (s.v) { for (let i = 0; i < s.v; i++) vsync(g); continue; }
    const v0 = g.vs;
    run(wait(g, s.w));
    out.push(g.vs - v0);
  }
  return out;
}

export function moduleWaits() {
  const results = [];
  let done = false;
  runOracle({ maxMs: 20000, script: [], onFrame: (ctx) => {
    if (done) return;
    done = true;
    const m = ctx.machine, cpu = m.cpu;
    const bl = m.modules.find((q) => q.name === 'Blitz');
    const W = (n) => { const v0 = m.vsyncs; cpu.r[0] = n; m.swi(bl.swis.Blitz_Wait | 0x20000); return m.vsyncs - v0; };
    for (const seq of SEQUENCES) {
      const snap = save(m);
      W(0);
      const out = [];
      for (const s of seq) {
        if (s.v) { for (let i = 0; i < s.v; i++) m.vsync(); } else out.push(W(s.w));
      }
      results.push(out);
      restore(m, snap);
    }
    throw new ExitSignal();
  } });
  return results;
}

export function runProbe() {
  const mod = moduleWaits();
  const rows = SEQUENCES.map((seq, i) => ({ seq: JSON.stringify(seq), module: mod[i], model: modelWaits(seq) }));
  const differing = rows.filter((r) => JSON.stringify(r.module) !== JSON.stringify(r.model));
  return { sequences: rows.length, differing: differing.length, rows, first: differing.slice(0, 3) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = runProbe();
  console.log(`${r.sequences} sequences, ${r.differing} differing`);
  for (const x of r.rows) console.log(x.seq.padEnd(70), 'module', JSON.stringify(x.module), 'model', JSON.stringify(x.model));
  const out = join(dirname(fileURLToPath(import.meta.url)), '../../evidence/m5');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'blitz-wait.json'), JSON.stringify(r, null, 1) + '\n');
}
