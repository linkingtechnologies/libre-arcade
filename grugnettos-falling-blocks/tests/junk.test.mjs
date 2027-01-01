// SPDX-License-Identifier: GPL-3.0-or-later

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { apply, show } from "./junk_cases.mjs";
import { junkFor, NetrisGame } from "../public/src/engine.js";
import { legalMoves } from "../public/src/moves.js";

test("2, 3 and 4 rows at once send 1, 2 and 4 rows of junk", () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(junkFor), [0, 0, 1, 2, 4]);
});

test("junk arrives on the board as in the original", () => {
  const { games } = JSON.parse(readFileSync(new URL("fixtures/junk.json", import.meta.url), "utf8"));
  for (const { seed, commands, states } of games) {
    const game = new NetrisGame({ seed });
    const seen = [];
    for (const command of commands) {
      if (command === "?") seen.push(show(game));
      else apply(game, command);
    }
    assert.deepEqual(seen, states, `game ${seed}`);
  }
});

test("the falling piece goes up with the junk and is not taken for the stack", () => {
  const game = new NetrisGame({ seed: 1 });
  const before = legalMoves(game.board, game.curShape, game.curY, game.curX).length;
  const row = game.curY;
  game.addJunk(2, 0);
  assert.equal(game.curY, row + 2);
  assert.equal(game.board.getRaw(0, 0), 0);
  assert.ok(game.board.getRaw(0, 1) > 0 && game.board.getRaw(1, 9) > 0);
  assert.equal(legalMoves(game.board, game.curShape, game.curY, game.curX).length, before);
});
