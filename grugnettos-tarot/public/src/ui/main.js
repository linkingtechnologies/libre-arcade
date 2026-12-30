// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Draws the table and turns clicks into moves.

import { isKing, isOudler, isTrump, rankOf, suitOf } from '../core/cards.js';
import { seededRandom } from '../core/random.js';
import { cardBack, cardFace, SYMBOL, usePictures } from './cards.js';
import { h } from './dom.js';
import { TEXT } from './i18n.js';
import { CARD_RATIO, forDisplay, handLayout, handPosition } from './layout.js';
import { PICTURE_RATIO } from './pictures.js';
import { Match, PERSON } from './session.js';
import { DECKS, setupPanel } from './setup.js';

const STORE = 'grugnettos-tarot';
const FRENCH = { 11: 'V', 12: 'C', 13: 'D', 14: 'R' };
const query = new URLSearchParams(location.search);
// ?seed=7 repeats the deals, ?fast removes the pauses.
const random = query.has('seed') ? seededRandom(Number(query.get('seed'))) : undefined;
const pause = query.has('fast') ? { turn: 20, trick: 40 } : { turn: 700, trick: 1500 };
const mouse = window.matchMedia('(pointer: fine)');

const table$ = document.getElementById('table');
const setup$ = document.getElementById('setup');
const score$ = document.getElementById('score');
const help$ = document.getElementById('help');

function stored() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) ?? {};
  } catch {
    return {};
  }
}

// The language chosen here, else the one of the arcade page, else the browser's.
let chosen = stored().lang;
let lang = chosen ?? arcadeLang() ?? (navigator.language?.startsWith('it') ? 'it' : 'en');
// ?cards=drawn or ?cards=cardpics chooses the deck shown on the start screen.
const asked = query.get('cards') ?? stored().cards;
let deck = DECKS.includes(asked) ? asked : DECKS[0];
let inSetup = true;
let started = false;
let match = new Match({ random, ...(query.has('seed') ? {} : stored().match) });
let table = match.newDeal();
let picked = new Set();
let peek = false;
let timer = null;

function arcadeLang() {
  try {
    const value = localStorage.getItem('libre-arcade-lang');
    return value === 'it' || value === 'en' ? value : null;
  } catch {
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ lang: chosen, cards: deck, match: match.save() }));
  } catch {
    // Playing without storage only loses the totals.
  }
}

function nextDeal() {
  table = match.newDeal();
  picked = new Set();
  peek = false;
  update();
}

function update() {
  // As soon as the deal is counted, even while its last trick is still on the table.
  if (table.recorded) save();
  render();
  clearTimeout(timer);
  if (inSetup) return; // nobody moves while the start screen is up
  const current = table;
  if (current.computerToMove) {
    timer = setTimeout(async () => {
      await current.computerTurn();
      if (current === table) update();
    }, pause.turn);
  } else if (current.stage === 'trick') {
    timer = setTimeout(collect, pause.trick);
  }
}

function openSetup() {
  inSetup = true;
  update();
}

function play() {
  inSetup = false;
  started = true;
  update();
}

function newMatch() {
  if (!window.confirm(TEXT[lang].confirmNew)) return;
  match = new Match({ random, level: match.level });
  started = false;
  nextDeal();
  save();
}

function chooseLevel(level) {
  const current = table;
  table = match.setLevel(level, table);
  if (table !== current) {
    picked = new Set();
    peek = false;
  }
  save();
}

function showSetup(text) {
  setup$.replaceChildren(setupPanel({
    text,
    level: match.level,
    deck,
    started,
    onLevel: chooseLevel,
    onDeck: (value) => {
      deck = value;
      save();
    },
    onPlay: play,
    onNew: match.totals.some(Boolean) ? newMatch : null,
  }));
}

function collect() {
  if (table.stage !== 'trick') return;
  table.acknowledge();
  update();
}

// A missed slam is dear, and its button sits next to the one that only goes on.
const sureOfSlam = () => window.confirm(TEXT[lang].confirmSlam);

function announceSlam() {
  if (!sureOfSlam()) return;
  table.announceSlam();
  update();
}

