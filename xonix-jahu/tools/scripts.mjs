// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Input scripts for the comparison with the original. A script is built while
// the JavaScript game runs, so a player can look at the state before choosing;
// the same lines are then given to the C program.

import { createSession } from "./trace-host.mjs";

export function seeded(seed) {
  let a = seed >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}

// Small GIF87a whose colour i is (0, 0, i): the pixel values survive both the
// original loader and the port. Codes are never longer than 9 bits.
export function makeGif(width, height, pixel) {
  const out = [..."GIF87a"].map((c) => c.charCodeAt(0));
  const word = (v) => out.push(v & 255, v >> 8);
  word(width);
  word(height);
  out.push(0xf7, 0, 0);
  for (let i = 0; i < 256; i++) out.push(0, 0, i);
  out.push(0x2c);
  word(0);
  word(0);
  word(width);
  word(height);
  out.push(0, 8);
  const data = [];
  let bits = 0;
  let count = 0;
  const code = (v) => {
    bits |= v << count;
    count += 9;
    while (count >= 8) {
      data.push(bits & 255);
      bits >>= 8;
      count -= 8;
    }
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if ((y * width + x) % 200 === 0) code(256);
      code(pixel(x, y));
    }
  code(257);
  if (count) data.push(bits & 255);
  for (let i = 0; i < data.length; i += 255) {
    const block = data.slice(i, i + 255);
    out.push(block.length, ...block);
  }
  out.push(0, 0x3b);
  return Uint8Array.from(out);
}

export const testPixel = (x, y) => (x * 7 + y * 13 + ((x * y) >> 5)) & 255;

export function testPicture(width = 320, height = 200) {
  const data = new Uint32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = testPixel(x, y);
  return { width, height, data };
}

const DIRS = ["u", "r", "d", "l"];

// Keys held for random times, with the odd stray release, other key, expose.
function randomPlayer(run, game, rand, { commands }) {
  while (commands() > 0) {
    if (game.inspect().stav !== 0) {
      run(rand(4) ? "D o" : `D ${DIRS[rand(4)]}`);
      run("U o");
      run("T");
      continue;
    }
    const dir = DIRS[rand(4)];
    run(`D ${dir}`);
    for (let n = 1 + rand(rand(3) ? 20 : 90); n > 0; n--) run("T");
    if (rand(12) === 0) run(`X ${rand(800)} ${rand(520)} ${1 + rand(400)} ${1 + rand(300)}`);
    if (rand(20) === 0) run("D o");
    if (rand(8) === 0) run(`U ${DIRS[rand(4)]}`);
    else run(`U ${dir}`);
    for (let n = rand(4) ? 0 : rand(30); n > 0; n--) run("T");
  }
}

// Steps into the free area and comes back, to claim strips and finish levels.
function carver(run, game, rand, { commands }) {
  const hold = (dir, until) => {
    run(`D ${dir}`);
    for (let n = 0; n < 200 && !until() && game.inspect().stav === 0; n++) run("T");
    run(`U ${dir}`);
  };
  while (commands() > 0) {
    const s = game.inspect();
    if (s.stav !== 0) {
      run("D o");
      run("U o");
      continue;
    }
    for (let n = rand(40); n > 0; n--) run("T");
    const dir = DIRS[rand(4)];
    const start = { x: game.inspect().x, y: game.inspect().y };
    const length = 1 + rand(14);
    hold(dir, () => Math.abs(game.inspect().x - start.x) + Math.abs(game.inspect().y - start.y) >= length);
    const side = DIRS[(DIRS.indexOf(dir) + (rand(2) ? 1 : 3)) % 4];
    const mid = { x: game.inspect().x, y: game.inspect().y };
    const width = 1 + rand(14);
    hold(side, () => Math.abs(game.inspect().x - mid.x) + Math.abs(game.inspect().y - mid.y) >= width);
    const back = DIRS[(DIRS.indexOf(dir) + 2) % 4];
    let last = "";
    hold(back, () => {
      const t = game.inspect();
      const here = `${t.x},${t.y}`;
      const stopped = here === last;
      last = here;
      return stopped || t.pole2 === 253;
    });
  }
}

const PLAYERS = { random: randomPlayer, carver };

export function makeScript({ player = "random", seed = 1, steps = 3000, limit = null, gif = false, speedUp = false }) {
  const script = [];
  const session = createSession({ seed, pictures: gif ? [testPicture()] : [] });
  const run = (command) => {
    script.push(command);
    session.run(command);
  };
  // A key press leaves the title screen.
  run("D o");
  run("U o");
  let left = limit;
  let level = 0;
  const commands = () => {
    const s = session.game.inspect();
    // Keep the threshold low on every level, if asked to.
    if (left !== null && s.stav === 0 && (s.level !== level || s.limit !== left)) {
      level = s.level;
      run(`LIMIT ${left}`);
    }
    // Raise the threshold on the level screen, so that the next one passes the
    // ceiling: back to 75% and twice the speed.
    if (speedUp && s.stav === 1 && s.limit !== 3750) run("LIMIT 3750");
    return steps - script.length;
  };
  PLAYERS[player](run, session.game, seeded(seed * 31 + 7), { commands });
  return script;
}

export function traceOf(script, { seed = 1, gif = false } = {}) {
  const lines = [];
  const session = createSession({ seed, pictures: gif ? [testPicture()] : [], emit: (l) => lines.push(l) });
  for (const command of script) session.run(command);
  lines.push("END");
  return lines;
}

// Seeds are time() values: they place the balls from the second level on.
export const SCENARIOS = [
  { name: "random-1", player: "random", seed: 1, steps: 6000 },
  { name: "random-2", player: "random", seed: 12345, steps: 6000 },
  { name: "random-3", player: "random", seed: 790000000, steps: 6000 },
  { name: "carver-1", player: "carver", seed: 2, steps: 8000 },
  { name: "carver-2", player: "carver", seed: 99, steps: 8000 },
  { name: "levels-1", player: "carver", seed: 3, steps: 9000, limit: 400 },
  { name: "levels-2", player: "random", seed: 4, steps: 9000, limit: 150 },
  { name: "levels-3", player: "carver", seed: 5, steps: 30000, limit: 60 },
  { name: "speed-up", player: "carver", seed: 8, steps: 12000, limit: 200, speedUp: true },
  { name: "gif-1", player: "carver", seed: 6, steps: 5000, limit: 400, gif: true },
  { name: "gif-2", player: "random", seed: 7, steps: 4000, limit: 100, gif: true },
];
