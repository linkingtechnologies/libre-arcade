// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The cards: drawn with text and CSS, or shown with the pictures of cardpics. Either way the corner
// holds the value, so an overlapped hand can still be read.

import { isOudler, rankOf, suitOf } from '../core/cards.js';
import { h } from './dom.js';
import { pictureIndex, picturePath } from './pictures.js';

const TEXT = '\uFE0E'; // keep the symbols as text, not emoji
export const SYMBOL = Object.fromEntries(Object.entries({ S: '♠', H: '♥', D: '♦', C: '♣' }).map(([k, v]) => [k, v + TEXT]));
const COURT = { 11: '♟', 12: '♞', 13: '♛', 14: '♚' };

// Pip positions in per cent of the pip area.
const L = 22;
const M = 50;
const R = 78;
const PIPS = {
  1: [[M, 50]],
  2: [[M, 18], [M, 82]],
  3: [[M, 18], [M, 50], [M, 82]],
  4: [[L, 18], [R, 18], [L, 82], [R, 82]],
  5: [[L, 18], [R, 18], [M, 50], [L, 82], [R, 82]],
  6: [[L, 18], [R, 18], [L, 50], [R, 50], [L, 82], [R, 82]],
  7: [[L, 18], [R, 18], [M, 34], [L, 50], [R, 50], [L, 82], [R, 82]],
  8: [[L, 18], [R, 18], [M, 34], [L, 50], [R, 50], [M, 66], [L, 82], [R, 82]],
  9: [[L, 14], [R, 14], [L, 38], [R, 38], [M, 50], [L, 62], [R, 62], [L, 86], [R, 86]],
  10: [[L, 14], [R, 14], [M, 26], [L, 38], [R, 38], [L, 62], [R, 62], [M, 74], [L, 86], [R, 86]],
};

function middle(card, text) {
  if (card === 'X') return [h('div', { class: 'art excuse-art' }, h('b', {}, '★' + TEXT), h('span', {}, text.excuse))];
  if (suitOf(card) === 'T') return [h('div', { class: 'art trump-art' }, h('b', {}, String(rankOf(card))), h('span', {}, '✦' + TEXT))];
  const symbol = SYMBOL[suitOf(card)];
  if (rankOf(card) > 10) return [h('div', { class: 'art court-art' }, h('b', {}, COURT[rankOf(card)] + TEXT), h('span', {}, symbol))];
  return [h('div', { class: 'pips' }, ...PIPS[rankOf(card)].map(([x, y]) => h('i', { style: `left:${x}%;top:${y}%` }, symbol)))];
}

let pictures = false;

/** Draws the cards from now on with the pictures, or with text and CSS. */
export function usePictures(on) {
  pictures = on;
}

/** A card face. `text` is the dictionary of the language. */
export function cardFace(card, text, attributes = {}) {
  const suit = card === 'X' ? 'excuse' : suitOf(card) === 'T' ? 'trump' : suitOf(card) === 'H' || suitOf(card) === 'D' ? 'red' : 'black';
  const value = card === 'X' ? '★' + TEXT : (suitOf(card) !== 'T' && text.court[rankOf(card)]) || String(rankOf(card));
  const under = card === 'X' ? '' : suitOf(card) === 'T' ? '✦' + TEXT : SYMBOL[suitOf(card)];
  const { class: extra = '', ...rest } = attributes;
  const face = pictures
    ? [h('img', { src: picturePath(pictureIndex(card)), alt: '', draggable: 'false', decoding: 'sync' })]
    : [h('div', { class: 'index' }, h('b', {}, value), h('i', {}, under), isOudler(card) ? h('em', {}) : null), ...middle(card, text)];
  return h(
    attributes.onclick ? 'button' : 'div',
    { class: `card ${suit} ${extra}`, 'data-card': card, 'aria-label': cardName(card, text), title: cardName(card, text), ...rest },
    ...face,
  );
}

export function cardName(card, text) {
  if (card === 'X') return text.excuse;
  if (suitOf(card) === 'T') return `${text.trump} ${rankOf(card)}`;
  return `${text.rankName[rankOf(card)] ?? rankOf(card)} ${text.of[suitOf(card)]}`;
}

export const cardBack = () => h('div', { class: 'back' });
