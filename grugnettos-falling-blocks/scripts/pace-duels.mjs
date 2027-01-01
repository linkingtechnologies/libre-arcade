// SPDX-License-Identifier: GPL-3.0-or-later
//
// Checks the pace of the computer opponent (public/src/pace.js):
//
//     node scripts/pace-duels.mjs              times alone, then duels with junk
//     node scripts/pace-duels.mjs --control    the keys all typed at once, the drop at its usual time
//     node scripts/pace-duels.mjs --at-rest    trial: play a piece that rests before it was seen whole
//     node scripts/pace-duels.mjs --arena [games a pair] [--speed 0..4]
//
// --arena ranks the players in real time, as tournament.mjs does piece by piece.
//
// Every computer player that is paced plays every other one, both through
// NetrisMatch, on a clock that only moves when told to, with the junk of a game
// for two. --control and --at-rest change only what this script runs, not the
// game. The results are in ../specs/players.md and ../specs/pacing.md.

import { junkFor, NetrisBoard, NetrisGame, shapeCells } from "../public/src/engine.js";
import { LEVELS, NetrisMatch, SPEEDS } from "../public/src/match.js";
import { position, settledBoard } from "../public/src/moves.js";
import { PAUSE } from "../public/src/pace.js";
import { PLAYERS } from "../public/src/players.js";
import { fakeClock } from "../tests/replay.mjs";

const CONTROL = process.argv.includes("--control");
const AT_REST = process.argv.includes("--at-rest");
const SEEDS = 3;
const CAP = 900e6; // microseconds a game
const PACED = LEVELS.flatMap((level) => level.players);

function draws(seed) {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647);
}

// Where the keys would put the piece if all were typed the moment it was seen.
function intended(game, keys) {
  const copy = Object.assign(Object.create(NetrisGame.prototype), game);
  copy.board = new NetrisBoard(game.board.width, game.board.height, game.board.visible);
  copy.board.cells = [...game.board.cells];
  for (const key of keys) {
    if (key === "Rotate") copy.rotatePiece();
    else if (key === "Left") copy.movePiece(0, -1);
    else if (key === "Right") copy.movePiece(0, 1);
    else if (key === "Down") copy.movePiece(-1, 0);
    else if (key === "Drop") copy.dropPiece();
  }
  return String(shapeCells(copy.curShape, 0, copy.curX));
}

// The settled rows under the falling piece, and whether some move clears a row
// that letting the piece fall does not.
function look(game) {
  const settled = settledBoard(game.board);
  settled.eraseShape(game.curShape, game.curY, game.curX);
  const full = (cells) => [...new Set(cells.map(([row]) => row))].filter((row) =>
    Array.from({ length: 10 }, (_, x) => x).every((x) =>
      settled.getRaw(row, x) > 0 || cells.some(([r, c]) => r === row && c === x))).length;
  let y = game.curY;
  while (settled.shapeFits(game.curShape, y - 1, game.curX)) --y;
  const best = Math.max(0, ...position(game).moves.map((move) => full(move.cells)));
  return { couldClear: best > full(shapeCells(game.curShape, y, game.curX)) };
}

function emptyRows(game) {
  let height = 0;
  for (let y = 0; y < game.board.visible; ++y) {
    for (let x = 0; x < game.board.width; ++x) if (game.board.getRaw(y, x) > 0) height = y + 1;
  }
  return game.board.visible - height;
}

