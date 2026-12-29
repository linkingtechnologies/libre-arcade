// SPDX-FileCopyrightText: 2026 0xfreed0m and the Pente AI contributors
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: MIT
//
// Port of pente_ai/ (ai_engine.py, game.py, heuristics.py, heuristics_threat.py,
// enums.py) from LIL-HARRIS/Pente-AI. Rows and columns are y and x. Captures
// count stones, as in the original. The Python pattern cache is replaced by
// scoring again the lines that hold stones; the values are the same.

const SIZE = 19;
const WIN = 1_000_000;
const EMPTY = 0;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
const CAPTURE_DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const inside = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;

const LINES = [];
for (const [dr, dc] of DIRS) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (inside(r - dr, c - dc)) continue;
      const line = [];
      for (let y = r, x = c; inside(y, x); y += dr, x += dc) line.push(y * SIZE + x);
      LINES.push(line);
    }
  }
}

export class Position {
  constructor() {
    this.board = new Uint8Array(SIZE * SIZE); // 0, 1 (first player), 2
    this.current = 1;
    this.captures = [0, 0, 0];
    this.winner = 0;
    this.last = -1;
    this.stones = 0;
    this.history = [];
  }

  get over() {
    return this.winner !== 0 || this.stones === SIZE * SIZE;
  }

  lineWin(cell, player) {
    const r = Math.floor(cell / SIZE);
    const c = cell % SIZE;
    if (this.board[cell] !== player) return false;
    for (const [dr, dc] of DIRS) {
      let count = 1;
      for (const s of [1, -1]) {
        for (let y = r + dr * s, x = c + dc * s; inside(y, x) && this.board[y * SIZE + x] === player; y += dr * s, x += dc * s) count++;
      }
      if (count >= 5) return true;
    }
    return false;
  }

  checkWinner(cell, player) {
    return this.lineWin(cell, player) || this.captures[player] >= 10 ? player : 0;
  }

  move(cell) {
    const player = this.current;
    const other = 3 - player;
    const r = Math.floor(cell / SIZE);
    const c = cell % SIZE;
    const record = { cell, player, taken: [], winner: this.winner, last: this.last, count: this.captures[player] };
    this.board[cell] = player;
    for (const [dr, dc] of CAPTURE_DIRS) {
      if (!inside(r + 3 * dr, c + 3 * dc)) continue;
      const a = cell + dr * SIZE + dc;
      const b = cell + 2 * (dr * SIZE + dc);
      const z = cell + 3 * (dr * SIZE + dc);
      if (this.board[a] === other && this.board[b] === other && this.board[z] === player) record.taken.push(a, b);
    }
    if (record.taken.length) {
      // As in the original: two stones per move, however many pairs fall.
      this.captures[player] += 2;
      for (const t of record.taken) this.board[t] = EMPTY;
    }
    this.last = cell;
    this.stones += 1 - record.taken.length;
    this.winner = this.checkWinner(cell, player);
    if (!this.over) this.current = other;
    this.history.push(record);
  }

  undo() {
    const record = this.history.pop();
    this.board[record.cell] = EMPTY;
    for (const t of record.taken) this.board[t] = 3 - record.player;
    this.current = record.player;
    this.winner = record.winner;
    this.last = record.last;
    this.captures[record.player] = record.count;
    this.stones -= 1 - record.taken.length;
  }
}

// --- heuristics.py ----------------------------------------------------------

function lineScore(board, line, side) {
  const n = line.length;
  const cell = (i) => board[line[i]];
  const other = 3 - side;
  let score = 0;
  let vulnerable = 0;
  for (let i = 0; i < n; ) {
    if (cell(i) !== side) {
      i++;
      continue;
    }
    let end = i + 1;
    while (end < n && cell(end) === side) end++;
    const length = end - i;
    const open = (i > 0 && cell(i - 1) === EMPTY ? 1 : 0) + (end < n && cell(end) === EMPTY ? 1 : 0);
    if (length === 2 && i > 0 && end < n &&
        ((cell(i - 1) === EMPTY && cell(end) === other) || (cell(i - 1) === other && cell(end) === EMPTY))) vulnerable -= 150;
    if (length >= 5) score += 2000;
    else if (length === 4) score += open === 2 ? 1000 : open === 1 ? 800 : 0;
    else if (length === 3) score += open === 2 ? 600 : open === 1 ? 400 : 0;
    else if (length === 2 && open >= 1) score += 200;
    else if (length === 1 && open >= 1) score += 100;
    i = end;
  }
  const fours = new Set();
  const threes = new Map();
  for (let start = 0; start + 4 <= n; start++) {
    let own = 0, empty = 0, gap = -1;
    for (let k = 0; k < 4; k++) {
      if (cell(start + k) === side) own++;
      else if (cell(start + k) === EMPTY) {
        empty++;
        if (gap < 0) gap = k;
      }
    }
    if (start + 5 <= n) {
      let own5 = own, empty5 = empty, gap5 = gap;
      if (cell(start + 4) === side) own5++;
      else if (cell(start + 4) === EMPTY) {
        empty5++;
        if (gap5 < 0) gap5 = 4;
      }
      if (own5 === 4 && empty5 === 1 && gap5 !== 0 && gap5 !== 4) fours.add(start + gap5);
    }
    if (own === 3 && empty === 1 && gap !== 0 && gap !== 3) {
      const open = (start > 0 && cell(start - 1) === EMPTY ? 1 : 0) + (start + 4 < n && cell(start + 4) === EMPTY ? 1 : 0);
      const value = open === 2 ? 600 : open === 1 ? 400 : 0;
      threes.set(start + gap, Math.max(threes.get(start + gap) ?? 0, value));
    }
  }
  score += fours.size * 1000;
  for (const value of threes.values()) score += value;
  return score + vulnerable;
}

