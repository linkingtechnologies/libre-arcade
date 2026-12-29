// SPDX-License-Identifier: GPL-2.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Game, SKILL, STATUS, FRAME_MS, createRng } from '../public/src/engine.js';
import { Sim, connects } from './support.js';

const newGame = (options = {}) => new Game({ rand: createRng(1), ...options });

/** Empties the board, or fills it with blocks of colour 9. */
function board(game, filled = false) {
  for (let x = 1; x < 11; x++) {
    for (let y = 1; y < 11; y++) Object.assign(game.grid[x][y], { status: filled ? STATUS.NORM : STATUS.GONE, color: 9, lr: 0 });
  }
}
const put = (game, x, y, color = 0, lr = 0) => Object.assign(game.grid[x][y], { status: STATUS.NORM, color, lr });
const clear = (game, x, y) => (game.grid[x][y].status = STATUS.GONE);

/** A full board with a corridor through the given corners, a block at each end. */
function corridor(game, corners) {
  board(game, true);
  for (let i = 1; i < corners.length; i++) {
    let [x, y] = corners[i - 1];
    const [tx, ty] = corners[i];
    while (x !== tx || y !== ty) {
      x += Math.sign(tx - x);
      y += Math.sign(ty - y);
      clear(game, x, y);
    }
  }
  const a = corners[0];
  const b = corners.at(-1);
  put(game, ...a);
  put(game, ...b);
  return [...a, ...b];
}

const CORNERS = [[2, 2], [4, 2], [4, 4], [6, 4], [6, 6], [8, 6]];

test('a path with 0 to 4 turns is found only within the turn limit', () => {
  for (let turns = 0; turns <= 4; turns++) {
    for (const maxTurns of [2, 3, 4]) {
      const game = newGame({ maxTurns });
      const ends = corridor(game, CORNERS.slice(0, turns + 2));
      assert.equal(connects(game, ...ends), turns <= maxTurns, `${turns} turns, limit ${maxTurns}`);
    }
  }
});

test('Easy allows three turns, Normal and above two, Kids ignores the path', () => {
  for (const [skill, turns, ok] of [
    [SKILL.EASY, 3, true], [SKILL.EASY, 4, false],
    [SKILL.NORMAL, 2, true], [SKILL.NORMAL, 3, false],
    [SKILL.HARD, 3, false], [SKILL.KIDS, 4, true],
  ]) {
    const game = newGame({ skill });
    const [ax, ay, bx, by] = corridor(game, CORNERS.slice(0, turns + 2));
    game.click(ax, ay, 'L', 1000);
    game.click(bx, by, 'L', 1010);
    assert.equal(game.grid[bx][by].status === STATUS.NORM, !ok, `skill ${skill}, ${turns} turns`);
  }
});

test('the path may run outside the board, along any of the four edges', () => {
  for (const [a, b] of [[[1, 1], [6, 1]], [[1, 10], [6, 10]], [[1, 1], [1, 6]], [[10, 1], [10, 6]]]) {
    const game = newGame();
    board(game, true);
    put(game, ...a);
    put(game, ...b);
    assert.equal(connects(game, ...a, ...b), true, `${a} to ${b}`);
  }
});

test('adjacent blocks connect even when walled in; blocks without a way do not', () => {
  const game = newGame();
  board(game, true);
  put(game, 5, 5);
  put(game, 6, 5);
  put(game, 8, 8);
  assert.equal(connects(game, 5, 5, 6, 5), true);
  assert.equal(connects(game, 5, 5, 8, 8), false, 'both enclosed');
  clear(game, 5, 4);
  clear(game, 8, 7);
  assert.equal(connects(game, 5, 5, 8, 8), false, 'two separate holes');
});

test('a removed path disappears after its animation, at 40 ms a cell', () => {
  const game = newGame();
  const [ax, ay, bx, by] = corridor(game, CORNERS.slice(0, 3));
  game.click(ax, ay, 'L', 1000);
  game.click(bx, by, 'L', 1000);
  assert.equal(game.grid[ax][ay].status, STATUS.GOING);
  let now = 1000;
  while (game.path.length) game.endFrame((now += FRAME_MS));
  assert.equal(game.grid[ax][ay].status, STATUS.GONE);
  assert.ok(now - 1000 >= 40 * 3, `${now - 1000} ms`);
});

test('a wrong move on Hard costs a point and a tick, three of each before the first pair', () => {
  const game = newGame({ skill: SKILL.HARD });
  board(game);
  put(game, 1, 1, 0);
  put(game, 3, 3, 1);
  game.click(1, 1, 'L', 100000);
  game.click(3, 3, 'L', 100000);
  assert.equal(game.score, -3);
  assert.equal(game.skippedTime, 3 * game.levelTime);
  assert.equal(game.used(100000), 3 * game.levelTime);
});

