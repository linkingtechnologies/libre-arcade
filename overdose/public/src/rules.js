// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The rules and the timing of Overdose 1.00, ported from the Blitz Basic source
// by Matthijs Hollemans (public domain). Names in comments are the original's.
// Time is counted in frames of the PAL Amiga, 50 a second. See specs/port-map.md.

export const EMPTY = 0;
export const BOMB = 9;
export const EXPLODED = 10;

export const FRAMES_PER_SECOND = 50;
export const CLICK_DELAY = 10;
export const BAR_LENGTH = 92;
export const NAME_LENGTH = 16;
export const CODE_LENGTH = 8;
export const PLACES = 10;

const STRIDE = 13;
// Last step of each animation: a cell stops moving once it is past this.
const LAST = { [EMPTY]: 18, 1: 36, 2: 54, 3: 72, [BOMB]: 90, [EXPLODED]: 124 };
// First step of the animation of a cell that has just changed.
const CHANGE = { [EMPTY]: 1, 1: 19, 2: 37, 3: 55, [BOMB]: 73 };
// The shorter animation with which the blocks appear when a level starts.
const APPEAR = { [EMPTY]: 17, 1: 35, 2: 53, 3: 71 };
const EXPLOSION = 91;

const run = (from, shapes) => shapes.flatMap((shape, i) => [[from + 2 * i, shape], [from + 2 * i + 1, shape]]);
const span = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + i * Math.sign(b - a));

/** canim(): the block shape drawn at each step; every shape lasts two frames. */
export const ANIMATION = Object.freeze(Object.fromEntries([
  ...run(1, [...span(9, 16), 0]),
  ...run(19, [...span(16, 9), 1]),
  ...run(37, [...span(16, 9), 2]),
  ...run(55, [...span(16, 9), 3]),
  ...run(73, [...span(16, 9), 4]),
  ...run(91, [...span(17, 32), 0]),
]));

/** Where the two maps sit on the 320 x 212 screen; cell (1, 1) is top left. */
export function layout(level) {
  return {
    x: 106 - (level.cols + 2) * 8,
    y: 106 - (level.rows + 2) * 8,
    targetX: 258 - (level.cols + 2) * 4,
    targetY: 62 - (level.rows + 2) * 4,
  };
}

/** The five buttons, as `ShapesHit` rectangles. */
export const BUTTONS = Object.freeze([
  { name: 'iconify', x: 212, y: 124 },
  { name: 'sound', x: 231, y: 124 },
  { name: 'pause', x: 250, y: 124 },
  { name: 'restart', x: 269, y: 124 },
  { name: 'exit', x: 288, y: 124 },
].map((b) => Object.freeze({ ...b, width: 15, height: 15 })));

/**
 * One attempt at a level: `.initlevel` and the `.main` loop.
 *
 * `random` is only used by bombs. `frame(pointer)` advances one frame with the
 * mouse at {x, y} in screen pixels and `down` for the left button.
 */
export class Round {
  constructor(level, { random = Math.random } = {}) {
    this.level = level;
    this.random = random;
    this.width = level.cols + 1;
    this.height = level.rows + 1;
    this.source = new Uint8Array(STRIDE * STRIDE);
    this.target = new Uint8Array(STRIDE * STRIDE);
    this.changes = new Uint8Array(STRIDE * STRIDE);
    for (let y = 1; y <= level.rows; y++) {
      for (let x = 1; x <= level.cols; x++) {
        this.source[y * STRIDE + x] = Number(level.source[y - 1][x - 1]);
        this.target[y * STRIDE + x] = Number(level.target[y - 1][x - 1]);
      }
    }
    for (let y = 0; y <= this.height; y++) {
      for (let x = 0; x <= this.width; x++) {
        this.changes[y * STRIDE + x] = APPEAR[this.source[y * STRIDE + x]] ?? 0;
      }
    }
    this.moves = 0;
    this.clicked = false;
    this.delay = 0;
    this.barFrames = 0;
    this.bar = 0;
    this.outOfTime = false;
    this.sound = true;
    this.finished = false;
  }

  cell(x, y) {
    return this.source[y * STRIDE + x];
  }

  wanted(x, y) {
    return this.target[y * STRIDE + x];
  }

  inside(x, y) {
    return x > 0 && x < this.width && y > 0 && y < this.height;
  }

