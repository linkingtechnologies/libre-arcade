// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from HCCharacter, HCEnemy and its ball, random and static kinds
// (Copyright 2004 Juan Carlos Seijo Pérez, GPL-2.0-or-later). The C++ keeps
// these numbers in single precision, hence Math.fround.

import { CELL } from './formats.mjs';
import { ACTION, BREAK_STATE } from './map.mjs';
import { Sprite } from './sprite.mjs';

const f = Math.fround;

export const STATE = { STOP: 0, RIGHT: 1, LEFT: 2, UP: 3, DOWN: 4, SLIDE: 5, JUMP: 6, JUMPLEFT: 7, JUMPRIGHT: 8, FALL: 9, DIE: 10, HANG: 11 };
export const INPUT = { UP: 1, DOWN: 2, LEFT: 4, RIGHT: 8, JUMP: 16 };

const jumping = (state) => state === STATE.JUMP || state === STATE.JUMPLEFT || state === STATE.JUMPRIGHT;
const solidCell = (cell) => cell.type === CELL.FLOOR || cell.type === CELL.CONTFLOOR || (cell.type === CELL.BREAK && cell.state === BREAK_STATE.NORMAL);

export class Character {
  constructor(data) {
    this.state = STATE.STOP;
    this.actions = 0;
    this.breakCell = null;
    this.x = data.x;
    this.y = data.y;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.vMaxX = data.vMaxX;
    this.vMaxY = data.vMaxY;
    this.jumpMaxX = 5;
    this.jumpMaxY = 0;
    this.aMaxX = 5;
    this.aMaxY = 9;
    this.maxJumpRows = data.maxJumpRows;
    this.states = null;
    this.ropes = [];
    this.rope = null;
    this.dialog = null;
    // Where the sprite of the first state was placed before the sprites existed.
    this.loadedAt = [data.x, data.y];
  }

  init(clock, sprites, map, ropes = []) {
    this.states = sprites.map((data) => new Sprite(clock, data));
    this.states[this.state].pos(...this.loadedAt);
    this.map = map;
    this.ropes = ropes;
    // How near the end of a rope must pass for the character to catch it.
    this.grip = Math.trunc(Math.max(0, ...sprites[STATE.JUMPLEFT].frames.flatMap((frame) => [frame.width, frame.height])) / 2);
    this.vx = this.vy = this.ax = this.ay = 0;
    this.setJumpRows(this.maxJumpRows);
  }

  /** Finds the upward speed that makes a jump as high as the level wants. */
  setJumpRows(wanted) {
    const map = this.map;
    const rows = Math.max(0, Math.min(wanted, map.rows));
    const dy = f(map.cellHeight / 200);
    let reached = 0;
    let first = null;
    let last = 0;
    let speed = 0;
    while (reached <= rows) {
      speed = f(speed + dy);
      let vy = -speed;
      let y = 0;
      reached = 0;
      while (y <= 0) {
        vy = f(vy + map.gravity);
        if (vy > speed) vy = speed;
        y = f(y + vy);
        const height = f(-y / map.cellHeight);
        if (height > reached) reached = Math.trunc(height);
      }
      if (reached === rows) {
        first ??= speed;
        last = speed;
      }
    }
    this.jumpMaxY = f((first ?? 0) + f(f(last - (first ?? 0)) / 2));
  }

  get sprite() {
    return this.states[this.state];
  }
  pos(x, y) {
    this.x = f(x);
    this.y = f(y);
    this.states?.[this.state].pos(this.x, this.y);
  }
  setState(state) {
    this.state = state;
    this.states[state].pos(this.x, this.y);
  }
  draw(screen) {
    this.sprite.draw(screen);
    this.dialog?.draw(screen);
  }
  row() {
    return this.map.toRow(Math.trunc(this.y));
  }
  col() {
    return this.map.toCol(Math.trunc(this.x));
  }
  fixX(col) {
    this.pos(this.map.toX(col), Math.trunc(this.y));
  }
  fixY(row) {
    this.pos(this.x, this.map.toY(row));
  }

  update() {
    this.sprite.update();
    if (this.state === STATE.HANG) {
      this.hang();
    } else {
      this.updateVelocity();
      this.checkRopes();
    }
    this.updateCollisions();
    this.checkBrokenFloor();
    this.pos(f(this.x + this.vx), f(this.y + this.vy));
    this.dialog?.update();
  }

  /** Holds on to the end of the rope. */
  hang() {
    const { edge } = this.rope;
    this.pos(f(edge.x + Math.trunc(edge.width / 2)), f(edge.y + edge.height));
  }

