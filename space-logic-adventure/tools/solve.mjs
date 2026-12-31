// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Finds few keys that finish a level, by playing the port's own Level at a steady pace of one key every four frames,
// so that a tile with no step left runs out while the search goes on, as it does in a game.

import { Level, PLAYING, WON } from '../public/src/level.js';
import { FRAME } from './replay.mjs';

function copy(level) {
  const clone = Object.create(Level.prototype);
  Object.assign(clone, level);
  clone.map = new Map([...level.map].map(([at, field]) => [at, { ...field }]));
  clone.hero = { ...level.hero };
  clone.teleporting = level.teleporting && {
    ...level.teleporting,
    target: [...clone.map.values()].find((field) => field.row === level.teleporting.target.row
      && field.column === level.teleporting.target.column),
  };
  return clone;
}

const signature = (level) => `${level.hero.x},${level.hero.y},${level.hero.face};`
  + [...level.map.values()]
    .map((field) => `${Math.max(0, field.durability)}${field.dangerous ? 'd' : ''}${field.active ? '' : '-'}`).join('');

// Frames that pass after a key: enough for the tiles and the teleport to react.
function settle(level, clock) {
  let frames = 0;
  do {
    clock.now += FRAME;
    level.update(clock.now);
    frames++;
  } while ((frames < 4 || level.teleporting) && level.state === PLAYING);
  return frames;
}

// Returns [{ key, frames }] (frames: how long to wait after the key), or null when there is no way. `goal` may ask for
// something else than the ship.
export function solve(text, lifetime, goal = (level) => level.state === WON) {
  const start = new Level(text, lifetime);
  start.change(PLAYING, 0);
  const clock = { now: 0 };
  settle(start, clock);
  const queue = [{ level: start, keys: [], now: clock.now }];
  const seen = new Set([signature(start)]);
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const key of ['Up', 'Down', 'Left', 'Right']) {
      const level = copy(node.level);
      const time = { now: node.now };
      level.press(key, time.now);
      const frames = settle(level, time);
      const keys = [...node.keys, { key, frames }];
      if (goal(level)) return keys;
      if (level.state !== PLAYING) continue;
      const mark = signature(level);
      if (seen.has(mark)) continue;
      seen.add(mark);
      queue.push({ level, keys, now: time.now });
    }
  }
  return null;
}
