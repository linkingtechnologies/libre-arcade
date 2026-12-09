// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M5: FastSpr_SetClipWindow and FastSpr_ClearWindow as the shipped module does them (run on the M2b machine) against the
// re-creation in public/src/engine/fastspr.js, over every window position and size in a grid plus the invalid ones. The
// module is machine code that stays out of the browser code; this only compares behaviour.
//
//   node tools/m5/clear-probe.mjs [out.json]

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runOracle } from '../m2b/oracle.mjs';
import { save, restore } from '../m2/state.mjs';
import { FastSpr } from '../../public/src/engine/fastspr.js';

export function probe() {
  const result = { windows: 0, differing: [] };
  let done = false;
  runOracle({ maxMs: 4000, script: [], onFrame: (ctx) => {
    if (done) return;
    done = true;
    const m = ctx.machine, cpu = m.cpu;
    const fsp = m.modules.find((q) => q.name === 'FastSpr');
    const fv = cpu.read32(ctx.vars + ctx.layout.v('fspvars'));
    const base = m.screenBase;
    const wins = [];
    for (let lx = 14; lx < 26; lx += 1) for (let w = 0; w <= 9; w++) wins.push([lx, 7, lx + w, 9]);
    for (const [lx, ly, hx, hy] of [[20, 20, 299, 235], [0, 0, 319, 255], [0, 0, 320, 256], [3, 5, 100, 50], [-5, -5, 400, 300], [50, 60, 30, 40],
      [0, 0, 1, 1], [319, 255, 320, 256], [10, 10, 10, 20], [10, 20, 40, 20]]) wins.push([lx, ly, hx, hy]);
    const mem = new Uint8Array(2 * 81920);
    for (const w of wins) {
      const s = save(m);
      for (let i = 0; i < mem.length; i++) cpu.m8[base + i] = mem[i] = ((i * 7 + 3) & 255) | 1;
      cpu.r[0] = w[0]; cpu.r[1] = w[1]; cpu.r[2] = w[2]; cpu.r[3] = w[3];
      m.swi(fsp.swis.FastSpr_SetClipWindow | 0x20000);
      const win = [0, 1, 2, 3].map((k) => cpu.read32(fv + 28 + 4 * k) | 0);
      m.swi(fsp.swis.FastSpr_ClearWindow | 0x20000);
      const f = new FastSpr(mem, 0);
      f.screenBank(0); // the bank the oracle's FastSpr is drawing into
      f.setClipWindow(...w);
      f.clearWindow();
      const same = [f.lx, f.ly, f.hx, f.hy].join() === win.join() && Buffer.compare(Buffer.from(mem), Buffer.from(cpu.m8.slice(base, base + mem.length))) === 0;
      result.windows++;
      if (!same) result.differing.push({ window: w, module: win, engine: [f.lx, f.ly, f.hx, f.hy] });
      restore(m, s);
    }
  } });
  return result;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = probe();
  console.log(`${r.windows} windows, ${r.differing.length} differing`);
  if (r.differing.length) console.log(JSON.stringify(r.differing.slice(0, 5)));
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(r, null, 1));
}
