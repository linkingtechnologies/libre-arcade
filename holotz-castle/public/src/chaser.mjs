// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from HCEnemyChaser (Copyright 2004 Juan Carlos Seijo Pérez,
// GPL-2.0-or-later): the enemy that looks for a way to the character.
//
// The original leaves its path and counters uninitialised and can read past the
// path it has; here they start at zero and read as zero, as the oracle makes
// them (tools/oracle/harness.cc).

import { CELL } from './formats.mjs';
import { Enemy, INPUT, STATE } from './character.mjs';
import { ACTION, BREAK_STATE } from './map.mjs';

const f = Math.fround;
const CLOSED = INPUT.UP | INPUT.DOWN | INPUT.LEFT | INPUT.RIGHT;
const NOTHING = { row: 0, col: 0, action: 0 };

export class ChaserEnemy extends Enemy {
  constructor(data, rand) {
    super(data);
    this.rand = rand;
    this.param2 = data.param2;
    this.state = STATE.LEFT;
    this.chased = null;
    this.chaseIndex = 0;
    this.path = [];
    this.pathLength = 0;
    this.trial = [];
    this.trialLength = 0;
    this.finalRow = this.finalCol = this.nextRow = this.nextCol = 0;
  }

  initEnemy(...args) {
    super.initEnemy(...args);
    const map = this.map;
    this.depth = Math.max(Math.trunc((this.param2 * (map.rows + map.cols)) / 10), 3);
    this.search = map.cells.map((line, row) =>
      line.map((cell, col) => ({ cell, row, col, action: 0, tried: 0, visited: false, depth: 0, prev: null })),
    );
  }

  /** `tried` is deliberately not cleared: what a search leaves, the next one finds. */
  resetSearch() {
    const map = this.map;
    const cells = this.search;
    const close = (row, col, bit) => {
      if (cells[row]?.[col]) cells[row][col].tried |= bit;
    };
    const closeAround = (row, col) => {
      close(row - 1, col, INPUT.DOWN);
      close(row, col - 1, INPUT.RIGHT);
      close(row + 1, col, INPUT.UP);
      close(row, col + 1, INPUT.LEFT);
    };
    for (let row = 0; row < map.rows; row++) {
      for (let col = 0; col < map.cols; col++) {
        const node = cells[row][col];
        const cell = node.cell;
        node.prev = null;
        if (cell.type === CELL.FLOOR || cell.type === CELL.CONTFLOOR) {
          node.tried = CLOSED;
          closeAround(row, col);
        } else if (cell.type === CELL.LADDER) {
          if (map.cell(row + 1, col - 1).type === CELL.BLANK) node.tried |= INPUT.LEFT;
        } else if (cell.type === CELL.BAR) {
          node.tried |= INPUT.LEFT | INPUT.RIGHT;
        } else if (cell.type === CELL.BREAK && cell.state === BREAK_STATE.NORMAL) {
          closeAround(row, col);
        }
        node.action = 0;
        node.visited = false;
        node.depth = 0;
      }
    }
  }

  /** A straight line to the target: 0 on the way, 1 there, -1 no way. */
  goToSimple(row, col) {
    const map = this.map;
    const curRow = this.row();
    const curCol = this.col();
    if (row !== curRow && col !== curCol) return -1;
    if (row !== curRow) {
      if (row > curRow) {
        for (let i = curRow; i <= row; i++) if (!(map.cell(i, curCol).actions & (ACTION.DOWN | ACTION.FALL))) return -1;
        this.actions = INPUT.DOWN;
      } else {
        for (let i = curRow; i >= row; i--) if (!(map.cell(i, curCol).actions & ACTION.UP)) return -1;
        this.actions = INPUT.UP;
      }
    } else if (col !== curCol) {
      const step = col > curCol ? 1 : -1;
      const wanted = col > curCol ? ACTION.RIGHT : ACTION.LEFT;
      for (let i = curCol; i !== col + step; i += step) if (!(map.cell(curRow, i).actions & wanted)) return -1;
      this.actions = col > curCol ? INPUT.RIGHT : INPUT.LEFT;
    } else {
      return 1;
    }
    this.nextRow = row;
    this.nextCol = col;
    return 0;
  }

