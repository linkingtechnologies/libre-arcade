// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds the original's board.c, shapes.c, random generator and StartNewPiece
// with junk_oracle.c and compares the board with the port's after junk from an
// opponent has arrived.
//
//   node tests/oracle/junk.mjs            compare many games
//   node tests/oracle/junk.mjs --write    rewrite the test fixtures instead
//
// Needs gcc (on Windows: gcc inside WSL).

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { apply, show } from "../junk_cases.mjs";
import { NetrisGame } from "../../public/src/engine.js";
import { chooseMove, WEIGHTS } from "../../public/src/players.js";
import { buildAndRun } from "./gcc.mjs";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const source = (name) => readFileSync(at(`../../reference/netris/${name}`), "utf8").replaceAll("\r", "");
const cut = (name, from, to) => {
  const text = source(name);
  return text.slice(text.indexOf(from), text.indexOf(to));
};

const LETTER = { Rotate: "R", Left: "L", Right: "r", Drop: "D" };
const write = process.argv.includes("--write");

function generator(number) {
  let state = number * 977 + 1;
  return (n) => { state = (state * 48271) % 2147483647; return state % n; };
}

// One game: mostly Dellacherie's moves, so that rows get completed, sometimes
// random keys, and junk at any moment.
function play(seed) {
  const random = generator(seed);
  const game = new NetrisGame({ seed });
  const commands = [];
  const states = [];
  const send = (command) => {
    commands.push(command);
    if (command === "?") states.push(show(game));
    else apply(game, command);
  };
  const maybeJunk = () => {
    if (random(40)) return;
    send(`J ${[1, 2, 4][random(3)]}`);
    send("?");
  };
  while (!game.gameOver && game.pieceSerial <= 300) {
    const serial = game.pieceSerial;
    const plan = random(10) < 8
      ? (chooseMove(game, WEIGHTS.dellacherie)?.commands ?? ["Drop"]).map((name) => LETTER[name])
      : Array.from({ length: random(8) }, () => "RLrAD"[random(5)]);
    for (const command of plan) {
      maybeJunk();
      send(command);
    }
    while (!game.gameOver && game.pieceSerial === serial) {
      maybeJunk();
      send("A");
    }
    send("?");
  }
  return { seed, commands, states };
}

const games = Array.from({ length: write ? 4 : 300 }, (_, i) => play(i + 1));

// Added to board.c: its board is private.
const peek = `
#include <string.h>
int board_at(int scr, int y, int x) { return board[scr][y][x]; }
void CleanBoard(int scr)
{
	memset(board, 0, sizeof(board));
	memset(falling, 0, sizeof(falling));
}
`;
const util = source("util.c");

const output = buildAndRun({
  copy: [at("../../reference/netris/shapes.c"), at("../../reference/netris/netris.h"),
    at("./proto.h"), at("./curses.h"), at("./junk_oracle.c")],
  write: {
    "config.h": "",
    "board.c": source("board.c") + peek,
    "rng.c": `#include "netris.h"\nstatic int myRandSeed = 1;\n${util.slice(util.indexOf("ExtFunc void SRandom"), util.indexOf("ExtFunc int MyRead"))}`,
    "start.c": `#include "netris.h"\n${cut("game.c", "ExtFunc int StartNewPiece", "ExtFunc void OneGame")}`,
  },
  build: ["-std=gnu89", "-w", "-I.", "junk_oracle.c", "board.c", "shapes.c", "rng.c", "start.c"],
  input: games.map(({ seed, commands }) => `G ${seed}\n${commands.join("\n")}\n`).join(""),
}).split("\n");

let line = 0;
let states = 0;
let differences = 0;
let junk = 0;
for (const game of games) {
  junk += game.commands.filter((command) => command[0] === "J").length;
  for (const state of game.states) {
    states++;
    if (output[line++] !== state) differences++;
  }
}
if (write) {
  const text = JSON.stringify({ games });
  writeFileSync(at("../fixtures/junk.json"), `${text}\n`);
}
console.log(`${games.length} games, ${junk} junk arrivals, ${states} boards, ${differences} differences`);
if (differences) process.exitCode = 1;
