// SPDX-FileCopyrightText: 1993, 1994 Heiko Eissfeldt e Michael Bischoff
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Porting di src/moves.c, src/rules.c e della parte di comandi di src/commands.c
// di XPat2 1.07 (GPL-2.0-or-later). La corrispondenza funzione per funzione è in
// specs/port-map.md.

import * as K from './costanti.js';
import { creaGeneratore, PRANDMAX } from './rng.js';
import { suggerimenti, suggerimentoStandard } from './suggerimenti.js';
import { regolaPerNome } from './varianti.js';

const PERSONALIZZAZIONI = [
  // [nome dell'opzione, bit, campo nelle regole, minimo ammesso]
  ['jokers', K.CUSTOM_JOKERS, 'numjokers', 0],
  ['param0', K.CUSTOM_PARAM0, 0, 0],
  ['param1', K.CUSTOM_PARAM1, 1, 0],
  ['param2', K.CUSTOM_PARAM2, 2, 1],
  ['param3', K.CUSTOM_PARAM3, 3, 0],
  ['faceup', K.CUSTOM_FACEUP, 'faceup', 0],
  ['facedown', K.CUSTOM_FACEDOWN, 'facedown', 0],
  ['slots', K.CUSTOM_SLOTS, 'numslots', 1],
  ['decks', K.CUSTOM_DECKS, 'numdecks', 1],
  ['tmps', K.CUSTOM_TMPS, 'numtmps', 0],
];

// new_rules(): copia le regole standard e applica le personalizzazioni permesse.
function preparaRegole(nome, opzioni) {
  const base = regolaPerNome(nome);
  if (!base) throw new Error(`Solitario sconosciuto: ${nome}`);
  const r = { ...base, param: [...base.param], personalizzate: {} };

  for (const [opzione, bit, campo, minimo] of PERSONALIZZAZIONI) {
    const v = opzioni[opzione];
    if (v === undefined || !(r.customizable & bit)) continue;
    if (!Number.isInteger(v) || v < minimo) continue;
    const attuale = typeof campo === 'number' ? r.param[campo] : r[campo];
    if (v === attuale) continue;
    if (typeof campo === 'number') r.param[campo] = v;
    else r[campo] = v;
    r.personalizzate[opzione] = v;
    // Come nell'originale: con regole cambiate il punteggio massimo è ignoto.
    if (opzione !== 'param3' && opzione !== 'tmps') r.maxscore = 0;
  }

  if (r.numstacks >= 4) r.numstacks = r.numdecks * 4;
  r.numcards = r.cardsPerColor * 4 * r.numdecks + r.numjokers;
  // Baker's Dozen limita il numero di colonne prima che nascano i mazzetti.
  if (r.limitaColonne) r.numslots = Math.min(13, Math.max(2, r.numslots));
  if (r.numcards > K.MAXCARTE) throw new Error('Troppe carte.');
  if (r.numslots + r.numstacks + r.numtmps + 3 > K.MAXMAZZETTI) throw new Error('Troppe colonne.');
  if (r.init) r.init(r);
  return r;
}

