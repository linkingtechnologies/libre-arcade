// SPDX-License-Identifier: GPL-3.0-or-later
//
// The players against each other on the same pieces:
//
//     node scripts/tournament.mjs [--alone] [games] [pieces per game]
//
// First each plays alone until it loses. Then each meets each other one in
// duels, with the junk of Netris's two-player game: 2, 3 or 4 rows completed at
// once send 1, 2 or 4 rows to the opponent. Both parts are played twice, on a
// board of 10 rows and on the original's 20. --alone leaves the duels out.
//
// A duel is played piece by piece, not in real time: both place their n-th
// piece, then the junk of both arrives. Neither speed nor who moves first can
// matter.

import { availableParallelism } from "node:os";
import { pathToFileURL } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { NetrisGame, chooseShape, junkFor } from "../public/src/engine.js";
import { position, settledBoard } from "../public/src/moves.js";
import { PLAYERS } from "../public/src/players.js";
import { evenRandom } from "./even.mjs";

// The players were written for 20 rows: they are shown a board this tall.
const SEEN_ROWS = 24;
// Seconds of game time between two falls, for the robots that go by the clock.
const FALL = 0.3;

// The same pieces for whoever starts from the same seed.
function evenPieces(seed) {
  const rng = evenRandom(seed);
  return { first: () => chooseShape(rng), next: () => chooseShape(rng) };
}

// True if the board a move leaves has nothing above the first `rows` rows.
export function staysWithin(grid, cells, rows) {
  const filled = grid.map((row) => row.slice());
  for (const [r, c] of cells) filled[r][c] = 1;
  return filled.filter((row) => row.some((cell) => !cell)).every((row, r) => r < rows || !row.some(Boolean));
}

// What a player that rates moves is given. On a shorter board than the
// original's, moves that would end the game are not offered while others exist.
function offered(game, rows) {
  const { moves, grid } = position(game);
  while (grid.length < SEEN_ROWS) grid.push(new Array(grid[0].length).fill(0));
  if (rows >= 20) return { moves, grid };
  const safe = moves.filter((move) => staysWithin(grid, move.cells, rows));
  return { moves: safe.length ? safe : moves, grid };
}

// One player at one board. With 20 rows the game ends as the original's does;
// with fewer, also when something stays above them after a piece has locked.
export class Seat {
  constructor(name, { seed, rows = 10 }) {
    const player = PLAYERS[name];
    this.rows = rows;
    this.game = new NetrisGame({ seed, rows, chooser: evenPieces(seed) });
    // sr and xlockmore do not rate moves: they play with their own keys.
    this.choose = player.choose ?? null;
    this.robot = this.choose ? null : player.create(this.game, { boardHeight: rows });
    this.holes = evenRandom(seed ^ 0x5eed);
    this.falls = 0;
    this.pieces = 0;
    this.sent = 0;
    this.refused = 0;
    this.lost = false;
  }

  command(name) {
    const { game } = this;
    if (name === "Left") return game.movePiece(0, -1);
    if (name === "Right") return game.movePiece(0, 1);
    if (name === "Rotate") return game.rotatePiece();
    return game.dropPiece() > 0;
  }

  // Plays the falling piece until it locks. Returns the rows it completed.
  place() {
    const { game } = this;
    const serial = game.pieceSerial;
    const before = game.linesCleared;
    if (this.choose) {
      for (const name of this.choose(game, offered(game, this.rows))?.commands ?? ["Drop"]) {
        // A drop of a piece that is already down changes nothing.
        if (!this.command(name) && name !== "Drop") this.refused++;
      }
    }
    while (!game.gameOver && game.pieceSerial === serial) {
      // As in the game (loop.js): the robot is asked until it has nothing to
      // say or a command does not take, then the piece falls one row.
      for (let i = 0; this.robot && i < 20; ++i) {
        const name = this.robot.timeStamp(this.falls * FALL);
        if (!name) break;
        if (!this.command(name)) {
          this.refused++;
          break;
        }
      }
      game.tick();
      this.falls++;
    }
    this.pieces++;
    this.lost = game.gameOver || this.tooHigh();
    return game.linesCleared - before;
  }

  tooHigh() {
    if (this.rows >= 20) return false;
    const settled = settledBoard(this.game.board);
    for (let row = this.rows; row < settled.height; ++row) {
      for (let x = 0; x < settled.width; ++x) if (settled.getRaw(row, x) > 0) return true;
    }
    return false;
  }

  // Junk from the opponent. The holes have a generator of their own, so that
  // taking junk does not change the pieces that follow, as it would in Netris.
  take(count) {
    this.game.addJunk(count, this.holes.next(0, this.game.board.width));
  }
}

// One player alone, until it loses or has placed `cap` pieces.
export function survive(name, { seed, rows = 10, cap }) {
  const seat = new Seat(name, { seed, rows });
  while (!seat.lost && seat.pieces < cap) seat.place();
  return { lines: seat.game.linesCleared, pieces: seat.pieces, lost: seat.lost };
}

