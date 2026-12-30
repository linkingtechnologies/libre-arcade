// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Plays the same clicks in the running original and in the port's model and
// compares what is on screen. See README.md.
//
//   node tools/original/oracle.mjs run WORKDIR [scenario ...]
//   node tools/original/oracle.mjs check WORKDIR [--record]
//
// WORKDIR is outside the repository. --record writes test/fixtures/original.json.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVELS } from '../../public/src/levels.js';
import { Round, layout } from '../../public/src/rules.js';
import { solve } from '../../test/solve.js';
import { readLha } from '../lha.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '../..');
const STATES = { empty: 0, purple: 1, blue: 2, yellow: 3, bomb: 9 };

// A repeatable random sequence (mulberry32), so that a run can be planned twice.
function generator(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (random, n) => Math.floor(random() * n);
const UP = { x: 0, y: 0, down: false };

/** A steps file for drive.sh and, for each picture, what the model expects. */
class Plan {
  constructor() {
    this.lines = ['click 0.4', 'sleep 2', 'home'];
    this.shots = [];
    this.levels = LEVELS;
  }

  add(...lines) {
    this.lines.push(...lines);
  }

  button(x, y, pause = 0.5) {
    this.add(`goto ${x} ${y}`, 'click', `sleep ${pause}`);
  }

  letters(text) {
    for (const letter of text) {
      const i = letter.charCodeAt(0) - 65;
      this.button(91 + 24 * (i % 7), 122 + 20 * Math.floor(i / 7), 0.3);
    }
  }

  enter() {
    this.button(235, 182, 2);
  }

  /** From the password screen into level `n`. */
  start(n) {
    this.letters(this.levels[n - 1].code);
    // Kept to tell a lost click from a wrong result.
    // The pointer is moved by counting, so no move may run into a screen's limit:
    // here the limit is y = 192, in the game 204.
    this.add('goto 8 190', 'sleep 1', `shot typed-L${n}`);
    this.enter();
    this.add('home');
    this.number = n;
    this.clicks = [];
    this.round = new Round(this.levels[n - 1], { random: () => 0 });
    this.settle(4);
  }

  /** Back to the password screen; only for a score that is not in the table. */
  leave() {
    this.button(295, 131, 2);
    this.add('click 0.4', 'sleep 2');
  }

  restart() {
    this.button(276, 131, 2);
    this.clicks = [];
    this.round = new Round(this.levels[this.number - 1], { random: () => 0 });
    this.settle(4);
  }

  settle(frames = 60) {
    for (let i = 0; i < frames; i++) this.round.frame(UP);
  }

  /** One click at pixel (dx, dy) of cell (x, y); 8, 8 is its middle. */
  cell(x, y, dx = 8, dy = 8) {
    const origin = layout(this.levels[this.number - 1]);
    const px = origin.x + x * 16 + dx;
    const py = origin.y + y * 16 + dy;
    this.add(`goto ${px} ${py}`, 'click');
    this.clicks.push([px, py]);
    this.round.frame({ x: px, y: py, down: true });
    this.settle(20);
  }

  shot(name, extra = {}) {
    this.add('goto 8 198', 'sleep 2', `shot ${name}`);
    this.settle();
    const level = this.levels[this.number - 1];
    const cells = [];
    for (let y = 1; y <= level.rows; y++) {
      for (let x = 1; x <= level.cols; x++) cells.push([x, y, this.round.cell(x, y)]);
    }
    this.shots.push({ name, number: this.number, level, clicks: [...this.clicks], cells, moves: this.round.moves, ...extra });
  }

  view(name) {
    this.add(`shot ${name}`);
  }
}

const byColours = (colours, order) => LEVELS
  .map((level, i) => ({ level, n: i + 1 }))
  .filter(({ level }) => level.colours === colours && level.cols >= 3 && level.rows >= 3)
  .sort((a, b) => order * (b.level.cols * b.level.rows - a.level.cols * a.level.rows))
  .map(({ n }) => n);

// Levels made for the bomb rules; no level of the main set has any.
const grid = (rows) => rows.map((r) => r.replace(/ /g, ''));
const testLevel = (code, source, target, bombs) => ({
  code,
  cols: source[0].length,
  rows: source.length,
  time: 60,
  par: 40,
  bombs,
  colours: 2,
  source,
  target,
});
const blank = (cols, rows) => Array.from({ length: rows }, () => '0'.repeat(cols));
const BOMB_LEVELS = [
  // One bomb, a second one out of its blast, and a chain of three.
  testLevel('TESTAAAA',
    grid(['0 0 0 0 0 0 0', '0 0 9 1 0 0 0', '0 0 0 1 0 0 0', '1 0 0 0 9 0 0', '0 0 0 0 0 9 0', '0 0 0 0 0 0 9',
      '1 1 0 0 0 0 0']),
    ['1111111', ...blank(7, 6)], 0),
  // Passed without a click: the only difference is a bomb where a block is wanted.
  testLevel('TESTBBBB', grid(['9 0 0', '0 0 0', '0 0 0']), grid(['1 0 0', '0 0 0', '0 0 0']), 0),
];
// Three levels of 11 x 11 whose new bombs are counted.
const CHANCE_LEVELS = [1, 2, 4].map((bombs, i) =>
  testLevel(['TESTCCCC', 'TESTDDDD', 'TESTEEEE'][i], blank(11, 11), ['11111111111', ...blank(11, 10)], bombs));
const APART = [2, 6, 10].flatMap((y) => [2, 6, 10].map((x) => [x, y]));

function encode(level) {
  const record = Buffer.alloc(354);
  record[0] = level.cols + 1;
  record[1] = level.rows + 1;
  record.writeUInt16BE(level.time, 2);
  record.writeUInt16BE(level.par, 4);
  record[6] = level.bombs;
  record[7] = level.colours;
  record.write(level.code, 8, 'latin1');
  for (const [offset, map] of [[16, level.source], [185, level.target]]) {
    map.forEach((row, y) => [...row].forEach((v, x) => (record[offset + (y + 1) * 13 + x + 1] = Number(v))));
  }
  return record;
}

const SCENARIOS = {
  // Random clicks, on and off the map and on the edges of cells.
  random() {
    const plan = new Plan();
    const random = generator(20261230);
    const levels = [...byColours(3, 1).slice(0, 2), byColours(4, 1)[0], byColours(2, 1)[0]];
    for (const [index, n] of levels.entries()) {
      plan.start(n);
      plan.shot(`L${n}-start`, { template: true });
      for (let part = 1; part <= 2; part++) {
        for (let i = 0; i < 9; i++) {
          const { cols, rows } = plan.levels[n - 1];
          const edge = () => [0, 15, 8, pick(random, 16)][pick(random, 4)];
          plan.cell(1 + pick(random, cols), 1 + pick(random, rows), edge(), edge());
        }
        // Just off the left and the right edge of the map: no move.
        const { cols } = plan.levels[n - 1];
        plan.cell(1, 1, -1, 8);
        plan.cell(cols, 2, 16, 8);
        plan.shot(`L${n}-part${part}`);
      }
      if (index === 0) {
        plan.restart();
        plan.shot(`L${n}-restart`);
      }
      if (index < levels.length - 1) plan.leave();
    }
    return plan;
  },

  // A level passed, then the Hall of Shame.
  solve() {
    const plan = new Plan();
    const n = byColours(3, -1)[0];
    plan.start(n);
    plan.shot('solve-start', { template: true });
    const clicks = solve(plan.levels[n - 1]);
    for (const [x, y] of clicks) {
      plan.add(`goto ${layout(plan.levels[n - 1]).x + x * 16 + 8} ${layout(plan.levels[n - 1]).y + y * 16 + 8}`, 'click');
    }
    plan.add('sleep 7');
    plan.view('passed');
    plan.add('click', 'sleep 3', 'goto 295 131', 'click', 'sleep 3');
    plan.view('name-entry');
    plan.letters('AB');
    plan.enter();
    plan.add('sleep 11');
    plan.view('hall-of-shame');
    plan.facts = { level: n, moves: clicks.length, par: plan.levels[n - 1].par };
    return plan;
  },

  // Explosions, on levels put into a copy of the game.
  bombs() {
    const plan = new Plan();
    plan.patch = BOMB_LEVELS;
    plan.levels = [...BOMB_LEVELS, ...LEVELS.slice(BOMB_LEVELS.length)];
    plan.start(1);
    plan.shot('bomb-start', { template: true });
    plan.cell(3, 3);
    plan.shot('bomb-one');
    plan.cell(5, 3);
    plan.shot('bomb-chain');
    plan.cell(3, 2);
    plan.shot('bomb-after');
    plan.leave();
    plan.start(2);
    plan.add('sleep 6');
    plan.view('bomb-ignored');
    return plan;
  },

  // How often a changed cell becomes a bomb.
  chance() {
    const plan = new Plan();
    plan.patch = CHANCE_LEVELS;
    plan.levels = [...CHANCE_LEVELS, ...LEVELS.slice(CHANCE_LEVELS.length)];
    CHANCE_LEVELS.forEach((level, i) => {
      plan.start(i + 1);
      for (const half of ['a', 'b']) {
        for (const [x, y] of APART) {
          plan.add(`goto ${layout(level).x + x * 16 + 8} ${layout(level).y + y * 16 + 8}`, 'click');
        }
        plan.shot(`chance${level.bombs}${half}`, { chance: level.bombs });
        if (half === 'a') plan.restart();
      }
      if (i < CHANCE_LEVELS.length - 1) plan.leave();
    });
    return plan;
  },

  // The screens that are not a board, for pictures.mjs.
  screens() {
    const lines = [
      'shot title', 'sleep 10', 'shot shame', 'click 0.4', 'sleep 2', 'home',
      'goto 115 162', 'sleep 1', 'shot hover-letter',
      // Enter on an empty password: level 1. The last letter pointed at is not typed by the > button.
      'goto 235 182', 'click', 'sleep 2',
      'goto 100 106', 'sleep 1', 'shot hover-cell',
      'goto 238 131', 'sleep 1', 'shot hover-button', 'click', 'sleep 1', 'goto 257 131', 'click', 'sleep 1', 'shot paused',
      'click', 'sleep 1',
    ];
    // Eight clicks that undo each other, then the two that pass: above par.
    const origin = layout(LEVELS[0]);
    for (const [x, y] of [[1, 1], [1, 1], [1, 1], [1, 1], ...solve(LEVELS[0])]) {
      lines.push(`goto ${origin.x + x * 16 + 8} ${origin.y + y * 16 + 8}`, 'click');
    }
    lines.push('sleep 4', 'shot above-par');
    return { lines, shots: [], facts: null };
  },

  // The button held down for ten seconds.
  held() {
    const plan = new Plan();
    plan.start(50);
    // Level 50 starts with yellow blocks: the only template for that colour.
    plan.shot('held-start', { template: true });
    const origin = layout(plan.levels[49]);
    plan.add(`goto ${origin.x + 24} ${origin.y + 24}`, 'begin=$(date +%s.%N)', 'xdotool mousedown 1', 'sleep 10',
      'xdotool mouseup 1', 'echo "$begin $(date +%s.%N)" >"$out/held.txt"', 'goto 8 198', 'sleep 2');
    plan.view('held');
    return plan;
  },
};

const wsl = (path) => resolve(path).replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d) => `/mnt/${d.toLowerCase()}`);