  /** `explode{}`: nine cells, and every bomb among them in turn. */
  explode(x, y) {
    const set = (at) => {
      this.source[at] = EXPLODED;
      this.changes[at] = EXPLOSION;
    };
    set(y * STRIDE + x);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const at = (y + dy) * STRIDE + x + dx;
        if (this.source[at] === BOMB) this.explode(x + dx, y + dy);
        set(at);
      }
    }
  }

  /** `changecell{}`: the next colour, or a new bomb. Exploding cells stay. */
  change(x, y) {
    const at = y * STRIDE + x;
    if (this.source[at] === EXPLODED) return;
    if (!this.inside(x, y)) {
      this.source[at] = EMPTY;
    } else if (Math.floor(this.random() * this.level.bombs * 2) === 1) {
      this.source[at] = BOMB;
      this.changes[at] = CHANGE[BOMB];
    } else {
      this.source[at] = (this.source[at] + 1) % this.level.colours;
      this.changes[at] = CHANGE[this.source[at]];
    }
  }

  /** A click on cell (x, y): its four neighbours react, not the cell itself. */
  press(x, y) {
    const around = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
    let explosions = 0;
    for (const [cx, cy] of around) {
      if (this.cell(cx, cy) === BOMB) {
        this.explode(cx, cy);
        explosions++;
      }
    }
    for (const [cx, cy] of around) this.change(cx, cy);
    this.moves = Math.min(this.moves + 1, 999);
    return explosions;
  }

  /** `.showsmap`: what to draw this frame, as {x, y, shape}. */
  animate() {
    const draws = [];
    for (let y = 1; y < this.height; y++) {
      for (let x = 1; x < this.width; x++) {
        const at = y * STRIDE + x;
        if (!this.changes[at]) continue;
        const value = this.source[at];
        if (this.changes[at] > LAST[value]) {
          this.changes[at] = 0;
          if (value === EXPLODED) this.source[at] = EMPTY;
        }
        if (this.changes[at]) {
          draws.push({ x, y, shape: ANIMATION[this.changes[at]] });
          this.changes[at]++;
        }
      }
    }
    return draws;
  }

  /** `comparemaps{}`: bombs are ignored, and nothing may still be moving. */
  matches() {
    for (let y = 1; y < this.height; y++) {
      for (let x = 1; x < this.width; x++) {
        const at = y * STRIDE + x;
        if (this.source[at] !== BOMB && (this.source[at] !== this.target[at] || this.changes[at])) return false;
      }
    }
    return true;
  }

  /** The time bar of `.showstatus`: one pixel every time / 2 + 1 frames. */
  tick() {
    if (this.outOfTime) return;
    this.barFrames++;
    if (this.barFrames > Math.floor(this.level.time / 2)) {
      this.barFrames = 0;
      this.bar++;
      if (this.bar === BAR_LENGTH) this.outOfTime = true;
    }
  }

  /** The cell under the pointer, clamped to the map, and whether it is on it. */
  cellAt(px, py) {
    const origin = layout(this.level);
    const x = Math.trunc((px - origin.x) / 16);
    const y = Math.trunc((py - origin.y) / 16);
    const cx = Math.min(Math.max(x, 1), this.level.cols);
    const cy = Math.min(Math.max(y, 1), this.level.rows);
    return { x: cx, y: cy, inside: cx === x && cy === y };
  }

  /** `.doplayer`: the pointer and the left button. Returns what happened. */
  input({ x, y, down }) {
    const events = [];
    if (!down) return events;
    const at = this.cellAt(x, y);
    if (at.inside) {
      events.push({ type: 'block' });
      for (let n = this.press(at.x, at.y); n > 0; n--) events.push({ type: 'explosion' });
      this.clicked = true;
    }
    for (const b of BUTTONS) {
      if (x < b.x || x >= b.x + b.width || y < b.y || y >= b.y + b.height) continue;
      if (b.name === 'sound') {
        this.sound = !this.sound;
        this.clicked = true;
      }
      events.push({ type: 'button', name: b.name });
    }
    return events;
  }

  /** One turn of the `.main` loop. */
  frame(pointer) {
    if (this.finished) return { draws: [], events: [] };
    const draws = this.animate();
    let events = [];
    if (this.matches()) {
      this.finished = true;
    } else {
      this.tick();
      if (!this.clicked) {
        events = this.input(pointer);
      } else if (++this.delay > CLICK_DELAY) {
        this.delay = 0;
        this.clicked = false;
      }
    }
    return { draws, events };
  }
}

/**
 * `.nextlevel`: a level passes only within par. `points` is what it adds to the
 * score: 500, 100 a move under par and 10 a pixel left on the time bar.
 */
export function result(round) {
  const { moves, bar, level } = round;
  if (moves > level.par) return { passed: false, points: 0, bonus: 0 };
  const bonus = 10 * (BAR_LENGTH - bar);
  return { passed: true, points: 500 + 100 * (level.par - moves) + bonus, bonus };
}

/** `.options`: the level a password starts at; any other text gives level 1. */
export function levelForCode(levels, code) {
  const n = levels.findIndex((l) => l.code === code);
  return n < 0 ? 1 : n + 1;
}

/** `getname{}`: one button of the letter board ('<' rubs out, '>' ends). */
export function typeLetter(text, key, length) {
  if (key === '>') return { text, done: true };
  if (key === '<') return { text: text.slice(0, -1), done: false };
  return { text: text.length < length ? text + key : text, done: false };
}

/** The Hall of Shame a new player finds. */
export function newHallOfShame() {
  return Array.from({ length: PLACES }, () => ({ name: 'NOBODY'.padEnd(NAME_LENGTH), score: 0 }));
}

/**
 * `checkhiscore{}`: makes room for a score that beats one in the table and
 * returns the table and the place, or place -1.
 */
export function placeScore(table, score) {
  const place = table.findIndex((entry) => score > entry.score);
  if (place < 0) return { table, place };
  const next = [...table.slice(0, place), { name: ''.padEnd(NAME_LENGTH), score }, ...table.slice(place)];
  return { table: next.slice(0, PLACES), place };
}

/** `.dohiscores`: writes the typed name in its place. */
export function signScore(table, place, name) {
  return table.map((entry, i) => (i === place ? { ...entry, name: name.padEnd(NAME_LENGTH) } : entry));
}
