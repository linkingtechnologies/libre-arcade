// SPDX-FileCopyrightText: 1992 Kirk Erickson and Silicon Graphics Inc.
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Strategy.c of xblackjack 2.2, translated: the play tables of Edward O. Thorp's
// "complete point-count system", the four hint tables and their messages.
// The original's notice is in ../CREDITS.md.

import { ACE, TWO, THREE, FOUR, FIVE, SIX, SEVEN, EIGHT, NINE, TEN, RANK_NAMES } from './cards.js';

// Columns are the dealer's up card: A, 2, ... 9, 10. 999 is never, -999 always.
const SPLIT_TABLE = [
  [-17, -999, -999, -999, -999, -999, -33, -24, -22, -20], // A,A
  [999, -9, -15, -22, -30, -999, -999, 999, 999, 999], // 2,2
  [999, -21, -34, -999, -999, -999, -999, 6, 999, 999], // 3,3
  [999, 999, 18, 8, 0, 5, 999, 999, 999, 999], // 4,4
  [999, 999, 999, 999, 999, 999, 999, 999, 999, 999], // 5,5
  [999, 0, -3, -8, -13, -16, -8, 999, 999, 999], // 6,6
  [999, -22, -29, -35, -999, -999, -999, -999, 999, 999], // 7,7
  [-18, -999, -999, -999, -999, -999, -999, -999, -999, 24], // 8,8
  [10, -3, -8, -10, -15, -14, 8, -16, -22, 999], // 9,9
  [999, 25, 17, 10, 6, 7, 19, 999, 999, 999], // 10,10
];

const DOUBLE_TABLE = [
  [6, -15, -17, -21, -24, -26, -17, -9, -3, 7], // 10
  [-3, -23, -26, -29, -33, -35, -26, -16, -10, -9], // 11
  [999, 999, 20, 12, 8, 8, 999, 999, 999, 999], // A,9
];

const SOFT_TABLE = [
  [999, 999, 999, 999, 999, 999, 29, 999, 999, 999], // 17
  [-6, -999, -999, -999, -999, -999, -999, -999, 999, 12], // 18
];

const HARD_TABLE = [
  [999, 14, 6, 2, -1, 0, 999, 999, 999, 999], // 12
  [999, 1, -2, -5, -9, -8, 50, 999, 999, 999], // 13
  [999, -5, -8, -13, -17, -17, 20, 38, 999, 999], // 14
  [16, -12, -17, -21, -26, -28, 13, 15, 12, 8], // 15
  [14, -21, -25, -30, -34, -35, 10, 11, 6, 2], // 16
  [-15, -999, -999, -999, -999, -999, -999, -999, -999, -999], // 17
];

const FOOTNOTES = [
  'split if your index is greater',
  '@split (8,8) on 10 only if index < 24',
  '%split (3,3) on 8 when index < -2 or > 6',
  'double down if your index is greater',
  'stand if your index is greater',
];

export function shouldSplit(name, up, index) {
  if (name > TEN) name = TEN;
  if (up > TEN) up = TEN;
  if (name === EIGHT && up === TEN) return index < 24;
  if (name === THREE && up === EIGHT) return index > 6 || index < -2;
  return index > SPLIT_TABLE[name][up];
}

// Harrah's Reno only allows doubling on 10 or 11; A,9 is the one soft hand.
export function shouldDouble(min, max, up, index) {
  if (up > TEN) up = TEN;
  if (min !== max) return min === 10 && max === 20 ? index > DOUBLE_TABLE[2][up] : false;
  return index > DOUBLE_TABLE[max === 10 ? 0 : 1][up];
}

export function shouldStand(min, max, up, index) {
  if (up > TEN) up = TEN;
  if (min !== max) {
    if (max <= 16) return false;
    if (max === 17) return index > SOFT_TABLE[0][up];
    if (max === 18) return index > SOFT_TABLE[1][up];
    return true;
  }
  if (max >= 18) return true;
  if (max <= 11) return false;
  return index > HARD_TABLE[max - 12][up];
}

export const shouldInsure = (index) => index > 8;

/** should_bet() and Set_Bet_Unit(): the unit is state the two share. */
export class Bettor {
  constructor(unit) {
    this.unit = unit;
    this.min = unit;
  }

  shouldBet(bankroll, index) {
    if (index <= 2) return Math.trunc(bankroll < this.unit ? bankroll : this.unit);
    const units = Math.trunc(index / 2) * this.unit;
    return Math.trunc(bankroll < units ? bankroll : units);
  }

