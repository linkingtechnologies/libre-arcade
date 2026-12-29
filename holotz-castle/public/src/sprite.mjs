// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from JLib's JTimer, JSprite and JImageSprite
// (Copyright 2003-2004 Juan Carlos Seijo Pérez, LGPL-2.0-or-later).

import { blit, s16, surface } from './surface.mjs';

/** JTimer on the game's clock: `clock.ticks` stands for SDL_GetTicks(). */
export class Timer {
  constructor(clock, cycle = 1) {
    this.clock = clock;
    this.cycle = cycle;
    this.start(cycle);
  }
  start(cycle) {
    if (cycle) this.cycle = cycle;
    this.from = this.clock.ticks;
    this.last = 0;
    this.pausedAt = null;
  }
  pause() {
    this.pausedAt ??= this.clock.ticks;
  }
  resume() {
    if (this.pausedAt === null) return;
    this.from += this.clock.ticks - this.pausedAt;
    this.pausedAt = null;
  }
  total() {
    return (this.pausedAt ?? this.clock.ticks) - this.from;
  }
  changed() {
    const elapsed = Math.trunc(this.total() / this.cycle) - this.last;
    this.last += elapsed;
    return elapsed;
  }
}

/** An animated sprite; the frames are shared, the playing state is not. */
export class Sprite {
  constructor(clock, data) {
    this.data = data;
    this.frames = data.frames;
    this.fps = data.fps;
    this.loop = data.loop;
    this.goBack = data.goBack;
    const last = data.frames.length - 1;
    this.first = data.backwards ? last : 0;
    this.last = data.backwards ? 0 : last;
    this.advance = data.backwards ? -1 : 1;
    this.cur = this.first;
    this.paused = false;
    this.x = 0;
    this.y = 0;
    this.maxW = Math.max(0, ...data.frames.map((frame) => frame.width));
    this.maxH = Math.max(0, ...data.frames.map((frame) => frame.height));
    this.timer = new Timer(clock);
    this.setFps(this.fps);
  }
  setFps(fps) {
    this.fps = fps >>> 0;
    if (this.fps) this.timer.start(Math.trunc(1000 / this.fps));
    else this.timer.pause();
  }
  pos(x, y) {
    this.x = x;
    this.y = y;
  }
  frame() {
    return this.frames[this.cur];
  }
  /** -1: a sprite that does not loop has ended; -2: nothing changed. */
  update() {
    if (this.paused || !this.timer.changed()) return -2;
    if (this.cur !== this.last) return (this.cur += this.advance);
    if (!this.loop) return -1;
    if (this.goBack) {
      [this.first, this.last] = [this.last, this.first];
      this.advance = -this.advance;
      return (this.cur += this.advance);
    }
    return (this.cur = this.first);
  }
  draw(screen) {
    const frame = this.frames[this.cur];
    blit(frame.image, screen, s16(Math.fround(this.x + frame.x)), s16(Math.fround(this.y + frame.y)));
  }
}

/** Turns a parsed .spr into the form Sprite plays. */
export function spriteData(parsed) {
  return {
    ...parsed,
    frames: parsed.frames.map((f) => ({
      x: f.x,
      y: f.y,
      width: f.width,
      height: f.height,
      image: surface(f.width, f.height, f.pixels, f.colorKey565),
    })),
  };
}
