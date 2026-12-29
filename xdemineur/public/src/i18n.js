// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Italian and English, for the page around the game. The game itself writes
// no words.

export const LANGUAGES = ['it', 'en'];

export const TEXT = {
  it: {
    help: 'Come si gioca',
    language: 'English',
    flagOff: 'Bandierina: no',
    flagOn: 'Bandierina: sì',
    size: 'Campo',
    newGame: 'Nuova partita',
    helpTitle: 'Come si gioca',
    goal: 'Scopri tutte le caselle senza mine e metti una bandierina su ogni mina: servono entrambe le cose per vincere. Un numero dice quante mine toccano quella casella. All\'inizio una zona libera è già aperta; il resto non è protetto, e a volte bisogna tirare a indovinare.',
    mouse: 'Mouse: sinistro scopre; destro mette bandierina, poi punto interrogativo, poi niente; il centrale (o Maiusc + clic) su un numero con tutte le sue bandierine apre le caselle vicine. La faccina ricomincia.',
    touch: 'Dito: un tocco scopre, o apre le vicine se tocchi un numero; tieni premuto per la bandierina, oppure attiva «Bandierina».',
    keys: 'Tastiera: frecce per muoverti, spazio o Invio per scoprire e aprire, F per la bandierina, N per ricominciare.',
    credits: 'XDémineur di Marc Baudoin (1993-1999), software libero, portato nel browser da Libre Arcade dal suo codice originale.',
    creditsLink: 'Crediti',
    licenceLink: 'Licenza',
    close: 'Chiudi',
  },
  en: {
    help: 'How to play',
    language: 'Italiano',
    flagOff: 'Flag: off',
    flagOn: 'Flag: on',
    size: 'Field',
    newGame: 'New game',
    helpTitle: 'How to play',
    goal: 'Uncover every square without a mine and put a flag on every mine: you need both to win. A number tells how many mines touch that square. An empty area is already open at the start; nothing else is protected, and sometimes you have to guess.',
    mouse: 'Mouse: left uncovers; right puts a flag, then a question mark, then nothing; middle (or Shift + click) on a number with all its flags placed opens the squares around. The face starts again.',
    touch: 'Finger: a tap uncovers, or opens the neighbours when you tap a number; hold for a flag, or turn "Flag" on.',
    keys: 'Keyboard: arrows to move, space or Enter to uncover and open, F for a flag, N to start again.',
    credits: 'XDémineur by Marc Baudoin (1993-1999), free software, brought to the browser by Libre Arcade from its original code.',
    creditsLink: 'Credits',
    licenceLink: 'Licence',
    close: 'Close',
  },
};
