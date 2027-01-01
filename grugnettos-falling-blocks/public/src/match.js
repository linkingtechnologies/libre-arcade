// SPDX-License-Identifier: GPL-3.0-or-later
//
// A game for two, with a computer player in place of the person at the other
// end of the network. The rules are those of game.c (Mark H. Weaver,
// 1994-1999): both players get the same seed; clearing two, three or four rows
// at once sends the other one, two or four rows of junk; a pause stops both;
// "f" does nothing; "s" stops and starts watching the other board; the game
// ends when either player cannot place a piece, and the one still standing has
// won. The opponent types at xtbot's pace (pace.js), as fast as the chosen
// speed. No DOM in here.

import { BOARD_VISIBLE, NetrisBoard, NetrisGame, junkFor, shapeCells } from "./engine.js";
import { NetrisLoop } from "./loop.js";
import { position } from "./moves.js";
import { PAUSE, schedule } from "./pace.js";
import { PLAYERS } from "./players.js";
import { NetrisRobot } from "./robot.js";
import { IntervalTimer } from "./timer.js";

// The opponents by strength, as the computer tournament ranked them
// (../../specs/players.md).
export const LEVELS = [
  { name: "Training", players: ["ksirtet"] },
  { name: "Beginner", players: ["custom", "tetrisai", "sr"] },
  { name: "Intermediate", players: ["nullpomino", "xtbot"] },
  { name: "Expert", players: ["dellacherie", "ltris"] },
  { name: "Master", players: ["eltetris", "bcts"] },
];

// How long one step of xtbot's pace lasts, in microseconds: the fall times of
// xtris's levels 4 to 8. Chosen apart from the opponent.
export const SPEEDS = [
  { name: "Very slow", step: 700000 },
  { name: "Slow", step: 500000 },
  { name: "Medium", step: 350000 },
  { name: "Quick", step: 200000 },
  { name: "Lightning", step: 120000 },
];

function copyBoard(board) {
  const copy = new NetrisBoard(board.width, board.height, board.visible);
  copy.cells = [...board.cells];
  return copy;
}

// The whole piece is on the screen and drawn as falling: what sr.c waits for.
function inSight({ board, curShape, curY, curX }) {
  return shapeCells(curShape, curY, curX).every(([row, x]) => row < board.visible && board.getRaw(row, x) < 0);
}

// The piece would not move one row down.
function atRest({ board, curShape, curY, curX }) {
  const settled = copyBoard(board);
  settled.eraseShape(curShape, curY, curX);
  return !settled.shapeFits(curShape, curY - 1, curX);
}

// The visible rows above the pile; xtbot never counts more than 19.
function emptyRows(game) {
  const { grid } = position(game);
  let height = grid.length;
  while (height > 0 && !grid[height - 1].includes(1)) --height;
  return Math.max(0, Math.min(19, game.board.visible - height));
}

// sr gives one command at a time and looks again: run it on a copy of the game
// to have its keys before the first one is typed.
function sampleRobotKeys(game) {
  const copy = Object.assign(Object.create(NetrisGame.prototype), game, { board: copyBoard(game.board) });
  const robot = new NetrisRobot(copy, { boardHeight: BOARD_VISIBLE });
  const moves = { Rotate: () => copy.rotatePiece(), Left: () => copy.movePiece(0, -1), Right: () => copy.movePiece(0, 1) };
  const keys = [];
  while (keys.length < 20) {
    const command = robot.timeStamp(0);
    // After a turn that sticks out of the top, sr waits for the piece to fall.
    if (command === null && !inSight(copy) && copy.movePiece(-1, 0)) continue;
    if (!moves[command]?.()) break;
    keys.push(command);
  }
  return keys;
}

// The player's commands for the falling piece, cut at the drop: what comes
// before it is typed at the opponent's pace, what comes after (NullpoMino
// slides some pieces once they are down) goes with the drop.
function plan(name, game) {
  if (name === "sr") return { keys: sampleRobotKeys(game), after: [] };
  const commands = PLAYERS[name].choose(game, position(game))?.commands ?? ["Drop"];
  const drop = commands.indexOf("Drop");
  return drop < 0 ? { keys: commands, after: [] }
    : { keys: commands.slice(0, drop), after: commands.slice(drop + 1) };
}

