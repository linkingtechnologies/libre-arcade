// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from HCMap, HCCell, HCBreak and HCContFloor
// (Copyright 2004 Juan Carlos Seijo Pérez, GPL-2.0-or-later).

import { CELL } from './formats.mjs';
import { Sprite } from './sprite.mjs';
import { blit, s16, surface } from './surface.mjs';

export const ACTION = { UP: 1, DOWN: 2, LEFT: 4, RIGHT: 8, FALL: 16, SLIDE: 32 };
export const BREAK_STATE = { NORMAL: 0, BREAKING: 1, BROKEN: 2 };

const ACTIONS = {
  [CELL.BLANK]: ACTION.FALL | ACTION.LEFT | ACTION.RIGHT,
  [CELL.FLOOR]: 0,
  [CELL.CONTFLOOR]: 0,
  [CELL.LADDER]: ACTION.UP | ACTION.DOWN | ACTION.LEFT | ACTION.RIGHT,
  [CELL.BAR]: ACTION.SLIDE | ACTION.DOWN | ACTION.LEFT | ACTION.RIGHT,
  [CELL.BREAK]: 0,
};

class Cell {
  constructor(type, subtype, image = null) {
    this.type = type;
    this.subtype = subtype;
    this.actions = ACTIONS[type];
    this.image = image;
    this.x = 0;
    this.y = 0;
  }
  pos(x, y) {
    this.x = x;
    this.y = y;
  }
  update() {}
  draw(screen) {
    if (this.image) blit(this.image, screen, s16(this.x), s16(this.y));
  }
}

class BreakCell extends Cell {
  constructor(clock, subtype, sprites, prev) {
    super(CELL.BREAK, subtype);
    this.state = BREAK_STATE.NORMAL;
    this.normal = new Sprite(clock, sprites.normal);
    this.breaking = new Sprite(clock, sprites.breaking);
    this.broken = new Sprite(clock, sprites.broken);
    this.prev = prev;
    this.next = null;
    if (prev) prev.next = this;
  }
  update() {
    if (this.state === BREAK_STATE.NORMAL) this.normal.update();
    else if (this.state === BREAK_STATE.BREAKING && this.breaking.update() === -1) {
      this.state = BREAK_STATE.BROKEN;
      this.actions |= ACTION.FALL | ACTION.LEFT | ACTION.RIGHT;
    }
  }
  draw(screen) {
    if (this.state === BREAK_STATE.NORMAL) this.normal.draw(screen);
    else if (this.state === BREAK_STATE.BREAKING) this.breaking.draw(screen);
  }
  /** A run of breakable floor goes all together. */
  break() {
    this.state = BREAK_STATE.BREAKING;
    this.breaking.pos(this.x, this.y);
    if (this.prev?.state === BREAK_STATE.NORMAL) this.prev.break();
    if (this.next?.state === BREAK_STATE.NORMAL) this.next.break();
  }
  pos(x, y) {
    super.pos(x, y);
    [this.normal, this.breaking, this.broken][this.state].pos(x, y);
  }
}

/** The picture of a continuous floor cell, pieced together from its neighbours. */
function contFloorImage(parts, n7, n8, n9, n4, n6, n1, n2, n3) {
  const { width: cw, height: ch } = parts.c1;
  const { width: iw, height: ih } = parts.i;
  const image = surface(cw * 2 + iw, ch * 2 + ih);
  const paste = (part, w, h, x, y) => blit(parts[part], image, x, y, w, h);
  const corner = (diagonal, side, above, names, x, y) => {
    const [full, noAbove, noSide, alone, noDiagonal, edgeSide, edgeAbove] = names;
    let part;
    if (diagonal) part = side ? (above ? full : noAbove) : above ? noSide : alone;
    else part = side ? (above ? noDiagonal : edgeSide) : above ? edgeAbove : alone;
    paste(part, cw, ch, x, y);
  };
  corner(n7, n4, n8, ['c', 'cu', 'cl', 'c7', 'cul', 'cu', 'cl'], 0, 0);
  corner(n9, n6, n8, ['c', 'cu', 'cr', 'c9', 'cur', 'cu', 'cr'], cw + iw, 0);
  corner(n1, n4, n2, ['c', 'cdl', 'cl', 'c1', 'cdl', 'cd', 'cl'], 0, ch + ih);
  corner(n3, n6, n2, ['c', 'cd', 'cr', 'c3', 'cdr', 'cd', 'cr'], cw + iw, ch + ih);
  paste(n8 ? 'sv' : 's8', iw, ch, cw, 0);
  paste(n2 ? 'sv' : 's2', iw, ch, cw, ch + ih);
  paste(n4 ? 'sh' : 's4', cw, ih, 0, ch);
  paste(n6 ? 'sh' : 's6', cw, ih, cw + iw, ch);
  paste('i', iw, ih, cw, ch);
  return image;
}

