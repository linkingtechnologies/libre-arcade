// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Scripts of what a person can do with the windows, and how the port runs them. The scripts are random walks with a
// fixed seed, so they are the same at every run; tools/oracle/replay.py plays them on the original.

import { startProgram } from '../public/src/program.js';
import { createRandom } from '../public/src/random.js';
import { canonical, hashScreen, screenState } from './state.mjs';

export function newGame(puzzle, seed) {
  const messages = [];
  const saved = [];
  let file = null;
  const host = {
    width: () => 50,
    height: () => 60,
    message: (kind, title, text) => messages.push([kind, title, text]),
    flash: () => {},
    pickFile: async () => file,
    saveFile: (_name, text) => saved.push(text),
    random: createRandom(seed),
    time: () => 0,
  };
  const game = startProgram(host, puzzle);
  return Object.assign(game, {
    messages,
    saved,
    setFile: (content) => {
      file = content ?? null;
    },
  });
}

const menuOf = (game, label) => game.app.menubar._children.filter((c) => c._options.text === label).at(-1)._options.menu;

function invoke(entry) {
  if (entry.state !== 'disabled' && entry.command) entry.command();
}

function find(window, type, text) {
  const queue = [window];
  while (queue.length) {
    const w = queue.shift();
    if (w.constructor.name === type && (text === undefined || w._options.text === text)) return w;
    queue.push(...w._children);
  }
  return null;
}

function findAll(window, type) {
  const found = [];
  const stack = [window];
  while (stack.length) {
    const w = stack.shift();
    if (w.constructor.name === type) found.push(w);
    stack.unshift(...w._children);
  }
  return found;
}

function inDialog(game, window, action) {
  const { tk } = game;
  if (action.a === 'select') tk.doubleClick(find(window, 'Listbox'), action.index);
  else if (action.a === 'button') tk.click(find(window, 'Button', action.text), 1);
  else if (action.a === 'type') find(window, 'Text')._text = action.text;
  else if (action.a === 'score') invoke(findAll(window, 'Menubutton')[action.alg]._options.menu._entries[action.value]);
  else if (action.a === 'close') window.destroy();
  else throw new Error(action.a);
}

const blockingWindow = (game) => game.tk.windows().filter((w) => ['SelectPuzzle', 'EnterPuzzle'].includes(w.constructor.name)).at(-1);

/** Do one action; `take` records the screens after each step taken inside a dialog. */
export async function act(game, action, take) {
  const { P, tk } = game;
  const cells = P.SGWG.grid_widgets.cells;
  if (action.a === 'little') tk.click(cells[action.cell].little_buttons[action.button], action.num);
  else if (action.a === 'toolbar') tk.click(P.SGWG.my_toolbar_buttons[action.index], action.num);
  else if (action.a === 'cellmenu') invoke(cells[action.cell].menu_button._options.menu._entries[action.entry]);
  else if (action.a === 'edit') invoke(menuOf(game, 'Edit')._entries[action.index]);
  else if (action.a === 'window') {
    const window = tk.windows().at(-1);
    if (window) inDialog(game, window, action.inner);
  } else if (action.a === 'file') {
    const entry = menuOf(game, 'File')._entries[action.index];
    if ('choice' in action) {
      if (entry.state !== 'disabled') invoke(entry.menu._entries[action.choice]);
      return;
    }
    game.setFile(action.content);
    invoke(entry);
    const pending = game.waiting.promise;
    game.waiting.promise = Promise.resolve();
    await pending; // reading a file goes on after the file is picked: an error in it arrives here
    if (action.dialog) {
      const window = blockingWindow(game);
      if (window) {
        take();
        for (const inner of action.dialog) {
          if (window._destroyed) break;
          let failed = false;
          try {
            inDialog(game, window, inner);
          } catch {
            failed = true; // as Tk: that handler stops, the dialog stays
          }
          // Once the window closes the port runs what follows at once, the original only after: compared at the end.
          if (!window._destroyed) take(failed ? { error: true } : {});
        }
        if (!window._destroyed) window.destroy();
      }
    }
  } else throw new Error(action.a);
}

export async function play(script, { keep = false, debug = false } = {}) {
  const game = newGame(script.puzzle, script.seed);
  const hashes = [];
  const screens = [];
  const take = (extra = {}) => {
    const text = canonical({ ...screenState(game), ...extra });
    hashes.push(hashScreen(text));
    if (keep) screens.push(text);
  };
  take();
  for (const action of script.actions) {
    let error = false;
    try {
      await act(game, action, take);
    } catch (problem) {
      error = true; // as Tk: the handler stops, the program goes on
      if (debug) console.log('action', JSON.stringify(action), 'raised', problem.stack.split('\n').slice(0, 4).join('\n'));
    }
    take({ error });
  }
  return { hashes, screens };
}

// ------------------------------------------------------------------ the random walks

