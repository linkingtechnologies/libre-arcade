// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Replays one game written by tools/oracle/oracle.c and stops at the first difference.

import assert from 'node:assert/strict';
import { createComputer } from '../public/src/computer.js';
import { from, legalMoves, makeMove, newBoard, to, winner } from '../public/src/engine.js';

export function replay(rules, text, name) {
  const board = newBoard(rules);
  const history = [];
  const computers = new Map();
  const count = { positions: 0, moves: 0, listed: 0, captures: 0, answers: 0, winner: -1 };
  let ply = 0;

  for (const line of text.split('\n')) {
    if (!line) continue;
    const [kind, ...words] = line.split(' ');
    const where = `${name}, ply ${ply}`;
    if (kind === 'G') {
      assert.deepEqual([rules.width, rules.height], words.map(Number), `${where}: size`);
    } else if (kind === 'S') {
      const [turn, over, won, pieces] = words;
      const mine = Array.from(board.pieces, (bit) => String.fromCharCode(48 + bit)).join('');
      assert.equal(mine, pieces, `${where}: board`);
      assert.equal(board.turn, Number(turn), `${where}: side to move`);
      const result = winner(rules, board, history);
      assert.equal(result, Number(won), `${where}: winner`);
      assert.equal(result !== -1, over === '1', `${where}: game over`);
      count.winner = result;
      count.positions += 1;
    } else if (kind === 'L') {
      const mine = legalMoves(rules, board, history).flatMap((m) => [from(m), to(m)]);
      assert.equal(mine.join(' '), words.join(' '), `${where}: legal moves`);
      count.listed += mine.length / 2;
    } else if (kind === 'A') {
      const [depth, pos, dest] = words.map(Number);
      const key = `${depth} ${board.turn}`;
      if (!computers.has(key)) computers.set(key, createComputer(rules, board.turn, depth));
      const answer = computers.get(key).choose(board, history);
      assert.deepEqual([from(answer), to(answer)], [pos, dest], `${where}: computer's move at depth ${depth}`);
      count.answers += 1;
    } else if (kind === 'M') {
      const [pos, dest] = words.map(Number);
      const taken = [];
      makeMove(rules, board, history, pos, dest, taken);
      count.captures += taken.length;
      count.moves += 1;
      ply += 1;
    } else {
      assert.fail(`${where}: unknown line ${kind}`);
    }
  }
  return count;
}
