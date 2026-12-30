// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Two players compared on the same cards: each deal is played twice, one A among three B and
// then one B among three A, in the same seat. Players: tarotux, tarotclub, tnt, random; 'x+y' takes the
// bids and the discard from x and plays the cards as y.
// Usage: node tools/arena.mjs [A] [B] [deals] [seed]

import { Deal, dealCards } from '../public/src/core/deal.js';
import { playDeal } from '../public/src/core/referee.js';
import { seededRandom } from '../public/src/core/random.js';
import { RandomPlayer } from '../public/src/players/random.js';
import { TarotClubPlayer } from '../public/src/players/tarotclub/adapter.js';
import { TaroTuxPlayer } from '../public/src/players/tarotux/adapter.js';
import { TntPlayer } from '../public/src/players/tnt/adapter.js';

const registry = { tarotux: TaroTuxPlayer, tarotclub: TarotClubPlayer, tnt: TntPlayer, random: RandomPlayer };
/**
 * Bids and discard from one player, card play from another. The one that plays is also asked for a
 * bid, which is thrown away: TarotClub's bot takes its hand there.
 */
class Hybrid {
  constructor(bidder, player) {
    this.bidder = bidder;
    this.player = player;
  }

  chooseAction(observation) {
    if (observation.phase === 'play') return this.player.chooseAction(observation);
    if (observation.phase === 'bid') this.player.chooseAction(observation);
    return this.bidder.chooseAction(observation);
  }
}

function make(name, random) {
  const [bidder, player] = name.split('+').map((part) => new registry[part]({ random }));
  return player ? new Hybrid(bidder, player) : bidder;
}

const [a = 'tarotux', b = 'random', deals = '2000', seed = '1'] = process.argv.slice(2);
for (const name of [...a.split('+'), ...b.split('+')]) {
  if (!registry[name]) throw new Error(`unknown player ${name}: ${Object.keys(registry)}`);
}

const random = seededRandom(Number(seed));
const table = (odd, others) => (seat) => make(seat === odd ? others[0] : others[1], random);
const tables = [0, 1, 2, 3].map((seat) => ({
  aAlone: [0, 1, 2, 3].map(table(seat, [a, b])),
  bAlone: [0, 1, 2, 3].map(table(seat, [b, a])),
}));

const differences = [];
const contracts = { [a]: [0, 0], [b]: [0, 0] }; // taken, made
let refused = 0;
for (let number = 0; number < Number(deals); number++) {
  const cards = dealCards(random);
  const seat = number % 4;
  const points = [];
  for (const [alone, players] of [[a, tables[seat].aAlone], [b, tables[seat].bAlone]]) {
    const deal = new Deal({ ...cards, number: number * 2 + points.length, dealer: (number >> 2) % 4 });
    const { result, faults } = await playDeal(deal, players, random);
    refused += faults.length;
    points.push(result.scores[seat]);
    if (!result.passed) {
      const who = result.taker === seat ? alone : alone === a ? b : a;
      contracts[who][0]++;
      contracts[who][1] += result.won ? 1 : 0;
    }
  }
  differences.push(points[0] - points[1]);
}

const n = differences.length;
const mean = differences.reduce((sum, d) => sum + d, 0) / n;
const spread = Math.sqrt(differences.reduce((sum, d) => sum + (d - mean) ** 2, 0) / (n - 1));
console.log(`${a} against ${b}, ${n} deals played twice`);
console.log(`points per deal in favour of ${a}: ${mean.toFixed(1)} ± ${(1.96 * spread / Math.sqrt(n)).toFixed(1)} (95%)`);
for (const [name, [taken, made]] of Object.entries(contracts)) {
  console.log(`${name}: took ${taken} contracts, made ${taken ? ((100 * made) / taken).toFixed(1) : '-'}%`);
}
console.log(`actions refused and replaced: ${refused}`);
