// SPDX-License-Identifier: GPL-3.0-or-later
//
// Builds the original with screen_oracle.c, plays the same inputs on it and on
// the port, and compares every screen cell by cell (character and colour) and
// the time of every event. It does the same for a game for two, with the other
// player's packets in the inputs, and compares the junk sent to them. It also
// builds sr.c and checks that the autopilot answers each TimeStamp as the sample
// robot does.
//
//   node tests/oracle/compare.mjs            compare many random games
//   node tests/oracle/compare.mjs --write    also rewrite the test fixtures
//
// Needs gcc (on Windows: gcc inside WSL).

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fakeClock, replay, replayTwo, twoScenario } from "../replay.mjs";
import { NetrisLoop } from "../../public/src/loop.js";
import { NetrisRobot } from "../../public/src/robot.js";
import { goalMessage } from "../../public/src/screen.js";

const here = fileURLToPath(new URL(".", import.meta.url));
const reference = join(here, "../../reference/netris");
const work = mkdtempSync(join(tmpdir(), "netris-oracle-"));

function run(command, args, input) {
  const [file, all] = process.platform === "win32"
    ? ["wsl.exe", ["--cd", work, "--", command, ...args]]
    : [command, args];
  const result = spawnSync(file, all, { cwd: work, input, encoding: "utf8", maxBuffer: 1 << 30 });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr}`);
  return result.stdout;
}

function build() {
  for (const name of ["board.c", "shapes.c", "game.c", "curses.c", "netris.h", "sr.c"]) {
    copyFileSync(join(reference, name), join(work, name));
  }
  for (const name of ["curses.h", "proto.h", "screen_oracle.c"]) copyFileSync(join(here, name), join(work, name));
  writeFileSync(join(work, "config.h"), "");
  // Only the random-number generator is taken from util.c.
  const util = readFileSync(join(reference, "util.c"), "utf8").replaceAll("\r", "");
  const from = util.indexOf("ExtFunc void SRandom");
  const to = util.indexOf("ExtFunc int MyRead");
  writeFileSync(join(work, "rng.c"), `#include "netris.h"\nstatic int myRandSeed = 1;\n${util.slice(from, to)}`);

  const old = ["-std=gnu89", "-w", "-I.", "-c"];
  run("gcc", [...old, "-Dmain=netris_main", "-include", "unistd.h", "-include", "getopt.h", "game.c"]);
  run("gcc", [...old, "board.c", "shapes.c", "rng.c"]);
  run("gcc", [...old, "-Dtime=fake_time", "curses.c"]);
  run("gcc", ["-std=gnu99", "-w", "-I.", "-c", "screen_oracle.c"]);
  run("gcc", ["-o", "netris_screen", "game.o", "board.o", "shapes.o", "rng.o", "curses.o", "screen_oracle.o"]);
  run("gcc", ["-std=gnu89", "-w", "-o", "sr", "sr.c", "-lm"]);
}

function original(seed, inputs, players = 1) {
  const two = players === 2 ? ["2"] : [];
  const lines = run("./netris_screen", [String(seed), ...two], inputs.map((i) => `${i}\n`).join("")).split("\n");
  const screens = [];
  for (let i = 0; i < lines.length; ++i) {
    if (lines[i] === "SCREEN") screens.push(lines.slice(i + 1, i + 50));
  }
  screens.sent = lines.filter((line) => line.startsWith("SENT ")).map((line) => Number(line.slice(5)));
  return screens;
}

function generator(number) {
  let state = number * 977 + 1;
  return (n) => { state = (state * 48271) % 2147483647; return state % n; };
}

// A repeatable mix of waits, keys, pauses and robot messages. Every tenth game
// presses "f" so often that the fall interval reaches zero.
function scenario(number, length) {
  const random = generator(number);
  const wait = () => `W${random(450000)}`;
  const inputs = [];
  while (inputs.length < length) {
    const roll = random(1000);
    if (roll < 6) inputs.push("Kp", wait(), "Kj", "Kf", wait(), "Kp");
    else if (roll < (number % 10 === 0 ? 150 : 10)) inputs.push("Kf", wait());
    else if (roll < 11) inputs.push("R");
    else if (roll < 170) inputs.push(`M${goalMessage(random(10), [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]])}`);
    else if (roll < 280) inputs.push("K ", "K ", `W${random(200000)}`, "K ");
    else inputs.push([wait(), wait(), wait(), "Kj", "Kl", "Kk", "Km", "Ks", "KF", "KJ"][random(10)]);
  }
  return inputs;
}

// Plays one game with the autopilot on, with some keys pressed against it, and
// writes down what game.c would have sent sr at each TimeStamp.
function robotGame(seed) {
  const transcript = ["Version 1", "BoardSize 0 20 10"];
  const expected = [];
  const clock = fakeClock();
  const loop = new NetrisLoop({ seed, scheduler: clock });
  const random = generator(seed);
  // As toggleRobot does, but listening from the robot's first TimeStamp.
  const { game } = loop;
  const robot = new NetrisRobot(game);
  loop.robot = robot;
  const answer = robot.timeStamp.bind(robot);
  let serial = -1;
  robot.timeStamp = (seconds) => {
    if (serial !== game.pieceSerial) {
      serial = game.pieceSerial;
      transcript.push(`NewPiece ${serial}`);
    }
    for (let y = 0; y < 20; ++y) {
      transcript.push(`RowUpdate 0 ${y} ${Array.from({ length: 10 }, (_, x) => game.board.getRaw(y, x)).join(" ")}`);
    }
    transcript.push(`TimeStamp ${seconds.toFixed(3)}`, "UserKey 0 Mark");
    const command = answer(seconds);
    const goal = robot.goal ? `Message ${goalMessage(robot.leftDest, robot.pieceDest)}` : null;
    expected.push([goal, command && `${command} ${serial}`].filter(Boolean).join("|"));
    return command;
  };
  loop.serveRobot();
  for (let step = 0; step < 1500 && !game.gameOver; ++step) {
    clock.advance(random(400000));
    if (random(5) === 0) loop.key(["j", "k", "l", "m"][random(4)]);
  }
  return { transcript, expected };
}