function discardAndSlam() {
  if (!sureOfSlam()) return;
  table.act({ type: 'DISCARD', cards: [...picked] });
  table.announceSlam();
  picked = new Set();
  update();
}

function move(action) {
  table.act(action);
  picked = new Set();
  update();
}

function choose(card) {
  const view = table.view();
  if (view.phase === 'discard') {
    if (picked.has(card)) picked.delete(card);
    else if (picked.size < 6) picked.add(card);
    render();
  } else if (mouse.matches || picked.has(card)) {
    move({ type: 'PLAY_CARD', card });
  } else {
    picked = new Set([card]);
    render();
  }
}

/* --- drawing --- */

function seat(text, view, number, side) {
  const bid = view.bids.find((entry) => entry.seat === number)?.bid;
  const bidding = table.stage === 'bid' || table.stage === 'dog';
  const count = table.deal.hands[number].length;
  const playing = view.phase === 'play' || view.phase === 'discard';
  let badge = null;
  if (bidding && bid !== undefined) badge = h('span', { class: 'bubble' }, text.contracts[bid]);
  else if (playing && view.taker === number) badge = h('span', { class: 'badge taker' }, text.contracts[view.contract]);
  else if (playing && view.taker !== PERSON) badge = h('span', { class: 'badge' }, text.withYou);
  const turn = view.turn === number && ['bid', 'discard', 'play'].includes(table.stage);
  return h(
    'div',
    { class: `seat ${side}${turn ? ' active' : ''}` },
    h('div', { class: 'fan' }, ...Array.from({ length: Math.min(count, 7) }, cardBack)),
    h('div', { class: 'name' }, text.seats[number], h('small', {}, ` · ${count}`)),
    badge,
  );
}

// The trick: each card sits on the side of the player who played it.
function cross(text, trick, winner) {
  const sides = ['south', 'east', 'north', 'west'];
  return h(
    'div',
    { class: 'cross' },
    ...trick.cards.map((card, i) => {
      const who = (trick.leader + i) % 4;
      return cardFace(card, text, { class: `${sides[who]}${who === winner ? ' winner' : ''}` });
    }),
  );
}

function center(text, view) {
  if (table.stage === 'trick') return cross(text, table.held, table.held.winner);
  if (peek && view.tricks.length) return cross(text, view.tricks.at(-1), view.tricks.at(-1).winner);
  if (table.stage === 'bid' || table.stage === 'dog') {
    const cards = view.dog ? forDisplay(view.dog).map((card) => cardFace(card, text)) : Array.from({ length: 6 }, cardBack);
    return h('div', { class: 'dog' }, h('div', { class: 'dog-cards' }, ...cards), h('small', {}, text.dog));
  }
  if (view.phase === 'play') return cross(text, view.trick);
  return null;
}

function restriction(text, view) {
  if (view.legal.length === view.hand.length) return text.yourTurn;
  const lead = view.trick.cards.find((card) => card !== 'X');
  if (!isTrump(lead) && view.hand.some((card) => card !== 'X' && suitOf(card) === suitOf(lead))) return text.follow(text.suit[suitOf(lead)]);
  const top = Math.max(0, ...view.trick.cards.filter(isTrump).map(rankOf));
  if (!top) return text.mustTrump(text.suit[suitOf(lead)]);
  const over = view.legal.some((card) => isTrump(card) && rankOf(card) > top);
  return over ? text.goOver(top, view.hand.includes('X')) : text.underTrump;
}

function button(label, onclick, attributes = {}) {
  return h('button', { type: 'button', onclick, ...attributes }, label);
}

