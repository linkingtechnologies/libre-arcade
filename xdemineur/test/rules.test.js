// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, FLAGGED, HIDDEN, LOST, PLAYING, QUESTION, UNCOVERED, WON } from '../public/src/demineur.js';
import { glibcRand } from '../public/src/rand.js';

const game = (options = {}, seed = 1000) => createGame({ rand: glibcRand(seed), ...options });

function squares(g) {
  const all = [];
  for (let r = 1; r <= g.rows; r++) for (let c = 1; c <= g.columns; c++) all.push([r, c, g.board[r][c]]);
  return all;
}
const count = (g, test_) => squares(g).filter(([, , s]) => test_(s)).length;

test('default board: 30 by 16, 100 mines, an opening already uncovered', () => {
  const g = game();
  assert.deepEqual([g.columns, g.rows, g.boardMines, g.mines], [30, 16, 100, 100]);
  assert.equal(count(g, (s) => s.mine), 100);
  assert.ok(count(g, (s) => s.state === UNCOVERED) > 0);
  assert.equal(count(g, (s) => s.state === UNCOVERED && s.mine), 0);
});

test('-m that does not fit the board falls back to the default', () => {
  assert.equal(game({ mines: 480 }).boardMines, 100);
  assert.equal(game({ mines: 479 }).boardMines, 479);
});

test('uncovering every safe square is not a win until every mine is flagged', () => {
  const g = game();
  for (const [r, c, s] of squares(g)) if (!s.mine) g.uncover(r, c);
  assert.equal(g.state, PLAYING);
  for (const [r, c, s] of squares(g)) if (s.mine) g.mark(r, c);
  assert.equal(g.state, WON);
  assert.equal(g.mines, 0);
});

test('button 3 cycles flag, question mark, hidden', () => {
  const g = game();
  const [r, c] = squares(g).find(([, , s]) => s.state === HIDDEN);
  const seen = [1, 2, 3].map(() => { g.mark(r, c); return [g.board[r][c].state, g.mines]; });
  assert.deepEqual(seen, [[FLAGGED, 99], [QUESTION, 100], [HIDDEN, 100]]);
});

test('no more flags than mines', () => {
  const g = game();
  for (const [r, c, s] of squares(g)) if (!s.mine) g.mark(r, c);
  assert.equal(count(g, (s) => s.state === FLAGGED), 100);
  assert.equal(g.mines, 0);
});

test('a wrong flag and then the last mine is a loss (Debian bug 136372)', () => {
  const g = game();
  const [wr, wc] = squares(g).find(([, , s]) => s.state === HIDDEN && !s.mine);
  const mines = squares(g).filter(([, , s]) => s.mine);
  const [lr, lc] = mines.pop();
  g.mark(wr, wc);
  for (const [r, c] of mines) g.mark(r, c);
  for (const [r, c, s] of squares(g)) if (!s.mine) g.uncover(r, c);
  g.uncover(lr, lc);
  assert.equal(g.state, LOST);
});

test('the timer runs only while started, and a new game keeps -m', () => {
  const g = game({ mines: 40 });
  g.tick();
  assert.equal(g.elapsed, 0);
  g.startTimer();
  g.tick();
  assert.equal(g.elapsed, 1);
  g.newGame();
  assert.deepEqual([g.boardMines, g.elapsed], [40, 0]);
});