function run(work, names) {
  const files = readLha(readFileSync(join(root, 'reference/overdose.lha')));
  for (const name of names) {
    const plan = SCENARIOS[name]();
    const dir = join(work, name);
    const game = join(dir, 'game');
    const out = join(dir, 'out');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(game, { recursive: true });
    const exe = Buffer.from(files.get('overdose/Overdose'));
    if (plan.patch) {
      const source = readLha(readFileSync(join(root, 'reference/Overdose_src.lha')));
      const at = exe.indexOf(Buffer.from(source.get('overdose/levels/levels.bin')));
      if (at < 0) throw new Error('the levels are not in the executable');
      plan.patch.forEach((level, i) => encode(level).copy(exe, at + 2 + 354 * i));
    }
    writeFileSync(join(game, 'Overdose'), exe);
    writeFileSync(join(game, 'Overdose.Scores'), files.get('overdose/Overdose.Scores'));
    writeFileSync(join(dir, 'steps'), plan.lines.join('\n') + '\n');
    writeFileSync(join(dir, 'expected.json'), JSON.stringify({ shots: plan.shots, facts: plan.facts ?? null, patch: plan.patch ?? [] }));
    const script = join(here, 'drive.sh');
    console.log(`${name}: ${plan.lines.filter((l) => l === 'click' || l.startsWith('click ')).length} clicks`);
    const args = [script, game, out, join(dir, 'steps')];
    if (process.platform === 'win32') {
      execFileSync('wsl', ['-d', process.env.WSL_DISTRO ?? 'Debian', '--', 'sh', ...args.map(wsl)], { stdio: 'inherit' });
    } else {
      execFileSync('sh', args, { stdio: 'inherit' });
    }
  }
}

