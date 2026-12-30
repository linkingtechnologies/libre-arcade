// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The original player as the reference: IAPlayer.vala compiled unchanged (tools/oracle/tnt), each
// seat keeping its own hand. At every turn the port and the original must answer the same.
// Usage: node tools/tnt-oracle.js [--record file] <deals> <seed> <random seats> <command of the oracle...>

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

import { isTrump, rankOf } from '../public/src/core/cards.js';
import { Deal, dealCards } from '../public/src/core/deal.js';
import { takeTurn } from '../public/src/core/referee.js';
import { seededRandom } from '../public/src/core/random.js';
import { GARDE } from '../public/src/core/score.js';
import { RandomPlayer } from '../public/src/players/random.js';
import { TntPlayer, toCard } from '../public/src/players/tnt/adapter.js';
import { byValue } from '../public/src/players/tnt/computer-player.js';

const number = (id) => {
  const card = toCard(id);
  return card.colour * 100 + card.rank;
};
const name = (n) => {
  const [colour, rank] = [Math.floor(n / 100), n % 100];
  if (colour === 4) return rank === 0 ? 'X' : `T${rank}`;
  return `${'SHCD'[colour]}${rank}`;
};
const list = (ids) => ids.map(number).join(' ');

/** With fewer than six cards it may set aside, the original never leaves its discard loop. */
const hangs = (cards) => cards.filter((id) => id !== 'X' && !isTrump(id) && rankOf(id) !== 14).length < 6;

export function start(command) {
  const child = spawn(command[0], command.slice(1), { stdio: ['pipe', 'pipe', 'ignore'] });
  const waiting = [];
  createInterface({ input: child.stdout }).on('line', (line) => waiting.shift()?.resolve(line.trim()));
  child.on('exit', () => waiting.splice(0).forEach(({ reject }) => reject(new Error('the oracle stopped'))));
  return {
    ask: (line) => new Promise((resolve, reject) => {
      waiting.push({ resolve, reject });
      child.stdin.write(`${line}\n`);
    }),
    close: () => child.stdin.end(),
  };
}

/**
 * Plays `deals` deals and compares. `others` seats (0 to 3) go to a random player, to lead the
 * player into situations it would not reach by itself. Players last from one deal to the next, as
 * in the original.
 */
export async function compare({ deals, random, ask, others = 0, trace = null }) {
  const ports = [0, 1, 2, 3].map(() => new TntPlayer());
  const stats = { deals, passed: 0, bids: 0, discards: 0, cards: 0, hangs: 0, illegalCards: 0, illegalDiscards: 0, differences: [] };
  await ask('N');
  for (let n = 0; n < deals; n++) {
    const cards = dealCards(random);
    const deal = new Deal({ ...cards, number: n, dealer: n % 4 });
    const strangers = new Set([0, 1, 2, 3].slice(0, others).map((i) => (n + i) % 4));
    const turns = [];
    for (let seat = 0; seat < 4; seat++) await ask(`H ${seat} ${list(deal.hands[seat])}`);
    while (deal.phase !== 'done') {
      const seat = deal.turn;
      const { phase } = deal;
      const observation = deal.observation(seat);
      let mine = null;
      let player = new RandomPlayer({ random });
      if (!strangers.has(seat)) {
        mine = ports[seat].chooseAction(observation);
        let theirs;
        if (phase === 'bid') theirs = { type: 'BID', bid: Number(await ask(`B ${seat} ${observation.highest}`)) };
        else if (phase === 'play') {
          const table = [-1, -1, -1, -1];
          observation.trick.cards.forEach((id, i) => { table[(observation.trick.leader + i) % 4] = number(id); });
          const card = await ask(`C ${seat} ${observation.taker} ${observation.trick.leader} ${table.join(' ')}`);
          theirs = { type: 'PLAY_CARD', card: name(Number(card)) };
        } else if (hangs([...observation.hand])) {
          stats.hangs++;
          theirs = mine;
        } else {
          const own = observation.hand.filter((id) => !observation.dog.includes(id));
          const answer = await ask(`D ${seat} ${seat} ${list(observation.dog)}`);
          theirs = { type: 'DISCARD', cards: answer.split(' ').filter(Boolean).map(Number).map(name) };
          if (own.length !== 18) stats.differences.push({ n, seat, phase, note: 'hand and dog overlap' });
        }
        if (JSON.stringify(mine) !== JSON.stringify(theirs)) stats.differences.push({ n, seat, phase, mine, theirs });
        stats[{ bid: 'bids', discard: 'discards', play: 'cards' }[phase]]++;
        player = { chooseAction: () => mine };
      }
      const before = deal.tricks.length * 4 + deal.trick.cards.length;
      const fault = await takeTurn(deal, player, random);
      let applied = mine;
      if (phase === 'play') {
        const trick = deal.tricks.length * 4 > before ? deal.tricks.at(-1) : deal.trick;
        applied = { type: 'PLAY_CARD', card: trick.cards[before % 4] };
      } else if (phase === 'discard') applied = { type: 'DISCARD', cards: deal.discard };
      else applied = { type: 'BID', bid: deal.bids.at(-1)?.bid ?? 0 };
      if (!strangers.has(seat) && phase !== 'bid') {
        if (fault && phase === 'play') {
          stats.illegalCards++;
          await ask(`U ${seat} ${number(applied.card)}`);
        }
        if (fault && phase === 'discard') stats.illegalDiscards++;
        if (phase === 'discard' && (fault || hangs(observation.hand))) {
          // The original's hand must hold what ours does, in the order it would have it.
          const held = [...observation.hand].filter((id) => !applied.cards.includes(id)).map(toCard).sort(byValue);
          await ask(`H ${seat} ${list(held.map((card) => card.id))}`);
        }
      }
      // What the port answered; {r} is what the referee played instead, or for a random seat.
      turns.push(mine && !fault ? pack(mine) : { p: mine ? pack(mine) : undefined, r: pack(applied) });
    }
    if (deal.result.passed) stats.passed++;
    else if (deal.contract <= GARDE && deal.discard.length !== 6) throw new Error('a taker without a discard');
    trace?.push({ dealer: n % 4, ...cards, turns });
  }
  return stats;
}

const pack = (action) => action.bid ?? action.card ?? action.cards;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const record = args[0] === '--record' ? args.splice(0, 2)[1] : null;
  const [deals, seed, others, ...command] = args;
  if (!command.length) throw new Error('usage: node tools/tnt-oracle.js [--record file] <deals> <seed> <random seats> <command...>');
  const oracle = start(command);
  const trace = record ? [] : null;
  const { differences, ...counts } = await compare({ deals: Number(deals), random: seededRandom(Number(seed)), others: Number(others), ask: oracle.ask, trace });
  oracle.close();
  console.log(JSON.stringify(counts));
  console.log(`differences: ${differences.length}`);
  for (const difference of differences.slice(0, 8)) console.log(JSON.stringify(difference));
  if (record) writeFileSync(record, `${trace.map((line) => JSON.stringify(line)).join('\n')}\n`);
  process.exitCode = differences.length ? 1 : 0;
}
