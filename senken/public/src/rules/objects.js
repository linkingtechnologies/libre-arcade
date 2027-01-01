// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/map_item.c (Tim Martin, 2003): the registry of the kinds
// of thing that can stand on a map square.

import { msort } from './c.js';

export const TYPE = Object.freeze({
  EMPTY: 0, ZONING: 1, WATER: 2, HOUSE: 3, ENTERTAINMENT: 4, COMMERCIAL: 5,
  OFFICE: 6, INDUSTRIAL: 7, FARM: 8, ROAD: 9, SCHOOL: 10, POLICE: 11, FIRE: 12,
  HOSPITAL: 13, POWER: 14, WATERUTIL: 15, LANDFILL: 16,
});

export const INVALID = -1;
export const DEMOLISH = 254;
export const MAX_OBJECTS = 256;

export class Objects {
  constructor() {
    this.items = [];
    this.emptyObj = INVALID;
  }

  /** A repeated name gets a new slot; byName() then finds the first. */
  register(name) {
    if (this.items.length >= MAX_OBJECTS) return INVALID;
    this.items.push({ name, type: TYPE.EMPTY });
    return this.items.length - 1;
  }

  setType(obj, typeName) {
    const type = TYPE[typeName.toUpperCase()];
    if (type === undefined) return;
    this.items[obj].type = type;
    if (type === TYPE.EMPTY && this.emptyObj === INVALID) this.emptyObj = obj;
  }

  /**
   * An empty slot is of type EMPTY, and so is INVALID, the object "outside the
   * map": the original reads before its array there and finds a zero. That is why
   * its roads can run off one side of a map and come back on the other.
   */
  type(obj) {
    return this.items[obj]?.type ?? TYPE.EMPTY;
  }

  name(obj) {
    return this.items[obj]?.name ?? '';
  }

  byName(name) {
    const wanted = name.toLowerCase();
    return this.items.findIndex((item) => item.name.toLowerCase() === wanted);
  }

  isEmptyLand(obj) {
    const type = this.type(obj);
    return type === TYPE.EMPTY || type === TYPE.ZONING;
  }

  /** The objects of one type, without a terminator. Not for TYPE.EMPTY. */
  typeList(type, compare) {
    const list = [];
    this.items.forEach((item, obj) => {
      if (item.type === type) list.push(obj);
    });
    return compare ? msort(list, compare) : list;
  }
}
