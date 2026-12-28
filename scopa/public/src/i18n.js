// SPDX-FileCopyrightText: 2011 Aldo Cumani
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
// The English rules follow the original game's README and Help screen.

export const STRINGS = {
  en: {
    begin: "Click on a card to begin",
    decks: { milanese: "Milanese", napoletano: "Neapolitan", siciliano: "Sicilian" },
    help: "Help",
    credits: "Credits",
    back: "Back",
    abort: "abort",
    ok: "OK",
    choose: "Choose",
    yes: "Yes",
    no: "No",
    myMove: "My move",
    yourTurn: "Your turn",
    scopa: "Scopa!",
    takes: "{card} takes {cards}.",
    lays: "{card} goes on the table.",
    iPlay: "I play: ",
    youPlay: "You played: ",
    card: "{value} of {suit}",
    values: {
      french: ["ace", "two", "three", "four", "five", "six", "seven", "jack", "queen", "king"],
      italian: ["ace", "two", "three", "four", "five", "six", "seven", "knave", "knight", "king"],
    },
    suits: { french: ["hearts", "diamonds", "spades", "clubs"], italian: ["cups", "coins", "swords", "clubs"] },
    hidden: "face-down card",
    myCards: "My captured cards: {n}, scope: {s}",
    yourCards: "Your captured cards: {n}, scope: {s}",
    deck: "Deck: {n} cards",
    mine: "Mine",
    yours: "Yours",
    colScope: "scope",
    colCards: "cards",
    colCoins: "coins",
    colPrime: "primiera",
    colSettebello: "settebello",
    coinsTitle: "Coins",
    coinsFrench: "Coins (diamonds)",
    primeTitle: "Primiera",
    myScore: "My score: this hand {h} ({p}+{s}), total {t}",
    yourScore: "Your score: this hand {h} ({p}+{s}), total {t}",
    youWin: "YOU WIN!!!",
    iWin: "I WIN!!!",
    tie: "A draw so far. Do you wish to go on?",
    helpTitle: "The game",
    helpText: [
      "Scopa is an old and popular Italian card game, played with 40 cards: ace to seven, then Jack or knave (8), Queen or knight (9) and King (10). The Neapolitan and Sicilian decks have the Italian suits: cups, coins, swords and clubs. In the French-suited Milanese deck they are hearts, diamonds, spades and clubs.",
      "Each round starts with four cards face up on the table and three in each hand. When the hands are empty, three more each are dealt until the deck is finished. Three or four kings on the opening table are shuffled again.",
      "On your turn you play one card. If its value matches a card on the table, or the sum of several, you capture them; if a single card matches you must take that one. If several combinations are possible you choose. A card that cannot capture stays on the table.",
      "Capturing every card on the table is a scopa and scores a point, except with the very last card of the round. What is left at the end goes to whoever captured last.",
      "After each round there is one point for each scopa, for most cards, for most coins, for the best primiera and for the seven of coins. Primiera counts your best card in each suit: seven 21, six 18, ace 16, two to five 12 to 15, figures 10. A missing suit means no primiera.",
      "The first to reach 11 wins. With equal scores you may go on.",
    ],
    howTitle: "How to play",
    howText: [
      "Select a card of your hand. The cards it would capture are framed too; select the same card again to see the other combinations. Confirm with OK.",
      "I then show my move: press OK to accept it.",
      "Keys: 1, 2, 3 choose a card, Enter confirms, Esc twice gives up the game.",
    ],
    creditsTitle: "Credits",
    partOf: "This web version is part of",
    creditsText: [
      "Scopa was designed and written by Aldo Cumani, © 2011, in Inform 6 for the Z-machine, and released under the GNU General Public License.",
      "The Milanese-style cards were drawn by Aldo Cumani from a real deck; he declares the drawings public domain. They are shown here pixel for pixel.",
      "Neapolitan cards: cut from a photo by Florixc on Wikimedia Commons, public domain.",
      "Sicilian cards: cut from four photos by Matsoftware on Wikimedia Commons, CC BY-SA 3.0; the cut cards are under the same licence. The backs of the Neapolitan and Sicilian decks are new.",
      "This web version, © 2026 Umberto Bresciani, is GPL-3.0-or-later. It keeps the original computer player and its way of playing.",
    ],
    source: "Original game on the IF Archive",
  },
  it: {
    begin: "Clicca su una carta per cominciare",
    decks: { milanese: "Milanese", napoletano: "Napoletano", siciliano: "Siciliano" },
    help: "Aiuto",
    credits: "Crediti",
    back: "Indietro",
    abort: "abbandona",
    ok: "OK",
    choose: "Scegli",
    yes: "Sì",
    no: "No",
    myMove: "La mia mossa",
    yourTurn: "Tocca a te",
    scopa: "Scopa!",
    takes: "{card} prende {cards}.",
    lays: "{card} resta sul tavolo.",
    iPlay: "Gioco: ",
    youPlay: "Hai giocato: ",
    card: "{value} di {suit}",
    values: {
      french: ["asso", "due", "tre", "quattro", "cinque", "sei", "sette", "fante", "donna", "re"],
      italian: ["asso", "due", "tre", "quattro", "cinque", "sei", "sette", "fante", "cavallo", "re"],
    },
    suits: { french: ["cuori", "quadri", "picche", "fiori"], italian: ["coppe", "denari", "spade", "bastoni"] },
    hidden: "carta coperta",
    myCards: "Le mie prese: {n} carte, scope: {s}",
    yourCards: "Le tue prese: {n} carte, scope: {s}",
    deck: "Mazzo: {n} carte",
    mine: "Io",
    yours: "Tu",
    colScope: "scope",
    colCards: "carte",
    colCoins: "denari",
    colPrime: "primiera",
    colSettebello: "7 bello",
    coinsTitle: "Denari",
    coinsFrench: "Denari (quadri)",
    primeTitle: "Primiera",
    myScore: "Il mio punteggio: questa mano {h} ({p}+{s}), totale {t}",
    yourScore: "Il tuo punteggio: questa mano {h} ({p}+{s}), totale {t}",
    youWin: "HAI VINTO!!!",
    iWin: "HO VINTO!!!",
    tie: "Per ora è pari. Vuoi continuare?",
    helpTitle: "Il gioco",
    helpText: [
      "La scopa è un antico e popolare gioco di carte italiano, con 40 carte: dall'asso al sette, poi fante (8), cavallo o donna (9) e re (10). I mazzi napoletano e siciliano hanno i semi italiani: coppe, denari, spade e bastoni. Nel milanese, a semi francesi, sono cuori, quadri, picche e fiori.",
      "Ogni mano comincia con quattro carte scoperte sul tavolo e tre a ciascuno. Finite le carte in mano, se ne danno altre tre a testa fino a esaurire il mazzo. Con tre o quattro re sul tavolo all'inizio si rimescola.",
      "Al tuo turno giochi una carta. Se il suo valore è uguale a una carta del tavolo, o alla somma di più carte, le prendi; se c'è una carta singola uguale devi prendere quella. Fra più combinazioni scegli tu. Una carta che non può prendere resta sul tavolo.",
      "Prendere tutte le carte del tavolo è una scopa e vale un punto, tranne che con l'ultima carta della mano. Ciò che resta alla fine va a chi ha preso per ultimo.",
      "A fine mano vale un punto ogni scopa, e uno ciascuno per più carte, più denari, miglior primiera e settebello. La primiera somma la carta migliore di ogni seme: sette 21, sei 18, asso 16, dal due al cinque da 12 a 15, figure 10. Se manca un seme non c'è primiera.",
      "Vince chi arriva per primo a 11. In caso di parità si può continuare.",
    ],
    howTitle: "Come si gioca",
    howText: [
      "Scegli una carta della tua mano. Vengono incorniciate anche le carte che prenderebbe; scegli di nuovo la stessa carta per vedere le altre combinazioni. Conferma con OK.",
      "Poi ti mostro la mia mossa: premi OK per accettarla.",
      "Tastiera: 1, 2, 3 scelgono una carta, Invio conferma, Esc due volte abbandona la partita.",
    ],
    creditsTitle: "Crediti",
    partOf: "Questa versione web fa parte di",
    creditsText: [
      "Scopa è stata ideata e scritta da Aldo Cumani, © 2011, in Inform 6 per la Z-machine, e pubblicata con la GNU General Public License.",
      "Le carte di stile milanese sono state disegnate da Aldo Cumani a partire da un mazzo vero; l'autore dichiara i disegni di pubblico dominio. Qui sono mostrate pixel per pixel.",
      "Carte napoletane: ritagliate da una foto di Florixc su Wikimedia Commons, di pubblico dominio.",
      "Carte siciliane: ritagliate da quattro foto di Matsoftware su Wikimedia Commons, CC BY-SA 3.0; anche le carte ritagliate sono sotto questa licenza. I dorsi dei mazzi napoletano e siciliano sono nuovi.",
      "Questa versione web, © 2026 Umberto Bresciani, è GPL-3.0-or-later. Conserva l'avversario originale e il suo modo di giocare.",
    ],
    source: "Il gioco originale su IF Archive",
  },
};

export const LANGUAGES = Object.keys(STRINGS);

export const format = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);

export function cardName(strings, card, suits = "french") {
  return format(strings.card, {
    value: strings.values[suits][(card - 1) % 10],
    suit: strings.suits[suits][Math.floor((card - 1) / 10)],
  });
}

export function pickLanguage(stored, preferred = []) {
  if (LANGUAGES.includes(stored)) return stored;
  const first = preferred.map((l) => l.slice(0, 2).toLowerCase()).find((l) => LANGUAGES.includes(l));
  return first ?? "en";
}
