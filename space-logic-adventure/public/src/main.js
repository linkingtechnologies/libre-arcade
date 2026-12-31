// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page: the clock, the keyboard, the mouse and the fingers, the language and the sound.

import { WebOutput } from './audio.js';
import { Game, HEIGHT, WIDTH } from './game.js';
import { load } from './load.js';
import { SoundBoard } from './sound.js';
import { WORDS } from './words.js';

const ARCADE = '../../index.html';
const KEYS = {
  Enter: 'Return', ' ': 'Space', Escape: 'Escape', Backspace: 'BackSpace', ArrowUp: 'Up', ArrowDown: 'Down',
  ArrowLeft: 'Left', ArrowRight: 'Right', w: 'W', a: 'A', s: 'S', d: 'D', W: 'W', A: 'A', S: 'S', D: 'D',
};
const LABELS = {
  en: {
    help: 'Help & credits', close: 'Close', sound: 'Sound', left: 'Turn left', right: 'Turn right', up: 'Forward', down: 'Back', menu: 'Menu',
    board: 'The game', loading: 'Loading…', failed: 'The game could not be loaded.',
  },
  it: {
    help: 'Aiuto e crediti', close: 'Chiudi', sound: 'Suono', left: 'Gira a sinistra', right: 'Gira a destra', up: 'Avanti', down: 'Indietro',
    menu: 'Menu', board: 'Il gioco', loading: 'Caricamento…', failed: 'Non è stato possibile caricare il gioco.',
  },
};
// With a finger there is no Enter key to press.
const TOUCH_WORDS = {
  en: { toStart: 'TAP TO START', toMenu: 'TAP TO GO BACK TO MENU' },
  it: { toStart: 'TOCCA PER INIZIARE', toMenu: 'TOCCA PER TORNARE AL MENU' },
};

const stored = (name) => {
  try {
    return localStorage.getItem(`space-logic-adventure.${name}`);
  } catch {
    return null;
  }
};
const store = (name, value) => {
  try {
    localStorage.setItem(`space-logic-adventure.${name}`, value);
  } catch {
    // Without storage the choice lasts as long as the page.
  }
};

const byId = (id) => document.getElementById(id);
const canvas = byId('screen');
const help = byId('help');
const codeDialog = byId('code');
const codeInput = byId('code-input');
const codeWrong = byId('code-wrong');

let language = stored('language') ?? (navigator.language?.startsWith('it') ? 'it' : 'en');
let touch = window.matchMedia('(pointer: coarse)').matches;
let game = null;
let time = 0;

const output = new WebOutput();
output.mute(stored('muted') === 'yes');

function words() {
  return touch ? { ...WORDS[language], ...TOUCH_WORDS[language] } : WORDS[language];
}

function speak() {
  document.documentElement.lang = language;
  const label = LABELS[language];
  for (const element of document.querySelectorAll('[data-label]')) {
    const text = label[element.dataset.label];
    element.title = text;
    element.setAttribute('aria-label', text);
  }
  for (const element of document.querySelectorAll('[data-text]')) element.textContent = label[element.dataset.text];
  for (const button of document.querySelectorAll('[data-choose]')) {
    button.setAttribute('aria-pressed', String(button.dataset.choose === language));
  }
  help.setAttribute('aria-label', label.help);
  reword();
}

function reword() {
  game?.reword(words());
}

const paused = () => help.open || codeDialog.open || document.hidden;

function quit() {
  window.location.href = ARCADE;
}

function press(name) {
  game.press(name, time);
}

// The level code, asked in a box of its own: a phone has no keyboard until there is a field to write in.
function askCode() {
  codeWrong.hidden = true;
  codeInput.value = game.code;
  codeDialog.showModal();
  codeInput.focus();
}

byId('code-form').addEventListener('submit', (event) => {
  event.preventDefault();
  game.select('code');
  game.code = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (game.levels.some((level) => level.code === game.code)) {
    codeDialog.close();
    game.activate(time);
  } else {
    codeWrong.hidden = false;
    game.code = '';
    codeInput.select();
  }
});

