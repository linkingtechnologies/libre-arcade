// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the oracle and the port are both asked to do, and what the port
// answers. Shared by compare.mjs and the tests.

import { crc32 } from 'node:zlib';

import courses from '../public/src/courses.js';
import fonts from '../public/src/fonts.js';
import pixmaps from '../public/src/pixmaps.js';
import { buildCourse, key, move, newBall, renderView, wallPictures, VIEW } from '../public/src/engine.js';
import { decode } from '../public/src/pictures.js';
import { glibcRand } from '../public/src/rand.js';
import * as screens from '../public/src/screens.js';
import { EN } from '../public/src/words.js';
import { XWindow } from '../public/src/window.js';
import { solve } from './solve.mjs';

export const pictures = Object.fromEntries(Object.entries(pixmaps).map(([name, p]) => [name, decode(p)]));
const walls = wallPictures(pictures);

// the backgrounds oracle.sh makes
export const synthetic = Object.fromEntries([0, 1, 2, 3].map((n) => {
  const px = new Int32Array(VIEW * VIEW);
  for (let y = 0; y < VIEW; y++) {
    for (let x = 0; x < VIEW; x++) {
      const i = ((x >> 3) + (y >> 3) * 3 + n * 16) % 64;
      px[y * VIEW + x] = ((i * 4) << 16) | ((255 - i * 4) << 8) | ((i * 37) & 255);
    }
  }
  return [`bg${n + 1}`, { w: VIEW, h: VIEW, px }];
}));

const hash = (pixels) => crc32(Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength));

// A player who presses at random: same numbers every time.
function randomEvents(seed, ticks, extra = []) {
  let state = seed;
  const next = (n) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 8) % n;
  };
  const names = ['left', 'right', 'left', 'right', 'space', 'up', 'down'];
  const held = {};
  const events = [...extra];
  for (let t = 0; t < ticks; t += 1 + next(12)) {
    const name = names[next(names.length)];
    held[name] = !held[name];
    events.push([t, name, held[name] ? 1 : 0]);
  }
  return events.sort((a, b) => a[0] - b[0]);
}

export function runs() {
  const list = [];
  const add = (name, seed, course, ticks, events) => list.push({ name, seed, course, ticks, events });
  for (let course = 1; course <= 7; course++) {
    for (let n = 0; n < 3; n++) {
      const seed = course * 100 + n;
      add(`random-${course}-${n}`, seed, course, 700, randomEvents(seed, 700));
    }
  }
  add('restart', 9, 2, 100, randomEvents(9, 30, [[40, 'enter', 1]]).filter((e) => e[0] <= 40));
  add('escape', 10, 3, 100, [[5, 'right', 1], [20, 'escape', 1]]);
  for (let n = 0; n < 6; n++) add(`maze-${n}`, 5000 + n, 7, 2, []);
  // recorded ways to the goal, found by solve.mjs
  for (const course of [1, 2, 3, 4, 5, 6, 7]) {
    const way = solve(course, 1);
    if (way) add(`goal-${course}`, 1, course, way.ticks + 5, way.events);
  }
  return list;
}

// what the port does for one run, in the form driver.c prints it
export function play({ name, seed, course, ticks, events }) {
  const rand = glibcRand(seed);
  const { back, type } = screens.makeBack(pictures, synthetic, (rand() & 0x60) >> 5);
  const map = buildCourse(courses, walls, course, rand);
  const ball = newBall(courses, course, rand);
  const win = new XWindow();
  const view = new Int32Array(VIEW * VIEW);
  screens.drawWin(win, pictures);
  screens.drawView(win, view, map, back, ball);
  const first = hash(view);
  screens.drawMessage(win, pictures, 3);
  const result = {
    run: name, course: hash(map), back: first, start: [ball.deg, ball.x, ball.y, type], win: hash(win.px), states: [],
  };
  let e = 0;
  for (let t = 0; t < ticks; t++) {
    for (; e < events.length && events[e][0] === t; e++) key(ball, events[e][1], events[e][2]);
    if (ball.goal || ball.escape || ball.restart) break;
    move(ball, map);
    renderView(view, map, back, ball);
    win.copy(view, VIEW, VIEW, 12, 12);
    result.states.push([ball.deg, ball.x, ball.y, ball.vx, ball.vy, ball.sx, ball.sy, hash(view)]);
  }
  result.goal = ball.goal ? 1 : 0;
  result.end = hash(win.px);
  return result;
}

// the fixed screens, in the order driver.c takes them
export function fixed() {
  const out = [];
  const win = new XWindow();
  const view = new Int32Array(VIEW * VIEW);
  const shot = (screen) => out.push({ screen, win: hash(win.px) });
  const DEG = 64;

  let toy = 50 << 7;
  let d = (5.0 - 1.0 / 3.0) / (2 * DEG);
  let r = 1.0 / 3.0;
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < DEG; i++) {
      r += d;
      screens.drawTitleFrame(win, view, pictures, i, 1.0 / r, toy);
      if ([0, 1, 7, 33, 63, 64, 90, 127].includes(j * DEG + i)) shot(`spin${j * DEG + i}`);
    }
  }
  r += 2 * d;
  d = (r - 200.0 / 200) / 50.0;
  for (let i = 0; i < 50; i++) {
    r -= d;
    toy += 128;
    screens.drawTitleFrame(win, view, pictures, 0, 1.0 / r, toy);
    if (i === 0 || i === 20 || i === 49) shot(`grow${i}`);
  }

  const words = { ...EN, quit: "push 'q' to exit" };
  screens.drawTitle(win, view, pictures, fonts, words, screens.WHITE);
  shot('title');
  screens.drawTitle(win, view, pictures, fonts, words, 0);
  shot('titleBlink');
  screens.drawTitle(win, view, pictures, fonts, words, screens.WHITE);
  const green = Math.trunc(Math.sin((Math.PI / 64) * 40) * 65535) >> 8;
  screens.drawKeyLine(win, fonts, 'Left : rotate anticlockwise', green << 8);
  shot('keys');

  for (const selected of [0, 3, 6]) {
    screens.drawCourseSelect(win, fonts, EN, selected);
    shot(`select${selected}`);
  }

  const table = [
    { time: 1234, name: 'player' }, { time: 6001, name: 'Grugnetto' }, { time: 59999, name: 'none' },
  ];
  screens.drawResult(win, fonts, pictures, EN, 3, table, 0, 7345);
  shot('result');
  screens.drawResult(win, fonts, pictures, EN, 3, table, 2, 6001);
  shot('record');
  for (let i = 0; i < 25; i++) {
    win.stipple(screens.FADE[i]);
    if (i === 0 || i === 12) shot(`fade${i}`);
  }

  for (let n = 0; n < 2; n++) {
    const rand = glibcRand(1 + n * 7);
    const { back, type } = screens.makeBack(pictures, synthetic, (rand() & 0x60) >> 5);
    const map = buildCourse(courses, walls, 1, rand);
    const ball = newBall(courses, 1, rand);
    screens.drawWin(win, pictures);
    screens.drawView(win, view, map, back, ball);
    screens.drawGoalBall(win, pictures, type);
    screens.drawMessage(win, pictures, 4);
    shot(`goal${n}`);
    out.push({ screen: `type${n}`, win: type });
    for (let number = 0; number < 3; number++) {
      screens.drawMessage(win, pictures, number);
      shot(`count${n}-${number}`);
    }
  }
  return out;
}
