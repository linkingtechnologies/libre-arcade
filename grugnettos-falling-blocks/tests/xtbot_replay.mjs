// SPDX-License-Identifier: GPL-3.0-or-later
//
// Asks the port what the oracle asked xtbot, and counts the answers that differ.
// Used by the test (saved answers) and by oracle/xtbot.mjs (fresh ones).

import {
  XTBOT_ROTATIONS, XTBOT_SHAPES, xtbotEval, xtbotPlacement, xtbotRate,
} from "../public/src/xtbot.js";

const toPit = (rows) => rows.map((row) => [...row].map((c) => (c === "#" ? 1 : 0)));

const cellsOf = (piece, rot, x, y) => {
  const shape = XTBOT_SHAPES[piece][rot];
  return [0, 1, 2, 3].map((i) => [y - shape[2 * i + 1], x + shape[2 * i]]);
};

// decide()'s own search: every column and rotation, dropped from row 3.
function candidates(pit, piece) {
  const fits = (rot, x, y) => cellsOf(piece, rot, x, y)
    .every(([row, col]) => col >= 0 && col <= 9 && row <= 19 && (row < 0 || !pit[row][col]));
  const found = [];
  for (let x = -3; x <= 6; ++x) {
    for (let rot = 0; rot < XTBOT_ROTATIONS[piece]; ++rot) {
      let y = 3;
      if (!fits(rot, x, y)) continue;
      while (fits(rot, x, y + 1)) y++;
      const cells = cellsOf(piece, rot, x, y);
      if (cells.some(([row]) => row < 0)) continue;
      const rated = pit.map((row) => row.slice());
      for (const [row, col] of cells) rated[row][col] = 1;
      found.push({ x, rot, y, cells, value: xtbotEval(rated, y) });
    }
  }
  return found;
}

const best = (found) => {
  const top = Math.max(...found.map((c) => c.value));
  return found.filter((c) => c.value === top);
};

export function compareXtbot({ boards, games }) {
  const result = { boards: 0, ratings: 0, moves: 0, differences: [] };
  const differ = (what) => result.differences.push(what);

  boards.forEach((board, number) => {
    result.boards++;
    const pit = toPit(board.pit);
    const mine = candidates(pit, board.piece);
    const text = (c) => [c.x, c.rot, c.y, c.value].join();
    if (mine.map(text).join(";") !== board.candidates.map((c) => c.join()).join(";")) {
      differ(`board ${number}: candidates`);
    }
    result.ratings += board.candidates.length;
    // The way the game reaches a rating: from cells counted from the floor.
    const grid = Array.from({ length: 20 }, (_, row) => pit[19 - row]);
    for (const c of mine) {
      const rate = xtbotRate(grid, c.cells.map(([row, col]) => [19 - row, col]));
      const same = xtbotPlacement(c.cells);
      if (!rate || rate.value !== c.value || same.x !== c.x || same.y !== c.y || same.rot !== c.rot) {
        differ(`board ${number}: placement ${text(c)}`);
      }
    }
    const picks = mine.length ? best(mine).map((c) => [c.x, c.rot, c.y].join()) : ["-1,-1,-1"];
    if (picks.join(";") !== board.picks.map((p) => p.join()).join(";")) differ(`board ${number}: picks`);
  });

  games.forEach((game, number) => {
    const pit = Array.from({ length: 20 }, () => new Array(10).fill(0));
    for (const [index, [piece, x, rot, y]] of game.entries()) {
      const found = candidates(pit, piece);
      const move = found.length ? best(found)[0] : null;
      result.moves++;
      if (!move || move.x !== x || move.rot !== rot || move.y !== y) {
        differ(`game ${number}, piece ${index}`);
        break;
      }
      for (const [row, col] of move.cells) pit[row][col] = 1;
      for (let row = 0; row < 20; ++row) {
        if (pit[row].every(Boolean)) {
          pit.splice(row, 1);
          pit.unshift(new Array(10).fill(0));
        }
      }
    }
  });
  return result;
}