export class Partita {
  /**
   * @param {string} nome nome o abbreviazione del solitario (vedi varianti.js)
   * @param {object} [opzioni] numero della partita (seed) e regole personalizzate
   */
  constructor(nome, opzioni = {}) {
    const r = preparaRegole(nome, opzioni);
    this.regole = r;

    const tipi = [];
    for (let i = 0; i < r.numstacks; i++) tipi.push(K.BASE);
    for (let i = 0; i < r.numslots; i++) tipi.push(K.COLONNA);
    for (let i = 0; i < r.numtmps; i++) tipi.push(K.CELLA);
    if (r.variant & K.DECK_SOURCE) tipi.push(K.SCARTI);
    tipi.push(K.TALLONE);
    this.tipi = tipi;

    const casuale = opzioni.seed === undefined;
    let n = casuale ? Math.floor(Math.random() * PRANDMAX) : opzioni.seed;
    if (!Number.isSafeInteger(n) || n < 0) throw new Error('Il numero della partita deve essere un intero >= 0.');
    this.seed = n % PRANDMAX;
    this.casuale = casuale;
    this.finita = false;
    this.penalita = 0; // cheat_count
    this.contatori = [0, 0, 0, 0];
    this.mosse = []; // storia, anche oltre il punto corrente (per ripetere)
    this.puntatore = 0; // move_ptr
    this.memorizzate = 0; // stored_moves
    this.numeroMosse = 0; // n_moves
    this.segnalibro = 0;

    this.gen = creaGeneratore(this.seed);
    this.carte = new Array(r.numcards).fill(0);
    this.visibili = new Array(r.numcards).fill(0);
    this.ind = new Array(tipi.length + 1).fill(0);
    this.mescola();
    this.ind[tipi.length] = r.numcards;
    if (r.nuovaPartita) r.nuovaPartita(this);
    else if (r.newgameBits & K.SEQUENTIAL) this.distribuisciInSequenza();
    else this.distribuisci();
    // The original reads past its arrays when the rules ask for more cards than
    // the pack holds (Royal Cotillion with many columns): refuse them instead.
    if (this.ind.some((v, i) => i && v < this.ind[i - 1])) throw new Error('Not enough cards for these rules.');
  }

  // --- accesso ai mazzetti ---------------------------------------------------

  get numMazzetti() { return this.tipi.length; }
  get tallone() { return this.tipi.length - 1; } // IDECK
  get scarti() { return this.tipi.length - 2; } // VDECK
  get primaColonna() { return this.regole.numstacks; }
  get ultimaColonna() { return this.regole.numstacks + this.regole.numslots - 1; }
  primaCarta(p) { return this.ind[p]; }
  ultimaCarta(p) { return this.ind[p + 1] - 1; }
  quante(p) { return this.ind[p + 1] - this.ind[p]; }
  vuoto(p) { return this.ind[p + 1] === this.ind[p]; }

  // L'originale in qualche punto legge la carta "-1": nella struttura C è il
  // campo che precede l'array e vale 1 se il numero è stato estratto a caso.
  carta(i) { return i < 0 ? (this.casuale ? 1 : 0) : this.carte[i]; }

  mazzettoDi(i) { // getpile()
    let p = 0;
    while (i >= this.ind[p + 1]) p++;
    return p;
  }

  // --- distribuzione iniziale ------------------------------------------------

  mescola() { // shuffle()
    const r = this.regole;
    const mazzo = [];
    for (let d = 0; d < r.numdecks; d++) {
      for (let v = 0; v < r.cardsPerColor; v++) {
        for (let c = 0; c < 4; c++) mazzo.push(c + (v << 2));
      }
    }
    for (let c = 0; mazzo.length < r.numcards; c++) mazzo.push(K.JOLLY + c);
    for (let i = r.numcards; i; i--) {
      const v = this.gen.sotto(i);
      this.carte[i - 1] = mazzo.splice(v, 1)[0];
    }
  }

  distribuisci() { // gen_newgame()
    const r = this.regole;
    const extra = new Array(K.MAXMAZZETTI + 1).fill(0);
    if (r.facedown && !r.faceup) {
      r.facedown--;
      r.faceup++;
    }
    const resto = r.newgameBits & K.SLOTS_SAME ? 0 : r.numcards % r.numslots;
    if (r.numcards < resto + r.numslots * (r.faceup + r.facedown)) {
      r.faceup = 1;
      r.facedown = 0;
    }
    if (resto > r.numtmps || r.newgameBits & K.FORCE_SLOTS) {
      ripartisci(extra, this.primaColonna, resto, r.numslots);
    } else {
      ripartisci(extra, this.ultimaColonna + 1, resto, r.numtmps);
    }
    for (let i = 0; i <= this.primaColonna; i++) this.ind[i] = 0;
    let i;
    for (i = this.primaColonna; i <= this.ultimaColonna; i++) {
      this.ind[i + 1] = this.ind[i] + r.facedown + r.faceup + extra[i];
      for (let j = this.ind[i + 1] - r.faceup; j < this.ind[i + 1]; j++) this.visibili[j] = 1;
    }
    while (++i < this.numMazzetti) this.ind[i] = this.ind[i - 1] + extra[i - 1];
    for (let j = this.ind[this.ultimaColonna + 1]; j < this.ind[this.tallone]; j++) this.visibili[j] = 1;
    if (r.variant & K.DECK_VISIBLE) this.visibili[r.numcards - 1] = 1;
    if (!r.facedown) {
      for (let j = this.ind[this.primaColonna]; j < this.ind[this.ultimaColonna + 1]; j++) this.visibili[j] = 1;
    }
  }

