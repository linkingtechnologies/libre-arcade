// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/mapspot.c (Tim Martin, 2003): lists of map squares.
// Removed squares stay in the list, marked (-1, -1). The original frees a list, and
// sets its pointer to null, only when extract() takes the last square: extract()
// therefore works on a property that holds the list.

import { f32 } from './c.js';

const gone = (item) => item.x === -1 && item.y === -1;

export function distance(dx, dy) {
  return f32(Math.sqrt(dx * dx + dy * dy));
}

export class SpotList {
  constructor() {
    this.items = [];
    this.length = 0;
  }

  push(x, y, data) {
    this.items.push({ x, y, data });
    this.length++;
  }

  /** Marks every entry of a square, or only those with the given data. */
  remove(x, y, data) {
    for (const item of this.items) {
      if (item.x === x && item.y === y && (data === undefined || item.data === data)) {
        item.x = -1;
        item.y = -1;
        this.length--;
      }
    }
  }

  countWithin(x, y, within) {
    if (x < 0 || y < 0) return 0;
    let count = 0;
    for (const item of this.items) {
      if (!gone(item) && distance(item.x - x, item.y - y) <= within) count++;
    }
    return count;
  }

  has(x, y) {
    if (x < 0 || y < 0) return false;
    return this.items.some((item) => item.x === x && item.y === y);
  }

  /** Stops at the first square within the distance for which visit() is true. */
  findWithin(x, y, within, visit) {
    if (x < 0 || y < 0) return false;
    for (const item of this.items) {
      if (gone(item)) continue;
      const dist = distance(item.x - x, item.y - y);
      if (dist <= within && visit(item.x, item.y, item.data, dist)) return true;
    }
    return false;
  }

  forEach(visit) {
    for (const item of this.items) {
      if (!gone(item)) visit(item.x, item.y, item.data);
    }
  }
}

/** Adds to the list in holder[key], making one if there is none. */
export function addSpot(holder, key, x, y, data = null) {
  holder[key] ??= new SpotList();
  holder[key].push(x, y, data);
}

/** Takes the first square of the list in holder[key]; null when there is none. */
export function extractSpot(holder, key) {
  const list = holder[key];
  if (!list) return null;
  const item = list.items.find((entry) => !gone(entry));
  if (!item) return null;
  const spot = { x: item.x, y: item.y, data: item.data };
  item.x = -1;
  item.y = -1;
  list.length--;
  if (list.length === 0) holder[key] = null;
  return spot;
}
