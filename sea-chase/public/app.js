// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The page around the game: keyboard and touch input, the 60 Hz loop, the canvas, the sound, the language
// and the information panel. The game (src/game.js) and its picture (src/display.js) know nothing about it.
import { createGame } from './src/game.js';
import { rgb } from './src/palette.js';
import { createSound } from './src/sound.js';
import { loadUiPrefs, saveUiPrefs, resetUiPrefs } from './src/ui-preferences.js';

const STEP_MS = 1000 / 59.92;                  // the NTSC Atari's frame
const TOP = 8, LINES = 224;                    // the part of the picture shown: the rest is blank

const appRoot = document.querySelector('#app');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const image = ctx.createImageData(320, LINES);
const pixels = new Uint32Array(image.data.buffer);
// the 256 colour bytes as the canvas wants them (little endian: ABGR)
const palette = Uint32Array.from({ length: 256 }, (_, c) => {
  const [r, g, b] = rgb(c);
  return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
});

const newGame = () => createGame({ random: () => (Math.random() * 256) | 0 });
let game = newGame();
const sound = createSound();
let prefs = loadUiPrefs();
sound.muted = !prefs.audio;

const held = new Set();                        // controls down now
const tapped = new Set();                      // pressed since the last step, however briefly
let acc = 0, prev = performance.now();

const STRINGS = {
  en: {
    audioOn: 'Mute audio', audioOff: 'Enable audio', switchLang: 'Passa all’italiano', info: 'Instructions and credits',
    how: 'How to play',
    howText: 'You command a submarine under an enemy ship. Pick up the treasures that appear among the mines: each one also gives back some fuel. Mines, depth charges, drones and the ship can sink you. After eleven treasures the next thing to pick up is a missile: then fire it up into the ship to finish the level, with the time left as your bonus. Until then, fire shoots a torpedo ahead. You get one more submarine at 10,000 points. The game ends when you have none left or the bonus runs out.',
    controls: 'Controls',
    desktop: 'Keyboard: arrows or WASD move, Space fires. Enter is START (during a game it starts over), Shift is SELECT (difficulty, on the title screen), P or Esc pauses.',
    touch: 'Touch: the pad moves, also diagonally; FIRE shoots; START, SELECT and PAUSE do as above.',
    credits: 'Credits',
    creditsText: 'Sea Chase by Ed Fries, published by Romox in 1983. Fries’s source code, published in 2021 by Kay Savetz, is used under the MIT License. Browser version: Libre Arcade, GPL-3.0-or-later.',
    fidelity: 'About this version',
    fidelityText: 'The rules, the movement and the picture follow the original program, compared with it frame by frame on a simulated Atari, not on a real one. The frame round the title and the lettering of the status line and messages are new, the title tune is left out, and the sound has not been compared with the original’s.',
    licences: 'Licences', restart: 'Back to the title', reset: 'Reset settings', close: 'Close', project: 'Libre Arcade project',
  },
  it: {
    audioOn: 'Disattiva audio', audioOff: 'Attiva audio', switchLang: 'Switch to English', info: 'Istruzioni e crediti',
    how: 'Come si gioca',
    howText: 'Comandi un sottomarino sotto una nave nemica. Raccogli i tesori che compaiono tra le mine: ognuno ti ridà anche un po’ di carburante. Mine, bombe di profondità, droni e la nave stessa possono affondarti. Dopo undici tesori la cosa successiva da raccogliere è un missile: poi sparalo verso l’alto contro la nave per chiudere il livello, con il tempo rimasto come bonus. Fino ad allora il fuoco lancia un siluro in avanti. A 10.000 punti arriva un sottomarino in più. La partita finisce quando non ne hai più o quando il bonus si esaurisce.',
    controls: 'Controlli',
    desktop: 'Tastiera: frecce o WASD per muoversi, Spazio spara. Invio è START (durante la partita ricomincia), Maiusc è SELECT (la difficoltà, nella schermata del titolo), P o Esc mette in pausa.',
    touch: 'Touch: la croce muove, anche in diagonale; FIRE spara; START, SELECT e PAUSE come sopra.',
    credits: 'Crediti',
    creditsText: 'Sea Chase di Ed Fries, pubblicato da Romox nel 1983. Il codice sorgente di Fries, pubblicato nel 2021 da Kay Savetz, è usato con licenza MIT. Versione browser: Libre Arcade, GPL-3.0-or-later.',
    fidelity: 'Su questa versione',
    fidelityText: 'Le regole, i movimenti e l’immagine seguono il programma originale, con cui è stata confrontata fotogramma per fotogramma su un Atari simulato, non su una macchina vera. La cornice del titolo e le lettere della riga dei punti e dei messaggi sono nuove, il brano del titolo non c’è e il suono non è stato confrontato con quello originale.',
    licences: 'Licenze', restart: 'Torna al titolo', reset: 'Reimposta impostazioni', close: 'Chiudi', project: 'Progetto Libre Arcade',
  },
};
const audioToggle = document.querySelector('#audioToggle');
const languageToggle = document.querySelector('#languageToggle');
const infoButton = document.querySelector('#infoButton');
const panelBackdrop = document.querySelector('#panelBackdrop');
const infoPanel = document.querySelector('#infoPanel');
let panelReturnFocus = null;