// Records every piece of one computer player.
function watch(match, clock, pieces, atRest) {
  const them = match.them;
  const { game } = them;
  let spawn = 0, current = null, junked = false, arranged = -1, appeared = null;

  const play = match.play.bind(match);
  match.play = () => {
    if (arranged !== match.planned) {
      arranged = match.planned;
      const drop = match.queue.indexOf("Drop");
      if (CONTROL) {
        const before = match.queue.slice(0, drop);
        match.queue = [...before.filter((k) => k !== PAUSE), ...before.filter((k) => k === PAUSE), ...match.queue.slice(drop)];
      }
      current = { spawn, want: intended(game, match.queue), keys: [], drop: null, empty: emptyRows(game),
        moves: match.queue.filter((k) => k === "Left" || k === "Right" || k === "Rotate").length };
    }
    play();
  };
  if (atRest) {
    const pace = match.pace.bind(match);
    match.pace = () => {
      pace();
      // sr reads the screen in the original too, and is left alone.
      if (match.player === "sr" || game.gameOver || match.planned === game.pieceSerial) return;
      const settled = settledBoard(game.board);
      settled.eraseShape(game.curShape, game.curY, game.curX);
      if (settled.shapeFits(game.curShape, game.curY - 1, game.curX)) return;
      match.planned = game.pieceSerial;
      for (const command of PLAYERS[match.player].choose(game, position(game))?.commands ?? []) them.command(command);
    };
  }
  const command = them.command.bind(them);
  them.command = (name) => {
    const done = command(name);
    if (current && name === "Drop") current.drop ??= clock.now();
    else if (current) current.keys.push(clock.now());
    return done;
  };
  const addJunk = game.addJunk.bind(game);
  game.addJunk = (...args) => { junked = true; return addJunk(...args); };
  const startNewPiece = game.startNewPiece.bind(game);
  game.startNewPiece = (shape) => {
    const seen = match.planned === game.pieceSerial && current;
    const got = String(shapeCells(game.curShape, 0, game.curX));
    pieces.push(seen
      ? { ...current, end: clock.now(), junked, wrong: got !== current.want,
        pending: match.queue.some((k) => k !== PAUSE && k !== "Drop") }
      : { unseen: true, junked, ...appeared });
    current = null;
    junked = false;
    spawn = clock.now();
    const more = startNewPiece(shape);
    appeared = more ? look(game) : null;
    return more;
  };
}

// Two computer players, or one alone when b is null.
function run(a, b, step, seed, atRest = AT_REST) {
  const clock = fakeClock();
  const make = (player, n) => new NetrisMatch({ seed, scheduler: clock, player, step, random: draws(seed * 7 + n) });
  const first = make(a, 1);
  const second = b && make(b, 2);
  const matches = b ? [first, second] : [first];
  const pieces = matches.map(() => []);
  const sent = [0, 0];
  matches.forEach((match, i) => {
    match.you.timer.set(0, 0); // the person's side is not used
    const other = matches[1 - i];
    match.sendJunk = (_, lines) => {
      if (!other) return;
      sent[i] += lines < 2 ? 0 : junkFor(lines);
      NetrisMatch.prototype.sendJunk.call(other, other.them, lines);
    };
    watch(match, clock, pieces[i], atRest);
  });
  const over = () => matches.some((match) => match.them.game.gameOver);
  while (clock.now() < CAP && !over()) clock.advance(100000);
  const loser = matches.findIndex((match) => match.them.game.gameOver);
  return { pieces, loser, sent, seconds: clock.now() / 1e6 };
}

const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const share = (set, test) => {
  const n = set.filter(test).length;
  return `${((100 * n) / set.length).toFixed(2)}% (${n}/${set.length})`;
};

// A win is a point, a game stopped at the time limit half a point each. The two
// players change sides from one game to the next.
function arena(games, speeds) {
  for (const { name, step } of speeds) {
    const table = Object.fromEntries(PACED.map((p) => [p, { points: 0, sent: 0, taken: 0, pieces: 0, seconds: 0, against: {} }]));
    let unfinished = 0;
    for (let i = 0; i < PACED.length; ++i) {
      for (let j = i + 1; j < PACED.length; ++j) {
        for (let seed = 1; seed <= games; ++seed) {
          const names = seed % 2 ? [PACED[i], PACED[j]] : [PACED[j], PACED[i]];
          const { pieces, loser, sent, seconds } = run(...names, step, seed);
          if (loser < 0) ++unfinished;
          names.forEach((player, side) => {
            const row = table[player], other = names[1 - side];
            const points = loser < 0 ? 0.5 : loser === side ? 0 : 1;
            row.points += points;
            row.against[other] = (row.against[other] ?? 0) + points;
            row.sent += sent[side];
            row.taken += sent[1 - side];
            row.pieces += pieces[side].length;
            row.seconds += seconds;
          });
        }
      }
    }
    const order = PACED.toSorted((a, b) => table[b].points - table[a].points);
    console.log(`\n${name} (${step / 1e6} s): ${(games * PACED.length * (PACED.length - 1)) / 2} duels, ${unfinished} at the time limit`);
    console.log(`  player       points of ${games * (PACED.length - 1)}  junk sent  taken  s a piece | points against, in this order`);
    for (const p of order) {
      const row = table[p];
      console.log(`  ${p.padEnd(12)} ${String(row.points).padStart(6)}  ${String(row.sent).padStart(12)}  ${String(row.taken).padStart(5)}  ${(row.seconds / row.pieces).toFixed(2)} |`,
        order.map((o) => String(o === p ? "-" : row.against[o]).padStart(4)).join(" "));
    }
  }
}

