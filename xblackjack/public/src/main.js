// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The page: shows the game's state, passes the player's actions to it and runs
// the autoplay clock.

import { AUTOPLAY_MAX, Game, TIMEOUT, formatG } from './game.js';
import { createSurface, drawArea } from './draw.js';
import { options } from './options.js';
import { TEXT, cellText, initialLanguage, shown } from './i18n.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const view = $('window');
const scaler = $('scaler');
const strategy = $('strategy');
const betSlider = $('bet');
const autoSlider = $('autoplay');
const helpDialog = $('help-dialog');

const areas = ['dealer', 'player'].map((name) => {
  const canvas = $(name);
  const context = canvas.getContext('2d');
  const surface = createSurface(canvas.width, canvas.height);
  return { name, canvas, context, surface, shown: null };
});

const CELL_COLOURS = { 1: '#000', 2: '#fff', 3: 'rgb(51, 204, 153)', 4: 'rgb(204, 0, 0)' };
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♣', '♦', '♥', '♠'];

let game;
let timer = null;
let timerDelay = 0;
let chosen = 1; // the bet on the slider
let scaleShown = null; // the game's scale object the slider was last set from
let focused = '';
let scale = 1;

// ----------------------------------------------------------------- language

/** localStorage may be refused, as in a private window: then nothing is kept. */
function stored(key, value) {
  try {
    if (value !== undefined) window.localStorage.setItem(key, value);
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

let language = initialLanguage([stored('xblackjack.language'), stored('libre-arcade-lang')], window.navigator.language);
const words = () => TEXT[language];

function showLanguage() {
  document.documentElement.lang = language;
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = words()[el.dataset.text];
  for (const el of document.querySelectorAll('[data-lang]')) el.hidden = el.dataset.lang !== language;
  autoSlider.setAttribute('aria-label', words().autoplayLabel);
  helpDialog.setAttribute('aria-label', words().help);
  betSlider.setAttribute('aria-label', words().yourBet);
  $('close-strategy').setAttribute('aria-label', words().closeTable);
  for (const area of areas) area.shown = null;
}

/** Makes a message's letters smaller until it fits its bar. */
function fit(element) {
  element.style.fontSize = '';
  let size = parseFloat(window.getComputedStyle(element).fontSize);
  while (element.scrollHeight > element.clientHeight && size > 11) element.style.fontSize = `${--size}px`;
}

function newGame() {
  clearTimeout(timer);
  timer = null;
  game = new Game(options(window.location.search));
  scaleShown = null;
  focused = '';
  autoSlider.value = String(TIMEOUT);
  render();
}

// ------------------------------------------------------------------ drawing

function describe(steps) {
  const cards = new Map();
  for (const step of steps) {
    const [n, suit, rank] = step.split(':');
    cards.set(n, suit === 'back' ? words().faceDown : RANKS[rank] + SUITS[suit]);
  }
  return [...cards].sort(([a], [b]) => a - b).map(([, card]) => card).join(', ') || words().noCards;
}

function renderAreas() {
  for (const area of areas) {
    const steps = game.areas[area.name];
    const key = steps.join();
    if (key === area.shown) continue;
    area.shown = key;
    drawArea(area.surface, steps);
    const { data, width, height } = area.surface;
    area.context.putImageData(new ImageData(data, width, height), 0, 0);
    area.canvas.setAttribute('aria-label', `${words()[area.name]}: ${describe(steps)}`);
  }
}

function renderStrategy() {
  strategy.hidden = game.table === null;
  if (game.table === null) return;
  $('strategy-title').textContent = words()[game.table];
  $('strategy-index').textContent = `${game.hint}`;
  const cells = [...game.hints.tables[game.table].values()].map((cell) => {
    const span = document.createElement('span');
    span.textContent = cellText(language, cell.text);
    span.classList.toggle('marked', /^-?\d+[@%]$/.test(cell.text)); // "24@" is wider than its column
    span.style.gridArea = `${cell.r + 1} / ${cell.c + 1} / span ${cell.rs} / span ${cell.cs}`;
    if (cell.fg !== -1) span.style.color = CELL_COLOURS[cell.fg];
    if (cell.bg !== -1) span.style.background = CELL_COLOURS[cell.bg];
    if (!cell.on) span.className = 'off';
    return span;
  });
  $('cells').replaceChildren(...cells);
}

function renderPrompt() {
  const shuffle = game.shuffleNotice;
  const asking = shuffle === null && game.insurance !== null;
  const paying = shuffle === null && game.payoff !== null;
  $('prompt').hidden = shuffle === null && !asking && !paying;
  let question = '';
  if (shuffle !== null) question = shown(language, shuffle);
  else if (asking) question = words().insurance;
  else if (paying) question = shown(language, game.payoff);
  $('question').textContent = question;
  for (const id of ['yes', 'no', 'why']) $(id).hidden = !asking;
  $('ok').hidden = asking;
}

/** The control the original would put the keyboard on. */
function advised() {
  if (game.shuffleNotice !== null || game.payoff !== null) return 'ok';
  if (game.insurance !== null) return game.insurance;
  // Nothing is focused before the first bet: offer the bet.
  return game.focus === 'bet' || game.focus === '' ? 'place' : game.focus;
}

function render() {
  if (scaleShown !== game.scale) {
    scaleShown = game.scale;
    chosen = game.scale.value;
    betSlider.max = String(game.scale.max);
  }
  renderAreas();

  const state = game.snapshot();
  for (const id of ['won', 'wonp', 'lost', 'lostp', 'push', 'pushp', 'have']) $(id).textContent = state[id];
  $('status').textContent = shown(language, state.msg);
  $('hint').textContent = state.hint;

  const blocked = game.shuffleNotice !== null || game.payoff !== null || game.insurance !== null;
  for (const id of ['split', 'double', 'hit', 'stand']) $(id).disabled = !game.canPlay(id);
  const betting = game.state === 'bet' && !game.betPlaced && !blocked;
  betSlider.disabled = !betting;
  betSlider.value = String(betting ? chosen : game.scale.value);
  $('place').disabled = !betting;
  $('place').textContent = `${words().bet} $${formatG(Number(betSlider.value))}`;
  if (!game.autoplay && timer !== null) {
    clearTimeout(timer);
    timer = null;
    autoSlider.value = String(TIMEOUT); // a clue stopped it
  }

  renderPrompt();
  renderStrategy();

  const next = advised();
  for (const el of document.querySelectorAll('.advised')) el.classList.remove('advised');
  if (next && !$(next).disabled) {
    $(next).classList.add('advised');
    const busy = document.activeElement === autoSlider || helpDialog.open;
    if (next !== focused && !busy) $(next).focus({ preventScroll: true, focusVisible: false });
  }
  focused = next;

  schedule();
  layout();
  fit($('status'));
}

// ----------------------------------------------------------------- autoplay

function schedule() {
  if (!game.autoplay) return;
  if (timer !== null && timerDelay === game.timeout) return;
  clearTimeout(timer);
  timerDelay = game.timeout;
  timer = setTimeout(() => {
    timer = null;
    game.tick();
    render();
  }, timerDelay);
}

// ------------------------------------------------------------------- layout

function layout() {
  const width = stage.clientWidth - 8;
  const height = stage.clientHeight - 8;
  const tall = width < height * 0.95;
  view.classList.toggle('tall', tall);
  view.classList.toggle('wide', !tall);
  const w = tall ? 361 : 520;
  const h = tall ? 690 : 409;
  scale = Math.max(0.2, Math.min(width / w, height / h, 2.5));
  view.style.transform = `scale(${scale})`;
  view.classList.toggle('crisp', Number.isInteger(scale) || scale >= 2);
  scaler.style.width = `${w * scale}px`;
  scaler.style.height = `${h * scale}px`;

  if (strategy.hidden) return;
  strategy.style.transform = '';
  strategy.style.top = '';
  strategy.classList.remove('over');
  // Beside the window when there is room for both, over the table otherwise.
  const room = (width - w * scale - 8) / 352;
  const beside = Math.min(room, height / strategy.offsetHeight, scale, 1.6);
  if (beside >= 0.9) {
    strategy.style.transform = `scale(${beside})`;
    const margin = (352 * beside - 352) / 2;
    strategy.style.margin = `0 ${margin}px`;
  } else {
    strategy.classList.add('over');
    strategy.style.margin = '0';
    // Above the message bar, which holds the clue and brings up the next table.
    const full = strategy.offsetHeight;
    const bar = $('status').getBoundingClientRect().top - strategy.offsetParent.getBoundingClientRect().top - 4;
    const shrink = Math.min(width / 352, bar / full, Math.max(scale, 1));
    strategy.style.top = `${bar - (full * (1 + shrink)) / 2}px`;
    strategy.style.transform = `scale(${shrink})`;
  }
}

// ----------------------------------------------------------------- controls

const act = (action) => () => {
  action();
  render();
};

function placeBet() {
  if (betSlider.disabled) return;
  game.placeBet(chosen);
  render();
}

for (const id of ['split', 'double', 'hit', 'stand']) $(id).addEventListener('click', act(() => game[id]()));
$('status').addEventListener('click', act(() => game.askHint()));
$('yes').addEventListener('click', act(() => game.answerInsurance(true)));
$('no').addEventListener('click', act(() => game.answerInsurance(false)));
$('ok').addEventListener('click', act(() => (game.shuffleNotice !== null ? game.closeShuffle() : game.closePayoff())));
$('close-strategy').addEventListener('click', act(() => { game.table = null; }));
$('place').addEventListener('click', placeBet);

// Like the original's scale: the bet is placed when the slider is let go.
let sliding = false;
betSlider.addEventListener('pointerdown', () => { sliding = true; });
betSlider.addEventListener('pointercancel', () => { sliding = false; });
betSlider.addEventListener('input', () => {
  chosen = Number(betSlider.value);
  $('place').textContent = `${words().bet} $${formatG(chosen)}`;
});
betSlider.addEventListener('pointerup', () => {
  if (!sliding) return;
  sliding = false;
  chosen = Number(betSlider.value);
  placeBet();
});

autoSlider.max = String(AUTOPLAY_MAX);
autoSlider.addEventListener('input', act(() => game.setAutoplay(Number(autoSlider.value))));

$('help').addEventListener('click', () => helpDialog.showModal());
$('why').addEventListener('click', () => {
  helpDialog.showModal();
  document.querySelector(`[data-lang="${language}"] .insurance-rule`).scrollIntoView({ block: 'center' });
});
$('new').addEventListener('click', () => {
  if (game.played && !window.confirm(words().confirm)) return;
  newGame();
});

const KEYS = { s: 'stand', h: 'hit', d: 'double', p: 'split', c: 'status', y: 'yes', n: 'no' };

document.addEventListener('keydown', (event) => {
  if (helpDialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
  const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[event.key];
  if (step && document.activeElement !== autoSlider && !betSlider.disabled) {
    event.preventDefault();
    chosen = Math.max(1, Math.min(chosen + step, game.scale.max));
    render();
    return;
  }
  const id = KEYS[event.key.toLowerCase()];
  if (id && !event.repeat) {
    const button = $(id);
    if (!button.disabled && !button.closest('[hidden]')) button.click();
    return;
  }
  if (event.key === 'Enter' && (document.activeElement === betSlider || document.activeElement === document.body)) {
    event.preventDefault();
    const next = advised();
    if (next) $(next).click();
  }
});

$('language').addEventListener('click', () => {
  language = language === 'it' ? 'en' : 'it';
  stored('xblackjack.language', language);
  showLanguage();
  render();
});

window.addEventListener('resize', layout);
showLanguage();
newGame();
