// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The port's side of the oracle protocol, and the games both sides play.

import { createHash } from 'node:crypto';
import { Session, makeRandom, WATER } from '../public/src/rules.js';

const KEYS = { t: 'target', a: 'action', x: 'do' };

export function line(s, outcome = '') {
  const list = (items) => items.map((o) => `${o.type}:${o.x},${o.y};`).join('');
  return `L${s.level} S${s.score} ${s.stock.join(',')} A${s.action} T${s.target.visible ? 1 : 0}:${s.target.x},${s.target.y}`
    + ` P${s.player.x},${s.player.y} G${s.penguin.x},${s.penguin.y} E${list(s.enemies)} B${list(s.bonuses)}`
    + ` M${s.board.map((row) => row.join('')).join('')} [${outcome}]`;
}

export function trace({ seed, difficulty, width, height, level, keys }) {
  const session = new Session({ seed, difficulty, width, height, level });
  const lines = [line(session)];
  for (const key of keys) {
    const { outcome } = session.press(KEYS[key] ?? key);
    lines.push(line(session, outcome));
  }
  return lines;
}

export const digest = (lines) => createHash('sha256').update(lines.join('\n')).digest('hex');

// A player that heads for the penguin, so that later levels are reached: breadth-first
// over dry squares away from enemies, with some random actions thrown in.
function drive(seed, difficulty, width, height, level, length) {
  const session = new Session({ seed, difficulty, width, height, level });
  const random = makeRandom(seed * 7919 + 13);
  const pick = (n) => random() % n;
  let keys = '';
  const press = (key) => {
    keys += key;
    session.press(KEYS[key] ?? key);
  };
  while (keys.length < length) {
    const roll = pick(100);
    if (roll < 6) {
      // An action round: target, maybe change the action, aim, do, leave.
      press('t');
      if (roll < 3) press('a');
      press(String(1 + pick(9)));
      press('x');
      press('t');
    } else if (roll < 14) {
      press(String(1 + pick(9)));
    } else {
      press(nextStep(session) ?? String(1 + pick(9)));
    }
  }
  return keys;
}

function nextStep(session) {
  const { board, player, penguin, enemies, width, height } = session;
  const risky = (x, y) => enemies.some((e) => Math.abs(e.x - x) <= 1 && Math.abs(e.y - y) <= 1);
  const seen = new Set([player.y * width + player.x]);
  let queue = [{ x: player.x, y: player.y, first: null }];
  while (queue.length) {
    const next = [];
    for (const at of queue) {
      for (const [key, dx, dy] of [['7', -1, -1], ['8', 0, -1], ['9', 1, -1], ['4', -1, 0], ['6', 1, 0], ['1', -1, 1], ['2', 0, 1], ['3', 1, 1]]) {
        const x = at.x + dx, y = at.y + dy;
        if (x < 0 || y < 0 || x >= width || y >= height || seen.has(y * width + x)) continue;
        if (board[y][x] === WATER || board[y][x] === 2 || (!at.first && risky(x, y))) continue;
        seen.add(y * width + x);
        if (x === penguin.x && y === penguin.y) return at.first ?? key;
        next.push({ x, y, first: at.first ?? key });
      }
    }
    queue = next;
  }
  return null;
}

/** A reproducible batch of games: driven ones and purely random keys. */
export function scenarios(count, length = 300) {
  const sizes = [[20, 20], [20, 30], [20, 40], [50, 50], [100, 100]];
  return Array.from({ length: count }, (_, i) => {
    const seed = 1000 + i * 37;
    const difficulty = i % 3;
    // The two largest boards are slow to trace, so they get a few short games.
    const big = i % 40 >= 38;
    const [width, height] = big ? sizes[3 + (i % 2)] : sizes[i % 3];
    // One game in five starts high up, where enemies are many and water is scarce.
    const level = i % 5 === 4 ? 3 + (i % 40) : 1;
    let keys;
    if (i % 4 === 3) {
      const random = makeRandom(seed + 5);
      keys = Array.from({ length: big ? 40 : length }, () => '123456789tax'[random() % 12]).join('');
    } else {
      keys = drive(seed, difficulty, width, height, level, big ? 40 : length);
    }
    return { seed, difficulty, width, height, level, keys };
  });
}