// winner: 0 or 1, or null for a draw (both lose on the same piece, or neither
// has after `cap` pieces each).
export function duel(names, { seed, rows = 10, cap }) {
  const seats = names.map((name) => new Seat(name, { seed, rows }));
  let round = 0;
  while (round < cap) {
    round++;
    const cleared = seats.map((seat) => seat.place());
    if (seats.some((seat) => seat.lost)) break;
    seats.forEach((seat, i) => {
      const junk = junkFor(cleared[1 - i]);
      if (!junk) return;
      seat.take(junk);
      seats[1 - i].sent += junk;
    });
  }
  const [a, b] = seats.map((seat) => seat.lost);
  return { winner: a === b ? null : a ? 1 : 0, capped: !a && !b, rounds: round, sent: seats.map((seat) => seat.sent) };
}

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const median = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];

// One game: alone if there is one name, a duel if there are two.
const run = ({ names, ...options }) => (names.length === 1 ? survive(names[0], options) : duel(names, options));

// The games on all processors but one, answers in the order of the jobs.
function playAll(jobs, workers = Math.max(1, availableParallelism() - 1)) {
  return new Promise((resolve, reject) => {
    const results = new Array(jobs.length);
    let next = 0;
    let done = 0;
    for (let i = 0; i < workers; ++i) {
      const worker = new Worker(new URL(import.meta.url), { workerData: "tournament" });
      let current = 0;
      const feed = () => {
        current = next++;
        if (current < jobs.length) worker.postMessage(jobs[current]);
        else worker.terminate();
      };
      worker.on("message", (result) => {
        results[current] = result;
        if (++done === jobs.length) resolve(results);
        feed();
      });
      worker.on("error", reject);
      feed();
    }
  });
}

async function alone(names, seeds, cap, rows) {
  console.log(`\n## Alone, board of ${rows} rows\n`);
  console.log("| Player | Games lost | Lines, mean | Lines, median | Pieces, median |");
  console.log("|---|---:|---:|---:|---:|");
  for (const name of names) {
    const results = await playAll(seeds.map((seed) => ({ names: [name], seed, rows, cap })));
    console.log(`| ${name} | ${results.filter((r) => r.lost).length} | ${Math.round(mean(results.map((r) => r.lines)))} | `
      + `${median(results.map((r) => r.lines))} | ${median(results.map((r) => r.pieces))} |`);
  }
}

async function duels(names, seeds, cap, rows) {
  const games = seeds.length;
  console.log(`\n## Duels, board of ${rows} rows\n`);
  console.log("As played (first player's wins, draws, losses):\n");
  const table = new Map(names.map((name) => [name, { wins: 0, draws: 0, losses: 0, sent: 0, taken: 0, against: {} }]));
  for (const [i, first] of names.entries()) {
    for (const second of names.slice(i + 1)) {
      const results = await playAll(seeds.map((seed) => ({ names: [first, second], seed, rows, cap })));
      const wins = results.filter((r) => r.winner === 0).length;
      const losses = results.filter((r) => r.winner === 1).length;
      const draws = games - wins - losses;
      [[first, second, wins, losses, 0], [second, first, losses, wins, 1]].forEach(([name, other, won, lost, side]) => {
        const row = table.get(name);
        row.wins += won;
        row.losses += lost;
        row.draws += draws;
        row.sent += results.reduce((sum, r) => sum + r.sent[side], 0);
        row.taken += results.reduce((sum, r) => sum + r.sent[1 - side], 0);
        row.against[other] = won + draws / 2;
      });
      console.log(`- ${first} - ${second}: ${wins} ${draws} ${losses} (median ${median(results.map((r) => r.rounds))} pieces, `
        + `${results.filter((r) => r.capped).length} stopped at the limit)`);
    }
  }

  const points = (row) => row.wins + row.draws / 2;
  const ranking = [...table].sort((a, b) => points(b[1]) - points(a[1]));
  console.log(`\n### Standings, ${rows} rows\n`);
  console.log("| Player | Points | Won | Drawn | Lost | Junk rows sent | Junk rows taken |");
  console.log("|---|---:|---:|---:|---:|---:|---:|");
  for (const [name, row] of ranking) {
    console.log(`| ${name} | ${points(row)} | ${row.wins} | ${row.draws} | ${row.losses} | ${row.sent} | ${row.taken} |`);
  }
  console.log(`\nPoints of the row's player against the column's, out of ${games}:\n`);
  console.log(`| | ${ranking.map(([name]) => name).join(" | ")} |`);
  console.log(`|---|${ranking.map(() => "---:").join("|")}|`);
  for (const [name, row] of ranking) {
    console.log(`| ${name} | ${ranking.map(([other]) => (other === name ? "" : row.against[other])).join(" | ")} |`);
  }
}

async function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== "--alone");
  const games = Number(args[0] ?? 50);
  const cap = Number(args[1] ?? 5000);
  const names = Object.keys(PLAYERS);
  const seeds = Array.from({ length: games }, (_, i) => i + 1);
  console.log(`Tournament: seeds 1-${games}, at most ${cap} pieces each.`);
  for (const rows of [10, 20]) await alone(names, seeds, cap, rows);
  if (process.argv.includes("--alone")) return;
  for (const rows of [10, 20]) await duels(names, seeds, cap, rows);
}

if (!isMainThread) {
  if (workerData === "tournament") parentPort.on("message", (job) => parentPort.postMessage(run(job)));
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
