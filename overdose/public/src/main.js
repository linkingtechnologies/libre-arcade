// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The page: the 50 Hz clock, the mouse and fingers, the picture and the sound.

import { Audio } from './audio.js';
import { Game } from './game.js';
import { FRAMES_PER_SECOND, NAME_LENGTH, PLACES, newHallOfShame } from './rules.js';
import { loadAssets, WIDTH, HEIGHT } from './screen.js';
import { arrange, locate } from './view.js';

const SCORES = 'overdose.scores';
const LANGUAGE = 'overdose.language';
const FRAME = 1000 / FRAMES_PER_SECOND;

const $ = (id) => document.getElementById(id);
const canvas = $('screen');
const stage = $('stage');
const start = $('start');
const dialog = $('help-dialog');

// Private windows may refuse storage: the game then forgets, and plays.
const stored = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Nothing to do.
  }
};

function savedTable() {
  try {
    const table = JSON.parse(stored(SCORES));
    const good = (e) => typeof e.name === 'string' && e.name.length === NAME_LENGTH && Number.isInteger(e.score);
    if (Array.isArray(table) && table.length === PLACES && table.every(good)) return table;
  } catch {
    // A new table.
  }
  return newHallOfShame();
}

function language(value) {
  const chosen = value === 'it' ? 'it' : 'en';
  document.documentElement.lang = chosen;
  for (const part of document.querySelectorAll('[data-lang]')) part.hidden = part.dataset.lang !== chosen;
  $('language').textContent = chosen === 'it' ? 'English' : 'Italiano';
  $('help').textContent = chosen === 'it' ? 'Aiuto' : 'Help';
  start.textContent = chosen === 'it' ? 'Clicca o tocca per giocare' : 'Click or tap to play';
}

const read = async (name) => {
  const response = await fetch(new URL(`../assets/${name}`, import.meta.url));
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
};

async function main() {
  // The game's own choice, then the arcade page's, then the browser's.
  language(stored(LANGUAGE) ?? stored('libre-arcade-lang') ?? navigator.language?.slice(0, 2));
  $('language').addEventListener('click', () => {
    const next = document.documentElement.lang === 'it' ? 'en' : 'it';
    store(LANGUAGE, next);
    language(next);
  });
  $('help').addEventListener('click', () => dialog.showModal());

  const assets = await loadAssets(read);
  const audio = new Audio(assets);
  const game = new Game(assets, { table: savedTable(), saveTable: (t) => store(SCORES, JSON.stringify(t)) });
  const mouse = { x: 8, y: 8, held: false, pressed: false, touch: false };

  // The screen is composed at its own size, then copied piece by piece.
  const source = document.createElement('canvas');
  source.width = WIDTH;
  source.height = HEIGHT;
  const sourceContext = source.getContext('2d');
  const image = sourceContext.createImageData(WIDTH, HEIGHT);
  const context = canvas.getContext('2d');
  const large = document.createElement('canvas');
  const largeContext = large.getContext('2d');
  let layout = null;

  function compose() {
    const data = image.data;
    // A screen of 200 lines sits in the middle of the 212.
    const top = (HEIGHT - game.lines) >> 1;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = data[i + 1] = data[i + 2] = 0;
      data[i + 3] = 255;
    }
    if (game.shown) {
      for (let y = 0; y < game.lines; y++) {
        for (let x = 0; x < WIDTH; x++) {
          data.set(game.palette[game.shown.pixels[y * WIDTH + x]], 4 * ((y + top) * WIDTH + x));
        }
      }
      for (const { shape, x, y } of game.sprites) {
        for (let j = 0; j < shape.height; j++) {
          for (let i = 0; i < shape.width; i++) {
            const colour = shape.pixels[j * shape.width + i];
            const tx = x + i;
            const ty = y + j;
            if (colour && tx >= 0 && tx < WIDTH && ty >= 0 && ty < game.lines) {
              data.set(game.palette[colour], 4 * ((ty + top) * WIDTH + tx));
            }
          }
        }
      }
    }
    sourceContext.putImageData(image, 0, 0);
  }

  function draw() {
    const ratio = window.devicePixelRatio || 1;
    layout = arrange(game.view, stage.clientWidth * ratio, stage.clientHeight * ratio);
    const width = Math.round(layout.width);
    const height = Math.round(layout.height);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width / ratio}px`;
      canvas.style.height = `${height / ratio}px`;
    }
    compose();
    // Enlarged a whole number of times without smoothing, then brought down to
    // size with it: every pixel of the screen comes out as wide as the others.
    const [first] = layout.pieces;
    const times = Math.min(Math.ceil(first.width / first.from.width), 8);
    if (large.width !== WIDTH * times) {
      large.width = WIDTH * times;
      large.height = HEIGHT * times;
    }
    largeContext.imageSmoothingEnabled = false;
    largeContext.drawImage(source, 0, 0, large.width, large.height);
    context.imageSmoothingEnabled = true;
    context.fillStyle = '#000';
    context.fillRect(0, 0, width, height);
    for (const { from, x, y, width: w, height: h } of layout.pieces) {
      context.drawImage(large, from.x * times, from.y * times, from.width * times, from.height * times, x, y, w, h);
    }
    canvas.style.cursor = game.sprites.length && !mouse.touch ? 'none' : 'default';
  }

  function tick() {
    const down = mouse.held || mouse.pressed;
    mouse.pressed = false;
    // A finger that has left the glass points nowhere.
    const away = mouse.touch && !down;
    const top = (HEIGHT - game.lines) >> 1;
    game.frame({ x: away ? 0 : mouse.x, y: away ? 0 : mouse.y - top, down, touch: mouse.touch });
    for (const name of game.sounds) audio.effect(name);
    audio.music(game.music);
    if (game.actions.includes('fullscreen')) fullscreen();
  }

  function fullscreen() {
    const root = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
  }

  function point(event) {
    const box = canvas.getBoundingClientRect();
    const at = layout && locate(layout,
      ((event.clientX - box.left) * canvas.width) / box.width,
      ((event.clientY - box.top) * canvas.height) / box.height);
    mouse.touch = event.pointerType === 'touch';
    if (at) Object.assign(mouse, at);
    return Boolean(at);
  }

  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    audio.unlock();
    if (!point(event)) return;
    canvas.setPointerCapture(event.pointerId);
    mouse.held = true;
    mouse.pressed = true;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, () => {
      mouse.held = false;
    });
  }
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // The title is on screen before the first click, which starts the sound.
  for (let i = 0; i < 24; i++) game.frame({ x: 0, y: 0, down: false, touch: true });
  draw();
  start.hidden = false;
  window.addEventListener('resize', draw);
  new ResizeObserver(draw).observe(stage);

  let running = false;
  let last = 0;
  let owed = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    // At most a tenth of a second is made up after a pause.
    owed = Math.min(owed + now - last, 100);
    last = now;
    if (dialog.open) owed = 0;
    let ran = false;
    for (; owed >= FRAME; owed -= FRAME, ran = true) tick();
    if (ran) draw();
  }
  start.addEventListener('click', () => {
    start.hidden = true;
    audio.unlock();
    if (running) return;
    running = true;
    requestAnimationFrame((now) => {
      last = now;
      requestAnimationFrame(loop);
    });
  });
  const quiet = () => audio.suspend(document.hidden || dialog.open);
  document.addEventListener('visibilitychange', quiet);
  dialog.addEventListener('close', quiet);
  $('help').addEventListener('click', quiet);
}

main().catch((error) => {
  console.error(error);
  $('error').hidden = false;
});
