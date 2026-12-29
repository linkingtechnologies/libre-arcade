// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The page around the engine: stones, mouse, fingers, keys, records.

import { armName, ARMS, SUIT_NAMES, symbolDefs } from './arms.js';
import { createGame, ENTER_NAME, LEFT, PLACE, RIGHT, SELECT, suit } from './engine.js';
import { glibcRand } from './glibc-random.js';
import { emptyTable, insert, NAME_LENGTH, parse, place, PLACES } from './highscore.js';
import { LANGUAGES, TEXT } from './i18n.js';
import { ctime, seedFromText } from './seed.js';

const $ = (selector) => document.querySelector(selector);
const stage = $('#stage');
const board = $('#board');

function stored(key, value) {
  try {
    if (value !== undefined) window.localStorage.setItem(`kwappen.${key}`, value);
    return window.localStorage.getItem(`kwappen.${key}`);
  } catch {
    return value ?? null;
  }
}

const saved = stored('language');
let language = LANGUAGES.includes(saved) ? saved : /^it\b/i.test(window.navigator.language) ? 'it' : 'en';
const text = () => TEXT[language];
let table = parse(stored('records'));
let playerName = stored('name') ?? 'Noname';
let recordSeconds = 0;
let frozen = false; // the finished game stays on screen under its message
let cursor = null; // [column, row], only once the keyboard is used
let shownRows = 0;
let elapsed = 0;

// set_random(): the seed comes from the text of the date, once.
const rand = glibcRand(seedFromText(ctime(new Date())));
// The original wrote its options only on "Save options", then read another
// file; here they are read back.
const game = createGame({
  rand,
  autoShrinkDelay: stored('delay') !== '0',
  testHighscore: (seconds) => place(table, seconds),
  onEvent,
});

const stone = (value, extra = '') => `<svg class="stone ${extra}" viewBox="0 0 72 54"><use href="#stone-${value}"/></svg>`;
const stoneName = (value) => `${armName(value, language)}, ${SUIT_NAMES[language][suit(value)]}`;

function render() {
  if (frozen) return;
  const s = game.state;
  const heights = [0, 1, 2, 3].map((c) => game.height(c));
  const tallest = Math.max(...heights);
  const picked = s.status === PLACE ? [s.stein2old, s.stein1old] : null;
  const rows = Math.max(11, tallest, picked ? picked[1] + 1 : 0);
  if (rows !== shownRows) {
    shownRows = rows;
    fit();
  }
  const moved = s.status === 4 ? [s.ownCol, s.ownRow] : null;
  const added = s.status === 4 || s.status === 5 ? [s.compCol, s.compRow] : null;
  const is = (at, c, r) => at !== null && at[0] === c && at[1] === r;
  let html = '';
  for (let r = rows - 1; r >= 0; r--) {
    html += '<div class="row" role="row">';
    for (let c = 0; c < 4; c++) {
      const value = game.turm(r, c);
      // a stone above a gap is not drawn, but it can be picked, as before
      const seen = value > 0 && (r < heights[c] || is(picked, c, r));
      const look = is(picked, c, r) || is(moved, c, r) ? 'moved' : is(added, c, r) ? 'computer' : '';
      const label = `${text().cell(c + 1, r + 1)}: ${seen ? stoneName(value) : text().empty}`;
      html += `<div class="cell${is(cursor, c, r) ? ' cursor' : ''}" role="gridcell" data-column="${c}" data-row="${r}" aria-label="${label}">`
        + `${seen ? stone(value, look) : ''}</div>`;
    }
    const three = r <= tallest && game.threeLight(r);
    html += `<div class="mark${three ? ' on' : ''}"${three ? ` title="${text().three}"` : ''}>${three ? '3' : ''}</div></div>`;
  }
  board.innerHTML = html;

  for (const [c, arrow] of [...$('#arrows').children].entries()) arrow.classList.toggle('on', c === s.spalte1);
  const incoming = $('#incoming svg');
  incoming.style.visibility = s.stein1 > 0 ? 'visible' : 'hidden';
  if (s.stein1 > 0) {
    incoming.querySelector('use').setAttribute('href', `#stone-${s.stein1}`);
    incoming.setAttribute('aria-label', text().incoming(stoneName(s.stein1)));
  }
  $('#target').textContent = text().target(s.spalte1 + 1);
  $('#time').textContent = `${text().time}: ${Math.trunc(s.seconds / 2)}`;
  $('#message').textContent = s.status === SELECT ? text().select : s.status === PLACE ? text().place : '';
  const swap = $('#swap');
  swap.disabled = !s.swapEnabled;
  swap.textContent = s.swapEnabled ? text().swap : text().swapped;
  stage.dataset.background = String(s.background);
  stage.classList.toggle('waiting', s.status >= 4 && s.status <= 6);
}

