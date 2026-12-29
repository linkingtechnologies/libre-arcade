// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The page around the window of xdemineur: canvas, mouse, fingers, keyboard.

import { PLAYING, UNCOVERED } from './demineur.js';
import { LANGUAGES, TEXT } from './i18n.js';
import { readOptions, SIZES } from './options.js';
import { glibcRand } from './rand.js';
import { createView } from './view.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('canvas');
const context = canvas.getContext('2d');
const cursor = $('#cursor');
const help = $('#help-dialog');

function stored(key, value) {
  try {
    if (value !== undefined) window.localStorage.setItem(key, value);
    return window.localStorage.getItem(key);
  } catch {
    return value ?? null;
  }
}

const saved = stored('xdemineur.language');
let language = LANGUAGES.includes(saved) ? saved : /^it\b/i.test(window.navigator.language) ? 'it' : 'en';
let flagMode = false;
let interval = 0;
let view;
let image;
let at = [1, 1]; // the keyboard cursor

const options = readOptions(window.location.search);
// srand(time(NULL)), once.
const rand = glibcRand(Math.floor(Date.now() / 1000));

function paint() {
  context.putImageData(image, 0, 0);
}

function stopTimer() {
  window.clearInterval(interval);
  interval = 0;
}

function startTimer() {
  stopTimer();
  interval = window.setInterval(() => {
    view.tick();
    paint();
  }, 1000);
}

function fit() {
  const stage = $('#stage');
  const { width, height } = view.screen;
  let scale = Math.min((stage.clientWidth - 4) / width, (stage.clientHeight - 4) / height);
  // whole multiples keep the pixels square, when they do not waste much room
  if (scale >= 1 && Math.floor(scale) / scale > 0.8) scale = Math.floor(scale);
  canvas.style.width = `${width * scale}px`;
  canvas.style.height = `${height * scale}px`;
  cursor.style.width = cursor.style.height = `${20 * scale}px`;
  placeCursor();
}

function placeCursor() {
  const [x, y] = view.centre(...at);
  const scale = canvas.getBoundingClientRect().width / view.screen.width;
  cursor.style.left = `${(x - 10) * scale}px`;
  cursor.style.top = `${(y - 10) * scale}px`;
}

function start(columns, rows) {
  stopTimer();
  view = createView({ rand, columns, rows, mines: options.mines, host: { startTimer, stopTimer } });
  const { screen } = view;
  canvas.width = screen.width;
  canvas.height = screen.height;
  image = new ImageData(new Uint8ClampedArray(screen.data.buffer), screen.width, screen.height);
  at = [1, 1];
  cursor.hidden = true;
  fit();
  paint();
  view.visible(!document.hidden);
}

// The point of the window of the game under the pointer.
function point(event) {
  const box = canvas.getBoundingClientRect();
  return [
    Math.floor((event.clientX - box.left) * view.screen.width / box.width),
    Math.floor((event.clientY - box.top) * view.screen.height / box.height),
  ];
}

function act(button, x, y) {
  view.press(button, x, y);
  view.release(x, y);
  paint();
}

// What a tap, Enter or the space bar does on a square.
function choose(row, column, mark) {
  const [x, y] = view.centre(row, column);
  const uncovered = view.game.board[row][column].state === UNCOVERED;
  act(uncovered ? 2 : mark ? 3 : 1, x, y);
}

/* mouse: press and release, as the X events of the original */
let held = 0; // buttons pressed on the canvas and not yet released

