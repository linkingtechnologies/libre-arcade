// SPDX-License-Identifier: GPL-3.0-or-later
//
// Plays a list of inputs on the port and returns the screen after each one, in
// the same form tests/oracle/screen_oracle.c prints for the original.
//
// Inputs: "W<n>" lets n microseconds pass, during which the fall timer may go
// off; "K<c>" is a key of the original; "M<text>" is a message from the robot;
// "R" says that a robot is in control. One screen is taken at the start and one
// after every alarm and key, headed by the time it happened at.

import { NetrisGame, STANDARD_PIECES, chooseShape, junkFor } from "../public/src/engine.js";
import { NetrisLoop, originalKey } from "../public/src/loop.js";
import { NetrisMatch } from "../public/src/match.js";
import { WEIGHTS, chooseMove } from "../public/src/players.js";
import { goalMessage } from "../public/src/screen.js";

export const ORACLE_TIME = "12:00 AM";

// A scheduler for loop.js whose clock only moves when told to.
export function fakeClock() {
  let now = 0;
  const pending = new Set();
  return {
    now: () => now,
    set(callback, delay) {
      const timeout = { at: now + delay, callback };
      pending.add(timeout);
      return timeout;
    },
    clear: (timeout) => pending.delete(timeout),
    advance(time) {
      const until = now + time;
      for (;;) {
        let next = null;
        for (const timeout of pending) if (timeout.at <= until && (!next || timeout.at < next.at)) next = timeout;
        if (!next) break;
        pending.delete(next);
        now = next.at;
        next.callback();
      }
      now = until;
    },
  };
}

export function replay(seed, inputs) {
  const clock = fakeClock();
  const screens = [];
  let robot = false;
  let loop = null;
  const snapshot = () => {
    if (loop.game.gameOver) return;
    const { chars, colors } = loop.screen(ORACLE_TIME);
    // "R" only puts the line on the screen; the robot itself is not run here.
    if (robot) chars[16].splice(24, 21, ..."Controlled by a robot");
    screens.push([`@${clock.now()}`, ...chars.map((row) => row.join("")), ...colors.map((row) => row.join(""))]);
  };
  loop = new NetrisLoop({ seed, scheduler: clock, onChange: snapshot });
  snapshot();
  for (const input of inputs) {
    if (input[0] === "W") clock.advance(Number(input.slice(1)));
    else if (input[0] === "M") loop.messages.add(input.slice(1));
    else if (input === "R") robot = true;
    else {
      const key = originalKey(input[1]);
      if (key) loop.key(key);
      else snapshot(); // a key the game does not use
    }
    if (loop.game.gameOver) break;
  }
  return screens;
}

// netMapping[] of shapes.c: the number a shape has on the network. Each piece's
// turns follow one another there as they do here.
const NET_SHAPES = STANDARD_PIECES.flatMap((first) => {
  const turns = [first];
  while (turns.at(-1).rotateTo !== first) turns.push(turns.at(-1).rotateTo);
  return turns;
});
// netris.h NetPacketType.
const NP = { giveJunk: 1, newPiece: 2, down: 3, left: 4, right: 5, rotate: 6, drop: 7, clear: 8, insertJunk: 9 };