/** A screen dump as a function from an Amiga pixel of the 212-line screen. */
function screen(path) {
  const data = readFileSync(path);
  const word = (i) => data.readUInt32BE(4 * i);
  const body = data.subarray(word(0) + 12 * word(19));
  const line = word(12);
  const step = word(11) / 8;
  const bgr = word(7) === 0;
  return (x, y) => {
    const o = (86 + 2 * y) * line + (98 + 2 * x) * step;
    return bgr ? [body[o + 2], body[o + 1], body[o]] : [body[o + step - 3], body[o + step - 2], body[o + step - 1]];
  };
}

const block = (at, left, top, size) => {
  const pixels = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) pixels.push(at(left + x, top + y).join('.'));
  return pixels.join(',');
};

// The digits of the panel, right aligned at x (`blitnum`).
const PANEL = { moves: [230, 155], par: [262, 155], level: [294, 155], score: [294, 186] };
const digits = (at, field, count) => {
  const [x, y] = PANEL[field];
  return Array.from({ length: count }, (_, k) => block(at, x - 8 * k, y, 8));
};
const bar = (at) => {
  let filled = 0;
  for (let x = 212; x < 304; x++) {
    const [r, g, b] = at(x, 174);
    if (r > 200 && g > 200 && b < 80) filled++;
  }
  return filled;
};

