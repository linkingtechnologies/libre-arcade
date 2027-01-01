// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/tiles.c (Tim Martin, 2003): tiles.data, the description of
// every kind of object. The picture names are kept as they are, for drawing.

import { words, atoi, isSpace, f32, i16 } from './c.js';
import { parseWords, evaluate } from './function.js';

export const SKILLS = 5;

export const LABOR = Object.freeze([
  { name: 'No education', id: 'N', edlevel: 0, salary: 18000 },
  { name: 'Unskilled', id: 'U', edlevel: 8, salary: 25000 },
  { name: 'Blue collar', id: 'B', edlevel: 12, salary: 30000 },
  { name: 'Professional', id: 'P', edlevel: 16, salary: 50000 },
  { name: 'Expert', id: 'E', edlevel: 20, salary: 75000 },
]);

const NEIGHBOURS = Object.freeze({ NONE: 0, ABOVE: 1, RIGHT: 2, LEFT: 4, BELOW: 8, ALL_DIRS: 15 });

const NUMBERS = Object.freeze({
  COST: 'cost', RENT: 'rent', LIVE: 'live', DEMOLISHCOST: 'demolishCost',
  STUDENTS: 'maxStudents', MAXPATRONS: 'maxPatrons', RANGE: 'range',
  PATRONPERC: 'patronPercent', POWERUSE: 'powerUse', WATERUSE: 'waterUse',
  CAPACITY: 'capacity',
});

const FUNCTIONS = Object.freeze({
  UPKEEP: 'upkeep', REVENUE: 'revenue', LANDVALUE: 'landValue', PRODUCTION: 'production',
});

function blank(size) {
  const tile = {
    labor: [0, 0, 0, 0, 0], sizex: size, sizey: size,
    upkeep: null, revenue: null, landValue: null, production: null,
    dir: new Array(16).fill(null), slopes: new Array(256).fill(null),
  };
  for (const key of Object.values(NUMBERS)) tile[key] = 0;
  return tile;
}

const NOTHING = Object.freeze(blank(0));

/** Returns the slope the picture is first drawn for, or null if it is not used. */
function addPicture(tile, kind, picture) {
  if (picture === undefined) return null;
  const upper = kind.toUpperCase();
  if (!upper.startsWith('SLOPE')) {
    let mask = 0;
    for (const part of upper.split('|')) mask |= NEIGHBOURS[part] ?? -1;
    if (mask < 0) return null;
    tile.dir[mask] = picture;
    return 0;
  }
  if (upper === 'SLOPEALL') {
    tile.slopes.fill(picture);
    return 0;
  }
  const digits = kind.slice(5);
  if (digits.length !== 4) return null;
  const [tl, tr, bl, br] = [...digits].map((d) => d.charCodeAt(0) - 48);
  const slope = (tl << 6) + (tr << 4) + (bl << 2) + br;
  tile.slopes[slope] = picture;
  return slope;
}

/** slope_image_height(): how tall the box of a sloping square is. */
function slopeHeight(slope) {
  const heights = [0, 32, 32, 64].map((base, i) => base - ((slope >> (6 - 2 * i)) & 3) * 16);
  return Math.max(...heights) - Math.min(...heights);
}

/** A picture name of tiles.data: a file, a file to repeat (%) or a colour (#). */
function describe(name, tile, slope) {
  if (name.startsWith('#')) {
    return { colour: [1, 3, 5].map((i) => parseInt(name.slice(i, i + 2), 16)), pattern: false, file: null };
  }
  const pattern = name.startsWith('%');
  return {
    colour: null,
    pattern,
    file: pattern ? name.slice(1) : name,
    width: 64 * tile.sizex + 64 * tile.sizey,
    height: slope ? slopeHeight(slope) : 32 * tile.sizex + 32 * tile.sizey,
  };
}

const shapeId = (name) => (name.startsWith('#') ? name : name.replace(/^%/, '').toLowerCase());

function parseLabor(tile, args) {
  for (const arg of args) {
    const match = /^(\d+)(.)$/.exec(arg);
    if (!match) continue;
    const skill = LABOR.findIndex((group) => group.id === match[2]);
    if (skill >= 0) tile.labor[skill] = i16(Number(match[1]));
  }
}

