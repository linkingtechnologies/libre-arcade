// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Plays a run recorded by tools/oracle/harness.c on the port and reports the
// first state that differs.

import { isDeepStrictEqual } from 'node:util';
import { Game } from '../public/src/game.js';

// The harness names the widget the original puts the keyboard on.
const WIDGETS = { split: 'SplitPushButton', double: 'DoublePushButton', hit: 'HitPushButton',
  stand: 'StandPushButton', bet: 'YourBetScale', '': '' };

const ACTIONS = {
  shuffled: (g) => g.closeShuffle(),
  paid: (g) => g.closePayoff(),
  tick: (g) => g.tick(),
  hint: (g) => g.askHint(),
  yes: (g) => g.answerInsurance(true),
  no: (g) => g.answerInsurance(false),
  auto: (g) => g.setAutoplay(60),
  split: (g) => g.split(),
  double: (g) => g.double(),
  hit: (g) => g.hit(),
  stand: (g) => g.stand(),
  bet: (g, amount) => g.placeBet(Number(amount)),
};

/** `lines` is a run's JSON lines: a header, then one state per action. */
export function replay(lines) {
  const header = JSON.parse(lines[0]);
  const game = new Game(header);
  let steps = 0;
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const { a, ...want } = JSON.parse(lines[i]);
    if (a !== 'start') {
      const [verb, arg] = a.split(' ');
      ACTIONS[verb](game, arg);
      steps++;
    }
    const got = game.snapshot();
    got.focus = WIDGETS[got.focus];
    for (const key of Object.keys(want)) {
      if (!isDeepStrictEqual(got[key], want[key])) {
        return { steps, difference: { line: i + 1, action: a, key, want: want[key], got: got[key] } };
      }
    }
  }
  return { steps, difference: null };
}
