// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Asks a player for its action and keeps the game legal. Ported players keep their original
// mistakes, so a refused action is replaced by a legal one, as close to it as possible, and counted.

import { DISCARD_SIZE, forcedTrumps } from './rules.js';
import { isTrump } from './cards.js';
import { shuffled } from './random.js';

/** A legal action for the player in turn, keeping what can be kept of `proposal`. */
export function substitute(deal, proposal, random) {
  const legal = deal.legal();
  const pick = (list) => list[random.nextInt(list.length)];
  if (deal.phase === 'bid') return { type: 'BID', bid: 0 };
  if (deal.phase === 'play') return { type: 'PLAY_CARD', card: pick(legal) };
  const hand = deal.hands[deal.turn];
  const free = legal.filter((card) => !isTrump(card));
  const trumps = legal.filter(isTrump);
  const forced = forcedTrumps(hand);
  const kept = new Set(Array.isArray(proposal?.cards) ? proposal.cards : []);
  const take = (list, n) => [...list.filter((card) => kept.has(card)), ...shuffled(list.filter((card) => !kept.has(card)), random)].slice(0, n);
  return { type: 'DISCARD', cards: [...take(free, DISCARD_SIZE - forced), ...take(trumps, forced)] };
}

/**
 * Plays one turn. Returns null when the player's action stood, otherwise a record of why it
 * was replaced.
 */
export async function takeTurn(deal, player, random) {
  const seat = deal.turn;
  const phase = deal.phase;
  let action = null;
  let fault;
  try {
    action = await player.chooseAction(deal.observation(seat));
    fault = deal.fault(action);
  } catch (error) {
    fault = `the player failed: ${error.message}`;
  }
  if (!fault) {
    deal.apply(action);
    return null;
  }
  deal.apply(substitute(deal, action, random));
  return { deal: deal.number, seat, phase, proposed: action, fault };
}

/** Plays a whole deal with four players, one per seat. */
export async function playDeal(deal, players, random) {
  const faults = [];
  while (deal.phase !== 'done') {
    const fault = await takeTurn(deal, players[deal.turn], random);
    if (fault) faults.push(fault);
  }
  return { result: deal.result, faults };
}
