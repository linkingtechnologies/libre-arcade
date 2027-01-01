// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from the mouse handlers of src/callbacks.c, the orders of
// src/client.c and the preview functions of lib/map.c (Tim Martin, 2003): what a
// tool highlights while the pointer moves, what it costs, and what it asks of the
// server when the button is released.

import { addSpot, extractSpot } from '../rules/spots.js';
import { landValue } from '../rules/landvalue.js';
import { NO_OWNER } from '../rules/map.js';
import { DEMOLISH, TYPE } from '../rules/objects.js';
import { spotToString } from '../rules/server.js';

/** The tools that are not an object to put down. */
export const ACTION = Object.freeze({
  DEMOLISH, RAISE: -3, LOWER: -4, BUYLAND: -5, BUYALL: -7, SELLLAND: -8, FLATTEN: -10,
});

export const SPECIAL = Object.freeze({ CURSOR: 1, SELECTED: 2, INVALID: 8, SUB: 32 });

export class Tools {
  constructor(server) {
    this.server = server;
    this.map = server.map;
    this.specials = new Uint8Array(this.map.sizex * this.map.sizey);
    this.activity = null;
    this.cost = 0;
    /** The corners a change of height goes through, as { list }. */
    this.heights = { list: null };
    this.pressed = false;
    this.start = [0, 0];
  }

  /** @param activity an object number, one of ACTION, or null for none */
  select(activity) {
    this.activity = activity;
    this.cancel();
  }

  cancel() {
    this.pressed = false;
    this.cost = 0;
    this.heights = { list: null };
    this.specials.fill(0);
  }

  special(x, y) {
    return this.specials[y * this.map.sizex + x] ?? 0;
  }

  /** Whether a corner is among those a flattening would change. */
  listed(x, y) {
    return this.heights.list?.has(x, y) ?? false;
  }

  /** The price written on a square while buying or selling land, or null. */
  price(x, y) {
    const { map, activity } = this;
    const empty = map.objects.isEmptyLand(map.at(x, y));
    const owned = map.ownerBits(x, y) !== NO_OWNER;
    const shown = (activity === ACTION.BUYLAND && empty && !owned)
      || (activity === ACTION.BUYALL && !owned)
      || (activity === ACTION.SELLLAND && empty && owned);
    return shown ? landValue(map, x, y) : null;
  }

  press(x, y) {
    if (this.activity === null) return;
    this.pressed = true;
    this.start = [x, y];
    this.selectedSetup('point', x, y, x, y, SPECIAL.SELECTED);
  }

  /** @param held whether the button is down */
  move(x, y, held) {
    const { activity } = this;
    if (activity === null) return;
    const [startx, starty] = this.start;
    if (activity === ACTION.RAISE || activity === ACTION.LOWER) {
      this.selectedSetup('point', x, y, x, y, SPECIAL.SELECTED);
    } else if (!held) {
      if (!this.pressed) this.cursor(x, y);
    } else if (!this.pressed) {
      // a drag that was cancelled
    } else if (activity === ACTION.FLATTEN) {
      this.selectedSetup('box', startx, starty, x, y, SPECIAL.SELECTED);
      this.heights = { list: null };
      if (this.eachSelected((i, j) => this.flatten(i, j))) {
        this.cost = (this.heights.list?.length ?? 0) * 1000;
      } else {
        this.selectedSetup('box', startx, starty, x, y, SPECIAL.INVALID);
      }
    } else {
      const road = activity >= 0 && activity !== DEMOLISH && this.map.objects.type(activity) === TYPE.ROAD;
      this.selectedSetup(road ? 'line' : 'box', startx, starty, x, y, SPECIAL.SELECTED);
    }
  }

  /** Carries the order out. False when the server refuses it. */
  release(x, y) {
    if (this.activity === null || !this.pressed) return true;
    const orders = this.orders(x, y);
    const done = orders !== null && this.send(orders);
    this.specials.fill(0);
    this.cursor(x, y);
    this.pressed = false;
    return done;
  }