  adjustUnit(bankroll) {
    if (this.unit < bankroll / 100) this.unit = Math.trunc(bankroll / 100);
    if (bankroll < 100) this.unit = this.min;
    if (this.unit < this.min) this.unit = this.min;
    return this.unit;
  }
}

// Pixel values of the hint cells; -1 is the panel's own colour.
export const PLAIN = -1;
export const BLACK = 1;
export const WHITE = 2;
export const GREEN = 3;
export const RED = 4;
const YES = [BLACK, GREEN];
const NO = [WHITE, RED];
const DEFAULTS = [PLAIN, PLAIN];

/**
 * The four hint windows. As in the original, a cell is created the first time
 * its table is shown and keeps that text; later only its colours and its greyed
 * state change.
 */
export class HintTables {
  constructor() {
    this.tables = { Split: new Map(), Double: new Map(), Soft: new Map(), Hard: new Map() };
  }

  cells(name) {
    return [...this.tables[name]].map(([key, c]) => [key, c.text, c.fg, c.bg, c.on]);
  }

  label(table, c, r, text, [fg, bg], on) {
    const key = `${c}-${r}`;
    let cell = this.tables[table].get(key);
    if (!cell) {
      cell = { c, r, cs: 1, rs: 1, text, fg: PLAIN, bg: PLAIN, on: true };
      this.tables[table].set(key, cell);
    }
    if (fg !== PLAIN) cell.fg = fg;
    if (bg !== PLAIN) cell.bg = bg;
    cell.on = on ? 1 : 0;
    return cell;
  }

  span(table, c, r, cs, rs, text, colors, on) {
    Object.assign(this.label(table, c, r, text, colors, on), { cs, rs });
  }