const panelOpen = () => panelBackdrop.classList.contains('open');
function updateShellText() {
  const s = STRINGS[prefs.language];
  document.documentElement.lang = prefs.language;
  const label = (button, text) => { button.setAttribute('aria-label', text); button.title = text; };
  audioToggle.textContent = prefs.audio ? '🔊' : '🔇';
  label(audioToggle, prefs.audio ? s.audioOn : s.audioOff);
  languageToggle.textContent = prefs.language === 'en' ? 'IT' : 'EN';
  label(languageToggle, s.switchLang);
  label(infoButton, s.info);
  if (panelOpen()) renderInfoPanel();
}
function renderInfoPanel() {
  const s = STRINGS[prefs.language];
  infoPanel.innerHTML = `<button class="close" id="closePanel" type="button" aria-label="${s.close}">×</button>
    <h1 id="panelTitle">Sea Chase</h1>
    <h2>${s.how}</h2><p>${s.howText}</p>
    <h2>${s.controls}</h2><p>${s.desktop}</p><p>${s.touch}</p>
    <h2>${s.credits}</h2><p>${s.creditsText}</p>
    <p><a class="credits-link" href="./CREDITS.txt" target="_blank" rel="noopener">${s.licences}</a></p>
    <h2>${s.fidelity}</h2><p>${s.fidelityText}</p>
    <p><a class="credits-link" href="https://linkingtechnologies.github.io/libre-arcade/" target="_blank" rel="noopener noreferrer">${s.project}</a></p>
    <div class="panel-actions"><button id="restartGame" type="button">${s.restart}</button><button id="resetPrefs" type="button">${s.reset}</button></div>`;
  infoPanel.querySelector('#closePanel').addEventListener('click', closePanel);
  infoPanel.querySelector('#restartGame').addEventListener('click', () => { game = newGame(); closePanel(); });
  infoPanel.querySelector('#resetPrefs').addEventListener('click', () => { prefs = resetUiPrefs(); sound.muted = !prefs.audio; updateShellText(); });
}
function openPanel() {
  panelReturnFocus = document.activeElement;
  renderInfoPanel();
  panelBackdrop.classList.add('open');
  appRoot.setAttribute('inert', '');
  release();
  sound.silence();
  infoPanel.querySelector('#closePanel')?.focus();
}
function closePanel() {
  panelBackdrop.classList.remove('open');
  appRoot.removeAttribute('inert');
  const target = panelReturnFocus?.isConnected ? panelReturnFocus : infoButton;
  panelReturnFocus = null;
  target?.focus?.({ preventScroll: true });
}

function press(control) { held.add(control); tapped.add(control); }
function release() {
  held.clear();
  tapped.clear();
  pointers.clear();
  for (const el of document.querySelectorAll('.touch-btn.active')) el.classList.remove('active');
}

