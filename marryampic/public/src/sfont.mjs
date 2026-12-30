// SPDX-FileCopyrightText: 2002 Karl Bartel (SFont)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// SFont.c: a bitmap font whose glyph limits are marked by pink pixels on the first row. The text input
// routine is in game.mjs, with the rest of the event handling.

export class Font {
  constructor(surface) {
    this.surface = surface;
    this.pos = [];
    const pink = (x) => {
      const d = surface.data;
      return d[x * 4] === 255 && d[x * 4 + 1] === 0 && d[x * 4 + 2] === 255 && d[x * 4 + 3] === 255;
    };
    for (let x = 0; x < surface.w; x++) {
      if (!pink(x)) continue;
      this.pos.push(x);
      while (x < surface.w - 1 && pink(x)) x++;
      this.pos.push(x);
    }
    this.h = surface.h;
  }

  glyph(text, i) {
    return (text.charCodeAt(i) - 33) * 2 + 1;
  }

  width(text) {
    const p = this.pos;
    let x = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === " ") x += p[2] - p[1];
      else {
        const o = this.glyph(text, i);
        x += (p[o + 1] ?? 0) - (p[o] ?? 0);
      }
    }
    return x;
  }

  draw(screen, x, y, text) {
    const p = this.pos;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === " ") {
        x += p[2] - p[1];
        continue;
      }
      const o = this.glyph(text, i);
      if (o + 2 >= p.length) continue;
      const w = Math.trunc((p[o + 2] + p[o + 1]) / 2) - Math.trunc((p[o] + p[o - 1]) / 2);
      const sx = Math.trunc((p[o] + p[o - 1]) / 2);
      screen.blit(this.surface, sx, 1, w, this.surface.h - 1, Math.trunc(x - (p[o] - p[o - 1]) / 2), y);
      x += p[o + 1] - p[o];
    }
  }
}
