// SPDX-License-Identifier: GPL-3.0-or-later
//
// The original's screen: an 80x24 terminal drawn by curses.c (Mark H. Weaver,
// 1994-1999), rebuilt here cell by cell. Function and variable names follow
// curses.c; see ../../../specs/port-map.md. This module only composes the
// characters and their colours; ui.js paints them. composeScreen is the whole
// screen; the page shows composeBoards, its boards without the texts.

export const COLS = 80;
export const ROWS = 24;

// curses.c InitScreens/InitScreen: where the first board goes. The others follow
// it, and the status column follows the last one.
const BOARD_X = 1;
const BOARD_Y = 22;
const STATUS_Y = 22;

const TITLE = 'Netris 0.52 (C) 1994-1996,1999  Mark H. Weaver     "netris -h" for more info';

// curses.c Message(): ten lines used in turn, with a blank one after the newest.
export class MessageLog {
  constructor() {
    this.lines = new Array(10).fill("");
    this.next = 0;
  }

  add(text) {
    this.lines[this.next] = text;
    this.next = (this.next + 1) % 10;
    this.lines[this.next] = "";
  }
}

// sr.c PrintGoal: the line the sample robot printed after each decision.
export function goalMessage(leftDest, pieceDest) {
  const rows = pieceDest.map((row) => `:${row.map((cell) => (cell ? "*" : " ")).join("")}`);
  return `Goal ${leftDest} ${rows.join("")}:`;
}

// curses.c RefreshScreen: strftime "%I:%M %p".
export function formatTime(date) {
  const two = (n) => String(n).padStart(2, "0");
  const hours = date.getHours();
  return `${two(hours % 12 || 12)}:${two(date.getMinutes())} ${hours < 12 ? "AM" : "PM"}`;
}

// InitScreen and RefreshScreen: one board with its frame and column marks,
// its left column of blocks at x and its floor row at y.
function drawBoard(addstr, one, x, y) {
  const right = x + 2 * one.width;

  // InitScreen: the frame.
  const edge = `+${"--".repeat(one.width)}+`;
  addstr(y - one.visible, x - 1, edge);
  addstr(y + 1, x - 1, edge);
  for (let row = 0; row < one.visible; ++row) {
    addstr(y - row, x - 1, "|");
    addstr(y - row, right, "|");
  }

  // PlotBlock1 for every visible cell, then PlotUnderline for every column
  // that holds part of the falling piece.
  for (let column = 0; column < one.width; ++column) {
    let falling = false;
    for (let row = 0; row < one.visible; ++row) {
      const block = one.getRaw(row, column);
      if (block < 0) falling = true;
      if (block) addstr(y - row, x + 2 * column, "[]", Math.abs(block));
    }
    if (falling) addstr(y + 1, x + 2 * column, "==");
  }
}

function blank(rows, columns) {
  const chars = Array.from({ length: rows }, () => new Array(columns).fill(" "));
  const colors = Array.from({ length: rows }, () => new Array(columns).fill(0));
  const addstr = (y, x, text, color = 0) => {
    for (let i = 0; i < text.length && x + i < columns; ++i) {
      chars[y][x + i] = text[i];
      colors[y][x + i] = color;
    }
  };
  return { chars, colors, addstr };
}

// The boards as on the original's screen, side by side, and nothing else of it.
// names: what to write above each board, if anything.
export function composeBoards(boards, names = []) {
  const top = names.length ? 1 : 0;
  const floor = top + boards[0].visible;
  // A board is its blocks and two border columns; one column between boards.
  const columns = boards.reduce((sum, one) => sum + 2 * one.width + 3, -1);
  const { chars, colors, addstr } = blank(floor + 2, columns);
  let x = 1;
  boards.forEach((one, i) => {
    if (names[i]) addstr(0, x + one.width - Math.ceil(names[i].length / 2), names[i]);
    drawBoard(addstr, one, x, floor);
    x += 2 * one.width + 3;
  });
  return { chars, colors };
}

// Returns { chars, colors }: ROWS arrays of COLS entries. A colour is 0 for the
// terminal's own colours, or a netris.h block type (1-7) used as background.
// opponent: { board, name } in a game for two.
export function composeScreen({
  board, seed, speed, paused = false, robot = false, messages = [], time = "", opponent = null,
}) {
  const { chars, colors, addstr } = blank(ROWS, COLS);

  addstr(0, 0, TITLE);
  // UpdateOpponentDisplay.
  if (opponent) addstr(1, 0, `Playing ${opponent.name}`);

  let boardX = BOARD_X;
  let statusX = 0;
  for (const one of opponent ? [board, opponent.board] : [board]) {
    const right = boardX + 2 * one.width;
    drawBoard(addstr, one, boardX, BOARD_Y);
    statusX = Math.max(statusX, right + 3);
    boardX = right + 3;
  }

  // Message, ShowDisplayInfo, ShowPause and RefreshScreen: the status column.
  messages.forEach((text, line) => addstr(STATUS_Y - 20 + line, statusX, text));
  addstr(STATUS_Y - 9, statusX, `Seed: ${seed}`);
  addstr(STATUS_Y - 8, statusX, `Speed: ${Math.trunc(speed / 1000)}ms`);
  if (robot) addstr(STATUS_Y - 6, statusX, "Controlled by a robot");
  if (opponent) addstr(STATUS_Y - 5, statusX, "The opponent is a robot");
  if (paused) addstr(STATUS_Y - 2, statusX, "Game paused by you");
  addstr(STATUS_Y, statusX, time);

  return { chars, colors };
}