// A game for two written as input lines: your keys, played by the BCTS rating so
// that rows are cleared, and the packets of another player, who moves at random.
export function twoScenario(number, length) {
  let state = number * 977 + 1;
  const random = (n) => { state = (state * 48271) % 2147483647; return state % n; };
  const other = new NetrisGame({ seed: number + 1000 });
  const inputs = [`O ${NP.newPiece} ${NET_SHAPES.indexOf(other.curShape)}`];
  const theirs = () => {
    const move = random(6);
    if (move === 0 && other.movePiece(0, -1)) inputs.push(`O ${NP.left}`);
    else if (move === 1 && other.movePiece(0, 1)) inputs.push(`O ${NP.right}`);
    else if (move === 2 && other.rotatePiece()) inputs.push(`O ${NP.rotate}`);
    else if (move === 3 && other.dropPiece() > 0) inputs.push(`O ${NP.drop}`);
    else if (move === 4 && random(20) === 0) {
      const count = [1, 2, 4][random(3)];
      const column = random(10);
      other.addJunk(count, column);
      inputs.push(`O ${NP.insertJunk} ${count} ${column}`);
    } else if (other.movePiece(-1, 0)) inputs.push(`O ${NP.down}`);
    else {
      other.board.freezePiece();
      if (other.board.clearFullLines()) inputs.push(`O ${NP.clear}`);
      if (!other.startNewPiece(chooseShape(other.rng))) other.board.cells.fill(0);
      inputs.push(`O ${NP.newPiece} ${NET_SHAPES.indexOf(other.curShape)}`);
    }
  };
  // Your keys depend on your game, so it is played while the lines are written.
  const mine = replayTwo(number, inputs);
  const letters = { Rotate: "k", Left: "j", Right: "l", Drop: " " };
  let planned = -1;
  let queue = [];
  const say = (line) => { inputs.push(line); mine.feed(line); };
  while (inputs.length < length && !mine.match.result) {
    const { game } = mine.match.you;
    if (planned !== game.pieceSerial) {
      planned = game.pieceSerial;
      queue = (chooseMove(game, WEIGHTS.bcts)?.commands ?? ["Drop"]).map((name) => letters[name]);
    }
    const roll = random(100);
    const before = inputs.length;
    if (roll < 30 && queue.length) say(`K${queue.shift()}`);
    else if (roll < 55) say(`W${random(300000)}`);
    else if (roll < 90) theirs();
    else if (roll < 91) say(`O ${NP.giveJunk} ${[1, 2, 4][random(3)]}`);
    else if (roll < 92) { say("Kp"); say(`W${random(400000)}`); say("Kj"); say("Kp"); }
    else if (roll < 93) say("Ks");
    else if (roll < 94) say("Kf");
    else if (roll < 96) say(`M${goalMessage(random(10), [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]])}`);
    else say(`K${"jlkm"[random(4)]}`);
    // The other player's lines were pushed without being fed.
    if (roll >= 55 && roll < 90) for (const line of inputs.slice(before)) mine.feed(line);
  }
  return inputs;
}

// Plays the input lines on the port. The opponent of the match does not move by
// itself: its board follows the packets, as game.c's second board does. Returns
// the screens, the junk sent to them, how many lines were used, the match and
// feed(line) to go on.
export function replayTwo(seed, inputs) {
  const clock = fakeClock();
  const screens = [];
  const sent = [];
  let match = null;
  const snapshot = () => {
    if (match.you.game.gameOver) return;
    const { chars, colors } = match.screen(ORACLE_TIME);
    screens.push([`@${clock.now()}`, ...chars.map((row) => row.join("")), ...colors.map((row) => row.join(""))]);
  };
  match = new NetrisMatch({ seed, scheduler: clock, player: "bcts", step: 1, onChange: snapshot });
  match.them.timer.set(0, 0);
  const junk = match.sendJunk.bind(match);
  match.sendJunk = (to, lines) => {
    if (to !== match.them) junk(to, lines);
    else if (lines > 1) sent.push(junkFor(lines));
  };
  const result = { screens, sent, used: 0, match };

  const { game } = match.them;
  const packet = (type, a, b) => {
    if (type === NP.giveJunk) return match.sendJunk(match.you, { 1: 2, 2: 3, 4: 4 }[a]);
    if (type === NP.newPiece) { game.board.freezePiece(); return game.startNewPiece(NET_SHAPES[a]); }
    if (type === NP.down) return game.movePiece(-1, 0);
    if (type === NP.left) return game.movePiece(0, -1);
    if (type === NP.right) return game.movePiece(0, 1);
    if (type === NP.rotate) return game.rotatePiece();
    if (type === NP.drop) return game.dropPiece();
    if (type === NP.clear) return game.board.clearFullLines();
    return game.addJunk(a, b);
  };
  // Their board starts empty: the first piece comes with the first packet.
  game.board.cells.fill(0);
  game.gameOver = false;

  result.feed = (input) => {
    if (match.result) return;
    result.used++;
    const count = screens.length;
    if (input[0] === "W") return clock.advance(Number(input.slice(1)));
    // A message is only put on the screen: it is not an event.
    if (input[0] === "M") return match.you.messages.add(input.slice(1));
    if (input[0] === "O") packet(...input.slice(2).split(" ").map(Number));
    else {
      const key = originalKey(input[1]);
      if (key) match.key(key);
    }
    // The original draws after every event, changed or not.
    if (screens.length === count) snapshot();
    return undefined;
  };

  snapshot();
  for (const input of inputs) result.feed(input);
  return result;
}
