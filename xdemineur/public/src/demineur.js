// The rules of xdemineur 2.1.1, translated from demineur.c (and, for the three
// mouse actions, from the event loop of xdemineur.c). See specs/port-map.md.
//
// Copyright © 1993-1999 Marc Baudoin <babafou@babafou.eu.org>
//
// Permission to use, copy, modify, and distribute this software and
// its documentation for any purpose and without fee is hereby
// granted, provided that the above copyright notice appear in all
// copies and that both that copyright notice and this permission
// notice appear in supporting documentation.  The author makes no
// representations about the suitability of this software for any
// purpose.  It is provided "as is" without express or implied
// warranty.
//
// JavaScript translation: 2026 Libre Arcade contributors, GPL-3.0-or-later.

export const HIDDEN = 0;
export const FLAGGED = 1;
export const QUESTION = 2;
export const UNCOVERED = 3;

export const PLAYING = 'playing';
export const WON = 'won';
export const LOST = 'lost';

export const ROWS_DEFAULT = 16;
export const COLUMNS_DEFAULT = 30;

const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

/**
 * @param {object} options
 * @param {() => number} options.rand   rand(), see rand.js
 * @param {number} [options.rows]
 * @param {number} [options.columns]
 * @param {number} [options.mines]      the -m option; 0 means the default density
 * @param {object} [options.host]       drawing and timer calls made by the rules
 */
export function createGame({ rand, rows = ROWS_DEFAULT, columns = COLUMNS_DEFAULT, mines = 0, host = {} }) {
  const game = {
    rows,
    columns,
    boardMines: 0,   // board.mines
    mines: 0,        // mines minus flags: the left counter
    elapsed: 0,
    state: PLAYING,
    timerRunning: false,
    board: [],       // [row][column], with a border of one square all around
  };

  function startTimer() {
    game.timerRunning = true;
    host.startTimer?.();
  }

  function stopTimer() {
    game.timerRunning = false;
    host.stopTimer?.();
  }

  // demineur_initialize. A new game keeps the -m option (Debian patch "optionmines").
  function initialize() {
    const cells = rows * columns;
    game.boardMines = mines !== 0 && mines < cells ? mines : Math.trunc(cells / 4.8);
    game.mines = game.boardMines;
    game.elapsed = 0;
    game.state = PLAYING;

    game.board = [];
    for (let row = 0; row < rows + 2; row++) {
      const line = [];
      for (let column = 0; column < columns + 2; column++) {
        const border = row === 0 || row === rows + 1 || column === 0 || column === columns + 1;
        line.push({ mine: 0, around: 0, state: border ? UNCOVERED : HIDDEN });
      }
      game.board.push(line);
    }

    // mines deposit: draw squares without replacement from a list
    const free = [];
    for (let row = 1; row <= rows; row++) {
      for (let column = 1; column <= columns; column++) free.push(game.board[row][column]);
    }
    for (let m = 0; m < game.boardMines; m++) {
      const alea = rand() % (cells - m);
      free.splice(alea, 1)[0].mine = 1;
    }

    // mines counting
    const openings = [];
    for (let row = 1; row <= rows; row++) {
      for (let column = 1; column <= columns; column++) {
        const square = game.board[row][column];
        square.around = AROUND.reduce((sum, [r, c]) => sum + game.board[row + r][column + c].mine, 0);
        if (square.around === 0 && !square.mine) openings.push([row, column]);
      }
    }

    // automatic opening
    if (openings.length !== 0) {
      const [row, column] = openings[rand() % openings.length];
      play(row, column);
    }
  }

  // demineur_play
  function play(row, column) {
    if (row < 1 || row > rows || column < 1 || column > columns) return;

    const square = game.board[row][column];
    if (square.state === HIDDEN) {
      square.state = UNCOVERED;
      host.square?.(row, column);
      if (square.mine) {
        game.state = LOST;
        stopTimer();
        host.display?.();
      } else if (square.around === 0) {
        clear(row, column);
      }
    }

    if (game.mines === 0) won();
  }

  // demineur_clear
  function clear(row, column) {
    for (const [r, c] of AROUND) play(row + r, column + c);
  }

  // demineur_won
  function won() {
    if (game.state === LOST) return; // Debian patch "endgame" (bug #136372)
    for (let row = 1; row <= rows; row++) {
      for (let column = 1; column <= columns; column++) {
        const { state } = game.board[row][column];
        if (state === HIDDEN || state === QUESTION) return;
      }
    }
    game.state = WON;
    stopTimer();
    host.face?.();
  }

  // demineur_flag_question
  function flagQuestion(row, column) {
    const square = game.board[row][column];
    if (square.state === HIDDEN) {
      if (game.mines > 0) {
        square.state = FLAGGED;
        game.mines--;
        if (game.mines === 0) won();
      }
    } else if (square.state === FLAGGED) {
      square.state = QUESTION;
      game.mines++;
    } else if (square.state === QUESTION) {
      square.state = HIDDEN;
    }
  }

  const count = (row, column, wanted) =>
    AROUND.reduce((sum, [r, c]) => sum + (game.board[row + r][column + c].state === wanted ? 1 : 0), 0);

  const inside = (row, column) => row >= 1 && row <= rows && column >= 1 && column <= columns;

  // Button 1, 3 and 2 of the event loop: what each may act on.
  const canUncover = (row, column) =>
    game.state === PLAYING && inside(row, column) && game.board[row][column].state === HIDDEN;
  const canMark = (row, column) =>
    game.state === PLAYING && inside(row, column) && game.board[row][column].state !== UNCOVERED;
  const canClear = (row, column) =>
    game.state === PLAYING && inside(row, column) &&
    game.board[row][column].state === UNCOVERED &&
    count(row, column, HIDDEN) !== 0 &&
    game.board[row][column].around === count(row, column, FLAGGED);

  Object.assign(game, {
    newGame: initialize,
    canUncover,
    canMark,
    canClear,
    uncover(row, column) {
      if (canUncover(row, column)) play(row, column);
    },
    mark(row, column) {
      if (canMark(row, column)) flagQuestion(row, column);
    },
    chord(row, column) {
      if (canClear(row, column)) clear(row, column);
    },
    startTimer,
    stopTimer,
    tick() {
      if (game.timerRunning) game.elapsed++;
    },
  });

  initialize();
  return game;
}
