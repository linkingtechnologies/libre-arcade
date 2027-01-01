// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// The moving things on the ground. Their boxes are part of the game: walls are looked for around the car's box.

import { M } from './math.js';
import { kInvTwoPi, kPi, kScale } from './physics.js';

const iround = (x) => Math.floor(x + 0.5);

/** ScPanel: a box in pixels. */
export class Panel {
  constructor(width, height) {
    this.left = 0;
    this.bottom = 0;
    this.right = width;
    this.top = height;
    this.visible = true;
  }

  get width() {
    return this.right - this.left;
  }

  get height() {
    return this.top - this.bottom;
  }

  moveTo(x, y) {
    this.right += x - this.left;
    this.top += y - this.bottom;
    this.left = x;
    this.bottom = y;
  }

  centreAt(x, y) {
    this.moveTo(x - (this.right - this.left + 1) * 0.5, y - (this.top - this.bottom + 1) * 0.5);
  }
}

class WheelSprite extends Panel {
  constructor(size, frames, vehicle, wheel, baseAngle) {
    super(size, size);
    this.frames = frames;
    this.frame = 0;
    this.vehicle = vehicle;
    this.wheel = wheel;
    this.baseAngle = baseAngle;
  }

  process() {
    const { vehicle, wheel } = this;
    const { normX, normY } = vehicle;
    const x = normY * wheel.hx + normX * wheel.hy + vehicle.x;
    const y = -normX * wheel.hx + normY * wheel.hy + vehicle.y;
    const angle = vehicle.orientation + wheel.orientation + this.baseAngle;
    this.centreAt(x * kScale, y * kScale);
    this.frame = iround(angle * kInvTwoPi * this.frames);
    while (this.frame < 0) this.frame += this.frames;
    while (this.frame >= this.frames) this.frame -= this.frames;
  }
}

/** The pictures of a car: 180 headings of the body, and its two front wheels. */
export class CarSprite extends Panel {
  constructor(data, vehicle, sheet) {
    super(data.frame, data.frame);
    this.id = data.id;
    this.wheelsAbove = data.wheelsAbove;
    this.frames = sheet.body;
    this.frame = 0;
    this.vehicle = vehicle;
    this.leftWheel = new WheelSprite(data.wheelFrame, sheet.wheel, vehicle, vehicle.fl, 0.0);
    this.rightWheel = new WheelSprite(data.wheelFrame, sheet.wheel, vehicle, vehicle.fr, kPi);
  }

  process() {
    const { vehicle } = this;
    this.centreAt(vehicle.x * kScale, vehicle.y * kScale);
    this.frame = iround(vehicle.orientation * kInvTwoPi * this.frames) % this.frames;
    while (this.frame < 0) this.frame += this.frames;
    this.leftWheel.process();
    this.rightWheel.process();
  }
}

/** How many pictures each sheet holds: the sheets are one frame wide. */
export const SHEETS = {
  sedan: { body: 180, wheel: 120 },
  formula: { body: 180, wheel: 120 },
  roadster: { body: 180, wheel: 120 },
};

export const BOMB_FRAMES = 31;

export class Bomb extends Panel {
  constructor(fuse, holder) {
    super(64, 64);
    this.fuse = fuse;
    this.holder = holder;
    this.frame = 0;
  }

  /** Returns true when the fuse has just run out. */
  process(dt) {
    this.frame = (Math.trunc(0.5 * (M.sin(800.0 / (this.fuse + 6.0)) + 1.0) * BOMB_FRAMES) & 0xffff) % BOMB_FRAMES;
    this.fuse -= dt;
    const car = this.holder.sprite;
    this.centreAt(0.5 * (car.right + car.left), 0.5 * (car.top + car.bottom));
    return this.fuse < 0.0;
  }
}

export class Kaboom extends Panel {
  constructor(x, y, life) {
    super(4, 4);
    this.x = x;
    this.y = y;
    this.life = life;
    this.inner = 1;
    this.outer = 2;
    this.centreAt(x, y);
  }

  /** Returns false when the ring is over. */
  process(dt) {
    this.inner += (dt * 40000.0) / (this.inner + 40.0);
    this.outer = 1.41 * this.inner;
    this.left = this.x - this.outer;
    this.bottom = this.y - this.outer;
    this.right = this.x + this.outer;
    this.top = this.y + this.outer;
    this.life -= dt;
    return this.life >= 0.0;
  }
}
