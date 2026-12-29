// SPDX-FileCopyrightText: 1993, 1994 Heiko Eissfeldt e Michael Bischoff
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Porting dei file src/r_*.c di XPat2 1.07: le 16 regole, nell'ordine di rulepool.

import * as K from './costanti.js';
import { suggerimentoStandard } from './suggerimenti.js';

// Valori comuni; ogni solitario cambia solo ciò che gli serve.
function regola(r) {
  return {
    abbrev: null,
    variant: 0,
    customizable: 0,
    numcards: 52,
    numstacks: 4,
    numtmps: 0,
    numdecks: 1,
    cardsPerColor: 13,
    numjokers: 0,
    param: [0, 0, 0, 0],
    facedown: 0,
    faceup: 1,
    newgameBits: 0,
    maxscore: 0,
    contatori: [null, null, null, null],
    ...r,
  };
}

// --- Spider ------------------------------------------------------------------

function spiderVinta(g) {
  for (let p = g.primaColonna; p <= g.ultimaColonna; p++) {
    if (g.vuoto(p)) continue;
    if (g.quante(p) !== 13) return false;
    const k = g.ultimaCarta(p);
    if (!g.visibili[k - 12] || g.semeCompleto(p, k) === -1) return false;
  }
  return true;
}

function spiderPunti(g) {
  const r = g.regole;
  let punti = ((r.numcards % r.numslots) + r.numslots * r.facedown) * 10;
  let inColonna = 0;
  let inBase = 0;
  for (let p = g.primaColonna; p <= g.ultimaColonna; p++) {
    let tuttaScoperta = 1;
    for (let j = g.ind[p]; j < g.ultimaCarta(p); j++) {
      if (g.visibili[j] && g.inSequenzaStretta(g.carte[j + 1], g.carte[j])) punti += 2;
      if (!g.visibili[j]) {
        punti -= 10;
        tuttaScoperta = 0;
      }
    }
    punti += tuttaScoperta * 15;
    for (let k = g.ultimaCarta(p); !g.vuoto(p) && k >= g.ind[p] + 12; k--) {
      if (g.visibili[k - 12] && g.semeCompleto(p, k) !== -1) {
        punti += 26;
        inColonna++;
      }
    }
  }
  for (let p = 0; p < r.numstacks; p++) {
    if (!g.vuoto(p)) {
      punti += 50;
      inBase++;
    }
  }
  if (Math.trunc((inColonna + inBase) / 4) === r.numdecks) {
    inColonna -= 3;
    if (inColonna > 0) punti += inColonna * 2;
  }
  return punti;
}

const Spider = regola({
  nome: 'Spider',
  customizable: K.CUSTOM_STD | K.CUSTOM_PARAM0,
  numcards: 104,
  numstacks: 8,
  numslots: 10,
  numdecks: 2,
  facedown: 4,
  moveBits: K.ES_ALL | K.US_R | K.MG_RS | K.ST_13,
  maxscore: 1000,
  vinta: spiderVinta,
  valuta: suggerimentoStandard,
  punteggio: spiderPunti,
  init(r) {
    const regole = [K.DC_NOEMPTY, K.DC_STRONGOK, K.DC_RELAXEDOK];
    if (regole[r.param[0]] === undefined) throw new Error('Spider: param0 deve essere 0, 1 o 2.');
    r.moveBits |= regole[r.param[0]];
  },
});

// --- Gypsy -------------------------------------------------------------------

function gypsyPunti(g) {
  const r = g.regole;
  let punti = 5 * g.ind[r.numstacks];
  for (let p = 0; p < r.numstacks; p++) if (g.quante(p) === 13) punti += 60;
  for (let p = g.primaColonna; p <= g.ultimaColonna; p++) {
    for (let j = g.ind[p]; j < g.ultimaCarta(p); j++) {
      if (g.visibili[j] && g.inSequenzaStretta(g.carte[j + 1], g.carte[j])) punti += 2;
    }
  }
  return Math.max(punti, 0);
}