  distribuisciInSequenza() { // MO_newgame()
    const r = this.regole;
    let restanti = r.numcards;
    for (let i = 0; i < r.numslots; i++) {
      const qui = Math.min(restanti, r.faceup + r.facedown);
      restanti -= qui;
      const p = r.numstacks + i;
      this.ind[p + 1] = this.ind[p] + qui;
      if (qui) {
        let j = this.ind[p + 1] - 1;
        do this.visibili[j--] = 1;
        while (j >= this.ind[p] + r.facedown);
      }
    }
  }

  // --- validità delle mosse --------------------------------------------------

  inSequenzaLarga(sorgente, destinazione) { // in_relaxed_sequence()
    const r = this.regole;
    if (r.inSequenza) return r.inSequenza(sorgente, destinazione);
    const regola = r.moveBits & K.US_MASK;
    if (regola === K.US_NONE) return false;
    if (K.eJolly(sorgente) || K.eJolly(destinazione)) return true;
    if (K.valore(destinazione) !== 1 + K.valore(sorgente)) return false;
    if (regola === K.US_RS) return K.seme(destinazione) === K.seme(sorgente);
    if (regola === K.US_RA) return K.coloriDiversi(destinazione, sorgente);
    return true;
  }

  inSequenzaStretta(sorgente, destinazione) { // in_strong_sequence()
    const r = this.regole;
    if (r.inGruppo) return r.inGruppo(sorgente, destinazione);
    const regola = r.moveBits & K.MG_MASK;
    if (regola === K.MG_NONE) return false;
    if (K.eJolly(sorgente) || K.eJolly(destinazione)) return true;
    if (K.valore(destinazione) !== 1 + K.valore(sorgente)) return false;
    if (regola === K.MG_RS) return K.seme(destinazione) === K.seme(sorgente);
    if (regola === K.MG_RA) return K.coloriDiversi(destinazione, sorgente);
    return true;
  }

  // slotsequence() / relaxedslotsequence(): da dove parte la sequenza in cima.
  sequenza(p, inizio, fine, larga = false) {
    while (inizio > this.ind[p] && this.visibili[inizio - 1] && inizio !== fine) {
      const ok = larga
        ? this.inSequenzaLarga(this.carte[inizio], this.carte[inizio - 1])
        : this.inSequenzaStretta(this.carte[inizio], this.carte[inizio - 1]);
      if (!ok) break;
      inizio--;
    }
    return inizio;
  }

  sequenzaMassima(p, carta) { // maxsequence(): -1 se non si può prendere nulla
    if (this.vuoto(p)) return -1;
    const r = this.regole;
    switch (this.tipi[p]) {
      case K.BASE:
        return r.moveBits & K.STACK_SOURCE ? this.ultimaCarta(p) : -1;
      case K.CELLA:
        return this.ultimaCarta(p);
      case K.COLONNA:
        return this.sequenza(p, this.ultimaCarta(p), carta);
      case K.SCARTI:
        return r.variant & K.DECK_SOURCE ? this.ultimaCarta(p) : -1;
      default:
        return r.variant & K.DECK_VISIBLE ? this.ultimaCarta(p) : -1;
    }
  }