export class NetrisMatch {
  // player: a name in PLAYERS. step: microseconds, as in SPEEDS.
  constructor({ seed, scheduler, player, step, onChange = () => {},
    random = () => Math.floor(Math.random() * 2 ** 31) }) {
    this.player = player;
    this.step = step;
    this.random = random;
    this.onChange = onChange;
    this.result = null; // then "won" or "lost"
    this.spied = null; // their board as it was when "s" stopped the watching
    this.queue = []; // what the opponent has still to type
    this.planned = -1; // the piece the queue is for
    this.stepLeft = 0;
    this.you = new NetrisLoop({ seed, scheduler,
      onChange: () => this.changed(), onLines: (lines) => this.sendJunk(this.them, lines) });
    this.them = new NetrisLoop({ seed, scheduler, player,
      onChange: () => this.theirEvent(), onLines: (lines) => this.sendJunk(this.you, lines) });
    this.stepTimer = new IntervalTimer(scheduler, () => this.stepAlarm());
    // xlock moves once for every row its piece falls: it has its pace already.
    if (player === "xlock") this.them.robot = this.them.createRobot();
  }

  // One of the original's keys, as returned by originalKey().
  key(key) {
    if (this.result) return;
    if (key === "f") return; // game.c: only in a game for one
    if (key === "s") {
      this.spied = this.spied ? null : copyBoard(this.them.game.board);
      this.onChange();
    } else if (key === "p") {
      this.them.command("Pause");
      if (this.them.paused) this.stepLeft = this.stepTimer.set(0, 0);
      else if (this.stepLeft) this.stepTimer.set(this.step, this.stepLeft);
      this.you.key(key);
    } else this.you.key(key);
  }

  // game.c NP_giveJunk.
  sendJunk(to, lines) {
    if (lines < 2 || to.game.gameOver) return;
    to.game.addJunk(junkFor(lines));
    to.serveRobot();
  }

  theirEvent() {
    if (!this.result && !this.them.paused) this.pace();
    this.changed();
  }

  // A new piece that has come into sight: choose, and type up to the first wait.
  // Under a high pile a piece can come to rest before the whole of it is in
  // sight. It is played where it is, as xtbot, whose pieces started inside the
  // board, would have played it; sr goes on waiting, as sr.c does.
  pace() {
    const { game } = this.them;
    if (this.player === "xlock" || game.gameOver || this.planned === game.pieceSerial) return;
    if (!inSight(game) && (this.player === "sr" || !atRest(game))) return;
    this.planned = game.pieceSerial;
    const { keys, after } = plan(this.player, game);
    this.queue = [...schedule(keys, emptyRows(game), this.random, this.step, game.speed), ...after];
    this.stepTimer.set(this.step, this.step);
    this.play();
  }

  // The keys up to the next wait. A move that is refused is lost, as xtbot's.
  play() {
    while (this.queue.length) {
      const key = this.queue.shift();
      if (key === PAUSE) return;
      this.them.command(key);
    }
    this.stepTimer.set(0, 0);
  }

  stepAlarm() {
    // The piece may have come to rest before all was typed.
    if (this.them.game.gameOver || this.planned !== this.them.game.pieceSerial) {
      this.stepTimer.set(0, 0);
      return;
    }
    this.play();
    this.changed();
  }

  changed() {
    if (!this.result) {
      if (this.you.game.gameOver) this.finish("lost");
      else if (this.them.game.gameOver) this.finish("won");
    }
    this.onChange();
  }

  finish(result) {
    this.result = result;
    this.stop();
  }

  stop() {
    this.you.timer.set(0, 0);
    this.them.timer.set(0, 0);
    this.stepTimer.set(0, 0);
  }

  // Yours and theirs, as the screen shows them.
  boards() {
    return [this.you.game.board, this.spied ?? this.them.game.board];
  }

  screen(time) {
    return this.you.screen(time, {
      opponent: { board: this.spied ?? this.them.game.board, name: `${this.player}@localhost` },
    });
  }
}
