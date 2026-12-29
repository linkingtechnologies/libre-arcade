// The window of xdemineur 2.1.1: drawing and mouse, translated from
// xdemineur.c. No DOM here, so that the tests can compare its pictures with
// the original's. See specs/port-map.md.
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

import { createGame, FLAGGED, HIDDEN, LOST, QUESTION, ROWS_DEFAULT, COLUMNS_DEFAULT, WON, PLAYING } from './demineur.js';
import { createScreen } from './screen.js';

const EDGE = 15;
const RELIEF_WIDTH = 3;
const INFO = 50;
const SQUARE = 20;
const BASE_WIDTH = EDGE + 1 + EDGE;
const BASE_HEIGHT = EDGE + INFO + EDGE + 1 + EDGE;
const INC = SQUARE + 1;
export const X_BOARD = EDGE;
export const Y_BOARD = EDGE + INFO + EDGE;
const FACE = 40;
const Y_FACE = Math.trunc((Y_BOARD - FACE) / 2);
const DIGIT_WIDTH = 20;
const DIGIT_HEIGHT = 30;
const X_DIGITS = Math.trunc((Y_BOARD - DIGIT_WIDTH) / 2);
const Y_DIGITS = Math.trunc((Y_BOARD - DIGIT_HEIGHT) / 2);

export const windowSize = (columns, rows) => ({ width: BASE_WIDTH + columns * INC, height: BASE_HEIGHT + rows * INC });

