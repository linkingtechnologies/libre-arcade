// SPDX-FileCopyrightText: 2017 Jakub Młokosiewicz (level.cpp)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (JavaScript translation)
// SPDX-License-Identifier: MIT
//
// A level: the map read from its file, the player, and the states from the first message to the way out.
// Times are integers in microseconds; arithmetic that the original does in float is rounded with Math.fround.

const f = Math.fround;

export const [SHOWING_INFO, COUNTING, PLAYING, WON, LOST, AFTER_WON, WANTS_TO_EXIT, EXITING] = [0, 1, 2, 3, 4, 5, 6, 7];

// The way the player faces, clockwise; also the order of the sides.
export const [TOP, RIGHT, BOTTOM, LEFT] = [0, 1, 2, 3];
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

const SYMBOLS = {
  '|': 'vertical', '-': 'horizontal', '\\_': 'upRight', '_/': 'leftUp', '/~': 'downRight', '~\\': 'leftDown',
  '-v-': 'closedTop', '-|': 'closedRight', '-^-': 'closedBottom', '|-': 'closedLeft', '+': 'all',
};
const FUNCTIONS = { '': 'normal', s: 'start', f: 'finish', d: 'deactivator', t: 'teleport' };

// Which sides of a tile can be left, as [top, right, bottom, left].
export const SIDES = {
  vertical: [1, 0, 1, 0], verticalOpenedTop: [1, 0, 0, 0], verticalOpenedBottom: [0, 0, 1, 0],
  horizontal: [0, 1, 0, 1], horizontalOpenedLeft: [0, 0, 0, 1], horizontalOpenedRight: [0, 1, 0, 0],
  upRight: [1, 1, 0, 0], leftUp: [1, 0, 0, 1], downRight: [0, 1, 1, 0], leftDown: [0, 0, 1, 1],
  closedTop: [0, 1, 1, 1], closedRight: [1, 0, 1, 1], closedBottom: [1, 1, 0, 1], closedLeft: [1, 1, 1, 0],
  all: [1, 1, 1, 1],
};

export const COUNTING_SECONDS = 3;
const END_SECONDS = 1.5;
const TELEPORT_SECONDS = f(0.1);

export const seconds = (since, now) => f(f(now - since) / 1000000);

const key = (row, column) => `${row},${column}`;

// The fields of a level file, in the order the original keeps them: by row, then by column.
export function parseLevel(text) {
  const fields = new Map();
  text.split('\n').forEach((line, row) => {
    const chunks = line.replace(/[\s\uFEFF]/g, '').split(']').filter(Boolean);
    chunks.forEach((chunk, column) => {
      if (chunk[0] !== '[') throw new Error(`[ expected in row ${row + 1}`);
      const [type, func = '', id = '', durability = '', dangerous = ''] = chunk.slice(1).split(';');
      if (type === 'x') return;
      const [name, data = ''] = func.split('|');
      if (!(type in SYMBOLS) || !(name in FUNCTIONS)) throw new Error(`unknown field in row ${row + 1}: ${chunk}`);
      fields.set(key(row, column), {
        row, column, look: SYMBOLS[type], func: FUNCTIONS[name], data, id,
        durability: durability ? Number.parseInt(durability, 10) : 1, dangerous: dangerous === 'd',
      });
    });
  });
  return new Map([...fields].sort(([, a], [, b]) => a.row - b.row || a.column - b.column));
}

// Turns the dead ends of straight tracks into end pieces (the original leaves the other shapes alone).
function closeBorders(map) {
  const has = (row, column) => map.has(key(row, column));
  for (const field of map.values()) {
    const { row, column } = field;
    if (field.look === 'vertical') {
      if (!has(row - 1, column)) field.look = 'verticalOpenedBottom';
      else if (!has(row + 1, column)) field.look = 'verticalOpenedTop';
    } else if (field.look === 'horizontal') {
      if (!has(row, column - 1)) field.look = 'horizontalOpenedRight';
      else if (!has(row, column + 1)) field.look = 'horizontalOpenedLeft';
      if (map.get(key(row, column - 1))?.look === 'closedRight') field.look = 'horizontalOpenedRight';
    }
  }
}

function tintOf(field) {
  if (field.dangerous) return [255, 150, 150];
  if (field.durability > 1) return [255, 255, 150];
  if (field.func === 'deactivator') return [150, 255, 255];
  if (field.func === 'teleport') return [255, 150, 255];
  return [255, 255, 255];
}

