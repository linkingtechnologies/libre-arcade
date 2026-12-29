// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The played scenes of the picture comparison. Each runs on the port and
// writes down, at the same time, what tools/oracle/frames.sh has to do to the
// original: the same button presses at the same points, the same ticks.

import { FLAGGED, HIDDEN, PLAYING, UNCOVERED } from '../public/src/demineur.js';
import { glibcRand } from '../public/src/rand.js';
import { createView, X_BOARD, Y_BOARD } from '../public/src/view.js';

export function runScenes() {
  const steps = [];
  const shots = [];

  function scene(name, { seed = 1000, columns = 30, rows = 16, mines = 0 } = {}, play) {
    const view = createView({ rand: glibcRand(seed), columns, rows, mines });
    view.visible(true);
    steps.push(`start ${seed} ${columns} ${rows} ${mines}`);
    const at = (row, column) => view.centre(row, column);
    const press = (button, [x, y]) => { view.press(button, x, y); steps.push(`press ${button} ${x} ${y}`); };
    const release = (button, [x, y]) => { view.release(x, y); steps.push(`release ${button} ${x} ${y}`); };
    const click = (button, point) => { press(button, point); release(button, point); };
    const shot = (label) => {
      const file = `${name}-${label}`;
      steps.push(`shot ${file}`);
      shots.push({ name: file, width: view.screen.width, height: view.screen.height, data: view.screen.data.slice() });
    };
    const find = (test) => {
      for (let r = 1; r <= view.game.rows; r++) {
        for (let c = 1; c <= view.game.columns; c++) {
          if (test(view.game.board[r][c], r, c)) return [r, c];
        }
      }
      return null;
    };
    const neighbours = (row, column, test) => {
      const found = [];
      for (let r = row - 1; r <= row + 1; r++) {
        for (let c = column - 1; c <= column + 1; c++) {
          if ((r !== row || c !== column) && r >= 1 && r <= view.game.rows && c >= 1 &&
              c <= view.game.columns && test(view.game.board[r][c])) found.push([r, c]);
        }
      }
      return found;
    };
    const tick = (n) => {
      for (let i = 0; i < n; i++) { view.tick(); steps.push('tick'); }
    };
    play({ view, at, press, release, click, shot, find, neighbours, tick });
    steps.push('stop');
  }

  const face = (view) => [Math.trunc(view.screen.width / 2), 40];

  scene('play', {}, ({ view, at, press, release, click, shot, find, neighbours, tick }) => {
    shot('start');
    const a = at(...find((s) => s.state === HIDDEN && !s.mine && s.around > 0));
    const b = at(...find((s, r) => r === 10 && s.state === HIDDEN));
    press(1, a); shot('pressed');
    release(1, b); shot('dragged-off');
    press(3, a); shot('flag-held');
    release(3, a); shot('flag');
    click(3, a); shot('question');
    click(1, a); shot('question-ignores-button-1');
    click(3, a); shot('hidden-again');
    tick(1); shot('tick-1');
    tick(12); shot('tick-13');
    click(1, a); shot('number');
    // a number next to hidden squares: flag its mines, then the middle button
    const spot = find((s, r, c) => s.state === UNCOVERED && s.around > 0 &&
      neighbours(r, c, (n) => n.state === HIDDEN && !n.mine).length > 0);
    press(2, at(...spot)); shot('middle-unsatisfied');
    release(2, at(...spot));
    for (const m of neighbours(...spot, (n) => n.mine && n.state === HIDDEN)) click(3, at(...m));
    press(2, at(...spot)); shot('chord-held');
    release(2, b); shot('chord-dragged-off');
    press(2, at(...spot));
    release(2, at(...spot)); shot('chord');
    click(3, at(...spot)); shot('button-3-on-uncovered');
    click(1, [X_BOARD + 21, Y_BOARD + 30]); shot('grid-line');
    click(1, [5, 5]); shot('outside');
    press(1, face(view)); shot('face-held');
    release(1, b); shot('face-left');
    press(3, face(view));
    release(3, face(view)); shot('new-game');
    tick(2); shot('new-game-tick');
    const zero = find((s) => s.state === HIDDEN && !s.mine && s.around === 0);
    click(1, at(...zero)); shot('cascade');
  });

  scene('lose', {}, ({ view, at, press, release, click, shot, find }) => {
    click(3, at(...find((s) => s.state === HIDDEN && !s.mine)));
    const q = at(...find((s) => s.state === HIDDEN && s.mine));
    click(3, q); click(3, q);
    const other = find((s) => s.state === HIDDEN && !s.mine);
    click(3, at(...other)); click(3, at(...other));
    const boom = at(...find((s) => s.state === HIDDEN && s.mine));
    press(1, boom); shot('held-on-mine');
    release(1, boom); shot('lost');
    press(1, at(...find((s) => s.state === HIDDEN))); shot('after-loss');
    release(1, boom);
    press(1, face(view)); release(1, face(view)); shot('again');
  });

  scene('wrong-chord', {}, ({ at, click, shot, find, neighbours }) => {
    const spot = find((s, r, c) => s.state === UNCOVERED && s.around > 0 &&
      neighbours(r, c, (n) => n.state === HIDDEN && !n.mine).length >= s.around &&
      neighbours(r, c, (n) => n.mine).length === s.around);
    const wrong = neighbours(...spot, (n) => n.state === HIDDEN && !n.mine);
    const count = neighbours(...spot, (n) => n.mine).length;
    for (const w of wrong.slice(0, count)) click(3, at(...w));
    click(2, at(...spot)); shot('lost');
  });

  scene('win', {}, ({ view, at, press, release, click, shot, find }) => {
    const mine = () => find((s) => s.mine && s.state !== FLAGGED);
    for (let i = 0; i < 99; i++) click(3, at(...mine()));
    const last = at(...mine());
    for (let r = 1; r <= view.game.rows; r++) {
      for (let c = 1; c <= view.game.columns; c++) {
        const s = view.game.board[r][c];
        if (!s.mine && s.state === HIDDEN) click(1, at(r, c));
      }
    }
    if (view.game.state !== PLAYING) throw new Error('win scene: ended too early');
    shot('one-flag-to-go');
    press(3, last); shot('won-held');
    release(3, last); shot('won');
  });

  scene('flags-run-out', { mines: 40 }, ({ at, press, release, click, shot, find }) => {
    shot('start');
    for (let i = 0; i < 40; i++) click(3, at(...find((s) => s.state === HIDDEN)));
    const extra = at(...find((s) => s.state === HIDDEN));
    press(3, extra); shot('fortieth-first-flag-held');
    release(3, extra); shot('fortieth-first-flag');
  });

  scene('phone-board', { seed: 7, columns: 12 }, ({ view, at, click, shot, find, tick }) => {
    tick(3); shot('start');
    click(1, at(...find((s) => s.state === HIDDEN && s.mine)));
    shot('lost');
    click(1, face(view)); shot('again');
  });

  scene('large-board', { seed: 123456789, columns: 40, rows: 20 }, ({ at, click, shot, find }) => {
    shot('start');
    click(3, at(...find((s) => s.state === HIDDEN)));
    shot('flag');
  });

  scene('too-many-mines', { seed: 42, mines: 9999 }, ({ shot }) => shot('start'));

  scene('dense', { seed: 99, mines: 300 }, ({ shot }) => shot('start'));

  return { steps, shots };
}