  semeCompleto(p, i) { // complete_suit()
    if (K.eJolly(this.carte[i]) || K.valore(this.carte[i]) !== K.ASSO) return -1;
    let v = K.ASSO;
    const s = K.seme(this.carte[i]);
    for (let c = this.regole.cardsPerColor - 1; c > 0; c--) {
      if (--i < this.ind[p] || !this.visibili[i]) return -1;
      if (K.valore(this.carte[i]) !== ++v || K.seme(this.carte[i]) !== s) return -1;
    }
    return i;
  }

  portabileInBase(p) { // stackable()
    const i = this.ultimaCarta(p);
    switch (this.regole.moveBits & K.ST_MASK) {
      case K.ST_ONE:
        return K.eJolly(this.carta(i)) ? -1 : i;
      case K.ST_13:
        return this.semeCompleto(p, i);
      default:
        return -1;
    }
  }

  mossaValidaStandard(src, dst) { // default_movevalid()
    const r = this.regole;
    const da = this.mazzettoDi(src);
    if (da === dst) return false;
    if (this.tipi[da] === K.TALLONE) return false;
    if (this.tipi[da] === K.BASE && !(r.moveBits & K.STACK_SOURCE)) return false;
    const sotto = this.vuoto(dst) ? -1 : this.carte[this.ultimaCarta(dst)];
    const sopra = this.carte[src];
    switch (this.tipi[dst]) {
      case K.BASE: {
        if (K.seme(dst) !== K.seme(sopra)) return false;
        const tipo = r.moveBits & K.ST_MASK;
        if (tipo === K.ST_NONE) return false;
        if (tipo === K.ST_ONE && (src !== this.ultimaCarta(da) || K.eJolly(sopra))) return false;
        if (tipo === K.ST_13 && src !== this.semeCompleto(da, this.ultimaCarta(da))) return false;
        const atteso = sotto === -1 ? K.ASSO : 1 + K.valore(sotto);
        return K.valore(this.carte[this.ultimaCarta(da)]) === atteso;
      }
      case K.COLONNA:
        if (sotto !== -1) return this.inSequenzaLarga(sopra, sotto);
        switch (r.moveBits & K.ES_MASK) {
          case K.ES_KINGS: return K.eJolly(sopra) || K.valore(sopra) === K.RE;
          case K.ES_CLUBS: return K.eJolly(sopra) || K.seme(sopra) === 0;
          case K.ES_ALL: return true;
          default: return false;
        }
      case K.CELLA:
        return this.ind[da + 1] - src === 1 && sotto === -1;
      default:
        return false;
    }
  }

  mossaValida(src, dst) { // move_valid()
    if (src < 0) return false;
    return this.regole.mossaValida ? this.regole.mossaValida(this, src, dst) : this.mossaValidaStandard(src, dst);
  }

  // --- spostamento delle carte ----------------------------------------------

  // do_move(): sposta le carte da src in cima al loro mazzetto fino a dst e
  // restituisce la mossa con la sua inversa. Non la registra.
  sposta(src, dst) {
    const { ind, carte, visibili } = this;
    const da = this.mazzettoDi(src);
    if (da === dst) throw new Error('Mossa sullo stesso mazzetto.');
    const n = ind[da + 1] - src;
    let m = K.mossa(src, dst);
    const copre = this.regole.variant & K.DECK_VISIBLE;
    if (src > ind[da] && !visibili[src - 1] && (da !== this.tallone || copre)) {
      visibili[src - 1] = 1;
      m |= K.SCOPERTA;
    }
    const spostate = carte.slice(src, src + n);
    const vis = dst !== this.tallone || copre ? 1 : 0;
    const copia = (a, b) => {
      carte[a] = carte[b];
      visibili[a] = visibili[b];
    };
    if (da < dst) {
      const nuovo = ind[dst + 1] - n;
      m |= K.mossa(nuovo, da) << 16;
      for (let i = src; i < nuovo; i++) copia(i, i + n);
      for (let k = 0; k < n; k++) {
        carte[nuovo + k] = spostate[k];
        visibili[nuovo + k] = vis;
      }
      for (let i = da + 1; i <= dst; i++) ind[i] -= n;
    } else {
      const nuovo = ind[dst + 1];
      m |= K.mossa(nuovo, da) << 16;
      for (let i = src - 1; i >= nuovo; i--) copia(i + n, i);
      for (let k = 0; k < n; k++) {
        carte[nuovo + k] = spostate[k];
        visibili[nuovo + k] = vis;
      }
      for (let i = dst + 1; i <= da; i++) ind[i] += n;
    }
    return m >>> 0;
  }

