// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The table must fit its box: no scrolling, on any screen.

import test from 'node:test';
import assert from 'node:assert/strict';
import { Partita } from '../public/src/engine/partita.js';
import { VARIANTI } from '../public/src/engine/varianti.js';
import { layout } from '../public/src/ui/layout.js';

// Board sizes: small phone, phone, phone on its side, tablet, desktop, wide.
const SIZES = [[312, 440], [367, 660], [804, 270], [760, 900], [1016, 660], [1900, 900]];

function check(g, width, height) {
  const { cw, ch, piles, cards } = layout(g, width, height);
  const where = `${g.regole.nome} ${width}x${height} seed ${g.seed} move ${g.numeroMosse}`;
  for (const a of piles.filter(Boolean)) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= width && a.y + a.h <= height, `pile outside: ${where}`);
  }
  cards.forEach((c) => {
    if (c) assert.ok(c.x >= 0 && c.y >= 0 && c.x + cw <= width && c.y + ch <= height, `card outside: ${where}`);
  });
  // The top card of every pile is always drawn.
  for (let p = 0; p < g.numMazzetti; p++) if (!g.vuoto(p) && piles[p]) assert.ok(cards[g.ultimaCarta(p)], where);
}

for (const { nome } of VARIANTI) {
  test(`${nome} fits every screen, also in mid game`, () => {
    for (let seed = 1; seed <= 3; seed++) {
      const g = new Partita(nome, { seed });
      for (let step = 0; step < 40; step++) {
        if (step % 8 === 0) for (const [w, h] of SIZES) check(g, w, h);
        const [s] = g.suggerimenti();
        if (s && step % 4) g.mossaAutomatica(s.src);
        else g.distribuisciCarte();
      }
    }
  });
}

test('a pile that holds cards is never left off the table', () => {
  for (const { nome } of VARIANTI) {
    const g = new Partita(nome, { seed: 5 });
    for (let step = 0; step < 30; step++) {
      const { piles } = layout(g, 1016, 660);
      for (let p = 0; p < g.numMazzetti; p++) assert.ok(g.vuoto(p) || piles[p], `${nome}: pile ${p}`);
      const [s] = g.suggerimenti();
      if (s) g.mossaAutomatica(s.src);
      else g.distribuisciCarte();
    }
  }
});

test('adjusted rules fit too', () => {
  const extremes = [
    ['Spider', { decks: 4, slots: 14 }], ['Gypsy', { jokers: 8, slots: 20 }], ['Free Cell', { decks: 3, tmps: 12, slots: 12 }],
    ["Michael's Fantasy", { slots: 30, faceup: 12, facedown: 10 }], ['Royal Cotillion', { tmps: 12, slots: 20 }],
    ["Baker's Dozen", { slots: 2 }], ['Calculation', { faceup: 12 }],
  ];
  for (const [nome, options] of extremes) {
    let g;
    try {
      g = new Partita(nome, { ...options, seed: 1 });
    } catch {
      continue; // the page reports rules that cannot be dealt
    }
    for (const [w, h] of SIZES) check(g, w, h);
  }
});