const Gypsy = regola({
  nome: 'Gypsy',
  customizable: K.CUSTOM_STD,
  numcards: 104,
  numstacks: 8,
  numslots: 8,
  numdecks: 2,
  facedown: 2,
  moveBits: K.ES_ALL | K.US_RA | K.MG_RA | K.DC_ALWAYS | K.ST_ONE | K.STACK_SOURCE,
  maxscore: 1000,
  valuta: suggerimentoStandard,
  punteggio: gypsyPunti,
});

// --- Klondike ----------------------------------------------------------------

const Klondike = regola({
  nome: 'Klondike',
  variant: K.DECK_SOURCE | K.KLONDIKE_DEAL,
  customizable: K.CUSTOM_PARAM0 | K.CUSTOM_PARAM1 | K.CUSTOM_PARAM2,
  numslots: 7,
  param: [0, 3, 1, 0], // basi come sorgente, giri del mazzo, carte per volta
  moveBits: K.ES_KINGS | K.US_RA | K.MG_RA | K.ST_ONE | K.DC_ALWAYS,
  valuta: suggerimentoStandard,
  contatori: [null, K.CONTA_GIRI, null, null],
  init(r) {
    if (r.param[0]) r.moveBits |= K.STACK_SOURCE;
  },
  nuovaPartita(g) {
    const r = g.regole;
    for (let i = 0; i < r.numslots; i++) {
      const p = r.numstacks + i;
      g.ind[p + 1] = g.ind[p] + i + 1;
      g.visibili[g.ind[p + 1] - 1] = 1;
    }
    g.ind[g.tallone] = g.ind[g.scarti];
  },
});

// --- Seahaven Towers e Free Cell ---------------------------------------------

function conCelleLibere(g, src, dst) { // Seahaven_valid()
  if (!g.mossaValidaStandard(src, dst)) return false;
  const r = g.regole;
  if (r.param[0]) return true; // regole rilassate: nessun limite al gruppo
  const da = g.mazzettoDi(src);
  if (g.tipi[da] !== K.COLONNA || g.tipi[dst] !== K.COLONNA) return true;
  let colonneLibere = 0;
  if ((r.moveBits & K.ES_MASK) === K.ES_ALL) {
    for (let p = g.primaColonna; p <= g.ultimaColonna; p++) if (p !== dst && g.vuoto(p)) colonneLibere++;
  }
  const carte = g.ultimaCarta(da) + 1 - src;
  const celleLibere = r.numtmps - (g.ind[g.ultimaColonna + 1 + r.numtmps] - g.ind[g.ultimaColonna + 1]);
  return carte <= (celleLibere + 1) * 2 ** colonneLibere;
}

const Seahaven = regola({
  nome: 'Seahaven',
  titolo: 'Seahaven Towers',
  abbrev: 'st',
  variant: K.NODEAL,
  customizable: K.CUSTOM_STD | K.CUSTOM_PARAM0,
  numslots: 10,
  numtmps: 4,
  faceup: 5,
  moveBits: K.ES_KINGS | K.US_RS | K.MG_RS | K.DC_ALWAYS | K.ST_ONE | K.STACK_SOURCE,
  mossaValida: conCelleLibere,
  valuta: suggerimentoStandard,
});

const FreeCell = regola({
  nome: 'Free Cell',
  abbrev: 'fc',
  variant: K.NODEAL,
  customizable: K.CUSTOM_STD | K.CUSTOM_PARAM0,
  numslots: 8,
  numtmps: 4,
  faceup: 6,
  newgameBits: K.FORCE_SLOTS,
  moveBits: K.ES_ALL | K.US_RA | K.MG_RA | K.DC_ALWAYS | K.ST_ONE | K.STACK_SOURCE,
  mossaValida: conCelleLibere,
  valuta: suggerimentoStandard,
});

// --- Idiot's Delight ---------------------------------------------------------

