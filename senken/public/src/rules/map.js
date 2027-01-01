// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/map.c (Tim Martin, 2003). Squares are addressed as
// y * sizex + x without bounds checks, as in the original: a building placed on
// the last column really does spill over to the first.

import { f32 } from './c.js';
import { TYPE, INVALID, DEMOLISH } from './objects.js';
import { HeightMap } from './heightmap.js';
import { SpotList } from './spots.js';

export const NO_OWNER = 0;
export const SUB = 0x08;
export const NOPOWER = 0x10;
export const NOWATER = 0x20;
const OWNER = 0x07;

export class GameMap {
  constructor(tiles, objects, sizex, sizey, defaultObj) {
    this.tiles = tiles;
    this.objects = objects;
    this.sizex = sizex;
    this.sizey = sizey;
    this.heights = new HeightMap(sizex, sizey);
    this.map = new Uint8Array(sizex * sizey).fill(defaultObj);
    /** Owner in the low three bits, flags in the others. */
    this.marks = new Uint8Array(sizex * sizey);
    this.occupancyOf = new Uint8Array(sizex * sizey);
    this.patronsOf = new Uint8Array(sizex * sizey);
    this.lastSquare = [0, 0, 0, 0];
    this.onObjectChanged = null;
  }

  inside(x, y) {
    return x >= 0 && x < this.sizex && y >= 0 && y < this.sizey;
  }

  at(x, y) {
    return this.map[y * this.sizex + x] ?? 0;
  }

  /** The object of a square, INVALID outside the map. */
  typeAt(x, y) {
    return this.inside(x, y) ? this.map[y * this.sizex + x] : INVALID;
  }

  maptypeAt(x, y) {
    return this.objects.type(this.typeAt(x, y));
  }

  ownerBits(x, y) {
    return (this.marks[y * this.sizex + x] ?? 0) & OWNER;
  }

  owner(x, y) {
    return this.inside(x, y) ? this.ownerBits(x, y) : -1;
  }

  setOwnerBits(x, y, owner) {
    const i = y * this.sizex + x;
    this.marks[i] = (this.marks[i] & ~OWNER) | owner;
  }

  flag(x, y, flag) {
    return ((this.marks[y * this.sizex + x] ?? 0) & flag) !== 0;
  }

  setFlag(x, y, flag) {
    this.marks[y * this.sizex + x] |= flag;
  }

  clearFlag(flag) {
    for (let i = 0; i < this.marks.length; i++) this.marks[i] &= ~flag;
  }

  occupancy(x, y) {
    return this.occupancyOf[y * this.sizex + x] ?? 0;
  }

  setOccupancy(x, y, value) {
    this.occupancyOf[y * this.sizex + x] = value;
  }

  patrons(x, y) {
    return this.patronsOf[y * this.sizex + x] ?? 0;
  }

  height(x, y) {
    return this.heights.get(x, y);
  }

  isLevel(x, y) {
    return this.heights.isLevel(x, y);
  }

  steepness(x, y) {
    const square = this.heights.square(x, y);
    return Math.max(...square) - Math.min(...square);
  }

  /** The variables of the expressions that look at the map. */
  variable(name, x, y) {
    if (name === 'patrons') return this.patrons(x, y);
    if (name === 'students') return this.occupancy(x, y);
    if (name === 'heightdiff') return this.isLevel(x, y) ? 1 : 2;
    const within = /^within-(\d+)-(.*)$/.exec(name);
    if (within) {
      const obj = this.objects.byName(within[2]);
      if (obj === INVALID) return 0;
      return this.within(x, y, Number(within[1]), obj, this.ownerBits(x, y));
    }
    return 0;
  }

  around(x, y) {
    const around = [0, 0, 0, 0];
    if (x - 1 >= 0) around[3] = this.at(x - 1, y);
    if (x + 1 < this.sizex) around[1] = this.at(x + 1, y);
    if (y - 1 >= 0) around[2] = this.at(x, y - 1);
    if (y + 1 < this.sizey) around[0] = this.at(x, y + 1);
    return around;
  }

  /** One square of map_can_place(): the cost, or null if it cannot be done. */
  canPlaceOne(player, x, y, obj) {
    if (obj === DEMOLISH) return this.tiles.get(this.at(x, y)).demolishCost;
    const type = this.objects.type(obj);
    if (type === TYPE.FARM && !this.objects.isEmptyLand(this.at(x, y))) return null;
    if (type === TYPE.WATERUTIL) {
      const range = this.tiles.get(obj).range;
      if (range && !this.withinType(x, y, range, TYPE.WATER, -1)) return null;
    }
    if (!this.objects.isEmptyLand(this.at(x, y))) return null;
    if (player && this.ownerBits(x, y) !== player.number) return null;
    // Outside the map the original keeps the heights of the square tried before.
    this.lastSquare = this.heights.square(x, y) ?? this.lastSquare;
    if (this.tiles.picture(obj, this.around(x, y), this.lastSquare) === null) return null;
    return this.tiles.get(obj).cost;
  }

