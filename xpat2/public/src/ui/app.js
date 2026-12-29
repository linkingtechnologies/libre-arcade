// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The browser interface: draws the table and turns taps, drags and keys into
// engine commands.

import * as K from '../engine/costanti.js';
import { Partita } from '../engine/partita.js';
import { VARIANTI, regolaPerNome } from '../engine/varianti.js';
import { TEXT, RULES, PARAM_LABELS } from './i18n.js';
import { layout } from './layout.js';

const $ = (id) => document.getElementById(id);
const board = $('board');
const SUITS = ['♣', '♠', '♥', '♦'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const DECKS = new URL('../../assets/decks/', import.meta.url);
const DECK_CHOICES = ['auto', 'letele', 'woodcut', 'large'];
const STORE = 'xpat2.';

// Storage may be missing or full (private windows): the game works without it.
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(STORE + key));
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(STORE + key, JSON.stringify(value));
  } catch { /* nothing to do */ }
}

const prefs = { lang: navigator.language?.startsWith('it') ? 'it' : 'en', deck: 'auto', oneTap: false, ...read('prefs') };
if (!TEXT[prefs.lang]) prefs.lang = 'en';
if (!DECK_CHOICES.includes(prefs.deck)) prefs.deck = 'auto';

let game;
let view; // last layout
let selected = null; // card index
let marks = []; // hinted {card} or {pile}
let hintNumber = 0;
let message = '';

const t = (key) => TEXT[prefs.lang][key];
const title = (rules) => rules.titolo ?? rules.nome;

// --- games ------------------------------------------------------------------

function start(name, options) {
  game = new Partita(name, options);
  clearSelection();
  save();
  draw();
}

function open(name) {
  const data = read(`save.${name}`);
  if (data) {
    try {
      game = Partita.carica(data);
      clearSelection();
      save();
      draw();
      return;
    } catch {
      message = t('lost');
    }
  }
  start(name);
}

function save() {
  write(`save.${game.regole.nome}`, game.salva());
  write('last', game.regole.nome);
}

function clearSelection() {
  selected = null;
  marks = [];
  hintNumber = 0;
}

// Runs a command; `failure` is shown when it could not be done.
function act(command, failure = '') {
  message = '';
  const done = command();
  if (done === false || done === 0) message = failure;
  clearSelection();
  save();
  draw();
}

const canDeal = () => {
  const r = game.regole;
  if (r.variant & K.NODEAL) return false;
  const counter = r.contatori.indexOf(K.CONTA_GIRI);
  if (game.vuoto(game.tallone) && r.variant & K.DECK_SOURCE && counter >= 0) {
    return game.contatori[counter] !== r.param[counter] && !game.vuoto(game.scarti);
  }
  return game.possoDistribuire();
};

const deal = () => act(() => canDeal() && game.distribuisciCarte(), t('noDeal'));

function hint() {
  const list = game.suggerimenti();
  selected = null;
  if (!list.length) {
    marks = [];
    message = canDeal() ? '' : t('noHint');
    if (canDeal()) marks = [{ pile: game.tallone }, { deal: true }];
  } else {
    const { src, dst } = list[hintNumber++ % list.length];
    marks = [{ card: src }, game.vuoto(dst) ? { pile: dst } : { card: game.ultimaCarta(dst) }];
    message = '';
  }
  draw();
}

// --- drawing ------------------------------------------------------------------

function cardFace(card, compact) {
  const el = document.createElement('div');
  el.className = 'card';
  if (card === null) {
    el.classList.add('back');
    return el;
  }
  const joker = card >= K.JOLLY;
  const suit = joker ? null : K.seme(card);
  const rank = joker ? '★' : RANKS[K.valore(card)];
  if (compact || prefs.deck === 'large') {
    el.classList.add('large');
    if (suit >= 2) el.classList.add('red');
    const head = document.createElement('b');
    head.textContent = rank + (joker ? '' : SUITS[suit]);
    const pip = document.createElement('i');
    pip.textContent = joker ? '★' : SUITS[suit];
    el.append(head, pip);
    return el;
  }
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  const letter = joker ? '' : 'CSHD'[suit];
  let file;
  if (prefs.deck === 'woodcut') file = joker ? `woodcut/joker-${1 + (card % 2)}.svg` : `woodcut/${rank}${letter}.svg`;
  else file = joker ? `letele/J-${1 + (card % 2)}.svg` : `letele/${letter}-${rank}.svg`;
  img.src = new URL(file, DECKS).href;
  el.append(img);
  return el;
}

