#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Compares the pictures of the port with the original's, pixel by pixel.
// On Windows the original runs in WSL; set XDM_ROOT as tools/oracle/frames.sh
// explains. --record also writes their hashes to test/fixtures/frames.json.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { digest } from './digest.mjs';
import { runScenes } from './scenes.mjs';
import { readXwd, rgb, png } from './pictures.mjs';

const win = process.platform === 'win32';
const unix = (p) => (win ? p.replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`).replaceAll('\\', '/') : p);

const { steps, shots } = runScenes();
const dir = mkdtempSync(join(tmpdir(), 'xdemineur-frames-'));
try {
  writeFileSync(join(dir, 'steps.txt'), `${steps.join('\n')}\n`);
  const script = unix(fileURLToPath(new URL('./oracle/frames.sh', import.meta.url)));
  const root = process.env.XDM_ROOT ? `XDM_ROOT='${process.env.XDM_ROOT}' ` : '';
  const shell = `${root}bash '${script}' '${unix(join(dir, 'steps.txt'))}' '${unix(dir)}'`;
  const [file, argv] = win ? ['wsl.exe', ['-e', 'sh', '-c', shell]] : ['sh', ['-c', shell]];
  const run = spawnSync(file, argv, { stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8', timeout: 540000 });
  if (run.status !== 0) throw new Error(`oracle failed: ${run.error ?? run.stderr}`);

  let different = 0;
  const hashes = {};
  for (const shot of shots) {
    const path = join(dir, `${shot.name}.xwd.gz`);
    if (!existsSync(path)) throw new Error(`the original gave no picture ${shot.name}\n${run.stderr}`);
    // the window sits at the corner of the screen, inside its one pixel border
    const original = readXwd(gunzipSync(readFileSync(path)), 1, 1, shot.width, shot.height);
    const port = rgb(shot.data);
    let count = 0;
    for (let i = 0; i < original.length; i += 3) {
      if (original[i] !== port[i] || original[i + 1] !== port[i + 1] || original[i + 2] !== port[i + 2]) count++;
    }
    hashes[shot.name] = digest(original);
    if (count) {
      different++;
      console.log(`${shot.name}: ${count} pixels differ`);
      mkdirSync('evidence', { recursive: true });
      writeFileSync(`evidence/${shot.name}-original.png`, png(original, shot.width, shot.height));
      writeFileSync(`evidence/${shot.name}-port.png`, png(port, shot.width, shot.height));
    }
  }
  console.log(`${shots.length} pictures, ${different} with differences`);
  if (different) process.exitCode = 1;
  else if (process.argv.includes('--record')) {
    writeFileSync(new URL('../test/fixtures/frames.json', import.meta.url), `${JSON.stringify(hashes, null, 1)}\n`);
    console.log('wrote test/fixtures/frames.json');
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
