// SPDX-FileCopyrightText: 1999 Pascal Georges
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Drawing (board.cpp of the original), input, options and sound. The rules are in src/rules.js.

import { Session, WATER, BOMB, BONUS1, BLUE, NORMAL } from './src/rules.js';
import { TEXT } from './src/text.js';
import { playLost } from './src/sound.js';
import { keyFor, clickKey, offsetFor, scrollStep } from './src/view.js';

const CELL = 32;
const SCORE_ZONE = 32;
const SCROLL_TIME = 30;
const VIEWS = [[10, 8], [15, 12], [20, 16]];
const SIZES = [[20, 20], [20, 30], [20, 40], [50, 50], [100, 100]];
const SPEEDS = [250, 100, 50, 20];
const NAMES = ['player', 'target', 'blue', 'yellow', 'orange', 'bonus1', 'bonus2', 'bonus3', 'penguin', 'land', 'water', 'mine', 'score', 'icon-water', 'icon-land', 'icon-mine'];

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const context = canvas.getContext('2d');
const messageBox = $('message');

function load(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(`katchit.${key}`));
    return value ?? fallback;
  } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(`katchit.${key}`, JSON.stringify(value)); } catch { /* storage unavailable */ }
}
const choice = (key, list, fallback) => {
  const value = load(key, fallback);
  return Number.isInteger(value) && value >= 0 && value < list.length ? value : fallback;
};

const settings = {
  difficulty: choice('difficulty', [0, 1, 2], NORMAL),
  // A phone held upright starts with the smallest of the original's three views, so the squares can be tapped.
  view: choice('view', VIEWS, window.innerWidth < 600 ? 0 : 1),
  size: choice('size', SIZES, 0),
  speed: choice('speed', SPEEDS, 1),
};
let lang = load('lang', (navigator.language || '').toLowerCase().startsWith('it') ? 'it' : 'en');
if (!TEXT[lang]) lang = 'en';
let sound = load('sound', true) !== false;

const session = new Session({
  seed: (Math.random() * 0xffffffff) >>> 0,
  difficulty: settings.difficulty,
  width: SIZES[settings.size][0],
  height: SIZES[settings.size][1],
});

// What is on screen: the live session, or the board that has just ended while its message is open.
let shown = session;
let camera = { x: 0, y: 0 };
let goal = { x: 0, y: 0 };
let frame = 1;
const phases = new WeakMap();
const images = {};

function view() {
  const [w, h] = VIEWS[settings.view];
  return { w, h };
}

function aim(jump = false) {
  const { w, h } = view();
  goal = {
    x: offsetFor(shown.player.x, w, session.width) * CELL,
    y: offsetFor(shown.player.y, h, session.height) * CELL,
  };
  if (jump) camera = { ...goal };
}

const scrolling = () => camera.x !== goal.x || camera.y !== goal.y;

function sprite(name, at, offset) {
  const image = images[name];
  const width = image.width / 32;
  const x = at.x * CELL - camera.x + CELL / 2 - Math.floor(width / 2);
  const y = at.y * CELL - camera.y + SCORE_ZONE + CELL / 2 - Math.floor(image.height / 2);
  if (x + width < 0 || x > canvas.width || y + image.height < SCORE_ZONE || y > canvas.height) return;
  context.drawImage(image, (offset % 32) * width, 0, width, image.height, x, y, width, image.height);
}

function phase(object) {
  if (!phases.has(object)) phases.set(object, Math.floor(Math.random() * 31));
  return phases.get(object);
}

function draw() {
  const { w, h } = view();
  context.save();
  context.beginPath();
  context.rect(0, SCORE_ZONE, canvas.width, canvas.height - SCORE_ZONE);
  context.clip();
  const left = Math.floor(camera.x / CELL), top = Math.floor(camera.y / CELL);
  for (let x = left; x <= Math.min(left + w, session.width - 1); x++) {
    for (let y = top; y <= Math.min(top + h, session.height - 1); y++) {
      const ground = shown.board[y][x];
      context.drawImage(ground === WATER ? images.water : ground === BOMB ? images.mine : images.land,
        x * CELL - camera.x, y * CELL - camera.y + SCORE_ZONE);
    }
  }
  for (const bonus of shown.bonuses) sprite(NAMES[bonus.type - BONUS1 + 5], bonus, phase(bonus) + frame);
  sprite('penguin', shown.penguin, frame + 1);
  for (const enemy of shown.enemies) sprite(NAMES[enemy.type - BLUE + 2], enemy, phase(enemy) + frame);
  sprite('player', shown.player, frame);
  if (shown.target.visible) sprite('target', shown.target, frame);
  context.restore();

  for (let x = 0; x < w; x++) context.drawImage(images.score, x * CELL, 0);
  context.drawImage(images[['icon-water', 'icon-land', 'icon-mine'][shown.action]], 4, 4);
  context.fillStyle = '#000';
  context.font = '20px "Times New Roman", Times, serif';
  context.textBaseline = 'top';
  context.fillText(`x ${shown.stock[shown.action]}`, CELL + 10, 6);
  context.fillText(String(shown.score), canvas.width / 2, 6);
  context.fillText(`${TEXT[lang].level} ${shown.level}`, canvas.width * 3 / 4, 6);
}