  ruota(src, inSu) { // RotateUp() / RotateDown()
    const p = this.mazzettoDi(src);
    const { carte } = this;
    const ultima = this.ultimaCarta(p);
    if (inSu) carte.splice(src, ultima - src + 1, carte[ultima], ...carte.slice(src, ultima));
    else carte.splice(src, ultima - src + 1, ...carte.slice(src + 1, ultima + 1), carte[src]);
    this.regole.contatori.forEach((tipo, c) => {
      if (tipo === K.CONTA_ROTAZIONI) this.contatori[c]++;
    });
    return ((inSu ? K.RUOTA_SU : K.RUOTA_GIU) | K.mossa(src, 0)) >>> 0;
  }

  rimescolaColonne(avanti) { // SlotShuffle()
    const inizio = this.ind[this.primaColonna];
    const n = this.ind[this.ultimaColonna + 1] - inizio;
    // Stessa permutazione a ogni rimescolamento: il generatore riparte dal seme.
    const gen = creaGeneratore(this.seed);
    const tab = [];
    for (let i = 0; i < n; i++) tab.push(gen.sotto(n - i) + i);
    const scambia = (i) => {
      const a = inizio + i;
      const b = inizio + tab[i];
      [this.carte[a], this.carte[b]] = [this.carte[b], this.carte[a]];
    };
    if (avanti) for (let i = 0; i < n; i++) scambia(i);
    else for (let i = n - 1; i >= 0; i--) scambia(i);
    return K.RIMESCOLA >>> 0;
  }

  // --- storia: registrare, annullare, ripetere -------------------------------

  registra(m) { // store_move()
    if (this.segnalibro > this.puntatore) this.segnalibro = this.puntatore;
    if (this.regole.variant & K.AUTOFILL_TMPS && !K.eSpeciale(m)) {
      const origine = K.destinazioneDi(m >>> 16);
      if (this.tipi[origine] === K.CELLA && (!this.vuoto(this.tallone) || !this.vuoto(this.scarti))) {
        this.mosse[this.puntatore++] = K.INIZIO_GRUPPO;
        this.mosse[this.puntatore++] = m;
        const fonte = this.vuoto(this.scarti) ? this.tallone : this.scarti;
        this.mosse[this.puntatore++] = this.sposta(this.ultimaCarta(fonte), origine);
        m = K.FINE_GRUPPO;
      }
    }
    this.mosse[this.puntatore] = m;
    this.memorizzate = ++this.puntatore;
    this.numeroMosse++;
    this.controllaVittoria();
  }

  controllaVittoria() { // check_win_game()
    if (this.finita) return;
    const r = this.regole;
    if (r.vinta) {
      if (!r.vinta(this)) return;
    } else if (this.ind[this.primaColonna] !== r.cardsPerColor * r.numstacks) return;
    this.finita = true;
  }