const cardName = (card) => (card >= K.JOLLY ? 'Joker' : RANKS[K.valore(card)] + SUITS[K.seme(card)]);

// What an empty stack is waiting for.
function emptyLabel(p) {
  const r = game.regole;
  if (p === game.tallone) return canDeal() ? '↻' : '';
  if (p >= r.numstacks) return '';
  if (r.nome === 'Monte Carlo' || r.nome === "Idiot's Delight") return '';
  const suit = SUITS[p % 4];
  if (r.nome === 'Royal Cotillion') return (p < 4 ? 'A' : '2') + suit;
  if (r.nome === 'Canfield' || r.nome === 'modCanfield') return RANKS[game.valoreBase] + suit;
  if (r.nome === 'Calculation') return 'A234'[p];
  if (r.nome === 'Spider') return suit;
  return `A${suit}`;
}

function place(el, x, y, w, h) {
  el.style.transform = `translate(${x}px, ${y}px)`;
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
}

function draw() {
  view = layout(game, board.clientWidth, board.clientHeight, prefs.deck === 'large' ? true : undefined);
  const { cw, ch, compact, turned, piles, cards } = view;
  board.classList.toggle('turned', turned);
  board.style.setProperty('--cw', `${cw}px`);
  const targets = [];
  if (selectionMovable()) {
    for (let d = 0; d < game.numMazzetti; d++) {
      if (d !== game.mazzettoDi(selected) && game.mossaValida(selected, d)) targets.push(d);
    }
  }
  const hinted = (kind, value) => marks.some((m) => m[kind] === value);
  const nodes = [];

  piles.forEach((area, p) => {
    if (!area) return;
    const slot = document.createElement('div');
    slot.className = 'pile';
    slot.dataset.pile = p;
    slot.textContent = game.vuoto(p) ? emptyLabel(p) : '';
    if (targets.includes(p) && game.vuoto(p)) slot.classList.add('target');
    if (hinted('pile', p)) slot.classList.add('hint');
    place(slot, area.x, area.y, cw, ch);
    nodes.push(slot);

    const last = game.ultimaCarta(p);
    for (let c = game.primaCarta(p); c <= last; c++) {
      const pos = cards[c];
      if (!pos) continue;
      const shown = game.visibili[c] ? game.carte[c] : null;
      const el = cardFace(shown, compact);
      el.dataset.card = c;
      el.dataset.pile = p;
      if (shown !== null) el.title = cardName(shown);
      if (selected !== null && c >= selected && p === game.mazzettoDi(selected)) el.classList.add('selected');
      if (targets.includes(p) && c === last) el.classList.add('target');
      if (hinted('card', c)) el.classList.add('hint');
      place(el, pos.x, pos.y, cw, ch);
      nodes.push(el);
    }
    // How many cards a squared-up pile holds, and what Calculation wants next.
    if (game.tipi[p] !== K.COLONNA && game.quante(p) > 1) {
      nodes.push(badge(game.quante(p), area.x, area.y, cw, ch));
    }
    if (game.regole.nome === 'Calculation' && p < game.regole.numstacks && game.quante(p) < 13 && !game.vuoto(p)) {
      const next = RANKS[((p + 1) * (game.quante(p) + 1) - 1) % 13];
      nodes.push(badge(`→${next}`, area.x, area.y - ch + Math.min(ch, 18), cw, ch, 'next'));
    }
  });
  board.replaceChildren(...nodes);
  drawBar();
}

function badge(text, x, y, w, h, extra = '') {
  const el = document.createElement('span');
  el.className = `badge ${extra}`;
  el.textContent = text;
  el.style.transform = `translate(${x}px, ${y + h - 16}px)`;
  el.style.width = `${w}px`;
  return el;
}

