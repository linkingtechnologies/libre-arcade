// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The page: controls, mouse, touch and keyboard around the rules, the board and the computer.

import { drawBoard, pictureNames } from './draw.js';
import { from, makeMove, movesOfPiece, newBoard, to, winner } from './engine.js';
import { describe, LANGUAGES, words } from './i18n.js';
import { parseRules } from './rules.js';
import { DEFAULT_VARIANT, VARIANTS, facts, maxLevel, whitePlayer } from './variants.js';

const THEME = '50'; // the largest pictures of the original, shrunk to fit the window
const SIZE = Number(THEME);
const SETTINGS = 'libre-arcade-hnefatafl';
const PAUSE = 450; // the computer never answers faster than this, so a move can be followed

const byId = (id) => document.getElementById(id);
const canvas = byId('board');
const shown = canvas.getContext('2d');
// The board is drawn at the size of the original's pictures, then shrunk or stretched to the screen.
const sheet = document.createElement('canvas');
const context = sheet.getContext('2d');
const images = new Map();
const rulesFiles = new Map();

const settings = {
  language: navigator.language?.startsWith('it') ? 'it' : 'en',
  variant: DEFAULT_VARIANT,
  white: 'person',
  black: 'computer',
  level: 3, // the original's own starting level
  largeLevel: 2, // on the 19×19 boards level 3 takes many seconds a move
};

let rules;
let board;
let history = [];
let past = []; // what undo goes back to
let last = null;
let result = -1;
let selected = -1;
let marked = [];
let cursor = -1; // shown only while the keyboard is used
let worker = null;
let timer = 0;
let note = '';
let noteTimer = 0;

const say = () => words(settings.language);
const colourOf = (player) => (player === whitePlayer(rules) ? 'white' : 'black');
const isPerson = (player) => settings[colourOf(player)] === 'person';
const levelKey = () => (rules.width >= 19 ? 'largeLevel' : 'level');
const level = () => Math.min(settings[levelKey()], maxLevel(rules));

function loadSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS) ?? '{}');
    if (LANGUAGES.includes(stored.language)) settings.language = stored.language;
    if (VARIANTS.some((variant) => variant.file === stored.variant)) settings.variant = stored.variant;
    for (const colour of ['white', 'black']) {
      if (['person', 'computer'].includes(stored[colour])) settings[colour] = stored[colour];
    }
    for (const key of ['level', 'largeLevel']) if ([1, 2, 3, 4].includes(stored[key])) settings[key] = stored[key];
  } catch {
    // Storage may be closed to the page; the defaults do.
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS, JSON.stringify(settings));
  } catch {
    // Nothing to keep, nothing lost.
  }
}

const surface = {
  picture: (name, x, y) => context.drawImage(images.get(name), x, y),
  fill: (colour, x, y, width, height) => {
    context.fillStyle = colour;
    context.fillRect(x, y, width, height);
  },
};

function paint() {
  drawBoard(surface, rules, board.pieces, THEME, { selected, marked, last });
  if (cursor >= 0) {
    context.strokeStyle = '#ffd54a';
    context.lineWidth = 4;
    context.strokeRect((cursor % rules.width) * SIZE + 3, Math.floor(cursor / rules.width) * SIZE + 3, SIZE - 6, SIZE - 6);
  }
  shown.imageSmoothingQuality = 'high';
  shown.drawImage(sheet, 0, 0, canvas.width, canvas.height);
}

// The board is square and takes what the window leaves.
function fit() {
  const stage = byId('stage');
  const side = Math.floor(Math.min(stage.clientWidth, stage.clientHeight - 4));
  const width = Math.max(side, 120);
  byId('frame').style.width = `${width}px`;
  const pixels = Math.round(width * window.devicePixelRatio);
  if (canvas.width !== pixels) {
    canvas.width = pixels;
    canvas.height = pixels; // every board is square
    if (rules) paint();
  }
}

function outcome() {
  const reasons = say().reason;
  const escaped = rules.escapeSquares.some((pos) => (board.pieces[pos] & rules.tpEscape) !== 0);
  const taken = rules.pieceTypes.some((type) => type?.captLoss && !board.pieces.includes(type.bit));
  return `${say().wins[colourOf(result)]}: ${escaped ? reasons.escape : taken ? reasons.taken : reasons.stuck}.`;
}