  // Restituisce 0 (niente da annullare), 1, oppure 2 (annullamento penalizzato).
  annulla() { // undo_move()
    let esito = 1;
    if (!this.puntatore) {
      // Annullare subito dopo un "ricomincia" riporta dove si era.
      if (!this.memorizzate) return 0;
      this.vaiA(this.memorizzate);
      return 1;
    }
    let m = this.mosse[--this.puntatore];
    this.numeroMosse--;
    if (K.eSpeciale(m)) {
      switch (K.tipoSpeciale(m)) {
        case K.FINE_GRUPPO: {
          const conta = this.numeroMosse;
          while (this.mosse[this.puntatore - 1] !== K.INIZIO_GRUPPO) {
            if (this.puntatore <= 0) throw new Error('Storia delle mosse non valida.');
            if (this.annulla() === 2) esito = 2;
          }
          this.puntatore--;
          this.numeroMosse = conta;
          return esito;
        }
        case K.PENALITA:
          this.penalita += m & K.ARGOMENTI;
          return 2;
        case K.CARTE_NUOVE: {
          const n = K.destinazioneDi(m);
          this.ritira(n);
          if (!n) return 1;
          this.penalita += n;
          return 2;
        }
        case K.RUOTA_SU:
        case K.RUOTA_GIU:
          // ruota() incrementa il contatore: se ne tolgono due per il netto -1.
          this.regole.contatori.forEach((tipo, c) => {
            if (tipo === K.CONTA_ROTAZIONI) this.contatori[c] -= 2;
          });
          this.ruota(K.sorgenteDi(m), K.tipoSpeciale(m) === K.RUOTA_GIU);
          return 1;
        case K.RIMESCOLA:
          this.rimescolaColonne(false);
          // Correzione rispetto all'originale: il contatore torna indietro.
          this.contatori[1]--;
          return 1;
        default:
          throw new Error('Storia delle mosse non valida.');
      }
    }
    const scoperta = m & K.SCOPERTA;
    m >>>= 16;
    if (scoperta) {
      this.penalita++;
      this.visibili[this.ind[K.destinazioneDi(m) + 1] - 1] = 0;
      esito = 2;
    }
    this.sposta(K.sorgenteDi(m), K.destinazioneDi(m));
    return esito;
  }

  ripeti() { // redo_move()
    let esito = 1;
    if (this.puntatore === this.memorizzate) return 0;
    const m = this.mosse[this.puntatore++];
    this.numeroMosse++;
    if (K.eSpeciale(m)) {
      switch (K.tipoSpeciale(m)) {
        case K.INIZIO_GRUPPO: {
          const conta = this.numeroMosse;
          while (this.mosse[this.puntatore] !== K.FINE_GRUPPO) {
            if (this.puntatore >= this.memorizzate) throw new Error('Storia delle mosse non valida.');
            if (this.ripeti() === 2) esito = 2;
          }
          this.puntatore++;
          this.numeroMosse = conta;
          return esito;
        }
        case K.PENALITA:
          this.penalita -= m & K.ARGOMENTI;
          return 2;
        case K.RUOTA_SU:
        case K.RUOTA_GIU:
          this.ruota(K.sorgenteDi(m), K.tipoSpeciale(m) === K.RUOTA_SU);
          return 1;
        case K.CARTE_NUOVE: {
          const n = K.destinazioneDi(this.carteNuove());
          if (!n) return 1;
          this.penalita -= n;
          return 2;
        }
        case K.RIMESCOLA:
          this.rimescolaColonne(true);
          this.contatori[1]++;
          return 1;
        default:
          throw new Error('Storia delle mosse non valida.');
      }
    }
    if (m & K.SCOPERTA) {
      this.penalita--;
      esito = 2;
    }
    this.sposta(K.sorgenteDi(m), K.destinazioneDi(m));
    return esito;
  }

  vaiA(punto) { // jumpto_movenr()
    if (punto > this.memorizzate || punto < 0) throw new Error('Punto della storia non valido.');
    while (punto > this.puntatore) this.ripeti();
    while (this.puntatore > punto) this.annulla();
  }

  ricomincia() { this.vaiA(0); }
  mettiSegnalibro() { this.segnalibro = this.puntatore; }
  tornaAlSegnalibro() { this.vaiA(this.segnalibro); }

  // --- distribuzione di altre carte ------------------------------------------