/** The puzzle of a running game in the program's typed format: rows of ".", "down,", "down\across**". */
export function typedPuzzle(game) {
  const { SGG } = game.P;
  const cells = SGG.sg.sg_sudoku;
  const rows = [];
  for (let y = 0; y < SGG.LENY; y++) {
    let row = '';
    for (let x = 0; x < SGG.LENX; x++) {
      const c = cells[y * SGG.LENX + x];
      if (c.type === SGG.TYPE_SOLVE_ME) row += '*';
      else if (c.type === SGG.TYPE_BLANK) row += '.';
      else if (c.type === SGG.TYPE_SUM_DOWN) row += `${c.sum_down_given},`;
      else if (c.type === SGG.TYPE_SUM_ACROSS) row += `${c.sum_across_given}`;
      else row += `${c.sum_down_given}\\${c.sum_across_given}`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

function damage(text, random) {
  const i = random.randrange(text.length);
  const pieces = ['*', '.', '9', ',', '', '45', '\\', '<CELL>'];
  return text.slice(0, i) + pieces[random.randrange(pieces.length)] + text.slice(i + 1);
}

export async function walk(number) {
  const random = createRandom(1000 + number);
  const pick = (list) => list[random.randrange(list.length)];
  const script = { puzzle: (number * 7) % 200, seed: 500 + number, actions: [] };
  const game = newGame(script.puzzle, script.seed);
  const profile = number % 4; // 0 free play, 1 hints until solved, 2 menus, 3 dialogs and files
  let savedOnce = null;
  const length = profile === 3 ? 30 : 110;
  for (let step = 0; step < length; step++) {
    const { P, tk } = game;
    const solve = P.SGG.sg.sg_sudoku.flatMap((c, i) => (c.type === P.SGG.TYPE_SOLVE_ME ? [i] : []));
    const little = () => {
      if (!solve.length) return toolbar(); // a typed puzzle can have no white cell
      const cell = pick(solve);
      const num = pick([1, 1, 1, 1, 1, 3, 2]);
      // Often the right digit, so that puzzles get somewhere.
      const right = P.SGG.sg.sg_sudoku[cell].solution - 1;
      const button = num === 3 && random.next() < 0.7 ? right : random.randrange(10);
      return { a: 'little', cell, button, num };
    };
    const toolbar = () => ({ a: 'toolbar', index: pick([0, 1, 2, 2, 2, ...Array.from({ length: 19 }, (_, i) => i)]), num: pick([1, 1, 1, 1, 3, 2]) });
    const choice = () => {
      const [index, count] = pick([[7, 2], [8, 3], [9, 9], [10, 5], [11, 5], [12, 2]]);
      return { a: 'file', index, choice: random.randrange(count) };
    };
    const cellmenu = () => (solve.length ? { a: 'cellmenu', cell: pick(solve), entry: pick([0, 1, 1]) } : choice());
    const dialogs = () => {
      const kind = pick(['select', 'enter', 'enter', 'read', 'read', 'save', 'difficulty', 'check', 'solution', 'help']);
      if (kind === 'select') {
        const inner = random.next() < 0.8 ? [{ a: 'select', index: random.randrange(200) }] : [{ a: 'button', text: 'OK' }];
        return { a: 'file', index: 0, dialog: inner };
      }
      if (kind === 'enter') {
        const good = typedPuzzle(game);
        const inner = [];
        if (random.next() < 0.5) inner.push({ a: 'type', text: damage(good, random) }, { a: 'button', text: 'LOAD' });
        if (random.next() < 0.8) inner.push({ a: 'type', text: good }, { a: 'button', text: 'LOAD' });
        inner.push({ a: 'button', text: 'QUIT' });
        return { a: 'file', index: 1, dialog: inner };
      }
      if (kind === 'read') {
        const base = savedOnce && random.next() < 0.6 ? savedOnce : typedPuzzle(game);
        const content = random.next() < 0.35 ? damage(base, random) : base;
        return { a: 'file', index: 2, content, dialog: [{ a: 'type', text: typedPuzzle(game) }, { a: 'button', text: 'LOAD' }, { a: 'button', text: 'QUIT' }] };
      }
      if (kind === 'save') return { a: 'file', index: 3 };
      if (kind === 'difficulty') return { a: 'file', index: 5 };
      if (kind === 'check') return random.next() < 0.3 ? { a: 'file', index: 4 } : little();
      if (kind === 'solution') return { a: 'file', index: 6 };
      return { a: 'file', index: pick([13, 14]) };
    };
    let action;
    const window = tk.windows().at(-1);
    if (window && window.constructor.name === 'ShowDifficulty') {
      action = {
        a: 'window',
        inner: pick([
          { a: 'score', alg: random.randrange(13), value: random.randrange(25) },
          { a: 'button', text: 'Re-calculate' },
          { a: 'button', text: 'OK' },
          { a: 'button', text: 'OK' },
        ]),
      };
    } else if (window) action = { a: 'window', inner: { a: 'close' } };
    else {
      const r = random.next();
      if (profile === 0) action = r < 0.62 ? little() : r < 0.86 ? toolbar() : r < 0.9 ? cellmenu() : r < 0.96 ? choice() : { a: 'edit', index: random.randrange(19) };
      else if (profile === 1) action = r < 0.75 ? { a: 'toolbar', index: 2, num: 1 } : r < 0.82 ? { a: 'toolbar', index: pick([0, 1]), num: 1 } : r < 0.9 ? little() : r < 0.95 ? choice() : toolbar();
      else if (profile === 2) action = r < 0.35 ? choice() : r < 0.55 ? { a: 'edit', index: random.randrange(19) } : r < 0.65 ? cellmenu() : r < 0.85 ? little() : toolbar();
      else action = r < 0.55 ? dialogs() : r < 0.8 ? little() : r < 0.95 ? toolbar() : choice();
    }
    script.actions.push(action);
    try {
      await act(game, action, () => {});
    } catch {
      // recorded when the script is played
    }
    if (game.saved.length) savedOnce = game.saved.at(-1);
  }
  return script;
}

export async function scripts(count = 80) {
  const all = [];
  for (let i = 0; i < count; i++) all.push(await walk(i));
  return all;
}
