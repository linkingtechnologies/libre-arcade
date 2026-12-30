// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The start screen, after the one of Grugnetto's Briscola: who to play against and with which cards.

import { cardFace, usePictures } from './cards.js';
import { h } from './dom.js';

export const LEVELS = ['easy', 'normal', 'hard'];
export const DECKS = ['cardpics', 'drawn']; // the first is the one offered to a new player
const SAMPLE = ['T21', 'H14', 'X'];

function choice(id, label, keys, names, current, onChange) {
  const select = h('select', { id }, ...keys.map((key) => h('option', { value: key, selected: key === current }, names[key])));
  select.addEventListener('change', () => onChange(select.value));
  return h('label', { class: 'field' }, h('span', {}, label), select);
}

function sample(text, deck) {
  usePictures(deck === 'cardpics');
  return h('div', { class: `preview${deck === 'cardpics' ? ' pictures' : ''}` }, ...SAMPLE.map((card) => cardFace(card, text)));
}

/** The panel of the start screen. `onNew` is left out when there are no scores to clear. */
export function setupPanel({ text, level, deck, started, onLevel, onDeck, onPlay, onNew }) {
  let preview = sample(text, deck);
  const changeDeck = (value) => {
    const next = sample(text, value);
    preview.replaceWith(next);
    preview = next;
    onDeck(value);
  };
  return h(
    'div',
    { class: 'panel setup-card' },
    h('div', { class: 'mark', 'aria-hidden': 'true' }, '🐽\'s'),
    h('h2', {}, 'Tarot'),
    h('p', { class: 'subtitle' }, text.subtitle),
    choice('level', text.opponents, LEVELS, text.levels, level, onLevel),
    choice('deck', `🃏 ${text.deck}`, DECKS, text.decks, deck, changeDeck),
    preview,
    h('button', { type: 'button', id: 'play', class: 'go', onclick: onPlay }, `▶ ${started ? text.resume : text.play}`),
    onNew ? h('button', { type: 'button', id: 'new-match', class: 'small', onclick: onNew }, `↺ ${text.newMatch}`) : null,
  );
}
