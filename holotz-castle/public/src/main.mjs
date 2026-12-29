// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later

// The page: loads the original files, passes the keys on, moves the game on 25
// times a second and shows its 16-bit picture.

import { App } from './app.mjs';
import { createAudio } from './audio.mjs';
import { loadFonts } from './canvas-font.mjs';
import { FRAME_MS, HEIGHT, WIDTH } from './level.mjs';
import { soundName } from './sound.mjs';

const data = new URL('../data/', import.meta.url);
const canvas = document.getElementById('screen');
const context = canvas.getContext('2d');
const message = document.getElementById('message');
const help = document.getElementById('help');

const image = context.createImageData(WIDTH, HEIGHT);
const rgba = new Uint32Array(image.data.buffer);
const colours = new Uint32Array(65536);
for (let p = 0; p < 65536; p++) {
  const red = Math.round(((p >> 11) * 255) / 31);
  const green = Math.round((((p >> 5) & 63) * 255) / 63);
  const blue = Math.round(((p & 31) * 255) / 31);
  colours[p] = (255 << 24) | (blue << 16) | (green << 8) | red;
}

const storage = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(`holotz-castle.${key}`));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`holotz-castle.${key}`, JSON.stringify(value));
    } catch {
      // Private windows may refuse: the game is then not remembered.
    }
  },
};

function show(text) {
  message.textContent = text;
  message.hidden = !text;
}

const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter', 'NumpadEnter', 'Escape', 'KeyP', 'F1', 'Tab']);

/**
 * Each game pixel covers a whole number of screen pixels, so that none comes out
 * wider than its neighbours. Where 640x480 does not fit, the style sheet shrinks it.
 */
function fit() {
  const { clientWidth, clientHeight } = canvas.parentElement;
  const density = window.devicePixelRatio || 1;
  const times = Math.floor(Math.min((clientWidth * density) / WIDTH, (clientHeight * density) / HEIGHT));
  const whole = times >= 1 && clientWidth >= WIDTH && clientHeight >= HEIGHT;
  canvas.style.width = whole ? `${(WIDTH * times) / density}px` : '';
}
new ResizeObserver(fit).observe(canvas.parentElement);

function play(app, audio) {
  const hold = () => audio?.hold(document.hidden || !help.hidden);
  document.addEventListener('visibilitychange', hold);
  new MutationObserver(hold).observe(help, { attributeFilter: ['hidden'] });
  for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, () => audio?.unlock());
  let last = 0;
  let owed = 0;
  const frame = (now) => {
    owed = Math.min(owed + now - (last || now), 5 * FRAME_MS);
    last = now;
    let screen = null;
    for (; owed >= FRAME_MS; owed -= FRAME_MS) if (help.hidden) screen = app.step();
    if (screen) {
      for (let i = 0; i < screen.pixels.length; i++) rgba[i] = colours[screen.pixels[i]];
      context.putImageData(image, 0, 0);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // Buttons and links keep their own keys.
  const ours = (event) => GAME_KEYS.has(event.code) && !event.target.closest?.('a, button') && !event.ctrlKey && !event.metaKey && !event.altKey;
  window.addEventListener('keydown', (event) => {
    if (!help.hidden) {
      if (event.code === 'Escape') help.hidden = true;
      return;
    }
    if (!ours(event)) return;
    event.preventDefault();
    if (!event.repeat) app.keyDown(event.code);
  });
  window.addEventListener('keyup', (event) => {
    if (help.hidden && ours(event)) app.keyUp(event.code, event.shiftKey);
    else app.held.delete(event.code);
  });
  window.addEventListener('blur', () => app.held.clear());
}

document.getElementById('open-help').addEventListener('click', (event) => {
  help.hidden = false;
  event.currentTarget.blur();
});
document.getElementById('close-help').addEventListener('click', (event) => {
  help.hidden = true;
  event.currentTarget.blur();
});

async function load() {
  const names = await (await fetch(new URL('files.json', data))).json();
  const files = new Map();
  await Promise.all(
    names.filter((name) => /\.(hlv|hcs|spr|tga|txt|wav)$/.test(name)).map(async (name) => {
      const response = await fetch(new URL(name, data));
      if (!response.ok) throw new Error(`${name}: ${response.status}`);
      files.set(name, new Uint8Array(await response.arrayBuffer()));
    }),
  );
  // The original's sizes for a 480 line screen.
  const fonts = await loadFonts(new URL('font/font.ttf', data), [13, 16, 19]);
  const app = new App({ names, read: (name) => files.get(name), fonts, storage, seed: Date.now() >>> 0 });
  const audio = createAudio(names.filter((name) => name.endsWith('.wav')).map((name) => [soundName(name), files.get(name)]));
  if (audio) app.mixer.listener = audio.listener;
  show('');
  play(app, audio);
}

load().catch((error) => show(`Could not load the game: ${error.message}`));
