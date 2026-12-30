// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Italian and English. The help text is our own HTML.

const ARCADE = '<a href="https://github.com/linkingtechnologies/libre-arcade" target="_blank" rel="noopener">Libre Arcade</a>';

export const TEXT = {
  it: {
    seats: ['Tu', 'Est', 'Nord', 'Ovest'],
    contracts: ['Passo', 'Presa', 'Guardia', 'Guardia senza', 'Guardia contro'],
    court: { 11: 'F', 12: 'C', 13: 'D', 14: 'R' },
    rankName: { 1: 'Asso', 11: 'Fante', 12: 'Cavallo', 13: 'Donna', 14: 'Re' },
    of: { C: 'di fiori', D: 'di quadri', S: 'di picche', H: 'di cuori' },
    suit: { C: 'fiori', D: 'quadri', S: 'picche', H: 'cuori' },
    trump: 'Atout',
    excuse: 'Scusa',
    dog: 'Il cane',
    help: 'Regole e crediti',
    newMatch: 'Nuova partita',
    menu: 'Menu',
    subtitle: 'Il tarocco francese a quattro',
    deck: 'Mazzo',
    decks: { cardpics: 'Marsiglia', drawn: 'Semplice' },
    play: 'Gioca',
    resume: 'Torna alla partita',
    opponents: 'Avversari',
    levels: { easy: 'Facile', normal: 'Normale', hard: 'Difficile' },
    levelNext: 'I nuovi avversari arrivano dalla prossima mano',
    confirmNew: 'Azzerare i punteggi e ricominciare?',
    language: 'English',
    close: 'Chiudi',
    continue: 'Continua',
    nextDeal: 'Prossima mano',
    withYou: 'con te',
    yourBid: 'Tocca a te: dichiara',
    onlyRaise: (name, contract) => `${name} ha chiamato ${contract}: puoi solo rilanciare`,
    thinking: (name) => `Tocca a ${name}…`,
    takes: (name, contract) => (name === 'Tu' ? `Hai chiamato ${contract}` : `${name} chiama ${contract}`),
    seeDog: 'Ecco il cane.',
    discardHelp: 'Scarta 6 carte. Re, 1, 21 e Scusa restano in mano.',
    discardButton: (n) => `Scarta ${n} di 6`,
    discardSlam: 'Scarta e annuncia cappotto',
    announceSlam: 'Annuncia cappotto',
    slamAnnounced: 'Cappotto annunciato',
    confirmSlam: 'Annunci il cappotto? Devi fare tutte le 18 prese: se ne manchi una, ogni avversario riceve 200 punti in più.',
    declareHandful: (n, bonus) => `Mostra poignée: ${n} atout (+${bonus})`,
    handfulBy: (name, n) => (name === 'Tu' ? `Hai mostrato ${n} atout` : `${name} mostra ${n} atout`),
    discarding: (name) => `${name} scarta…`,
    shownTrumps: (cards) => `Atout nello scarto: ${cards}`,
    yourTurn: 'Tocca a te',
    tapAgain: 'Tocca di nuovo per giocarla',
    follow: (suit) => `Devi rispondere a ${suit}`,
    mustTrump: (suit) => `Non hai ${suit}: devi giocare un atout`,
    goOver: (top, excuse) => `Devi salire sull'atout ${top}${excuse ? ', o giocare la Scusa' : ''}`,
    underTrump: 'Non puoi salire: gioca un atout',
    winsTrick: (name) => (name === 'Tu' ? 'Prendi tu' : `Prende ${name}`),
    lastTrick: 'Ultima presa',
    trickCount: (n) => `Presa ${n} di 18`,
    passed: 'Passate tutti: mano annullata.',
    made: (name, margin) => (name === 'Tu' ? `Contratto mantenuto di ${margin}` : `${name} mantiene il contratto di ${margin}`),
    failed: (name, margin) => (name === 'Tu' ? `Contratto caduto di ${margin}` : `${name} cade di ${margin}`),
    points: 'Punti presi',
    needed: 'Punti richiesti',
    oudlers: 'Carte chiave (1, 21, Scusa)',
    petit: 'Petit al fondo',
    petitSide: { taker: 'a chi ha chiamato', defence: 'alla difesa' },
    handful: 'Poignée',
    slam: 'Cappotto',
    value: 'Valore',
    thisDeal: 'Mano',
    total: 'Totale',
    aside: (kind) => (kind === 'discard' ? 'Scarto' : 'Cane'),
    helpHtml: `
      <h2>Grugnetto's Tarot</h2>
      <p>Il tarocco francese a quattro: 78 carte, un giocatore che chiama il contratto e gli altri tre alleati contro di lui.</p>
      <h3>La mano</h3>
      <p>18 carte a testa e 6 nel cane. A turno si passa o si rilancia: Presa, Guardia, Guardia senza, Guardia contro.
      Con Presa e Guardia chi chiama prende il cane e scarta 6 carte. Poi 18 prese.</p>
      <h3>Il gioco</h3>
      <p>Si risponde al seme. Chi non può deve giocare un atout, più alto di quelli in tavola se ne ha.
      La Scusa si può giocare quando si vuole e non prende mai.</p>
      <h3>Il conto</h3>
      <p>Le carte chiave sono l'atout 1 (il petit), l'atout 21 e la Scusa. Chi chiama deve fare 56 punti senza carte
      chiave, 51 con una, 41 con due, 36 con tre. Il valore è (25 + differenza) per 1, 2, 4 o 6. Il petit nell'ultima
      presa vale 10 in più, per lo stesso numero.</p>
      <h3>Poignée e cappotto</h3>
      <p>Chi ha 10, 13 o 15 atout può mostrarli prima della sua prima carta: la <b>poignée</b> vale 20, 30 o 40 punti,
      che vanno a chi vince la mano. La Scusa può sostituire un atout mancante.</p>
      <p>Il <b>cappotto</b>, cioè tutte le 18 prese, vale 400 se annunciato e 200 se no; annunciato e mancato costa 200.
      Chi lo annuncia comincia, e la sua Scusa giocata per ultima prende. Se le prese sono tutte della difesa, chi ha
      chiamato paga 200 in più a ciascuno.</p>
      <h3>Comandi</h3>
      <p>Col mouse un clic gioca la carta. Al tocco, il primo la solleva e il secondo la gioca. Il tasto ⚙ torna alla
      schermata di avvio, dove scegli avversari e mazzo.</p>
      <h3>Gli avversari</h3>
      <p><b>Facile</b>: il bot di TarotClub, di Anthony Rabine. Chiama spesso e spesso cade.</p>
      <p><b>Normale</b>: il giocatore di TaroTux, di Marie Tonnelier e Yvan Norsa, da una versione di Benjamin
      Burckhart, Fanny Klipfel e Marie Tonnelier.</p>
      <p><b>Difficile</b>: il giocatore di Tiny 'Nux Tarot, di Élisabeth Henry. Chiama di rado.</p>
      <p>Non annunciano cappotti e non mostrano poignée.</p>
      <h3>Le carte</h3>
      <p><b>Marsiglia</b> usa le carte di cardpics, di Guillaume Weexsteen e Yves Mettier, con gli atout e la Scusa del
      Tarocco di Marsiglia di Jean Dodal. <b>Semplice</b> è disegnato per questa raccolta.</p>
      <p>Portato nel browser da ${ARCADE}.</p>`,
  },
  en: {
    seats: ['You', 'East', 'North', 'West'],
    contracts: ['Pass', 'Petite', 'Guard', 'Guard without', 'Guard against'],
    court: { 11: 'J', 12: 'C', 13: 'Q', 14: 'K' },
    rankName: { 1: 'Ace', 11: 'Jack', 12: 'Knight', 13: 'Queen', 14: 'King' },
    of: { C: 'of clubs', D: 'of diamonds', S: 'of spades', H: 'of hearts' },
    suit: { C: 'clubs', D: 'diamonds', S: 'spades', H: 'hearts' },
    trump: 'Trump',
    excuse: 'Excuse',
    dog: 'The dog',
    help: 'Rules and credits',
    newMatch: 'New match',
    menu: 'Menu',
    subtitle: 'French tarot for four',
    deck: 'Deck',
    decks: { cardpics: 'Marseille', drawn: 'Simple' },
    play: 'Play',
    resume: 'Back to the game',
    opponents: 'Opponents',
    levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
    levelNext: 'The new opponents sit down at the next deal',
    confirmNew: 'Clear the scores and start again?',
    language: 'Italiano',
    close: 'Close',
    continue: 'Continue',
    nextDeal: 'Next deal',
    withYou: 'with you',
    yourBid: 'Your turn to bid',
    onlyRaise: (name, contract) => `${name} called ${contract}: you can only raise`,
    thinking: (name) => `${name} to move…`,
    takes: (name, contract) => (name === 'You' ? `You called ${contract}` : `${name} calls ${contract}`),
    seeDog: 'Here is the dog.',
    discardHelp: 'Discard 6 cards. Kings, the 1, the 21 and the Excuse stay in your hand.',
    discardButton: (n) => `Discard ${n} of 6`,
    discardSlam: 'Discard and announce slam',
    announceSlam: 'Announce slam',
    slamAnnounced: 'Slam announced',
    confirmSlam: 'Announce a slam? You must take all 18 tricks: if you miss one, each defender gets 200 more points.',
    declareHandful: (n, bonus) => `Show handful: ${n} trumps (+${bonus})`,
    handfulBy: (name, n) => (name === 'You' ? `You showed ${n} trumps` : `${name} shows ${n} trumps`),
    discarding: (name) => `${name} is discarding…`,
    shownTrumps: (cards) => `Trumps in the discard: ${cards}`,
    yourTurn: 'Your turn',
    tapAgain: 'Tap again to play it',
    follow: (suit) => `You must follow ${suit}`,
    mustTrump: (suit) => `No ${suit}: you must play a trump`,
    goOver: (top, excuse) => `You must go over trump ${top}${excuse ? ', or play the Excuse' : ''}`,
    underTrump: 'You cannot go over: play a trump',
    winsTrick: (name) => (name === 'You' ? 'You take it' : `${name} takes it`),
    lastTrick: 'Last trick',
    trickCount: (n) => `Trick ${n} of 18`,
    passed: 'Everybody passed: the deal is void.',
    made: (name, margin) => (name === 'You' ? `Contract made by ${margin}` : `${name} makes the contract by ${margin}`),
    failed: (name, margin) => (name === 'You' ? `Contract failed by ${margin}` : `${name} fails by ${margin}`),
    points: 'Points taken',
    needed: 'Points needed',
    oudlers: 'Oudlers (1, 21, Excuse)',
    petit: 'Petit au bout',
    petitSide: { taker: 'to the taker', defence: 'to the defence' },
    handful: 'Handful',
    slam: 'Slam',
    value: 'Value',
    thisDeal: 'Deal',
    total: 'Total',
    aside: (kind) => (kind === 'discard' ? 'Discard' : 'Dog'),
    helpHtml: `
      <h2>Grugnetto's Tarot</h2>
      <p>French tarot for four: 78 cards, one player calling the contract and the other three together against them.</p>
      <h3>The deal</h3>
      <p>18 cards each and 6 in the dog. In turn you pass or raise: Petite, Guard, Guard without, Guard against.
      With Petite and Guard the taker picks up the dog and discards 6. Then 18 tricks.</p>
      <h3>The play</h3>
      <p>Follow suit. If you cannot, you must play a trump, higher than those on the table if you have one.
      The Excuse may be played at any time and never takes a trick.</p>
      <h3>The score</h3>
      <p>The oudlers are trump 1 (the petit), trump 21 and the Excuse. The taker needs 56 points with no oudler, 51
      with one, 41 with two, 36 with three. The value is (25 + difference) times 1, 2, 4 or 6. The petit in the last
      trick is worth 10 more, times the same.</p>
      <h3>Handfuls and slams</h3>
      <p>A player with 10, 13 or 15 trumps may show them before its first card: the <b>handful</b> is worth 20, 30 or
      40 points, which go to whoever wins the deal. The Excuse may stand for a missing trump.</p>
      <p>A <b>slam</b>, all 18 tricks, is worth 400 if announced and 200 if not; announced and missed it costs 200.
      Whoever announces it leads, and their Excuse played last takes the trick. If the defence takes every trick,
      the taker pays each of them 200 more.</p>
      <h3>Controls</h3>
      <p>With a mouse, one click plays a card. By touch, the first tap lifts it and the second plays it. The ⚙ button
      goes back to the start screen, where you choose opponents and deck.</p>
      <h3>The opponents</h3>
      <p><b>Easy</b>: the bot of TarotClub, by Anthony Rabine. It calls often and often fails.</p>
      <p><b>Normal</b>: the player of TaroTux, by Marie Tonnelier and Yvan Norsa, from a version by Benjamin
      Burckhart, Fanny Klipfel and Marie Tonnelier.</p>
      <p><b>Hard</b>: the player of Tiny 'Nux Tarot, by Élisabeth Henry. It seldom calls.</p>
      <p>They announce no slam and show no handful.</p>
      <h3>The cards</h3>
      <p><b>Marseille</b> uses the cards of cardpics, by Guillaume Weexsteen and Yves Mettier, with the trumps and
      Excuse of Jean Dodal's Tarot de Marseille. <b>Simple</b> was drawn for this collection.</p>
      <p>Ported to the browser by ${ARCADE}.</p>`,
  },
};