function console_(text, view) {
  const message = [];
  const actions = [];
  const name = (number) => text.seats[number];
  if (table.stage === 'bid') {
    if (table.personToMove) {
      message.push(view.highest ? text.onlyRaise(name(view.taker), text.contracts[view.highest]) : text.yourBid);
      text.contracts.forEach((label, bid) => {
        actions.push(button(label, () => move({ type: 'BID', bid }), { disabled: !view.legal.includes(bid) }));
      });
    } else message.push(text.thinking(name(view.turn)));
  } else if (table.stage === 'dog') {
    message.push(`${text.takes(name(view.taker), text.contracts[view.contract])}. ${text.seeDog}`);
    actions.push(button(text.continue, () => { table.acknowledge(); update(); }, { class: 'go' }));
  } else if (table.stage === 'discard') {
    if (table.personToMove) {
      message.push(text.discardHelp);
      actions.push(button(text.discardButton(picked.size), () => move({ type: 'DISCARD', cards: [...picked] }), { class: 'go', disabled: picked.size !== 6 }));
      actions.push(button(text.discardSlam, () => discardAndSlam(), { class: 'small', disabled: picked.size !== 6 }));
    } else message.push(text.discarding(name(view.turn)));
  } else if (table.stage === 'announce') {
    message.push(`${text.takes(name(view.taker), text.contracts[view.contract])}.`);
    actions.push(button(text.continue, () => { table.acknowledge(); update(); }, { class: 'go' }));
    actions.push(button(text.announceSlam, announceSlam, { class: 'small' }));
  } else if (table.stage === 'trick') {
    message.push(text.winsTrick(name(table.held.winner)));
  } else if (table.stage === 'play') {
    if (table.personToMove) message.push(picked.size ? text.tapAgain : restriction(text, view));
    else message.push(text.thinking(name(view.turn)));
    const status = [text.takes(name(view.taker), text.contracts[view.contract]), text.trickCount(view.tricks.length + 1)];
    if (view.slam) status.push(text.slamAnnounced);
    if (view.tricks.length === 0) status.push(...view.handfuls.map((shown) => text.handfulBy(name(shown.seat), shown.size)));
    if (table.personToMove && view.handful) {
      actions.push(button(text.declareHandful(view.handful.size, view.handful.bonus), () => { table.declareHandful(); render(); }, { class: 'small' }));
    }
    if (view.tricks.length === 0 && view.shownTrumps.length) {
      status.push(text.shownTrumps(view.shownTrumps.map((card) => rankOf(card)).join(', ')));
    }
    message.push(h('small', {}, status.join(' · ')));
    if (view.tricks.length) actions.push(button(text.lastTrick, () => { peek = !peek; render(); }, { class: peek ? 'small on' : 'small' }));
  }
  if (table.level !== match.level) message.push(h('small', {}, text.levelNext));
  const status = message.length ? h('p', { class: 'message', role: 'status' }, ...message.map((part) => h('span', {}, part))) : null;
  return h('div', { class: 'console' }, status, h('div', { class: 'actions' }, ...actions));
}

function result(text) {
  const { deal } = table;
  const { result: outcome } = deal;
  const next = button(text.nextDeal, nextDeal, { class: 'go' });
  if (outcome.passed) return h('div', { class: 'overlay' }, h('div', { class: 'panel' }, h('h2', {}, text.passed), next));
  const who = text.seats[outcome.taker];
  const signed = (n) => (n > 0 ? `+${n}` : String(n));
  const rows = [
    [text.points, outcome.takerPoints],
    [text.needed, outcome.needed],
    [text.oudlers, outcome.oudlers],
    outcome.petitAuBout ? [text.petit, text.petitSide[outcome.petitAuBout]] : null,
    outcome.handfulBonus ? [text.handful, signed(outcome.handfulBonus)] : null,
    outcome.slamBonus ? [text.slam, signed(outcome.slamBonus)] : null,
    [text.value, outcome.value],
  ].filter(Boolean);
  const aside = deal.contract <= 2 ? deal.discard : deal.dog;
  return h(
    'div',
    { class: 'overlay' },
    h(
      'div',
      { class: 'panel' },
      h('p', { class: 'kicker' }, `${who} · ${text.contracts[outcome.contract]}`),
      h('h2', {}, outcome.won ? text.made(who, outcome.margin) : text.failed(who, outcome.margin)),
      h('dl', {}, ...rows.flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, String(value))])),
      h(
        'table',
        {},
        h('tr', {}, h('th', {}), ...text.seats.map((label) => h('th', {}, label))),
        h('tr', {}, h('th', {}, text.thisDeal), ...outcome.scores.map((n) => h('td', {}, signed(n)))),
        h('tr', {}, h('th', {}, text.total), ...match.totals.map((n) => h('td', {}, signed(n)))),
      ),
      h('p', { class: 'aside' }, `${text.aside(deal.contract <= 2 ? 'discard' : 'dog')}: `, ...forDisplay(aside).map((card) => mini(card, text))),
      next,
    ),
  );
}

