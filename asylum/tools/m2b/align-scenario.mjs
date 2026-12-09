// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// M2b oracle tool: rewrites an M0 scenario (times in SDL virtual milliseconds) so that the ARM2 oracle delivers each
// in-game key at the same game logic step as SDL did. SDL 0.3.2 runs 100 logic steps per second and the original 50
// (difference #7 between SDL and the original), so the same millisecond is a different step in each; the step is what matters.
//
//   node tools/m2b/align-scenario.mjs <scenario.txt> <sdl-trace.tsv>   (writes the aligned scenario to stdout)
//
// For an event at time t, the first SDL trace row with vms > t is the first frame whose logic saw the key (observed:
// physics-ego's jump key at 12000 ms first shows in the row at 12010 ms). If that
// row advanced framectr from k, and the frame before it is the previous logic frame (no menu in between), the event
// becomes "c<k>": the oracle applies it once its framectr reaches k, so its
// step k+1 is also the first to see it. Events while framectr does not advance (menus, the pause menu) keep their time.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function alignScenario(scenarioText, traceText) {
  const rows = traceText.trim().split('\n').slice(1).map((l) => l.split('\t').map(Number));
  const out = ['# aligned by tools/m2b/align-scenario.mjs: c<K> = once framectr has reached K (see that file)'];
  for (const line of scenarioText.split('\n')) {
    const t = line.replace(/#.*/, '').trim();
    if (!t) continue;
    const [when, key, dir] = t.split(/\s+/);
    const ms = +when;
    const r = rows.findIndex((row) => row[1] > ms);
    // in play: the two rows are consecutive logic frames (at most 20 ms apart) and framectr advanced between them
    if (r > 0 && rows[r][1] - rows[r - 1][1] <= 20 && rows[r][2] > rows[r - 1][2]) out.push(`c${rows[r - 1][2]} ${key} ${dir}`);
    else out.push(`${ms} ${key} ${dir}`);
  }
  return out.join('\n') + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [scen, trace] = process.argv.slice(2);
  process.stdout.write(alignScenario(readFileSync(scen, 'utf8'), readFileSync(trace, 'utf8')));
}
