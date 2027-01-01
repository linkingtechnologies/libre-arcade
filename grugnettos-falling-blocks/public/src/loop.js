// SPDX-License-Identifier: GPL-3.0-or-later
//
// game.c OneGame and its key table (Mark H. Weaver, 1994-1999): what each key
// and each timer alarm does on one player's board. match.js puts two of these
// side by side. No DOM in here.

import { NetrisGame, BOARD_VISIBLE } from "./engine.js";
import { PLAYERS } from "./players.js";
import { composeScreen, goalMessage, MessageLog } from "./screen.js";
import { IntervalTimer } from "./timer.js";

// netris.h DEFAULT_KEYS "jkl mspf^l", in the order of game.c's key names: Left,
// Rotate, Right, Drop, Down, ToggleSpy, Pause, Faster, Redraw. ToggleSpy is for
// a game for two (match.js); a browser has nothing to redraw, so ^L does nothing.
export const KEY_COMMANDS = {
  j: "Left", k: "Rotate", l: "Right", " ": "Drop", m: "Down", s: "ToggleSpy", p: "Pause", f: "Faster",
};

// Arrow keys are an addition of this port; game.c lower-cases what is typed.
const ARROWS = { ArrowLeft: "j", ArrowUp: "k", ArrowRight: "l", ArrowDown: "m" };

export function originalKey(eventKey) {
  const key = ARROWS[eventKey] ?? eventKey.toLowerCase();
  return Object.hasOwn(KEY_COMMANDS, key) ? key : null;
}

// A robot that keeps asking for moves is stopped here until the next event.
// The longest real sequence (rotate, cross the board, drop) is shorter.
const ROBOT_COMMANDS_PER_EVENT = 20;

export class NetrisLoop {
  // onLines: told how many rows a piece has just cleared.
  constructor({ seed, scheduler, onChange = () => {}, onLines = () => {}, player = "sr", chooser = null }) {
    this.seed = seed;
    this.scheduler = scheduler;
    this.onChange = onChange;
    this.onLines = onLines;
    this.game = new NetrisGame({ seed, chooser });
    this.messages = new MessageLog();
    this.paused = false;
    this.pauseTimeLeft = 0;
    this.robot = null;
    this.player = player; // a name in PLAYERS
    this.startedAt = scheduler.now();
    this.timer = new IntervalTimer(scheduler, () => this.alarm());
    this.timer.set(this.game.speed, this.game.speed);
  }

  // game.c's E_alarm case.
  alarm() {
    if (this.game.gameOver) return;
    const before = this.game.linesCleared;
    if (!this.game.tick()) this.timer.set(0, 0);
    const cleared = this.game.linesCleared - before;
    if (cleared) this.onLines(cleared);
    this.serveRobot();
    this.onChange();
  }

  // One of the original's keys, as returned by originalKey().
  key(key) {
    if (this.game.gameOver) return;
    this.command(KEY_COMMANDS[key]);
    this.serveRobot();
    this.onChange();
  }

  // game.c's keyEvent switch, which the keyboard and the robot share. Returns
  // true when something changed.
  command(name) {
    const { game } = this;
    if (this.paused && name !== "Pause") return false;
    switch (name) {
      case "Left": return game.movePiece(0, -1);
      case "Right": return game.movePiece(0, 1);
      case "Rotate": return game.rotatePiece();
      case "Down": return game.movePiece(-1, 0);
      case "Drop":
        // The fall timer starts again only if the piece really moved.
        if (game.dropPiece() === 0) return false;
        this.timer.set(game.speed, game.speed);
        return true;
      case "Faster":
        // The fall in progress keeps the time it had left.
        game.goFaster();
        this.timer.set(game.speed, this.timer.set(0, 0));
        return true;
      case "Pause":
        this.paused = !this.paused;
        if (this.paused) this.pauseTimeLeft = this.timer.set(0, 0);
        else this.timer.set(game.speed, this.pauseTimeLeft);
        return true;
      default: return false;
    }
  }

  // The autopilot switch is an addition: the original chose a robot at launch.
  toggleRobot() {
    this.robot = this.robot ? null : this.createRobot();
    this.serveRobot();
    this.onChange();
  }

  // Another addition: which player the autopilot uses. It can change mid-game.
  selectPlayer(name) {
    this.player = name;
    if (this.robot) this.robot = this.createRobot();
    this.serveRobot();
    this.onChange();
  }

  // Another: who deals the pieces from the next one on (null: chance, as in
  // the original).
  selectChooser(chooser) {
    this.game.chooser = chooser;
    this.onChange();
  }

  createRobot() {
    return PLAYERS[this.player].create(this.game, { boardHeight: BOARD_VISIBLE });
  }

  // game.c sends the robot a TimeStamp after every event, and each command the
  // robot answers with is an event of its own: it plays as fast as the game.
  serveRobot() {
    for (let i = 0; i < ROBOT_COMMANDS_PER_EVENT; ++i) {
      if (!this.robot || this.paused || this.game.gameOver) return;
      const seconds = (this.scheduler.now() - this.startedAt) / 1e6;
      const command = this.robot.timeStamp(seconds);
      if (this.robot.goal) this.messages.add(goalMessage(this.robot.leftDest, this.robot.pieceDest));
      if (!command || !this.command(command)) return;
    }
  }

  screen(time, { opponent = null } = {}) {
    return composeScreen({
      opponent,
      board: this.game.board,
      seed: this.seed,
      speed: this.game.speed,
      paused: this.paused,
      robot: this.robot !== null,
      messages: this.messages.lines,
      time,
    });
  }
}
