// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Plays games with the original program and replays them with the port, for every rule file.
// Needs a Unix shell with a C compiler (WSL on Windows).
//
// usage: node tools/compare.mjs [quick | rules]
//   quick  fewer and shorter games
//   rules  only random games, many of them: the rules without the computer

import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { parseRules } from '../public/src/rules.js';
import { replay } from './replay.mjs';

if (!isMainThread) {
  const { root, out } = workerData;
  const parsed = new Map();
  parentPort.on('message', ({ name, rules }) => {
    if (!parsed.has(rules)) parsed.set(rules, parseRules(readFileSync(`${root}public/data/rules/${rules}`, 'utf8')));
    try {
      parentPort.postMessage({ count: replay(parsed.get(rules), readFileSync(`${out}/games/${name}.txt`, 'utf8'), name) });
    } catch (error) {
      parentPort.postMessage({ failure: error.message.slice(0, 600) });
    }
  });
} else {
const quick = process.argv[2] === 'quick';
const rulesOnly = process.argv[2] === 'rules';
const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}evidence/compare`;
const names = readdirSync(`${root}public/data/rules`).sort();

const jobs = [];
const job = (name, rules, seed, plies, depth, every, opening) => {
  jobs.push({ name, rules, line: [name, rules, seed, plies, depth, every, opening].join(' ') });
};
for (const rules of names) {
  const big = /alea|vimose|coppergate/.test(rules);
  // Random games: the rules.
  for (let seed = 1; seed <= (rulesOnly ? (big ? 5 : 20) : quick ? 3 : big ? 12 : 60); seed += 1) {
    job(`${rules}-random-${seed}`, rules, seed, 300, 0, 0, 0);
  }
  if (rulesOnly) continue;
  // Random games in which the computer is asked from time to time.
  for (let depth = 1; depth <= 3; depth += 1) {
    if (depth === 3 && big) continue;
    job(`${rules}-asked-${depth}`, rules, 100 + depth, quick || big ? 40 : 200, depth, big ? 20 : 8, 1000);
  }
  // Games the computer plays against itself after a random opening, at the levels the page offers.
  const size = Number(/width\s+(\d+)/.exec(readFileSync(`${root}public/data/rules/${rules}`, 'utf8'))[1]);
  for (let depth = 1; depth <= 4; depth += 1) {
    if (depth === 4 && size > 9) continue;
    // Deep searches take long, most of all on the large boards: fewer and shorter games.
    const games = quick || big || depth === 4 ? 1 : depth === 3 ? 2 : 6;
    const plies = big && depth === 3 ? 6 : quick ? 20 : big || depth > 2 ? 40 : 120;
    for (let seed = 1; seed <= games; seed += 1) {
      job(`${rules}-computer-${depth}-${seed}`, rules, seed, plies, depth, 0, 2 * seed);
    }
  }
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/jobs.txt`, `${jobs.map((j) => j.line).join('\n')}\n`);

console.log(`The original plays ${jobs.length} games...`);
const shell = (args) => {
  if (process.platform !== 'win32') return execFileSync('sh', args, { stdio: 'inherit' });
  const unix = (path) => execFileSync('wsl', ['-e', 'wslpath', '-a', path]).toString().trim();
  return execFileSync('wsl', ['-e', 'sh', ...args.map(unix)], { stdio: 'inherit' });
};
shell([`${root}tools/oracle/run.sh`, `${root}reference/hnefatafl`, `${out}/jobs.txt`, `${out}/games`]);

console.log('The port replays them...');
const total = { games: 0, positions: 0, moves: 0, listed: 0, captures: 0, answers: 0, won: [0, 0], open: 0 };
const failures = [];
let next = 0;
// Several games at a time: the computer on the large boards takes most of the time.
await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise((resolve, reject) => {
  const worker = new Worker(new URL(import.meta.url), { workerData: { root, out } });
  const give = () => {
    if (next < jobs.length) worker.postMessage(jobs[next++]);
    else worker.terminate().then(resolve, reject);
  };
  worker.on('error', reject);
  worker.on('message', ({ count, failure }) => {
    if (failure) failures.push(failure);
    else {
      for (const key of ['positions', 'moves', 'listed', 'captures', 'answers']) total[key] += count[key];
      total.games += 1;
      if (count.winner === -1) total.open += 1;
      else total.won[count.winner] += 1;
    }
    give();
  });
  give();
})));

console.log(`games equal: ${total.games} of ${jobs.length}`);
console.log(`positions ${total.positions}, moves played ${total.moves}, legal moves listed ${total.listed}`);
console.log(`pieces captured ${total.captures}, answers of the computer ${total.answers}`);
console.log(`games won by the first side ${total.won[0]}, by the second ${total.won[1]}, unfinished ${total.open}`);
if (failures.length > 0) {
  console.log(`\n${failures.length} differences, the first ones:\n${failures.slice(0, 5).join('\n\n')}`);
  process.exitCode = 1;
}
}
