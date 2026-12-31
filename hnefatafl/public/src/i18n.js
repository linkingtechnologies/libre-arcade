// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The words of the page. The original speaks English and Swedish in a text console; this page has
// its own controls and speaks English and Italian.

export const LANGUAGES = ['en', 'it'];

const WORDS = {
  en: {
    arcade: 'Libre Arcade', help: 'Help & credits', close: 'Close',
    variant: 'Game', white: 'White', black: 'Black', person: 'You', computer: 'Computer',
    level: 'Level', newGame: 'New game', undo: 'Undo', board: 'Board',
    groups: { main: 'Hnefatafl and its family', walker: 'Damian Walker’s reconstructions', kingless: 'Without a king' },
    layout: { cross: 'cross', diamond: 'diamond' },
    toMove: { white: 'White to move.', black: 'Black to move.' },
    thinking: { white: 'White is thinking…', black: 'Black is thinking…' },
    wins: { white: 'White wins', black: 'Black wins' },
    reason: { escape: 'the king got away', taken: 'the king is taken', stuck: 'the other side cannot move' },
    refused: 'That piece cannot go there.',
    notYours: 'It is not that piece’s turn.',
    first: { white: 'White moves first.', black: 'Black moves first.' },
    exit: { corners: 'The king must reach a corner.', edge: 'The king must reach the edge.' },
    king: {
      four: 'Black takes the king by surrounding him on four sides.',
      two: 'The king is taken like any other piece, between two enemies.',
      twoThrone: 'The king is taken between two enemies; on or next to the middle square it takes four.',
    },
    kingless: 'Capture pieces until your opponent cannot move.',
    untouchable: 'The crossed pieces cannot be captured.',
  },
  it: {
    arcade: 'Libre Arcade', help: 'Istruzioni e crediti', close: 'Chiudi',
    variant: 'Gioco', white: 'Bianco', black: 'Nero', person: 'Tu', computer: 'Computer',
    level: 'Livello', newGame: 'Nuova partita', undo: 'Annulla', board: 'Tavoliere',
    groups: { main: 'Hnefatafl e famiglia', walker: 'Ricostruzioni di Damian Walker', kingless: 'Senza re' },
    layout: { cross: 'a croce', diamond: 'a rombo' },
    toMove: { white: 'Muove il bianco.', black: 'Muove il nero.' },
    thinking: { white: 'Il bianco sta pensando…', black: 'Il nero sta pensando…' },
    wins: { white: 'Vince il bianco', black: 'Vince il nero' },
    reason: { escape: 'il re è fuggito', taken: 'il re è preso', stuck: 'l’avversario non può muovere' },
    refused: 'Quel pezzo non può andare lì.',
    notYours: 'Non è il turno di quel pezzo.',
    first: { white: 'Comincia il bianco.', black: 'Comincia il nero.' },
    exit: { corners: 'Il re deve raggiungere un angolo.', edge: 'Il re deve raggiungere il bordo.' },
    king: {
      four: 'Il nero prende il re circondandolo sui quattro lati.',
      two: 'Il re si prende come gli altri pezzi, fra due nemici.',
      twoThrone: 'Il re si prende fra due nemici; sulla casella centrale o accanto ne servono quattro.',
    },
    kingless: 'Cattura pezzi finché l’avversario non può più muovere.',
    untouchable: 'I pezzi con la croce non si possono catturare.',
  },
};

export const words = (language) => WORDS[language] ?? WORDS.en;

export function describe(language, facts) {
  const say = words(language);
  const parts = [say.first[facts.first]];
  if (facts.exit) parts.push(say.exit[facts.exit], say.king[facts.king]);
  else parts.push(say.kingless);
  if (facts.untouchable) parts.push(say.untouchable);
  return parts.join(' ');
}
