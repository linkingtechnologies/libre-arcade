// SPDX-License-Identifier: GPL-2.0-or-later
// Shared by the tests and by tools/compare.mjs: drives the engine one pass of
// the original main loop at a time, prints its state in the oracle's format,
// and plays random games.

import { Game, SKILL, STATUS, FRAME_MS, createRng } from '../public/src/engine.js';

const LETTER = { menu: 'm', option: 'o', click: 'k', eliminate: 'e', wrong: 'w', apply: 'a' };

export class Sim {
  constructor(skill, gravity, seed) {
    this.clock = 100000;
    this.game = new Game({ skill, gravity: Boolean(gravity), rand: createRng(seed) });
    this.sounds = '';
    this.levelsDone = 0;
    this.counts = { penalties: 0, shuffles: 0, sets: 0, paths: 0, removals: 0 };
    this.begin();
  }

  collect() {
    for (const e of this.game.takeEvents()) {
      if (e.type === 'sound') {
        const c = LETTER[e.name];
        if (!this.sounds.endsWith(c)) this.sounds += c;
      } else if (e.type === 'level') this.levelsDone++;
      else if (e.type === 'penalty') this.counts.penalties++;
      else if (e.type === 'shuffle') this.counts.shuffles++;
      else if (e.type === 'set') this.counts.sets++;
      else if (e.type === 'path') this.counts.paths++;
      else if (e.type === 'removed') this.counts.removals++;
    }
  }

  begin() {
    this.game.beginFrame(this.clock);
    this.collect();
  }

  end() {
    this.game.endFrame(this.clock);
    this.collect();
    this.clock += FRAME_MS;
  }

  /** Runs one script command and returns the state line the oracle prints for it. */
  run(command) {
    const [op, ...args] = command.split(' ');
    const n = args.map(Number);
    if (op === 'C') this.game.click(n[0], n[1], n[2] === 3 ? 'R' : 'L', this.clock);
    else if (op === 'P') this.game.togglePause(this.clock);
    else if (op === 'J') this.clock += n[0];
    this.collect();
    this.end();
    this.begin();
    if (op === 'W') {
      for (let i = 1; i < n[0] && !this.game.over; i++) {
        this.end();
        this.begin();
      }
    }
    const line = this.dump(this.game.over ? 'OVER' : 'S');
    this.sounds = '';
    return line;
  }

  dump(tag) {
    const g = this.game;
    let cells = '';
    for (let y = 1; y < 11; y++) {
      for (let x = 1; x < 11; x++) {
        const c = g.grid[x][y];
        cells += `${c.status}${c.color}${c.lr},`;
      }
    }
    const since = g.levelStarted ? (this.clock - g.startTimer) >>> 0 : 0;
    let elim = '';
    if (g.skill >= SKILL.HARD) {
      for (let i = 0; i < g.erased; i++) {
        const e = g.eliminated[i];
        elim += `${e.x}.${e.y}.${e.x2}.${e.y2};`;
      }
    }
    return `${tag}|${cells}|hi=${g.highx},${g.highy} score=${g.score} bonus=${g.bonusScore} blocks=${g.blockNum}` +
      ` erased=${g.erased} paths=${g.path.length} since=${since} paused=${g.paused ? 1 : 0} pt=${g.pausedTime}` +
      ` skip=${g.skippedTime} add=${g.addedTime} stop=${g.stopTimer} rnd=${g.randomBlockTime}` +
      ` nowrong=${g.noWrongMoves} combo=${g.combos} sets=${g.sets} nomatch=${g.noMatching} last=${g.lastColor}` +
      ` level=${g.level} ltime=${g.levelTime} best=${g.bestTime} turns=${g.turns} started=${g.levelStarted ? 1 : 0}` +
      `|elim=${elim}|snd=${this.sounds}`;
  }
}

/** Would the engine connect these two blocks right now? Leaves the game as it was. */
export function connects(game, ax, ay, bx, by) {
  const keep = { highx: game.highx, highy: game.highy, turns: game.turns, path: game.path, blockNum: game.blockNum, stopTimer: game.stopTimer, firstBlock: game.firstBlock };
  game.highx = ax;
  game.highy = ay;
  game.turns = 0;
  game.path = [];
  game.firstBlock = false;
  let found = game.skill === SKILL.KIDS || Math.abs(ax - bx) + Math.abs(ay - by) === 1;
  if (!found && !game.enclosed(ax, ay) && !game.enclosed(bx, by)) {
    game.legalMove(bx, by, 0, 0, 0);
    found = game.path.length > 0;
  }
  Object.assign(game, keep);
  return found;
}

export function findPair(game, pick, colour = -1) {
  const blocks = [];
  for (let x = 1; x < 11; x++) {
    for (let y = 1; y < 11; y++) if (game.grid[x][y].status === STATUS.NORM) blocks.push([x, y]);
  }
  if (colour >= 0 && blocks.some(([x, y]) => game.grid[x][y].color === colour)) {
    const same = findAmong(game, pick, blocks.filter(([x, y]) => game.grid[x][y].color === colour));
    if (same) return same;
  }
  return findAmong(game, pick, blocks);
}

function findAmong(game, pick, blocks) {
  const start = Math.floor(pick() * blocks.length);
  for (let i = 0; i < blocks.length; i++) {
    const a = blocks[(start + i) % blocks.length];
    for (const b of blocks) {
      if (b === a || game.grid[a[0]][a[1]].color !== game.grid[b[0]][b[1]].color) continue;
      if (connects(game, ...a, ...b)) return [a, b];
    }
  }
  return null;
}

/**
 * Plays one game with a seeded random player and records the commands.
 * `careless` is the share of actions that are not a good move.
 */
export function playRandomGame({ skill, gravity, seed, commands = 500, careless = 0.25 }) {
  const sim = new Sim(skill, gravity, seed);
  let state = (seed * 7919 + 13) >>> 0;
  const pick = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const int = (n) => Math.floor(pick() * n);
  const script = [];
  const lines = [];
  const send = (command) => {
    if (sim.game.over) return;
    script.push(command);
    lines.push(sim.run(command));
  };
  const clickOn = ([x, y], mistake = false) => {
    const g = sim.game;
    let button = int(2) === 0 ? 1 : 3;
    if (skill === SKILL.INSANE && x > 0 && !mistake) button = g.grid[x][y].lr ? 3 : 1;
    send(`C ${x} ${y} ${button}`);
  };
  while (script.length < commands && !sim.game.over) {
    if (sim.game.paused) {
      if (pick() < 0.3) clickOn([1 + int(10), 1 + int(10)]);
      else if (pick() < 0.4) send(`W ${1 + int(400)}`);
      else send('P');
      continue;
    }
    const roll = pick();
    // careful players chase sets of one colour, which is what scores the bonus
    const pair = roll >= careless ? findPair(sim.game, pick, careless < 0.1 ? sim.game.lastColor : -1) : null;
    if (pair) {
      clickOn(pair[0]);
      if (pick() < 0.2) send(`W ${1 + int(12)}`);
      clickOn(pair[1], pick() < careless / 4);
      if (pick() < 0.35) send(`W ${1 + int(40)}`);
      continue;
    }
    const kind = pick();
    if (kind < 0.55) clickOn([1 + int(10), 1 + int(10)], pick() < 0.5);
    else if (kind < 0.85) send(`W ${1 + int(60)}`);
    else if (kind < 0.93) send('P');
    else if (kind < 0.97) send(`J ${500 + int(3000)}`);
    else send('W 1');
  }
  return { script, lines, sim };
}