// What sr printed between one mark and the next.
function sampleRobot(transcript) {
  const answers = [];
  let current = [];
  for (const line of run("./sr", [], `${transcript.join("\n")}\n`).split("\n").slice(1)) {
    if (line.startsWith("Mark ")) {
      answers.push(current.join("|"));
      current = [];
    } else if (line) current.push(line);
  }
  return answers;
}

try {
  build();
  let screens = 0;
  let different = 0;
  for (let seed = 1; seed <= 100; ++seed) {
    const inputs = scenario(seed, 600);
    const theirs = original(seed, inputs);
    const ours = replay(seed, inputs);
    screens += ours.length;
    const count = Math.max(theirs.length, ours.length);
    for (let i = 0; i < count; ++i) {
      if (JSON.stringify(theirs[i]) === JSON.stringify(ours[i])) continue;
      different++;
      const row = (theirs[i] ?? []).findIndex((line, n) => line !== ours[i]?.[n]);
      console.log(`seed ${seed}, screen ${i} after "${inputs[i - 1]}", line ${row}:\n  original ${theirs[i]?.[row]}\n  port     ${ours[i]?.[row]}`);
      break;
    }
  }
  console.log({ games: 100, screens, gamesWithADifference: different });
  if (different) process.exitCode = 1;

  const two = { games: 100, screens: 0, junkSent: 0, junkTaken: 0, gamesWithADifference: 0 };
  for (let seed = 1; seed <= two.games; ++seed) {
    const inputs = twoScenario(seed, 1500);
    const ours = replayTwo(seed, inputs);
    const theirs = original(seed, inputs.slice(0, ours.used), 2);
    two.screens += ours.screens.length;
    two.junkSent += ours.sent.length;
    two.junkTaken += inputs.slice(0, ours.used).filter((i) => i.startsWith("O 1 ")).length;
    const count = Math.max(theirs.length, ours.screens.length);
    let bad = JSON.stringify(theirs.sent) !== JSON.stringify(ours.sent);
    if (bad) console.log(`seed ${seed}, junk sent: original ${theirs.sent}, port ${ours.sent}`);
    for (let i = 0; i < count; ++i) {
      if (JSON.stringify(theirs[i]) === JSON.stringify(ours.screens[i])) continue;
      bad = true;
      const row = (theirs[i] ?? []).findIndex((line, n) => line !== ours.screens[i]?.[n]);
      console.log(`seed ${seed}, screen ${i} of ${theirs.length}/${ours.screens.length}, line ${row}:\n  original ${theirs[i]?.[row]}\n  port     ${ours.screens[i]?.[row]}`);
      break;
    }
    if (bad) two.gamesWithADifference++;
  }
  console.log(two);
  if (two.gamesWithADifference) process.exitCode = 1;

  // sr keeps its clock and state from line to line, so each game runs alone.
  let timeStamps = 0;
  let commands = 0;
  let robotDifferences = 0;
  for (let seed = 1; seed <= 20; ++seed) {
    const { transcript, expected } = robotGame(seed);
    const theirs = sampleRobot(transcript);
    timeStamps += expected.length;
    commands += expected.filter((e) => /(Rotate|Left|Right|Drop) /.test(e)).length;
    for (let i = 0; i < Math.max(expected.length, theirs.length); ++i) {
      if (expected[i] === theirs[i]) continue;
      if (++robotDifferences <= 3) console.log(`seed ${seed}, TimeStamp ${i}: sr "${theirs[i]}", port "${expected[i]}"`);
    }
  }
  console.log({ robotGames: 20, timeStamps, commands, robotDifferences });
  if (robotDifferences) process.exitCode = 1;

  if (process.argv.includes("--write")) {
    // A few screens of a few games, straight from the original, for npm test.
    const fixtures = [1, 2, 3, 6, 11, 17].map((seed) => {
      const inputs = scenario(seed, 250);
      const theirs = original(seed, inputs);
      const picks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (theirs.length - 1)));
      return { seed, inputs, screens: picks.map((index) => ({ index, lines: theirs[index] })) };
    });
    writeFileSync(join(here, "../fixtures/screens.json"), `${JSON.stringify(fixtures)}\n`);
    const pairs = [1, 2, 5].map((seed) => {
      const inputs = twoScenario(seed, 500);
      const theirs = original(seed, inputs.slice(0, replayTwo(seed, inputs).used), 2);
      const picks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (theirs.length - 1)));
      return { seed, inputs, sent: theirs.sent, screens: picks.map((index) => ({ index, lines: theirs[index] })) };
    });
    writeFileSync(join(here, "../fixtures/screens_two.json"), `${JSON.stringify(pairs)}\n`);
  }
} finally {
  try {
    rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  } catch {
    console.warn(`left behind (still open in WSL): ${work}`);
  }
}