  checkRopes() {
    if (this.state === STATE.DIE) return;
    const grip = this.grip;
    for (const rope of this.ropes) {
      const { edge } = rope;
      const x = Math.trunc(edge.x) + Math.trunc(edge.width / 2);
      const y = Math.trunc(edge.y) + Math.trunc(edge.height / 2);
      if (x > this.x - grip && x < this.x + grip && y > this.y - grip - grip && y < this.y - grip + grip) {
        this.state = STATE.HANG;
        this.vx = this.vy = this.ax = 0;
        this.ay = -this.map.gravity;
        this.rope = rope;
        this.pos(edge.x, edge.y);
        return;
      }
    }
  }

  updateVelocity() {
    const map = this.map;
    this.vx = f(this.vx + this.ax);
    this.vy = f(this.vy + f(this.ay + map.gravity));
    if (this.vx > this.vMaxX) this.vx = this.vMaxX;
    else if (this.vx < -this.vMaxX) this.vx = -this.vMaxX;
    if (jumping(this.state)) {
      if (this.vy > 0) {
        if (this.vy > map.cellHeight - 1) this.vy = map.cellHeight - 1;
      } else if (this.vy < -this.jumpMaxY) this.vy = -this.jumpMaxY;
    } else {
      if (this.state === STATE.DIE) this.vx = this.ax = 0;
      if (this.vy > this.vMaxY) this.vy = this.vMaxY;
      else if (this.vy < -this.vMaxY) this.vy = -this.vMaxY;
    }
  }

  updateCollisions() {
    const map = this.map;
    const row = this.row();
    let col = this.col();
    const newCol = map.toCol(Math.trunc(f(this.x + this.vx)));
    const newRow = map.toRow(Math.trunc(f(this.y + this.vy)));
    // As in the original's switch, breakable floor never moves the column that
    // is then tested downwards, even once it has stopped being solid.
    if (solidCell(map.cell(row, newCol))) this.vx = 0;
    else if (map.cell(row, newCol).type !== CELL.BREAK) col = newCol;
    const target = map.cell(newRow, col);
    if (target.type === CELL.LADDER || target.type === CELL.BAR) {
      if (this.state === STATE.UP || this.state === STATE.DOWN || this.state === STATE.SLIDE) return;
      if (jumping(this.state)) {
        if (newRow > row && map.cell(row, col).type === CELL.BLANK) {
          this.vy = 0;
          this.state = STATE.STOP;
          this.fixY(row);
        }
      } else if (this.state === STATE.DIE) {
        if (newRow > row && map.cell(row, col).type === CELL.BLANK) this.vy = 0;
      } else this.vy = 0;
    } else if (!(target.actions & ACTION.FALL)) {
      this.vy = 0;
      if (jumping(this.state)) {
        if (newRow > row) {
          this.state = STATE.STOP;
          this.fixY(row);
        } else if (newRow === row) {
          this.state = STATE.STOP;
          this.fixY(row - 1);
        }
      } else if (this.state === STATE.DOWN || this.state === STATE.SLIDE) {
        this.state = STATE.STOP;
        this.fixY(row);
      } else if (this.state === STATE.DIE && newRow > row) this.fixY(row);
    } else if (newRow > row && !jumping(this.state) && this.state !== STATE.DIE) {
      this.setState(STATE.JUMP);
    }
  }

  /** Breakable floor gives way once the character has walked off it. */
  checkBrokenFloor() {
    const map = this.map;
    const row = map.toRow(Math.trunc(this.y) + Math.trunc(map.cellHeight / 2));
    const cell = map.cell(row, this.col());
    const intact = cell.type === CELL.BREAK && cell.state === BREAK_STATE.NORMAL;
    if (this.breakCell) {
      if (!intact) {
        this.breakCell.break();
        this.breakCell = null;
      }
    } else if ((this.state === STATE.STOP || this.state === STATE.LEFT || this.state === STATE.RIGHT) && row < map.rows - 1 && intact) {
      this.breakCell = cell;
    }
  }