function show() {
  const status = byId('status');
  if (note) status.textContent = note;
  else if (result !== -1) status.textContent = outcome();
  else status.textContent = (worker ? say().thinking : say().toMove)[colourOf(board.turn)];
  status.classList.toggle('over', result !== -1);
  byId('undo').disabled = !past.some((step) => isPerson(step.turn));
  byId('level').disabled = settings.white === 'person' && settings.black === 'person';
  canvas.setAttribute('aria-label', `${say().board}: ${status.textContent}`);
  paint();
}

function flash(text) {
  note = text;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => {
    note = '';
    show();
  }, 1400);
  show();
}

function stopThinking() {
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
  byId('progress').style.width = '0';
}

function think() {
  if (result !== -1 || isPerson(board.turn) || byId('help').open) return;
  const started = performance.now();
  const current = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
  worker = current;
  current.onmessage = ({ data }) => {
    if (worker !== current) return;
    if (data.answer === undefined) {
      byId('progress').style.width = `${Math.round(data.progress * 100)}%`;
      return;
    }
    timer = setTimeout(() => {
      stopThinking();
      if (data.answer >= 0) play(from(data.answer), to(data.answer));
    }, Math.max(0, PAUSE - (performance.now() - started)));
  };
  current.onerror = () => {
    stopThinking();
    flash('…');
  };
  current.postMessage({
    rules, pieces: board.pieces, turn: board.turn, history, level: level(),
  });
  show();
}

function play(pos, dest) {
  past.push({ pieces: board.pieces.slice(), turn: board.turn, length: history.length, last });
  makeMove(rules, board, history, pos, dest);
  last = [pos, dest];
  selected = -1;
  marked = [];
  note = '';
  result = winner(rules, board, history);
  show();
  think();
}

function newGame() {
  stopThinking();
  board = newBoard(rules);
  history = [];
  past = [];
  last = null;
  selected = -1;
  marked = [];
  note = '';
  result = winner(rules, board, history);
  show();
  think();
}

// Back to the last position in which a person was to move.
function undo() {
  let index = past.length - 1;
  while (index >= 0 && !isPerson(past[index].turn)) index -= 1;
  if (index < 0) return;
  stopThinking();
  const step = past[index];
  past.length = index;
  board.pieces.set(step.pieces);
  board.turn = step.turn;
  history.length = step.length;
  last = step.last;
  selected = -1;
  marked = [];
  note = '';
  result = -1;
  show();
}

// The left button of the original: choose a piece, then an empty square.
function choose(pos) {
  if (result !== -1 || !isPerson(board.turn)) return;
  const piece = board.pieces[pos];
  if (piece !== 0) {
    if (rules.pieceType[piece].owner !== board.turn) {
      flash(say().notYours);
      return;
    }
    selected = selected === pos ? -1 : pos;
    note = '';
    show();
    return;
  }
  if (selected < 0) return;
  if (movesOfPiece(rules, board, history, selected).includes(pos)) play(selected, pos);
  else flash(say().refused);
}

// The other button: show, or hide, where a piece can go.
function showMoves(pos) {
  if (result !== -1 || !isPerson(board.turn)) return;
  const piece = board.pieces[pos];
  if (piece === 0 || rules.pieceType[piece].owner !== board.turn) return;
  const shown = marked[0] === pos;
  marked = shown ? [] : [pos, ...movesOfPiece(rules, board, history, pos)];
  show();
}

function squareAt(event) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - box.left) / box.width) * rules.width);
  const y = Math.floor(((event.clientY - box.top) / box.height) * rules.height);
  return x < 0 || y < 0 || x >= rules.width || y >= rules.height ? -1 : y * rules.width + x;
}

