// SPDX-License-Identifier: GPL-2.0-only
// The few drawing operations of the client, on a buffer of RGBA bytes: DoLine,
// DoFilledPolygon and DoPattern of src/sdl.c (Michael Speck and others, adapted
// by Tim Martin) and the blit of SDL 1.2.

const signed16 = (n) => (n << 16) >> 16;

export class Frame {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
    this.clear();
  }

  clear() {
    new Uint32Array(this.data.buffer).fill(0);
    for (let i = 3; i < this.data.length; i += 4) this.data[i] = 255;
  }

  put(x, y, [r, g, b]) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
  }

  /** PutPixel(): below 255, mixed with what is there in single precision. */
  mix(x, y, colour, alpha) {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    const kept = Math.fround((255 - alpha) / 255);
    const added = Math.fround(1 - kept);
    for (let c = 0; c < 3; c++) {
      this.data[i + c] = Math.trunc(Math.fround(Math.fround(this.data[i + c] * kept) + Math.fround(colour[c] * added)));
    }
  }

  line(x1, y1, x2, y2, colour, alpha = 255) {
    if (alpha < 255) walk(x1, y1, x2, y2, (x, y) => this.mix(x, y, colour, alpha));
    else walk(x1, y1, x2, y2, (x, y) => this.put(x, y, colour));
  }

  /** A square given as left, top, right and bottom corners. */
  fill(corners, colour, alpha = 255) {
    const [left, right, top, bottom] = edges(corners);
    for (let y = top; y <= bottom; y++) {
      if (right.get(y) > 0 && left.has(y)) this.line(left.get(y), y, right.get(y), y, colour, alpha);
    }
  }

  /** The same square covered with a picture repeated from the screen's corner. */
  pattern(corners, picture, alpha = 255) {
    const [left, right, top, bottom] = edges(corners);
    for (let y = top; y <= bottom; y++) {
      const end = right.get(y);
      if (!(end > 0)) continue;
      const start = left.get(y) ?? 0;
      const row = y % picture.height;
      const from = signed16(start % picture.width);
      let rest = end - start;
      let wide;
      if (from + rest > picture.width) {
        wide = picture.width - from;
        rest -= wide;
      } else {
        wide = rest;
        rest = 0;
      }
      const drawn = this.blit(picture, from, row, wide & 0xffff, 1, signed16(start), y, alpha);
      if (rest) this.blit(picture, 0, row, rest & 0xffff, 1, signed16(drawn.x + drawn.width), y, alpha);
    }
  }

  /**
   * SDL_BlitSurface(): the part of the picture that falls inside both, over what
   * is there. Returns where it landed, which DoPattern goes on from.
   * @param surface the alpha set on a whole picture: it counts only for one with
   *   no alpha of its own
   */
  blit(picture, sx, sy, width, height, x, y, surface = 255) {
    if (sx < 0) {
      width += sx;
      x -= sx;
      sx = 0;
    }
    width = Math.min(width, picture.width - sx);
    if (sy < 0) {
      height += sy;
      y -= sy;
      sy = 0;
    }
    height = Math.min(height, picture.height - sy);
    if (x < 0) {
      width += x;
      sx -= x;
      x = 0;
    }
    width = Math.min(width, this.width - x);
    if (y < 0) {
      height += y;
      sy -= y;
      y = 0;
    }
    height = Math.min(height, this.height - y);
    if (width <= 0 || height <= 0) return { x, width: 0 };

    const from = picture.data;
    const to = this.data;
    for (let row = 0; row < height; row++) {
      let s = ((sy + row) * picture.width + sx) * 4;
      let d = ((y + row) * this.width + x) * 4;
      for (let column = 0; column < width; column++, s += 4, d += 4) {
        let alpha = from[s + 3];
        if (alpha === 0) continue;
        if (!picture.blended) alpha = surface;
        if (alpha < 255 || picture.blended) {
          // SDL 1.2 rounds up, and does so for opaque pixels too.
          to[d] += ((from[s] - to[d]) * alpha + 255) >> 8;
          to[d + 1] += ((from[s + 1] - to[d + 1]) * alpha + 255) >> 8;
          to[d + 2] += ((from[s + 2] - to[d + 2]) * alpha + 255) >> 8;
        } else {
          to[d] = from[s];
          to[d + 1] = from[s + 1];
          to[d + 2] = from[s + 2];
        }
      }
    }
    return { x, width };
  }
}

/** The line algorithm of DoLine() and PolyHelp(), both ends included. */
function walk(x1, y1, x2, y2, visit) {
  const stepx = x2 < x1 ? -1 : 1;
  const stepy = y2 < y1 ? -1 : 1;
  const dx = stepx * (x2 - x1) + 1;
  const dy = stepy * (y2 - y1) + 1;
  let x = x1;
  let y = y1;
  let error = 0;
  if (dx >= dy) {
    for (let i = 0; i < dx; i++) {
      visit(x, y);
      error += dy;
      if (error >= dx) {
        error -= dx;
        y += stepy;
      }
      x += stepx;
    }
  } else {
    for (let i = 0; i < dy; i++) {
      visit(x, y);
      error += dx;
      if (error >= dy) {
        error -= dy;
        x += stepx;
      }
      y += stepy;
    }
  }
}

/** For every row, the column of the left side and of the right side. */
function edges([x1, y1, x2, y2, x3, y3, x4, y4]) {
  const left = new Map();
  const right = new Map();
  const into = (side) => (x, y) => { if (y >= 0) side.set(y, x); };
  walk(x1, y1, x2, y2, into(left));
  walk(x4, y4, x1, y1, into(left));
  walk(x2, y2, x3, y3, into(right));
  walk(x3, y3, x4, y4, into(right));
  return [left, right, Math.max(Math.min(y1, y2, y3, y4), 0), Math.max(y1, y2, y3, y4)];
}
