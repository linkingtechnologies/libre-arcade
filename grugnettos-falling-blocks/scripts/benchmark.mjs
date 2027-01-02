// SPDX-License-Identifier: GPL-3.0-or-later
//
// Compares the autopilot's players without a page, on the same piece sequences:
//
//     node scripts/benchmark.mjs [games] [pieces per game]
//
// Each game runs the real NetrisLoop on a clock that only moves when told to, so
// the falls, the robot's commands and the end of the game are the game's own.
//
// Netris's own generator repeats itself after 150 pieces at most, so a long game
// sees the same pieces over and over. Every comparison is therefore made twice: with
// the game's pieces, and with an even generator that exists only in these
// scripts. For the players against each other see tournament.mjs.

import { NetrisGame, NetrisRandom } from "../public/src/engine.js";
import { NetrisLoop } from "../public/src/loop.js";
import { legalMoves } from "../public/src/moves.js";
import { PLAYERS } from "../public/src/players.js";
import { fakeClock } from "../tests/replay.mjs";
import { evenRandom } from "./even.mjs";

const GAMES = Number(process.argv[2] ?? 20);
const CAP = Number(process.argv[3] ?? 5000);

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];

function play(player, seed, even) {
  const clock = fakeClock();
  const loop = new NetrisLoop({ seed, scheduler: clock, player });
  // The first piece is already out; the ones after it come from the new source.
  if (even) loop.game.rng = evenRandom(seed);
  const command = loop.command.bind(loop);
  let refused = 0;
  loop.command = (name) => {
    const y = loop.game.curY;
    const done = command(name);
    if (!done && !(name === "Drop" && y === loop.game.curY)) refused++;
    return done;
  };
  const create = loop.createRobot.bind(loop);
  let thinking = 0;
  loop.createRobot = () => {
    const robot = create();
    const timeStamp = robot.timeStamp.bind(robot);
    return Object.assign(robot, {
      timeStamp(seconds) {
        const start = performance.now();
        const answer = timeStamp(seconds);
        thinking += performance.now() - start;
        return answer;
      },
    });
  };
  loop.toggleRobot();
  const { game } = loop;
  while (!game.gameOver && game.pieceSerial <= CAP) clock.advance(game.speed);
  return {
    lines: game.linesCleared,
    pieces: game.pieceSerial - 1,
    lost: game.gameOver,
    refused,
    minutes: clock.now() / 6e7,
    // All the time spent answering, per piece.
    msPerPiece: thinking / game.pieceSerial,
  };
}

console.log(`Netris board 10x20, ${GAMES} games (seeds 1-${GAMES}), at most ${CAP} pieces each`);
console.log("Netris keeps no score.");
for (const even of [false, true]) {
  console.log(`\n${even ? "Even pieces (benchmark only)" : "Netris's own pieces"}:`);
  for (const player of Object.keys(PLAYERS)) {
    const games = Array.from({ length: GAMES }, (_, i) => play(player, i + 1, even));
    const column = (name) => games.map((g) => g[name]);
    console.log(player, JSON.stringify({
      lost: games.filter((g) => g.lost).length,
      linesMean: Math.round(mean(column("lines"))),
      linesMedian: median(column("lines")),
      linesMin: Math.min(...column("lines")),
      piecesMean: Math.round(mean(column("pieces"))),
      piecesMedian: median(column("pieces")),
      refusedMoves: column("refused").reduce((a, b) => a + b, 0),
      msPerPiece: Number(mean(column("msPerPiece")).toFixed(3)),
      gameMinutesMean: Number(mean(column("minutes")).toFixed(1)),
    }));
  }
}

// The original's generator is small: after how many pieces does it repeat?
const rng = new NetrisRandom(1);
const first = rng.seed;
let period = 0;
do { rng.next(0, 32767); period++; } while (rng.seed !== first && period < 100000);
console.log(`\nPiece sequence of seed 1 repeats every ${period} pieces.`);
// legalMoves is what every linear player chooses from.
console.log(`Legal moves for the first piece of seed 1: ${(() => { const g = new NetrisGame({ seed: 1 }); return legalMoves(g.board, g.curShape, g.curY, g.curX).length; })()}`);
