// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Generates games to compare. Some players act at random (any point of the
// window, any key at any moment); others try to win, so that long games, high
// columns and records are reached too.

import { ENTER_NAME, LEFT, PLACE, RIGHT, SELECT, suit } from '../public/src/engine.js';

export function random(seed) {
  let a = seed >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) % n);
  };
}

// The player's own idea of a move, only used to choose one.
function settle(columns) {
  for (;;) {
    const gone = columns.map(() => new Set());
    const full = Math.min(...columns.map((c) => c.length));
    for (let r = 0; r < full; r++) {
      if (columns.every((c) => suit(c[r]) === suit(columns[0][r]))) gone.forEach((g) => g.add(r));
    }
    columns.forEach((c, i) => c.forEach((stone, r) => {
      if (stone === c[r + 1]) gone[i].add(r).add(r + 1);
    }));
    if (gone.every((g) => g.size === 0)) return columns;
    columns = columns.map((c, i) => c.filter((_, r) => !gone[i].has(r)));
  }
}

function value(columns, style) {
  const heights = columns.map((c) => c.length);
  if (Math.max(...heights) > 9) return -1e6;
  let score = 0;
  for (let r = 0; r < 12; r++) {
    const suits = columns.filter((c) => c[r]).map((c) => suit(c[r]));
    const most = Math.max(0, ...[0, 1, 2, 3].map((s) => suits.filter((x) => x === s).length));
    score += most * most;
  }
  const total = heights.reduce((x, y) => x + y, 0);
  if (heights.every((h) => h <= 1)) return 1e6;
  // the "tall" player keeps one column as high as it safely can
  if (style === 'tall') return heights[0] * 40 - total * 2 + score;
  return score - total * 12 - Math.max(...heights) * 6;
}

export function best(game, style) {
  const columns = [0, 1, 2, 3].map((c) => Array.from({ length: game.height(c) }, (_, r) => game.turm(r, c)));
  const { stein1, spalte1 } = game.state;
  let found = null;
  const consider = (next, move) => {
    next[spalte1] = [...next[spalte1], stein1];
    const score = value(settle(next), style);
    if (!found || score > found.score) found = { ...move, score };
  };
  columns.forEach((column, c) => {
    column.forEach((stone, r) => {
      for (let to = 0; to < 4; to++) {
        const next = columns.map((x) => [...x]);
        next[c].splice(r, 1);
        next[to].push(stone);
        consider(next, { row: r, column: c, to });
      }
    });
    const next = columns.map((x) => [...x]);
    next[c].reverse();
    consider(next, { reverse: c });
  });
  return found;
}

/** Plays one game on the session and returns the commands and the answers. */
export function play(session, number, tally) {
  const pick = random(number * 7919 + 13);
  const commands = [];
  const lines = [];
  const send = (command) => {
    const line = session.run(command);
    const state = session.game.state;
    // Past row 23 a column leaves turm and turmcpy, and the original writes
    // over its other variables: nothing to compare from there on.
    if (state.ownRow >= 24 || state.compRow >= 24) {
      stopped = true;
      tally.beyondMemory++;
      return;
    }
    if (state.stuck) {
      stopped = true;
      tally.originalHangs++;
      return;
    }
    commands.push(command);
    lines.push(line);
    for (const event of session.events) {
      if (event.type === 'lost') { tally.lost++; ends++; }
      if (event.type === 'won' || event.type === 'record') { tally.won++; ends++; }
    }
    const { game } = session;
    for (let c = 0; c < 4; c++) {
      for (let r = game.height(c) + 1; r < 12; r++) if (game.turm(r, c) > 0) ghost = true;
      if (game.height(c) >= 12) overflow = true;
    }
  };
  let ends = 0;
  let stopped = false;
  let ghost = false;
  let overflow = false;
  const style = ['random', 'clicks', 'smart', 'smart', 'tall'][number % 5];
  send(`G ${1000000000 + pick(700000000)} ${pick(2)}`);
  const limit = 300 + pick(1500);
  // some go on after the first end, to fill the table of records
  const wanted = number % 7 === 3 ? 3 : 1;
  while (!stopped && (ends < wanted || session.game.state.status === ENTER_NAME) && commands.length < limit) {
    const s = session.game.state;
    if (number % 10 === 9 && s.status > 2 && s.status < ENTER_NAME && pick(100) < 30) {
      send(`F ${1 + pick(2)}`);
      continue;
    }
    if (s.status === ENTER_NAME) {
      send(`W p${pick(1000)}`);
    } else if (style === 'random' || pick(100) < (style === 'clicks' ? 100 : 3)) {
      const n = pick(100);
      if (n < 55) send(`C ${pick(660) - 10} ${pick(670) - 10} ${pick(5) ? LEFT : RIGHT}`);
      else if (n < 70) send('T');
      else if (n < 77) send(`K ${pick(4)}`);
      else if (n < 84) send(`R ${pick(4)}`);
      else if (n < 92) send('S');
      else if (n < 93) send('P');
      else if (n < 94) send(`F ${1 + pick(2)}`);
      else if (n < 96) send('A');
      else if (n < 97 && style === 'random' && !pick(4)) send('N');
      else send(`C ${59 + pick(4) * 110} ${610 - pick(12) * 59} ${LEFT}`);
    } else if (s.status === SELECT && s.stein1 > 0) {
      let move = best(session.game, style);
      if ((!move || move.score < -20) && s.swap === 0) {
        send('S');
        move = best(session.game, style);
      }
      if (!move) send(`K ${pick(4)}`);
      else if (move.reverse !== undefined) send(`${pick(2) ? 'K' : 'R'} ${move.reverse}`);
      else {
        send(`C ${59 + move.column * 110} ${610 - move.row * 59} ${LEFT}`);
        if (session.game.state.status === PLACE) send(`C ${59 + move.to * 110} ${20 + pick(600)} ${LEFT}`);
      }
    } else if (s.status === PLACE) {
      send(`C ${59 + pick(4) * 110} 300 ${LEFT}`);
    } else {
      send('T');
    }
  }
  tally.games++;
  if (ghost) tally.ghost++;
  if (overflow) tally.overflow++;
  if (!ends && !stopped) tally.unfinished++;
  return { commands, lines };
}
