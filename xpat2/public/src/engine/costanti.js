// SPDX-FileCopyrightText: 1993, 1994 Heiko Eissfeldt e Michael Bischoff
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Valori di src/xpat.h e src/xpatgame.h di XPat2 1.07.

// Tipi di mazzetto.
export const BASE = 0; // "stack": dove si sale per seme
export const COLONNA = 1; // "slot"
export const SCARTI = 2; // "faceup deck"
export const TALLONE = 3; // "facedown deck"
export const CELLA = 4; // "tmp"

// Carta = intero: seme nei due bit bassi (fiori, picche, cuori, quadri), valore sopra.
export const ASSO = 0;
export const RE = 12;
export const JOLLY = 60;
export const seme = (c) => c & 3;
export const valore = (c) => c >> 2;
export const eJolly = (c) => c >= JOLLY;
export const coloriDiversi = (a, b) => ((a ^ b) & 2) !== 0;

export const MAXMAZZETTI = 63;
export const MAXCARTE = 504;

// rules.variant
export const DECK_SOURCE = 0x0001;
export const HINTS_LESSER = 0x0002;
export const STACKS_MULTI = 0x0004;
export const NODEAL = 0x0008;
export const DECK_VISIBLE = 0x0010;
export const AUTOFILL_TMPS = 0x0020;
export const KLONDIKE_DEAL = 0x0040;

// rules.customizable
export const CUSTOM_DECKS = 0x001;
export const CUSTOM_SLOTS = 0x002;
export const CUSTOM_FACEUP = 0x004;
export const CUSTOM_FACEDOWN = 0x008;
export const CUSTOM_JOKERS = 0x010;
export const CUSTOM_TMPS = 0x020;
export const CUSTOM_STD = 0x03f;
export const CUSTOM_PARAM0 = 0x040;
export const CUSTOM_PARAM1 = 0x080;
export const CUSTOM_PARAM2 = 0x100;
export const CUSTOM_PARAM3 = 0x200;

// rules.newgame_bits
export const SEQUENTIAL = 0x0200;
export const SLOTS_SAME = 0x0400;
export const FORCE_SLOTS = 0x0800;

// rules.move_bits: colonne vuote, colonne occupate, gruppi, distribuzione, basi.
export const ES_MASK = 0x0003;
export const ES_NONE = 0x0000;
export const ES_KINGS = 0x0001;
export const ES_ALL = 0x0002;
export const ES_CLUBS = 0x0003;
export const US_MASK = 0x000c;
export const US_NONE = 0x0000;
export const US_RS = 0x0004;
export const US_RA = 0x0008;
export const US_R = 0x000c;
export const MG_MASK = 0x0030;
export const MG_NONE = 0x0000;
export const MG_RS = 0x0010;
export const MG_RA = 0x0020;
export const MG_R = 0x0030;
export const DC_MASK = 0x00c0;
export const DC_ALWAYS = 0x0000;
export const DC_NOEMPTY = 0x0040;
export const DC_STRONGOK = 0x0080;
export const DC_RELAXEDOK = 0x00c0;
export const ST_MASK = 0x0300;
export const ST_NONE = 0x0000;
export const ST_ONE = 0x0100;
export const ST_13 = 0x0200;
export const STACK_SOURCE = 0x4000;

// A cosa serve il contatore corrispondente a ciascun parametro (paramstring).
export const CONTA_RIMESCOLI = 'rimescoli';
export const CONTA_GIRI = 'giri';
export const CONTA_ROTAZIONI = 'rotazioni';

// Mosse: 32 bit, mossa nella metà bassa e mossa inversa in quella alta.
export const mossa = (sorgente, destinazione) => sorgente | (destinazione << 9);
export const sorgenteDi = (m) => m & 511;
export const destinazioneDi = (m) => (m >>> 9) & 63;
export const SCOPERTA = 0x8000;
export const SPECIALE = 0x80008000;
export const MASCHERA_SPECIALE = 0xffff8000;
export const ARGOMENTI = 0x7fff;
export const INIZIO_GRUPPO = 0xfff08000;
export const FINE_GRUPPO = 0xfff18000;
export const PENALITA = 0xfff28000;
export const RUOTA_SU = 0xfff38000;
export const RUOTA_GIU = 0xfff48000;
export const RIMESCOLA = 0xfff58000;
export const CARTE_NUOVE = 0xffff8000;
export const eSpeciale = (m) => (m & SPECIALE) >>> 0 === SPECIALE;
export const tipoSpeciale = (m) => (m & MASCHERA_SPECIALE) >>> 0;