const IdiotsDelight = regola({
  nome: "Idiot's Delight",
  abbrev: 'id',
  numstacks: 1,
  numslots: 4,
  moveBits: K.ES_ALL | K.US_NONE | K.MG_NONE | K.DC_ALWAYS | K.ST_ONE,
  vinta(g) {
    return g.vuoto(g.tallone) && g.ultimaCarta(g.ultimaColonna) - g.primaCarta(g.primaColonna) === 3;
  },
  mossaValida(g, src, dst) {
    if (g.tipi[g.mazzettoDi(src)] !== K.COLONNA) return false;
    if (g.tipi[dst] === K.COLONNA) return g.vuoto(dst);
    if (g.tipi[dst] !== K.BASE) return false;
    // Si scarta una carta se un'altra colonna mostra una più alta dello stesso seme.
    const questa = g.carte[src];
    const rango = (c) => (12 + K.valore(c)) % 13; // l'asso è la carta più alta
    for (let p = g.primaColonna; p <= g.ultimaColonna; p++) {
      const quella = g.carta(g.ultimaCarta(p));
      if (K.seme(quella) === K.seme(questa) && rango(quella) > rango(questa)) return true;
    }
    return false;
  },
});

// --- Monte Carlo -------------------------------------------------------------

function monteCarloDistribuisci(g) {
  const conta = g.numeroMosse;
  g.registra(K.INIZIO_GRUPPO);
  let scrivi = g.primaColonna;
  for (let leggi = g.primaColonna; leggi <= g.ultimaColonna; leggi++) {
    const n = g.quante(leggi);
    if (n === 1) {
      if (leggi !== scrivi) g.registra(g.sposta(g.primaCarta(leggi), scrivi));
      scrivi++;
    } else if (n > 1) {
      g.registra(g.sposta(g.primaCarta(leggi), 0));
    }
  }
  let nuove = 0;
  while (scrivi <= g.ultimaColonna && !g.vuoto(g.tallone)) {
    g.registra(g.sposta(g.ultimaCarta(g.tallone), scrivi++));
    nuove++;
  }
  if (nuove) g.registra((K.PENALITA | nuove) >>> 0);
  g.numeroMosse = conta;
  return K.FINE_GRUPPO;
}

const MonteCarlo = regola({
  nome: 'Monte Carlo',
  abbrev: 'mc',
  variant: K.HINTS_LESSER,
  numslots: 25,
  param: [0, 5, 0, 0], // colonne della griglia
  newgameBits: K.SLOTS_SAME,
  moveBits: K.ST_NONE | K.MG_NONE,
  altreCarte(g) {
    let buco = false;
    for (let p = g.primaColonna; p <= g.ultimaColonna; p++) {
      const n = g.quante(p);
      if (n === 0) buco = true;
      else if (n > 1 || buco) return true;
    }
    return false;
  },
  distribuisciAltre: monteCarloDistribuisci,
  mossaValida(g, src, dst) {
    const da = g.mazzettoDi(src);
    if (g.quante(da) !== 1 || g.quante(dst) !== 1) return false;
    if (g.tipi[da] !== K.COLONNA || g.tipi[dst] !== K.COLONNA) return false;
    if (K.valore(g.carte[src]) !== K.valore(g.carte[g.ultimaCarta(dst)])) return false;
    const lato = g.regole.param[1];
    const a = da - g.primaColonna;
    const b = dst - g.primaColonna;
    // Le due carte devono toccarsi, anche in diagonale.
    return Math.abs((a % lato) - (b % lato)) <= 1 && Math.abs(Math.trunc(a / lato) - Math.trunc(b / lato)) <= 1;
  },
});

// --- Midnight Oil ------------------------------------------------------------

