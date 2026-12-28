// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The page around the game: keyboard and touch, the 60 Hz loop, the canvas, the sound, the language
// and the information panel. The game (src/game.js, src/title.js) and its picture (src/antic.js)
// know nothing about the page.

import { Machine, FRAMES_PER_SECOND } from './src/machine.js';
import { WIDTH, HEIGHT } from './src/antic.js';
import { pixels } from './src/palette.js';
import { Controls, KEYS } from './src/controls.js';
import { Sound } from './src/sound.js';
import { loadUiPrefs, saveUiPrefs, resetUiPrefs } from './src/ui-preferences.js';

const STEP_MS = 1000 / FRAMES_PER_SECOND;
const appRoot = document.querySelector('#app');
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d', { alpha: false });
const image = context.createImageData(WIDTH * 2, HEIGHT);
const screen = new Uint32Array(image.data.buffer);
const palette = pixels();
const controls = new Controls();
const sound = new Sound();
let prefs = loadUiPrefs();
sound.setEnabled(prefs.audio);

const powerOn = () => new Machine({ sound: (register, value, moment) => sound.write(register, value, moment) });
let machine = powerOn();
let pending = 0, last = performance.now();

const STRINGS = {
  en: {
    audioOn: 'Mute audio', audioOff: 'Enable audio', switchLang: 'Passa all’italiano', info: 'Instructions and credits',
    title: 'Ant-Eater',
    how: 'How to play',
    howItems: [
      'Fetch the four lumps of sugar from the surface and bring them, one at a time, to the nest at the bottom right.',
      'You dig as you walk. Anteaters patrol the surface and come down any tunnel that reaches it.',
      'Lay an egg: after a while it explodes. Or dig out what holds a rock and let it fall. Both get anteaters, and you too.',
      'The bonus runs down with time. If it reaches zero the ant dies.',
    ],
    controls: 'Controls',
    desktop: 'Keyboard: arrows or WASD move, Space (or Z, X, Ctrl) lays an egg. Enter is START, Shift or Backspace is SELECT, O or P is OPTION.',
    touch: 'Touch: the pad moves, EGG lays an egg, and there are buttons for START, SELECT and OPTION.',
    keys: 'On the title screen START plays, SELECT chooses one or two players, OPTION chooses the level. During a game START begins again, SELECT returns to the title, OPTION pauses. Two players take turns with the same controls.',
    credits: 'Credits',
    creditsText: 'Ant-Eater was written by Ed Fries and published by Romox in 1983 for the Atari 8-bit computers. Ed Fries’s program is used under the MIT licence published with its source in 2021. Browser version: Libre Arcade.',
    fidelity: 'About this version',
    fidelityText: 'The game follows the program on the author’s development disk, which offers a choice of level. Speed and colours follow an emulated Atari; the sound is an approximation.',
    restart: 'Switch off and on', reset: 'Reset settings', close: 'Close', project: 'Libre Arcade project',
  },
  it: {
    audioOn: 'Disattiva audio', audioOff: 'Attiva audio', switchLang: 'Switch to English', info: 'Istruzioni e crediti',
    title: 'Ant-Eater',
    how: 'Come si gioca',
    howItems: [
      'Prendi le quattro zollette di zucchero in superficie e portale, una alla volta, al nido in basso a destra.',
      'Camminando si scava. I formichieri pattugliano la superficie e scendono da ogni galleria che la raggiunge.',
      'Deponi un uovo: dopo un po’ esplode. Oppure scava quello che regge un masso e fallo cadere. Entrambi colpiscono i formichieri, e anche te.',
      'Il bonus cala col tempo. Se arriva a zero la formica muore.',
    ],
    controls: 'Controlli',
    desktop: 'Tastiera: frecce o WASD per muoversi, Spazio (o Z, X, Ctrl) depone un uovo. Invio è START, Maiusc o Backspace è SELECT, O o P è OPTION.',
    touch: 'Touch: la croce muove, EGG depone un uovo, e ci sono i tasti START, SELECT e OPTION.',
    keys: 'Nella schermata del titolo START gioca, SELECT sceglie uno o due giocatori, OPTION sceglie il livello. Durante la partita START ricomincia, SELECT torna al titolo, OPTION mette in pausa. Due giocatori si alternano con gli stessi comandi.',
    credits: 'Crediti',
    creditsText: 'Ant-Eater fu scritto da Ed Fries e pubblicato da Romox nel 1983 per i computer Atari a 8 bit. Il programma di Ed Fries è usato secondo la licenza MIT pubblicata con i sorgenti nel 2021. Versione browser: Libre Arcade.',
    fidelity: 'Su questa versione',
    fidelityText: 'Il gioco segue il programma del disco di sviluppo dell’autore, che permette di scegliere il livello. Velocità e colori seguono un Atari emulato; il suono è un’approssimazione.',
    restart: 'Spegni e riaccendi', reset: 'Reimposta impostazioni', close: 'Chiudi', project: 'Progetto Libre Arcade',
  },
};

const audioToggle = document.querySelector('#audioToggle');
const languageToggle = document.querySelector('#languageToggle');
const infoButton = document.querySelector('#infoButton');
const panelBackdrop = document.querySelector('#panelBackdrop');
const infoPanel = document.querySelector('#infoPanel');
let panelReturnFocus = null;

