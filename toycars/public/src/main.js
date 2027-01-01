// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The page: the menus, the race, keys, mouse, touch, language and sound.

import { loadAssets } from './assets.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { DRIVING_KEYS } from './keys.js';
import { Menus } from './menus.js';
import { Painter } from './painter.js';
import { GAS, LEFT, REVERSE, RIGHT } from './players.js';
import { gameRandom } from './random.js';
import { Renderer } from './render.js';
import { fit, menuSize, raceSize } from './screen.js';
import { TEXT } from './text.js';

const LANGUAGE_KEY = 'toycars.language';
const SETTINGS_KEY = 'toycars.settings';
const PADS = { left: LEFT, right: RIGHT, gas: GAS, reverse: REVERSE };

const $ = (selector) => document.querySelector(selector);
const stage = $('#stage');
const canvas = $('#screen');
const help = $('#help');

const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private windows may refuse: the choice then lasts as long as the page.
    }
  },
};

function savedSettings() {
  try {
    return JSON.parse(store.get(SETTINGS_KEY)) ?? {};
  } catch {
    return {};
  }
}

let language = store.get(LANGUAGE_KEY) ?? (navigator.language?.startsWith('it') ? 'it' : 'en');
if (!TEXT[language]) language = 'en';
let text = TEXT[language];

const menus = new Menus(savedSettings());
const sound = new Sound();
sound.setEnabled(menus.settings.sound);

let renderer = null;
let game = null;
let paused = false;
let request = 0;
let last = null;
let loading = null;
let showPads = matchMedia('(pointer: coarse)').matches;
const keys = new Set(); // codes held
const pads = new Map(); // pointer id -> action under it, or null
let sent = []; // what the game was last told, by player and action

// ---- drawing -------------------------------------------------------------------------------------------------------

function layout() {
  const { clientWidth: w, clientHeight: h } = stage;
  if (!game) {
    const size = menuSize(w, h);
    if (canvas.width !== size.width) canvas.width = size.width;
    if (canvas.height !== size.height) canvas.height = size.height;
  }
  const shown = fit(canvas.width, canvas.height, w, h);
  canvas.style.width = `${shown.width}px`;
  canvas.style.height = `${shown.height}px`;
  // The pads stay above the dials, which are about 135 of the game's pixels high.
  stage.style.setProperty('--dials', `${Math.round((135 * shown.height) / canvas.height)}px`);
}

function draw() {
  if (!renderer) return;
  if (game) {
    renderer.scene(game, text.hud);
    if (paused) renderer.banner(game, text.paused);
    return;
  }
  const view = menus.view(text);
  if (view.kind === 'credits') renderer.page(canvas.width, canvas.height, view.lines, view.footer);
  else renderer.menu(canvas.width, canvas.height, view);
  canvas.setAttribute(
    'aria-label',
    view.kind === 'credits' ? view.lines.join('. ') : `Toy Cars. ${view.title} ${view.items[view.current]}`,
  );
}

function buttons() {
  $('#back').hidden = !!game || menus.screen === 'main' || !renderer;
  $('#race').hidden = !game;
  $('#pause').textContent = paused ? text.resume : text.pause;
  const person = game?.players.some((p) => !p.ai);
  $('#show-pads').hidden = !person;
  $('#show-pads').setAttribute('aria-pressed', String(showPads));
  $('#pads').hidden = !(person && showPads);
}

function refresh() {
  buttons();
  layout();
  draw();
}

// ---- the race ------------------------------------------------------------------------------------------------------