function midnightDistribuisci(g) {
  const perMazzetto = g.regole.faceup + g.regole.facedown;
  const conta = g.numeroMosse;
  g.contatori[1]++;
  g.registra(K.INIZIO_GRUPPO);
  // Raccoglie tutto nella prima colonna e ridistribuisce a gruppi.
  for (let p = g.primaColonna + 1; p <= g.ultimaColonna; p++) {
    if (!g.vuoto(p)) g.registra(g.sposta(g.primaCarta(p), g.primaColonna));
  }
  for (let p = g.primaColonna; p <= g.ultimaColonna; p++) {
    if (g.quante(p) <= perMazzetto) break;
    g.registra(g.sposta(g.primaCarta(p) + perMazzetto, p + 1));
  }
  g.registra(g.rimescolaColonne(true));
  g.numeroMosse = conta;
  return K.FINE_GRUPPO;
}

const MidnightOil = regola({
  nome: 'Midnight Oil',
  abbrev: 'mo',
  customizable: K.CUSTOM_PARAM1 | K.CUSTOM_PARAM3,
  numslots: 18,
  param: [0, 2, 0, 1], // -, rimescolamenti, -, rotazioni
  faceup: 3,
  newgameBits: K.SEQUENTIAL,
  moveBits: K.ES_NONE | K.US_RS | K.MG_NONE | K.DC_ALWAYS | K.ST_ONE,
  contatori: [null, K.CONTA_RIMESCOLI, null, K.CONTA_ROTAZIONI],
  altreCarte: (g) => g.regole.param[1] > g.contatori[1],
  distribuisciAltre: midnightDistribuisci,
});

// --- Calculation -------------------------------------------------------------

// Valore (1-13) richiesto da ciascuna base: si sale di 1, 2, 3 o 4.
const ORDINE = [1, 2, 3, 4].map((passo) => Array.from({ length: 13 }, (_, i) => ((passo * (i + 1) - 1) % 13) + 1));

const Calculation = regola({
  nome: 'Calculation',
  abbrev: 'calc',
  variant: K.DECK_SOURCE | K.STACKS_MULTI | K.NODEAL,
  customizable: K.CUSTOM_FACEUP,
  numslots: 4,
  moveBits: K.MG_NONE | K.ST_ONE | K.DC_ALWAYS,
  init(r) {
    if (r.faceup >= 13) throw new Error('Calculation: al massimo 12 carte scoperte.');
  },
  nuovaPartita(g) {
    const r = g.regole;
    for (let i = 0; i <= g.scarti; i++) g.ind[i] = r.numstacks * r.faceup;
    g.ind[g.tallone] = r.numcards;
    for (let i = 0; i < r.numstacks; i++) g.ind[i] = i * r.faceup;
    for (let i = 0; i < r.numstacks; i++) {
      for (let j = 0; j < r.faceup; j++) {
        let k = r.numcards;
        do k--;
        while (K.valore(g.carte[k]) !== ORDINE[i & 3][j] - 1);
        const a = i * r.faceup + j;
        [g.carte[a], g.carte[k]] = [g.carte[k], g.carte[a]];
      }
    }
    g.visibili.fill(1);
  },
  mossaValida(g, src, dst) {
    if (g.tipi[dst] === K.BASE) return K.valore(g.carte[src]) + 1 === ORDINE[dst & 3][g.quante(dst)];
    if (g.tipi[dst] === K.COLONNA) return g.tipi[g.mazzettoDi(src)] === K.SCARTI;
    return false;
  },
  valuta(g, src, dst) {
    if (g.tipi[dst] === K.BASE) return 100;
    return g.tipi[dst] === K.COLONNA ? 1 : 0;
  },
});

// --- Canfield e Canfield modificato ------------------------------------------

// Parte comune: la prima carta mescolata apre la sua base e fissa il valore
// di partenza. Restituisce la distribuzione fino alle colonne.
function apriCanfield(g) {
  const r = g.regole;
  const primo = K.seme(g.carte[0]);
  g.valoreBase = K.valore(g.carte[0]);
  let i;
  for (i = 0; i <= primo; i++) g.ind[i] = 0;
  for (; i <= r.numstacks; i++) g.ind[i] = 1;
  for (; i <= r.numstacks + r.numslots; i++) g.ind[i] = 1 + i - r.numstacks;
}

