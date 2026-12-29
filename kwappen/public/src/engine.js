// SPDX-FileCopyrightText: 2001-2004 Jens Schulz
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The logic of KWappen 1.1.5 (kwappen.cpp), translated function by function.
// No DOM and no clock: the host calls tick() every 500 ms, as the QTimer did,
// and passes its own rand(). See ../../specs/port-map.md.
//
// In the original, part of the game happens while the window is painted:
// paint() is that part of paintEvent(), and repaint() is a nested call to it.

export const ROWS = 12;
export const COLUMNS = 4;

// status, the "working level" of the original
export const SELECT = 0; // pick a stone
export const PLACE = 1; // pick a column for it
export const CHOOSING = -1; // new game, the computer has not chosen a column yet
export const NEXT = -2; // next turn, the same
export const ENTER_NAME = 12; // won, waiting for the name of a record

export const LEFT = 1;
export const RIGHT = 2;

/** Suit of a stone, 0..3: what "same card colour" compares. */
export const suit = (stone) => stone % 4;

/**
 * @param {object} options
 * @param {() => number} options.rand non-negative integers, as C's rand()
 * @param {boolean} [options.autoShrinkDelay] show the move before removing
 * @param {(seconds: number) => number} [options.testHighscore] place of a time, or -1
 * @param {(event: {type: string, seconds?: number, position?: number}) => void} [options.onEvent]
 */