export class Tiles {
  constructor(text, objects, rand) {
    this.objects = objects;
    this.rand = rand;
    this.list = [];
    this.count = 0;
    /** What the pictures are: the first line that names one decides its size. */
    this.shapes = new Map();
    let obj = 0;
    for (const line of text.split('\n')) {
      let at = 0;
      while (isSpace(line[at])) at++;
      if (at >= line.length || line[at] === '#') continue;
      const colon = line.indexOf(':', at);
      if (colon < 0) continue;
      const name = line.slice(at, colon).toUpperCase();
      const args = words(line.slice(colon + 1));
      if (!args.length) continue;
      if (name === 'OBJECT') {
        obj = objects.register(args[0]);
        this.count = Math.max(this.count, obj + 1);
        this.list[obj] = blank(1);
        continue;
      }
      const tile = this.list[obj];
      if (name === 'TYPE') objects.setType(obj, args[0]);
      else if (name === 'TILE') {
        const slope = addPicture(tile, args[0], args[1]);
        if (slope !== null && !this.shapes.has(shapeId(args[1]))) {
          this.shapes.set(shapeId(args[1]), describe(args[1], tile, slope));
        }
      }
      else if (name === 'LABOR') parseLabor(tile, args);
      else if (name === 'SIZE') {
        const size = /^(\d)x(\d)/.exec(args[0]);
        if (size) [tile.sizex, tile.sizey] = [Number(size[1]), Number(size[2])];
      } else if (NUMBERS[name]) tile[NUMBERS[name]] = atoi(args[0]);
      else if (FUNCTIONS[name]) tile[FUNCTIONS[name]] = parseWords(args);
    }
  }

  get(obj) {
    return this.list[obj] ?? NOTHING;
  }

  /** What a name returned by picture() stands for. */
  shape(name) {
    return this.shapes.get(shapeId(name));
  }

  house(obj) {
    return obj < 0 || obj >= this.count ? 0 : this.get(obj).live;
  }

  size(obj) {
    if (obj < 0 || obj >= this.count) return [1, 1];
    const tile = this.get(obj);
    return [tile.sizex, tile.sizey];
  }

  employ(obj) {
    return this.get(obj).labor;
  }

  numEmploy(obj) {
    const labor = this.get(obj).labor;
    return labor[0] + labor[1] + labor[2] + labor[3] + labor[4];
  }

  patronPercent(obj) {
    return f32(this.get(obj).patronPercent / 100);
  }

  upkeep(obj, getVariable) {
    return evaluate(this.get(obj).upkeep, getVariable, this.rand);
  }

  revenue(obj, getVariable) {
    return evaluate(this.get(obj).revenue, getVariable, this.rand);
  }

  production(obj, getVariable) {
    return evaluate(this.get(obj).production, getVariable, this.rand);
  }

  landValue(obj, getVariable) {
    return evaluate(this.get(obj).landValue, getVariable, this.rand);
  }

  /**
   * Whether there is a picture for an object on a square: it decides whether the
   * object can be built there at all.
   * @param around the four neighbours: above, right, below, left
   * @param square the four corner heights: top left, top right, bottom right, bottom left
   */
  picture(obj, around, square) {
    const [tl, tr, br, bl] = square;
    if (tl === tr && tl === bl && tl === br) {
      if (obj > this.count || obj < 0) return null;
      let mask = 0;
      if (around[0] === obj) mask |= NEIGHBOURS.ABOVE;
      if (around[2] === obj) mask |= NEIGHBOURS.BELOW;
      if (around[1] === obj) mask |= NEIGHBOURS.RIGHT;
      if (around[3] === obj) mask |= NEIGHBOURS.LEFT;
      const tile = this.get(obj);
      return tile.dir[mask] ?? tile.dir[0];
    }
    const lowest = Math.min(tl, tr, bl, br);
    // Four steps or more: the original ends up on the last neighbour picture.
    if (Math.max(tl, tr, bl, br) - lowest >= 4) return this.get(obj).dir[15];
    const slope = ((tl - lowest) << 6) + ((tr - lowest) << 4) + ((bl - lowest) << 2) + (br - lowest);
    return this.get(obj).slopes[slope];
  }
}
