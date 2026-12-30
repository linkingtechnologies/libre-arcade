// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The original bot as the reference: its own files, unchanged, each seat in its own JavaScript
// context, driven through main.js as TarotClub's game drove it. At every turn the port and the
// original must answer the same.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import { Deal, dealCards } from '../public/src/core/deal.js';
import { takeTurn } from '../public/src/core/referee.js';
import { GARDE } from '../public/src/core/score.js';
import { RandomPlayer } from '../public/src/players/random.js';
import { fromName, TarotClubPlayer, toName } from '../public/src/players/tarotclub/adapter.js';

const PLACES = ['South', 'East', 'North', 'West'];
const CONTRACTS = ['Pass', 'Take', 'Guard', 'Guard without', 'Guard against'];
const FILES = ['tarotlib/util', 'tarotlib/deck', 'tarotlib/card', 'tarotlib/player', 'tarotlib/bot', 'tarotlib/game', 'main'];
const scripts = FILES.map((name) => new vm.Script(
  readFileSync(new URL(`../reference/tarotclub/assets/ai/${name}.js`, import.meta.url), 'utf8'),
  { filename: `${name}.js` },
));

function original(seat) {
  const context = vm.createContext({ systemPrint: () => {} });
  for (const script of scripts) script.runInContext(context);
  context.EnterGame(PLACES[seat]);
  return context;
}

const attempt = (run) => {
  try {
    return run();
  } catch (error) {
    return { threw: error.name };
  }
};

function originalAction(context, observation) {
  if (observation.phase === 'bid') {
    const bid = CONTRACTS.indexOf(context.AnnounceBid());
    return { type: 'BID', bid: bid > observation.highest ? bid : 0 };
  }
  if (observation.phase === 'discard') {
    context.dog = observation.dog.map(toName).join(';');
    // Its loop may never end.
    const answer = vm.runInContext('BuildDiscard(dog)', context, { timeout: 1000 });
    return { type: 'DISCARD', cards: answer.split(';').map(fromName) };
  }
  return attempt(() => ({ type: 'PLAY_CARD', card: fromName(context.PlayCard()) }));
}

/**
 * Plays `deals` deals and compares. `others` seats (0 to 3) go to a random player, to lead the bot
 * into situations it would not reach by itself.
 */
export async function compare({ deals, random, others = 0 }) {
  const originals = [0, 1, 2, 3].map(original);
  const ports = [0, 1, 2, 3].map(() => new TarotClubPlayer());
  const stats = { deals, passed: 0, bids: 0, discards: 0, cards: 0, threw: 0, illegalCards: 0, illegalDiscards: 0, differences: [] };
  for (let number = 0; number < deals; number++) {
    const deal = new Deal({ ...dealCards(random), number, dealer: number % 4 });
    const strangers = new Set([0, 1, 2, 3].slice(0, others).map((i) => (number + i) % 4));
    originals.forEach((context, seat) => context.ReceiveCards(deal.hands[seat].map(toName).join(';')));
    let started = false;
    while (deal.phase !== 'done') {
      const seat = deal.turn;
      const { phase } = deal;
      if (phase === 'play' && !started) {
        for (const context of originals) context.StartDeal(PLACES[deal.taker], CONTRACTS[deal.contract]);
        started = true;
      }
      let player = new RandomPlayer({ random });
      if (!strangers.has(seat)) {
        const observation = deal.observation(seat);
        const mine = attempt(() => ports[seat].chooseAction(observation));
        const theirs = originalAction(originals[seat], observation);
        if (JSON.stringify(mine) !== JSON.stringify(theirs)) stats.differences.push({ number, seat, phase, mine, theirs });
        stats[{ bid: 'bids', discard: 'discards', play: 'cards' }[phase]]++;
        if (mine.threw) stats.threw++;
        player = { chooseAction: () => mine };
      }
      const count = deal.tricks.length * 4 + deal.trick.cards.length;
      const fault = await takeTurn(deal, player, random);
      if (fault && !strangers.has(seat)) {
        if (phase === 'play') stats.illegalCards++;
        if (phase === 'discard') stats.illegalDiscards++;
      }
      if (phase === 'play') {
        const trick = deal.tricks.length * 4 > count ? deal.tricks.at(-1) : deal.trick;
        const card = toName(trick.cards[count % 4]);
        for (const context of originals) context.PlayedCard(card, PLACES[seat]);
      }
    }
    if (deal.result.passed) stats.passed++;
    else if (deal.contract <= GARDE && deal.discard.length !== 6) throw new Error('a taker without a discard');
  }
  return stats;
}
