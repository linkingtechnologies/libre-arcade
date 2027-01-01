// SPDX-License-Identifier: GPL-2.0-only
// The scripts both programs play. tools/oracle/run.sh writes the same ones for
// the original.

import { readFileSync } from 'node:fs';

const HAND_WRITTEN = { orders: 'easy-orders.txt', commands: 'commands.txt' };

export const SCENARIOS = ['bigcity', 'easy', 'growcity', 'iowa', 'justplay', 'makemoney'];
export const SCRIPTS = [...SCENARIOS, ...Object.keys(HAND_WRITTEN)];

/** The text of one script: a scenario left alone for two years, or orders by hand. */
export function scriptOf(name) {
  if (HAND_WRITTEN[name]) return readFileSync(new URL(`oracle/${HAND_WRITTEN[name]}`, import.meta.url), 'latin1');
  return `login tester x\nselectgame ${name}.game\n${'!days 91\n!dump\n'.repeat(8)}`;
}
