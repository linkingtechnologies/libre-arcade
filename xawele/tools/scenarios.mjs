// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Scripts of what a person can do with the window, with fixed seeds, and how the port runs them.
// tools/oracle/window.py plays the same ones on the original.

import { createXawele, holeAt, UPDATE } from '../public/src/script.js';
import { createRandom } from '../public/src/random.js';
import { hashScreen, screenState } from './state.mjs';

const LEVEL_NAMES = ['BEGINNER', 'NOVICE', 'REGULAR', 'FAIR'];

const run = (generator, take) => {
  for (const step of generator) if (step === UPDATE) take();
};

export function act(game, action, take) {
  if (action.a === 'click' || action.a === 'middle') {
    const nb = holeAt(action.x, action.y);
    if (nb >= 0) run(action.a === 'click' ? game.button1(nb) : game.button2(nb), take);
  } else if (action.a === 'undo') game.undo();
  else if (action.a === 'level') game.menuLevel(action.name);
  else if (action.a === 'new') run(game.newgame(action.who), take);
  else throw new Error(action.a);
}

/** One screen at every redraw and one after every action. */
export function play(script, { keep = false } = {}) {
  const game = createXawele(createRandom(script.seed));
  const hashes = [];
  const screens = [];
  const take = () => {
    const text = JSON.stringify(screenState(game));
    hashes.push(hashScreen(text));
    if (keep) screens.push(text);
  };
  take();
  for (const action of script.actions) {
    act(game, action, take);
    take();
  }
  return { hashes, screens };
}

/** A random walk: mostly clicks on the player's holes, sometimes everything else. */
export function walk(number) {
  const random = createRandom(9000 + number);
  const pick = (n) => random.lrand48() % n;
  const script = { seed: 300 + number, actions: [] };
  const game = createXawele(createRandom(script.seed));
  const long = number % 3 === 0; // play to the end
  const steps = long ? 90 : 40;
  // a point on a hole, sometimes just off it
  const point = (hole) => {
    const cx = hole < 6 ? 60 + 110 * hole : 60 + 110 * (11 - hole);
    const cy = hole < 6 ? 170 : 60;
    return { x: cx + pick(61) - 30, y: cy + pick(61) - 30 };
  };
  for (let step = 0; step < steps; step++) {
    const holes = [0, 1, 2, 3, 4, 5].filter((i) => Number(game.vars.awcur.slice(8 + 2 * i, 10 + 2 * i)) > 0);
    const dice = pick(100);
    let action;
    if (dice < 4) action = { a: 'undo' };
    else if (dice < 6 && !long) action = { a: 'level', name: LEVEL_NAMES[pick(LEVEL_NAMES.length)] };
    else if (dice < 8 && !long) action = { a: 'new', who: 1 + pick(2) };
    else if (dice < 14) action = { a: 'middle', ...point(pick(12)) };
    else if (dice < 18 || !holes.length) action = { a: 'click', ...point(pick(12)) };
    else action = { a: 'click', ...point(holes[pick(holes.length)]) };
    script.actions.push(action);
    act(game, action, () => {});
  }
  return script;
}