/** Runs something on the engine and draws the result. */
function act(change) {
  change();
  render();
}

function fit() {
  const box = stage.getBoundingClientRect();
  const wide = box.width > box.height * 0.95;
  stage.classList.toggle('wide', wide);
  const side = $('#side').getBoundingClientRect();
  const width = box.width - (wide ? side.width + 24 : 0) - 8;
  const height = box.height - (wide ? 0 : side.height + 6) - 8;
  const chrome = 22 + 36; // arrows and buttons
  const w = Math.min((width - 18 - 4 * 4) / 4, ((height - chrome) / (shownRows || 11)) * (79 / 59), 99);
  $('#board-wrap').style.setProperty('--w', `${Math.floor(w * 10) / 10}px`);
}

/* the messages of the original */
function onEvent(event) {
  if (event.type === 'record') {
    recordSeconds = event.seconds;
    render();
    $('#name-title').textContent = text().record(event.position + 1);
    $('#name-time').textContent = text().wonText(event.seconds);
    $('#name').value = playerName;
    $('#name-dialog').showModal();
    return;
  }
  // shown before the next columns are dealt, and they wait behind it
  render();
  frozen = true;
  $('#end-title').textContent = event.type === 'lost' ? text().gameOver : text().won;
  $('#end-text').textContent = event.type === 'lost' ? text().lose : text().wonText(event.seconds);
  $('#end-dialog').showModal();
}

$('#end-dialog').addEventListener('close', () => {
  frozen = false;
  elapsed = 0;
  render();
});
$('#name-dialog').addEventListener('cancel', (event) => event.preventDefault());
$('#name-dialog').addEventListener('close', () => {
  if (game.state.status !== ENTER_NAME) return;
  playerName = $('#name').value.slice(0, NAME_LENGTH);
  table = insert(table, recordSeconds, playerName);
  stored('records', JSON.stringify(table));
  stored('name', playerName);
  elapsed = 0;
  act(() => game.nextGame());
});

/* the QTimer: every 500 ms, also catching up after a hidden tab */
let last = performance.now();
window.setInterval(() => {
  const now = performance.now();
  elapsed += now - last;
  last = now;
  let ticked = false;
  while (elapsed >= 500) {
    elapsed -= 500;
    if (frozen || !game.state.timerActive) continue;
    const before = game.state.status;
    game.tick();
    ticked = true;
    // only one step of a move per tick is worth drawing
    if (game.state.status !== before) break;
  }
  if (ticked) render();
}, 100);

/* mouse and fingers */
function onCell(event, button) {
  const cell = event.target.closest('.cell');
  if (!cell) return;
  cursor = null;
  act(() => game.click(Number(cell.dataset.column), Number(cell.dataset.row), button));
}
board.addEventListener('click', (event) => onCell(event, LEFT));
board.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (game.state.status === PLACE) onCell(event, RIGHT);
});

/* commands */
function newGame() {
  elapsed = 0;
  act(() => {
    game.newGame();
    game.paint();
  });
}