  /** The cost of the last square, or null if one of the squares cannot be used. */
  canPlace(player, x, y, obj) {
    const [sizex, sizey] = this.tiles.size(obj);
    let cost = 0;
    for (let i = x; i < x + sizex; i++) {
      for (let j = y; j < y + sizey; j++) {
        cost = this.canPlaceOne(player, i, j, obj);
        if (cost === null) return null;
      }
    }
    return cost;
  }

  /** The top left square of the building that covers a square. */
  tileTop(x, y) {
    if (!this.flag(x, y, SUB)) return [x, y];
    const obj = this.at(x, y);
    const [sizex, sizey] = this.tiles.size(obj);
    for (let i = 0; i < sizex; i++) {
      for (let j = 0; j < sizey; j++) {
        if (!this.flag(x - i, y - j, SUB) && this.at(x - i, y - j) === obj) return [x - i, y - j];
      }
    }
    return [x, y];
  }

  setType(x, y, type, force) {
    if (!force && this.canPlace(null, x, y, type) === null) return false;
    let [left, top] = [x, y];
    let obj = type;
    let size;
    let sub = SUB;
    if (type === DEMOLISH) {
      size = this.tiles.size(this.at(x, y));
      if (size[0] > 0 || size[1] > 0) [left, top] = this.tileTop(x, y);
      obj = this.objects.emptyObj;
      sub = 0;
    } else {
      size = this.tiles.size(type);
    }
    for (let i = left; i < left + size[0]; i++) {
      for (let j = top; j < top + size[1]; j++) {
        const k = j * this.sizex + i;
        const old = this.map[k] ?? 0;
        this.map[k] = obj;
        if (i > left || j > top) {
          this.marks[k] |= sub;
        } else {
          this.marks[k] &= ~SUB;
          this.onObjectChanged?.(i, j, old, obj);
        }
      }
    }
    return true;
  }

  /** set_map_byname() */
  setByName(x, y, name, force) {
    return this.setType(x, y, this.objects.byName(name), force);
  }

  canChangeHeight(player, x, y) {
    const squares = [[x, y], [x - 1, y], [x, y - 1], [x - 1, y - 1]].filter(([i, j]) => this.inside(i, j));
    if (squares.some(([i, j]) => !this.objects.isEmptyLand(this.at(i, j)))) return false;
    return !player || squares.every(([i, j]) => this.ownerBits(i, j) === player.number);
  }

  raise(x, y) {
    if (this.canChangeHeight(null, x, y)) this.heights.change(x, y, 1, true);
  }

  /** False when the land cannot go to that owner. */
  setOwner(newOwner, player, x, y, force, landValue) {
    const current = this.ownerBits(x, y);
    if (newOwner === current) return true;
    if (!force && current !== NO_OWNER && newOwner !== NO_OWNER) return false;
    if (this.objects.type(this.at(x, y)) === TYPE.WATER) return false;
    if (player) {
      const value = landValue(x, y);
      if (!player.canAfford(value)) return false;
      if (newOwner === NO_OWNER) player.addMoney('COST_LAND', value);
      else player.reduceMoney('COST_LAND', value);
    }
    this.setOwnerBits(x, y, newOwner);
    return true;
  }

  /**
   * Rings around a square, visiting only the tops of buildings. The radius is the
   * width of the map.
   */
  radial(startx, starty, visit) {
    for (let i = 0; i < this.sizex; i++) {
      for (let x = startx - i; x <= startx + i; x++) {
        this.visitSquare(x, starty - i, visit);
        if (i > 0) this.visitSquare(x, starty + i, visit);
      }
      for (let y = starty - i + 1; y < starty + i; y++) {
        this.visitSquare(startx - i, y, visit);
        this.visitSquare(startx + i, y, visit);
      }
    }
  }

  /** Column by column, visiting only the tops of buildings. */
  columns(visit) {
    for (let x = 0; x < this.sizex; x++) {
      for (let y = 0; y < this.sizey; y++) this.visitSquare(x, y, visit);
    }
  }

