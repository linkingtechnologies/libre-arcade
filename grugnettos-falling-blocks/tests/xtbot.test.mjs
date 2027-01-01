// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { NetrisLoop } from "../public/src/loop.js";
import { chooseXtbotMove } from "../public/src/players.js";
import { xtbotPlacement } from "../public/src/xtbot.js";
import { fakeClock } from "./replay.mjs";
import { compareXtbot } from "./xtbot_replay.mjs";

test("rates and chooses as xtbot's own code does", () => {
  const saved = JSON.parse(readFileSync(new URL("./fixtures/xtbot.json", import.meta.url)));
  const { boards, ratings, moves, differences } = compareXtbot(saved);
  assert.deepEqual(differences.slice(0, 5), []);
  assert.deepEqual({ boards, ratings, moves }, { boards: 200, ratings: 4503, moves: 2100 });
});

test("a cell above the pit has no placement, as xtbot's sticksout", () => {
  assert.equal(xtbotPlacement([[-1, 0], [0, 0], [1, 0], [2, 0]]), null);
});

test("plays the game: every command accepted, pieces land where chosen", () => {
  const clock = fakeClock();
  const loop = new NetrisLoop({ seed: 5, scheduler: clock, player: "xtbot" });
  const { game } = loop;
  const command = loop.command.bind(loop);
  let refused = 0;
  loop.command = (name) => {
    const y = game.curY;
    const done = command(name);
    if (!done && !(name === "Drop" && y === game.curY)) refused++;
    return done;
  };
  loop.toggleRobot();
  let serial = -1;
  let chosen = null;
  let checked = 0;
  while (!game.gameOver && game.pieceSerial <= 400) {
    const next = chooseXtbotMove(game);
    if (serial !== game.pieceSerial && next) {
      // The piece before has settled: its cells are filled unless a row went.
      if (chosen && game.linesCleared === chosen.lines) {
        for (const [row, col] of chosen.cells) assert.ok(game.board.getRaw(row, col) > 0);
        checked++;
      }
      serial = game.pieceSerial;
      chosen = { cells: next.cells, lines: game.linesCleared };
    }
    clock.advance(game.speed);
  }
  assert.equal(refused, 0);
  assert.equal(game.gameOver, false);
  assert.ok(game.linesCleared > 130, String(game.linesCleared));
  assert.ok(checked > 100, String(checked));
});
