// SPDX-FileCopyrightText: 2013-2014 Alexander Söderlund, Alexander Dolgunin; 2014 Damian Walker
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: ISC
//
// The computer player: a translation of aim/algorithm.c and aim/aiminimax.c of the original
// program, without its transposition table (off there too). It uses no random numbers: the same
// position, history and depth always give the same move.

import { copyBoard, from, legalMoves, makeMove, moveCount, to, winner } from './engine.js';

const INFINITE_MAX = 2147483647;
const INFINITE_MIN = -2147483648;
const WIN = INFINITE_MAX - 1001;
const PIECE = 1000;
const KING_MOVE = 200;
const ANY_MOVE = 10;
const KING_ESCAPE = 10;
const PIECE_ESCAPE = 1;
const ESCAPE_BASE = 20;
const ESCAPE_STEP = 2;

// Worth of each square for standing near a way out: 20 on it, 2 less for each step away.
function escapeValues(rules) {
  const { width, length, squares, tsEscape } = rules;
  const values = new Int32Array(length);
  for (let target = 0; target < length; target += 1) {
    if ((squares[target] & tsEscape) !== squares[target]) continue;
    const tx = target % width;
    const ty = (target - tx) / width;
    for (let pos = 0; pos < length; pos += 1) {
      const x = pos % width;
      const y = (pos - x) / width;
      const value = ESCAPE_BASE - ESCAPE_STEP * (Math.abs(x - tx) + Math.abs(y - ty));
      if (value > values[pos]) values[pos] = value;
    }
  }
  return values;
}

export function createComputer(rules, player, depthMax) {
  const escape = escapeValues(rules);
  const escapeRules = rules.ownedEscape.some((bits) => bits !== 0);
  const boards = Array.from({ length: depthMax }, () => ({ pieces: new Uint8Array(rules.length), turn: 0 }));
  const lists = Array.from({ length: depthMax }, () => []);
  let history = [];

  // What each kind of piece is worth to this player: its sign, and how much an exit nearby adds.
  const sign = new Int8Array(129);
  const nearness = new Int8Array(129);
  for (const type of rules.pieceTypes) {
    if (!type) continue;
    sign[type.bit] = (type.bit & rules.owned[player]) === type.bit ? 1 : -1;
    nearness[type.bit] = (type.bit & rules.tpEscape) === type.bit ? KING_ESCAPE : PIECE_ESCAPE;
  }

  function evaluate(board) {
    const { pieces } = board;
    let value = 0;
    for (let i = 0; i < pieces.length; i += 1) {
      const piece = pieces[i];
      if (piece !== 0) value += sign[piece] * (PIECE + escape[i] * nearness[piece]);
    }
    for (let side = 0; side < 2; side += 1) {
      const whose = side === player ? 1 : -1;
      if (rules.ownedEscape[side] !== 0) {
        value += moveCount(rules, board, history, rules.ownedEscape[side], false) * KING_MOVE * whose;
      }
      if (!escapeRules && rules.owned[side] !== 0) {
        value += moveCount(rules, board, history, rules.owned[side], false) * ANY_MOVE * whose;
      }
    }
    return value;
  }

  // aiminimax_max and aiminimax_min of the original, told apart by maximise.
  function search(board, alpha, beta, depth, depthLimit, maximise) {
    const ended = winner(rules, board, history);
    if (ended !== -1) return ended === player ? INFINITE_MAX - depth : INFINITE_MIN;
    if (depth >= depthLimit) return evaluate(board);
    const list = legalMoves(rules, board, history, lists[depth]);
    const next = boards[depth];
    for (let i = 0; i < list.length; i += 1) {
      copyBoard(board, next);
      makeMove(rules, next, history, from(list[i]), to(list[i]));
      const value = search(next, alpha, beta, depth + 1, depthLimit, !maximise);
      history.pop();
      if (maximise) {
        if (value > alpha) alpha = value;
        if (alpha >= beta) return alpha;
      } else {
        if (value < beta) beta = value;
        if (alpha >= beta) return beta;
      }
    }
    return maximise ? alpha : beta;
  }

  // The move for the position, or -1 when there is none. progress(part) goes from 0 to 1 at each
  // depth, as the bar of the original does.
  function choose(board, past, progress) {
    history = past.slice();
    const moves = legalMoves(rules, board, history);
    if (moves.length === 0) return -1;
    let won = false;
    for (let limit = 1; limit <= depthMax && moves.length >= 2 && !won; limit += 1) {
      let alpha = INFINITE_MIN;
      const first = moves[0];
      progress?.(0);
      for (let i = 0; i < moves.length; i += 1) {
        const next = boards[0];
        copyBoard(board, next);
        makeMove(rules, next, history, from(moves[i]), to(moves[i]));
        const value = search(next, alpha, WIN, 1, limit, false);
        history.pop();
        if (value > alpha) {
          moves.unshift(...moves.splice(i, 1));
          alpha = value;
        }
        if (alpha >= WIN) {
          won = true;
          break;
        }
        // A move that loses at once is dropped from the deeper searches.
        if (value <= INFINITE_MIN) {
          if (moves.length < 2) {
            moves[0] = first;
            break;
          }
          moves.splice(i, 1);
          i -= 1;
        }
        progress?.(Math.max(i, 0) / moves.length);
      }
      progress?.(1);
    }
    return moves[0];
  }

  return { choose };
}
