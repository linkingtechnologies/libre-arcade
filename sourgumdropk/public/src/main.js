// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page: it starts the program, draws its windows and turns mouse, touch and keys into the program's own buttons.

import { LANGUAGES, page, translate } from './i18n.js';
import { startProgram } from './program.js';
import { PyError } from './py.js';
import { createRandom } from './random.js';
import { colour, createView } from './view.js';

// The size of a cell as the original measures it on Windows (Tk 8.6 at 96 dots per inch).
const CELL = { width: 47, height: 46 };
const LANGUAGE_KEY = 'sourgumdropk-language';

const $ = (id) => document.getElementById(id);
const stored = () => {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
};
let language = LANGUAGES.includes(stored()) ? stored() : navigator.language?.startsWith('it') ? 'it' : 'en';
const say = (text) => translate(language, text);

let game;
let selected = null; // the cell the keys act on
let keys = false; // the chosen cell is outlined only while the keys are in use
let picker = null; // { cell, mode } : the large digit buttons for touch screens
const messages = [];

// ------------------------------------------------------------------ what the program asks of the page

function pickFile() {
  return new Promise((resolve) => {
    const input = $('file');
    const done = (value) => {
      input.onchange = null;
      input.oncancel = null;
      input.value = '';
      resolve(value);
    };
    input.onchange = () => (input.files[0] ? input.files[0].text().then(done, () => done(null)) : done(null));
    input.oncancel = () => done(null);
    input.click();
  });
}

function saveFile(name, text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/xml' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** The colours that run along the toolbar when the puzzle is solved. */
function flash(colours) {
  requestAnimationFrame(() => {
    const buttons = [...document.querySelectorAll('.toolbar-button')];
    let step = 0;
    for (const name of colours)
      for (const button of buttons) {
        const shown = colour(name.toLowerCase());
        setTimeout(() => button.style.setProperty('background-color', shown, 'important'), step++ * 25);
      }
    setTimeout(() => render(), step * 25 + 200);
  });
}

function start() {
  const host = {
    width: () => CELL.width,
    height: () => CELL.height,
    message: (kind, title, text) => messages.push({ kind, title, text }),
    flash,
    pickFile,
    saveFile,
    random: createRandom((Date.now() ^ (Math.random() * 0x100000000)) >>> 0),
    time: () => Date.now() / 1000,
  };
  game = startProgram(host);
  selected = null;
  picker = null;
}

// ------------------------------------------------------------------ doing what the person asks

function failed(error) {
  if (error instanceof PyError && error.kind === 'SystemExit') {
    messages.push({ kind: 'fatal', title: 'SourGumdropK', text: page(language, 'stopped') });
  } else console.warn(error); // as Tk: the handler stops and the program goes on
}

/** Run one of the program's handlers, then draw. */
function run(handler) {
  view.closeMenus();
  try {
    handler();
  } catch (error) {
    failed(error);
  }
  const pending = game.waiting.promise;
  game.waiting.promise = Promise.resolve();
  render();
  pending.then(
    () => render(),
    (error) => {
      failed(error);
      render();
    },
  );
}

const cells = () => game.P.SGWG.grid_widgets.cells;
const isSolve = (index) => game.P.SGG.sg.sg_sudoku[index].type === game.P.SGG.TYPE_SOLVE_ME;
const solveCells = () => game.P.SGG.sg.sg_sudoku.map((_, i) => i).filter(isSolve);
const cellOf = (widget) => {
  const index = cells().findIndex((c) => c.cell_frame === widget.master || c.cell_frame === widget);
  return index >= 0 && isSolve(index) ? index : null;
};
const toolbarIndex = (widget) => game.P.SGWG.my_toolbar_buttons.indexOf(widget);

function press(widget, number, element, { touch = false, hold = false }) {
  keys = false;
  const cell = cellOf(widget);
  if (cell !== null) {
    selected = cell;
    // Little buttons are too small for a finger: a tap opens the large ones.
    if (touch && number === 1) {
      picker = { cell, mode: picker?.mode ?? 1 };
      view.closeMenus();
      render();
      return;
    }
  }
  // Holding a finger is the right button; on a toolbar button with no hint to dismiss it asks what the method is.
  if (hold && toolbarIndex(widget) >= 0 && widget._options.background !== 'red' && widget._options.bg !== 'red') number = 2;
  const options = widget._options;
  if (number === 1 && widget.constructor.name === 'Menubutton' && !widget._bindings['<Button-1>']) {
    if (options.menu && options.state !== 'disabled') view.popup(options.menu, element);
    return;
  }
  run(() => game.tk.click(widget, number));
}

const view = createView({
  game: () => game,
  translate: say,
  press,
  double: (widget, index) => run(() => game.tk.doubleClick(widget, index)),
  choose: (entry) => {
    if (entry.state !== 'disabled' && entry.command) run(entry.command);
    else render();
  },
  describe(widget, element) {
    const cell = cells().findIndex((c) => c.cell_frame === widget);
    if (cell >= 0) {
      element.dataset.cell = String(cell);
      element.classList.add('cell');
      if (keys && cell === selected) element.classList.add('is-selected');
    }
  },
});

// ------------------------------------------------------------------ drawing

function panel(title, close) {
  const box = document.createElement('section');
  box.className = 'panel';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  const bar = document.createElement('header');
  const name = document.createElement('span');
  name.textContent = title;
  bar.append(name);
  if (close) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '×';
    button.setAttribute('aria-label', page(language, 'close'));
    button.addEventListener('click', close);
    bar.append(button);
  }
  const body = document.createElement('div');
  body.className = 'panel-body';
  box.append(bar, body);
  return { box, body };
}

