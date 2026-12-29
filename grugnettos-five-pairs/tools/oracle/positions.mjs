// SPDX-License-Identifier: GPL-3.0-or-later
//
// Deterministic test positions, shared by the oracle comparison and the tests.
// Half are dense random fights (captures and threats), half are positions
// from games between low levels of the computer.

export function positions({ count, from, levels, Game, createRnd, xyLoc, selectMove, locName }) {
  const queries = [];
  for (let n = from; queries.length < count; n++) {
    const rnd = createRnd(77000 + n);
    const game = new Game();
    const length = 1 + (rnd.int32() % 60);
    const size = 5 + (rnd.int32() % 15);
    const origin = rnd.int32() % (20 - size);
    const fromGame = n % 2 === 1;
    while (game.moves.length < length && game.winner === null) {
      let loc;
      if (fromGame && rnd.int32() % 8) loc = selectMove(game, 1 + (rnd.int32() % 2), rnd);
      else {
        // Random legal point, preferably inside a small square.
        for (let tries = 0; ; tries++) {
          const span = tries < 200 ? size : 19;
          const base = tries < 200 ? origin : 0;
          loc = xyLoc(base + (rnd.int32() % span), base + (rnd.int32() % span));
          if (game.isLegal(loc)) break;
          if (game.turn === 0 && game.player === 0) loc = xyLoc(9, 9);
          if (game.isLegal(loc)) break;
        }
      }
      if (loc === null || !game.isLegal(loc)) break;
      game.move(loc);
    }
    if (game.winner !== null) game.undo();
    queries.push({ seed: n + 1, level: levels[queries.length % levels.length], moves: game.moves.map(locName).join(",") });
  }
  return queries;
}

/** One line in the format of harness.c, computed by the port. */
export function answer({ seed, level, moves }, { Game, createRnd, selectMove, locName, xyLoc }) {
  const game = new Game();
  for (const name of moves ? moves.split(",") : []) {
    const x = "abcdefghjklmnopqrst".indexOf(name[0]);
    game.move(xyLoc(x, Number(name.slice(1)) - 1));
  }
  let board = "";
  for (let y = 0; y < 19; y++) {
    for (let x = 0; x < 19; x++) {
      const v = game.grid[xyLoc(x, y)];
      board += v <= 1 ? "." : String(v);
    }
  }
  const rnd = createRnd(seed);
  const move = level > 0 ? selectMove(game, level, rnd) : null;
  return `${board} ${game.captures[0]} ${game.captures[1]} ${game.winner === null ? 0 : 1} ${move === null ? "-" : locName(move)} ${rnd.int32()}`;
}