  visitSquare(x, y, visit) {
    if (!this.inside(x, y)) return;
    const mark = this.marks[y * this.sizex + x];
    if (mark & SUB) return;
    visit(x, y, mark & OWNER, this.map[y * this.sizex + x]);
  }

  vacancies() {
    let count = 0;
    this.columns((x, y, owner, obj) => {
      const house = this.tiles.house(obj);
      if (house) count += house - this.occupancy(x, y);
    });
    return count;
  }

  /** Whether fn(index) is true for a square of the box around (sx, sy). */
  someIn(sx, sy, dist, fn) {
    const x2 = Math.min(sx + dist, this.sizex - 1);
    const y2 = Math.min(sy + dist, this.sizey - 1);
    for (let x = Math.max(sx - dist, 0); x <= x2; x++) {
      for (let y = Math.max(sy - dist, 0); y <= y2; y++) {
        if (fn(y * this.sizex + x)) return true;
      }
    }
    return false;
  }

  within(sx, sy, dist, obj, owner) {
    return this.someIn(sx, sy, dist, (i) => this.map[i] === obj && (owner < 0 || (this.marks[i] & OWNER) === owner)) ? 1 : 0;
  }

  withinType(sx, sy, dist, type, owner) {
    return this.someIn(sx, sy, dist,
      (i) => this.objects.type(this.map[i]) === type && (owner < 0 || (this.marks[i] & OWNER) === owner));
  }

  density(sx, sy, dist) {
    let count = 0;
    this.someIn(sx, sy, dist, (i) => {
      count += this.occupancyOf[i] + this.tiles.numEmploy(this.map[i]);
      return false;
    });
    return f32(count / (dist * dist));
  }

  /** The two counts below also take one more row and column above and to the left. */
  countIn(sx, sy, dist, fn) {
    let count = 0;
    const x2 = Math.min(sx + dist, this.sizex - 1);
    const y2 = Math.min(sy + dist, this.sizey - 1);
    for (let x = Math.max(sx - dist - 1, 0); x <= x2; x++) {
      for (let y = Math.max(sy - dist - 1, 0); y <= y2; y++) {
        if (fn(this.map[y * this.sizex + x])) count++;
      }
    }
    return count;
  }

  countWithin(sx, sy, dist, obj) {
    return this.countIn(sx, sy, dist, (o) => o === obj);
  }

  countWithinType(sx, sy, dist, type) {
    return this.countIn(sx, sy, dist, (o) => this.objects.type(o) === type);
  }

  /** The tops of the buildings for which wanted(obj) is true, or null if none. */
  find(wanted) {
    let list = null;
    this.columns((x, y, owner, obj) => {
      if (!wanted(obj)) return;
      list ??= new SpotList();
      list.push(x, y, obj);
    });
    return list;
  }

  findType(type) {
    return this.find((obj) => this.objects.type(obj) === type);
  }

  findVacant() {
    let list = null;
    this.columns((x, y, owner, obj) => {
      const house = this.tiles.house(obj);
      if (!house || house - this.occupancy(x, y) <= 0) return;
      list ??= new SpotList();
      list.push(x, y, null);
    });
    return list;
  }

  isSchoolFull(x, y) {
    const places = this.tiles.get(this.at(x, y)).maxStudents;
    return !places || places - this.occupancy(x, y) <= 0;
  }

  isVacant(x, y) {
    const house = this.tiles.house(this.at(x, y));
    return house !== 0 && house - this.occupancy(x, y) > 0;
  }

  isMulti(x, y) {
    const [sizex, sizey] = this.tiles.size(this.at(x, y));
    return sizex > 1 || sizey > 1;
  }

  rent(x, y) {
    if (!this.isVacant(x, y)) return false;
    this.occupancyOf[y * this.sizex + x]++;
    return true;
  }

  unrent(x, y) {
    if (this.tiles.house(this.at(x, y))) this.occupancyOf[y * this.sizex + x]--;
  }

  attendSchool(x, y) {
    if (this.isSchoolFull(x, y)) return false;
    this.occupancyOf[y * this.sizex + x]++;
    return true;
  }

  leaveSchool(x, y) {
    if (this.tiles.get(this.at(x, y)).maxStudents) this.occupancyOf[y * this.sizex + x]--;
  }

  rentOf(x, y) {
    return this.tiles.get(this.at(x, y)).rent;
  }

  patronize(x, y) {
    if (this.patrons(x, y) >= this.tiles.get(this.at(x, y)).maxPatrons) return false;
    this.patronsOf[y * this.sizex + x]++;
    return true;
  }

  upkeep(x, y) {
    return this.tiles.upkeep(this.at(x, y), (name) => this.variable(name, x, y));
  }
}
