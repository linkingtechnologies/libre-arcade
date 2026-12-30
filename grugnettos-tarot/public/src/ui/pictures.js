// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Which picture of the cardpics set shows which card. The files keep the names and the order they
// have in Tiny 'Nux Tarot: clubs, spades, hearts and diamonds (ace to king), trumps 1 to 21,
// the Excuse and the back.

export const PICTURE_FOLDER = 'cards/cardpics-marseille/';
export const PICTURE_RATIO = 123 / 79; // height over width of the pictures
export const BACK_PICTURE = 78;

const FIRST = { C: 0, S: 14, H: 28, D: 42, T: 56 };

export const pictureIndex = (card) => (card === 'X' ? 77 : FIRST[card[0]] + Number(card.slice(1)) - 1);
export const picturePath = (index) => `${PICTURE_FOLDER}${String(index).padStart(2, '0')}.png`;
