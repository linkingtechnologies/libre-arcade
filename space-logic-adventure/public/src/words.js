// SPDX-FileCopyrightText: 2017 Jakub Młokosiewicz (the English texts)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (the Italian texts)
// SPDX-License-Identifier: MIT
//
// The words the game draws. The title of the game and the level codes are the same in both languages.

export const WORDS = {
  en: {
    menu: {
      tryAgain: 'try again', newGame: 'start new game', code: 'enter level code', credits: 'credits', quit: 'quit',
    },
    levelCode: 'LEVEL CODE: ',
    toStart: 'PRESS ENTER/SPACEBAR TO START',
    messages: [], // the English ones are in data/levels/_list.txt
    finished: 'LEVEL FINISHED',
    lost: 'YOU LOST',
    congratulations: 'CONGRATULATIONS',
    allFinished: 'YOU FINISHED ALL LEVELS',
    toMenu: 'PRESS ENTER/SPACEBAR TO GO BACK TO MENU',
    credits: {
      idea: 'idea, coding, levels', graphics: 'graphical assets', adapted: '(adapted by the author)', font: 'font',
      by: 'by', and: 'and', music: 'music, sound effects',
    },
  },
  it: {
    menu: {
      tryAgain: 'riprova', newGame: 'nuova partita', code: 'codice livello', credits: 'crediti', quit: 'esci',
    },
    levelCode: 'CODICE LIVELLO: ',
    toStart: 'PREMI INVIO O SPAZIO PER INIZIARE',
    messages: [
      'Attento, le caselle spariscono!',
      'Un po’ di pratica con le curve.',
      'Le caselle rosse si possono disattivare.',
      'Sulle caselle gialle puoi passare più volte.',
      'Le caselle viola ti teletrasportano... altrove.',
      'Questo dovrebbe essere facile.',
      'Per la prima volta, qualcosa di impegnativo.',
    ],
    finished: 'LIVELLO SUPERATO',
    lost: 'HAI PERSO',
    congratulations: 'COMPLIMENTI',
    allFinished: 'HAI SUPERATO TUTTI I LIVELLI',
    toMenu: 'PREMI INVIO O SPAZIO PER TORNARE AL MENU',
    credits: {
      idea: 'idea, programma, livelli', graphics: 'grafica', adapted: '(adattata dall’autore)', font: 'carattere',
      by: 'di', and: 'e', music: 'musica ed effetti',
    },
  },
};