export function createGame({ rand, autoShrinkDelay = true, testHighscore = () => -1, onEvent = () => {} }) {
  // turm[12][4] followed by turmcpy[12][4], in one block as in the C++ object:
  // a column can grow past row 11 and write into the copy.
  const cells = new Int8Array(2 * ROWS * COLUMNS);
  const COPY = ROWS * COLUMNS;
  const turm = (row, column) => cells[row * COLUMNS + column];
  const setTurm = (row, column, value) => { cells[row * COLUMNS + column] = value; };
  const turmcpy = (row, column) => cells[COPY + row * COLUMNS + column];
  const setTurmcpy = (row, column, value) => { cells[COPY + row * COLUMNS + column] = value; };

  const s = {
    start: 0, status: CHOOSING, seconds: 0, found: 0, swap: 0, reverseColumn: 0, textFlag: 1,
    autoShrinkDelay, timerActive: true, swapEnabled: true, background: 1,
    stein1: 0, steinx: 0, steiny: 0, stein1old: 0, stein2old: 0, spalte1: 0,
    ownRow: 0, ownCol: 0, ownColor: 0, compRow: 0, compCol: 0, compColor: 0,
    stuck: false, // the original would loop for ever here
  };

  const randomColor = () => (rand() % 16) + 1;
  const randomColumn = () => rand() % 4;

  function startTurm() {
    s.swap = 0;
    s.swapEnabled = true;
    do {
      cells.fill(0, 0, COPY);
      for (let column = 0; column < 4; column++) turmFarbe(column);
      s.found = 0;
      vierShrink(); // only its flag is used: no row of one suit at the start
    } while (s.found);
    s.stein1 = randomColor();
    s.seconds = 0;
    s.timerActive = true;
  }

  function turmFarbe(column) {
    setTurm(0, column, randomColor());
    for (let i = 1; i <= 5; i++) {
      let stone = randomColor();
      while (stone === turm(i - 1, column)) stone = randomColor();
      setTurm(i, column, stone);
    }
  }

  // Move the selected stone on top of column steiny.
  function drawTurmset() {
    const stone = turm(s.stein1old, s.stein2old);
    setTurm(s.stein1old, s.stein2old, -1);
    let j = 0;
    for (let i = 0; i <= 11; i++) {
      if (turm(i, s.stein2old) !== -1) {
        setTurm(j, s.stein2old, turm(i, s.stein2old));
        j++;
      }
    }
    let i = 0;
    while (turm(i, s.steiny) > 0) i++;
    setTurm(i, s.steiny, stone);
    s.ownRow = i;
    s.ownCol = s.steiny;
    s.ownColor = stone;
  }

  function setComputer() {
    let i = 0;
    while (turm(i, s.spalte1) > 0) i++;
    setTurm(i, s.spalte1, s.stein1);
    s.compRow = i;
    s.compCol = s.spalte1;
    s.compColor = s.stein1;
    s.stein1 = 0;
  }

  // Rows of four stones of one suit. Stops at the first row with a gap.
  function vierShrink() {
    for (let row = 0; row <= 11; row++) {
      if (!(turm(row, 0) > 0 && turm(row, 1) > 0 && turm(row, 2) > 0 && turm(row, 3) > 0)) return;
      const first = suit(turm(row, 1));
      if (suit(turm(row, 0)) === first && suit(turm(row, 2)) === first && suit(turm(row, 3)) === first) {
        for (let column = 0; column < 4; column++) setTurmcpy(row, column, -1);
        s.found = 1;
      }
    }
  }

  // Equal stones on top of each other.
  function columnShrink() {
    for (let column = 0; column <= 3; column++) {
      for (let row = 0; row <= 10; row++) {
        if (!(turm(row, column) > 0)) break;
        if (turm(row, column) === turm(row + 1, column)) {
          setTurmcpy(row, column, -1);
          setTurmcpy(row + 1, column, -1);
          s.found = 1;
        }
      }
    }
  }

  function turmCopy() {
    cells.copyWithin(COPY, 0, COPY);
  }

  // Original quirk, kept: the rows above the last one written are not
  // cleared, so a very tall column can leave a copy of a stone up there.
  function turmShrinking() {
    for (let column = 0; column <= 3; column++) {
      let j = 0;
      for (let row = 0; row <= 11; row++) {
        if (turmcpy(row, column) !== -1) {
          setTurm(j, column, turmcpy(row, column));
          j++;
        }
      }
    }
  }

  function turmReduce() {
    do {
      s.found = 0;
      const before = cells.slice(0, COPY);
      turmCopy();
      vierShrink();
      columnShrink(); // both look at the same picture of the columns
      turmShrinking();
      // Above row 11 nothing is moved: two equal stones there are found again
      // and again and the original never comes back. Only that case leaves
      // the columns as they were, so only there the port goes on.
      if (s.found && before.every((v, i) => v === cells[i])) {
        s.stuck = true;
        break;
      }
    } while (s.found);
    s.status = 7;
    paint();
  }

  // Turn a column upside down (rows 0..10, gaps closed).
  function turmReverse(column) {
    let j = 0;
    for (let i = 0; i <= 10; i++) setTurmcpy(10 - i, column, turm(i, column));
    for (let i = 0; i <= 10; i++) {
      if (turmcpy(i, column) > 0) {
        setTurm(j, column, turmcpy(i, column));
        j++;
      }
    }
  }

  /** Stones seen in a column: up to the first empty place. */
  function height(column) {
    let j = 0;
    while (j <= 11 && turm(j, column) > 0) j++;
    return j;
  }

  function endeCheck() {
    let winOrLose = 0;
    for (let column = 0; column <= 3; column++) {
      if (height(column) > 9) {
        winOrLose = -1;
        s.status = 8;
        break;
      }
    }
    if (winOrLose === 0 && turm(1, 0) === 0 && turm(1, 1) === 0 && turm(1, 2) === 0 && turm(1, 3) === 0) {
      winOrLose = 1;
      s.status = 9;
    }
    if (winOrLose === 0) {
      s.stein1 = randomColor();
      s.status = NEXT;
    }
    paint();
  }

  /** Exactly three stones of one suit in a row: the green mark. */
  function threeLight(row) {
    const count = [0, 0, 0, 0];
    for (let column = 0; column < 4; column++) {
      if (turm(row, column) > 0) count[suit(turm(row, column))]++;
    }
    return count.includes(3);
  }

  function paint() {
    if (s.start === 0) {
      s.start = 1;
      s.textFlag = 1;
      startTurm();
    }
    // Original quirk, kept: changing the background also puts the turn back
    // to "pick a stone", whatever was going on (see specs/port-map.md).
    if (s.start === 2 || s.start === 3) {
      s.background = s.start - 1;
      s.status = SELECT;
      s.start = 1;
    }
    if (s.status === CHOOSING) {
      s.spalte1 = randomColumn();
      s.status = SELECT;
    }
    if (s.status === NEXT) {
      s.spalte1 = randomColumn();
      s.textFlag = 1;
      s.status = SELECT;
    }
    switch (s.status) {
      case 2: // own stone, then the computer's
      case 3: { // reversed column, then the computer's
        const moved = s.status === 2;
        if (moved) drawTurmset();
        else turmReverse(s.reverseColumn);
        setComputer();
        if (moved) s.textFlag = 0;
        if (!s.autoShrinkDelay) turmReduce();
        else {
          s.status = moved ? 4 : 5;
          paint();
        }
        break;
      }
      case 6:
        turmReduce();
        break;
      case 7:
        s.swap = 0;
        s.swapEnabled = true;
        endeCheck();
        break;
      case 8:
        s.status = 10;
        break;
      case 9:
        s.status = 11;
        break;
      case 10:
        s.timerActive = false;
        s.status = CHOOSING;
        onEvent({ type: 'lost' });
        startTurm();
        break;
      case 11: {
        s.timerActive = false;
        s.seconds--;
        const seconds = Math.trunc(s.seconds / 2);
        const position = testHighscore(seconds);
        if (position !== -1) {
          s.status = ENTER_NAME;
          onEvent({ type: 'record', seconds, position });
        } else {
          s.status = CHOOSING;
          onEvent({ type: 'won', seconds });
          startTurm();
        }
        break;
      }
    }
  }

  // The window of the original is 640x680; a column is 79 pixels wide every
  // 110, a stone 59 high, and row 0 is at the bottom.
  function mousePress(x, y, button = LEFT) {
    s.steinx = 0;
    s.steiny = 0;
    if (x >= 20 && x <= 639 && y >= 10 && y <= 639) {
      if (x <= 100) s.steiny = 0;
      else if (x >= 130 && x <= 210) s.steiny = 1;
      else if (x >= 240 && x <= 320) s.steiny = 2;
      else if (x >= 350 && x <= 430) s.steiny = 3;
      else {
        s.steinx = s.stein1old;
        s.steiny = s.stein2old;
        return;
      }
      if (s.status === PLACE) {
        s.status = button === RIGHT ? SELECT : 2;
        paint();
        return;
      }
      s.steinx = Math.trunc((639 - y) / 59);
      if (turm(s.steinx, s.steiny) === 0) return;
      if (s.status === SELECT) {
        s.status = PLACE;
        s.stein1old = s.steinx;
        s.stein2old = s.steiny;
      }
    }
    paint();
  }

  function rotate(column) {
    if (s.status <= PLACE) {
      s.reverseColumn = column;
      s.status = 3;
      paint();
    }
  }

  return {
    state: s,
    cells,
    turm,
    height,
    threeLight,
    paint,
    mousePress,
    rotate,
    /** A click in the middle of a place of a column. */
    click(column, row, button = LEFT) {
      mousePress(59 + column * 110, 610 - row * 59, button);
    },
    /** Keys 1-4 of the original: rotate, then repaint. */
    key(column) {
      rotate(column);
      paint();
    },
    swapStone() {
      if (s.status <= 2 && s.swap === 0) {
        const old = s.stein1;
        s.stein1 = randomColor();
        while (s.stein1 === old) s.stein1 = randomColor();
        s.swap = 1;
        s.swapEnabled = false;
        paint();
      }
    },
    /** The QTimer: 500 ms, two ticks to a second. */
    tick() {
      if (!s.timerActive) return;
      s.seconds++;
      if (s.status === 4 || s.status === 5) s.status = 6;
      paint();
    },
    newGame() {
      startTurm();
      s.status = CHOOSING;
    },
    /** After a record: the name has been typed. */
    nextGame() {
      s.status = CHOOSING;
      startTurm();
      paint();
    },
    /** Options, "Background 1" and "Background 2" (F1, F2). */
    setBackground(number) {
      s.start = number + 1;
      paint();
    },
    toggleAutoShrink() {
      s.autoShrinkDelay = !s.autoShrinkDelay;
    },
  };
}