  /** Depth-first search for the shortest of the first few ways found. */
  goTo(row, col) {
    if (this.finalRow === row && this.finalCol === col && this.pathLength !== 0xffffffff) return 0;
    const map = this.map;
    const curRow = this.row();
    const curCol = this.col();
    this.resetSearch();
    const cells = this.search;
    const target = cells[row][col];
    let node = cells[curRow][curCol];
    if (node === target) return 0;
    node.visited = true;
    let index = 0;
    let found = 0;
    this.pathLength = 0xffffffff;
    this.trialLength = 0;
    const record = (action) => {
      this.trial[index] = { row: node.row, col: node.col, action };
    };
    const advance = (next, action, back) => {
      next.prev = node;
      record(action);
      index++;
      node.visited = true;
      next.depth = node.depth + 1;
      node = next;
      node.tried |= back;
    };
    for (;;) {
      const actions = node.cell.actions;
      if (node.depth > this.depth) node.tried = CLOSED;
      if (map.cell(node.row + 1, node.col).type === CELL.BLANK && node.prev && !(node.prev.action & INPUT.JUMP)) {
        node.tried |= INPUT.LEFT | INPUT.RIGHT;
      }
      if (!(node.tried & INPUT.DOWN)) {
        node.tried |= INPUT.DOWN;
        const next = cells[node.row + 1]?.[node.col];
        if (next && (actions & (ACTION.DOWN | ACTION.FALL) || map.cell(node.row + 1, node.col).actions & ACTION.DOWN) && !next.visited) {
          advance(next, INPUT.DOWN, INPUT.UP);
        }
      } else if (!(node.tried & INPUT.LEFT)) {
        node.tried |= INPUT.LEFT;
        const next = cells[node.row][node.col - 1];
        if (next && actions & ACTION.LEFT && !next.visited) advance(next, INPUT.LEFT, INPUT.RIGHT);
      } else if (!(node.tried & INPUT.RIGHT)) {
        node.tried |= INPUT.RIGHT;
        const next = cells[node.row][node.col + 1];
        if (next && actions & ACTION.RIGHT && !next.visited) advance(next, INPUT.RIGHT, INPUT.LEFT);
      } else if (!(node.tried & INPUT.UP)) {
        node.tried |= INPUT.UP;
        const next = cells[node.row - 1]?.[node.col];
        if (next && !next.visited && actions & ACTION.UP) advance(next, INPUT.UP, INPUT.DOWN);
      } else {
        node.tried = 0;
        node.visited = false;
        node.depth = 0;
        node = node.prev;
        if (index > 0) index--;
        if (!node) break;
        node.visited = false;
      }
      if (node === target) {
        node.visited = false;
        if (node.prev) record(node.action);
        this.finalRow = row;
        this.finalCol = col;
        found++;
        this.trialLength = index + 1;
        if (this.pathLength > this.trialLength) {
          for (let i = 0; i <= this.depth; i++) this.path[i] = this.trial[i] ?? NOTHING;
          this.pathLength = this.trialLength;
        }
        node.visited = false;
        node.depth = 0;
        node = node.prev;
        if (node) node.visited = false;
        if (index > 0) index--;
        if (found > this.param2 || !node) break;
      }
    }
    if (found === 0) return -1;
    this.chaseIndex = 0;
    return 0;
  }

  chase() {
    const chased = this.chased;
    if (!chased) return;
    const map = this.map;
    this.actions = 0;
    let row = map.toRow(Math.trunc(chased.y));
    let col = map.toCol(Math.trunc(chased.x));
    const curRow = this.row();
    const curCol = this.col();
    const inTheAir = [STATE.JUMP, STATE.JUMPLEFT, STATE.JUMPRIGHT, STATE.HANG].includes(chased.state);
    if (inTheAir || (Math.abs(curRow - row) + Math.abs(curCol - col) <= this.depth && this.goTo(row, col) === 0)) {
      const at = () => this.path[this.chaseIndex] ?? NOTHING;
      if (at().col !== curCol || (at().row !== curRow && this.chaseIndex < this.depth - 1)) this.chaseIndex++;
      if (at().col === curCol && at().row === curRow) {
        this.actions = at().action;
        this.nextRow = curRow;
        this.nextCol = curCol;
        return;
      }
      this.pathLength = 0xffffffff;
    }
    if (this.goToSimple(this.nextRow, this.nextCol) !== -1) return;
    const rand = this.rand;
    const choice = rand() % 4;
    const sign = rand() % 2 === 0 ? 1 : -1;
    if (choice === 2) {
      col = sign * (rand() % this.depth) + 1;
      if (this.goToSimple(curRow, curCol + col) !== 0) {
        row = sign * ((rand() % this.depth) + 1);
        this.goToSimple(curRow + row, curCol);
      }
    } else {
      row = sign * ((rand() % this.depth) + 1);
      if (this.goToSimple(curRow + row, curCol) !== 0) {
        col = sign * ((rand() % this.depth) + 1);
        this.goToSimple(curRow, curCol + col);
      }
    }
  }

  update() {
    this.sprite.update();
    this.chase();
    this.act(this.actions);
    this.updateVelocity();
    this.updateCollisions();
    this.pos(f(this.x + this.vx), f(this.y + this.vy));
  }
}