function fit() {
  const stage = $('stage');
  const scale = Math.min(stage.clientWidth / canvas.width, stage.clientHeight / canvas.height, 3);
  canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  canvas.style.height = `${Math.floor(canvas.height * scale)}px`;
}

function resize() {
  const { w, h } = view();
  canvas.width = w * CELL;
  canvas.height = h * CELL + SCORE_ZONE;
  context.imageSmoothingEnabled = false;
  fit();
}

function describe() {
  const t = TEXT[lang];
  document.querySelector('[data-key="action"]').textContent = `${t.actions[session.action]} × ${session.stock[session.action]}`;
  $('status').textContent = t.status(session);
}

function say(text, offerNewGame = false) {
  messageBox.querySelector('p').textContent = text;
  $('again').hidden = !offerNewGame;
  messageBox.returnValue = '';
  messageBox.showModal();
}

function press(key) {
  if (document.querySelector('dialog[open]') || scrolling()) return;
  const wasStuck = session.isStuck();
  const result = session.press(key);
  if (result.outcome) {
    shown = result.last;
    if (result.outcome === 'over' && sound) playLost();
    say(TEXT[lang][result.outcome]);
  }
  if (result.moved) aim();
  describe();
  draw();
  // Said when it happens, and again on trying to move.
  if (!result.outcome && session.isStuck() && (!wasStuck || (!result.changed && /^[1-9]$/.test(key)))) {
    say(TEXT[lang].stuck, true);
  }
}

/** Options and "New game": the board shown is the session's again. */
function restart(change) {
  change();
  shown = session;
  resize();
  aim(true);
  describe();
  draw();
}

function translate() {
  const t = TEXT[lang];
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = t[node.dataset.t];
  $('helpText').replaceChildren(...t.helpText.map((line) => Object.assign(document.createElement('p'), { textContent: line })));
  $('lang').textContent = lang === 'en' ? 'IT' : 'EN';
  $('lang').setAttribute('aria-label', lang === 'en' ? 'Italiano' : 'English');
  const fill = (id, labels) => {
    $(id).replaceChildren(...labels.map((label, i) => new Option(label, String(i))));
    $(id).value = String(settings[id]);
  };
  fill('difficulty', t.difficulties);
  fill('view', VIEWS.map((v) => v.join('×')));
  fill('size', SIZES.map((v) => v.join('×')));
  fill('speed', t.speeds);
  showSound();
}

function showSound() {
  $('sound').textContent = sound ? '🔊' : '🔇';
  $('sound').setAttribute('aria-pressed', String(sound));
  $('sound').setAttribute('aria-label', TEXT[lang].sound);
}

let animation;
function animate() {
  clearInterval(animation);
  animation = setInterval(() => { frame = (frame + 1) % 32; draw(); }, SPEEDS[settings.speed]);
}

function listen() {
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    const onButton = event.target.closest?.('button, a, select');
    if (onButton && (event.key === 'Enter' || event.key === ' ')) return;
    if (event.key === 'n' || event.key === 'N') { restart(() => session.startOver()); return; }
    const key = keyFor(event);
    if (!key) return;
    event.preventDefault();
    press(key);
  });
  for (const button of document.querySelectorAll('[data-key]')) {
    button.addEventListener('click', () => { press(button.dataset.key); canvas.focus(); });
  }
  canvas.addEventListener('pointerdown', (event) => {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left) * canvas.width / box.width;
    const y = (event.clientY - box.top) * canvas.height / box.height;
    if (y < SCORE_ZONE) { press('action'); return; }
    const cell = { x: Math.floor((x + camera.x) / CELL), y: Math.floor((y - SCORE_ZONE + camera.y) / CELL) };
    const key = clickKey(session, cell);
    if (key) press(key);
  });
  messageBox.addEventListener('close', () => restart(() => { if (messageBox.returnValue === 'new') session.startOver(); }));
  $('new').addEventListener('click', () => restart(() => session.startOver()));
  $('options').addEventListener('click', () => $('optionsPanel').showModal());
  $('help').addEventListener('click', () => $('helpPanel').showModal());
  $('sound').addEventListener('click', () => { sound = !sound; save('sound', sound); showSound(); });
  $('lang').addEventListener('click', () => { lang = lang === 'en' ? 'it' : 'en'; save('lang', lang); translate(); describe(); draw(); });
  for (const id of ['difficulty', 'view', 'size', 'speed']) {
    $(id).addEventListener('change', () => {
      settings[id] = Number($(id).value);
      save(id, settings[id]);
      if (id === 'speed') { animate(); return; }
      restart(() => {
        session.difficulty = settings.difficulty;
        [session.width, session.height] = SIZES[settings.size];
        session.newLevel();
      });
    });
  }
  new ResizeObserver(fit).observe($('stage'));
}

await Promise.all(NAMES.map((name) => new Promise((resolve, reject) => {
  images[name] = new Image();
  images[name].onload = resolve;
  images[name].onerror = () => reject(new Error(`missing picture: ${name}`));
  images[name].src = `assets/${name}.png`;
})));
translate();
listen();
restart(() => {});
animate();
setInterval(() => {
  if (!scrolling()) return;
  camera = { x: scrollStep(camera.x, goal.x), y: scrollStep(camera.y, goal.y) };
  draw();
}, SCROLL_TIME);
say(TEXT[lang][matchMedia('(pointer: coarse)').matches ? 'welcomeTouch' : 'welcome']);
