// SPDX-License-Identifier: GPL-3.0-or-later
//
// The moves a robot can really make in this game, tried with the engine's own
// collision test: any sequence of Rotate, Left and Right at the height where the
// piece is now, then Drop. There are no wall kicks, so a blocked rotation stays
// blocked. Moves that slide under an overhang after the drop are not looked for.

import { NetrisBoard, shapeCells } from "./engine.js";

// The board without the piece that is falling (its cells are negative).
export function settledBoard(board) {
  const settled = new NetrisBoard(board.width, board.height, board.visible);
  for (let i = 0; i < board.cells.length; ++i) if (board.cells[i] > 0) settled.cells[i] = board.cells[i];
  return settled;
}

// Every different place the piece can be dropped to from (y, x), each with the
// shortest list of commands that puts it there. The order is always the same:
// fewer commands first, then Rotate before Left before Right.
export function legalMoves(board, shape, y, x) {
  const settled = settledBoard(board);
  // After junk from an opponent the falling piece can be stored as settled.
  settled.eraseShape(shape, y, x);
  const queue = [{ shape, x, commands: [] }];
  const seen = new Map([[shape, new Set([x])]]);
  const places = new Set();
  const moves = [];
  for (let i = 0; i < queue.length; ++i) {
    const node = queue[i];
    let row = y;
    while (settled.shapeFits(node.shape, row - 1, node.x)) --row;
    const cells = shapeCells(node.shape, row, node.x);
    const place = cells.map(([r, c]) => r * board.width + c).sort((a, b) => a - b).join();
    if (!places.has(place)) {
      places.add(place);
      moves.push({ cells, commands: [...node.commands, "Drop"] });
    }
    for (const [command, nextShape, nextX] of [
      ["Rotate", node.shape.rotateTo, node.x],
      ["Left", node.shape, node.x - 1],
      ["Right", node.shape, node.x + 1],
    ]) {
      if (!seen.has(nextShape)) seen.set(nextShape, new Set());
      if (seen.get(nextShape).has(nextX) || !settled.shapeFits(nextShape, y, nextX)) continue;
      seen.get(nextShape).add(nextX);
      queue.push({ shape: nextShape, x: nextX, commands: [...node.commands, command] });
    }
  }
  return moves;
}

// The falling piece's legal moves and the board they would be played on, as rows
// of 0 and 1 counted from the floor: the visible board, or more if something
// reaches above it.
export function position(game) {
  const { board } = game;
  const moves = legalMoves(board, game.curShape, game.curY, game.curX);
  const settled = settledBoard(board);
  settled.eraseShape(game.curShape, game.curY, game.curX);
  let height = board.visible;
  for (let row = board.height - 1; row >= height; --row) {
    for (let x = 0; x < board.width; ++x) if (settled.getRaw(row, x) > 0) { height = row + 1; break; }
  }
  for (const move of moves) for (const [row] of move.cells) height = Math.max(height, row + 1);
  const grid = Array.from({ length: height }, (_, row) =>
    Array.from({ length: board.width }, (__, x) => (settled.getRaw(row, x) > 0 ? 1 : 0)));
  return { moves, grid };
}
