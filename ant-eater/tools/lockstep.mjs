// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The oracle: record each scenario from the cartridge, replay it against the port, compare.
//   ANTEATER_CLONE=<clone> node tools/lockstep.mjs [scenario …] [--write-fixtures]
// With --write-fixtures the shorter runs of FIXTURE_FRAMES are compared and saved in test/fixtures/.

import { writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { loadRom } from './rom.mjs';
import { record } from './record.mjs';
import { replay, crc32 } from './replay.mjs';
import { SCENARIOS, FIXTURE_FRAMES } from './scenarios.mjs';

const args = process.argv.slice(2), write = args.includes('--write-fixtures');
const names = args.filter((a) => !a.startsWith('--'));
const rom = loadRom();
let failed = 0;

for (const name of names.length ? names : Object.keys(SCENARIOS)) {
  const scenario = SCENARIOS[name];
  const frames = write ? FIXTURE_FRAMES[name] : scenario.frames;
  const { tape, count } = record(rom, { ...scenario, frames, input: scenario.input() }, { pictureEvery: 37 });
  const seen = Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ');
  try {
    const result = replay(tape);
    console.log(`ok   ${name}: ${result.checkpoints} checkpoints, ${result.sounds} sound writes and ${result.pictures} pictures agree (${seen})`);
    if (write) {
      mkdirSync('test/fixtures', { recursive: true });
      const compact = tape.map((item) => (item[0] === 'c' ? ['c', item[1], ...item.slice(2).map(crc32)] : item));
      writeFileSync(`test/fixtures/${name}.json.gz`, gzipSync(JSON.stringify({ name, ...result, count, tape: compact }), { level: 9 }));
    }
  } catch (error) {
    failed++;
    console.log(`FAIL ${name}: ${error.message}\n     (${seen})`);
  }
}
process.exit(failed ? 1 : 0);
