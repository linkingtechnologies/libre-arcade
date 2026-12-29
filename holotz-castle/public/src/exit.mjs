// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from HCExit (Copyright 2004 Juan Carlos Seijo Pérez,
// GPL-2.0-or-later): the sparkling way out of a level.

import { CELL, rgb565 } from './formats.mjs';
import { STATE } from './character.mjs';
import { Timer } from './sprite.mjs';

const f = Math.fround;
export const EXIT = { LOCKED: 0, UNLOCKED: 1, SWALLOWING: 2, SWALLOWED: 3 };

export class Exit {
  constructor(clock, rand, map, count = 100) {
    this.map = map;
    this.rand = rand;
    this.state = EXIT.LOCKED;
    this.x = map.toX(map.exitCol) - Math.trunc(map.cellWidth / 2);
    this.y = map.toY(map.exitRow) - (map.cellHeight - 1);
    this.x1 = this.x + map.cellWidth;
    let row = map.exitRow + 1;
    for (let end = false; !end && row < map.rows; row++) end = map.cell(row, map.exitCol).type !== CELL.BLANK;
    this.y1 = map.toY(row > 0 ? row - 2 : 1);
    this.sparks = Array.from({ length: count }, () => {
      const spark = { r: 255, g: 255, b: 255, x: 0, y: 0, vx: 0, vy: 0, dc: 0 };
      this.rand();
      this.place(spark);
      return spark;
    });
    this.timer = new Timer(clock, Math.trunc(1000 / 25));
  }

  /** Puts a spark back somewhere in the doorway, drifting slowly. */
  place(spark, y = null) {
    const width = Math.trunc(f(this.x1 - this.x));
    const height = Math.trunc(f(this.y1 - this.y));
    spark.g = spark.r = 0;
    spark.x = f(this.x + (this.rand() % width));
    spark.y = y ?? f(this.y + (this.rand() % height));
    spark.vy = f(-(0.1 + f((this.rand() % 50) / 500)));
    this.aim(spark);
  }

  aim(spark) {
    spark.vx = f(f(-spark.vy * f(f(f(this.x1 - this.x) / 2) - f(spark.x - this.x))) / f(this.y1 - this.y));
    const depth = f(f(this.y1 - spark.y) / f(this.y1 - this.y));
    spark.dc = (255 - (Math.trunc(f(255 * depth)) & 255)) & 255;
  }

  unlock() {
    this.state = EXIT.UNLOCKED;
    for (const spark of this.sparks) spark.vy = f(-(1.7 + f((this.rand() % 10) / 5)));
  }

  swallow(character) {
    this.state = EXIT.SWALLOWING;
    this.character = character;
    character.setState(STATE.STOP);
    character.vy = -5;
    character.vx = f(f(character.vy * f(f(character.x - this.x) - f(f(this.x1 - this.x) / 2))) / f(this.y1 - this.y));
  }

  pos(x, y) {
    const dx = f(x - this.x);
    const dy = f(y - this.y);
    this.x = x;
    this.y = y;
    this.x1 = f(this.x1 + dx);
    this.y1 = f(this.y1 + dy);
    for (const spark of this.sparks) {
      spark.x = f(spark.x + dx);
      spark.y = f(spark.y + dy);
    }
  }

  move(spark) {
    spark.r = (spark.r + spark.dc) & 255;
    spark.g = (spark.g + spark.dc) & 255;
    spark.x = f(spark.x + spark.vx);
    spark.y = f(spark.y + spark.vy);
  }

  update() {
    if (!this.timer.changed() || this.state === EXIT.SWALLOWED) return;
    const rising = this.state !== EXIT.LOCKED;
    for (const spark of this.sparks) {
      if (!rising) {
        if (spark.y < this.y) {
          this.rand();
          this.place(spark);
        }
      } else if (spark.y <= this.y) {
        const swallowing = this.state === EXIT.SWALLOWING;
        spark.g = spark.r = 0;
        spark.x = f(this.x + (this.rand() % Math.trunc(f(this.x1 - this.x))));
        spark.y = swallowing ? this.character.y : f(this.y + (this.rand() % Math.trunc(f(this.y1 - this.y))));
        spark.vy = swallowing ? f(-(6.7 + f((this.rand() % 10) / 2))) : f(-(4.7 + f((this.rand() % 10) / 5)));
        this.aim(spark);
      }
      this.move(spark);
    }
    if (this.state === EXIT.SWALLOWING) {
      const character = this.character;
      if (character.y <= f(this.y + this.map.cellHeight)) this.state = EXIT.SWALLOWED;
      else character.pos(character.x, f(character.y + character.vy));
    }
  }

  draw(screen) {
    const { width, height, pixels } = screen;
    const streaks = this.state === EXIT.UNLOCKED || this.state === EXIT.SWALLOWING;
    for (const spark of this.sparks) {
      if (!(spark.x > 0 && spark.x < width && spark.y > 0 && spark.y < height - (streaks ? 3 : 0))) continue;
      const x = Math.trunc(spark.x);
      const y = Math.trunc(spark.y);
      if (!streaks) pixels[y * width + x] = rgb565(spark.r, spark.g, spark.b);
      else for (let i = 0; i < 3; i++) pixels[(y + i) * width + x] = rgb565(Math.trunc(spark.r / (i + 1)), Math.trunc(spark.g / (i + 1)), spark.b);
    }
  }
}