/** Keys and pads held, told to the game when they change. The pads drive the first person's car. */
function sync() {
  if (!game) return;
  const held = [];
  const hold = (player, action) => (held[player * 4 + action] = true);
  for (const code of keys) {
    const key = DRIVING_KEYS[code];
    if (key) hold(key.player, key.action);
  }
  const first = game.players.findIndex((p) => !p.ai);
  if (first >= 0) for (const action of pads.values()) if (action !== null) hold(first, action);
  for (let i = 0; i < Math.min(game.players.length, 4) * 4; i++) {
    if (!held[i] !== !sent[i]) game.key(Math.trunc(i / 4), i % 4, !!held[i]);
  }
  sent = held;
  for (const button of document.querySelectorAll('[data-pad]')) {
    button.classList.toggle('held', [...pads.values()].includes(PADS[button.dataset.pad]));
  }
}

function release() {
  keys.clear();
  pads.clear();
  sync();
}

function frame(now) {
  const dt = last === null ? 0 : Math.min(Math.max(now - last, 0) / 1000, 0.02);
  last = now;
  game.step(dt);
  sound.update(game);
  renderer.scene(game, text.hud);
  request = requestAnimationFrame(frame);
}

function run() {
  cancelAnimationFrame(request);
  last = null;
  request = requestAnimationFrame(frame);
}

function startRace(setup) {
  const size = raceSize(stage.clientWidth, stage.clientHeight);
  canvas.width = size.width;
  canvas.height = size.height;
  game = new Game({
    ...setup,
    screen: size,
    fuse: menus.settings.fuse,
    maxParticles: menus.settings.particles,
    random: gameRandom((Date.now() & 0x7fffffff) || 1),
  });
  paused = false;
  sent = [];
  sound.setPaused(false);
  const race = game;
  loading?.then(() => {
    if (game === race) sound.start(race);
  });
  refresh();
  canvas.focus();
  run();
}

function endRace() {
  cancelAnimationFrame(request);
  release();
  sound.stop();
  sound.setPaused(false);
  game = null;
  paused = false;
  refresh();
}

function setPaused(on) {
  if (!game || paused === on) return;
  paused = on;
  sound.setPaused(on);
  if (on) {
    cancelAnimationFrame(request);
    release();
  } else {
    run();
  }
  buttons();
  draw();
}

// ---- the menus -----------------------------------------------------------------------------------------------------

function apply(result) {
  if (result?.type === 'start') {
    startRace(result.setup);
    return;
  }
  if (result?.type === 'save') {
    store.set(SETTINGS_KEY, JSON.stringify(result.settings));
    sound.setEnabled(result.settings.sound);
    words();
  }
  refresh();
}

/** Browsers play nothing before a key or a touch. */
function unlock() {
  const started = sound.unlock();
  loading ??= started;
}

// ---- keys ----------------------------------------------------------------------------------------------------------

addEventListener('keydown', (event) => {
  if (help.open || event.ctrlKey || event.metaKey || event.altKey || event.code === 'Tab') return;
  const enter = event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space';
  if (enter && event.target.closest?.('button, a')) return;
  if (!renderer) return;
  unlock();
  if (game) {
    if (event.code === 'Escape') endRace();
    else if (event.code === 'KeyP') {
      if (!event.repeat) setPaused(!paused);
    } else if (event.code === 'KeyC') {
      game.changeCamera();
    } else if (DRIVING_KEYS[event.code]) {
      if (!paused) {
        keys.add(event.code);
        sync();
      }
    } else return;
  } else if (menus.screen === 'credits') {
    apply(menus.choose());
  } else if (event.code === 'ArrowUp' || event.code === 'ArrowDown') {
    menus.move(event.code === 'ArrowUp' ? -1 : 1);
    refresh();
  } else if (enter) {
    if (!event.repeat) apply(menus.choose());
  } else if (event.code === 'Escape') {
    menus.back();
    refresh();
  } else return;
  event.preventDefault();
});

addEventListener('keyup', (event) => {
  if (keys.delete(event.code)) sync();
});

addEventListener('blur', release);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPaused(true);
});

// ---- mouse and touch -----------------------------------------------------------------------------------------------

