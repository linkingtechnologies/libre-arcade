// SPDX-License-Identifier: GPL-3.0-only
// The part of the BBC Micro's VDU driver that Bird Strike calls, writing into the game's own memory: MODE 2 (160 x 256, two
// pixels a byte, screen at &3000) and the character cells of MODE 7 (40 x 25 at &7C00). The line drawing is a plain Bresenham
// and the text uses font.js, so lines and letters are not guaranteed to match the original pixel for pixel.
import { glyph } from './font.js';

const SCREEN = 0x3000;
const TELETEXT = 0x7c00;
const PARAMS = { 1: 1, 17: 1, 18: 2, 19: 5, 22: 1, 23: 9, 24: 8, 25: 5, 28: 4, 29: 4, 31: 2 };
const signed = (lo, hi) => ((lo | (hi << 8)) << 16) >> 16;

/** The two bits patterns of logical colour c: the left pixel of a MODE 2 byte is in bits 7,5,3,1, the right one in 6,4,2,0. */
const leftPattern = (c) => ((c & 8) << 4) | ((c & 4) << 3) | ((c & 2) << 2) | ((c & 1) << 1);

export class Vdu {
  constructor(mem) {
    this.mem = mem;
    this.queue = [];
    this.palette = new Uint8Array(16);
    this.setMode(7);
  }

  setMode(mode) {
    this.mode = mode & 7;
    for (let i = 0; i < 16; i++) this.palette[i] = i; // 8-15 flash until the game redefines them
    this.mem.fill(0, SCREEN, 0x8000);
    if (this.mode === 7) this.mem.fill(32, TELETEXT, 0x8000);
    this.textColour = 7;
    this.textBackground = 0;
    this.graphicsColour = 7;
    this.graphicsBackground = 0;
    this.resetWindows();
  }

  resetWindows() {
    this.originX = 0;
    this.originY = 0;
    this.window = { left: 0, bottom: 0, right: 1279, top: 1023 };
    this.cursorX = 0;
    this.cursorY = 0;
    this.textX = 0;
    this.textY = 0;
  }

  write(byte) {
    this.queue.push(byte & 0xff);
    const code = this.queue[0];
    if (this.queue.length <= (PARAMS[code] ?? 0)) return;
    const args = this.queue.slice(1);
    this.queue = [];
    this.command(code, args);
  }

  command(code, a) {
    if (code >= 32 && code !== 127) return this.print(code);
    switch (code) {
      case 8: this.back(); break;
      case 9: this.forward(); break;
      case 10: this.down(); break;
      case 11: this.textY = Math.max(0, this.textY - 1); break;
      case 12: this.clearText(); break;
      case 13: this.textX = 0; break;
      case 16: this.clearGraphics(); break;
      case 17: if (a[0] < 128) this.textColour = a[0] & 15; else this.textBackground = a[0] & 15; break;
      case 18: if (a[1] < 128) this.graphicsColour = a[1] & 15; else this.graphicsBackground = a[1] & 15; break;
      case 19: this.palette[a[0] & 15] = a[1] & 15; break;
      case 22: this.setMode(a[0]); break;
      case 24:
        this.window = {
          left: signed(a[0], a[1]) + this.originX, bottom: signed(a[2], a[3]) + this.originY,
          right: signed(a[4], a[5]) + this.originX, top: signed(a[6], a[7]) + this.originY,
        };
        break;
      case 25: this.plot(a[0], signed(a[1], a[2]), signed(a[3], a[4])); break;
      case 26: this.resetWindows(); break;
      case 29: this.originX = signed(a[0], a[1]); this.originY = signed(a[2], a[3]); break;
      case 30: this.textX = 0; this.textY = 0; break;
      case 31: if (a[0] < this.columns && a[1] < this.rows) { this.textX = a[0]; this.textY = a[1]; } break;
      case 127:
        this.back();
        this.cell(32);
        break;
      default: break; // 0, 7, 23 (the cursor) and the rest change nothing that is drawn here
    }
  }