  legend(table, up, first, second) {
    this.label(table, 0, 0, first, DEFAULTS, true);
    this.span(table, 1, 0, 11, 1, 'Dealer Shows', DEFAULTS, true);
    this.label(table, 0, 1, second, DEFAULTS, true);
    ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'].forEach((text, i) => {
      this.label(table, i + 1, 1, text, DEFAULTS, up === (i === 9 ? ACE : TWO + i));
    });
  }

  /** ManageSplitDialog(): fills the table and returns the message. */
  split(name, up, index) {
    const t = 'Split';
    if (up > TEN) up = TEN;
    this.legend(t, up, 'your', 'pair');
    [['A,A', ACE], ['10,10', TEN], ['9,9', NINE], ['8,8', EIGHT], ['7,7', SEVEN], ['6,6', SIX], ['5,5', FIVE],
      ['4,4', FOUR], ['3,3', THREE], ['2,2', TWO]].forEach(([text, rank], i) => {
      this.label(t, 0, 2 + i, text, DEFAULTS, name === rank);
    });
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 10; j++) {
        const value = SPLIT_TABLE[i][j];
        let text = value === 999 || value === -999 ? '  ' : String(value);
        let colors = index > value ? YES : NO;
        if (i === EIGHT && j === TEN) {
          text += '@';
          colors = index < 24 ? YES : NO;
        }
        if (i === THREE && j === EIGHT) {
          if (index < -2) {
            text = '-2%';
            colors = YES;
          } else {
            text += '%';
            colors = index > 6 ? YES : NO;
          }
        }
        this.label(t, j === 0 ? 10 : j, i === 0 ? 2 : 12 - i, text, colors, true);
      }
    }
    this.span(t, 0, 12, 11, 2, FOOTNOTES[0], DEFAULTS, true);
    this.span(t, 0, 14, 11, 1, FOOTNOTES[1], DEFAULTS, name === EIGHT && up === TEN);
    this.span(t, 0, 15, 11, 1, FOOTNOTES[2], DEFAULTS, name === THREE && up === EIGHT);

    // The original omits the index from the next two cases; see specs/port-map.md.
    if (name === EIGHT && up === TEN) {
      return index < 24 ? `Split, since ${index} is less than 24` : `Don't split, since ${index} is not less than 24`;
    }
    if (name === THREE && up === EIGHT) {
      if (index > 6) return `Split, since ${index} is greater than 6`;
      if (index < -2) return `Split, since ${index} is less than -2`;
      return `Don't split, since ${index} is between -2 and 6`;
    }
    const value = SPLIT_TABLE[name][up];
    if (value === -999) return `Always split ${RANK_NAMES[name]}s on ${RANK_NAMES[up]}`;
    if (value === 999) return `Never split ${RANK_NAMES[name]}s on ${RANK_NAMES[up]}`;
    if (index > value) return `Split, since ${index} is greater than ${value}`;
    return `Don't split, since ${index} is not greater than ${value}`;
  }

  /** ManageDoubleDialog(). */
  double(min, max, up, index) {
    const t = 'Double';
    if (up > TEN) up = TEN;
    this.legend(t, up, 'you', 'have');
    this.label(t, 0, 2, '11', DEFAULTS, max === 11);
    this.label(t, 0, 3, '10', DEFAULTS, max === 10);
    this.label(t, 0, 4, 'A,9', DEFAULTS, min !== max);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 10; j++) {
        const value = DOUBLE_TABLE[i][j];
        const text = value === 999 || value === -999 ? ' ' : String(value);
        this.label(t, j === 0 ? 10 : j, [3, 2, 4][i], text, index > value ? YES : NO, true);
      }
    }
    this.span(t, 0, 5, 11, 2, FOOTNOTES[3], DEFAULTS, true);

    let i;
    if (min !== max) {
      if (min !== 10 || max !== 20) return 'Never double down with BLACKJACK.';
      i = 2;
    } else {
      i = max - 10;
    }
    const hand = ['10', '11', 'A,9'][i];
    const value = DOUBLE_TABLE[i][up];
    if (value === -999) return `Always double down ${hand} on ${RANK_NAMES[up]}`;
    if (value === 999) return `Never double down ${hand} on ${RANK_NAMES[up]}`;
    if (index > value) return `Double down, since ${index} is greater than ${value}`;
    return `Don't Double down, since ${index} is not greater than ${value}`;
  }

  /** ManageSoftDialog(). */
  soft(total, up, index) {
    const t = 'Soft';
    if (up > TEN) up = TEN;
    this.legend(t, up, 'you', 'have');
    this.label(t, 0, 2, '19+', DEFAULTS, total >= 19);
    this.label(t, 0, 3, '18', DEFAULTS, total === 18);
    this.label(t, 0, 4, '17', DEFAULTS, total === 17);
    this.label(t, 0, 5, '16-', DEFAULTS, total <= 16);
    this.span(t, 1, 2, 10, 1, '  ', NO, true);
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 10; j++) {
        const value = SOFT_TABLE[i][j];
        const text = value === 999 || value === -999 ? ' ' : `${value} `;
        this.label(t, j === 0 ? 10 : j, 4 - i, text, index > value ? NO : YES, true);
      }
    }
    this.span(t, 1, 5, 10, 1, '  ', YES, true);
    this.span(t, 0, 6, 11, 2, FOOTNOTES[4], DEFAULTS, true);

    if (total <= 16) return `Always hit soft ${total}.\n`;
    if (total !== 17 && total !== 18) return 'Always stand at soft 19 or more.';
    const value = SOFT_TABLE[total - 17][up];
    if (value === -999) return `Always stand at soft ${total} on ${RANK_NAMES[up]}.\n`;
    if (value === 999) return `Always hit soft ${total} on ${RANK_NAMES[up]}.\n`;
    if (index > value) return `Stand, since ${index} is greater than ${value}\n`;
    return `Hit, since ${index} is not greater than ${value}\n`;
  }

  /** ManageHardDialog(). */
  hard(total, up, index) {
    const t = 'Hard';
    if (up > TEN) up = TEN;
    this.legend(t, up, 'you', 'have');
    this.label(t, 0, 2, '18+', DEFAULTS, total >= 18);
    for (let n = 17; n >= 12; n--) this.label(t, 0, 20 - n, String(n), DEFAULTS, total === n);
    this.label(t, 0, 9, '11-', DEFAULTS, total <= 11);
    this.span(t, 1, 2, 10, 1, '  ', NO, true);
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 10; j++) {
        const value = HARD_TABLE[i][j];
        const text = value === 999 || value === -999 ? '  ' : String(value).padStart(3);
        this.label(t, j === 0 ? 10 : j, 8 - i, text, index > value ? NO : YES, true);
      }
    }
    this.span(t, 1, 9, 10, 1, '  ', YES, true);
    this.span(t, 0, 10, 11, 2, FOOTNOTES[4], DEFAULTS, true);

    if (total >= 18) return 'Always stand with hard 18 or more.';
    if (total <= 11) return 'Always hit 11 or less.';
    const value = HARD_TABLE[total - 12][up];
    if (value === -999) return `Always stand at hard ${total} on ${RANK_NAMES[up]}.\n`;
    if (value === 999) return `Always hit hard ${total} on ${RANK_NAMES[up]}.\n`;
    if (index > value) return `Stand, since ${index} is greater than ${value}\n`;
    return `Hit, since ${index} is not greater than ${value}\n`;
  }
}