  /** The "set" commands of a release; null when the flattening cannot be done. */
  orders(x, y) {
    const { activity } = this;
    if (activity === ACTION.RAISE || activity === ACTION.LOWER) {
      this.heights = { list: null };
      this.changeSquare(this.heights, x, y, activity === ACTION.RAISE ? 1 : -1);
      return this.heightOrders();
    }
    if (activity === ACTION.FLATTEN) {
      // The original takes one row and one column more here than it showed.
      const [startx, starty] = this.start;
      this.selectedSetup('box', Math.min(startx, x), Math.min(starty, y),
        Math.max(startx, x) + 1, Math.max(starty, y) + 1, SPECIAL.SELECTED);
      const done = this.eachSelected((i, j) => this.flatten(i, j));
      const orders = done ? this.heightOrders() : null;
      this.heights = { list: null };
      return orders;
    }
    const orders = [];
    this.eachSelected((i, j) => {
      const spot = this.spotFor(i, j);
      if (spot) orders.push(`set ${i} ${j} ${spotToString(spot)}`);
      return true;
    });
    return orders;
  }

  send(orders) {
    const { server } = this;
    server.read();
    server.command('txn_start');
    for (const order of orders) server.command(order);
    server.command('txn_commit');
    this.sent = orders;
    return !/^NO /m.test(server.read());
  }

  /** What placeobject_iterator() asks for one square. */
  spotFor(x, y) {
    const { map, activity } = this;
    const owner = this.server.player.number;
    const empty = map.objects.isEmptyLand(map.at(x, y));
    switch (activity) {
      case ACTION.BUYLAND: return empty && this.canBuy(x, y) ? { owner } : null;
      case ACTION.BUYALL: return this.canBuy(x, y) ? { owner } : null;
      case ACTION.SELLLAND: return empty && this.canSell(x, y) ? { owner: NO_OWNER } : null;
      default: return { mapobj: activity };
    }
  }

  canBuy(x, y) {
    return this.map.objects.type(this.map.at(x, y)) !== TYPE.WATER && this.map.ownerBits(x, y) === NO_OWNER;
  }

  canSell(x, y) {
    return this.map.ownerBits(x, y) === this.server.player.number;
  }

  /** map_can_place() for every tool: the cost, or null if it cannot be done. */
  costAt(x, y) {
    const { map, activity } = this;
    const { player, tiles } = this.server;
    const empty = () => map.objects.isEmptyLand(map.at(x, y));
    switch (activity) {
      case ACTION.RAISE:
      case ACTION.LOWER: {
        const holder = { list: null };
        const done = this.changeSquare(holder, x, y, activity === ACTION.RAISE ? 1 : -1);
        return done ? (holder.list?.length ?? 0) * 1000 : null;
      }
      // The original leaves this cost unset.
      case ACTION.FLATTEN: return 0;
      case ACTION.BUYLAND: return empty() && this.canBuy(x, y) ? landValue(map, x, y) : null;
      case ACTION.BUYALL:
        return this.canBuy(x, y) ? (landValue(map, x, y) + tiles.get(map.at(x, y)).cost) | 0 : null;
      case ACTION.SELLLAND: return empty() && this.canSell(x, y) ? -landValue(map, x, y) : null;
      default: {
        // Asking must not change what the rules remember of the last square.
        const last = map.lastSquare;
        const cost = map.canPlace(player, x, y, activity);
        map.lastSquare = last;
        return cost;
      }
    }
  }

  mark(x, y, special) {
    const k = y * this.map.sizex + x;
    if (k < this.specials.length) this.specials[k] = special;
  }

  /** map_set_temporary_box(): the cost of all the blocks of the tool's size. */
  box(x1, y1, x2, y2, yes, no) {
    this.specials.fill(0);
    const [sizex, sizey] = this.server.tiles.size(this.activity);
    const left = Math.min(x1, x2);
    const top = Math.min(y1, y2);
    let right = Math.max(x1, x2);
    let bottom = Math.max(y1, y2);
    let rest = (right - left + 1) % sizex;
    if (rest) right += sizex - rest;
    rest = (bottom - top + 1) % sizey;
    if (rest) bottom += sizey - rest;

    let total = 0;
    for (let x = left; x <= right; x += sizex) {
      for (let y = top; y <= bottom; y += sizey) {
        const cost = this.costAt(x, y);
        total = (total + (cost ?? 0)) | 0;
        for (let i = 0; i < sizex; i++) {
          for (let j = 0; j < sizey; j++) {
            this.mark(x + i, y + j, (cost === null ? no : yes) | (i > 0 || j > 0 ? SPECIAL.SUB : 0));
          }
        }
      }
    }
    return total;
  }

