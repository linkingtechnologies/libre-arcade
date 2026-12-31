// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The words of the window in the two languages of the page. English is the original's.

import { ENGLISH, FRENCH } from './rules.js';

const ITALIAN_RULES = `L'AWELE è un gioco africano noto anche come SUNGO. Il tavoliere ha 2 file di 6 buche, ciascuna con 4 semi all'inizio. La tua fila è quella in basso, quella dell'avversario in alto. Lo scopo è catturare più semi possibile.

Mosse:
I giocatori muovono a turno. Scegli una buca non vuota della tua fila e lasciane cadere i semi, uno per volta, nelle buche successive in senso antiorario. La buca di partenza si salta sempre.

Catture:
Se l'ultimo seme cade in una buca dell'avversario E quella buca contiene 2 o 3 semi (compreso il tuo), i semi sono catturati. La cattura continua nelle buche precedenti finché valgono le due condizioni.

Fine della partita:
se al suo turno un giocatore non può muovere (la sua fila è vuota), cattura tutti i semi rimasti e la partita finisce. Alcune regole la considerano patta: non qui. In genere la partita finisce quando non restano abbastanza semi per catturare. Il programma originale non riconosce la fine della partita.

Il programma: usa una ricerca alfa-beta. Per giocare clicca col primo tasto sulla buca scelta. Con il tasto centrale o destro su una buca vedi dove arriva l'ultimo seme.`;

const WORDS = {
  en: {
    arcade: 'Libre Arcade',
    help: 'Help & credits',
    close: 'Close',
    misc: 'Misc',
    level: 'Level',
    newYou: 'New game (you start)',
    newMe: 'New game (I start)',
    rules: 'Rules',
    french: 'Regles',
    rulesTitle: 'Game rules',
    ok: 'OK',
    yourCaptures: 'Your captures: ',
    myCaptures: 'My captures: ',
    undo: 'UNDO',
    levelLabel: 'Level: ',
    youWin: (you, me) => `You win: ${you} seeds to ${me}.`,
    iWin: (you, me) => `I win: ${me} seeds to ${you}.`,
    draw: (you) => `A draw: ${you} seeds each.`,
    hole: (n, seeds) => `Your hole ${n}: ${seeds} seeds`,
    board: 'The awele board. Keys 1 to 6 play your holes.',
    levels: { BEGINNER: 'Beginner', NOVICE: 'Novice', REGULAR: 'Regular', FAIR: 'Fair', GOOD: 'Good', EXPERT: 'Expert' },
    status: {},
    rulesText: ENGLISH,
  },
  it: {
    arcade: 'Libre Arcade',
    help: 'Aiuto e crediti',
    close: 'Chiudi',
    misc: 'Varie',
    level: 'Livello',
    newYou: 'Nuova partita (inizi tu)',
    newMe: 'Nuova partita (inizio io)',
    rules: 'Regole',
    french: 'Regles',
    rulesTitle: 'Regole del gioco',
    ok: 'OK',
    yourCaptures: 'Le tue prese: ',
    myCaptures: 'Le mie prese: ',
    undo: 'ANNULLA',
    levelLabel: 'Livello: ',
    youWin: (you, me) => `Hai vinto: ${you} semi a ${me}.`,
    iWin: (you, me) => `Ho vinto: ${me} semi a ${you}.`,
    draw: (you) => `Patta: ${you} semi a testa.`,
    hole: (n, seeds) => `Tua buca ${n}: ${seeds} semi`,
    board: 'Il tavoliere. I tasti da 1 a 6 giocano le tue buche.',
    levels: { BEGINNER: 'Principiante', NOVICE: 'Novizio', REGULAR: 'Normale', FAIR: 'Discreto', GOOD: 'Buono', EXPERT: 'Esperto' },
    status: { 'Welcome to AWELE 1.0': 'Benvenuto in AWELE 1.0', 'Your turn': 'Tocca a te', 'thinking ....': 'sto pensando ....' },
    rulesText: ITALIAN_RULES,
  },
};

export const LANGUAGES = Object.keys(WORDS);
export const words = (language) => WORDS[language];
export const FRENCH_TITLE = 'Regles du jeu';
export { FRENCH };

/** The level names as the script has them: capitals. */
export const levelName = (language, name) => (language === 'en' ? name : WORDS[language].levels[name].toUpperCase());

/** The line that says who won, or '' while the game goes on. This line is not in the original. */
export function result(language, you, me) {
  if (you + me !== 48) return '';
  const w = WORDS[language];
  if (you > me) return w.youWin(you, me);
  if (me > you) return w.iWin(you, me);
  return w.draw(you);
}
