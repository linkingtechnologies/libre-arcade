// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Every word the page shows, except the help text (in index.html, one block per
// language). The words drawn on the canvas use the original bitmap fonts, which
// hold ASCII only; render.js builds the grave accents out of those same fonts.
// The English canvas words are the original ones: keep them as they are.

export const LANGUAGES = ['en', 'it'];

export const TEXT = {
  en: {
    // canvas
    newGame: 'New Game', options: 'Options', highScores: 'High Scores', help: 'Help', arcade: 'Libre Arcade',
    startGame: 'Start Game', skillLevel: 'Skill Level:', gravity: 'Gravity:', playerName: 'Player Name: ', back: 'Back',
    blockSet: 'Block Set:', corners: 'Corner Style:', symbols: 'Symbols:', fading: 'Fading Effect:', sound: 'Sound:',
    skills: ['Kids', 'Easy', 'Normal', 'Hard', 'Very Hard', 'Insane'],
    blockNames: ['Bricks', 'Beveled', 'Snake Skin', 'Pyramids', 'Circles', 'Brushed Metal'],
    gravityState: ['Off', 'On'], symbolsState: ['Off', 'On'], fadingState: ['Off', 'On'], cornerState: ['Square', 'Rounded'],
    hudNewGame: 'New Game', pause: 'Pause', unpause: 'Unpause', exit: 'Exit',
    skill: 'Skill:', level: 'Level:', score: 'Score:', bonus: 'Bonus:',
    exitQuestion: 'Exit game? ', newQuestion: 'Start a new game? ', shortNewQuestion: 'New game? ', yes: 'yes', no: 'no',
    bonusStage: { ticks: 'Applying time bonus...', combo: 'Applying combo bonus...', noWrong: 'Applying no wrong moves bonus...', done: '' },
    paused: 'Game Paused', gameOver: 'Game Over', bestTime: 'Best Time:',
    // page
    otherLanguage: 'Italiano', symbolsButton: 'Symbols', symbolsTitle: 'Show a shape on each colour (Y)', helpButton: 'Help',
    screen: 'Twin Distress game screen', marksGroup: 'Which mouse button a tap stands for', tapCounts: 'a tap counts as',
    scoresHeading: 'High Scores', skillField: 'Skill Level', gravityField: 'Gravity', off: 'Off', on: 'On',
    bestScores: 'Best Scores', bestTimes: 'Best Times', name: 'Name', scoreColumn: 'Score', levelColumn: 'Level', timeColumn: 'Time',
    close: 'Close', nameHeading: 'Player name', ok: 'OK',
    loadError: (reason) => `The graphics could not be loaded (${reason}). Serve this folder over HTTP.`,
  },
  it: {
    newGame: 'Nuova partita', options: 'Opzioni', highScores: 'Record', help: 'Aiuto', arcade: 'Libre Arcade',
    startGame: 'Inizia', skillLevel: 'Difficoltà:', gravity: 'Gravità:', playerName: 'Nome: ', back: 'Indietro',
    blockSet: 'Blocchi:', corners: 'Angoli:', symbols: 'Simboli:', fading: 'Dissolvenza:', sound: 'Audio:',
    skills: ['Bambini', 'Facile', 'Normale', 'Difficile', 'Estremo', 'Folle'],
    blockNames: ['Mattoni', 'Smussati', 'Serpente', 'Piramidi', 'Cerchi', 'Metallo'],
    gravityState: ['Spenta', 'Attiva'], symbolsState: ['Spenti', 'Attivi'], fadingState: ['Spenta', 'Attiva'], cornerState: ['Vivi', 'Tondi'],
    hudNewGame: 'Nuova', pause: 'Pausa', unpause: 'Riprendi', exit: 'Esci',
    skill: 'Modo:', level: 'Livello:', score: 'Punti:', bonus: 'Bonus:',
    exitQuestion: 'Uscire? ', newQuestion: 'Nuova partita? ', shortNewQuestion: 'Nuova partita? ', yes: 'sì', no: 'no',
    bonusStage: { ticks: 'Bonus tempo...', combo: 'Bonus coppie...', noWrong: 'Bonus senza errori...', done: '' },
    paused: 'Gioco in pausa', gameOver: 'Fine partita', bestTime: 'Miglior tempo:',
    otherLanguage: 'English', symbolsButton: 'Simboli', symbolsTitle: 'Mostra una forma su ogni colore (Y)', helpButton: 'Aiuto',
    screen: 'Schermo di gioco di Twin Distress', marksGroup: 'A quale tasto del mouse corrisponde un tocco', tapCounts: 'il tocco vale',
    scoresHeading: 'Record', skillField: 'Difficoltà', gravityField: 'Gravità', off: 'Spenta', on: 'Attiva',
    bestScores: 'Punteggi migliori', bestTimes: 'Tempi migliori', name: 'Nome', scoreColumn: 'Punti', levelColumn: 'Livello', timeColumn: 'Tempo',
    close: 'Chiudi', nameHeading: 'Nome del giocatore', ok: 'OK',
    loadError: (reason) => `Impossibile caricare la grafica (${reason}). Servi questa cartella via HTTP.`,
  },
};