test('a wrong move on Hard puts one removed pair back', () => {
  const game = newGame({ skill: SKILL.HARD });
  board(game);
  put(game, 1, 1, 0);
  put(game, 2, 1, 0);
  put(game, 5, 5, 1);
  put(game, 7, 7, 2);
  game.click(1, 1, 'L', 100000);
  game.click(2, 1, 'L', 100000);
  assert.equal(game.blocksLeft, 2);
  game.click(5, 5, 'L', 100000);
  game.click(7, 7, 'L', 100000);
  assert.equal(game.blocksLeft, 4);
  assert.equal(game.score, 0);
});

test('Insane takes the button written on the block', () => {
  const game = newGame({ skill: SKILL.INSANE });
  board(game);
  put(game, 1, 1, 0, 1);
  put(game, 2, 1, 0, 0);
  game.click(1, 1, 'L', 100000);
  assert.equal(game.grid[1][1].status, STATUS.NORM);
  assert.equal(game.score, -3);
  game.click(1, 1, 'R', 100000);
  game.click(2, 1, 'L', 100000);
  assert.equal(game.grid[1][1].status, STATUS.GONE);
});

test('five pairs of one colour in a row score 55 and give five ticks back', () => {
  const game = newGame();
  board(game);
  for (let y = 1; y <= 5; y++) {
    put(game, 1, y, 0);
    put(game, 2, y, 0);
  }
  put(game, 9, 9, 1);
  for (let y = 1; y <= 5; y++) {
    game.click(1, y, 'L', 100000 + y * 1000);
    game.click(2, y, 'L', 100000 + y * 1000);
  }
  assert.equal(game.bonusScore, 5 + 10 + 15 + 25);
  assert.equal(game.pausedTime, 5 * game.levelTime);
  assert.equal(game.sets, 1);
});

test('the clock runs from the first click and ends the game after 156 ticks', () => {
  const game = newGame();
  game.beginFrame(500000);
  assert.equal(game.over, false, 'no click yet');
  game.click(1, 1, 'L', 500000);
  game.beginFrame(500000 + 156 * 770 - 1);
  assert.equal(game.over, false);
  game.beginFrame(500000 + 156 * 770);
  assert.equal(game.over, true);
});

test('pausing stops the clock', () => {
  const game = newGame();
  game.click(1, 1, 'L', 1000);
  game.togglePause(2000);
  assert.equal(game.used(90000), 1000);
  game.togglePause(90000);
  assert.equal(game.used(90500), 1500);
});

test('clearing the board scores the ticks left and 50 for no wrong moves', () => {
  const game = newGame();
  board(game);
  put(game, 1, 1);
  put(game, 2, 1);
  game.click(1, 1, 'L', 100000);
  game.click(2, 1, 'L', 100000);
  game.blockNum = 50;
  game.erased = 50;
  game.beginFrame(100010);
  const level = game.takeEvents().find((e) => e.type === 'level');
  assert.deepEqual([level.ticks, level.noWrong, level.score], [156, 50, 1 + 156 + 50]);
  assert.equal(game.level, 2);
  assert.equal(game.levelTime, 690);
  assert.equal(game.blocksLeft, 100);
});

test('the levels get shorter, then 10 ms a tick shorter from level 12', () => {
  const game = newGame();
  const times = [game.levelTime];
  while (game.level < 14) {
    game.finishLevel();
    game.startLevel();
    times.push(game.levelTime);
  }
  assert.deepEqual(times, [770, 690, 620, 560, 500, 450, 410, 370, 340, 310, 290, 280, 270, 260]);
});

test('a new board has ten blocks of each of the ten colours', () => {
  const game = newGame();
  const count = new Array(10).fill(0);
  for (let x = 1; x < 11; x++) for (let y = 1; y < 11; y++) count[game.grid[x][y].color]++;
  assert.deepEqual(count, new Array(10).fill(10));
});

test('gravity drops the column into the removed cells', () => {
  const game = newGame({ gravity: true });
  board(game);
  put(game, 1, 8, 3);
  put(game, 1, 9, 0);
  put(game, 2, 9, 0);
  put(game, 1, 10, 4);
  put(game, 2, 10, 4);
  game.click(1, 9, 'L', 1000);
  game.click(2, 9, 'L', 1000);
  assert.equal(game.grid[1][9].status, STATUS.NORM);
  assert.equal(game.grid[1][9].color, 3);
  assert.equal(game.grid[1][8].status, STATUS.GONE);
});

test('the engine matches the recorded states of the original program', () => {
  const fixtures = JSON.parse(readFileSync(new URL('./fixtures/oracle.json', import.meta.url), 'utf8'));
  assert.ok(fixtures.length >= 40);
  const covered = new Set();
  for (const { skill, gravity, seed, script, states, sha256, last } of fixtures) {
    const sim = new Sim(skill, gravity, seed);
    const lines = [];
    for (const command of script) {
      if (sim.game.over) break;
      lines.push(sim.run(command));
    }
    assert.equal(lines.at(-1), last, `skill ${skill}, gravity ${gravity}, seed ${seed}`);
    assert.equal(lines.length, states);
    assert.equal(createHash('sha256').update(lines.join('\n')).digest('hex'), sha256, `seed ${seed}`);
    covered.add(`${skill}.${gravity}`);
  }
  assert.equal(covered.size, 12);
});
