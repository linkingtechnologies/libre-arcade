// SPDX-FileCopyrightText: 1999 Pascal Georges
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The short messages are the original's, with an Italian translation; welcome and help are new.

export const TEXT = {
  en: {
    newGame: 'New game', options: 'Options', help: 'Help', target: 'Target', act: 'Act', level: 'level', sound: 'Sound',
    difficulty: 'Difficulty', viewSize: 'View size', boardSize: 'Board size', animation: 'Animation',
    difficulties: ['easy', 'normal', 'hard'], speeds: ['slow', 'normal', 'fast', 'very fast'],
    actions: ['Water', 'Land', 'Mine'],
    restarts: 'The first three start the level again.',
    over: 'Game over !\nstart a new game',
    won: 'Linux Penguin !',
    stuck: 'You are walled in.\nThere is water all around you and no land left, so nothing can happen any more.',
    welcome: 'Catch the penguin at the top of the board.\n\nMove one square at a time with the arrows or the number keys: after each step the enemies move too.\n\nHelp explains how to stop them.',
    welcomeTouch: 'Catch the penguin at the top of the board.\n\nTap a square next to you, or use the arrows: after each step the enemies move too.\n\nHelp explains how to stop them.',
    helpText: [
      'Reach the penguin. If an enemy reaches you first, the game is over. Orange ones chase you, yellow ones sometimes, blue ones wander. From the square next to you they strike even across water.',
      'To stop them, press Target, pick a square next to you and press Act: it becomes water or land, or gets a mine. This costs no turn. The button in the middle changes what you place.',
      'Nobody walks on water, and a mine kills whoever steps on it, you too. Dollar signs give points and more to place. To get to the penguin you may need to fill water with land.',
      'Keyboard: arrows or 1 to 9 to move, Space for the target, Enter to change, 0 to act, N for a new game.',
    ],
    about: 'By Pascal Georges, 1999. Browser version by Libre Arcade, GPL. The penguin is Tux, by Larry Ewing, made with The GIMP.',
    credits: 'Credits', licence: 'Licence',
    status: (s) => `Level ${s.level}, score ${s.score}, water ${s.stock[0]}, land ${s.stock[1]}, mines ${s.stock[2]}`,
  },
  it: {
    newGame: 'Nuova partita', options: 'Opzioni', help: 'Aiuto', target: 'Mirino', act: 'Usa', level: 'livello', sound: 'Suono',
    difficulty: 'Difficoltà', viewSize: 'Area visibile', boardSize: 'Griglia', animation: 'Animazione',
    difficulties: ['facile', 'normale', 'difficile'], speeds: ['lenta', 'normale', 'veloce', 'velocissima'],
    actions: ['Acqua', 'Terra', 'Mina'],
    restarts: 'Le prime tre ricominciano il livello.',
    over: 'Partita finita!\nSe ne comincia una nuova',
    won: 'Pinguino di Linux!',
    stuck: 'Sei murato.\nHai acqua tutto intorno e niente più terra: non può succedere altro.',
    welcome: 'Prendi il pinguino in cima alla griglia.\n\nMuoviti di una casella con le frecce o i numeri: dopo ogni passo muovono anche i nemici.\n\nIn Aiuto c’è come fermarli.',
    welcomeTouch: 'Prendi il pinguino in cima alla griglia.\n\nTocca una casella vicina o usa le frecce: dopo ogni passo muovono anche i nemici.\n\nIn Aiuto c’è come fermarli.',
    helpText: [
      'Raggiungi il pinguino. Se prima un nemico raggiunge te, la partita è persa. Gli arancioni ti inseguono, i gialli a volte, i blu vagano. Dalla casella accanto ti colpiscono anche attraverso l’acqua.',
      'Per fermarli premi Mirino, scegli una casella vicina e premi Usa: diventa acqua o terra, oppure ci posi una mina. Non costa un turno. Il pulsante in mezzo cambia cosa posi.',
      'Sull’acqua non cammina nessuno, e la mina uccide chi la calpesta, anche te. I dollari danno punti e altro da posare. Per arrivare al pinguino può servire riempire l’acqua di terra.',
      'Tastiera: frecce o 1–9 per muoverti, Spazio per il mirino, Invio per cambiare, 0 per usare, N nuova partita.',
    ],
    about: 'Di Pascal Georges, 1999. Versione per browser di Libre Arcade, GPL. Il pinguino è Tux, di Larry Ewing, fatto con The GIMP.',
    credits: 'Crediti', licence: 'Licenza',
    status: (s) => `Livello ${s.level}, punti ${s.score}, acqua ${s.stock[0]}, terra ${s.stock[1]}, mine ${s.stock[2]}`,
  },
};