const canfieldPunti = (g) => -52 + 5 * (g.ind[g.regole.numstacks] - g.contatori[1]);

function canfieldInBase(g, src, dst, da) {
  if (src !== g.ultimaCarta(da) || K.seme(g.carte[src]) !== K.seme(dst)) return false;
  if (g.vuoto(dst)) return K.valore(g.carte[src]) === g.valoreBase;
  return K.valore(g.carte[src]) === (1 + K.valore(g.carte[g.ultimaCarta(dst)])) % 13;
}

const baseCanfield = {
  customizable: 0,
  numslots: 4,
  param: [0, 999, 3, 0], // -, giri del mazzo, carte per volta
  moveBits: K.ES_ALL | K.US_RA | K.MG_RA | K.ST_ONE | K.DC_ALWAYS,
  maxscore: 208,
  punteggio: canfieldPunti,
  contatori: [null, K.CONTA_GIRI, null, null],
};

const modCanfield = regola({
  ...baseCanfield,
  nome: 'modCanfield',
  titolo: 'modified Canfield',
  abbrev: 'modcan',
  variant: K.DECK_SOURCE | K.DECK_VISIBLE | K.KLONDIKE_DEAL,
  nuovaPartita(g) {
    g.visibili.fill(1);
    apriCanfield(g);
    g.ind[g.scarti] = 1 + g.regole.numslots;
    g.ind[g.tallone] = 4 + g.regole.numslots; // 3 carte sugli scarti
    g.ind[g.tallone + 1] = g.regole.numcards;
  },
  mossaValida(g, src, dst) {
    const da = g.mazzettoDi(src);
    if (da === dst || g.tipi[da] === K.BASE) return false;
    if (g.tipi[dst] === K.COLONNA) {
      if (g.vuoto(dst)) return da === g.tallone || (g.vuoto(g.tallone) && da === g.scarti);
      if (!g.inSequenzaLarga(g.carte[src], g.carte[g.ultimaCarta(dst)])) return false;
      return !(g.tipi[da] === K.COLONNA && src !== g.primaCarta(da));
    }
    return g.tipi[dst] === K.BASE && canfieldInBase(g, src, dst, da);
  },
});

const Canfield = regola({
  ...baseCanfield,
  nome: 'Canfield',
  variant: K.DECK_SOURCE | K.KLONDIKE_DEAL,
  numtmps: 1, // la riserva di 13 carte
  nuovaPartita(g) {
    const r = g.regole;
    apriCanfield(g);
    g.ind[g.ultimaColonna + 1] = 1 + r.numslots;
    g.ind[g.scarti] = 14 + r.numslots;
    g.ind[g.tallone] = 17 + r.numslots;
    g.ind[g.tallone + 1] = r.numcards;
    for (let i = 0; i <= g.ultimaCarta(g.ultimaColonna); i++) g.visibili[i] = 1;
    for (let i = g.ind[g.scarti] - 1; i < g.ind[g.scarti] + 3; i++) g.visibili[i] = 1;
  },
  mossaValida(g, src, dst) {
    const riserva = g.scarti - 1;
    if (dst === riserva) return false;
    const da = g.mazzettoDi(src);
    if (da === dst || g.tipi[da] === K.BASE) return false;
    if (g.tipi[dst] === K.COLONNA) {
      if (g.vuoto(dst)) return da === riserva || (g.vuoto(riserva) && da === g.scarti);
      const sotto = g.carte[g.ultimaCarta(dst)];
      const sopra = g.carte[src];
      if (!K.eJolly(sotto) && !K.eJolly(sopra)) {
        if (K.valore(sopra) !== (12 + K.valore(sotto)) % 13) return false;
        if (!K.coloriDiversi(sotto, sopra)) return false;
      }
      return !(g.tipi[da] === K.COLONNA && src !== g.primaCarta(da));
    }
    return g.tipi[dst] === K.BASE && canfieldInBase(g, src, dst, da);
  },
});

