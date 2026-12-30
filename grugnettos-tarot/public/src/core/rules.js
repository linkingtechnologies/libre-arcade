// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Which cards may be played or discarded, and who takes a trick, after the rules of the
// French Tarot Federation (FFT). See specs/rules.md.

import { isKing, isOudler, isTrump, rankOf, suitOf } from './cards.js';

export const DISCARD_SIZE = 6;

/** Cards of `hand` that may follow `trick` (the cards already played, first one first). */
export function legalCards(hand, trick) {
  const lead = trick.find((card) => card !== 'X'); // after a led Excuse the next card sets the suit
  if (lead === undefined) return [...hand];
  const withExcuse = (cards) => hand.filter((card) => card === 'X' || cards.includes(card));
  if (!isTrump(lead)) {
    const suit = hand.filter((card) => card !== 'X' && suitOf(card) === suitOf(lead));
    if (suit.length) return withExcuse(suit);
  }
  const trumps = hand.filter(isTrump);
  if (!trumps.length) return [...hand];
  const top = Math.max(0, ...trick.filter(isTrump).map(rankOf));
  const higher = trumps.filter((card) => rankOf(card) > top);
  return withExcuse(higher.length ? higher : trumps);
}

/**
 * Position, in play order, of the card that takes a complete trick. The Excuse never does, except when
 * `excuseWins`: it is led to the last trick by a side that has taken all the others.
 */
export function trickWinner(trick, excuseWins = false) {
  if (excuseWins && trick[0] === 'X') return 0;
  let best = -1;
  trick.forEach((card, i) => {
    if (card === 'X') return;
    if (best < 0) best = i;
    else if (suitOf(card) === suitOf(trick[best])) {
      if (rankOf(card) > rankOf(trick[best])) best = i;
    } else if (isTrump(card)) best = i;
  });
  return best;
}

// The handfuls: how many trumps must be shown, and what it is worth.
export const HANDFULS = [{ size: 15, bonus: 40 }, { size: 13, bonus: 30 }, { size: 10, bonus: 20 }];

/**
 * The largest handful `hand` can show, or null. The Excuse stands for a missing trump, when there are
 * no others left to show. A taker with four Kings and 15 trumps, who had to discard one, shows it too.
 * `discard` is what that taker put away, and empty for anybody else.
 */
export function handfulOf(hand, discard = []) {
  const trumps = hand.filter(isTrump).sort((a, b) => rankOf(b) - rankOf(a));
  const extra = hand.filter(isKing).length === 4 ? discard.filter(isTrump) : [];
  const excuse = hand.includes('X') ? 1 : 0;
  for (const { size, bonus } of HANDFULS) {
    const available = size === 15 ? [...trumps, ...extra] : trumps;
    if (available.length + excuse < size) continue;
    const cards = available.slice(0, size);
    if (cards.length < size) cards.push('X');
    return { size, bonus, cards };
  }
  return null;
}

/** How many trumps the taker is forced to discard: only when the other cards are too few. */
export function forcedTrumps(hand) {
  const free = hand.filter((card) => !isTrump(card) && !isOudler(card) && !isKing(card));
  return Math.max(0, DISCARD_SIZE - free.length);
}

/** Why `cards` is not an allowed discard from `hand`, or null when it is. */
export function discardFault(hand, cards) {
  if (cards.length !== DISCARD_SIZE || new Set(cards).size !== DISCARD_SIZE) return 'six different cards are needed';
  if (!cards.every((card) => hand.includes(card))) return 'a card is not in the hand';
  if (cards.some(isOudler)) return 'an oudler cannot be discarded';
  if (cards.some(isKing)) return 'a King cannot be discarded';
  if (cards.filter(isTrump).length !== forcedTrumps(hand)) return 'trumps are discarded only when unavoidable';
  return null;
}

/** A hand whose only trump is the 1, without the Excuse, cancels the deal. */
export function isPetitSec(hand) {
  const trumps = hand.filter(isTrump);
  return trumps.length === 1 && trumps[0] === 'T1' && !hand.includes('X');
}
