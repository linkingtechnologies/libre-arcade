// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Interface strings and short rules, in English and Italian. The rules are
// written from what the engine does.

export const TEXT = {
  en: {
    games: 'Games', rules: 'Rules', settings: 'Settings', newGame: 'New', restart: 'Restart', undo: 'Undo', redo: 'Redo',
    hint: 'Hint', deal: 'Deal', reshuffle: 'Reshuffle', collect: 'To stacks', up: 'Rotate ↑', down: 'Rotate ↓',
    close: 'Close', deck: 'Cards', deckAuto: 'Automatic', deckClassic: 'Classic', deckWoodcut: 'Woodcut', deckLarge: 'Large index',
    dealShort: 'Deal no.', oneTap: 'One tap moves the card (as in the original)', number: 'Deal number', play: 'Play this number',
    auto: 'Play the suggested moves', mark: 'Set bookmark', goMark: 'Back to bookmark', custom: 'Rules of this game',
    apply: 'Apply and deal', standard: 'Standard rules', score: 'Score', moves: 'Moves', penalties: 'Penalties', stock: 'Stock',
    redeals: 'Redeals left', shuffles: 'Reshuffles left', rotations: 'Rotations left', won: 'You won!',
    noHint: 'No suggestion. There may still be a legal move.', noMove: 'That card has nowhere to go.',
    noDeal: 'No cards can be dealt now.', badRules: 'These rules cannot be dealt.', marked: 'Bookmark set.',
    lost: 'The saved game could not be read; a new one was dealt.',
    decks: 'Decks', slots: 'Columns', faceup: 'Face-up cards per column', facedown: 'Face-down cards per column',
    jokers: 'Jokers', tmps: 'Free cells',
    spider0: 'Dealing while a column is empty', spiderNever: 'Not allowed',
    spiderSuit: 'If each column is one run in one suit', spiderAny: 'If each column is one run, any suit',
    klondike0: 'Cards may leave the stacks', redealCount: 'Passes through the stock', turn: 'Cards turned each time',
    relaxed: 'No limit on the size of a moved group', shuffleCount: 'Reshuffles', rotationCount: 'Rotations',
    credits: 'Credits', creditsLink: 'Licences and details',
    creditsText: 'XPat2 by Heiko Eißfeldt and Michael Bischoff (1993-2000), free software, brought to the browser from its original code by Libre Arcade. Cards: letele/playing-cards and SONDLecT/woodcut-cards, CC0.',
    turned: 'On this screen the four rows are drawn as columns, with the Aces at the top: “left of” reads as “above”.',
    help: 'Tap a card, then where to put it. Tap it again to let the game choose. Dragging works too.',
  },
  it: {
    games: 'Giochi', rules: 'Regole', settings: 'Opzioni', newGame: 'Nuova', restart: 'Ricomincia', undo: 'Annulla', redo: 'Ripeti',
    hint: 'Consiglio', deal: 'Distribuisci', reshuffle: 'Rimescola', collect: 'Alle basi', up: 'Ruota ↑', down: 'Ruota ↓',
    close: 'Chiudi', deck: 'Carte', deckAuto: 'Automatico', deckClassic: 'Classico', deckWoodcut: 'Incisione', deckLarge: 'Indici grandi',
    dealShort: 'Partita n.', oneTap: 'Un tocco muove la carta (come nell’originale)', number: 'Numero della partita', play: 'Gioca questo numero',
    auto: 'Esegui le mosse consigliate', mark: 'Metti segnalibro', goMark: 'Torna al segnalibro', custom: 'Regole di questo gioco',
    apply: 'Applica e distribuisci', standard: 'Regole standard', score: 'Punti', moves: 'Mosse', penalties: 'Penalità', stock: 'Tallone',
    redeals: 'Giri rimasti', shuffles: 'Rimescolate rimaste', rotations: 'Rotazioni rimaste', won: 'Hai vinto!',
    noHint: 'Nessun consiglio. Una mossa lecita potrebbe esserci ancora.', noMove: 'Quella carta non ha dove andare.',
    noDeal: 'Ora non si possono distribuire carte.', badRules: 'Con queste regole non si può distribuire.', marked: 'Segnalibro messo.',
    lost: 'La partita salvata non è leggibile: ne è stata distribuita una nuova.',
    decks: 'Mazzi', slots: 'Colonne', faceup: 'Carte scoperte per colonna', facedown: 'Carte coperte per colonna',
    jokers: 'Jolly', tmps: 'Celle libere',
    spider0: 'Distribuire con una colonna vuota', spiderNever: 'Non si può',
    spiderSuit: 'Se ogni colonna è una sola scala dello stesso seme', spiderAny: 'Se ogni colonna è una sola scala, di qualsiasi seme',
    klondike0: 'Le carte possono lasciare le basi', redealCount: 'Giri del tallone', turn: 'Carte girate ogni volta',
    relaxed: 'Nessun limite al gruppo spostato', shuffleCount: 'Rimescolate', rotationCount: 'Rotazioni',
    credits: 'Crediti', creditsLink: 'Licenze e dettagli',
    creditsText: 'XPat2 di Heiko Eißfeldt e Michael Bischoff (1993-2000), software libero, portato nel browser da Libre Arcade dal suo codice originale. Carte: letele/playing-cards e SONDLecT/woodcut-cards, CC0.',
    turned: 'Su questo schermo le quattro righe sono disegnate in colonna, con gli Assi in alto: «a sinistra» si legge «sopra».',
    help: 'Tocca una carta, poi dove metterla. Toccala di nuovo per far scegliere al gioco. Si può anche trascinare.',
  },
};

