// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

import test from 'node:test';
import assert from 'node:assert/strict';
import { Partita } from '../public/src/engine/partita.js';
import { VARIANTI } from '../public/src/engine/varianti.js';

const posizione = (p) => JSON.stringify([p.ind, p.carte, p.visibili, p.contatori]);

// Gioca un po': suggerimento migliore, altrimenti carte nuove.
function gioca(p, passi = 40) {
  for (let i = 0; i < passi; i++) {
    const [s] = p.suggerimenti();
    if (s && i % 5 !== 4) p.mossaAutomatica(s.src);
    else if (!p.distribuisciCarte() && s) p.mossaAutomatica(s.src);
  }
}

test('le varianti sono 16', () => assert.equal(VARIANTI.length, 16));

for (const { nome } of VARIANTI) {
  test(`${nome}: stessa partita dallo stesso numero, ricomincia, salva e carica`, () => {
    const inizio = new Partita(nome, { seed: 42 });
    assert.equal(posizione(inizio), posizione(new Partita(nome, { seed: 42 })));
    assert.equal(inizio.carte.length, inizio.regole.numcards);
    for (let seed = 1; seed <= 10; seed++) {
      const p = new Partita(nome, { seed });
      const partenza = posizione(p);
      gioca(p);
      const arrivo = posizione(p);
      const copia = Partita.carica(JSON.parse(JSON.stringify(p.salva())));
      assert.equal(posizione(copia), arrivo);
      assert.equal(copia.penalita, p.penalita);
      p.ricomincia();
      assert.equal(posizione(p), partenza);
      p.vaiA(p.memorizzate);
      assert.equal(posizione(p), arrivo);
    }
  });
}

test('annulla restituisce il rimescolamento (correzione: Midnight Oil e Blue Moon)', () => {
  for (const nome of ['Midnight Oil', 'Blue Moon']) {
    const p = new Partita(nome, { seed: 3 });
    assert.ok(p.distribuisciCarte());
    assert.equal(p.contatori[1], 1);
    p.annulla();
    assert.equal(p.contatori[1], 0);
    p.ripeti();
    assert.equal(p.contatori[1], 1);
  }
});

test('Calculation: una base piena non accetta altre carte (correzione)', () => {
  const p = new Partita('Calculation', { seed: 1 });
  // Riempie la prima base a mano e prova ogni carta rimasta.
  p.ind.splice(1, p.ind.length - 2, ...new Array(p.ind.length - 2).fill(13));
  for (let i = 13; i < 52; i++) assert.equal(p.mossaValida(i, 0), false);
});

test('regole personalizzate solo dove il solitario le permette', () => {
  assert.equal(new Partita('Klondike', { seed: 1, param2: 3 }).regole.param[2], 3);
  assert.equal(new Partita('Klondike', { seed: 1, slots: 9 }).regole.numslots, 7);
  assert.equal(new Partita('fc', { seed: 1, tmps: 6 }).regole.numtmps, 6);
  assert.throws(() => new Partita('Spider', { seed: 1, param0: 3 }));
  assert.throws(() => new Partita('Nessuno'));
  assert.throws(() => new Partita(null));
  assert.throws(() => new Partita('Klondike', { seed: -1 }));
});

test('un salvataggio non valido viene rifiutato', () => {
  const buono = new Partita('Klondike', { seed: 1 }).salva();
  assert.throws(() => Partita.carica(null));
  assert.throws(() => Partita.carica({ versione: 1, gioco: 'Gypsy', mosse: [5] }));
  assert.throws(() => Partita.carica({ ...buono, versione: 2 }));
  assert.throws(() => Partita.carica({ ...buono, mosse: ['x'] }));
  assert.throws(() => Partita.carica({ ...buono, puntatore: 5 }));
  assert.throws(() => Partita.carica({ ...buono, mosse: [0xfff18000], puntatore: 1 }));
});
