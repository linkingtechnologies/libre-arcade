// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from HCRope (Copyright 2004 Juan Carlos Seijo Pérez,
// GPL-2.0-or-later): a swinging rope the character can catch by its end.

import { Timer } from './sprite.mjs';
import { blit, s16 } from './surface.mjs';

const f = Math.fround;
const half = (value) => Math.trunc(value / 2);

export class Rope {
  /** `images` are the theme's top, middle and edge pictures. */
  constructor(clock, images, data) {
    this.images = images;
    const { top, middle } = images;
    this.x = data.x;
    this.y = data.y;
    this.top = { x: data.x, y: data.y };
    const period = data.period >= 1 ? data.period : 1;
    this.speed = f(6.2831853 / period);
    this.length = data.length > 0 ? data.length : 5;
    this.amplitude = Math.min(Math.abs(data.amplitude), this.length * middle.height);
    const centred = (image) => f(f(this.top.x + half(top.width)) - half(image.width));
    this.middle = Array.from({ length: this.length }, () => ({ x: centred(middle), y: this.y }));
    this.edge = { x: centred(images.edge), y: this.y, width: images.edge.width, height: images.edge.height };
    this.timer = new Timer(clock, 40);
  }
  update() {
    const { images, top, edge, length } = this;
    const reach = length * images.middle.height;
    const t = f(this.timer.total() / 1000);
    const swing = f(this.amplitude * f(Math.cos(f(this.speed * t))));
    const centre = f(top.x + half(images.top.width));
    const below = f(top.y + images.top.height);
    edge.x = f(f(centre - half(edge.width)) + swing);
    const angle = f(Math.asin(f(swing / reach)));
    edge.y = f(below + f(reach * f(Math.cos(angle))));
    const dx = f(f(f(edge.x + half(edge.width)) - centre) / length);
    const dy = f(f(f(edge.y + half(edge.height)) - below) / length);
    this.middle.forEach((part, i) => {
      part.x = f(f(centre + f(i * dx)) - half(images.middle.width));
      part.y = f(below + f(i * dy));
    });
  }
  pos(x, y) {
    const dx = f(x - this.x);
    const dy = f(y - this.y);
    this.x = x;
    this.y = y;
    for (const part of [...this.middle, this.edge]) {
      part.x = f(part.x + dx);
      part.y = f(part.y + dy);
    }
    this.top.x = x;
    this.top.y = y;
  }
  draw(screen) {
    blit(this.images.top, screen, s16(this.top.x), s16(this.top.y));
    for (const part of this.middle) blit(this.images.middle, screen, s16(part.x), s16(part.y));
    blit(this.images.edge, screen, s16(this.edge.x), s16(this.edge.y));
  }
}
