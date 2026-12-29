// SPDX-FileCopyrightText: 1993, 1994 Heiko Eissfeldt e Michael Bischoff
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Porting di src/util.c di XPat2 1.07 (GPL-2.0-or-later).

// Generatore sottrattivo (Knuth, algoritmo A): 55 valori, ritardo 24, modulo 1e9.
// Deve dare la stessa sequenza dell'originale: il numero della partita è il seme.

export const PRANDMAX = 1000000000;

export function creaGeneratore(seme) {
  const arr = new Array(55).fill(0);
  let a = 24;
  let b = 0;

  function prand() {
    if (a-- === 0) a = 54;
    if (b-- === 0) b = 54;
    let t = (arr[a] - arr[b]) % PRANDMAX;
    if (t < 0) t += PRANDMAX;
    arr[a] = t;
    return t;
  }

  let ultimo = seme;
  let prossimo = 1;
  arr[0] = seme;
  for (let i = 1; i < 55; i++) {
    const ii = (21 * i) % 55;
    arr[ii] = prossimo;
    prossimo = ultimo - prossimo;
    if (prossimo < 0) prossimo += PRANDMAX;
    ultimo = arr[ii];
  }
  a = 0;
  b = 24;
  for (let i = 0; i < 165; i++) prand();

  return {
    prand,
    // myrand() di moves.c con rng = 1: un intero in [0, limite).
    sotto: (limite) => Math.trunc((prand() / PRANDMAX) * limite),
  };
}