// Label of each adjustable parameter, by game.
export const PARAM_LABELS = {
  Spider: { param0: 'spider0' },
  Klondike: { param0: 'klondike0', param1: 'redealCount', param2: 'turn' },
  Seahaven: { param0: 'relaxed' },
  'Free Cell': { param0: 'relaxed' },
  'Midnight Oil': { param1: 'shuffleCount', param3: 'rotationCount' },
  "Michael's Fantasy": { param3: 'rotationCount' },
};

export const RULES = {
  Spider: {
    en: 'Two decks, ten columns. Build columns downwards, any suit; only a run of one suit moves as a group. A complete run from King to Ace in one suit goes to a stack. Deal adds one card to every column, and empty columns must be filled first.',
    it: 'Due mazzi, dieci colonne. Nelle colonne si scende di valore con qualsiasi seme; insieme si sposta solo una sequenza dello stesso seme. Una sequenza completa da Re ad Asso dello stesso seme va in una base. Distribuisci mette una carta su ogni colonna, ma prima le colonne vuote vanno riempite.',
  },
  Gypsy: {
    en: 'Two decks, eight columns. Build downwards in alternating colours; any card may fill an empty column. Stacks go up by suit from the Ace. Deal adds one card to every column.',
    it: 'Due mazzi, otto colonne. Si scende alternando i colori; una colonna vuota accetta qualsiasi carta. Le basi salgono per seme dall’Asso. Distribuisci mette una carta su ogni colonna.',
  },
  Klondike: {
    en: 'Seven columns. Build downwards in alternating colours; only Kings fill empty columns. Stacks go up by suit from the Ace. Turn cards from the stock; the number of passes is limited.',
    it: 'Sette colonne. Si scende alternando i colori; solo i Re entrano in una colonna vuota. Le basi salgono per seme dall’Asso. Si girano carte dal tallone; i giri sono limitati.',
  },
  Seahaven: {
    en: 'Ten columns of five cards and four free cells. Build downwards in the same suit; only Kings fill empty columns. The size of a moved group depends on the free cells.',
    it: 'Dieci colonne di cinque carte e quattro celle. Si scende nello stesso seme; solo i Re entrano in una colonna vuota. Quante carte si spostano insieme dipende dalle celle libere.',
  },
  'Free Cell': {
    en: 'Eight columns, all cards face up, four free cells. Build downwards in alternating colours; any card may fill an empty column. The size of a moved group depends on the free cells and empty columns. Deal numbers are not Microsoft’s.',
    it: 'Otto colonne, tutte le carte scoperte, quattro celle. Si scende alternando i colori; una colonna vuota accetta qualsiasi carta. Quante carte si spostano insieme dipende da celle e colonne libere. I numeri delle partite non sono quelli di Microsoft.',
  },
  "Idiot's Delight": {
    en: 'Four columns. Discard a top card to the stack when another column shows a higher card of the same suit (Ace is highest). Any top card may move to an empty column. Deal adds a card to every column. Win by leaving only the four Aces.',
    it: 'Quattro colonne. Si scarta una carta in cima quando un’altra colonna ne mostra una più alta dello stesso seme (l’Asso è la più alta). Qualsiasi carta in cima può andare in una colonna vuota. Distribuisci mette una carta su ogni colonna. Si vince lasciando solo i quattro Assi.',
  },
  'Monte Carlo': {
    en: 'A 5 × 5 grid. Remove two cards of the same rank that touch, also diagonally: move one onto the other. Deal closes the gaps and adds cards from the stock.',
    it: 'Una griglia 5 × 5. Si tolgono due carte dello stesso valore che si toccano, anche in diagonale: si porta una sull’altra. Distribuisci chiude i buchi e aggiunge carte dal tallone.',
  },
  'Midnight Oil': {
    en: 'Eighteen columns of three. Build downwards in the same suit; empty columns stay empty. Stacks go up by suit from the Ace. You may reshuffle twice and rotate a column once.',
    it: 'Diciotto colonne di tre carte. Si scende nello stesso seme; le colonne vuote restano vuote. Le basi salgono per seme dall’Asso. Si può rimescolare due volte e ruotare una colonna una volta.',
  },
  Calculation: {
    en: 'Four stacks, counting up by one, two, three and four (King, then Ace, follow on). Play the top card of the discard pile to a stack or a column; cards on columns go only to stacks. The stacks show the next rank wanted.',
    it: 'Quattro basi che salgono di uno, due, tre e quattro (dopo il Re si ricomincia dall’Asso). La carta in cima agli scarti va su una base o in una colonna; dalle colonne si va solo alle basi. Ogni base mostra il valore che aspetta.',
  },
  modCanfield: {
    en: 'The first card sets the base rank of the stacks, which go up by suit and wrap round. Build columns downwards in alternating colours. All cards are visible. Empty columns take the top of the stock.',
    it: 'La prima carta fissa il valore di partenza delle basi, che salgono per seme e ricominciano dopo il Re. Nelle colonne si scende alternando i colori. Le carte sono tutte visibili. Le colonne vuote si riempiono dal tallone.',
  },
  "Michael's Fantasy": {
    en: 'Six columns and four free cells. Build downwards in alternating colours; any card may fill an empty column. You may rotate a column around a face-up card five times.',
    it: 'Sei colonne e quattro celle. Si scende alternando i colori; una colonna vuota accetta qualsiasi carta. Cinque volte si può ruotare una colonna attorno a una carta scoperta.',
  },
  Canfield: {
    en: 'A reserve of 13 cards and four columns. The first card sets the base rank of the stacks. Build columns downwards in alternating colours, wrapping from Ace to King. Empty columns are filled from the reserve. Turn three cards at a time.',
    it: 'Una riserva di 13 carte e quattro colonne. La prima carta fissa il valore di partenza delle basi. Nelle colonne si scende alternando i colori, dall’Asso al Re. Le colonne vuote si riempiono dalla riserva. Si girano tre carte alla volta.',
  },
  'Royal Cotillion': {
    en: 'Two decks. Four stacks start at the Ace and four at the Two, each going up by two in one suit. Play from the reserve, the three columns and the discard pile. A gap in the reserve is filled at once. No moves between columns.',
    it: 'Due mazzi. Quattro basi partono dall’Asso e quattro dal Due, salendo di due in un solo seme. Si gioca dalle riserve, dalle tre colonne e dagli scarti. Un posto vuoto in riserva si riempie subito. Non si sposta da colonna a colonna.',
  },
  "Baker's Dozen": {
    en: 'Thirteen columns of four, Kings at the bottom. Build downwards, any suit, one card at a time; empty columns stay empty. Stacks go up by suit from the Ace.',
    it: 'Tredici colonne di quattro carte, con i Re in fondo. Si scende con qualsiasi seme, una carta alla volta; le colonne vuote restano vuote. Le basi salgono per seme dall’Asso.',
  },
  Oonsoo: {
    en: 'A deck without Kings, twelve columns. A card goes onto another of the same rank and a lower suit (clubs, spades, hearts, diamonds, from low to high). Only clubs fill empty columns. Win with four of a rank in order in every column.',
    it: 'Un mazzo senza Re, dodici colonne. Una carta va su una dello stesso valore e di seme inferiore (in ordine crescente: fiori, picche, cuori, quadri). Nelle colonne vuote entrano solo i fiori. Si vince con i quattro di ogni valore in ordine in una colonna.',
  },
  'Blue Moon': {
    en: 'Four rows, Aces on the left. Move a card into a gap when it follows, in the same suit, the card to the left of the gap. Nothing goes after a King. Reshuffle gathers the cards that are out of sequence and deals them again; each time costs ten points.',
    it: 'Quattro righe, con gli Assi a sinistra. Si porta in un buco la carta che segue, nello stesso seme, quella alla sinistra del buco. Dopo un Re non va nulla. Rimescola raccoglie le carte fuori sequenza e le ridistribuisce; ogni volta costa dieci punti.',
  },
};
