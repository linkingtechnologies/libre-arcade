// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the original and the port side by side and reports where they differ.
// Usage: node tools/compare.mjs [sessions] [deals per session] [first session]

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { newReplay } from './oracle/replay.js';

const [sessions = '100', deals = '20', from = '0'] = process.argv.slice(2);
const script = fileURLToPath(new URL('./oracle/run.sh', import.meta.url));
const java = spawn('sh', [script, sessions, deals, from], { stdio: ['ignore', 'pipe', 'inherit'] });
const exited = new Promise((resolve) => java.on('close', resolve));

const replay = newReplay();
for await (const line of createInterface({ input: java.stdout })) replay.deal(JSON.parse(line));
const code = await exited;

const { differences, ...counts } = replay.stats;
console.log(counts);
console.log(`differences: ${differences.length}`);
for (const difference of differences.slice(0, 10)) console.log(difference);
process.exitCode = code !== 0 || differences.length || counts.deals !== Number(sessions) * Number(deals) ? 1 : 0;