// A card written as text, for the result panel.
function mini(card, text) {
  const red = card[0] === 'H' || card[0] === 'D';
  let label = '★';
  if (isTrump(card)) label = `✦${rankOf(card)}`;
  // The pictures carry the French letters, so the text does too while they are on the table.
  else if (card !== 'X') label = `${(deck === 'cardpics' ? FRENCH : text.court)[rankOf(card)] ?? rankOf(card)}${SYMBOL[card[0]]}`;
  return h('span', { class: `mini${red ? ' red' : ''}${isOudler(card) || isKing(card) ? ' strong' : ''}` }, label);
}

function hand(text, view) {
  const cards = forDisplay(view.hand);
  const box = h('div', { class: 'hand' });
  const width = table$.clientWidth - 8;
  const layout = handLayout({ width, height: table$.clientHeight, count: cards.length, ratio: deck === 'cardpics' ? PICTURE_RATIO : CARD_RATIO });
  table$.style.setProperty('--cw', `${layout.cw}px`);
  box.style.height = `${layout.height}px`;
  const choosing = table.personToMove && (view.phase === 'discard' || view.phase === 'play') && table.stage !== 'dog';
  cards.forEach((card, i) => {
    const allowed = choosing && view.legal.includes(card);
    const classes = [
      picked.has(card) ? 'picked' : '',
      choosing && !allowed ? 'dim' : '',
      view.phase === 'discard' && table.deal.dog.includes(card) ? 'from-dog' : '',
    ].join(' ');
    const { x, y } = handPosition(layout, width, cards.length, i);
    box.append(cardFace(card, text, { class: classes, style: `left:${x}px;top:${y}px`, onclick: allowed ? () => choose(card) : null }));
  });
  return box;
}

function render() {
  const text = TEXT[lang];
  document.documentElement.lang = lang;
  score$.replaceChildren(...match.totals.map((total, i) => h('span', {}, h('small', {}, text.seats[i]), ` ${total}`)));
  document.getElementById('language').textContent = lang === 'it' ? 'EN' : 'IT';
  document.getElementById('language').title = text.language;
  document.getElementById('open-help').title = text.help;
  const menu$ = document.getElementById('menu');
  menu$.title = text.menu;
  menu$.setAttribute('aria-label', text.menu);
  document.body.classList.toggle('in-setup', inSetup);
  setup$.hidden = !inSetup;
  table$.hidden = inSetup;
  if (inSetup) {
    showSetup(text);
    return;
  }

  const view = table.view();
  usePictures(deck === 'cardpics');
  table$.classList.toggle('pictures', deck === 'cardpics');
  // The hand is drawn first: it fixes the size of every card on the table.
  const cards = hand(text, view);
  table$.replaceChildren(
    seat(text, view, 2, 'north'),
    seat(text, view, 3, 'west'),
    h('div', { class: 'center', onclick: collect }, center(text, view)),
    seat(text, view, 1, 'east'),
    console_(text, view),
    cards,
    ...(table.stage === 'over' ? [result(text)] : []),
  );
  fitCenter();
}

// Shrinks the trick or the dog when the middle of the table is too small for it.
function fitCenter() {
  const box = table$.querySelector('.center');
  const inside = box?.firstElementChild;
  if (!inside) return;
  const scale = Math.min(1, box.clientWidth / inside.offsetWidth, box.clientHeight / inside.offsetHeight);
  inside.style.transform = `scale(${scale})`;
}

document.getElementById('language').addEventListener('click', () => {
  lang = lang === 'it' ? 'en' : 'it';
  chosen = lang;
  save();
  render();
});
document.getElementById('open-help').addEventListener('click', () => {
  const text = TEXT[lang];
  help$.querySelector('.help-text').innerHTML = text.helpHtml;
  help$.querySelector('button').textContent = text.close;
  help$.showModal();
  help$.scrollTop = 0; // the focus goes to the button at the bottom
});
document.getElementById('menu').addEventListener('click', openSetup);
window.addEventListener('resize', render);
update();