function drawBar() {
  const r = game.regole;
  $('name').textContent = title(r);
  const parts = [`${t('dealShort')} ${game.seed}`, `${t('moves')} ${game.numeroMosse}`];
  const score = game.punteggio();
  if (score !== null) parts.push(`${t('score')} ${score}${r.maxscore ? `/${r.maxscore}` : ''}`);
  if (!game.vuoto(game.tallone)) parts.push(`${t('stock')} ${game.quante(game.tallone)}`);
  const labels = { [K.CONTA_GIRI]: 'redeals', [K.CONTA_RIMESCOLI]: 'shuffles', [K.CONTA_ROTAZIONI]: 'rotations' };
  r.contatori.forEach((kind, i) => {
    if (kind && r.param[i] < 100) parts.push(`${t(labels[kind])} ${r.param[i] - game.contatori[i]}`);
  });
  if (game.penalita) parts.push(`${t('penalties')} ${game.penalita}`);
  $('stats').textContent = parts.join(' · ');
  $('message').textContent = message;
  $('won').hidden = !game.finita;

  $('undo').disabled = !game.puntatore && !game.memorizzate;
  $('redo').disabled = game.puntatore === game.memorizzate;
  $('deal').hidden = Boolean(r.variant & K.NODEAL);
  $('deal').disabled = !canDeal();
  $('deal').classList.toggle('hint', marks.some((m) => m.deal));
  $('deal').querySelector('span').textContent = t(r.nome === 'Blue Moon' || r.nome === 'Midnight Oil' ? 'reshuffle' : 'deal');
  $('collect').hidden = !(r.moveBits & K.ST_MASK);
  const rotates = r.contatori.includes(K.CONTA_ROTAZIONI);
  const canRotate = rotates && selected !== null && game.rotazioniRimaste() > 0
    && game.tipi[game.mazzettoDi(selected)] === K.COLONNA;
  for (const id of ['rotateUp', 'rotateDown']) {
    $(id).hidden = !rotates;
    $(id).disabled = !canRotate;
  }
}

// --- pointer ------------------------------------------------------------------

let press = null;

const movable = (p, c) => game.sequenzaMassima(p, c) === c;
// Rotating works around any face-up card of a column, movable or not.
const pivot = (p, c) => game.tipi[p] === K.COLONNA && game.visibili[c] && game.rotazioniRimaste() > 0;
const selectionMovable = () => selected !== null && movable(game.mazzettoDi(selected), selected);

function tap(p, c) {
  message = '';
  marks = [];
  const covered = !(game.regole.variant & K.DECK_VISIBLE);
  if (p === game.tallone && covered) {
    deal();
    return;
  }
  if (selected !== null) {
    if (c === selected) {
      const from = selected;
      act(() => movable(p, from) && game.mossaAutomatica(from), t('noMove'));
      return;
    }
    if (selectionMovable() && p !== game.mazzettoDi(selected) && game.mossaValida(selected, p)) {
      const from = selected;
      act(() => game.muovi(from, p));
      return;
    }
  }
  selected = null;
  if (c !== null && (movable(p, c) || pivot(p, c))) {
    if (prefs.oneTap && movable(p, c)) {
      act(() => game.mossaAutomatica(c), t('noMove'));
      return;
    }
    selected = c;
  }
  draw();
}

// The pile under a point: the nearest area containing it.
function pileAt(x, y) {
  const box = board.getBoundingClientRect();
  const px = x - box.left;
  const py = y - box.top;
  return view.piles.findIndex((a) => a && px >= a.x - 3 && px <= a.x + a.w + 3 && py >= a.y - 3 && py <= a.y + a.h + 3);
}

board.addEventListener('pointerdown', (event) => {
  const el = event.target.closest('[data-pile]');
  if (!el || event.button !== 0) return;
  event.preventDefault();
  const p = Number(el.dataset.pile);
  const c = el.dataset.card === undefined ? null : Number(el.dataset.card);
  press = { p, c, x: event.clientX, y: event.clientY, id: event.pointerId, dragging: null };
});

window.addEventListener('pointermove', (event) => {
  if (!press || event.pointerId !== press.id) return;
  const dx = event.clientX - press.x;
  const dy = event.clientY - press.y;
  if (!press.dragging) {
    if (Math.hypot(dx, dy) < 8 || press.c === null || !movable(press.p, press.c)) return;
    selected = press.c;
    marks = [];
    draw();
    press.dragging = [...board.querySelectorAll('.card.selected')];
    for (const el of press.dragging) el.dataset.base = el.style.transform;
  }
  for (const el of press.dragging) {
    el.classList.add('dragging');
    el.style.transform = `${el.dataset.base} translate(${dx}px, ${dy}px)`;
  }
});