// Where on the game's own 860 x 700 picture a click fell.
function place(event) {
  const box = canvas.getBoundingClientRect();
  const scale = Math.min(box.width / WIDTH, box.height / HEIGHT);
  return {
    x: (event.clientX - box.left - (box.width - WIDTH * scale) / 2) / scale,
    y: (event.clientY - box.top - (box.height - HEIGHT * scale) / 2) / scale,
  };
}

function click(event) {
  if (!game) return;
  if (game.screen === 'credits') press('Escape');
  else if (game.screen === 'end') press('Return');
  else if (game.screen === 'level') press('Return');
  else {
    const { x, y } = place(event);
    const index = game.options.findIndex((option, i) => option.active && y >= 246 + i * 80 && y < 326 + i * 80);
    if (index < 0 || x < 40 || x > WIDTH - 40) return;
    if (game.options[index].id === 'code') {
      game.select('code');
      askCode();
      return;
    }
    game.current = index;
    game.code = '';
    game.activate(time);
  }
}

canvas.addEventListener('click', click);

for (const button of document.querySelectorAll('[data-key]')) {
  // A press counts when the finger lands; the click that follows is only for the keyboard (detail 0).
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (game && event.button === 0) press(button.dataset.key);
  });
  button.addEventListener('click', (event) => {
    if (game && event.detail === 0) press(button.dataset.key);
  });
}

window.addEventListener('keydown', (event) => {
  output.unlock();
  if (!game || help.open || codeDialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
  // Enter and Space on a focused link or button press it.
  if ((event.key === 'Enter' || event.key === ' ') && event.target.closest?.('a, button')) return;
  const name = KEYS[event.key];
  if (name) event.preventDefault();
  // The original does not repeat a key that is held down.
  if (event.repeat) return;
  if (name) press(name);
  if (event.key.length === 1) game.type(event.key);
});

window.addEventListener('pointerdown', (event) => {
  output.unlock();
  if (event.pointerType === 'touch' && !touch) {
    touch = true;
    reword();
  }
}, true);
window.addEventListener('pointerup', () => output.unlock(), true);

document.addEventListener('visibilitychange', () => output.pause(document.hidden));

for (const button of document.querySelectorAll('[data-choose]')) {
  button.addEventListener('click', () => {
    language = button.dataset.choose;
    store('language', language);
    speak();
  });
}

function showSound() {
  byId('sound').setAttribute('aria-pressed', String(!output.muted));
}

byId('sound').addEventListener('click', () => {
  output.mute(!output.muted);
  store('muted', output.muted ? 'yes' : 'no');
  showSound();
});

byId('help-open').addEventListener('click', () => {
  help.showModal();
  help.scrollTop = 0; // the first link takes the focus: start from the top all the same
  output.pause(true);
});
help.addEventListener('close', () => output.pause(false));
byId('help-close').addEventListener('click', () => help.close());
byId('code-cancel').addEventListener('click', () => codeDialog.close());

async function start() {
  speak();
  showSound();
  const loading = byId('loading');
  const { levels, screen } = await load(async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  });
  const context = canvas.getContext('2d', { alpha: false });
  const picture = new ImageData(screen.pixels, WIDTH, HEIGHT);
  const sound = new SoundBoard(output);
  game = new Game({ levels, sound, words: words(), painter: screen, quit });
  game.start(time);
  loading.hidden = true;

  let last = null;
  let drawn = 0;
  const frame = (stamp) => {
    requestAnimationFrame(frame);
    // The clock of the game stops while the help is read or the page is out of sight.
    if (last !== null && !paused()) time += Math.round(Math.min(stamp - last, 100) * 1000);
    last = stamp;
    // Sixty pictures a second are enough, as for the original.
    if (paused() || stamp - drawn < 15) return;
    drawn = stamp;
    sound.update(time);
    game.update(time);
    if (game.refresh(time)) context.putImageData(picture, 0, 0);
    document.body.dataset.screen = game.screen;
  };
  requestAnimationFrame(frame);
}

start().catch((error) => {
  console.error(error);
  byId('loading').textContent = LABELS[language].failed;
  byId('loading').hidden = false;
});
