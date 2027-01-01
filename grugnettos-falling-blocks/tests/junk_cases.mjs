// SPDX-License-Identifier: GPL-3.0-or-later
//
// Commands played on the port's engine, with junk from an opponent, and the
// board printed the way tests/oracle/junk_oracle.c prints the original's.
//
// Commands: "R" rotate, "L" left, "r" right, "D" drop, "A" one fall step,
// "J <n>" n rows of junk arrive, "?" print the board.

export function apply(game, command) {
  if (game.gameOver) return;
  if (command === "R") game.rotatePiece();
  else if (command === "L") game.movePiece(0, -1);
  else if (command === "r") game.movePiece(0, 1);
  else if (command === "D") game.dropPiece();
  else if (command === "A") game.tick();
  else if (command[0] === "J") game.addJunk(Number(command.slice(2)));
}

// "row column lines over", then every row from the floor up: "." is empty, a
// letter is a colour, in capitals while it belongs to the falling piece.
export function show(game) {
  const { board } = game;
  const rows = Array.from({ length: board.height }, (_, y) =>
    Array.from({ length: board.width }, (__, x) => {
      const value = board.getRaw(y, x);
      if (!value) return ".";
      return value > 0 ? String.fromCharCode(96 + value) : String.fromCharCode(64 - value);
    }).join(""));
  while (rows.length && /^\.+$/.test(rows.at(-1))) rows.pop();
  return [game.curY, game.curX, game.linesCleared, game.gameOver ? 1 : 0, ...rows].join(" ");
}
