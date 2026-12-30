// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// English and Italian. game.js keeps writing the original's own messages, so
// that it can be compared with the original; they are translated here, on their
// way to the screen. In English only the opening message is changed.

export const LANGUAGES = ['en', 'it'];

/** The page's fixed words, by the `data-text` attribute that shows them. */
export const TEXT = {
  en: {
    language: 'Italiano', newGame: 'new game', help: 'help', won: 'won:', lost: 'lost:', pushed: 'pushed:',
    split: 'split', double: 'double down', hit: 'hit', stand: 'stand', yourBet: 'your bet', youHave: 'you have:',
    bet: 'bet', autoplay: 'autoplay', autoplayLabel: 'autoplay: at the start it is off, further is slower',
    yes: 'Yes', no: 'No', why: 'Help', ok: 'OK', insurance: 'Want insurance?', close: 'Close',
    closeTable: 'close the table', confirm: 'Start again? The money and the counts are lost.',
    dealer: 'dealer', player: 'you', faceDown: 'face down', noCards: 'no cards',
    Split: 'Splitting a pair', Double: 'Doubling down', Hard: 'Hit or stand: hard hand', Soft: 'Hit or stand: soft hand',
  },
  it: {
    language: 'English', newGame: 'nuova partita', help: 'aiuto', won: 'vinte:', lost: 'perse:', pushed: 'pari:',
    split: 'dividi', double: 'raddoppia', hit: 'carta', stand: 'stai', yourBet: 'la tua puntata', youHave: 'hai:',
    bet: 'punta', autoplay: 'gioco automatico',
    autoplayLabel: 'gioco automatico: all’inizio è spento, più avanti è più lento',
    yes: 'Sì', no: 'No', why: 'Aiuto', ok: 'OK', insurance: 'Assicurazione?', close: 'Chiudi',
    closeTable: 'chiudi la tabella', confirm: 'Ricominciare? Si perdono i soldi e i conteggi.',
    dealer: 'banco', player: 'tu', faceDown: 'coperta', noCards: 'nessuna carta',
    Split: 'Dividere la coppia', Double: 'Raddoppiare', Hard: 'Carta o stai: mano dura',
    Soft: 'Carta o stai: mano morbida',
  },
};

// The words of the hint tables' cells; numbers and card ranks stay as they are.
const CELLS = {
  your: 'la tua', pair: 'coppia', you: 'tu', have: 'hai', 'Dealer Shows': 'Carta del banco',
  'split if your index is greater': 'dividi se il tuo indice è maggiore',
  '@split (8,8) on 10 only if index < 24': '@ dividi 8,8 contro 10 solo con indice < 24',
  '%split (3,3) on 8 when index < -2 or > 6': '% dividi 3,3 contro 8 con indice < -2 o > 6',
  'double down if your index is greater': 'raddoppia se il tuo indice è maggiore',
  'stand if your index is greater': 'stai se il tuo indice è maggiore',
};

export const cellText = (language, text) => (language === 'it' ? CELLS[text] ?? text : text);

