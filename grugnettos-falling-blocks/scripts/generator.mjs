// SPDX-License-Identifier: GPL-3.0-or-later
//
// What Netris's piece generator (util.c Random) does to a game:
//
//     node scripts/generator.mjs [games]
//
// First how long its sequence is before it repeats, for every seed. Then sr, the
// original's sample robot, on four sources of pieces, to tell apart the two
// things the generator does: it repeats, and its shares of the pieces are
// uneven. It takes a few minutes. The results are in ../specs/players.md.

import { chooseShape, NetrisRandom } from "../public/src/engine.js";
import { NetrisLoop } from "../public/src/loop.js";
import { fakeClock } from "../tests/replay.mjs";
import { evenRandom } from "./even.mjs";

const GAMES = Number(process.argv[2] ?? 200);
const CAP = 5000; // pieces a game
const SEEDS = 31751; // SRandom keeps seed % 31751
const PIECES = 7;

// The values the generator goes through once it repeats.
function cycle(seed) {
  const rng = new NetrisRandom(seed);
  const seen = new Map();
  const values = [];
  for (;;) {
    const value = rng.next(0, 32767);
    if (seen.has(rng.seed)) return values.slice(seen.get(rng.seed));
    seen.set(rng.seed, values.length);
    values.push(value);
  }
}

// A value that chooseShape turns into piece k.
const valueFor = (k) => Math.ceil((k * 32768) / PIECES) + 1;

const SOURCES = {
  "the original generator": null,
  // The original's shares, drawn one by one, so nothing repeats.
  "uneven shares, no repeating": (seed) => {
    const values = cycle(seed);
    const rng = evenRandom(seed);
    return { next: () => values[rng.next(0, values.length)] };
  },
  // The same 150 pieces over and over, as many of each kind as can be.
  "repeating every 150, even shares": (seed) => {
    const rng = evenRandom(seed);
    const block = Array.from({ length: 150 }, (_, i) => i % PIECES);
    for (let i = block.length - 1; i > 0; --i) {
      const j = rng.next(0, i + 1);
      [block[i], block[j]] = [block[j], block[i]];
    }
    let n = 0;
    return { next: () => valueFor(block[n++ % block.length]) };
  },
  "even shares, no repeating": evenRandom,
};

function linesOfSr(source, seed) {
  const clock = fakeClock();
  const loop = new NetrisLoop({ seed, scheduler: clock, player: "sr" });
  // The first piece is already out; the ones after it come from the new source.
  if (source) loop.game.rng = source(seed);
  loop.toggleRobot();
  const { game } = loop;
  while (!game.gameOver && game.pieceSerial <= CAP) clock.advance(game.speed);
  return game.linesCleared;
}

const lengths = new Map();
let single = null;
for (let seed = 0; seed < SEEDS; ++seed) {
  const values = cycle(seed);
  lengths.set(values.length, (lengths.get(values.length) ?? 0) + 1);
  const rng = new NetrisRandom(seed);
  if (values.length === 1 && new Set(Array.from({ length: 10 }, () => chooseShape(rng))).size === 1) single ??= seed;
}
console.log("Seeds by the length of their cycle:");
for (const [length, seeds] of [...lengths].sort((a, b) => b[0] - a[0])) {
  console.log(`  ${String(length).padStart(3)}: ${String(seeds).padStart(5)} (${((100 * seeds) / SEEDS).toFixed(1)}%)`);
}
if (single !== null) console.log(`Seed ${single} deals one piece forever.`);

console.log(`\nsr, seeds 1-${GAMES}, at most ${CAP} pieces: rows cleared`);
for (const [name, source] of Object.entries(SOURCES)) {
  const lines = Array.from({ length: GAMES }, (_, i) => linesOfSr(source, i + 1)).sort((a, b) => a - b);
  const mean = lines.reduce((a, b) => a + b, 0) / lines.length;
  console.log(`  ${name.padEnd(34)} mean ${Math.round(mean)}, median ${lines[lines.length >> 1]}`);
}