window.addEventListener('pointerup', (event) => {
  if (!press || event.pointerId !== press.id) return;
  const { p, c, dragging } = press;
  press = null;
  if (!dragging) {
    tap(p, c);
    return;
  }
  const to = pileAt(event.clientX, event.clientY);
  const from = selected;
  if (to >= 0 && to !== p && game.mossaValida(from, to)) {
    act(() => game.muovi(from, to));
  } else {
    clearSelection();
    draw();
  }
});

window.addEventListener('pointercancel', () => {
  press = null;
  clearSelection();
  draw();
});

// Right click: let the game choose, as the left click of the original does.
board.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  const el = event.target.closest('[data-card]');
  if (!el) return;
  const c = Number(el.dataset.card);
  if (movable(Number(el.dataset.pile), c)) act(() => game.mossaAutomatica(c), t('noMove'));
});

// --- dialogs ------------------------------------------------------------------

function element(tag, text, attributes = {}) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  return el;
}

function button(text, onClick, className = '') {
  const el = element('button', text, { type: 'button' });
  el.className = className;
  el.addEventListener('click', onClick);
  return el;
}

function showDialog(heading, ...content) {
  const dialog = $('dialog');
  dialog.replaceChildren(element('h2', heading), ...content, button(t('close'), () => dialog.close(), 'close'));
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function showGames() {
  const list = element('div', '', { class: 'games' });
  for (const rules of VARIANTI) {
    const choose = button(title(rules), () => {
      $('dialog').close();
      message = '';
      open(rules.nome);
    });
    if (rules.nome === game.regole.nome) choose.setAttribute('aria-current', 'true');
    list.append(choose);
  }
  showDialog(t('games'), list);
}

function showRules() {
  const paragraphs = [RULES[game.regole.nome][prefs.lang], view.turned ? t('turned') : '', t('help')];
  const credits = element('p', t('creditsText'));
  credits.append(' ', element('a', t('creditsLink'), { href: 'CREDITS.md' }));
  showDialog(`${t('rules')}: ${title(game.regole)}`, ...paragraphs.filter(Boolean).map((text) => element('p', text)),
    element('h3', t('credits')), credits);
}

function labelled(text, control) {
  const label = element('label', text);
  label.append(control);
  return label;
}

function select(options, value, onChange) {
  const el = element('select');
  for (const [key, text] of options) el.append(element('option', text, { value: key }));
  el.value = value;
  el.addEventListener('change', () => onChange(el.value));
  return el;
}

// The values the current game lets the player change, with sensible limits.
const ADJUSTABLE = [
  ['decks', K.CUSTOM_DECKS, 'numdecks', 1, 4], ['slots', K.CUSTOM_SLOTS, 'numslots', 1, 30],
  ['faceup', K.CUSTOM_FACEUP, 'faceup', 0, 12], ['facedown', K.CUSTOM_FACEDOWN, 'facedown', 0, 10],
  ['jokers', K.CUSTOM_JOKERS, 'numjokers', 0, 8], ['tmps', K.CUSTOM_TMPS, 'numtmps', 0, 12],
  ['param0', K.CUSTOM_PARAM0, 0, 0, 2], ['param1', K.CUSTOM_PARAM1, 1, 0, 99],
  ['param2', K.CUSTOM_PARAM2, 2, 1, 13], ['param3', K.CUSTOM_PARAM3, 3, 0, 99],
];

function rulesForm() {
  const r = game.regole;
  const inputs = [];
  const form = element('form');
  for (const [key, bit, field, min, max] of ADJUSTABLE) {
    if (!(r.customizable & bit)) continue;
    const label = key.startsWith('param') ? PARAM_LABELS[r.nome]?.[key] : key;
    if (!label) continue;
    const base = regolaPerNome(r.nome);
    const standard = typeof field === 'number' ? base.param[field] : base[field];
    const current = r.personalizzate[key] ?? standard;
    let input;
    let read;
    if (label === 'spider0') {
      input = select([[0, t('spiderNever')], [1, t('spiderSuit')], [2, t('spiderAny')]], current, () => {});
      read = () => Number(input.value);
    } else if (key === 'param0') {
      input = element('input', '', { type: 'checkbox' });
      input.checked = current === 1;
      read = () => Number(input.checked);
    } else {
      input = element('input', '', { type: 'number', min, max, value: current, inputmode: 'numeric' });
      read = () => {
        const v = Math.trunc(Number(input.value));
        return input.value !== '' && v >= min && v <= max ? v : standard;
      };
    }
    inputs.push([key, read, standard]);
    form.append(labelled(t(label), input));
  }
  if (!inputs.length) return null;
  const apply = () => {
    const options = {};
    for (const [key, read, standard] of inputs) {
      const v = read();
      if (v !== standard) options[key] = v;
    }
    try {
      start(r.nome, options);
      $('dialog').close();
    } catch {
      form.querySelector('output').textContent = t('badRules');
    }
  };
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    apply();
  });
  form.append(element('output'), element('button', t('apply'), { type: 'submit' }), button(t('standard'), () => {
    start(r.nome);
    $('dialog').close();
  }));
  return form;
}

