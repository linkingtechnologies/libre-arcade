// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// Scoobie's ScParticles: a fixed pool of dust, dirt and explosion dots.

const kDrag = 0.01;

export class Particles {
  constructor(max = 6000) {
    this.max = max;
    this.x = new Float64Array(max);
    this.y = new Float64Array(max);
    this.life = new Float64Array(max).fill(-1.0);
    this.vx = new Float64Array(max);
    this.vy = new Float64Array(max);
    this.speed = new Float64Array(max);
    this.colour = new Uint8Array(max * 3);
    this.lowest = 0;
    this.last = 0;
    this.count = 0;
  }

  step(i, dt) {
    const speed = this.speed[i];
    this.x[i] += dt * this.vx[i] * speed;
    this.y[i] += dt * this.vy[i] * speed;
    if (speed > 0) this.speed[i] = speed - dt * kDrag * speed * speed;
    else this.speed[i] = speed + dt * kDrag * speed * speed;
  }

  /** `rewind` moves the new dot back, as if it had left the wheel earlier in the picture. */
  add(x, y, life, vx, vy, speed, colour, rewind = 0) {
    if (this.count >= this.max) return;
    while (this.life[this.lowest] > 0.0) this.lowest++;
    const i = this.lowest;
    this.x[i] = x;
    this.y[i] = y;
    this.life[i] = life;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.speed[i] = speed;
    this.colour.set(colour, i * 3);
    if (rewind) this.step(i, -rewind);
    if (i > this.last) this.last = i;
    this.count++;
    this.lowest++;
  }

  process(dt) {
    for (let i = 0; i <= this.last; i++) {
      if (this.life[i] > 0.0) {
        this.life[i] -= dt;
        if (this.life[i] <= 0.0) {
          this.count--;
          if (i < this.lowest) this.lowest = i;
        } else {
          this.step(i, dt);
        }
      }
    }
    if (this.count <= 0) {
      this.last = 0;
    } else {
      while (this.life[this.last] <= 0.0 && this.last > 0) this.last--;
    }
  }
}