// --- Michael's Fantasy -------------------------------------------------------

const Michaels = regola({
  nome: "Michael's Fantasy",
  abbrev: 'mf',
  variant: K.NODEAL,
  customizable: K.CUSTOM_PARAM3 | K.CUSTOM_FACEUP | K.CUSTOM_FACEDOWN | K.CUSTOM_SLOTS,
  numslots: 6,
  numtmps: 4,
  param: [0, 0, 0, 5], // -, -, -, rotazioni
  facedown: 3,
  faceup: 5,
  newgameBits: K.FORCE_SLOTS,
  moveBits: K.ES_ALL | K.US_RA | K.MG_RA | K.DC_ALWAYS | K.ST_ONE | K.STACK_SOURCE,
  valuta: suggerimentoStandard,
  contatori: [null, null, null, K.CONTA_ROTAZIONI],
});

// --- Royal Cotillion ---------------------------------------------------------

const Royal = regola({
  nome: 'Royal Cotillion',
  abbrev: 'rc',
  variant: K.DECK_SOURCE | K.DECK_VISIBLE | K.STACKS_MULTI | K.AUTOFILL_TMPS | K.KLONDIKE_DEAL,
  customizable: K.CUSTOM_SLOTS | K.CUSTOM_TMPS | K.CUSTOM_FACEUP | K.CUSTOM_FACEDOWN,
  numcards: 104,
  numstacks: 8,
  numslots: 3,
  numtmps: 12,
  numdecks: 2,
  param: [0, 0, 1, 0],
  faceup: 3,
  moveBits: K.ES_NONE | K.US_NONE | K.MG_NONE | K.ST_ONE | K.DC_ALWAYS,
  nuovaPartita(g) {
    const r = g.regole;
    g.visibili.fill(1);
    for (let i = 0; i <= r.numstacks; i++) g.ind[i] = 0;
    for (let i = 0; i < r.numslots; i++) g.ind[g.primaColonna + i + 1] = (i + 1) * (r.faceup + r.facedown);
    for (let i = g.ultimaColonna + 1; i < g.tallone; i++) g.ind[i + 1] = g.ind[i] + 1;
    g.ind[g.tallone + 1] = r.numcards;
  },
  mossaValida(g, src, dst) {
    const da = g.mazzettoDi(src);
    if (da === dst || g.tipi[da] === K.BASE) return false;
    if (g.tipi[dst] === K.SCARTI) return g.tipi[da] === K.TALLONE;
    if (g.tipi[dst] !== K.BASE) return false;
    if (src !== g.ultimaCarta(da) || g.quante(dst) === 13) return false;
    if (K.seme(g.carte[src]) !== K.seme(dst)) return false;
    // Quattro basi partono dall'asso e quattro dal due, salendo di due.
    if (g.vuoto(dst)) return K.valore(g.carte[src]) === Math.trunc(dst / 4);
    return K.valore(g.carte[src]) === (2 + K.valore(g.carte[g.ultimaCarta(dst)])) % 13;
  },
});

// --- Baker's Dozen -----------------------------------------------------------

