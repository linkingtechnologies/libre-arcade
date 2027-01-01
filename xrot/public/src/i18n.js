// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The words of the page around the game window. Those drawn inside it are in
// words.js.

export const TEXT = {
  en: {
    language: 'Italiano',
    records: 'Best times',
    help: 'Help',
    close: 'Close',
    jump: 'Jump',
    soft: 'Soften',
    speed: 'Speed',
    restart: 'Restart',
    title: 'Title',
    left: 'Turn anticlockwise',
    right: 'Turn clockwise',
    screen: 'The game window',
    yourName: 'Your name for the best times',
    course: 'Course',
    player: 'player',
    none: 'none',
  },
  it: {
    language: 'English',
    records: 'Classifica',
    help: 'Aiuto',
    close: 'Chiudi',
    jump: 'Salta',
    soft: 'Smorza',
    speed: 'Accelera',
    restart: 'Ricomincia',
    title: 'Titolo',
    left: 'Ruota in senso antiorario',
    right: 'Ruota in senso orario',
    screen: 'La finestra del gioco',
    yourName: 'Il tuo nome per la classifica',
    course: 'Percorso',
    player: 'giocatore',
    none: 'nessuno',
  },
};

export function initialLanguage(stored, browser) {
  const found = stored.find((value) => value === 'en' || value === 'it');
  if (found) return found;
  return String(browser).toLowerCase().startsWith('it') ? 'it' : 'en';
}
