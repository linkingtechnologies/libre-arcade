// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The input scripts that the original and the port are both given, and the
// means to run them on the port. The words of a script are those of
// tools/oracle/curses.cpp.

import { LEVELS, LOGO } from '../public/src/assets.js';
import { KEY, NPush } from '../public/src/npush.js';

// Small levels of our own, for the rules that the nineteen seldom or never use:
// two comments styles, more than 79 characters in a line, more rows than the
// screen, gold and a player inside a bold comment, no player at all.
const level = (name, rows) => ({ name, text: `${rows.join('\n')}\n` });
export const TEST_LEVELS = [
  level('Level T0 - nobody', [';Nobody here', ' #####', ' # $x#', ' #####']),
  level('Level T1 - dense', [';Dense', ' ##########', ' #@ O h $ #', ' # h O O  #', ' #$ O h h #', ' # O  $ O #',
    ' #h $ O  x#', ' ##########']),
  level('Level T2 - three', [';Three', ' #########', ' #@ O @ $#   ; bold, with a comma', ' # h $ h #',
    ' #O  @   #   , plain; with a semicolon', ' #x $ O  #', ' #########']),
  level('Level T3 - odd', [';gold $ in a bold line counts too', ' ######', ' #@ $x#', ' ######',
    `, ${'long comment '.repeat(7)}`, ...Array.from({ length: 22 }, (_, i) => `, row ${i + 6}`), ' last row']),
  level('Level T4 - short', [';Short', ' #######', ' #@ $ x#', ' #######']),
  level('Level T5 - last', [';Last', ' #####', ' #@$x#', ' #####']),
];

export const SETS = { real: LEVELS, test: TEST_LEVELS };

const TOKENS = { U: KEY.UP, D: KEY.DOWN, L: KEY.LEFT, R: KEY.RIGHT, E: 10, T: 9 };

export function input(word) {
  const mouse = /^([PV])(\d+),(\d+)$/.exec(word);
  if (mouse) return { type: 'mouse', pressed: mouse[1] === 'P', y: Number(mouse[2]), x: Number(mouse[3]) };
  return { type: 'key', code: TOKENS[word] ?? word.charCodeAt(0) };
}

// The screens of the port: one at the start and one after every input.
export function play(script) {
  const game = new NPush({ levels: SETS[script.levels], logo: LOGO, originalUndo: true });
  const frames = [game.term.dump()];
  for (const word of script.keys.split(' ')) {
    game.send(input(word));
    frames.push(game.term.dump());
  }
  return frames;
}

// ---- the scripts -----------------------------------------------------------

const times = (word, n) => Array(n).fill(word).join(' ');
const join = (...parts) => parts.filter(Boolean).join(' ');

// from the main menu to level number n (1 is the first of the list)
const open = (n) => join('E', times('D', n - 1), 'E');

// level 1 to its end: the four gold pieces, then the exit
const LEVEL1 = join(times('L', 5), times('U', 2), times('R', 10), times('D', 4), times('L', 10), times('R', 5), 'D');

function random(seed) {
  let state = seed;
  return (n) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return (state >>> 8) % n;
  };
}

// Arrows for the most part, with Tab, undo, Enter and the mouse.
function walk(seed, text, length) {
  const next = random(seed);
  const rows = text.split('\n');
  // The mouse stays on cells of the map: outside them the original reads past
  // its memory.
  const height = Math.min(23, rows.length - 1);
  const cell = () => {
    const y = next(height);
    return `${1 + y},${2 + next(Math.max(1, Math.min(78, rows[y].length)))}`;
  };
  const words = [];
  while (words.length < length) {
    const roll = next(100);
    if (roll < 72) words.push('UDLR'[next(4)]);
    else if (roll < 77) words.push('T');
    else if (roll < 86) words.push('u');
    else if (roll < 89) words.push('E');
    else {
      words.push(`P${cell()}`);
      if (next(5) === 0) words.push('UDLRu'[next(5)]);
      words.push(`V${cell()}`);
    }
  }
  return words.join(' ');
}

export function scripts() {
  const list = [
    {
      name: 'menus', levels: 'real',
      keys: join('D D D D U U U U', 'E U U U D D D', times('D', 18), times('U', 17), 'x T L R', 'P7,6 V7,6',
        'U E', 'D E', times('D', 8), times('U', 8), 'U E', 'D D E'),
    },
    {
      name: 'controls', levels: 'real',
      // left, right, up and down become h l k j, then switch, undo and quit
      keys: join('D E', 'E h', 'D E l', 'D E k', 'D E j', 'D E t', 'D E z', 'D E x', 'D E', 'U E',
        'h j k l L', 'l l h k t z u x', 'x', 'E E h h z z x', 'D E D D D D D D D E'),
    },
    { name: 'complete-1', levels: 'real', keys: join(open(1), LEVEL1, 'u x E', 'L L u q', 'E E q') },
    { name: 'blocked-exit', levels: 'real', keys: join(open(1), 'D D D u u u u q') },
    {
      name: 'complete-test', levels: 'test',
      // T4 is finished, T5 follows, then "No more levels"
      keys: join(open(5), 'R R R R', 'u E', 'R R', 'q E', 'U U E'),
    },
    { name: 'nobody', levels: 'test', keys: join(open(1), 'u q E', open(1), 'E') },
  ];
  SETS.real.forEach((l, i) => {
    for (const seed of [1, 2]) {
      list.push({
        name: `walk-${i + 1}-${seed}`, levels: 'real',
        keys: join(open(i + 1), walk(seed * 1000 + i, l.text, 500)),
      });
    }
  });
  TEST_LEVELS.slice(1).forEach((l, i) => {
    for (const seed of [1, 2, 3, 4]) {
      list.push({
        name: `test-${i + 1}-${seed}`, levels: 'test',
        keys: join(open(i + 2), walk(seed * 7000 + i, l.text, 300)),
      });
    }
  });
  return list;
}