const Bakers = regola({
  nome: "Baker's Dozen",
  abbrev: 'bd',
  variant: K.NODEAL,
  customizable: K.CUSTOM_SLOTS,
  numslots: 13,
  faceup: 4,
  limitaColonne: true,
  moveBits: K.ES_NONE | K.US_R | K.MG_NONE | K.DC_ALWAYS | K.ST_ONE | K.STACK_SOURCE,
  valuta: suggerimentoStandard,
  nuovaPartita(g) {
    const r = g.regole;
    g.visibili.fill(1);
    // Con meno di 13 colonne le carte più basse partono già in base.
    const inBase = 13 - r.numslots;
    for (let i = 0; i <= g.primaColonna; i++) g.ind[i] = i * inBase;
    for (let p = g.primaColonna; p <= g.ultimaColonna; p++) g.ind[p + 1] = g.ind[p] + r.facedown + r.faceup;
    g.ind[g.tallone + 1] = r.numcards;
    for (let i = 0; i < r.numcards; i++) {
      while (K.valore(g.carte[i]) < inBase) {
        const c = g.carte[i];
        const j = inBase * K.seme(c) + K.valore(c);
        if (j === i) break;
        g.carte[i] = g.carte[j];
        g.carte[j] = c;
      }
    }
    // I re vanno in fondo alle colonne.
    for (let p = g.primaColonna; p <= g.ultimaColonna; p++) {
      let cambiato;
      do {
        cambiato = false;
        for (let j = g.ind[p]; j < g.ultimaCarta(p); j++) {
          if (K.valore(g.carte[j]) !== K.RE && K.valore(g.carte[j + 1]) === K.RE) {
            [g.carte[j], g.carte[j + 1]] = [g.carte[j + 1], g.carte[j]];
            cambiato = true;
          }
        }
      } while (cambiato);
    }
  },
});

// --- Oonsoo ------------------------------------------------------------------

const stessoValoreSemeSuperiore = (sopra, sotto) =>
  K.valore(sopra) === K.valore(sotto) && K.seme(sopra) > K.seme(sotto);

const Oonsoo = regola({
  nome: 'Oonsoo',
  abbrev: 'oonsoo',
  numcards: 48,
  numstacks: 0,
  numslots: 12,
  cardsPerColor: 12, // niente re
  facedown: 1,
  moveBits: K.ES_CLUBS | K.ST_NONE | K.DC_ALWAYS,
  inGruppo: stessoValoreSemeSuperiore,
  inSequenza: stessoValoreSemeSuperiore,
  vinta(g) {
    for (let p = g.primaColonna; p <= g.ultimaColonna; p++) {
      if (g.quante(p) !== 4 || g.sequenza(p, g.ultimaCarta(p), 0) !== g.primaCarta(p)) return false;
    }
    return true;
  },
});

// --- Blue Moon ---------------------------------------------------------------

const COLONNE = 14;
const rigaDa = (g, r) => g.primaColonna + r * COLONNE;
const inPosto = (g, p) => g.carta(g.ind[p]);

// Scorre i posti di una riga finché le carte seguono in scala dello stesso seme
// e restituisce il primo posto che interrompe la scala.
function fineScala(g, r, visita) {
  let s = rigaDa(g, r) + 1;
  for (; ; s++) {
    if (visita) visita(s);
    if (g.vuoto(s)) break;
    const a = inPosto(g, s);
    const b = inPosto(g, s - 1);
    if (K.seme(a) !== K.seme(b) || K.valore(a) - 1 !== K.valore(b)) break;
  }
  return s;
}

function blueMoonDistribuisci(g) {
  const righe = g.regole.numstacks;
  const conta = g.numeroMosse;
  g.registra(K.INIZIO_GRUPPO);
  // 1. Le carte già in ordine passano temporaneamente sulle basi.
  for (let r = 0; r < righe; r++) {
    for (let s = rigaDa(g, r); ; ) {
      g.registra(g.sposta(g.ind[s], r));
      s++;
      if (g.vuoto(s)) break;
      const cima = g.carte[g.ultimaCarta(r)];
      if (K.seme(cima) !== K.seme(inPosto(g, s)) || K.valore(cima) !== K.valore(inPosto(g, s)) - 1) break;
    }
  }
  // 2. I buchi vanno all'inizio di ogni riga, subito dopo la parte in ordine.
  for (let r = 0; r < righe; r++) {
    const posto = rigaDa(g, r) + g.quante(r);
    if (g.vuoto(posto)) continue;
    let s = 0;
    cerca: for (let i = 0; i < righe; i++) {
      for (s = rigaDa(g, i) + g.quante(i) + 1; s < rigaDa(g, i + 1); s++) {
        if (g.vuoto(s)) break cerca;
      }
    }
    g.registra(g.sposta(g.ind[posto], s));
  }
  // 3. Rimescola il resto e riporta le carte in ordine al loro posto.
  g.registra(g.rimescolaColonne(true));
  g.registra((K.PENALITA | 1) >>> 0);
  for (let r = 0; r < righe; r++) {
    for (let s = rigaDa(g, r) + g.quante(r); --s >= rigaDa(g, r); ) {
      g.registra(g.sposta(g.ultimaCarta(r), s));
    }
  }
  g.contatori[1]++;
  g.numeroMosse = conta;
  return K.FINE_GRUPPO;
}

