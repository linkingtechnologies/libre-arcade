// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page: shows the game window on a canvas and hands it keys, buttons,
// taps and time.

import packedBackgrounds from './backgrounds.js';
import courses from './courses.js';
import fonts from './fonts.js';
import pixmaps from './pixmaps.js';
import { Game } from './game.js';
import { TEXT, initialLanguage } from './i18n.js';
import { decode } from './pictures.js';
import { Records, cleanName } from './records.js';
import { convTime } from './screens.js';
import { EN, IT } from './words.js';
import { HEIGHT, WIDTH } from './window.js';

const $ = (id) => document.getElementById(id);
const decodeAll = (set) => Object.fromEntries(Object.entries(set).map(([name, p]) => [name, decode(p)]));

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
  [storage.get('xrot.language'), storage.get('libre-arcade-lang')],
  window.navigator.language,
);
const text = () => TEXT[language];
const words = () => ({ ...(language === 'it' ? IT : EN), none: text().none });

const records = new Records(storage, () => text().player);
const game = new Game({
  pictures: decodeAll(pixmaps),
  backgrounds: decodeAll(packedBackgrounds),
  fonts,
  words: words(),
  courses,
  records,
  seed: Math.floor(Date.now() / 1000),
});

// ---- the window ------------------------------------------------------------

const canvas = $('screen');
const context = canvas.getContext('2d');
const image = context.createImageData(WIDTH, HEIGHT);
const bytes = image.data;

function paint() {
  const px = game.win.px;
  for (let i = 0, j = 0; i < px.length; i++, j += 4) {
    const value = px[i];
    bytes[j] = value >> 16;
    bytes[j + 1] = (value >> 8) & 255;
    bytes[j + 2] = value & 255;
    bytes[j + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  canvas.dataset.state = game.state;
  game.dirty = false;
}

const dialogs = [$('help-dialog'), $('records-dialog')];
const open = () => dialogs.some((d) => d.open);

let last = null;
function frame(now) {
  // no catching up after the page was hidden, and no time passes under a dialog
  const ms = last === null ? 0 : Math.min(100, now - last);
  last = now;
  if (!open()) game.advance(ms);
  if (game.dirty) paint();
  window.requestAnimationFrame(frame);
}

// ---- keys, buttons, taps ---------------------------------------------------

const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  ' ': 'space', Enter: 'enter', Escape: 'escape',
};
const held = new Set();

function press(name, down) {
  if (down) held.add(name);
  else held.delete(name);
  game.key(name, down);
}

function releaseAll() {
  for (const name of [...held]) press(name, false);
  for (const button of document.querySelectorAll('[data-key].down')) button.classList.remove('down');
}

const keyName = (event) => KEYS[event.key] ?? (/^[1-7]$/.test(event.key) ? event.key : null);

window.addEventListener('keydown', (event) => {
  if (open() || event.ctrlKey || event.altKey || event.metaKey) return;
  const name = keyName(event);
  if (!name) return;
  // a link or a header button reached with Tab keeps Enter and space
  if ((name === 'enter' || name === 'space') && event.target.matches?.('a:focus-visible, header button:focus-visible')) {
    return;
  }
  event.preventDefault();
  if (!event.repeat) press(name, true);
});

window.addEventListener('keyup', (event) => {
  const name = keyName(event);
  if (name && held.has(name)) press(name, false);
});

window.addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', releaseAll);

for (const button of document.querySelectorAll('[data-key]')) {
  const name = button.dataset.key;
  const release = () => {
    if (!button.classList.contains('down')) return;
    button.classList.remove('down');
    press(name, false);
  };
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    button.classList.add('down');
    press(name, true);
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

// a tap on the window: go on, or pick a course
canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  const box = canvas.getBoundingClientRect();
  const scale = Math.min(box.width / WIDTH, box.height / HEIGHT);
  const y = (event.clientY - box.top - (box.height - HEIGHT * scale) / 2) / scale;
  if (game.state === 'select') {
    const line = Math.floor((y - 45) / 25);
    if (line >= 0 && line < 7) game.key(String(line + 1), true);
  } else if (game.state !== 'countdown' && game.state !== 'play') {
    game.key('space', true);
  }
});

// ---- language, help, best times --------------------------------------------

function showRecords() {
  const list = $('times');
  list.textContent = '';
  for (let course = 1; course <= 7; course++) {
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = `${text().course} ${course}`;
    const rows = document.createElement('ol');
    for (const record of records.table(course)) {
      const row = document.createElement('li');
      const name = document.createElement('span');
      const time = document.createElement('span');
      name.textContent = record.name || text().none;
      time.textContent = convTime(record.time);
      row.append(name, time);
      rows.append(row);
    }
    section.append(heading, rows);
    list.append(section);
  }
}

function showLanguage() {
  document.documentElement.lang = language;
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = text()[el.dataset.text];
  for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', text()[el.dataset.label]);
  for (const el of document.querySelectorAll('[data-lang]')) el.hidden = el.dataset.lang !== language;
  $('name').placeholder = text().player;
  showRecords();
  game.setWords(words());
}

$('language').addEventListener('click', (event) => {
  language = language === 'it' ? 'en' : 'it';
  storage.set('xrot.language', language);
  storage.set('libre-arcade-lang', language);
  showLanguage();
  event.currentTarget.blur();
});

function openDialog(dialog) {
  releaseAll();
  dialog.showModal();
  dialog.scrollTop = 0;
}

$('help').addEventListener('click', () => openDialog($('help-dialog')));
$('records').addEventListener('click', () => {
  $('name').value = records.name;
  showRecords();
  openDialog($('records-dialog'));
});
$('name').addEventListener('input', (event) => {
  const cleaned = cleanName(event.target.value);
  if (cleaned !== event.target.value) event.target.value = cleaned;
  records.name = cleaned;
});
// after a dialog the keys belong to the game again
for (const dialog of dialogs) dialog.addEventListener('close', () => setTimeout(() => document.activeElement?.blur(), 0));

showLanguage();
window.requestAnimationFrame(frame);
