// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page: draws what the script has on its canvas and in its status bar, and turns the menus, the mouse, touch and keys
// into the script's procedures.

import { createXawele, holeAt, UPDATE, AFTER } from './script.js';
import { createRandom } from './random.js';
import { drawItems, WIDTH, HEIGHT } from './draw.js';
import { LEVELS } from './engine.js';
import { words, levelName, result, LANGUAGES, FRENCH, FRENCH_TITLE } from './i18n.js';

const LANGUAGE_KEY = 'xawele-language';
const LONG_PRESS = 450;

const $ = (selector) => document.querySelector(selector);
const canvas = $('#board');
const context = canvas.getContext('2d');
const game = createXawele(createRandom(Math.floor(Date.now() / 1000)));
let busy = false;

const stored = () => {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
};
let language = LANGUAGES.includes(stored()) ? stored() : navigator.language?.startsWith('it') ? 'it' : 'en';

// ---------------------------------------------------------------- drawing

function drawBoard() {
  // as many pixels as the screen has, so that the circles stay sharp
  const pixels = Math.max(1, Math.round((canvas.clientWidth || WIDTH) * (window.devicePixelRatio || 1)));
  if (canvas.width !== pixels) {
    canvas.width = pixels;
    canvas.height = Math.round((pixels * HEIGHT) / WIDTH);
  }
  context.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  drawItems(context, game.canvas.items);
}

function render() {
  const { vars } = game;
  const w = words(language);
  drawBoard();
  $('#pris1').textContent = vars.pris1;
  $('#pris2').textContent = vars.pris2;
  $('#status').textContent = w.status[vars.status_str] ?? vars.status_str;
  $('#level').textContent = levelName(language, vars.levelname);
  canvas.classList.toggle('watch', vars.cursor === 'watch');
  // who won: from the captures on screen, once the board has finished moving
  $('#result').textContent = busy ? '' : result(language, vars.pris1, vars.pris2);
  // what is drawn, which after a choice of level is not yet what `awcur` holds
  const holes = vars.aw_cur.slice(0, 6).map((seeds, i) => w.hole(i + 1, seeds));
  canvas.setAttribute('aria-label', `${w.board} ${holes.join(', ')}.`);
}

/** The window is as wide as the room allows, up to one and a half times the original. */
function fit() {
  const stage = $('#stage');
  const box = $('#window');
  box.style.width = `${Math.min(stage.clientWidth - 8, WIDTH * 1.5)}px`;
  const above = box.offsetHeight - canvas.offsetHeight + $('#result').offsetHeight + 24;
  const tall = ((stage.clientHeight - above) * WIDTH) / HEIGHT;
  box.style.width = `${Math.max(280, Math.min(stage.clientWidth - 8, WIDTH * 1.5, tall))}px`;
  drawBoard();
}

// ---------------------------------------------------------------- running the script's procedures

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// lets the browser paint before a long computation; a hidden tab gets no frame, hence the timer
const painted = () => Promise.race([new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))), wait(100)]);

/** Run a procedure that redraws and waits. Input is ignored meanwhile. */
async function run(procedure) {
  if (busy) return;
  busy = true;
  try {
    for (const step of procedure) {
      if (step === UPDATE) {
        render();
        if (game.vars.status_str === 'thinking ....') await painted();
      } else if (step === AFTER) await wait(step.ms);
    }
  } finally {
    busy = false;
    render();
  }
}

const playHole = (hole) => run(game.button1(hole));
const showLast = (hole) => run(game.button2(hole));

function undo() {
  if (busy) return;
  game.undo();
  render();
}

// ---------------------------------------------------------------- mouse and touch

function holeUnder(event) {
  const box = canvas.getBoundingClientRect();
  return holeAt(((event.clientX - box.left) * WIDTH) / box.width, ((event.clientY - box.top) * HEIGHT) / box.height);
}

let press = null;
const release = () => {
  clearTimeout(press?.timer);
  press = null;
};
canvas.addEventListener('pointerdown', (event) => {
  const hole = holeUnder(event);
  release();
  if (hole < 0) return;
  if (event.button === 1 || event.button === 2) {
    event.preventDefault();
    showLast(hole);
    return;
  }
  press = { hole, id: event.pointerId };
  // a finger held still is the second button
  if (event.pointerType !== 'mouse') {
    press.timer = setTimeout(() => {
      press = null;
      showLast(hole);
    }, LONG_PRESS);
  }
});
canvas.addEventListener('pointerup', (event) => {
  if (press && press.id === event.pointerId && holeUnder(event) === press.hole) playHole(press.hole);
  release();
});
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', release);
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
canvas.addEventListener('mousedown', (event) => event.button === 1 && event.preventDefault()); // no autoscroll

// ---------------------------------------------------------------- menus, rules, help, language

function closeMenus() {
  for (const button of document.querySelectorAll('[data-menu]')) {
    button.setAttribute('aria-expanded', 'false');
    $(`#menu-${button.dataset.menu}`).hidden = true;
  }
}

for (const button of document.querySelectorAll('[data-menu]')) {
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    const list = $(`#menu-${button.dataset.menu}`);
    const open = list.hidden;
    closeMenus();
    list.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  });
}
document.addEventListener('click', closeMenus);

for (const name of Object.keys(LEVELS)) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.level = name;
  button.addEventListener('click', () => {
    if (busy) return;
    game.menuLevel(name);
    render();
  });
  item.append(button);
  $('#menu-level').append(item);
}

for (const button of document.querySelectorAll('[data-new]')) button.addEventListener('click', () => run(game.newgame(Number(button.dataset.new))));

let rules = 'rules';
function fillRules() {
  const w = words(language);
  $('#rules-title').textContent = rules === 'french' ? FRENCH_TITLE : w.rulesTitle;
  $('#rules-text').textContent = rules === 'french' ? FRENCH : w.rulesText;
  $('#rules-text').lang = rules === 'french' ? 'fr' : language;
}
for (const button of document.querySelectorAll('[data-rules]')) {
  button.addEventListener('click', () => {
    rules = button.dataset.rules;
    fillRules();
    $('#rules').showModal();
  });
}
$('#close-rules').addEventListener('click', () => $('#rules').close());
$('#open-help').addEventListener('click', () => $('#help').showModal());
$('#close-help').addEventListener('click', () => $('#help').close());
$('#undo').addEventListener('click', undo);

function speak() {
  const w = words(language);
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-say]')) element.textContent = w[element.dataset.say];
  for (const element of document.querySelectorAll('[data-language]')) element.hidden = element.dataset.language !== language;
  for (const element of document.querySelectorAll('[data-choose]')) element.setAttribute('aria-pressed', String(element.dataset.choose === language));
  for (const element of document.querySelectorAll('[data-level]')) element.textContent = w.levels[element.dataset.level];
  fillRules();
  render();
  fit();
}

for (const element of document.querySelectorAll('[data-choose]')) {
  element.addEventListener('click', () => {
    language = element.dataset.choose;
    try {
      localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // the choice lasts until the page is closed
    }
    speak();
  });
}

// ---------------------------------------------------------------- keys

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
  if (event.key === 'Escape') return closeMenus();
  const digit = /^(?:Digit|Numpad)([1-6])$/.exec(event.code);
  if (digit) {
    event.preventDefault();
    if (!event.repeat) (event.shiftKey ? showLast : playHole)(Number(digit[1]) - 1);
  } else if (event.key === 'u' || event.key === 'U' || event.key === 'Backspace') {
    event.preventDefault();
    undo();
  }
});

window.addEventListener('resize', fit);
speak();