  // give_new_cards(): esegue e restituisce la mossa da registrare.
  carteNuove() {
    const r = this.regole;
    if (r.distribuisciAltre) return r.distribuisciAltre(this);
    if (r.variant & K.KLONDIKE_DEAL) {
      const n = Math.min(this.quante(this.tallone), r.param[2]);
      if (n) {
        for (let i = 0; i < n; i++) this.sposta(this.ultimaCarta(this.tallone), this.scarti);
      } else {
        while (!this.vuoto(this.scarti)) this.sposta(this.ultimaCarta(this.scarti), this.tallone);
        this.contatori[1]++;
      }
      return (K.CARTE_NUOVE | K.mossa(0, n)) >>> 0;
    }
    const n = Math.min(this.quante(this.tallone), r.numslots);
    for (let i = 0; i < n; i++) this.sposta(this.ultimaCarta(this.tallone), r.numstacks + i);
    return (K.CARTE_NUOVE | K.mossa(0, n)) >>> 0;
  }

  ritira(n) { // undo_give_cards()
    const r = this.regole;
    if (r.variant & K.KLONDIKE_DEAL) {
      if (!n) {
        while (!this.vuoto(this.tallone)) this.sposta(this.ultimaCarta(this.tallone), this.scarti);
        this.contatori[1]--;
      } else {
        for (let i = 0; i < n; i++) this.sposta(this.ultimaCarta(this.scarti), this.tallone);
      }
      return;
    }
    for (let i = this.primaColonna + n; i !== this.primaColonna; i--) this.sposta(this.ind[i] - 1, this.tallone);
  }

  possoDistribuire() { // check_new_cards()
    const r = this.regole;
    if (r.variant & K.NODEAL) return false;
    if (r.altreCarte) return r.altreCarte(this);
    if (!this.quante(this.tallone)) return false;
    const regola = r.moveBits & K.DC_MASK;
    if (regola === K.DC_ALWAYS) return true;
    let vuote = false;
    for (let p = this.primaColonna; p <= this.ultimaColonna; p++) if (this.vuoto(p)) vuote = true;
    if (!vuote) return true;
    if (regola === K.DC_NOEMPTY) return false;
    for (let p = this.primaColonna; p <= this.ultimaColonna; p++) {
      if (this.vuoto(p)) continue;
      const da = this.sequenza(p, this.ultimaCarta(p), this.primaCarta(p), regola === K.DC_RELAXEDOK);
      if (da !== this.primaCarta(p)) return false;
    }
    return true;
  }

  distribuisciCarte() { // cmd_DealCards(): false se non è possibile
    const r = this.regole;
    if (r.variant & K.NODEAL) return false;
    if (this.vuoto(this.tallone) && r.variant & K.DECK_SOURCE) {
      const c = r.contatori.indexOf(K.CONTA_GIRI);
      if (c >= 0) {
        if (this.contatori[c] === r.param[c]) return false;
        this.registra(this.carteNuove());
        return true;
      }
    }
    if (!this.possoDistribuire()) return false;
    this.registra(this.carteNuove());
    return true;
  }

  // --- comandi del giocatore -------------------------------------------------

  muovi(src, dst) { // tasto centrale: sorgente scelta, poi destinazione
    if (!this.mossaValida(src, dst)) return false;
    this.registra(this.sposta(src, dst));
    return true;
  }

  portaInBase(p) { // move_to_stack()
    if (this.vuoto(p)) return false;
    const src = this.portabileInBase(p);
    if (src === -1) return false;
    for (let i = 0; i < this.regole.numstacks; i++) {
      if (K.seme(i) !== K.seme(this.carte[src])) continue;
      if (this.mossaValida(src, i)) {
        this.registra(this.sposta(src, i));
        return true;
      }
    }
    return false;
  }

  portaTuttoInBase() { // all_to_stack()
    let qualcosa = false;
    let ancora;
    do {
      ancora = false;
      for (let p = 0; p < this.numMazzetti; p++) {
        const tipo = this.tipi[p];
        if ((tipo === K.COLONNA || tipo === K.CELLA || tipo === K.SCARTI) && this.portaInBase(p)) {
          ancora = true;
          qualcosa = true;
        }
      }
    } while (ancora);
    return qualcosa;
  }

