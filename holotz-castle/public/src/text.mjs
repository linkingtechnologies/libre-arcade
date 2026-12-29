// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from JFont::Printf and HCText
// (Copyright 2003-2004 Juan Carlos Seijo Pérez, GPL-2.0-or-later).
//
// A "font" draws one line of text; the page uses a canvas, the comparison the
// same stand-in as the original built for it. It has:
//   lineSkip
//   blended(text, [r, g, b]) -> { width, height, data: RGBA bytes }
//   shaded(text, [r, g, b], [r, g, b]) -> a 565 surface

import { Timer } from './sprite.mjs';
import { blend, blit, fade, surface } from './surface.mjs';

export const ALIGN = { LEFT: 0, CENTER: 1, RIGHT: 2 };

const offset = (align, width, line) => (align === ALIGN.RIGHT ? width - line : align === ALIGN.CENTER ? Math.trunc((width - line) / 2) : 0);

/** Splits into lines, renders each and stacks them. `make` builds the result. */
function lines(font, align, text, render, make, paste) {
  const parts = text.split('\n');
  if (parts.at(-1) === '') parts.pop();
  let width = 0;
  let height = 0;
  const images = parts.map((part) => {
    const image = part ? render(part) : null;
    if (image) width = Math.max(width, image.width);
    const at = height;
    height += font.lineSkip;
    return image && { image, at };
  });
  const out = make(Math.max(1, width), height);
  for (const line of images) if (line) paste(line.image, out, offset(align, width, line.image.width), line.at);
  return out;
}

export function printBlended(font, align, colour, text) {
  return lines(
    font,
    align,
    text,
    (part) => font.blended(part, colour),
    (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    (image, out, x, y) => {
      for (let j = 0; j < Math.min(image.height, out.height - y); j++) {
        out.data.set(image.data.subarray(j * image.width * 4, (j + 1) * image.width * 4), ((y + j) * out.width + x) * 4);
      }
    },
  );
}

export function printShaded(font, align, fg, bg, text) {
  return lines(font, align, text, (part) => font.shaded(part, fg, bg), (width, height) => surface(width, height), (image, out, x, y) => blit(image, out, x, y));
}

const bytes = new TextEncoder();

/** A balloon or a narrative box that fades in, waits and fades out. */
export class Balloon {
  /**
   * images: the theme's nine pieces (and, for a balloon, the two peaks).
   * `left` says where the peak goes; a narrative has none.
   */
  constructor(clock, images, font, text, { align = ALIGN.CENTER, dialog = false, left = false, colour = [255, 255, 255] } = {}) {
    this.left = left;
    this.images = images;
    const words = printBlended(font, align, colour, text);
    const [p1, p2, p3, p4, p5, p6, p7, p8, p9, peakLeft, peakRight] = images;
    const cols = Math.max(2, Math.trunc(words.width / p5.width) + 2);
    const rows = Math.max(2, Math.trunc(words.height / p5.height) + 2);
    const width = cols * p5.width;
    const height = rows * p5.height;
    const image = surface(width, height + (dialog ? p5.height : 0));
    image.key = 0;
    let x = 0;
    let y = 0;
    const row = (first, middle, last) => {
      blit(first, image, 0, y);
      x = first.width;
      for (let i = 1; i < cols - 1; i++) {
        blit(middle, image, x, y);
        x += middle.width;
      }
      blit(last, image, x, y);
    };
    row(p7, p8, p9);
    y += p5.height;
    for (let j = 1; j < rows - 1; j++) {
      row(p4, p5, p6);
      y += p5.height;
    }
    row(p1, p2, p3);
    if (dialog) {
      const peak = left ? peakLeft : peakRight;
      y += p5.height - (peakLeft.height - p5.height);
      blit(peak, image, left ? Math.trunc(p1.width / 2) : width - peakRight.width - Math.trunc(p1.width / 2), y);
    }
    const atX = align === ALIGN.LEFT ? Math.trunc(p7.width / 2) : align === ALIGN.RIGHT ? image.width - words.width - p7.width : Math.trunc((image.width - words.width) / 2);
    blend(words, image, atX, Math.trunc((height - words.height) / 2));
    this.image = image;
    this.alpha = 255;
    this.x = 0;
    this.y = 0;
    this.offsetX = 0;
    this.offsetY = 0;
    this.follow = null;
    const delay = Math.max(2000, Math.trunc((500 * bytes.encode(text).length) / 5));
    this.timer = new Timer(clock, delay);
  }
  place(x, y) {
    this.offsetX = this.x = x;
    this.offsetY = this.y = y;
  }
  reset() {
    this.timer.start(this.timer.cycle);
    this.alpha = 15;
  }
  skip() {
    this.timer.start(1);
  }
  get visible() {
    return this.alpha > 0;
  }
  /** Returns true once it has faded away. */
  update() {
    if (this.alpha === 0) return true;
    const cycles = Math.trunc(this.timer.total() / this.timer.cycle);
    if (cycles === 0 && this.alpha < 180) this.alpha = (this.alpha + 15) & 0xff;
    else if (cycles > 0) this.alpha = (this.alpha - 15) & 0xff;
    if (this.follow) {
      const corner = Math.trunc(this.images[0].width / 2);
      const x = Math.trunc(this.follow.x);
      this.x = Math.fround((this.left ? x - corner : x - this.image.width + corner) + this.offsetX);
      this.y = Math.fround(Math.trunc(this.follow.y) - this.image.height + this.offsetY);
    }
    return false;
  }
  draw(screen) {
    fade(this.image, screen, Math.trunc(this.x), Math.trunc(this.y), this.alpha);
  }
}