const HANDS = { First: 'Prima', Second: 'Seconda', Third: 'Terza', Fourth: 'Quarta' };
// Strategy.c adds an "s" to a rank's name for the plural.
const RANKS = ['Ace', 'Deuce', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const up = (name) => (name === 'Ace' ? 'un asso' : `un ${RANKS.indexOf(name) + 1}`);
const pair = (name) => (name === 'Ace' ? 'assi' : String(RANKS.indexOf(name) + 1));
const n = '(-?\\d+)';
const money = '\\$([\\d.e+]+)';
const rank = `(${RANKS.join('|')})`;

const rules = (list) => list.map(([pattern, write]) => [new RegExp(`^${pattern}$`), write]);

// Every message of Main.c and Strategy.c.
const ITALIAN = rules([
  ['Click me for clues\\.  Scale on right controls autoplay\\.', () => 'Fai la tua puntata. Premi qui per un consiglio.'],
  ['Make your choice\\.', () => 'Fai la tua scelta.'],
  ['Thank-you for coming', () => 'Soldi finiti: si ricomincia.'],
  ['(First|Second|Third|Fourth) split hand(\\.?)', (hand, dot) => `${HANDS[hand]} mano divisa${dot}`],
  ['Shuffling (\\d+) cards, will bury the first\\.', (cards) => `Mescolo ${cards} carte e scarto la prima.`],
  [`Insurance costs ${money}`, (x) => `L’assicurazione costa $${x}`],
  ['You lost the insurance bet\\.', () => 'Hai perso l’assicurazione.'],
  ['BLACKJACKS push\\.', () => 'Due blackjack: pari.'],
  ['Dealer BLACKJACK!(.*)', (rest) => `Blackjack del banco!${outcome(rest)}`],
  ['BLACKJACK!(.*)', (rest) => `BLACKJACK!${outcome(rest)}`],
  ['You busted\\.(.*)', (rest) => `Hai sballato.${outcome(rest)}`],
  ['Dealer busted\\.(.*)', (rest) => `Il banco ha sballato.${outcome(rest)}`],
  ['Push (\\d+)\'s\\.', (total) => `Pari: ${total} a testa.`],
  ['Dealer has (\\d+), you have (\\d+)\\.(.*)', (a, b, rest) => `Il banco ha ${a}, tu ${b}.${outcome(rest)}`],
  ['Only bet 1 when the index is less than 4', () => 'Con l’indice sotto 4 punta solo 1.'],
  [`Bet index/2 = ${n}/2 = ${n} units\\.`, (a, b) => `Punta metà dell’indice: ${a}/2 = ${b} unità.`],
  [`Yes, since ${n} is greater than 8\\.`, (a) => `Sì: l’indice è ${a}, più di 8.`],
  [`No, since ${n} is not greater than 8\\.`, (a) => `No: l’indice è ${a}, non supera 8.`],
  [`Split, since ${n} is less than 24`, (a) => `Dividi: l’indice è ${a}, meno di 24.`],
  [`Don't split, since ${n} is not less than 24`, (a) => `Non dividere: l’indice è ${a}, almeno 24.`],
  [`Don't split, since ${n} is between -2 and 6`, (a) => `Non dividere: l’indice è ${a}, fra -2 e 6.`],
  [`Always split ${rank}s on ${rank}`, (a, b) => `Dividi sempre la coppia di ${pair(a)} contro ${up(b)}.`],
  [`Never split ${rank}s on ${rank}`, (a, b) => `Non dividere mai la coppia di ${pair(a)} contro ${up(b)}.`],
  [`Split, since ${n} is greater than ${n}`, (a, b) => `Dividi: l’indice è ${a}, più di ${b}.`],
  [`Split, since ${n} is less than ${n}`, (a, b) => `Dividi: l’indice è ${a}, meno di ${b}.`],
  [`Don't split, since ${n} is not greater than ${n}`, (a, b) => `Non dividere: l’indice è ${a}, non supera ${b}.`],
  ['Never double down with BLACKJACK\\.', () => 'Con un blackjack non si raddoppia mai.'],
  [`Always double down (10|11|A,9) on ${rank}`, (a, b) => `Con ${a} raddoppia sempre contro ${up(b)}.`],
  [`Never double down (10|11|A,9) on ${rank}`, (a, b) => `Con ${a} non raddoppiare mai contro ${up(b)}.`],
  [`Double down, since ${n} is greater than ${n}`, (a, b) => `Raddoppia: l’indice è ${a}, più di ${b}.`],
  [`Don't Double down, since ${n} is not greater than ${n}`,
    (a, b) => `Non raddoppiare: l’indice è ${a}, non supera ${b}.`],
  [`Always hit soft ${n}\\.`, (a) => `Con ${a} morbido chiedi sempre carta.`],
  ['Always stand at soft 19 or more\\.', () => 'Da 19 morbido in su stai sempre.'],
  [`Always stand at soft ${n} on ${rank}\\.`, (a, b) => `Con ${a} morbido stai sempre contro ${up(b)}.`],
  [`Always hit soft ${n} on ${rank}\\.`, (a, b) => `Con ${a} morbido chiedi sempre carta contro ${up(b)}.`],
  ['Always stand with hard 18 or more\\.', () => 'Da 18 duro in su stai sempre.'],
  ['Always hit 11 or less\\.', () => 'Fino a 11 chiedi sempre carta.'],
  [`Always stand at hard ${n} on ${rank}\\.`, (a, b) => `Con ${a} duro stai sempre contro ${up(b)}.`],
  [`Always hit hard ${n} on ${rank}\\.`, (a, b) => `Con ${a} duro chiedi sempre carta contro ${up(b)}.`],
  [`Stand, since ${n} is greater than ${n}`, (a, b) => `Stai: l’indice è ${a}, più di ${b}.`],
  [`Hit, since ${n} is not greater than ${n}`, (a, b) => `Carta: l’indice è ${a}, non supera ${b}.`],
]);

const OUTCOMES = rules([
  ['', () => ''],
  [`  You won ${money}`, (x) => `  Vinci $${x}.`],
  [`  You lost ${money}`, (x) => `  Perdi $${x}.`],
  ['  Push, you were insured\\.', () => '  Pari: eri assicurato.'],
]);

function apply(list, text) {
  for (const [pattern, write] of list) {
    const found = text.match(pattern);
    if (found) return write(...found.slice(1));
  }
  return null;
}

// A message with an unknown ending is shown as it is rather than half translated.
function outcome(rest) {
  const written = apply(OUTCOMES, rest);
  return written === null ? rest : written;
}

/** The message in `language`, or null if it is not one the table knows. */
export function translate(language, message) {
  const text = message.trimEnd(); // the original ends some with a new line
  if (language === 'it') return apply(ITALIAN, text);
  if (text.startsWith('Click me')) return 'Place your bet. Press here for a clue.';
  return text;
}

export const shown = (language, message) => translate(language, message) ?? message.trimEnd();

/** The player's choice on this page, else the arcade's, else the browser's. */
export function initialLanguage(stored, browser) {
  const saved = stored.find((value) => LANGUAGES.includes(value));
  return saved ?? (/^it\b/i.test(browser ?? '') ? 'it' : 'en');
}
