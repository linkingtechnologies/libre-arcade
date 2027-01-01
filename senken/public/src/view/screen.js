// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from src/screen.c (Tim Martin, 2003): which part of the map is on
// the screen, turned which way, and in which order its squares are drawn.

const half = (n) => Math.trunc(n / 2);
const clamp = (n, high) => Math.min(Math.max(n, 0), high);

export const MIN_TILE = 8;
export const MAX_TILE = 128;

export class Screen {
  constructor(map, width, height) {
    this.map = map;
    this.width = width;
    this.height = height;
    this.x = 0;
    this.y = 0;
    this.tilex = 64;
    this.tiley = 32;
    this.tileheight = 8;
    this.dirview = 0;
  }

  /** 0 is the closest view; the game starts at 1. */
  get level() {
    return Math.log2(MAX_TILE / this.tilex);
  }

  /** Where the box of a square starts, on the whole map. */
  toScreen(x, y) {
    const lastx = this.map.sizex - 1;
    const lasty = this.map.sizey - 1;
    const wide = this.tilex / 2;
    const tall = this.tiley / 2;
    switch (this.dirview) {
      case 1: return [(lastx + lasty - x - y) * wide, (lasty + x - y) * tall];
      case 2: return [(lastx - x + y) * wide, (lasty + lasty - x - y) * tall];
      case 3: return [(x + y) * wide, (lastx - x + y) * tall];
      default: return [(lasty + x - y) * wide, (x + y) * tall];
    }
  }

  /** The square under a point, roughly, for choosing what to draw. */
  nominal(sx, sy) {
    const lastx = this.map.sizex - 1;
    const lasty = this.map.sizey - 1;
    const across = Math.trunc(sx / this.tilex);
    const down = Math.trunc(sy / this.tiley);
    let x;
    let y;
    switch (this.dirview) {
      case 1:
        x = -across - down + half(lastx) + lasty;
        y = -across + down + half(lastx);
        break;
      case 2:
        x = -across - down + lastx + half(lasty);
        y = across - down + half(lasty);
        break;
      case 3:
        x = across - down + half(lastx);
        y = across + down - half(lastx);
        break;
      default:
        x = across + down - half(lasty);
        y = -across + down + half(lasty);
    }
    return [clamp(x, this.map.sizex - 1), clamp(y, this.map.sizey - 1)];
  }

  /**
   * The squares to draw, the farthest first, each with its place in the window:
   * screen_map_iterate() and screen_is_square_viewable().
   */
  eachSquare(visit) {
    const { sizex, sizey } = this.map;
    const middle = this.x + half(this.width);
    const above = this.nominal(middle, this.y - half(this.height));
    const below = this.nominal(middle, this.y + half(3 * this.height));
    let x;
    let y;
    let minx;
    let miny;
    let maxx;
    let maxy;
    let first;
    let then;
    let along;
    switch (this.dirview) {
      case 1:
        [miny, maxx] = below;
        [maxy, minx] = above;
        [y, x] = above;
        [first, then, along] = [[1, 0], [0, -1], [-1, -1]];
        break;
      case 2:
        [minx, miny] = below;
        [maxx, maxy] = above;
        [x, y] = above;
        [first, then, along] = [[0, -1], [-1, 0], [-1, 1]];
        break;
      case 3:
        [minx, maxy] = below;
        [maxx, miny] = above;
        [x, y] = above;
        [first, then, along] = [[0, 1], [-1, 0], [-1, -1]];
        break;
      default:
        [minx, miny] = above;
        [maxx, maxy] = below;
        [x, y] = above;
        [first, then, along] = [[0, 1], [1, 0], [1, -1]];
    }
    const diagonals = (maxx - minx) + (maxy - miny);
    let turned = false;
    for (let i = 0; i < diagonals + 1; i++) {
      let [at, up] = [x, y];
      const step = turned ? then : first;
      x += step[0];
      y += step[1];
      if (!turned) {
        if (step[0] > 0 && x >= sizex - 1) turned = true;
        if (step[0] < 0 && x <= 0) turned = true;
        if (step[1] > 0 && y >= sizey - 1) turned = true;
        if (step[1] < 0 && y <= 0) turned = true;
      }
      do {
        if (at >= minx && at <= maxx && up >= miny && up <= maxy) this.visitSquare(at, up, visit);
        at += along[0];
        up += along[1];
      } while (at >= 0 && up >= 0 && at < sizex && up < sizey);
    }
  }

  visitSquare(x, y, visit) {
    const [sx, sy] = this.toScreen(x, y);
    if (sx + this.tilex >= this.x && sx <= this.x + this.width
        && sy + this.tiley >= this.y && sy - 8 * this.tileheight <= this.y + this.height) {
      visit(x, y, sx - this.x, sy - this.y);
    }
  }

  /** screen_keep_in_bounds() */
  moveTo(x, y) {
    const around = this.map.sizex + this.map.sizey;
    this.x = clamp(x, (this.tilex / 2) * around);
    this.y = clamp(y, (this.tiley / 2) * around);
  }

  /** recenter_screen() of src/callbacks.c */
  centreOn(x, y) {
    const [sx, sy] = this.toScreen(x, y);
    this.moveTo(sx - half(this.width), sy - this.tileheight * this.map.height(x, y) - half(this.height));
  }

  /** One step closer (1) or farther (-1); false at either end. */
  zoom(step) {
    const tilex = step > 0 ? this.tilex * 2 : this.tilex / 2;
    if (tilex > MAX_TILE || tilex < MIN_TILE) return false;
    this.tilex = tilex;
    this.tiley = tilex / 2;
    this.tileheight = tilex / 8;
    return true;
  }

  rotate(step) {
    this.dirview = (this.dirview + step + 4) % 4;
  }
}