function captureProgress(position, player) {
  const pairs = Math.floor(Math.min(position.captures[player], 10) / 2);
  return pairs * 500 + (pairs * (pairs - 1) / 2) * 100;
}

export function evaluatePattern(position, player, cell, depth) {
  const { board } = position;
  let winner = position.winner;
  if (!winner && board[cell] === player) winner = position.checkWinner(cell, player);
  if (winner) return winner === player ? WIN + Math.max(depth, 0) : -(WIN + Math.max(depth, 0));
  const totals = [0, 0, 0];
  for (const line of LINES) {
    let has1 = false, has2 = false;
    for (const i of line) {
      if (board[i] === 1) has1 = true;
      else if (board[i] === 2) has2 = true;
    }
    if (has1) totals[1] += lineScore(board, line, 1);
    if (has2) totals[2] += lineScore(board, line, 2);
  }
  const other = 3 - player;
  return totals[player] + captureProgress(position, player) - totals[other] - captureProgress(position, other);
}

// --- heuristics_threat.py ---------------------------------------------------

function threatScore(position, side) {
  const { board } = position;
  const openFours = new Map();
  const fours = new Map();
  const threes = new Map();
  for (const line of LINES) {
    let total = 0;
    for (const i of line) if (board[i] === side) total++;
    if (total < 3) continue;
    for (let start = 0; start < line.length; start++) {
      for (const size of [5, 6]) {
        if (start + size > line.length) continue;
        const stones = [];
        let empty = 0;
        for (let k = start; k < start + size; k++) {
          if (board[line[k]] === side) stones.push(line[k]);
          else if (board[line[k]] === EMPTY) empty++;
        }
        if (stones.length < 3) continue;
        const key = () => [...stones].sort((a, b) => a - b).join();
        if (size === 5) {
          if (stones.length === 4 && empty === 1) fours.set(key(), stones);
        } else if (board[line[start]] === EMPTY && board[line[start + 5]] === EMPTY) {
          let own = 0, gaps = 0;
          for (let k = start + 1; k < start + 5; k++) {
            if (board[line[k]] === side) own++;
            else if (board[line[k]] === EMPTY) gaps++;
          }
          if (own === 4) openFours.set(key(), stones);
          else if (own === 3 && gaps === 1) threes.set(key(), stones);
        }
      }
    }
  }
  let simpleFours = 0;
  for (const key of fours.keys()) if (!openFours.has(key)) simpleFours++;
  const allFours = [...fours.values(), ...openFours.values()];
  let openThrees = 0;
  for (const three of threes.values()) {
    if (!allFours.some((four) => four.length > three.length && three.every((s) => four.includes(s)))) openThrees++;
  }
  const forks = Math.min(3, Math.max(0, openFours.size + openThrees - 1));
  const captures = Math.min(position.captures[side], 10);
  let center = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== side) continue;
    center += Math.max(0, 9 - Math.max(Math.abs(Math.floor(i / SIZE) - 9), Math.abs((i % SIZE) - 9))) * 2;
  }
  return openFours.size * 12000 + simpleFours * 5000 + openThrees * 2500 + forks * 18000 +
    capturablePairs(board, 3 - side, side) * 1200 - capturablePairs(board, side, 3 - side) * 1500 +
    captures * 400 + Math.max(0, captures - 5) ** 2 * 700 + center;
}