  /**
   * map_set_temporary_line(): along x, then along y. Going towards smaller y the
   * last square is left out, as in the original.
   */
  line(x1, y1, x2, y2, yes, no) {
    this.specials.fill(0);
    let total = 0;
    const one = (x, y) => {
      const cost = this.costAt(x, y);
      total = (total + (cost ?? 0)) | 0;
      this.mark(x, y, cost === null ? no : yes);
    };
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) one(x, y1);
    for (let y = Math.min(y1, y2) + 1; y <= Math.max(y1, y2); y++) one(x2, y);
    return total;
  }

  selectedSet(type, x1, y1, x2, y2, yes) {
    if (type === 'line') this.cost = this.line(x1, y1, x2, y2, yes, SPECIAL.INVALID);
    else if (type === 'box') this.cost = this.box(x1, y1, x2, y2, yes, SPECIAL.INVALID);
    else this.cost = this.box(x1, y1, x1, y1, yes, SPECIAL.INVALID);
  }

  /** All red when there is not the money. */
  selectedSetup(type, x1, y1, x2, y2, yes) {
    this.selectedSet(type, x1, y1, x2, y2, yes);
    if (this.server.player.cash() < this.cost) this.selectedSet(type, x1, y1, x2, y2, SPECIAL.INVALID);
  }

  cursor(x, y) {
    this.selectedSetup('point', x, y, x, y, SPECIAL.CURSOR);
  }

  /** map_temporary_iterate(): stops when visit() says false. */
  eachSelected(visit) {
    const { sizex, sizey } = this.map;
    for (let x = 0; x < sizex; x++) {
      for (let y = 0; y < sizey; y++) {
        const special = this.specials[y * sizex + x];
        if (special & SPECIAL.SELECTED && !(special & SPECIAL.SUB) && !visit(x, y)) return false;
      }
    }
    return true;
  }

  /** Brings the corner of a square to the height where the button was pressed. */
  flatten(x, y) {
    let done = 0;
    this.heights.list?.findWithin(x, y, 0, (i, j, change) => {
      done += change;
      return false;
    });
    const { heights } = this.map;
    const difference = heights.get(...this.start) - (heights.get(x, y) + done);
    for (let i = 0; i < Math.abs(difference); i++) {
      if (!this.changeList(this.heights, x, y, difference > 0 ? 1 : -1)) return false;
    }
    return true;
  }

  /**
   * map_change_height_list(): one step of a corner, and of those around it that
   * would be left two steps away. On failure the list is emptied.
   */
  changeList(holder, x, y, change) {
    const { map } = this;
    if (!map.canChangeHeight(this.server.player, x, y)) {
      holder.list = null;
      return false;
    }
    if (holder.list?.findWithin(x, y, 0, (i, j, other) => other !== change)) return true;

    const moved = (i, j) => map.heights.get(i, j) + (holder.list?.countWithin(i, j, 0) ?? 0) * change;
    const height = moved(x, y) + change;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        if (x + i < 0 || x + i >= map.sizex || y + j < 0 || y + j >= map.sizey || (i === 0 && j === 0)) continue;
        const difference = height - moved(x + i, y + j);
        if (Math.abs(difference) > 1 && !this.changeList(holder, x + i, y + j, Math.sign(difference))) {
          holder.list = null;
          return false;
        }
      }
    }
    addSpot(holder, 'list', x, y, change);
    return true;
  }

  /** map_change_height_square(): raises or lowers the four corners of a square. */
  changeSquare(holder, x, y, change) {
    const corners = this.map.heights.square(x, y);
    let most = corners[0];
    let different = false;
    for (const corner of corners) {
      if (corner !== most) different = true;
      if (change > 0 ? corner > most : corner < most) most = corner;
    }
    if (!different) most += change;
    const [tl, tr, br, bl] = corners;
    const moving = [[tl, x, y], [tr, x + 1, y], [bl, x, y + 1], [br, x + 1, y + 1]];
    return moving.every(([height, i, j]) => height === most || this.changeList(holder, i, j, change));
  }

  /** client_changeheight(): one command for every step of every corner. */
  heightOrders() {
    const { map } = this;
    const orders = [];
    const sent = { list: null };
    for (let spot = extractSpot(this.heights, 'list'); spot; spot = extractSpot(this.heights, 'list')) {
      const { x, y, data: change } = spot;
      const steps = (sent.list?.countWithin(x, y, 0) ?? 0) + 1;
      orders.push(`set ${x} ${y} ${spotToString({
        mapobj: map.at(x, y),
        height: (map.height(x, y) + steps * change) & 255,
        owner: map.ownerBits(x, y),
        extra: map.occupancy(x, y),
      })}`);
      addSpot(sent, 'list', x, y);
    }
    return orders;
  }
}