export class Level {
  constructor(text, lifetime, sound = null) {
    this.lifetime = f(lifetime);
    this.sound = sound;
    this.map = parseLevel(text);
    closeBorders(this.map);
    this.hero = { x: 0, y: 0, face: TOP };
    for (const field of this.map.values()) {
      const tint = tintOf(field);
      Object.assign(field, {
        tint, firstTint: tint, alpha: 255, active: true, stepped: 0, fenced: field.dangerous && field.func !== 'finish',
      });
      if (field.func === 'start') Object.assign(this.hero, { x: field.column, y: field.row });
    }
    this.state = SHOWING_INFO;
    this.teleporting = null;
  }

  field(x, y) {
    return this.map.get(key(y, x));
  }

  press(name, now) {
    if (name === 'Escape') this.change(WANTS_TO_EXIT, now);
    if (this.state === SHOWING_INFO) {
      if (name === 'Return' || name === 'Space') this.change(COUNTING, now);
    } else if (this.state === PLAYING) {
      if (name === 'Left' || name === 'A') this.turn(3);
      else if (name === 'Right' || name === 'D') this.turn(1);
      else if (name === 'Up' || name === 'W') this.move(false, now);
      else if (name === 'Down' || name === 'S') this.move(true, now);
    }
  }

  turn(quarters) {
    if (!this.teleporting) this.hero.face = (this.hero.face + quarters) % 4;
  }

  move(backwards, now) {
    if (this.teleporting) return false;
    const side = backwards ? (this.hero.face + 2) % 4 : this.hero.face;
    if (!SIDES[this.field(this.hero.x, this.hero.y).look][side]) return false;
    const x = this.hero.x + STEPS[side][0];
    const y = this.hero.y + STEPS[side][1];
    const target = this.field(x, y);
    // One tile of level 5 is open towards nothing: the original closes with an error there, here the step is refused.
    if (!target || target.dangerous) return false;
    this.hero.x = x;
    this.hero.y = y;
    this.stepOn(target, now);
    return true;
  }

  stepOn(field, now) {
    field.durability -= 1;
    if (field.durability === 0) field.stepped = now;
  }

  change(state, now) {
    this.state = state;
    this.since = now;
    if (state === PLAYING) this.stepOn(this.field(this.hero.x, this.hero.y), now);
    if (state === WON) this.sound?.effect('completed', now);
    if (state === LOST) this.sound?.effect('over', now);
  }

  // One frame. Returns 'finished' or 'menu' when the level is over.
  update(now) {
    if (this.state >= PLAYING) this.fade(now);
    const elapsed = () => seconds(this.since, now);
    switch (this.state) {
      case COUNTING:
        if (elapsed() >= COUNTING_SECONDS) this.change(PLAYING, now);
        break;
      case PLAYING:
        this.play(now);
        break;
      case WON:
        if (elapsed() >= END_SECONDS) this.change(AFTER_WON, now);
        break;
      case AFTER_WON:
        return 'finished';
      case LOST:
        if (elapsed() >= END_SECONDS) this.change(EXITING, now);
        break;
      case WANTS_TO_EXIT:
        this.change(EXITING, now);
        break;
      case EXITING:
        return 'menu';
      default:
    }
    return null;
  }

  fade(now) {
    for (const field of this.map.values()) {
      if (field.durability <= 0 && field.active) {
        let spent = seconds(field.stepped, now);
        if (spent >= this.lifetime) {
          field.active = false;
          spent = this.lifetime;
        }
        field.alpha = Math.trunc(f(255 * f(1 - f(spent / this.lifetime))));
      } else if (field.durability === 1 && !field.dangerous && field.func === 'normal') {
        field.tint = [255, 255, 255];
        field.alpha = 255;
      }
      if (!field.dangerous) field.fenced = false;
    }
  }

  play(now) {
    const current = this.field(this.hero.x, this.hero.y);
    if (!current.active) return this.change(LOST, now);
    if (current.func === 'finish') return this.change(WON, now);
    const named = () => [...this.map.values()].find((field) => field.id === current.data);
    if (current.func === 'deactivator') {
      const target = named();
      if (target) target.dangerous = false;
    } else if (current.func === 'teleport') {
      if (this.teleporting) {
        if (seconds(this.teleporting.since, now) >= TELEPORT_SECONDS) {
          const { target } = this.teleporting;
          this.hero.x = target.column;
          this.hero.y = target.row;
          this.stepOn(target, now);
          this.teleporting = null;
        }
      } else {
        const target = named();
        if (target) this.teleporting = { target, since: now };
      }
    }
    return undefined;
  }
}
