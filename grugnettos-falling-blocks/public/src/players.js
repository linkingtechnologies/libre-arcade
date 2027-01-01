// SPDX-License-Identifier: GPL-3.0-or-later
//
// The players the autopilot can use, oldest first. "sr" is the original sample
// robot (robot.js). The others never played Netris: they are ports of the
// computer players of other games and of published ways of rating a board (the
// modules in ai/ and xtbot.js), applied to the legal moves of the falling piece.

import { chooseCustomMove } from "./ai/custom.js";
import { chooseEltetrisMove } from "./ai/eltetris.js";
import { chooseKsirtetMove } from "./ai/ksirtet.js";
import { chooseLtrisMove } from "./ai/ltris.js";
import { chooseNullpominoMove } from "./ai/nullpomino.js";
import { chooseTetrisaiMove } from "./ai/tetrisai.js";
import { XlockRobot } from "./ai/xlock.js";
import { shapeCells } from "./engine.js";
import { placementFeatures } from "./features.js";
import { position } from "./moves.js";
import { NetrisRobot } from "./robot.js";
import { xtbotRate } from "./xtbot.js";

export const WEIGHTS = {
  // Pierre Dellacherie, 2003: six features, weights tuned by hand.
  dellacherie: Object.freeze({
    landingHeight: -1, erodedCells: 1, rowTransitions: -1, columnTransitions: -1,
    holes: -4, cumulativeWells: -1, holeDepth: 0, rowsWithHoles: 0,
  }),
  // BCTS, Thiery and Scherrer, 2009: weights found by the cross-entropy method.
  bcts: Object.freeze({
    landingHeight: -12.63, erodedCells: 6.60, rowTransitions: -9.22, columnTransitions: -19.77,
    holes: -13.08, cumulativeWells: -10.49, holeDepth: -1.61, rowsWithHoles: -24.04,
  }),
};

export function score(features, weights) {
  let total = 0;
  for (const name in weights) total += weights[name] * features[name];
  return total;
}

// The best rated legal move for the falling piece, or null if it has none.
// Among equal ratings the first of legalMoves() wins, so a game can be replayed.
export function chooseMove(game, weights, { moves, grid } = position(game)) {
  let best = null;
  for (const move of moves) {
    const value = score(placementFeatures(grid, move.cells).features, weights);
    if (!best || value > best.value) best = { ...move, value };
  }
  return best;
}

// xtbot's choice among the legal moves, or null if all of them stick out of the
// top. xtbot picks at random among equal ratings, seeded with the time and its
// process number; here a fixed scramble of the piece number picks, so that a
// game can be replayed.
export function chooseXtbotMove(game, { moves, grid } = position(game)) {
  let best = [];
  for (const move of moves) {
    const rate = xtbotRate(grid, move.cells);
    if (!rate) continue;
    if (best.length && rate.value < best[0].value) continue;
    if (best.length && rate.value > best[0].value) best = [];
    best.push({ ...move, ...rate });
  }
  if (!best.length) return null;
  best.sort((a, b) => a.x - b.x || a.rot - b.rot); // decide()'s order
  return best[(Math.imul(game.pieceSerial, 0x9e3779b1) >>> 16) % best.length];
}

// Answers timeStamp() like NetrisRobot: one command at a time, or null.
export class MoveRobot {
  constructor(game, choose, { boardHeight = 20 } = {}) {
    this.game = game;
    this.choose = choose;
    this.boardHeight = boardHeight;
    this.pieceSerial = -1;
    this.commands = [];
    this.expected = null; // where the piece should be if nobody else moved it
  }

  timeStamp() {
    const { game } = this;
    const { expected } = this;
    if (this.pieceSerial !== game.pieceSerial || expected.shape !== game.curShape || expected.x !== game.curX) {
      // It plans on what sr.c sees: nothing until the whole piece is on the
      // board. A turn that sticks out again does not stop the plan.
      if (shapeCells(game.curShape, game.curY, game.curX).some(([row]) => row >= this.boardHeight)) return null;
      this.pieceSerial = game.pieceSerial;
      // With no move to choose it lets the piece fall where it is.
      this.commands = this.choose(game)?.commands ?? ["Drop"];
    }
    const command = this.commands.shift() ?? null;
    let { curShape: shape, curX: x } = game;
    if (command === "Rotate") shape = shape.rotateTo;
    else if (command === "Left") x--;
    else if (command === "Right") x++;
    this.expected = { shape, x };
    return command;
  }
}

// A player that rates the moves: choose(game, position) answers with one of
// position.moves, or null.
function mover(label, choose) {
  return {
    label,
    choose,
    create: (game, options) => new MoveRobot(game, (g) => choose(g, position(g)), options),
  };
}

// Custom Tetris draws among equally good moves; here, as for xtbot, a scramble
// of the piece number does, so that a game can be replayed.
function chooseCustom(game, at) {
  let draws = 0;
  return chooseCustomMove(at, game, () => (Math.imul(game.pieceSerial * 2 + draws++, 0x9e3779b1) >>> 0) / 4294967296);
}

// Four of the programs have "tris" in their names, which the game's menus do not
// show: their authors stand for them there. The credits name both.
const AUTHORS = { ltris: "Speck", eltetris: "El-Ashi", tetrisai: "Lee", custom: "Žára" };

// The year of the program or method a player comes from.
export const year = (name) => PLAYERS[name].label.match(/(\d{4})\)$/)[1];

// The name of a player as the menus and the status line show it.
export const shortName = (name) => AUTHORS[name] ?? PLAYERS[name].label.split(/ \(|, |'s /)[0];

export const PLAYERS = {
  sr: {
    label: "sr, the original sample robot (Weaver, 1996)",
    create: (game, options) => new NetrisRobot(game, options),
  },
  xtbot: mover("xtbot, the robot of xtris (Espel Llima, 1996)", (game, at) => chooseXtbotMove(game, at)),
  xlock: {
    label: "xlockmore's screen saver, which moves at random (1998)",
    create: (game) => new XlockRobot(game),
  },
  ksirtet: mover("KSirtet, of KDE (Hadacek, 2001)", (game, at) => chooseKsirtetMove(at, game)),
  ltris: mover("LTris (Speck, 2001)", (game, at) => chooseLtrisMove(at)),
  dellacherie: mover("Dellacherie (2003)", (game, at) => chooseMove(game, WEIGHTS.dellacherie, at)),
  bcts: mover("BCTS, Thiery and Scherrer (2009)", (game, at) => chooseMove(game, WEIGHTS.bcts, at)),
  nullpomino: mover("NullpoMino's basic AI (NullNoname, 2010)", (game, at) => chooseNullpominoMove(at, game)),
  eltetris: mover("El-Tetris (El-Ashi, 2011)", (game, at) => chooseEltetrisMove(at)),
  tetrisai: mover("tetrisai (Yiyuan Lee, 2013)", (game, at) => chooseTetrisaiMove(at)),
  custom: mover("Custom Tetris (Zara, 2013)", chooseCustom),
};