canvas.addEventListener('mousedown', (event) => {
  event.preventDefault();
  if (touched()) return;
  cursor.hidden = true;
  const button = event.button === 0 && event.shiftKey ? 2 : event.button + 1;
  if (button > 3) return;
  held++;
  view.press(button, ...point(event));
  paint();
});
window.addEventListener('mouseup', (event) => {
  if (!held || event.button > 2) return;
  held--;
  view.release(...point(event));
  paint();
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

/* fingers */
let finger = null;
let lastTouch = -Infinity;
// Browsers send mouse events after a tap: ignore them.
const touched = () => performance.now() - lastTouch < 800;

canvas.addEventListener('touchstart', (event) => {
  lastTouch = performance.now();
  cursor.hidden = true;
  if (event.touches.length !== 1) {
    cancel();
    return;
  }
  const touch = event.touches[0];
  finger = { x: touch.clientX, y: touch.clientY, at: point(touch) };
  finger.hold = window.setTimeout(() => {
    const [x, y] = finger.at;
    finger = null;
    if (view.locate(x, y).item === 'square') {
      act(3, x, y);
      window.navigator.vibrate?.(30);
    }
  }, 450);
}, { passive: true });

function cancel() {
  if (finger) window.clearTimeout(finger.hold);
  finger = null;
}

canvas.addEventListener('touchmove', (event) => {
  const touch = event.touches[0];
  if (finger && Math.hypot(touch.clientX - finger.x, touch.clientY - finger.y) > 12) cancel();
}, { passive: true });

canvas.addEventListener('touchend', (event) => {
  event.preventDefault();
  lastTouch = performance.now();
  if (!finger) return;
  const [x, y] = finger.at;
  cancel();
  const { item, row, column } = view.locate(x, y);
  if (item === 'square') choose(row, column, flagMode);
  else act(1, x, y);
});
canvas.addEventListener('touchcancel', cancel);

/* keyboard: not in the original, which only had q and Esc to quit */
const MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

window.addEventListener('keydown', (event) => {
  if (help.open || event.ctrlKey || event.metaKey || event.altKey) return;
  const onButton = event.target instanceof Element && event.target.closest('button, a, select');
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (MOVES[key]) {
    const [r, c] = MOVES[key];
    const { rows, columns } = view.game;
    at = cursor.hidden ? at : [Math.min(rows, Math.max(1, at[0] + r)), Math.min(columns, Math.max(1, at[1] + c))];
    cursor.hidden = false;
    placeCursor();
  } else if ((key === ' ' || key === 'Enter') && !onButton) {
    cursor.hidden = false;
    placeCursor();
    if (view.game.state === PLAYING) choose(...at, false);
  } else if (key === 'f') {
    cursor.hidden = false;
    placeCursor();
    const [x, y] = view.centre(...at);
    act(3, x, y);
  } else if (key === 'n') {
    view.newGame();
    paint();
  } else return;
  event.preventDefault();
});

/* the page */
function words() {
  const text = TEXT[language];
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-text]')) element.textContent = text[element.dataset.text];
  $('#flag').textContent = flagMode ? text.flagOn : text.flagOff;
  $('#flag').setAttribute('aria-pressed', String(flagMode));
}

const size = $('#size');
const chosen = `${options.columns}x${options.rows}`;
for (const value of SIZES.includes(chosen) ? SIZES : [chosen, ...SIZES]) {
  size.add(new Option(value.replace('x', ' × '), value));
}
size.value = chosen;
size.addEventListener('change', () => {
  const [columns, rows] = size.value.split('x').map(Number);
  start(columns, rows);
  size.blur();
});

$('#new').addEventListener('click', (event) => {
  view.newGame();
  paint();
  event.currentTarget.blur();
});
$('#flag').addEventListener('click', (event) => {
  flagMode = !flagMode;
  words();
  event.currentTarget.blur();
});
$('#language').addEventListener('click', () => {
  language = language === 'it' ? 'en' : 'it';
  stored('xdemineur.language', language);
  words();
  fit();
});
// The help covers the window: the original stopped its timer then.
$('#help').addEventListener('click', () => {
  help.showModal();
  view.visible(false);
});
help.addEventListener('close', () => view.visible(!document.hidden));
document.addEventListener('visibilitychange', () => view.visible(!document.hidden && !help.open));

if (window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
words();
start(options.columns, options.rows);
new ResizeObserver(fit).observe($('#stage'));
