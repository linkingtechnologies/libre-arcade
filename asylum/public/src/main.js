// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page (M5, M6): the whole run of the game, from the prelude to the high scores, with its sound (audio.js). It loads the shipped
// files from data/ into the engine, gives it the keyboard and the browser's storage, and steps the engine's run() once per 50 Hz
// tick, as the original steps once per vertical sync. The screen on show is the engine's display bank, drawn through the
// 256-colour palette. Escape at the prelude or in the options ends the run, as it ends the original's.

import { paletteRGB } from './engine/data.js';
import { SCREEN_BYTES } from './engine/fastspr.js';
import { makeGame } from './engine/loader.js';
import { run } from './engine/game.js';
import { vsync } from './engine/io.js';
import { localStore } from './engine/store.js';
import { KEY_NUMBERS, ARROW_ALIAS, asciiOf } from './engine/keymap.js';
import { applyLanguage } from './engine/i18n.js';
import { createAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('screen'), ctx = canvas.getContext('2d');
const image = ctx.createImageData(320, 256);
const palette = Array.from({ length: 256 }, (_, i) => paletteRGB(i));

// the page's own words (the game's are the original's, in English)
const WORDS = {
  en: { loading: 'Loading…', ready: 'Click the picture if the keys do not answer.', ended: 'The game has ended. Press Return to start again.', failed: 'The files could not be loaded: ',
    storage: 'Settings and high scores are kept in this browser.', nostorage: 'This browser does not keep files for the page: settings and high scores last until the page is closed.' },
  it: { loading: 'Caricamento…', ready: 'Fai clic sull’immagine se i tasti non rispondono.', ended: 'Il gioco è finito. Premi Invio per ricominciare.', failed: 'Non è stato possibile caricare i file: ',
    storage: 'Le impostazioni e i punteggi migliori sono salvati in questo browser.', nostorage: 'Questo browser non conserva file per la pagina: impostazioni e punteggi durano fino alla chiusura della pagina.' },
};
let lang = (localStorage.getItem('asylum:lang') ?? navigator.language ?? 'en').toLowerCase().startsWith('it') ? 'it' : 'en';
function setLang(l) {
  lang = l;
  document.documentElement.lang = l;
  try { localStorage.setItem('asylum:lang', l); } catch { /* the choice lasts for the page */ }
  for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset[l] ?? el.dataset.en;
  for (const el of document.querySelectorAll('[data-lang]')) el.hidden = el.dataset.lang !== l;
  $('lang').textContent = l === 'it' ? 'English' : 'Italiano';
  setStatus(statusKey, statusExtra);
  if (g && g.lang !== l) newGame(); // the game's text is read from memory as it is shown: a new run in the new language
}
let statusKey = 'loading', statusExtra = '';
function setStatus(k, extra = '') { statusKey = k; statusExtra = extra; $('status').textContent = WORDS[lang][k] + extra; }

const fetchBytes = async (p) => {
  const r = await fetch(`data/${p}`);
  if (!r.ok) throw new Error(`data/${p}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};

let files = null, g = null, gen = null, ended = false, audio = null;
const store = localStore();

// everything the game reads: the engine's files, and the voices and the music, which only the sound back end reads
async function loadFiles() {
  const manifest = await (await fetch('data/manifest.json')).json();
  const wanted = manifest.files.map((f) => f.path);
  const bytes = await Promise.all(wanted.map(fetchBytes));
  return new Map(wanted.map((p, i) => [p, bytes[i]]));
}

function newGame() {
  g = makeGame(files, { seed: (Math.random() * 0x7fffffff) | 0 });
  g.store = store;
  audio.reset();
  g.audio = audio; // the calls the game makes to the sound system (engine/sound.js)
  g.lang = lang;
  applyLanguage(g, lang); // the game's own text: the original English, or the Italian layer (engine/i18n.js)
  g.arm3 = true; // the options of a machine with a fast processor (the oracle's too), as the shipped game picks on an ARM3
  gen = run(g);
  ended = false;
  held.clear();
  releasing.length = 0;
  setStatus('ready');
}

function show() {
  const base = (g.display - 1) * SCREEN_BYTES, d = image.data;
  for (let i = 0; i < SCREEN_BYTES; i++) {
    const c = palette[g.mem[base + i]];
    d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

// ----- the keyboard -----
// A tap shorter than two ticks (a script, a fast finger on a busy page) is held for two: a menu that polls the keyboard once
// per vertical sync would otherwise never see it, as the original's would not on a real keyboard (a press lasts longer).
const held = new Map(); // code -> the key numbers it holds down
const MIN_HOLD = 2;
const pressedAt = new Map();
let ticks = 0;
const releasing = []; // [tick to release at, key numbers]
function press(e) {
  if (!g) return;
  if (e.code === 'F5' || e.code === 'F12' || e.ctrlKey || e.metaKey || e.altKey) return; // the browser's own
  const nums = [];
  const own = KEY_NUMBERS[e.code];
  if (own !== undefined) nums.push(own);
  const alias = ARROW_ALIAS[e.code];
  if (alias) nums.push(g.v[alias] ^ 0xff);
  if (!nums.length) return;
  e.preventDefault();
  audio.resume(); // sound may start only after a key or a click
  if (held.has(e.code)) return; // auto-repeat: the key is down already
  held.set(e.code, nums);
  pressedAt.set(e.code, ticks);
  if (ended && e.code === 'Enter') { newGame(); return; }
  nums.forEach((k, i) => g.io.keyDown(k & 0xff, i === 0 ? asciiOf(e) : undefined, e.code === 'Escape'));
}
function release(e) {
  const nums = held.get(e.code);
  if (!nums || !g) return;
  held.delete(e.code);
  releasing.push([pressedAt.get(e.code) + MIN_HOLD, nums]);
}
function flushReleases() {
  for (let i = releasing.length - 1; i >= 0; i--) {
    if (releasing[i][0] > ticks) continue;
    releasing[i][1].forEach((k) => g.io.keyUp(k & 0xff));
    releasing.splice(i, 1);
  }
}
document.addEventListener('visibilitychange', () => (document.hidden ? audio?.suspend() : audio?.wake()));
addEventListener('keydown', press);
addEventListener('keyup', release);
addEventListener('blur', () => { if (g) for (const nums of held.values()) nums.forEach((k) => g.io.keyUp(k & 0xff)); held.clear(); });
canvas.tabIndex = 0;
canvas.addEventListener('click', () => { canvas.focus(); audio.resume(); });

// ----- a fixed 50 Hz step -----
let last = performance.now(), acc = 0;
function tick(now) {
  acc = Math.min(acc + now - last, 100);
  last = now;
  while (g && !ended && acc >= 20) {
    vsync(g);
    ticks++;
    flushReleases();
    if (gen.next().done) { ended = true; setStatus('ended'); }
    audio.flush(); // the notes the tick asked for
    acc -= 20;
  }
  if (g) show();
  requestAnimationFrame(tick);
}

$('lang').addEventListener('click', () => setLang(lang === 'it' ? 'en' : 'it'));
setLang(lang);
setStatus('loading');
loadFiles().then((f) => {
  files = f;
  audio = createAudio({ files });
  newGame();
  $('storage').textContent = WORDS[lang][store.persistent ? 'storage' : 'nostorage'];
  requestAnimationFrame(tick);
}).catch((err) => setStatus('failed', err.message));
// for tests and the console
window.asylum = { get g() { return g; }, get audio() { return audio; }, get gen() { return gen; }, store, step: () => { vsync(g); const r = gen.next(); show(); return r.done; } };