  act(input) {
    const map = this.map;
    this.actions = input;
    const row = this.row();
    const col = this.col();
    if (this.state === STATE.DIE) return;

    if (this.actions === 0) {
      this.vx = this.ax = 0;
      if (jumping(this.state)) {
        this.setState(STATE.JUMP);
        if (this.vy < 0) this.vy = 0;
      } else if (this.state === STATE.UP || this.state === STATE.DOWN) {
        this.vy = 0;
        this.ay = -map.gravity;
        this.sprite.paused = true;
      } else if (this.state === STATE.LEFT || this.state === STATE.RIGHT) this.setState(STATE.STOP);
      return;
    }

    if (this.actions & INPUT.LEFT && map.cell(row, col).actions & ACTION.LEFT) {
      this.walk(row, col, -this.aMaxX, STATE.JUMPLEFT, STATE.LEFT);
    } else if (this.actions & INPUT.RIGHT && map.cell(row, col).actions & ACTION.RIGHT) {
      this.walk(row, col, this.aMaxX, STATE.JUMPRIGHT, STATE.RIGHT);
    } else {
      this.vx = this.ax = 0;
    }

    if (this.actions & INPUT.UP && this.state !== STATE.HANG) {
      // "Actions() & HCACTION_UP != 0" in the original is Actions() & 1.
      if (map.cell(row, col).actions & 1) {
        this.setState(STATE.UP);
        if (map.cell(row - 1, col).actions & (ACTION.UP | ACTION.FALL)) {
          this.ay = f(-map.gravity - this.aMaxY);
          this.sprite.paused = false;
          this.fixX(col);
        } else {
          this.ay = -map.gravity;
          this.vy = 0;
          this.sprite.paused = true;
        }
      } else {
        this.ay = 0;
        if (this.state === STATE.UP) {
          this.setState(STATE.STOP);
          this.vy = 0;
        }
      }
    } else if (this.actions & INPUT.DOWN) {
      const down = f(-map.gravity + this.aMaxY);
      const below = map.cell(row + 1, col).actions;
      if (this.state === STATE.HANG) {
        // Lets go of the rope.
        this.vx = this.vy = this.ay = 0;
        this.state = STATE.JUMP;
        this.rope = null;
        this.pos(this.x, f(this.y + this.sprite.maxH));
      } else if (below & ACTION.SLIDE) {
        this.ay = down;
        this.state = STATE.SLIDE;
        this.fixX(col);
      } else if (below & ACTION.DOWN) {
        this.ay = down;
        this.state = STATE.DOWN;
        this.sprite.paused = false;
        this.fixX(col);
      } else if (map.cell(row, col).actions & (ACTION.DOWN | ACTION.SLIDE)) {
        this.ay = down;
        this.sprite.paused = false;
      } else if (below & ACTION.FALL) {
        if (!jumping(this.state) && !(this.actions & INPUT.JUMP)) {
          this.vy = this.ay = 0;
          this.setState(STATE.JUMP);
        }
      } else {
        this.ay = 0;
        if (this.state === STATE.DOWN) {
          this.state = STATE.STOP;
          this.fixY(row);
        }
      }
    }

    if (this.actions & INPUT.JUMP && this.state !== STATE.SLIDE && (!(map.cell(row + 1, col).actions & ACTION.FALL) || this.state === STATE.HANG)) {
      this.vx = this.ax = 0;
      if (!jumping(this.state)) {
        this.ay = 0;
        this.vy = -this.jumpMaxY;
        this.setState(STATE.JUMP);
      }
    }
  }

  walk(row, col, ax, jumpState, walkState) {
    this.ax = ax;
    this.ay = 0;
    if (this.actions & INPUT.JUMP) {
      if (!jumping(this.state)) this.vy = -this.jumpMaxY;
      this.setState(jumpState);
      this.actions &= ~INPUT.JUMP;
    } else if (jumping(this.state)) {
      this.setState(jumpState);
    } else if (this.state !== STATE.HANG) {
      if (this.map.cell(row + 1, col).actions & ACTION.FALL) {
        this.setState(jumpState);
        this.vy = 0;
      } else {
        this.setState(walkState);
      }
    }
  }
}

export class Enemy extends Character {
  constructor(data) {
    super(data);
    this.param1 = data.param1;
  }

  /** `limits` are the main character's top speeds; difficulty is HCPreferences'. */
  initEnemy(clock, sprites, map, limits, difficulty) {
    this.init(clock, sprites, map);
    this.vx = 0;
    const percent = f(1 - f((difficulty - 1) / 8));
    const speed = (max) => Math.max(1, f(f(f(max * percent) / 10) * this.param1));
    this.vMaxX = this.aMaxX = speed(Math.max(1, limits.vMaxX));
    this.vMaxY = this.aMaxY = speed(Math.max(f(0.1), limits.vMaxY));
    for (const sprite of this.states) sprite.setFps(sprite.fps + this.param1 - 5);
  }

  update() {
    this.act(this.actions);
    this.sprite.update();
    this.updateVelocity();
    this.updateCollisions();
    this.pos(f(this.x + this.vx), f(this.y + this.vy));
  }

  turn() {
    if (this.actions & INPUT.RIGHT) this.actions = (this.actions & ~INPUT.RIGHT) | INPUT.LEFT;
    else this.actions = (this.actions & ~INPUT.LEFT) | INPUT.RIGHT;
  }
}

export class BallEnemy extends Enemy {
  constructor(data) {
    super(data);
    // The constructor runs before the parameters are read: always rightwards.
    this.actions = INPUT.RIGHT;
    this.state = STATE.LEFT;
  }