function capturablePairs(board, owner, capturer) {
  let found = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== owner) continue;
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    for (const [dr, dc] of DIRS) {
      if (!inside(r + dr, c + dc) || board[i + dr * SIZE + dc] !== owner) continue;
      if (!inside(r - dr, c - dc) || !inside(r + 2 * dr, c + 2 * dc)) continue;
      const a = board[i - dr * SIZE - dc];
      const z = board[i + 2 * (dr * SIZE + dc)];
      if ((a === EMPTY && z === capturer) || (a === capturer && z === EMPTY)) found++;
    }
  }
  return found;
}

export function evaluateThreat(position, player, cell, depth) {
  let winner = position.winner;
  if (!winner && position.board[cell] === player) winner = position.checkWinner(cell, player);
  if (winner) return winner === player ? WIN + Math.max(depth, 0) : -(WIN + Math.max(depth, 0));
  return threatScore(position, player) - threatScore(position, 3 - player) + (position.current === player ? 100 : -100);
}

// --- ai_engine.py -----------------------------------------------------------

function candidates(position, radius = 2) {
  if (position.over) return [];
  if (position.stones === 0) return [9 * SIZE + 9];
  const near = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < near.length; i++) {
    if (position.board[i] === EMPTY) continue;
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    for (let y = r - radius; y <= r + radius; y++) {
      for (let x = c - radius; x <= c + radius; x++) {
        if (inside(y, x) && position.board[y * SIZE + x] === EMPTY) near[y * SIZE + x] = 1;
      }
    }
  }
  const list = [];
  for (let i = 0; i < near.length; i++) if (near[i]) list.push(i);
  return list;
}

/** Plays a move for `player`, whoever is to move, runs fn, takes it back. */
function project(position, cell, player, fn) {
  const previous = position.current;
  position.current = player;
  position.move(cell);
  const result = fn();
  position.undo();
  position.current = previous;
  return result;
}

const immediateWins = (position, player) =>
  position.over ? [] : candidates(position).filter((cell) => project(position, cell, player, () => position.winner === player));

function orderMoves(position, moves, player, evaluator) {
  if (!moves.length) return [];
  const blocking = new Set(immediateWins(position, 3 - player));
  const scored = [];
  for (const cell of moves) {
    if (position.board[cell] !== EMPTY || position.winner) continue;
    const before = position.captures[player];
    const score = project(position, cell, player, () => {
      if (position.winner === player) return WIN;
      let s = evaluator(position, player, cell, 0);
      if (blocking.has(cell)) s += WIN / 2;
      return s + (position.captures[player] - before) * 2000;
    });
    scored.push([score, cell]);
  }
  scored.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  return scored.map((s) => s[1]);
}

function nodeScore(position, player, cell, depth, evaluator) {
  const winner = position.winner || position.checkWinner(cell, player);
  if (!winner) return evaluator(position, player, cell, depth);
  return winner === player ? WIN + Math.max(0, depth) : -WIN - Math.max(0, depth);
}

function minimax(position, depth, ai, alpha, beta, options) {
  const { evaluator, branch } = options;
  if (position.winner) return position.winner === ai ? WIN + depth : -WIN - depth;
  const leaf = () => nodeScore(position, ai, position.last < 0 ? 9 * SIZE + 9 : position.last, 0, evaluator);
  if (depth <= 0 || position.over) return leaf();
  const moves = orderMoves(position, candidates(position), position.current, evaluator).slice(0, branch);
  if (!moves.length) return leaf();
  const maximizing = position.current === ai;
  let best = maximizing ? -Infinity : Infinity;
  for (const cell of moves) {
    position.move(cell);
    const score = minimax(position, depth - 1, ai, alpha, beta, options);
    position.undo();
    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (alpha >= beta) break;
  }
  return best;
}

/** _choose_move(): the cell index (row * 19 + column) or null. */
export function chooseCell(position, { depth = 3, branch = 12, evaluator = evaluatePattern } = {}) {
  if (position.over) return null;
  const moves = candidates(position);
  if (!moves.length) return null;
  const player = position.current;
  const wins = immediateWins(position, player);
  if (wins.length) return wins[0];
  const other = 3 - player;
  if (immediateWins(position, other).length) {
    const safe = moves.filter((cell) =>
      project(position, cell, player, () => position.winner === player || !immediateWins(position, other).length));
    if (safe.length) return orderMoves(position, safe, player, evaluator)[0];
  }
  const ordered = orderMoves(position, moves, player, evaluator).slice(0, branch);
  if (!ordered.length) return null;
  let bestCell = ordered[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  for (const cell of ordered) {
    position.move(cell);
    const score = minimax(position, Math.max(0, depth - 1), player, alpha, Infinity, { evaluator, branch });
    position.undo();
    if (score > bestScore) {
      bestScore = score;
      bestCell = cell;
    }
    alpha = Math.max(alpha, bestScore);
  }
  return bestCell;
}
