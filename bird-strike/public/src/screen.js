// SPDX-License-Identifier: GPL-3.0-only
// Shows the game's video memory: MODE 2 through its palette, or the MODE 7 cells as a teletext page with its control codes.
import { glyph } from './font.js';

const WIDTH = 480; // the size of a teletext page of 40 x 25 cells of 12 x 20; MODE 2 is scaled into the same canvas
const HEIGHT = 500;
const COLOURS = [[0, 0, 0], [255, 0, 0], [0, 255, 0], [255, 255, 0], [0, 0, 255], [255, 0, 255], [0, 255, 255], [255, 255, 255]];
const css = COLOURS.map(([r, g, b]) => `rgb(${r},${g},${b})`);

export class Screen {
  constructor(canvas) {
    canvas.width = WIDTH * 2;
    canvas.height = HEIGHT * 2;
    this.context = canvas.getContext('2d');
    this.graphics = document.createElement('canvas');
    this.graphics.width = 160;
    this.graphics.height = 256;
    this.image = this.graphics.getContext('2d').createImageData(160, 256);
    this.frame = 0;
  }

  render(vdu) {
    this.frame++;
    if (vdu.mode === 7) this.teletext(vdu.mem);
    else this.bitmap(vdu);
  }

  bitmap(vdu) {
    const { mem, palette } = vdu;
    const pixels = this.image.data;
    let at = 0x3000;
    for (let row = 0; row < 32; row++) {
      for (let column = 0; column < 80; column++) {
        for (let line = 0; line < 8; line++, at++) {
          const byte = mem[at];
          for (let side = 0; side < 2; side++) {
            const bits = byte >> (1 - side);
            const logical = ((bits >> 3) & 8) | ((bits >> 2) & 4) | ((bits >> 1) & 2) | (bits & 1);
            const [r, g, b] = COLOURS[palette[logical] & 7];
            const i = ((row * 8 + line) * 160 + column * 2 + side) * 4;
            pixels[i] = r;
            pixels[i + 1] = g;
            pixels[i + 2] = b;
            pixels[i + 3] = 255;
          }
        }
      }
    }
    this.graphics.getContext('2d').putImageData(this.image, 0, 0);
    this.context.imageSmoothingEnabled = false;
    this.context.drawImage(this.graphics, 0, 0, WIDTH * 2, HEIGHT * 2);
  }

  teletext(mem) {
    const context = this.context;
    context.save();
    context.scale(2, 2);
    context.fillStyle = css[0];
    context.fillRect(0, 0, WIDTH, HEIGHT);
    const flashOff = this.frame % 64 >= 48;
    let lowerHalf = false; // this row repeats the double-height row above
    for (let row = 0; row < 25; row++) {
      const bytes = mem.subarray(0x7c00 + row * 40, 0x7c00 + row * 40 + 40);
      const state = { colour: 7, background: 0, graphics: false, separated: false, double: false, flash: false };
      let hadDouble = false;
      for (let column = 0; column < 40; column++) {
        const byte = bytes[column];
        const control = byte >= 0x80 && byte < 0xa0 ? byte - 0x80 : null;
        if (control === 0x1d) state.background = state.colour;
        if (control === 0x1c) state.background = 0;
        const x = column * 12;
        const y = row * 20;
        context.fillStyle = css[state.background];
        context.fillRect(x, y, 12, 20);
        const hidden = (state.flash && flashOff) || (lowerHalf && !state.double);
        if (control === null && !hidden) this.character(x, y, byte & 0x7f, state, lowerHalf);
        if (control === null) continue;
        if (control >= 1 && control <= 7) { state.colour = control; state.graphics = false; }
        else if (control >= 0x11 && control <= 0x17) { state.colour = control - 0x10; state.graphics = true; }
        else if (control === 0x08) state.flash = true;
        else if (control === 0x09) state.flash = false;
        else if (control === 0x0c) state.double = false;
        else if (control === 0x0d) { state.double = true; hadDouble = true; }
        else if (control === 0x19) state.separated = false;
        else if (control === 0x1a) state.separated = true;
      }
      lowerHalf = hadDouble && !lowerHalf;
    }
    context.restore();
  }

  character(x, y, code, state, lowerHalf) {
    const context = this.context;
    context.fillStyle = css[state.colour];
    const stretch = state.double ? 2 : 1;
    const top = state.double && lowerHalf ? y - 20 : y;
    const block = (bx, by, w, h) => { // a rectangle of the cell, cut to the half being drawn
      const from = Math.max(y, top + by * stretch);
      const to = Math.min(y + 20, top + (by + h) * stretch);
      if (to > from) context.fillRect(x + bx, from, w, to - from);
    };
    if (state.graphics && code & 0x20) { // a mosaic of 2 x 3 blocks
      const gap = state.separated ? 2 : 0;
      [[0x01, 0, 0, 7], [0x02, 6, 0, 7], [0x04, 0, 7, 6], [0x08, 6, 7, 6], [0x10, 0, 13, 7], [0x40, 6, 13, 7]]
        .forEach(([bit, bx, by, h]) => { if (code & bit) block(bx + gap, by, 6 - gap, h - gap); });
      return;
    }
    // Where teletext differs from ASCII: 35 is the pound, 95 the number sign, 96 a dash.
    const shown = code === 35 ? 96 : code === 95 ? 35 : code === 96 ? 95 : code;
    glyph(shown).forEach((bits, line) => {
      for (let column = 0; column < 5; column++) if ((bits >> (4 - column)) & 1) block(1 + column * 2, 3 + line * 2, 2, 2);
    });
  }
}