const t = () => STRINGS[prefs.language];
const label = (element, value) => { element.setAttribute('aria-label', value); element.title = value; };

function updateShellText() {
  document.documentElement.lang = prefs.language;
  audioToggle.textContent = prefs.audio ? '🔊' : '🔇';
  label(audioToggle, prefs.audio ? t().audioOn : t().audioOff);
  languageToggle.textContent = prefs.language === 'en' ? 'IT' : 'EN';
  label(languageToggle, t().switchLang);
  label(infoButton, t().info);
  if (panelBackdrop.classList.contains('open')) renderInfoPanel();
}

function renderInfoPanel() {
  const s = t();
  infoPanel.innerHTML = `<button class="close" id="closePanel" type="button" aria-label="${s.close}">×</button>
    <h1 id="panelTitle">${s.title}</h1>
    <h2>${s.how}</h2><ul>${s.howItems.map((item) => `<li>${item}</li>`).join('')}</ul>
    <h2>${s.controls}</h2><p>${s.desktop}</p><p>${s.touch}</p><p>${s.keys}</p>
    <h2>${s.credits}</h2><p>${s.creditsText}</p>
    <h2>${s.fidelity}</h2><p>${s.fidelityText}</p>
    <p><a class="credits-link" href="https://linkingtechnologies.github.io/libre-arcade/" target="_blank" rel="noopener noreferrer">${s.project}</a></p>
    <div class="panel-actions"><button id="restartGame" type="button">${s.restart}</button><button id="resetPrefs" type="button">${s.reset}</button></div>`;
  infoPanel.querySelector('#closePanel').addEventListener('click', closePanel);
  infoPanel.querySelector('#restartGame').addEventListener('click', () => { restartGame(); closePanel(); });
  infoPanel.querySelector('#resetPrefs').addEventListener('click', () => { prefs = resetUiPrefs(); sound.setEnabled(prefs.audio); updateShellText(); });
}

function openPanel() {
  panelReturnFocus = document.activeElement;
  renderInfoPanel();
  panelBackdrop.classList.add('open');
  appRoot.setAttribute('inert', '');
  clearControls();
  sound.suspendForUi(true);
  infoPanel.querySelector('#closePanel')?.focus();
}
function closePanel() {
  panelBackdrop.classList.remove('open');
  appRoot.removeAttribute('inert');
  sound.suspendForUi(false);
  const target = panelReturnFocus?.isConnected ? panelReturnFocus : infoButton;
  panelReturnFocus = null;
  target?.focus?.({ preventScroll: true });
}
function restartGame() {
  sound.reset();
  clearControls();
  machine = powerOn();
}
function clearControls() {
  controls.clear();
  for (const element of document.querySelectorAll('.touch-btn.active')) element.classList.remove('active');
}

const panelOpen = () => panelBackdrop.classList.contains('open');
addEventListener('keydown', (event) => {
  if (panelOpen()) { if (event.code === 'Escape') { closePanel(); event.preventDefault(); } return; }
  const name = KEYS[event.code];
  if (!name || event.altKey || event.metaKey) return;
  // Enter and Space on a focused toolbar button press the button, not the game
  if ((event.code === 'Enter' || event.code === 'Space') && event.target?.closest?.('.toolbar')) return;
  event.preventDefault();
  sound.unlock();
  if (!event.repeat) controls.press(name, event.code);
}, { passive: false });
addEventListener('keyup', (event) => { const name = KEYS[event.code]; if (name) controls.release(name, event.code); });
addEventListener('blur', clearControls);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clearControls(); pending = 0; }
  sound.suspendForVisibility(document.hidden);
});

for (const button of document.querySelectorAll('[data-control]')) {
  const name = button.dataset.control;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    button.classList.add('active');
    sound.unlock();
    controls.press(name, event.pointerId);
  });
  const release = (event) => { button.classList.remove('active'); controls.release(name, event.pointerId); };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}

audioToggle.addEventListener('click', () => {
  prefs = saveUiPrefs({ ...prefs, audio: !prefs.audio });
  sound.setEnabled(prefs.audio);
  sound.unlock();
  updateShellText();
});
languageToggle.addEventListener('click', () => {
  prefs = saveUiPrefs({ ...prefs, language: prefs.language === 'en' ? 'it' : 'en' });
  updateShellText();
});
infoButton.addEventListener('click', openPanel);
panelBackdrop.addEventListener('pointerdown', (event) => { if (event.target === panelBackdrop) closePanel(); });
canvas.addEventListener('pointerdown', () => sound.unlock(), { passive: true });
updateShellText();

function step() {
  machine.input = controls.sample();
  machine.frame();
  controls.consumed(machine.polled);
  sound.endFrame(STEP_MS / 1000);
}
function draw() {
  const { picture } = machine;
  for (let i = 0; i < picture.length; i++) screen[i * 2] = screen[i * 2 + 1] = palette[picture[i]];
  context.putImageData(image, 0, 0);
}
function frame(now) {
  const elapsed = Math.min(100, now - last);
  last = now;
  if (panelOpen()) pending = 0;
  else {
    pending += elapsed;
    let drawn = false;
    while (pending >= STEP_MS) { step(); pending -= STEP_MS; drawn = true; }
    if (drawn) draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