export class HCMap {
  constructor(clock, theme, level) {
    this.gravity = level.gravity;
    this.rows = level.rows;
    this.cols = level.cols;
    this.exitRow = level.exitRow;
    this.exitCol = level.exitCol;
    this.cellWidth = theme.floor[0].width;
    this.cellHeight = theme.floor[0].height;
    this.width = this.cellWidth * this.cols;
    this.height = this.cellHeight * this.rows;
    this.x = 0;
    this.y = 0;
    let prevBreak = null;
    this.cells = level.cells.map((line) =>
      line.map(({ type, subtype }) => {
        if (type !== CELL.BREAK) prevBreak = null;
        switch (type) {
          case CELL.FLOOR:
            return new Cell(type, subtype, theme.floor[subtype]);
          case CELL.CONTFLOOR:
            return new Cell(type, subtype);
          case CELL.BAR:
            return new Cell(type, subtype, theme.bar[subtype]);
          case CELL.LADDER:
            return new Cell(type, subtype, theme.ladder[subtype]);
          case CELL.BREAK:
            prevBreak = new BreakCell(clock, subtype, theme.breaks[subtype], prevBreak);
            return prevBreak;
          default:
            return new Cell(CELL.BLANK, subtype);
        }
      }),
    );
    // As in the original, only cells next to an inner floor cell get a picture.
    const solid = (row, col) => this.cells[row]?.[col]?.type === CELL.CONTFLOOR;
    for (let row = 1; row < this.rows - 1; row++) {
      for (let col = 1; col < this.cols - 1; col++) {
        if (!solid(row, col)) continue;
        for (let r = row - 1; r <= row + 1; r++) {
          for (let c = col - 1; c <= col + 1; c++) {
            if (!solid(r, c)) continue;
            this.cells[r][c].image = contFloorImage(
              theme.contFloor[this.cells[r][c].subtype],
              solid(r - 1, c - 1), solid(r - 1, c), solid(r - 1, c + 1),
              solid(r, c - 1), solid(r, c + 1),
              solid(r + 1, c - 1), solid(r + 1, c), solid(r + 1, c + 1),
            );
          }
        }
      }
    }
    this.drawn = this.cells.flat().filter((cell) => cell.type !== CELL.BLANK);
  }
  cell(row, col) {
    return this.cells[Math.max(0, Math.min(row, this.rows - 1))][Math.max(0, Math.min(col, this.cols - 1))];
  }
  toCol(x) {
    const at = x - Math.trunc(this.x);
    return at < 0 ? 0 : Math.min(Math.trunc(at / this.cellWidth), this.cols - 1);
  }
  toRow(y) {
    const at = y - Math.trunc(this.y);
    return at < 0 ? 0 : Math.min(Math.trunc(at / this.cellHeight), this.rows - 1);
  }
  toX(col) {
    return col * this.cellWidth + Math.trunc(this.x) + Math.trunc(this.cellWidth / 2);
  }
  toY(row) {
    return row * this.cellHeight + Math.trunc(this.y) + this.cellHeight - 1;
  }
  pos(x, y) {
    this.x = x;
    this.y = y;
    this.cells.forEach((line, row) => line.forEach((cell, col) => cell.pos(Math.fround(x + col * this.cellWidth), Math.fround(y + row * this.cellHeight))));
  }
  update() {
    for (const cell of this.drawn) cell.update();
  }
  draw(screen) {
    for (const cell of this.drawn) cell.draw(screen);
  }
}