const BlueMoon = regola({
  nome: 'Blue Moon',
  abbrev: 'bm',
  numslots: 4 * COLONNE,
  moveBits: K.ES_NONE,
  maxscore: 100,
  altreCarte: () => true,
  distribuisciAltre: blueMoonDistribuisci,
  nuovaPartita(g) {
    const righe = g.regole.numstacks;
    g.visibili.fill(1);
    // Una carta per posto, tranne il primo di ogni riga.
    for (let r = 0; r < righe; r++) {
      let s = rigaDa(g, r);
      g.ind[s + 1] = g.ind[s];
      while (++s < rigaDa(g, r + 1)) g.ind[s + 1] = g.ind[s] + 1;
    }
    g.ind[g.tallone + 1] = g.regole.numcards;
    // Gli assi passano nei primi posti.
    for (let r = 0; r < righe; r++) {
      let s = g.primaColonna;
      while (g.vuoto(s) || K.valore(inPosto(g, s)) !== K.ASSO || !((s - g.primaColonna) % COLONNE)) s++;
      g.sposta(g.ind[s], rigaDa(g, r));
    }
  },
  mossaValida(g, src, dst) {
    const da = g.mazzettoDi(src);
    if (g.vuoto(da) || !g.vuoto(dst) || g.vuoto(dst - 1)) return false;
    if (g.tipi[da] !== K.COLONNA || g.tipi[dst] !== K.COLONNA) return false;
    const sinistra = inPosto(g, dst - 1);
    const questa = inPosto(g, da);
    return K.seme(sinistra) === K.seme(questa) && K.valore(sinistra) + 1 === K.valore(questa);
  },
  valuta(g, src, dst) {
    const riga = Math.trunc((dst - g.primaColonna) / COLONNE);
    let v = 100;
    fineScala(g, riga, (s) => {
      if (s === dst) v += 50; // allungare una scala che parte dall'asso
    });
    if (K.valore(inPosto(g, dst - 1)) === K.RE) v -= 20;
    if (K.valore(g.carte[src]) === K.RE && (dst + 1 - g.primaColonna) % COLONNE && g.vuoto(dst + 1)) v -= 20;
    return v;
  },
  vinta(g) {
    for (let r = 0; r < g.regole.numstacks; r++) {
      if (fineScala(g, r) + 1 !== rigaDa(g, r + 1)) return false;
    }
    return true;
  },
  punteggio(g) {
    let v = -10 * g.contatori[1];
    for (let r = 0; r < g.regole.numstacks; r++) {
      const s = fineScala(g, r);
      v += 2 * (s - rigaDa(g, r) - 1);
      if (s + 1 === rigaDa(g, r + 1)) v++;
    }
    return v;
  },
});

export const VARIANTI = [
  Spider, Gypsy, Klondike, Seahaven, FreeCell, IdiotsDelight, MonteCarlo, MidnightOil,
  Calculation, modCanfield, Michaels, Canfield, Royal, Bakers, Oonsoo, BlueMoon,
];

// Some games have no abbreviation: an empty name must not match them.
export const regolaPerNome = (nome) => (nome ? VARIANTI.find((v) => v.nome === nome || v.abbrev === nome) : undefined);