canvas.addEventListener('click', (event) => {
  unlock();
  if (game || !renderer) return;
  if (menus.screen === 'credits') {
    apply(menus.choose());
    return;
  }
  // Menu::doMenu: a column 300 pixels wide in the middle, 64 pixels for each box.
  const box = canvas.getBoundingClientRect();
  const x = ((event.clientX - box.left) * canvas.width) / box.width;
  const y = ((event.clientY - box.top) * canvas.height) / box.height;
  if (Math.abs(x - canvas.width / 2) >= 150) return;
  apply(menus.choose(Math.floor((y - canvas.height * 0.5 + menus.count * 32) / 64)));
});

const padAt = (x, y) => {
  const button = document.elementFromPoint(x, y)?.closest('[data-pad]');
  return button ? PADS[button.dataset.pad] : null;
};

$('#pads').addEventListener('pointerdown', (event) => {
  const button = event.target.closest('[data-pad]');
  if (!button || !game) return;
  event.preventDefault();
  unlock();
  if (paused) return;
  pads.set(event.pointerId, PADS[button.dataset.pad]);
  sync();
});
addEventListener('pointermove', (event) => {
  if (!pads.has(event.pointerId)) return;
  const action = padAt(event.clientX, event.clientY);
  if (action !== pads.get(event.pointerId)) {
    pads.set(event.pointerId, action);
    sync();
  }
});
for (const type of ['pointerup', 'pointercancel']) {
  addEventListener(type, (event) => {
    if (pads.delete(event.pointerId)) sync();
  });
}
stage.addEventListener('contextmenu', (event) => event.preventDefault());

$('#back').addEventListener('click', () => {
  unlock();
  menus.back();
  refresh();
});
$('#show-pads').addEventListener('click', () => {
  showPads = !showPads;
  release();
  buttons();
});
$('#camera').addEventListener('click', () => {
  game?.changeCamera();
  if (paused) draw();
});
$('#pause').addEventListener('click', () => {
  unlock();
  setPaused(!paused);
});
$('#to-menu').addEventListener('click', endRace);
// A button that was clicked gives up the focus, so that Enter and Space do not press it again.
for (const button of document.querySelectorAll('#stage button')) {
  button.addEventListener('pointerup', () => button.blur());
}

// ---- the page round the game ---------------------------------------------------------------------------------------

function words() {
  text = TEXT[language];
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-say]')) element.textContent = text[element.dataset.say];
  for (const element of document.querySelectorAll('[data-pad]')) element.setAttribute('aria-label', text[element.dataset.pad]);
  for (const element of document.querySelectorAll('[data-language]')) element.hidden = element.dataset.language !== language;
  for (const button of document.querySelectorAll('[data-choose]')) {
    button.setAttribute('aria-pressed', String(button.dataset.choose === language));
  }
  $('#sound').textContent = sound.enabled ? text.soundOn : text.soundOff;
  $('#sound').setAttribute('aria-pressed', String(sound.enabled));
}

for (const button of document.querySelectorAll('[data-choose]')) {
  button.addEventListener('click', () => {
    language = button.dataset.choose;
    store.set(LANGUAGE_KEY, language);
    words();
    refresh();
    button.blur();
  });
}

$('#sound').addEventListener('click', () => {
  unlock();
  menus.settings.sound = !sound.enabled;
  store.set(SETTINGS_KEY, JSON.stringify(menus.settings));
  sound.setEnabled(menus.settings.sound);
  words();
  $('#sound').blur();
});

$('#open-help').addEventListener('click', () => {
  setPaused(true);
  release();
  help.showModal();
  help.scrollTop = 0;
});
$('#close-help').addEventListener('click', () => help.close());

new ResizeObserver(() => {
  layout();
  // A canvas that has just changed size is blank; a race keeps its size and draws itself at the next frame.
  if (!game) draw();
}).observe(stage);

words();
try {
  const painter = new Painter(canvas);
  renderer = new Renderer(painter, await loadAssets(painter));
  $('#note').hidden = true;
  refresh();
} catch (error) {
  console.error(error);
  $('#note').textContent = text.failed;
}
