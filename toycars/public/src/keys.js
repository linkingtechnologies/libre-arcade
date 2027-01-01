// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The original's keys, by KeyboardEvent.code: which player they drive and what they do.

import { GAS, LEFT, REVERSE, RIGHT } from './players.js';

const hands = [
  ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  ['KeyW', 'KeyS', 'KeyA', 'KeyD'],
  ['KeyI', 'KeyK', 'KeyJ', 'KeyL'],
  ['Numpad8', 'Numpad5', 'Numpad4', 'Numpad6'],
];

export const DRIVING_KEYS = Object.fromEntries(
  hands.flatMap((codes, player) => [GAS, REVERSE, LEFT, RIGHT].map((action, i) => [codes[i], { player, action }])),
);