const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  Space: 'fire', Enter: 'start', NumpadEnter: 'start', ShiftLeft: 'select', ShiftRight: 'select',
  KeyP: 'option', Escape: 'option',
};
addEventListener('keydown', (e) => {
  if (panelOpen()) { if (e.code === 'Escape') { closePanel(); e.preventDefault(); } return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // Enter and Space still work the page's own buttons when one has the focus
  if (e.target instanceof HTMLButtonElement && !e.target.dataset.control && (e.code === 'Enter' || e.code === 'Space')) return;
  const control = KEYS[e.code];
  sound.start();
  if (!control) return;
  e.preventDefault();
  if (!e.repeat) press(control);
});
addEventListener('keyup', (e) => {
  const control = KEYS[e.code];
  if (control) held.delete(control);
});
addEventListener('blur', release);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { release(); sound.silence(); acc = 0; }
});

// Touch: the pad is one surface, so that a thumb can press two directions; the buttons are single.
const pointers = new Map();                    // pointer id -> the controls it holds
const dpad = document.querySelector('.dpad');
function padDirections(e) {
  const box = dpad.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
  const out = [];
  if (Math.hypot(x, y) < 0.1) return out;
  const reach = Math.hypot(x, y) * 0.38;       // within about 22 degrees of an axis, that axis alone
  if (x < -reach) out.push('left');
  if (x > reach) out.push('right');
  if (y < -reach) out.push('up');
  if (y > reach) out.push('down');
  return out;
}
function holdPointer(id, controls) {
  for (const control of pointers.get(id) ?? []) if (!controls.includes(control)) held.delete(control);
  for (const control of controls) if (!held.has(control)) press(control);
  pointers.set(id, controls);
  for (const el of document.querySelectorAll('.touch-btn')) el.classList.toggle('active', held.has(el.dataset.control));
}
for (const el of [dpad, ...document.querySelectorAll('.touch-btn:not(.dpad .touch-btn)')]) {
  const controls = (e) => (el === dpad ? padDirections(e) : [el.dataset.control]);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    sound.start();
    holdPointer(e.pointerId, controls(e));
  });
  el.addEventListener('pointermove', (e) => { if (el === dpad && pointers.has(e.pointerId)) holdPointer(e.pointerId, controls(e)); });
  const end = (e) => {
    if (!pointers.has(e.pointerId)) return;
    holdPointer(e.pointerId, []);
    pointers.delete(e.pointerId);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}

audioToggle.addEventListener('click', () => {
  prefs = saveUiPrefs({ ...prefs, audio: !prefs.audio });
  sound.muted = !prefs.audio;
  if (prefs.audio) sound.start();
  updateShellText();
});
languageToggle.addEventListener('click', () => {
  prefs = saveUiPrefs({ ...prefs, language: prefs.language === 'en' ? 'it' : 'en' });
  updateShellText();
});
infoButton.addEventListener('click', openPanel);
panelBackdrop.addEventListener('pointerdown', (e) => { if (e.target === panelBackdrop) closePanel(); });
canvas.addEventListener('pointerdown', () => sound.start(), { passive: true });
updateShellText();

function step() {
  const down = (control) => held.has(control) || tapped.has(control);
  game.frame({
    up: down('up'), down: down('down'), left: down('left'), right: down('right'),
    fire: down('fire'), start: down('start'), select: down('select'), option: down('option'),
  });
  tapped.clear();
  sound.frame(game.state.pokey);
}
function draw() {
  const frame = game.state.frame;
  for (let y = 0; y < LINES; y++) {
    const from = (y + TOP) * 160;
    for (let x = 0; x < 160; x++) pixels.fill(palette[frame[from + x]], y * 320 + x * 2, y * 320 + x * 2 + 2);
  }
  ctx.putImageData(image, 0, 0);
}
function loop(now) {
  const dt = Math.min(100, now - prev);
  prev = now;
  if (panelOpen()) acc = 0;
  else {
    acc += dt;
    let stepped = false;
    while (acc >= STEP_MS) { step(); acc -= STEP_MS; stepped = true; }
    if (stepped) draw();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
