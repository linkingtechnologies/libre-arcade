// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Every rule the settings screen offers must either deal or be refused cleanly.

import test from 'node:test';
import assert from 'node:assert/strict';
import { Partita } from '../public/src/engine/partita.js';
import { VARIANTI } from '../public/src/engine/varianti.js';

// Same limits as the form in src/ui/app.js.
const LIMITS = { decks: [1, 4], slots: [1, 30], faceup: [0, 12], facedown: [0, 10], jokers: [0, 8], tmps: [0, 12], param0: [0, 2], param1: [0, 99], param2: [1, 13], param3: [0, 99] };

test('random adjusted rules keep every card exactly once', () => {
  let x = 1;
  const next = (n) => (x = (x * 48271) % 2147483647) % n;
  let dealt = 0;
  for (const { nome } of VARIANTI) {
    for (let i = 0; i < 150; i++) {
      const options = { seed: i };
      for (const [key, [min, max]] of Object.entries(LIMITS)) if (next(3) === 0) options[key] = min + next(max - min + 1);
      let g;
      try {
        g = new Partita(nome, options);
      } catch (error) {
        assert.ok(error.message, nome);
        continue;
      }
      dealt++;
      for (let step = 0; step < 20; step++) {
        const [s] = g.suggerimenti();
        if (s && step % 3) g.mossaAutomatica(s.src);
        else g.distribuisciCarte();
      }
      const where = `${nome} ${JSON.stringify(options)}`;
      assert.equal(g.carte.length, g.regole.numcards, where);
      assert.ok(g.carte.every((c) => Number.isInteger(c)), where);
      assert.equal(g.ind[g.numMazzetti], g.regole.numcards, where);
      assert.ok(g.ind.every((v, k) => k === 0 || v >= g.ind[k - 1]), where);
    }
  }
  assert.ok(dealt > 1000);
});
