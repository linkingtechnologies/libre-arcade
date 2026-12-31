// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page: hands keys, buttons and pointer to the program and shows its screen.

import { LEVELS, LOGO } from './assets.js';
import { TEXT, initialLanguage } from './i18n.js';
import { BUTTON, DOWN, KEY, LEFT, NPush, QUIT, RIGHT, SWITCH, UNDO, UP } from './npush.js';
import { cellAt, draw, layout } from './view.js';

const $ = (id) => document.getElementById(id);

// localStorage may be refused, as in a private window: then nothing is kept.
const storage = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // not kept
    }
  },
};

let language = initialLanguage(
  [storage.get('npush.language'), storage.get('libre-arcade-lang')],
  window.navigator.language,
);

const game = new NPush({ levels: LEVELS, logo: LOGO, language });

// ---- the screen ------------------------------------------------------------

const canvas = $('screen');
const context = canvas.getContext('2d');
let placed = [];

function paint() {
  const { width: W, height: H } = canvas.getBoundingClientRect();
  if (!W || !H) return;
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(W * ratio);
  const height = Math.round(H * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  placed = layout(game, W, H);
  draw(context, game, placed, W, H);
  canvas.dataset.mode = game.at.mode;
}

function send(input) {
  game.send(input);
  paint();
}

new ResizeObserver(paint).observe(canvas);

// ---- keys ------------------------------------------------------------------

const CODES = {
  ArrowUp: KEY.UP, ArrowDown: KEY.DOWN, ArrowLeft: KEY.LEFT, ArrowRight: KEY.RIGHT,
  Enter: 10, Tab: 9, Escape: 27, Backspace: 0o407, Delete: 0o512,
};

const keyCode = (event) => CODES[event.key] ?? (event.key.length === 1 ? event.key.charCodeAt(0) : null);

window.addEventListener('keydown', (event) => {
  if ($('help-dialog').open || event.ctrlKey || event.altKey || event.metaKey) return;
  const code = keyCode(event);
  if (code === null) return;
  // a link or a button reached with Tab keeps its own keys
  const elsewhere = event.target.matches?.('a, button');
  if (elsewhere && (event.key === 'Enter' || event.key === ' ' || event.key === 'Tab')) return;
  if (event.key === 'Tab' && event.shiftKey) return;
  event.preventDefault();
  send({ type: 'key', code });
});

// ---- on-screen buttons -----------------------------------------------------

const ACTIONS = {
  up: [UP, KEY.UP], down: [DOWN, KEY.DOWN], left: [LEFT, KEY.LEFT], right: [RIGHT, KEY.RIGHT],
  undo: [UNDO, 117], switch: [SWITCH, 9], quit: [QUIT, 113], ok: [BUTTON, 10],
};

// held down, an arrow or undo goes on, as a key does
const REPEATS = new Set(['up', 'down', 'left', 'right', 'undo']);

for (const button of document.querySelectorAll('[data-action]')) {
  const name = button.dataset.action;
  const [action, code] = ACTIONS[name];
  let timer = null;
  const stop = () => {
    window.clearTimeout(timer);
    timer = null;
  };
  const press = (wait) => {
    send({ type: 'action', action, code });
    if (REPEATS.has(name)) timer = window.setTimeout(() => press(110), wait);
  };
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    stop();
    press(350);
  });
  button.addEventListener('pointerup', stop);
  button.addEventListener('pointercancel', stop);
  button.addEventListener('lostpointercapture', stop);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
  // reached with the keyboard: a click without a pointer
  button.addEventListener('click', (event) => {
    if (event.detail === 0) send({ type: 'action', action, code });
  });
}

// ---- mouse and touch on the screen -----------------------------------------

function cell(event) {
  const box = canvas.getBoundingClientRect();
  return cellAt(placed, event.clientX - box.left, event.clientY - box.top);
}

function release() {
  if (game.at.mode === 'holding') send({ type: 'cancel' });
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  const { mode, places } = game.at;
  if (mode === 'message' || mode === 'shell') {
    send({ type: 'key', code: 10 });
    return;
  }
  const at = cell(event);
  if (!at) return;
  if (mode === 'menu') {
    const index = places.findIndex((p) => p.y === at.y && at.x >= p.x - 2 && at.x <= p.x + p.length + 1);
    if (index >= 0) send({ type: 'pick', index });
  } else if (mode === 'game') {
    canvas.setPointerCapture(event.pointerId);
    send({ type: 'mouse', pressed: true, x: at.x, y: at.y });
  }
});

canvas.addEventListener('pointerup', (event) => {
  if (game.at.mode === 'holding') send({ type: 'mouse', pressed: false, ...(cell(event) ?? { x: 0, y: 0 }) });
});
canvas.addEventListener('pointercancel', release);
window.addEventListener('blur', release);
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

// ---- language and help -----------------------------------------------------

function showLanguage() {
  const text = TEXT[language];
  document.documentElement.lang = language;
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = text[el.dataset.text];
  for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', text[el.dataset.label]);
  for (const el of document.querySelectorAll('[data-lang]')) el.hidden = el.dataset.lang !== language;
}

$('language').addEventListener('click', (event) => {
  language = language === 'it' ? 'en' : 'it';
  storage.set('npush.language', language);
  storage.set('libre-arcade-lang', language);
  game.language = language;
  showLanguage();
  // a message or a question stays as it is until it is answered
  if (game.at.mode === 'menu' || game.at.mode === 'game') send({ type: 'redraw' });
  event.currentTarget.blur();
});

const dialog = $('help-dialog');
$('help').addEventListener('click', () => {
  release();
  dialog.showModal();
  dialog.scrollTop = 0;
});
// after the dialog the keys belong to the game again
dialog.addEventListener('close', () => setTimeout(() => document.activeElement?.blur(), 0));

showLanguage();
paint();