  updateCollisions() {
    const map = this.map;
    const row = this.row();
    let col = this.col();
    const newCol = map.toCol(Math.trunc(f(this.x + this.vx)));
    if (solidCell(map.cell(row, newCol))) {
      this.vx = -this.vx;
      this.turn();
    } else if (map.cell(row, newCol).type !== CELL.BREAK) col = newCol;
    const newRow = map.toRow(Math.trunc(f(this.y + this.vy)));
    const target = map.cell(newRow, col);
    if (target.type === CELL.LADDER || target.type === CELL.BAR) {
      if (this.state === STATE.UP || this.state === STATE.DOWN || this.state === STATE.SLIDE) return;
      if (jumping(this.state)) {
        if (newRow > row && map.cell(row, col).type === CELL.BLANK) {
          this.vy = 0;
          this.turn();
        }
      } else this.vy = 0;
    } else if (!(target.actions & ACTION.FALL)) {
      this.vy = 0;
      if (jumping(this.state)) {
        if (newRow > row) this.actions &= ~INPUT.JUMP;
      } else if (this.state === STATE.DOWN || this.state === STATE.SLIDE) this.actions &= ~INPUT.DOWN;
    } else if (newRow > row && !jumping(this.state)) {
      this.actions &= ~INPUT.JUMP;
    }
  }
}

/** Stands where it is: a character nobody presses a key for. */
export class StaticEnemy extends Enemy {
  update() {
    this.sprite.update();
  }
}

export class RandomEnemy extends Enemy {
  constructor(data, rand) {
    super(data);
    this.rand = rand;
    this.lastCol = 0;
    this.lastRow = 0;
  }

  update() {
    super.update();
    const map = this.map;
    const col = this.col();
    const row = this.row();
    if (this.state === STATE.STOP || this.actions === 0 || this.sprite.paused) {
      const first = this.rand() % 4;
      const [left, right, up, down] = [0, 1, 2, 3].map((i) => 1 << ((first + i) % 4));
      if (map.cell(row, col - 1).actions & left) this.actions = left;
      else if (map.cell(row, col + 1).actions & right) this.actions = right;
      else if (map.cell(row, col).actions & up) this.actions = up;
      else if (map.cell(row + 1, col).actions & down) this.actions = down;
    } else if (this.lastCol !== col || this.lastRow !== row) {
      this.lastCol = col;
      this.lastRow = row;
      const dice = this.rand() % 10;
      if (this.state === STATE.LEFT || this.state === STATE.RIGHT) {
        const below = map.cell(row + 1, col).type;
        const onLadder = map.cell(row, col).type === CELL.LADDER;
        if (dice < 2 && (below === CELL.BAR || below === CELL.LADDER)) this.actions = INPUT.DOWN;
        else if (onLadder) this.actions = INPUT.UP;
      } else if (this.state === STATE.UP || this.state === STATE.DOWN) {
        const side = dice < 4 ? 1 : -1;
        if (!(map.cell(row + 1, col + side).actions & ACTION.FALL)) this.actions = side > 0 ? INPUT.RIGHT : INPUT.LEFT;
      }
    }
  }

  updateCollisions() {
    const map = this.map;
    const row = this.row();
    let col = this.col();
    const newCol = map.toCol(Math.trunc(f(this.x + this.vx)));
    const newRow = map.toRow(Math.trunc(f(this.y + this.vy)));
    if (solidCell(map.cell(row, newCol))) {
      this.vx = this.ax = 0;
      this.actions = 0;
      this.state = STATE.STOP;
    } else if (map.cell(row, newCol).type !== CELL.BREAK) col = newCol;
    const target = map.cell(newRow, col);
    if (target.type === CELL.LADDER || target.type === CELL.BAR) {
      if (this.state === STATE.UP || this.state === STATE.DOWN || this.state === STATE.SLIDE) return;
      if (jumping(this.state)) {
        if (newRow > row && map.cell(row, col).type === CELL.BLANK) {
          this.vy = 0;
          this.state = STATE.STOP;
          this.fixY(row);
          this.turn();
        }
      } else if (this.state === STATE.DIE) {
        if (newRow > row && map.cell(row, col).type === CELL.BLANK) this.vy = 0;
      } else this.vy = 0;
    } else if (!(target.actions & ACTION.FALL)) {
      this.vy = 0;
      if (jumping(this.state)) {
        if (newRow > row) {
          this.actions &= ~INPUT.JUMP;
          this.state = STATE.STOP;
          this.fixY(row);
        }
      } else if (this.state === STATE.DOWN || this.state === STATE.SLIDE) {
        this.actions &= ~INPUT.DOWN;
        this.state = STATE.STOP;
        this.fixY(row);
      } else if (this.state === STATE.DIE && newRow > row) this.fixY(row);
    } else if (newRow > row && !jumping(this.state)) {
      this.actions &= ~INPUT.JUMP;
      this.setState(STATE.JUMP);
    }
  }
}