function check(work, record) {
  const shots = [];
  const facts = {};
  for (const name of Object.keys(SCENARIOS)) {
    const file = join(work, name, 'expected.json');
    if (!existsSync(file)) continue;
    const expected = JSON.parse(readFileSync(file, 'utf8'));
    for (const shot of expected.shots) shots.push({ ...shot, scenario: name, at: screen(join(work, name, 'out', `${shot.name}.xwd`)) });
    facts[name] = expected.facts;
  }
  const cellBlock = (shot, x, y) => {
    const origin = layout(shot.level);
    return block(shot.at, origin.x + 16 * x, origin.y + 16 * y, 16);
  };

  // One picture per state, learnt where the level data says what a cell holds,
  // and one per digit, from the par and level numbers.
  const states = new Map();
  const glyphs = new Map();
  let different = 0;
  for (const shot of shots) {
    if (shot.template) {
      for (const [x, y, v] of shot.cells) {
        if (v === STATES.bomb) continue;
        const pixels = cellBlock(shot, x, y);
        if (states.has(pixels) && states.get(pixels) !== v) throw new Error(`two states look alike in ${shot.name}`);
        states.set(pixels, v);
      }
    }
    for (const [field, value] of [['par', shot.level.par], ['level', shot.number], ['moves', shot.moves]]) {
      if (field === 'moves' && !shot.template) continue;
      digits(shot.at, field, String(value).length).forEach((pixels, k) => glyphs.set(pixels, String(value).at(-1 - k)));
    }
  }
  if (new Set(states.values()).size !== states.size) throw new Error('a state has more than one picture');
  const number = (shot, field) => {
    let text = '';
    for (const pixels of digits(shot.at, field, field === 'score' ? 6 : 3)) {
      if (!glyphs.has(pixels)) break;
      text = glyphs.get(pixels) + text;
    }
    return text;
  };

  // Whatever matches no template can only be a bomb, and then a single picture:
  // bombs are never in a level from the start.
  const others = new Map();
  const recorded = [];
  let cells = 0;
  for (const shot of shots) {
    const seen = shot.cells.map(([x, y]) => {
      const pixels = cellBlock(shot, x, y);
      if (states.has(pixels)) return states.get(pixels);
      // A bomb the level starts with is not drawn: the cell shows the background.
      if (shot.level.source[y - 1][x - 1] !== '9') {
        others.set(pixels, [...(others.get(pixels) ?? []), `${shot.name} ${x},${y}`]);
      }
      return STATES.bomb;
    });
    if (shot.chance) {
      const changed = new Set(APART.flatMap(([x, y]) => [`${x - 1},${y}`, `${x + 1},${y}`, `${x},${y - 1}`, `${x},${y + 1}`]));
      let bombs = 0;
      let wrong = 0;
      shot.cells.forEach(([x, y], i) => {
        if (!changed.has(`${x},${y}`)) wrong += seen[i] !== 0;
        else if (seen[i] === STATES.bomb) bombs++;
        else wrong += seen[i] !== 1;
      });
      different += wrong;
      console.log(`${shot.name}: bomb value ${shot.chance}, ${bombs} bombs in ${changed.size} changed cells, ${wrong} wrong`);
      continue;
    }
    const bad = shot.cells.filter(([, , v], i) => seen[i] !== v);
    const moves = number(shot, 'moves');
    cells += shot.cells.length;
    different += bad.length + (moves !== String(shot.moves));
    console.log(`${shot.name}: ${shot.cells.length - bad.length}/${shot.cells.length} cells, moves ${moves} (model ${shot.moves}), ` +
      `bar ${bar(shot.at)}` + (bad.length ? ` differ at ${JSON.stringify(bad.slice(0, 8))}` : ''));
    if (shot.scenario === 'random') {
      recorded.push({
        level: shot.number,
        clicks: shot.clicks,
        board: Array.from({ length: shot.level.rows }, (_, y) => seen.slice(y * shot.level.cols, (y + 1) * shot.level.cols).join('')),
        moves: Number(moves),
      });
    }
  }
  if (others.size > 1) different += others.size - 1;
  console.log(`${cells} cells compared, ${different} differences, ${others.size} block picture(s) without a template`);
  for (const uses of others.values()) console.log(`  ${uses.length} cells, first ${uses.slice(0, 3).join('; ')}`);

  const view = (scenario, name) => join(work, scenario, 'out', `${name}.xwd`);
  if (existsSync(view('solve', 'passed'))) {
    const shot = { at: screen(view('solve', 'passed')) };
    console.log(`solve: level ${facts.solve.level}, ${facts.solve.moves} moves, par ${facts.solve.par}: ` +
      `score ${number(shot, 'score')}, expected ${500 + 100 * (facts.solve.par - facts.solve.moves)} plus the time bonus`);
  }
  const heldFile = join(work, 'held', 'out', 'held.txt');
  if (existsSync(heldFile)) {
    const [begin, end] = readFileSync(heldFile, 'utf8').trim().split(' ').map(Number);
    const shot = { at: screen(view('held', 'held')) };
    const frames = (end - begin) * 50;
    console.log(`held: ${(end - begin).toFixed(2)} s, moves ${number(shot, 'moves')}, ` +
      `one every 12 frames gives ${Math.ceil(frames / 12)}, every 11 gives ${Math.ceil(frames / 11)}`);
  }
  if (record) {
    if (different) throw new Error('not recording: the model and the original differ');
    writeFileSync(join(root, 'test/fixtures/original.json'), JSON.stringify(recorded, null, 1) + '\n');
    console.log(`${recorded.length} observations written to test/fixtures/original.json`);
  }
}

const [command, work, ...rest] = process.argv.slice(2);
if (command === 'run' && work) run(resolve(work), rest.length ? rest : Object.keys(SCENARIOS));
else if (command === 'check' && work) check(resolve(work), rest.includes('--record'));
else console.log('usage: node tools/original/oracle.mjs run|check WORKDIR [scenario ...] [--record]');
