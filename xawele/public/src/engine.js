// SPDX-FileCopyrightText: 1995 Jean-Paul Berroir
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The rules and the computer player of Xawele (awele 1.0): move.c, util.c, alphabeta.c and awelewish.c translated
// function by function. Holes 0-5 are the player's, 6-11 the computer's.

export const TOTAL_SIZE = 12;
const HALF_SIZE = 6;
const START1 = 0;
const START2 = 6;
const END1 = 6;
const END2 = 12;
export const PLAYER1 = 1; // the human
export const PLAYER2 = 2; // the computer
const INFINI = 50;
const ALLPIECES = 48;

export const LEVELS = { BEGINNER: 2, NOVICE: 4, REGULAR: 6, FAIR: 8, GOOD: 10, EXPERT: 12 };

/** An awele: the board, the human's captures (p1) and the computer's (p2). */
export function initAwele() {
  return { board: new Int8Array(TOTAL_SIZE).fill(4), p1: 0, p2: 0 };
}

// ---------------------------------------------------------------- move.c

function moveHole(a, cp) {
  const nb = a.board[cp];
  a.board[cp] = 0;
  let ind = cp;
  for (let i = 0; i < nb; i++) {
    ind = (ind + 1) % TOTAL_SIZE;
    if (ind === cp) ind = (ind + 1) % TOTAL_SIZE;
    a.board[ind]++;
  }
  return ind;
}

function play1(cp, a) {
  const last = moveHole(a, cp);
  if (last < START2) return;
  for (let i = last; i >= START2; i--) {
    if (a.board[i] !== 2 && a.board[i] !== 3) return;
    a.p1 += a.board[i];
    a.board[i] = 0;
  }
}

function play2(cp, a) {
  const last = moveHole(a, cp);
  if (last >= END1) return;
  for (let i = last; i >= START1; i--) {
    if (a.board[i] !== 2 && a.board[i] !== 3) return;
    a.p2 += a.board[i];
    a.board[i] = 0;
  }
}

/** A whole move. false when it leaves the other side empty: the mover's seeds then go to the other player. */
export function play(cp, a, player) {
  const [own, other] = player === PLAYER1 ? [START1, START2] : [START2, START1];
  if (player === PLAYER1) play1(cp, a);
  else play2(cp, a);
  let n = 0;
  for (let i = other; i < other + HALF_SIZE; i++) n += a.board[i];
  if (n) return true;
  for (let i = own; i < own + HALF_SIZE; i++) {
    if (player === PLAYER1) a.p2 += a.board[i];
    else a.p1 += a.board[i];
    a.board[i] = 0;
  }
  return false;
}

// ---------------------------------------------------------------- alphabeta.c

// One node per depth, reused: the original allocates and frees them as it goes.
const nodes = Array.from({ length: 24 }, () => ({ board: new Int8Array(TOTAL_SIZE), p1: 0, p2: 0, note: 0, best: 0 }));
let maxprof = 0;

function alphabeta(prof, player, alpha, beta) {
  const t = nodes[prof];
  if (prof === maxprof || t.p1 + t.p2 === ALLPIECES) {
    t.note = t.p2 - t.p1; // seen by the computer
    if (player === PLAYER1) t.note = -t.note;
    return;
  }
  const start = player === PLAYER1 ? START1 : START2;
  const end = player === PLAYER1 ? END1 : END2;
  const son = nodes[prof + 1];
  let m = alpha;
  let prune = false;
  for (let i = start; i < end && !prune; i++) {
    if (!t.board[i]) continue;
    son.board.set(t.board);
    son.p1 = t.p1;
    son.p2 = t.p2;
    son.best = 0;
    play(i, son, player);
    alphabeta(prof + 1, player === PLAYER1 ? PLAYER2 : PLAYER1, -beta, -m);
    const note = -son.note;
    if (note > m) {
      m = note;
      t.best = i;
    }
    if (m >= beta) prune = true;
  }
  t.note = m;
}

/** The best hole for `player`, looking `nbcoup` half-moves ahead, more when few seeds are left. */
export function think(player, a, nbcoup) {
  maxprof = nbcoup;
  const npris = a.p1 + a.p2;
  for (const limit of [20, 25, 30, 35, 40]) if (npris > limit) maxprof++;
  const root = nodes[0];
  root.board.set(a.board);
  root.p1 = a.p1;
  root.p2 = a.p2;
  root.best = 0;
  root.note = 0;
  alphabeta(0, player, -INFINI, INFINI);
  return { coup: root.best, note: -root.note };
}

export function randplay(a, random) {
  let i;
  do i = 6 + (random.lrand48() % 6);
  while (a.board[i] === 0);
  return i;
}

// ---------------------------------------------------------------- util.c: the string shared with the script

const two = (n) => String(n).padStart(2, '0');

export const awele2str = (a, lev, cp) => two(cp) + two(lev) + two(a.p1) + two(a.p2) + Array.from(a.board, two).join('');

export function str2awele(str) {
  const at = (j) => Number(str.slice(j, j + 2));
  const a = initAwele();
  a.p1 = at(4);
  a.p2 = at(6);
  for (let i = 0; i < TOTAL_SIZE; i++) a.board[i] = at(8 + 2 * i);
  return { a, cp: at(0), lev: at(2) };
}

// ---------------------------------------------------------------- awelewish.c: the four commands

/** setlevel: the given string with the level's digits replaced. */
export function setlevel(levelname, awcur) {
  const level = LEVELS[levelname];
  return awcur.slice(0, 2) + two(level) + awcur.slice(4);
}

export function computerPlay(awcur) {
  const { a, lev } = str2awele(awcur);
  const { coup } = think(PLAYER2, a, lev);
  play(coup, a, PLAYER2);
  return awele2str(a, lev, coup);
}

export function computerRandPlay(awcur, random) {
  const { a, lev } = str2awele(awcur);
  const cp = randplay(a, random);
  play(cp, a, PLAYER2);
  return awele2str(a, lev, cp);
}

export function humanPlay(hole, awcur) {
  const { a, lev } = str2awele(awcur);
  play(hole, a, PLAYER1);
  return awele2str(a, lev, 12);
}
