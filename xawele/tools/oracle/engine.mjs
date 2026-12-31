// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The original engine as a process under WSL: compiled on start, then one answer per command.

import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function startEngine() {
  const here = dirname(fileURLToPath(import.meta.url)).replaceAll('\\', '/');
  const unix = execFileSync('wsl', ['-e', 'wslpath', '-a', here]).toString().trim();
  execFileSync('wsl', ['-e', 'sh', `${unix}/build.sh`, '/tmp/xawele-engine']);
  const child = spawn('wsl', ['-e', '/tmp/xawele-engine'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = [];
  createInterface({ input: child.stdout }).on('line', (line) => waiting.shift()?.(line));
  return {
    run: (command) =>
      new Promise((resolve) => {
        waiting.push(resolve);
        child.stdin.write(`${command}\n`);
      }),
    close: () => child.stdin.end(),
  };
}