// A tap chooses; a long press or another mouse button shows the moves.
let press = null;
canvas.addEventListener('pointerdown', (event) => {
  const pos = squareAt(event);
  if (pos < 0) return;
  cursor = -1;
  if (event.button !== 0) {
    showMoves(pos);
    return;
  }
  press = { pos, long: 0 };
  press.long = setTimeout(() => {
    press = null;
    showMoves(pos);
  }, 500);
});
canvas.addEventListener('pointerup', (event) => {
  if (!press) return;
  clearTimeout(press.long);
  const { pos } = press;
  press = null;
  if (squareAt(event) === pos) choose(pos);
});
canvas.addEventListener('pointercancel', () => {
  clearTimeout(press?.long);
  press = null;
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
document.addEventListener('keydown', (event) => {
  if (byId('help').open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target instanceof HTMLSelectElement) return;
  const onButton = event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement;
  const key = event.key.toLowerCase();
  if (event.key in STEPS) {
    const [dx, dy] = STEPS[event.key];
    if (cursor < 0) cursor = Math.floor(rules.length / 2);
    else {
      const x = Math.min(rules.width - 1, Math.max(0, (cursor % rules.width) + dx));
      const y = Math.min(rules.height - 1, Math.max(0, Math.floor(cursor / rules.width) + dy));
      cursor = y * rules.width + x;
    }
    paint();
  } else if ((event.key === 'Enter' || event.key === ' ') && !onButton && cursor >= 0) choose(cursor);
  else if (key === 'm' && cursor >= 0) showMoves(cursor);
  else if (key === 'u' || event.key === 'Backspace') undo();
  else if (key === 'n') newGame();
  else if (event.key === 'Escape') {
    selected = -1;
    marked = [];
    cursor = -1;
    paint();
  } else return;
  event.preventDefault();
});

function labelOf(variant) {
  const file = rulesFiles.get(variant.file);
  const layout = variant.layout ? `, ${say().layout[variant.layout]}` : '';
  return `${file.name} ${file.width}×${file.height}${layout}`;
}

function translate() {
  document.documentElement.lang = settings.language;
  for (const element of document.querySelectorAll('[data-say]')) element.textContent = say()[element.dataset.say];
  for (const element of document.querySelectorAll('[data-language]')) element.hidden = element.dataset.language !== settings.language;
  for (const button of document.querySelectorAll('[data-choose]')) {
    button.setAttribute('aria-pressed', String(button.dataset.choose === settings.language));
  }
  const variants = byId('variant');
  variants.replaceChildren(...Object.entries(say().groups).map(([group, title]) => {
    const list = document.createElement('optgroup');
    list.label = title;
    for (const variant of VARIANTS.filter((entry) => entry.group === group)) {
      list.append(new Option(labelOf(variant), variant.file));
    }
    return list;
  }));
  variants.value = settings.variant;
  for (const colour of ['white', 'black']) {
    byId(colour).replaceChildren(new Option(say().person, 'person'), new Option(say().computer, 'computer'));
    byId(colour).value = settings[colour];
  }
  byId('about').textContent = describe(settings.language, facts(rules));
}

function setLevels() {
  const levels = Array.from({ length: maxLevel(rules) }, (_, i) => new Option(String(i + 1), String(i + 1)));
  byId('level').replaceChildren(...levels);
  byId('level').value = String(level());
}

async function setVariant(file) {
  stopThinking();
  settings.variant = file;
  rules = rulesFiles.get(file);
  sheet.width = rules.width * SIZE;
  sheet.height = rules.height * SIZE;
  cursor = -1;
  await Promise.all(pictureNames(rules).filter((name) => !images.has(name)).map(async (name) => {
    const image = new Image();
    image.src = `pictures/${THEME}/${name}.png`;
    await image.decode();
    images.set(name, image);
  }));
  setLevels();
  translate();
  newGame();
  fit();
}

byId('variant').addEventListener('change', (event) => {
  setVariant(event.target.value).then(saveSettings);
});
for (const colour of ['white', 'black']) {
  byId(colour).addEventListener('change', (event) => {
    settings[colour] = event.target.value;
    saveSettings();
    stopThinking();
    selected = -1;
    marked = [];
    show();
    think();
  });
}
byId('level').addEventListener('change', (event) => {
  settings[levelKey()] = Number(event.target.value);
  saveSettings();
  if (worker) {
    stopThinking();
    think();
  }
});
byId('new-game').addEventListener('click', newGame);
byId('undo').addEventListener('click', undo);
for (const button of document.querySelectorAll('[data-choose]')) {
  button.addEventListener('click', () => {
    settings.language = button.dataset.choose;
    saveSettings();
    translate();
    show();
  });
}
byId('open-help').addEventListener('click', () => {
  stopThinking();
  show();
  byId('help').showModal();
  byId('help').scrollTop = 0; // the focus goes to the button at the end
});
byId('close-help').addEventListener('click', () => byId('help').close());
byId('help').addEventListener('close', think);
new ResizeObserver(fit).observe(byId('stage'));

loadSettings();
await Promise.all(VARIANTS.map(async ({ file }) => {
  const response = await fetch(`data/rules/${file}`);
  if (!response.ok) throw new Error(`cannot load ${file}`);
  rulesFiles.set(file, parseRules(await response.text()));
}));
await setVariant(settings.variant);
