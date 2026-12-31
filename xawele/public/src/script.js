// SPDX-FileCopyrightText: 1995 Jean-Paul Berroir
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The xawele script, procedure by procedure, with its names. Where the script redraws (`update idletasks`) or waits
// (`after 100`) these generators yield, so the page can show it and the tests can look at it.

import { createCanvas } from './canvas.js';
import { setlevel, computerPlay, computerRandPlay, humanPlay } from './engine.js';

/** The position the menus and "New game" write; the menu entries also carry it (see `menuLevel`). */
export const START = '12060000040404040404040404040404';

export const UPDATE = { type: 'update' };
export const AFTER = { type: 'after', ms: 100 };

export function createXawele(random) {
  const c = createCanvas();
  const v = {
    levelname: 'REGULAR',
    awcur: START,
    awbak: START,
    level: 6,
    pris1: 3,
    pris2: 3,
    cp: 0,
    aw_cur: new Array(12).fill(4),
    status_str: 'Welcome to AWELE 1.0',
    firstplay: 1,
    cursor: '',
  };

  // ---------------------------------------------------------------- the commands of the C program
  const commands = {
    setlevel(levelname, awcur) {
      v.levelname = levelname;
      v.awcur = setlevel(levelname, awcur);
    },
    computer_play: () => {
      v.awcur = computerPlay(v.awcur);
    },
    computer_rand_play: () => {
      v.awcur = computerRandPlay(v.awcur, random);
    },
    human_play: (hole) => {
      v.awcur = humanPlay(hole, v.awcur);
    },
  };

  // ---------------------------------------------------------------- the script's procedures
  function awele_get() {
    const at = (j) => Number(v.awcur.slice(j, j + 2));
    v.cp = at(0);
    v.level = at(2);
    v.pris1 = at(4);
    v.pris2 = at(6);
    for (let i = 0; i < 12; i++) v.aw_cur[i] = at(8 + 2 * i);
  }

  function aweletrou(i) {
    let x1, y1;
    if (i < 6) {
      x1 = 10 + 110 * i;
      y1 = 120;
    } else {
      x1 = 10 + 110 * (11 - i);
      y1 = 10;
    }
    c.oval([x1, y1, x1 + 100, y1 + 100], { width: 10, fill: 'sienna', tags: [`${i}`, `trou${i}`, 'trou', 'thing'] });
  }

  function drawfeve(x, y, taglist) {
    c.oval([x - 8, y - 8, x + 8, y + 8], { fill: 'palegreen', width: 1, outline: 'red', tags: taglist });
  }

  function putfeve(i) {
    const contenu = v.aw_cur[i];
    if (contenu > 0) putnfeve(contenu, i);
  }

  // where the seeds of a hole go, by their number: offsets from its middle, in the order they are drawn
  const corners = [[-20, -20], [-20, 20], [20, -20], [20, 20]];
  const six = [[-20, -20], [-20, 20], [-20, 0], [20, -20], [20, 20], [20, 0]];
  const nine = [...six, [0, 20], [0, -20], [0, 0]];
  const places = {
    1: [[0, 0]],
    2: [[0, -20], [0, 20]],
    3: [[0, -20], [0, 0], [0, 20]],
    4: corners,
    5: [...corners, [0, 0]],
    6: six,
    7: [...six, [0, 0]],
    8: [...six, [0, 10], [0, -10]],
    9: nine,
  };

  function putnfeve(n, i) {
    const taglist = [`${i}`, `feve${i}`, 'feve', 'thing'];
    const xc = i < 6 ? 60 + 110 * i : 60 + 110 * (11 - i);
    const yc = i < 6 ? 170 : 60;
    if (n <= 0) return;
    for (const [dx, dy] of places[n] ?? nine) drawfeve(xc + dx, yc + dy, taglist);
    if (n > 9) {
      c.rectangle([xc - 10, yc - 10, xc + 10, yc + 10], { outline: 'red', fill: 'white', tags: taglist });
      c.text([xc, yc], { text: n, fill: 'red', tags: taglist });
    }
  }

  function* flashtrou(i, n, color) {
    for (let j = 0; j < n; j++) {
      c.itemconfigure(`trou${i}`, { outline: color });
      yield UPDATE;
      yield AFTER;
      c.itemconfigure(`trou${i}`, { outline: 'black' });
      yield UPDATE;
      yield AFTER;
    }
  }

  function affichage_trou() {
    for (let i = 0; i < 12; i++) aweletrou(i);
  }

  function affichage_feve() {
    c.delete('feve');
    for (let i = 0; i < 12; i++) putfeve(i);
  }

  function undo() {
    v.awcur = v.awbak;
    awele_get();
    commands.setlevel(v.levelname, v.awbak);
    affichage_feve();
  }

  function* newgame(initplayer) {
    v.awcur = START;
    v.awbak = START;
    commands.setlevel(v.levelname, v.awcur);
    awele_get();
    affichage_feve();
    if (initplayer === 2) {
      commands.computer_rand_play();
      v.cp = Number(v.awcur.slice(0, 2)) % 12;
      yield* showplay(v.cp, 2);
      awele_get();
      v.status_str = 'Your turn';
      v.firstplay = 0;
    } else {
      v.firstplay = 1;
    }
  }

  function* showplay(cp, who) {
    const aw_cur = v.aw_cur;
    yield* flashtrou(cp, 2, 'red');
    const n = aw_cur[cp];
    c.delete(`feve${cp}`);
    yield UPDATE;
    let ind = cp;
    for (let i = 1; i <= n; i++) {
      ind = (ind + 1) % 12;
      if (ind === cp) ind = (ind + 1) % 12;
      aw_cur[ind]++;
      c.delete(`feve${ind}`);
      yield UPDATE;
      putnfeve(aw_cur[ind], ind);
      yield UPDATE;
      yield AFTER;
    }
    let ok = 1;
    const inside = who === 1 ? (i) => i >= 6 : (i) => i < 6 && i >= 0;
    for (let i = ind; inside(i) && ok === 1; i--) {
      if (aw_cur[i] === 2 || aw_cur[i] === 3) {
        c.delete(`feve${i}`);
        yield* flashtrou(i, 2, 'white');
      } else {
        ok = 0;
      }
    }
  }

  function* button1action(nb) {
    awele_get();
    if (!(nb < 6 && v.aw_cur[nb] > 0)) return;
    v.cursor = 'watch';
    yield UPDATE;
    v.awbak = v.awcur;
    yield* showplay(nb, 1);
    commands.human_play(nb);
    awele_get();
    v.status_str = 'thinking ....';
    yield UPDATE;
    if (v.firstplay === 1) {
      commands.computer_rand_play();
      v.firstplay = 0;
    } else {
      commands.computer_play();
    }
    v.cp = Number(v.awcur.slice(0, 2)) % 12;
    yield* showplay(v.cp, 2);
    awele_get();
    affichage_feve();
    yield UPDATE;
    v.status_str = 'Your turn';
    v.cursor = 'top_left_arrow';
  }

  function* button2action(nb) {
    const n = lasttrou(nb);
    if (n >= 0) yield* flashtrou(n, 1, 'red');
  }

  function lasttrou(hole) {
    awele_get();
    const contenu = v.aw_cur[hole];
    let j = hole + contenu;
    if (contenu >= 12) j++;
    if (contenu >= 23) j++;
    if (contenu >= 34) j++;
    return j % 12;
  }

  // the script's last lines
  awele_get();
  affichage_trou();
  affichage_feve();

  return {
    canvas: c,
    vars: v,
    /** A click with the first button on a thing of hole `nb`. */
    button1: button1action,
    /** The same with the second button: where the last seed of the hole would fall. */
    button2: button2action,
    undo,
    newgame,
    /**
     * "Level" menu. The script's menu entries were built with the value `awcur` had then, the starting position: choosing a
     * level puts that position back, without redrawing the board.
     */
    menuLevel: (name) => commands.setlevel(name, START),
  };
}

/** Which hole has a thing at this point of the 670 by 230 canvas, or -1: the outlines of the ovals are 10 wide. */
export function holeAt(x, y) {
  for (let i = 0; i < 12; i++) {
    const cx = i < 6 ? 60 + 110 * i : 60 + 110 * (11 - i);
    const cy = i < 6 ? 170 : 60;
    if ((x - cx) ** 2 + (y - cy) ** 2 <= 55 ** 2) return i;
  }
  return -1;
}
