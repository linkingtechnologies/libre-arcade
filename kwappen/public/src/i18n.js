// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The English messages are those of the original where it had one.

export const LANGUAGES = ['it', 'en'];

export const TEXT = {
  it: {
    gameMenu: 'Partita', newGame: 'Nuova partita', showRecords: 'Record', clearRecords: 'Cancella i record',
    optionsMenu: 'Opzioni', autoShrink: 'Pausa prima di eliminare', saveOptions: 'Salva le opzioni',
    heraldry: 'Araldica', background1: 'Sfondo 1', background2: 'Sfondo 2',
    help: 'Come si gioca', language: 'English',
    time: 'TEMPO', swap: 'Cambia la pietra 1x', swapped: 'già cambiata',
    target: (n) => `colonna ${n} ▼`, incoming: (name) => `Pietra del computer: ${name}`,
    select: 'Scegli una pietra nelle 4 colonne', place: 'Scegli la colonna in cui metterla',
    rotate: (n) => `Capovolgi la colonna ${n}`,
    cell: (column, row) => `colonna ${column}, riga ${row}`, empty: 'vuota', three: '3 semi uguali in riga',
    gameOver: 'La partita è finita', lose: 'Hai perso, peccato!', won: 'Hai vinto!',
    wonText: (s) => `Tempo: ${s} secondi.`,
    record: (rank) => `Record: posto ${rank}`, enterName: 'Scrivi il tuo nome:',
    recordsTitle: 'Record (secondi)', clearQuestion: 'Cancellare la tabella dei record?', sure: 'Sei sicuro?',
    ok: 'OK', close: 'Chiudi', yes: 'Sì', no: 'No', saved: 'Opzioni salvate.',
    helpTitle: 'Come si gioca',
    goal: 'Riduci le quattro colonne nel minor tempo: vinci quando in ogni colonna resta al massimo una pietra.',
    turn: 'A ogni turno sposta una pietra in cima a una colonna (anche la sua), oppure capovolgi una colonna con i pulsanti 1-4. Poi il computer mette la sua pietra nella colonna indicata dalla freccia. Una volta per turno puoi cambiare la pietra del computer.',
    shrink: 'Spariscono due o più pietre uguali una sull’altra, e le righe di quattro pietre dello stesso seme (♣ ♦ ♥ ♠), anche a catena. Il segno verde «3» indica una riga con tre semi uguali.',
    ending: 'Perdi se, dopo le eliminazioni, una colonna ha 10 o più pietre.',
    controls: 'Mouse o dito: tocca una pietra, poi la colonna. Il tasto destro annulla la scelta.',
    keys: 'Tastiera: frecce e Invio per scegliere e spostare, Esc annulla, 1-4 capovolge, spazio cambia la pietra, N nuova partita, H record, F1 e F2 sfondi.',
    credits: 'KWappen 1.1.5 di Jens Schulz (2004), software libero per KDE, portato nel browser da Libre Arcade. Stemmi e sfondi sono nuovi.',
    creditsLink: 'Crediti', licenceLink: 'Licenza',
  },
  en: {
    gameMenu: 'Game', newGame: 'New game', showRecords: 'Show highscore', clearRecords: 'Clear highscore',
    optionsMenu: 'Options', autoShrink: 'Autoshrink delay', saveOptions: 'Save options',
    heraldry: 'Heraldry', background1: 'Background 1', background2: 'Background 2',
    help: 'How to play', language: 'Italiano',
    time: 'TIME', swap: 'Swap stone 1x', swapped: 'disabled',
    target: (n) => `column ${n} ▼`, incoming: (name) => `Computer stone: ${name}`,
    select: 'Select one stone in the 4 columns', place: 'Select a column for stone move',
    rotate: (n) => `Reverse column ${n}`,
    cell: (column, row) => `column ${column}, row ${row}`, empty: 'empty', three: '3 of one suit in the row',
    gameOver: 'The game is over', lose: 'You lose, sorry!', won: 'You win!',
    wonText: (s) => `Time: ${s} seconds.`,
    record: (rank) => `Highscore position: ${rank}`, enterName: 'Enter your name:',
    recordsTitle: 'Highscore (seconds)', clearQuestion: 'Clear highscore table?', sure: 'Are you sure?',
    ok: 'OK', close: 'Close', yes: 'Yes', no: 'No', saved: 'Options saved.',
    helpTitle: 'How to play',
    goal: 'Reduce the four columns as fast as you can: you win when no column holds more than one stone.',
    turn: 'Each turn, move a stone on top of a column (its own counts), or reverse a column with buttons 1-4. Then the computer puts its stone on the column under the arrow. Once a turn you may swap the computer’s stone.',
    shrink: 'Two or more equal stones upon each other are removed, and so are rows of four stones of one suit (♣ ♦ ♥ ♠), in chains too. A green “3” marks a row with three of one suit.',
    ending: 'You lose if a column has 10 or more stones after the shrink.',
    controls: 'Mouse or finger: pick a stone, then a column. The right button takes the choice back.',
    keys: 'Keys: arrows and Enter to pick and move, Esc to take back, 1-4 reverse, Space swaps the stone, N new game, H highscore, F1 and F2 backgrounds.',
    credits: 'KWappen 1.1.5 by Jens Schulz (2004), free software for KDE, brought to the browser by Libre Arcade. The arms and backgrounds are new.',
    creditsLink: 'Credits', licenceLink: 'Licence',
  },
};
