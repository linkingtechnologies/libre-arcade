// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Runs each level until the game's own time limit ends it, with the submarine protected (see drive.mjs).
//   node tools/measure-timer.mjs [level ...]
import { bonus, protect, S, setLevel, startGame } from './lib/drive.mjs';

const levels = process.argv.slice(2).map(Number);
for (const level of levels.length ? levels : [1, 2, 3, 4, 5, 6, 7, 8]) {
  const m = startGame();
  protect(m);
  setLevel(m, level);
  const start = m.frames;
  let previous = bonus(m), rises = 0;
  m.until(() => {
    const now = bonus(m);
    if (now > previous && m.ram[S.SUBS] !== 0xff) rises++;   // the wrap that ends the game is not one
    previous = now;
    return m.ram[S.SUBS] === 0xff;
  }, 70000);
  const frames = m.frames - start;
  console.log(`level ${level}: ${frames} frames, ${(frames / 59.92).toFixed(1)} s, the counter went up ${rises} times`);
}