const at = process.argv.indexOf("--arena");
const only = process.argv.indexOf("--speed");
const chosen = only < 0 ? SPEEDS : [SPEEDS[Number(process.argv[only + 1])]];
if (at >= 0) arena(Number(process.argv[at + 1]) || 50, chosen);

for (const { name, step } of at >= 0 ? [] : chosen) {
  // Alone: seconds from the moment a piece starts, the median of the pieces of
  // each player, then the median of the players.
  const alone = PACED.map((player) => {
    const pieces = [];
    for (let seed = 1; seed <= 5; ++seed) pieces.push(...run(player, null, step, seed).pieces[0].slice(1));
    const done = pieces.filter((p) => !p.unseen && p.drop !== null);
    const time = (f) => median(done.map(f)) / 1e6;
    return {
      piece: time((p) => p.end - p.spawn),
      drop: time((p) => p.drop - p.spawn),
      first: time((p) => (p.keys[0] ?? p.drop) - p.spawn),
      gap: median(done.filter((p) => p.moves && p.drop > p.keys[0]).map((p) => (p.drop - p.keys[0]) / p.moves)) / 1e6,
      moves: done.reduce((sum, p) => sum + p.moves, 0) / done.length,
    };
  });
  const over = (key) => median(alone.map((a) => a[key])).toFixed(2);

  const all = [];
  let duels = 0, unfinished = 0, changed = 0, longer = 0;
  for (let i = 0; i < PACED.length; ++i) {
    for (let j = i + 1; j < PACED.length; ++j) {
      for (let seed = 1; seed <= SEEDS; ++seed) {
        const { pieces, loser } = run(PACED[i], PACED[j], step, seed);
        ++duels;
        if (loser < 0) ++unfinished;
        if (AT_REST) {
          // The same duel as the game plays it.
          const usual = run(PACED[i], PACED[j], step, seed, false);
          if (usual.loser !== loser) ++changed;
          if (pieces[0].length + pieces[1].length > usual.pieces[0].length + usual.pieces[1].length) ++longer;
        }
        pieces.forEach((list, side) => list.forEach((piece, n) =>
          all.push({ ...piece, player: PACED[side ? j : i], lastThree: side === loser && n >= list.length - 3 })));
      }
    }
  }
  const seen = all.filter((p) => !p.unseen);
  const unseen = all.filter((p) => p.unseen);
  console.log(`\n${name} (${step / 1e6} s)`);
  console.log(`  alone: a piece ${over("piece")} s, to the drop ${over("drop")}, to the first key ${over("first")},`,
    `between keys ${over("gap")}; ${over("moves")} turns and shifts a piece`);
  console.log(`  ${duels} duels, ${unfinished} stopped at the time limit, ${all.length} pieces`);
  if (AT_REST) console.log(`  against the game as it is: ${changed} duels end otherwise, ${longer} last longer`);
  else console.log(`  never seen whole, no key typed: ${share(all, (p) => p.unseen)},`,
    `${unseen.filter((p) => p.lastThree).length} among a loser's last three,`,
    `${unseen.filter((p) => p.couldClear).length} could have cleared a row`);
  for (const [label, test] of [
    ["10 empty rows or more", (p) => p.empty >= 10],
    ["5 to 9 empty rows", (p) => p.empty >= 5 && p.empty < 10],
    ["4 empty rows or fewer", (p) => p.empty <= 4],
    ["junk arrived while it fell", (p) => p.junked],
  ]) {
    const set = seen.filter(test);
    if (set.length) console.log(`  ${label}: not where chosen ${share(set, (p) => p.wrong)}, keys left ${share(set, (p) => p.pending)}`);
  }
  const missed = {};
  for (const p of seen) if (p.wrong || p.pending) missed[p.player] = (missed[p.player] ?? 0) + 1;
  console.log("  pieces not where chosen, or with keys left, by player:", JSON.stringify(missed));
}