function overlay(box) {
  const shade = document.createElement('div');
  shade.className = 'overlay';
  shade.append(box);
  $('layers').append(shade);
  return shade;
}

function button(label, action, className = '') {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  if (className) element.className = className;
  element.addEventListener('click', action);
  return element;
}

function drawMessage() {
  const [message] = messages;
  if (!message) return;
  const { box, body } = panel(say(message.title).trim(), null);
  box.classList.add('message');
  const text = document.createElement('p');
  text.textContent = say(message.text).trim();
  const ok = button(page(language, 'ok'), () => {
    messages.shift();
    if (message.kind === 'fatal') start();
    render();
  });
  body.append(text, ok);
  overlay(box);
  ok.focus();
}

function drawPicker() {
  if (!picker) return;
  const { cell } = picker;
  const widgets = cells()[cell];
  const state = game.P.SGG.sg.sg_sudoku[cell];
  const { box, body } = panel(page(language, 'digits'), () => {
    picker = null;
    render();
  });
  box.classList.add('picker');

  const modes = document.createElement('div');
  modes.className = 'modes';
  for (const [mode, key] of [
    [1, 'remove'],
    [3, 'answer'],
  ]) {
    const choice = button(page(language, key), () => {
      picker.mode = mode;
      render();
    });
    choice.setAttribute('aria-pressed', String(picker.mode === mode));
    modes.append(choice);
  }

  const digits = document.createElement('div');
  digits.className = 'digits';
  for (let d = 0; d < 9; d++) {
    const key = button(String(d + 1), () => run(() => game.tk.click(widgets.little_buttons[d], picker.mode)));
    if (state.guess === d + 1) key.classList.add('is-answer');
    else if (!state.candidates[d]) key.classList.add('is-removed');
    digits.append(key);
  }

  const reset = button('R', () => run(() => game.tk.click(widgets.little_buttons[9], 1)));
  reset.setAttribute('aria-label', page(language, 'reset'));
  digits.append(reset);

  const more = document.createElement('div');
  more.className = 'modes';
  const entries = widgets.menu_button._options.menu._entries;
  more.append(
    button(page(language, 'solution'), () => run(entries[0].command)),
    button(page(language, 'colour'), () => run(entries[1].command)),
  );
  body.append(modes, digits, more);
  overlay(box).classList.add('low');
}

/** Make the window as large as fits, without scrolling. */
function fit() {
  for (const element of [$('window'), ...document.querySelectorAll('.panel')]) {
    element.style.zoom = '1';
    const inLayer = element.id !== 'window';
    const room = inLayer ? { width: window.innerWidth - 16, height: window.innerHeight - 16 } : { width: $('stage').clientWidth - 4, height: $('stage').clientHeight - 4 };
    const size = element.getBoundingClientRect();
    const limit = element.classList.contains('picker') ? 1 : inLayer ? 1.5 : 2.5;
    element.style.zoom = String(Math.min(limit, room.width / size.width, room.height / size.height));
  }
}