  get columns() { return this.mode === 7 ? 40 : 20; }
  get rows() { return this.mode === 7 ? 25 : 32; }

  print(code) {
    this.cell(code);
    this.forward();
  }

  cell(code) {
    if (this.mode === 7) {
      const swapped = code === 35 ? 95 : code === 95 ? 96 : code === 96 ? 35 : code;
      this.mem[TELETEXT + this.textY * 40 + this.textX] = swapped;
      return;
    }
    const rows = glyph(code);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const on = y < 7 && x >= 1 && x <= 5 && ((rows[y] >> (5 - x)) & 1);
        this.setPixel(this.textX * 8 + x, this.textY * 8 + y, on ? this.textColour : this.textBackground);
      }
    }
  }

  forward() {
    if (++this.textX >= this.columns) { this.textX = 0; this.down(); }
  }

  back() {
    if (--this.textX < 0) { this.textX = this.columns - 1; this.textY = Math.max(0, this.textY - 1); }
  }

  down() {
    if (++this.textY < this.rows) return;
    if (this.mode === 7) {
      this.textY = 24;
      this.mem.copyWithin(TELETEXT, TELETEXT + 40, TELETEXT + 1000);
      this.mem.fill(32, TELETEXT + 960, TELETEXT + 1000);
    } else {
      this.textY = 0; // the game never scrolls a graphics screen
    }
  }

  clearText() {
    if (this.mode === 7) this.mem.fill(32, TELETEXT, TELETEXT + 1000);
    else this.mem.fill(leftPattern(this.textBackground) | (leftPattern(this.textBackground) >> 1), SCREEN, 0x8000);
    this.textX = 0;
    this.textY = 0;
  }

  setPixel(x, y, colour) {
    if (x < 0 || x > 159 || y < 0 || y > 255) return;
    const at = SCREEN + (y >> 3) * 640 + (x >> 1) * 8 + (y & 7);
    const shift = x & 1;
    this.mem[at] = (this.mem[at] & ~(0xaa >> shift)) | (leftPattern(colour) >> shift);
  }

  pixelWindow() {
    const w = this.window;
    return { left: Math.floor(w.left / 8), right: Math.floor(w.right / 8), top: 255 - Math.floor(w.top / 4), bottom: 255 - Math.floor(w.bottom / 4) };
  }

  clearGraphics() {
    if (this.mode === 7) return;
    const w = this.pixelWindow();
    for (let y = w.top; y <= w.bottom; y++) for (let x = w.left; x <= w.right; x++) this.setPixel(x, y, this.graphicsBackground);
  }

  plot(k, x, y) {
    const fromX = this.cursorX;
    const fromY = this.cursorY;
    this.cursorX = k & 4 ? x + this.originX : fromX + x;
    this.cursorY = k & 4 ? y + this.originY : fromY + y;
    if ((k & 3) === 0 || this.mode === 7) return;
    const colour = (k & 3) === 3 ? this.graphicsBackground : this.graphicsColour;
    this.line(fromX, fromY, this.cursorX, this.cursorY, colour, k >= 16 && k < 24);
  }

  line(fromX, fromY, toX, toY, colour, dotted) {
    const w = this.pixelWindow();
    let x = Math.floor(fromX / 8);
    let y = 255 - Math.floor(fromY / 4);
    const x1 = Math.floor(toX / 8);
    const y1 = 255 - Math.floor(toY / 4);
    const dx = Math.abs(x1 - x);
    const dy = -Math.abs(y1 - y);
    const sx = x < x1 ? 1 : -1;
    const sy = y < y1 ? 1 : -1;
    let error = dx + dy;
    for (let i = 0; ; i++) {
      if (!(dotted && i & 1) && x >= w.left && x <= w.right && y >= w.top && y <= w.bottom) this.setPixel(x, y, colour);
      if (x === x1 && y === y1) return;
      const twice = 2 * error;
      if (twice >= dy) { error += dy; x += sx; }
      if (twice <= dx) { error += dx; y += sy; }
    }
  }
}
