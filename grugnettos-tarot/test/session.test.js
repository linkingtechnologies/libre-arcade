// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { seededRandom } from '../public/src/core/random.js';
import { TarotClubPlayer } from '../public/src/players/tarotclub/adapter.js';
import { TntPlayer } from '../public/src/players/tnt/adapter.js';
import { Match } from '../public/src/ui/session.js';

/** A simple person: takes a guard when the hand is free to, then the first allowed card. */
function personAction(view) {
  if (view.phase === 'bid') return { type: 'BID', bid: view.legal.includes(2) ? 2 : 0 };
  if (view.phase === 'discard') return { type: 'DISCARD', cards: view.legal.slice(0, 6) };
  return { type: 'PLAY_CARD', card: view.legal[0] };
}

async function finish(table) {
  const stages = new Set();
  for (let step = 0; table.stage !== 'over'; step++) {
    assert.ok(step < 500, 'the deal does not end');
    stages.add(table.stage);
    if (table.computerToMove) await table.computerTurn();
    else if (table.personToMove) table.act(personAction(table.view()));
    else table.acknowledge();
  }
  return stages;
}

test('a match of several deals against the computer adds up', async () => {
  const match = new Match({ random: seededRandom(7) });
  const seen = new Set();
  for (let n = 0; n < 6; n++) {
    const table = match.newDeal();
    assert.equal(table.deal.number, n);
    assert.equal(table.deal.dealer, (3 + n) % 4);
    for (const stage of await finish(table)) seen.add(stage);
    assert.equal(match.totals.reduce((sum, total) => sum + total, 0), 0);
  }
  for (const stage of ['bid', 'dog', 'discard', 'play', 'trick']) assert.ok(seen.has(stage), stage);
});

test('the totals are counted once, as soon as the last card is down', async () => {
  const match = new Match({ random: seededRandom(7) });
  const table = match.newDeal();
  while (table.deal.phase !== 'done') {
    if (table.computerToMove) await table.computerTurn();
    else if (table.personToMove) table.act(personAction(table.view()));
    else table.acknowledge();
  }
  assert.ok(table.recorded);
  const totals = match.save().totals;
  assert.notDeepEqual(totals, [0, 0, 0, 0]);
  table.acknowledge();
  assert.deepEqual(match.save().totals, totals);
  assert.deepEqual(new Match(match.save()).save(), match.save());
});

test('the person cannot move out of turn', () => {
  const match = new Match({ random: seededRandom(1), dealer: 0 });
  const table = match.newDeal();
  assert.equal(table.personToMove, false);
  assert.throws(() => table.act({ type: 'BID', bid: 0 }), /not your turn/);
});

test('a change of level before the person has bid restarts the deal with the same cards', async () => {
  const match = new Match({ random: seededRandom(5), dealer: 1 });
  const table = match.newDeal();
  while (!table.personToMove) await table.computerTurn();
  const again = match.setLevel('easy', table);
  assert.notEqual(again, table);
  assert.equal(again.level, 'easy');
  assert.deepEqual(again.deal.hands, table.deal.hands);
  assert.deepEqual(again.deal.dog, table.deal.dog);
  assert.equal(again.deal.bids.length, 0);
  assert.equal(match.setLevel('easy', again), again);
  assert.equal(match.save().level, 'easy');
});

test('once the person has bid, the new opponents wait for the next deal', async () => {
  const match = new Match({ random: seededRandom(5) });
  const table = match.newDeal();
  while (!table.personToMove) await table.computerTurn();
  table.act({ type: 'BID', bid: 0 });
  const players = table.players;
  assert.equal(match.setLevel('easy', table), table);
  assert.equal(table.players, players);
  assert.equal(table.level, 'normal');
  await finish(table);
  assert.equal(match.newDeal().level, 'easy');
});

test('the hard opponents play whole deals', async () => {
  const match = new Match({ random: seededRandom(11), level: 'hard' });
  assert.ok(match.players.slice(1).every((player) => player instanceof TntPlayer));
  for (let n = 0; n < 12; n++) await finish(match.newDeal());
  assert.equal(match.totals.reduce((sum, total) => sum + total, 0), 0);
  assert.equal(match.save().level, 'hard');
});

test('the easy opponents play whole deals', async () => {
  const match = new Match({ random: seededRandom(11), level: 'easy' });
  assert.ok(match.players.slice(1).every((player) => player instanceof TarotClubPlayer));
  for (let n = 0; n < 6; n++) await finish(match.newDeal());
  assert.equal(match.totals.reduce((sum, total) => sum + total, 0), 0);
  assert.equal(new Match({ level: 'no such level' }).level, 'normal');
});


test('without the dog the taker is asked about a slam before the first card', async () => {
  const match = new Match({ random: seededRandom(3), dealer: 2 });
  const table = match.newDeal();
  while (table.stage === 'bid') {
    if (table.personToMove) table.act({ type: 'BID', bid: 4 });
    else await table.computerTurn();
  }
  assert.equal(table.stage, 'announce');
  assert.equal(table.computerToMove, false);
  assert.equal(table.view().trick.leader, 3);
  table.announceSlam();
  table.acknowledge();
  assert.deepEqual([table.stage, table.view().slam, table.view().trick.leader, table.personToMove], ['play', true, 0, true]);
});