function showSettings() {
  const close = () => $('dialog').close();
  const deck = select(DECK_CHOICES.map((d) => [d, t({ auto: 'deckAuto', letele: 'deckClassic', woodcut: 'deckWoodcut', large: 'deckLarge' }[d])]), prefs.deck, (v) => {
    prefs.deck = v;
    write('prefs', prefs);
    draw();
  });
  const oneTap = element('input', '', { type: 'checkbox' });
  oneTap.checked = prefs.oneTap;
  oneTap.addEventListener('change', () => {
    prefs.oneTap = oneTap.checked;
    write('prefs', prefs);
  });

  const number = element('input', '', { type: 'number', min: 0, max: 999999999, value: game.seed, inputmode: 'numeric' });
  const play = button(t('play'), () => {
    const seed = Math.trunc(Number(number.value));
    if (number.value === '' || !(seed >= 0 && seed <= 999999999)) return;
    start(game.regole.nome, { ...game.regole.personalizzate, seed });
    close();
  });

  const extra = element('div', '', { class: 'row' });
  extra.append(
    button(t('auto'), () => { close(); act(() => game.muoviDaSolo(), t('noHint')); }),
    button(t('mark'), () => { close(); game.mettiSegnalibro(); message = t('marked'); save(); draw(); }),
    button(t('goMark'), () => { close(); act(() => { game.tornaAlSegnalibro(); }); }),
  );

  const content = [
    extra, labelled(t('number'), number), play,
    labelled(t('deck'), deck), labelled(t('oneTap'), oneTap),
  ];
  const form = rulesForm();
  if (form) content.push(element('h3', t('custom')), form);
  showDialog(t('settings'), ...content);
}

// --- start --------------------------------------------------------------------

function translate() {
  document.documentElement.lang = prefs.lang;
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = t(el.dataset.text);
  // The button names the language it switches to.
  const other = prefs.lang === 'it' ? 'en' : 'it';
  $('language').textContent = other.toUpperCase();
  $('language').lang = other;
  $('language').setAttribute('aria-label', other === 'it' ? 'Italiano' : 'English');
}

const COMMANDS = {
  games: showGames,
  rules: showRules,
  settings: showSettings,
  language: () => {
    prefs.lang = prefs.lang === 'it' ? 'en' : 'it';
    write('prefs', prefs);
    message = '';
    translate();
    draw();
  },
  new: () => {
    message = '';
    start(game.regole.nome, { ...game.regole.personalizzate });
  },
  restart: () => act(() => { game.ricomincia(); }),
  undo: () => act(() => game.annulla()),
  redo: () => act(() => game.ripeti()),
  hint,
  deal,
  collect: () => act(() => game.portaTuttoInBase(), t('noMove')),
  rotateUp: () => { const c = selected; if (c !== null) act(() => game.ruotaColonna(c, true)); },
  rotateDown: () => { const c = selected; if (c !== null) act(() => game.ruotaColonna(c, false)); },
};

for (const [id, command] of Object.entries(COMMANDS)) $(id).addEventListener('click', command);
$('wonNew').addEventListener('click', COMMANDS.new);

const KEYS = { u: 'undo', r: 'redo', d: 'deal', n: 'new', b: 'restart', h: 'hint', '?': 'hint', '+': 'hint', o: 'collect', O: 'collect' };
window.addEventListener('keydown', (event) => {
  if ($('dialog').open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === 'Escape') {
    clearSelection();
    draw();
    return;
  }
  const id = KEYS[event.key];
  if (id && !$(id).hidden && !$(id).disabled) {
    event.preventDefault();
    COMMANDS[id]();
  }
});

new ResizeObserver(() => { if (game) draw(); }).observe(board);
translate();
const last = read('last');
open(regolaPerNome(last) ? last : 'Klondike');