function render() {
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-say]')) element.textContent = page(language, element.dataset.say);
  for (const element of document.querySelectorAll('[data-language]')) element.hidden = element.dataset.language !== language;
  for (const element of document.querySelectorAll('[data-choose]')) element.setAttribute('aria-pressed', String(element.dataset.choose === language));

  const root = game.tk.root;
  $('window-title').textContent = root._title ?? 'SourGumdropK';
  view.main($('window-contents'));
  for (const element of document.querySelectorAll('#window .tk-button')) element.classList.add('toolbar-button');
  // On a phone held upright the method buttons go on two lines of their own, large enough for a finger.
  const toolbar = document.querySelector('#window .toolbar-button')?.parentElement;
  if (toolbar && window.innerWidth < 600 && window.innerHeight > window.innerWidth) {
    toolbar.classList.add('toolbar-wrapped');
    toolbar.style.width = toolbar.style.height = '';
    const holder = toolbar.parentElement;
    holder.style.gridRow = '2';
    holder.style.gridColumn = '1 / span 3';
  }
  document.body.style.cursor = root._options.cursor === 'watch' ? 'progress' : '';

  $('layers').replaceChildren();
  // As on a desktop, two of the program's windows stand side by side when there is room.
  let shade = null;
  for (const toplevel of game.tk.windows()) {
    const { box, body } = panel(say(toplevel._title ?? '').trim(), () => run(() => toplevel.destroy()));
    view.contents(body, toplevel);
    if (shade) shade.append(box);
    else shade = overlay(box);
  }
  drawPicker();
  drawMessage();
  fit();
}

// ------------------------------------------------------------------ keys

const busy = () => messages.length > 0 || game.tk.windows().length > 0 || $('help').open;

function move(dx, dy) {
  const { LENX, LENY } = game.P.SGG;
  const list = solveCells();
  if (selected === null || !list.includes(selected)) selected = list[0];
  else {
    let x = selected % LENX;
    let y = Math.floor(selected / LENX);
    for (let i = 0; i < Math.max(LENX, LENY); i++) {
      x = (x + dx + LENX) % LENX;
      y = (y + dy + LENY) % LENY;
      if (list.includes(y * LENX + x)) break;
    }
    if (list.includes(y * LENX + x)) selected = y * LENX + x;
  }
  render();
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (view.menuOpen) view.closeMenus();
    else if (picker) {
      picker = null;
      render();
    }
    return;
  }
  if (busy() || event.target.closest('textarea, input')) return;
  keys = true;
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
  const toolbar = (index, number = 1) => run(() => game.tk.click(game.P.SGWG.my_toolbar_buttons[index], number));
  if (arrows[event.key]) move(...arrows[event.key]);
  else if (digit && selected !== null && isSolve(selected)) {
    const answer = event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;
    const cell = selected;
    run(() => game.tk.click(cells()[cell].little_buttons[digit - 1], answer ? 3 : 1));
  } else if (event.key.toLowerCase() === 'r' && !event.ctrlKey && !event.metaKey && selected !== null) {
    const cell = selected;
    run(() => game.tk.click(cells()[cell].little_buttons[9], 1));
  } else if (event.key.toLowerCase() === 'u' || event.key === 'Backspace' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z')) toolbar(0);
  else if (event.key.toLowerCase() === 'h' || event.key === '?') toolbar(2);
  else return;
  event.preventDefault();
});

// ------------------------------------------------------------------ the page's own controls

for (const element of document.querySelectorAll('[data-choose]'))
  element.addEventListener('click', () => {
    language = element.dataset.choose;
    try {
      localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // private windows: the choice lasts until the page is closed
    }
    view.closeMenus();
    render();
  });
$('open-help').addEventListener('click', () => $('help').showModal());
$('close-help').addEventListener('click', () => $('help').close());
window.addEventListener('resize', () => {
  view.closeMenus();
  render(); // the toolbar is laid out by the shape of the window
});

start();
render();
