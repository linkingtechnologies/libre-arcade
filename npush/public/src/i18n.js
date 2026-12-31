// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The words of the page around the screen. Those drawn inside it are in
// words.js.

export const TEXT = {
  en: {
    language: 'Italiano',
    help: 'Help',
    close: 'Close',
    screen: 'The game screen',
    left: 'Left',
    up: 'Up',
    down: 'Down',
    right: 'Right',
    undo: 'Undo',
    switch: 'Switch',
    quit: 'Leave level',
    ok: 'OK',
  },
  it: {
    language: 'English',
    help: 'Aiuto',
    close: 'Chiudi',
    screen: 'Lo schermo del gioco',
    left: 'Sinistra',
    up: 'Su',
    down: 'Giù',
    right: 'Destra',
    undo: 'Annulla',
    switch: 'Cambia',
    quit: 'Lascia',
    ok: 'OK',
  },
};

export function initialLanguage(stored, browser) {
  const found = stored.find((value) => value === 'en' || value === 'it');
  if (found) return found;
  return String(browser).toLowerCase().startsWith('it') ? 'it' : 'en';
}