function showRecords() {
  const list = $('#table');
  list.textContent = '';
  for (let i = 0; i < PLACES; i++) {
    const item = document.createElement('li');
    const entry = table[i];
    item.textContent = entry ? `${String(entry.seconds).padStart(5)} : ${entry.name}` : '------------------';
    list.append(item);
  }
  $('#records-dialog').showModal();
}

const background = (number) => act(() => game.setBackground(number));
const swapStone = () => act(() => game.swapStone());

function command(id, run) {
  $(id).addEventListener('click', (event) => {
    for (const menu of document.querySelectorAll('.menu')) menu.open = false;
    event.currentTarget.blur();
    run();
  });
}
command('#new', newGame);
command('#records', showRecords);
command('#clear', () => {
  $('#clear-dialog').returnValue = 'no';
  $('#clear-dialog').showModal();
});
$('#clear-dialog').addEventListener('close', () => {
  if ($('#clear-dialog').returnValue !== 'yes') return;
  table = emptyTable();
  stored('records', JSON.stringify(table));
});
command('#delay', () => {
  game.toggleAutoShrink();
  words();
});
command('#save', () => {
  stored('delay', game.state.autoShrinkDelay ? '1' : '0');
  $('#message').textContent = text().saved;
});
command('#heraldry', () => $('#heraldry-dialog').showModal());
command('#background-1', () => background(1));
command('#background-2', () => background(2));
command('#swap', swapStone);
command('#help', () => $('#help-dialog').showModal());
command('#language', () => {
  language = language === 'it' ? 'en' : 'it';
  stored('language', language);
  words();
});

for (const menu of document.querySelectorAll('.menu')) {
  menu.addEventListener('toggle', () => {
    if (!menu.open) return;
    for (const other of document.querySelectorAll('.menu')) if (other !== menu) other.open = false;
  });
}
document.addEventListener('pointerdown', (event) => {
  for (const menu of document.querySelectorAll('.menu')) if (!menu.contains(event.target)) menu.open = false;
});

/* keyboard: the keys of the original, plus a cursor on the stones */
const MOVES = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

window.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) return;
  const onButton = event.target instanceof Element && event.target.closest('button, a, summary');
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (MOVES[key]) {
    const [dc, dr] = MOVES[key];
    cursor = cursor
      ? [Math.min(3, Math.max(0, cursor[0] + dc)), Math.min(shownRows - 1, Math.max(0, cursor[1] + dr))]
      : [0, Math.max(0, game.height(0) - 1)];
    board.focus();
    render();
  } else if ((key === 'Enter' || key === ' ') && onButton) return;
  else if (key === 'Enter') {
    if (cursor) act(() => game.click(cursor[0], cursor[1], LEFT));
  } else if (key === 'Escape') {
    if (game.state.status === PLACE) act(() => game.click(0, 0, RIGHT));
  } else if (key >= '1' && key <= '4') act(() => game.key(Number(key) - 1));
  else if (key === ' ') swapStone();
  else if (key === 'n') newGame();
  else if (key === 'h') showRecords();
  else if (key === 'F1') background(1);
  else if (key === 'F2') background(2);
  else return;
  event.preventDefault();
});

/* the page */
function words() {
  const t = text();
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-text]')) element.textContent = t[element.dataset.text];
  $('#delay').setAttribute('aria-checked', String(game.state.autoShrinkDelay));
  for (const [c, button] of [...$('#rotate').children].entries()) button.setAttribute('aria-label', t.rotate(c + 1));
  const list = $('#arms');
  list.innerHTML = ARMS.map((_, i) => `<li>${stone(i + 1)}<span>${armName(i + 1, language)}</span></li>`).join('');
  render();
  fit();
}

$('#defs').innerHTML = symbolDefs();
for (let c = 0; c < 4; c++) {
  $('#arrows').append(document.createElement('span'));
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = `⇅ ${c + 1}`;
  button.addEventListener('click', () => {
    button.blur();
    act(() => game.rotate(c));
  });
  $('#rotate').append(button);
}
game.paint();
words();
new ResizeObserver(fit).observe(stage);
new ResizeObserver(fit).observe($('#side'));