  suggerimenti(src) { return suggerimenti(this, src); }
  suggerimentoStandard(src, dst) { return suggerimentoStandard(this, src, dst); }

  mossaAutomatica(src) { // generic_automove()
    const lista = this.suggerimenti(src);
    if (lista.length) {
      this.registra(this.sposta(lista[0].src, lista[0].dst));
      return true;
    }
    const da = this.mazzettoDi(src);
    for (let i = this.numMazzetti - 1; i >= 0; i--) {
      if (i === da) continue;
      if (this.tipi[i] === K.CELLA && this.tipi[da] === K.CELLA) continue;
      if (this.mossaValida(src, i)) {
        this.registra(this.sposta(src, i));
        return true;
      }
    }
    return false;
  }

  clicca(p, carta) { // tasto sinistro su una carta di un mazzetto
    const src = this.sequenzaMassima(p, carta);
    return src >= 0 && this.mossaAutomatica(src);
  }

  // cmd_AllMoves(): applica il suggerimento migliore finché ce n'è uno.
  // L'originale non ha un limite; qui si ferma per non girare all'infinito.
  muoviDaSolo(limite = 500) {
    let fatte = 0;
    while (fatte < limite) {
      const lista = this.suggerimenti();
      if (!lista.length) break;
      this.registra(this.sposta(lista[0].src, lista[0].dst));
      fatte++;
    }
    return fatte;
  }

  rotazioniRimaste() {
    const c = this.regole.contatori.indexOf(K.CONTA_ROTAZIONI);
    return c < 0 ? 0 : this.regole.param[c] - this.contatori[c];
  }

  // Rotazione di un mazzetto attorno a una carta scoperta (Midnight Oil, Michael's).
  ruotaColonna(carta, inSu) {
    if (this.rotazioniRimaste() <= 0) return false;
    if (this.tipi[this.mazzettoDi(carta)] !== K.COLONNA || !this.visibili[carta]) return false;
    this.registra(this.ruota(carta, inSu));
    return true;
  }

  punteggio() { return this.regole.punteggio ? this.regole.punteggio(this) : null; }

  // --- salvataggio -----------------------------------------------------------

  // Come l'originale: numero della partita, regole e mosse, non le posizioni.
  salva() {
    return {
      versione: 1,
      gioco: this.regole.nome,
      seed: this.seed,
      opzioni: { ...this.regole.personalizzate },
      mosse: this.mosse.slice(0, this.memorizzate),
      puntatore: this.puntatore,
      penalita: this.penalita,
      finita: this.finita,
    };
  }

  static carica(dati) {
    if (!dati || dati.versione !== 1 || !Array.isArray(dati.mosse)
      || !Number.isSafeInteger(dati.seed) || !Number.isInteger(dati.puntatore)) throw new Error('Salvataggio non valido.');
    const p = new Partita(dati.gioco, { ...dati.opzioni, seed: dati.seed });
    if (!dati.mosse.every((m) => Number.isInteger(m) && m >= 0 && m <= 0xffffffff)) {
      throw new Error('Salvataggio non valido.');
    }
    p.mosse = [...dati.mosse];
    p.memorizzate = p.mosse.length;
    p.vaiA(dati.puntatore);
    p.segnalibro = p.puntatore;
    p.penalita = dati.penalita;
    p.finita = Boolean(dati.finita);
    return p;
  }
}

// distribute(): sparge `resto` carte in più su `n` mazzetti a partire da `base`.
function ripartisci(extra, base, resto, n) {
  if (!n) return;
  let inverso = 0;
  if (2 * resto > n + 1) {
    resto = n - resto;
    inverso = 1;
  }
  extra.fill(inverso, base, base + n);
  if (!resto) return;
  const passo = Math.trunc((n - 1) / resto) + 1;
  for (let i = 0; i < n; i += passo) {
    extra[base + i] = 1 - inverso;
    if (!--resto) break;
  }
  for (let i = 0; resto; i++) {
    if (extra[base + i] === inverso) {
      extra[base + i] = 1 - inverso;
      resto--;
    }
  }
}
