// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The few SDL 1.2 surface operations Marryampic II uses, on RGBA byte arrays.

export class Surface {
  constructor(width, height, data = new Uint8ClampedArray(width * height * 4)) {
    this.w = width;
    this.h = height;
    this.data = data;
    this.alpha = true; // false for a picture without an alpha channel, which is copied as it is
  }

  fill(x, y, w, h, r, g, b) {
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    for (let py = Math.max(0, y); py < y1; py++) {
      for (let px = Math.max(0, x); px < x1; px++) this.set(px, py, r, g, b);
    }
  }

  set(x, y, r, g, b) {
    const i = (y * this.w + x) * 4;
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = 255;
  }

  // SDL_BlitSurface: source rectangle clipped to the source, result clipped to the destination, per-pixel alpha
  // with SDL 1.2's ALPHA_BLEND, which rounds up and so is not an exact copy even at full opacity.
  blit(src, sx, sy, w, h, dx, dy) {
    if (sx < 0) { w += sx; dx -= sx; sx = 0; }
    if (sy < 0) { h += sy; dy -= sy; sy = 0; }
    w = Math.min(w, src.w - sx);
    h = Math.min(h, src.h - sy);
    if (dx < 0) { w += dx; sx -= dx; dx = 0; }
    if (dy < 0) { h += dy; sy -= dy; dy = 0; }
    w = Math.min(w, this.w - dx);
    h = Math.min(h, this.h - dy);
    const s = src.data;
    const d = this.data;
    for (let y = 0; y < h; y++) {
      let si = ((sy + y) * src.w + sx) * 4;
      let di = ((dy + y) * this.w + dx) * 4;
      for (let x = 0; x < w; x++, si += 4, di += 4) {
        const a = src.alpha ? s[si + 3] : 0x100;
        if (a === 0) continue;
        for (let c = 0; c < 3; c++) {
          d[di + c] = a === 0x100 ? s[si + c] : (((s[si + c] - d[di + c]) * a + 255) >> 8) + d[di + c];
        }
        d[di + 3] = 255;
      }
    }
  }
}