export function createView({ rand, rows = ROWS_DEFAULT, columns = COLUMNS_DEFAULT, mines = 0, host = {} }) {
  const { width, height } = windowSize(columns, rows);
  const screen = createScreen(width, height);
  let game;
  let previous = { state: 'none', row: 0, column: 0 };

  const origin = (row, column) => [X_BOARD + 1 + (column - 1) * INC, Y_BOARD + 1 + (row - 1) * INC];
  const inside = (row, column) => row >= 1 && row <= rows && column >= 1 && column <= columns;

  function frame(x1, y1, x2, y2, size, raised, outside) {
    if (outside) {
      x1 -= size; x2 += size;
      y1 -= size; y2 += size;
    }
    const top = raised ? 'white' : 'gray';
    for (let i = 0; i < size; i++) {
      screen.line(top, x1, y1 + i, x2 - i, y1 + i);
      screen.line(top, x1 + i, y1, x1 + i, y2 - i);
    }
    const bottom = raised ? 'gray' : 'white';
    for (let i = 0; i < size; i++) {
      screen.line(bottom, x1 + 1 + i, y2 - i, x2, y2 - i);
      screen.line(bottom, x2 - i, y1 + 1 + i, x2 - i, y2);
    }
  }

  function frames() {
    frame(0, 0, width - 1, height - 1, RELIEF_WIDTH, true, false);
    frame(X_BOARD, Y_BOARD, X_BOARD + columns * INC, Y_BOARD + rows * INC, RELIEF_WIDTH, false, true);
    frame(EDGE, EDGE, width - 1 - EDGE, Y_BOARD - EDGE, RELIEF_WIDTH, false, true);
  }

  const faceX = Math.trunc((width - FACE) / 2);
  const faceDisplay = (name) => screen.copy(name, faceX, Y_FACE);
  const face = () => faceDisplay(
    { [PLAYING]: 'face_normal', [WON]: 'face_happy', [LOST]: 'face_sad' }[game.state]);

  function digits(number, count, x, y) {
    let rest = number;
    for (let i = count - 1; i >= 0; i--, rest = Math.trunc(rest / 10)) {
      screen.copy(`digit_${rest % 10}`, x + i * DIGIT_WIDTH, y);
    }
    frame(x, y, x + count * DIGIT_WIDTH - 1, y + DIGIT_HEIGHT - 1, 1, false, true);
  }

  const counter = () => digits(game.mines, 4, X_DIGITS, Y_DIGITS);
  const timer = () => digits(game.elapsed, 4, width - X_DIGITS - 4 * DIGIT_WIDTH, Y_DIGITS);

  function grid() {
    const boardWidth = columns * INC + 1;
    const boardHeight = rows * INC + 1;
    for (let x = X_BOARD; x < X_BOARD + boardWidth; x += INC) {
      screen.line('black', x, Y_BOARD, x, Y_BOARD + boardHeight - 1);
    }
    for (let y = Y_BOARD; y < Y_BOARD + boardHeight; y += INC) {
      screen.line('black', X_BOARD, y, X_BOARD + boardWidth - 1, y);
    }
  }

  function square(row, column) {
    if (!inside(row, column)) return;
    const [x, y] = origin(row, column);
    const s = game.board[row][column];
    const lost = game.state === LOST;
    let name;
    if (s.state === HIDDEN) name = lost && s.mine ? 'mine' : 'relief';
    else if (s.state === FLAGGED) name = lost && !s.mine ? 'mine_false' : 'flag';
    else if (s.state === QUESTION) name = lost && s.mine ? 'mine' : 'question';
    else name = s.mine ? 'mine_lost' : `square_${s.around}`;
    screen.copy(name, x, y);
  }

  const squarePlay = (row, column) => {
    if (inside(row, column)) screen.copy('square_0', ...origin(row, column));
  };

  function around(row, column, draw) {
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = column - 1; c <= column + 1; c++) draw(r, c);
    }
  }

  function display() {
    frames();
    face();
    counter();
    timer();
    grid();
    for (let row = 1; row <= rows; row++) {
      for (let column = 1; column <= columns; column++) square(row, column);
    }
  }

  // mouse(): what is under the pointer
  function locate(x, y) {
    if (x > X_BOARD && x < X_BOARD + columns * INC && y > Y_BOARD && y < Y_BOARD + rows * INC) {
      if ((x - X_BOARD) % INC === 0 || (y - Y_BOARD) % INC === 0) return { item: 'nothing', row: 0, column: 0 };
      return {
        item: 'square',
        row: 1 + Math.trunc((y - Y_BOARD) / INC),
        column: 1 + Math.trunc((x - X_BOARD) / INC),
      };
    }
    if (x >= faceX && x <= faceX + FACE && y >= Y_FACE && y <= Y_FACE + FACE) return { item: 'face', row: 0, column: 0 };
    return { item: 'nothing', row: 0, column: 0 };
  }

  // ButtonPress: button 1, 2 or 3 as in X
  function press(button, x, y) {
    const { item, row, column } = locate(x, y);
    if (item === 'face') {
      faceDisplay('face_click');
      previous = { state: 'face', row, column };
    } else if (item === 'nothing' || game.state !== PLAYING) {
      previous = { state: 'none', row, column };
    } else if (button === 1) {
      if (game.board[row][column].state === HIDDEN) {
        faceDisplay('face_play');
        squarePlay(row, column);
        previous = { state: 'uncover', row, column };
      } else previous = { state: 'none', row, column };
    } else if (button === 2) {
      if (game.canClear(row, column)) {
        faceDisplay('face_play');
        around(row, column, (r, c) => {
          if (inside(r, c) && game.board[r][c].state === HIDDEN) squarePlay(r, c);
        });
        previous = { state: 'clear', row, column };
      } else previous = { state: 'none', row, column };
    } else if (button === 3) {
      if (game.canMark(row, column)) {
        faceDisplay('face_play');
        game.mark(row, column);
        counter();
        square(row, column);
        previous = { state: 'mark', row, column };
      } else previous = { state: 'none', row, column };
    }
  }

  // ButtonRelease
  function release(x, y) {
    const { item, row, column } = locate(x, y);
    const same = row === previous.row && column === previous.column;
    if (previous.state === 'uncover') {
      if (same) game.uncover(row, column);
      else square(previous.row, previous.column);
      face();
    } else if (previous.state === 'clear') {
      if (same) game.chord(row, column);
      else around(previous.row, previous.column, square);
      face();
    } else if (previous.state === 'mark') {
      face();
    } else if (previous.state === 'face') {
      if (item === 'face') newGame();
      else face();
    }
    previous = { state: 'none', row: 0, column: 0 };
  }

  function newGame() {
    game.newGame();
    display();
    game.startTimer();
  }

  // The rules draw while they run. During the first game the window is not
  // there yet, hence the guard.
  game = createGame({
    rand, rows, columns, mines,
    host: {
      square: (row, column) => game && square(row, column),
      display: () => game && display(),
      face: () => game && face(),
      startTimer: () => host.startTimer?.(),
      stopTimer: () => host.stopTimer?.(),
    },
  });
  display();

  return {
    screen,
    get game() { return game; },
    locate,
    press,
    release,
    newGame,
    /** One second, when the timer runs. */
    tick() {
      if (!game.timerRunning) return;
      game.tick();
      timer();
    },
    /** The window is hidden or covered, or visible again. */
    visible(isVisible) {
      if (game.state !== PLAYING) return;
      if (isVisible) game.startTimer();
      else game.stopTimer();
    },
    /** Centre of a square, for touch and keyboard. */
    centre(row, column) {
      const [x, y] = origin(row, column);
      return [x + SQUARE / 2, y + SQUARE / 2];
    },
  };
}
