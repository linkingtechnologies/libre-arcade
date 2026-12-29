// SPDX-FileCopyrightText: 1993, 1994 Heiko Eissfeldt e Michael Bischoff
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Porting di src/hints.c e di std_good_hint() (src/rules.c) di XPat2 1.07.

import * as K from './costanti.js';

const MASSIMO = 256;

// collect_hints(). Senza `scelta` elenca tutte le mosse consigliate; con
// `scelta` (indice di una carta) solo quelle del blocco che parte da lì.
export function suggerimenti(g, scelta) {
  const r = g.regole;
  const tutte = scelta === undefined;
  const lista = [];
  const primo = tutte ? 0 : g.mazzettoDi(scelta);
  const ultimo = tutte ? g.numMazzetti - 1 : primo;

  for (let p = primo; p <= ultimo && lista.length < MASSIMO; p++) {
    if (g.vuoto(p)) continue;
    if (p === g.tallone && !(r.variant & K.DECK_VISIBLE)) continue;
    const sopra = tutte ? g.sequenzaMassima(p, g.primaCarta(p)) : scelta;
    let perBase = -1;
    if (g.tipi[p] !== K.BASE) {
      perBase = g.portabileInBase(p);
      if (!tutte && perBase !== sopra) perBase = -1;
    }
    let giaInBase = false;
    for (let d = 0; d < g.numMazzetti && lista.length < MASSIMO; d++) {
      if (r.variant & K.HINTS_LESSER && p <= d) break;
      if (p === d) continue;
      let src;
      if (g.tipi[d] === K.COLONNA) {
        src = sopra;
        const vuote = r.moveBits & K.ES_MASK;
        if (!g.vuoto(d)) {
          if (K.eJolly(g.carta(g.ultimaCarta(d)))) continue;
        } else if (vuote !== K.ES_NONE) {
          // Se ogni carta può andare in una colonna vuota, non la si consiglia.
          if (vuote === K.ES_ALL) continue;
          if (g.tipi[p] === K.BASE && tutte) continue;
          if (g.tipi[p] === K.COLONNA && g.primaCarta(p) === sopra) continue;
          if (K.eJolly(g.carta(g.ultimaCarta(d)))) continue;
        }
      } else if (g.tipi[d] === K.BASE) {
        if (perBase === -1 || giaInBase) continue;
        src = perBase;
      } else continue; // celle, scarti e tallone non sono mai consigliati

      if (!g.mossaValida(src, d)) continue;
      const valore = r.valuta ? r.valuta(g, src, d) : 100;
      if (!valore) continue;
      if (valore < 2 && tutte) continue;
      if (g.tipi[d] === K.BASE && !(r.variant & K.STACKS_MULTI)) giaInBase = true;
      lista.push({ src, dst: d, valore });
    }
  }
  // Ordinamento stabile, come il qsort di glibc usato per il confronto.
  return lista.sort((a, b) => b.valore - a.valore);
}

export function suggerimentoStandard(g, src, dst) { // std_good_hint()
  const r = g.regole;
  const da = g.mazzettoDi(src);
  const daBase = da < r.numstacks;
  let v;
  if (daBase) v = 1;
  // L'originale controlla ST_13 nel campo sbagliato (variant invece di
  // move_bits): il premio di 10000 non scatta mai. Conservato così.
  else if (dst < r.numstacks) v = (r.variant & K.ST_MASK) === K.ST_13 ? 10000 : 30;
  else v = 15;

  const sottoPrecedente = () => K.valore(g.carta(src - 1)) - 1;

  if (g.tipi[dst] === K.COLONNA) {
    const gruppi = r.moveBits & K.MG_MASK;
    if (gruppi === K.MG_RS) {
      if (K.seme(g.carta(src)) === K.seme(g.carta(g.ultimaCarta(dst)))) v += 15;
      else if (K.valore(g.carta(src)) === sottoPrecedente()) v -= 15;
      else v += K.valore(g.carta(src));
    } else if (gruppi === K.MG_NONE) {
      v -= K.valore(g.carta(src)) === sottoPrecedente() ? 15 : 10;
    }
  }

  if (g.tipi[da] === K.COLONNA) {
    if (g.ind[da] === src) {
      switch (r.moveBits & K.ES_MASK) {
        case K.ES_NONE: v -= 10; break;
        case K.ES_ALL: v += 100; break;
        default: v += 10;
      }
    } else if (!g.visibili[src - 1]) v += 10;
  }
  return Math.max(v, 1);
}
