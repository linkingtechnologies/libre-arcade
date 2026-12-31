// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// One line of the harness' language, run by the port.

import { computerPlay, computerRandPlay, humanPlay, setlevel } from '../public/src/engine.js';

export function runCommand(line, random) {
  const [name, first, second] = line.split(' ');
  if (name === 'setlevel') return setlevel(first, second);
  if (name === 'computer_play') return computerPlay(first);
  if (name === 'computer_rand_play') return computerRandPlay(first, random);
  if (name === 'human_play') return humanPlay(Number(first), second);
  throw new Error(line);
}
