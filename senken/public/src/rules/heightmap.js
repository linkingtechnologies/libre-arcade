// SPDX-License-Identifier: GPL-2.0-only
// Transcribed from lib/heightmap.c (Tim Martin, 2003): the heights of the corners.

const DEFAULT_HEIGHT = 5;

export class HeightMap {
  constructor(sizex, sizey) {
    this.sizex = sizex;
    this.sizey = sizey;
    this.width = sizex + 1;
    this.data = new Int8Array((sizex + 1) * (sizey + 1)).fill(DEFAULT_HEIGHT);
  }

  get(x, y) {
    return this.data[y * this.width + x] ?? 0;
  }

  /** Top left, top right, bottom right, bottom left; null outside the map. */
  square(x, y) {
    if (x < 0 || x > this.sizex - 1 || y < 0 || y > this.sizey - 1) return null;
    const at = y * this.width + x;
    return [this.data[at], this.data[at + 1], this.data[at + this.width + 1], this.data[at + this.width]];
  }

  isLevel(x, y) {
    const square = this.square(x, y);
    return square !== null && square[0] === square[1] && square[0] === square[3] && square[0] === square[2];
  }

  canChange(x, y, change) {
    const height = this.get(x, y) + change;
    const far = (i, j) => Math.abs(height - this.get(i, j)) > 1;
    const left = x > 0;
    const right = x < this.sizex - 1;
    const up = y > 0;
    const down = y < this.sizey - 1;
    return !((left && far(x - 1, y)) || (right && far(x + 1, y))
      || (up && far(x, y - 1)) || (down && far(x, y + 1))
      || (left && up && far(x - 1, y - 1)) || (right && up && far(x + 1, y - 1))
      || (right && down && far(x + 1, y + 1)) || (left && down && far(x - 1, y + 1)));
  }

  change(x, y, change, check) {
    if (x < 0 || x >= this.sizex || y < 0 || y >= this.sizey) return false;
    if (check && !this.canChange(x, y, change)) return false;
    const at = y * this.width + x;
    this.data[at] += change;
    const lastx = x === this.sizex - 1;
    const lasty = y === this.sizey - 1;
    if (lastx) this.data[at + 1] = this.data[at];
    if (lasty) this.data[at + this.width] = this.data[at];
    if (lastx && lasty) this.data[at + this.width + 1] = this.data[at];
    return true;
  }
}
