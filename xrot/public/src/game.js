// SPDX-FileCopyrightText: 1997, 1998 Masao Shiraishi
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: LicenseRef-XRot
//
// The order of the screens and their timing, translated from game_loop(),
// title(), course_select(), pre_ac(), action() and goal(). The original waits
// inside those functions; here each wait is a step that says how long the next
// one is away. Nothing here touches the page.

import { MSPF, VIEW, buildCourse, key, move, newBall, wallPictures } from './engine.js';
import { glibcRand } from './rand.js';
import * as screens from './screens.js';
import { XWindow, centred, extents } from './window.js';

const DEG = 64;
const DIGITS = ['1', '2', '3', '4', '5', '6', '7'];

export class Game {
  constructor({ pictures, backgrounds, fonts, words, courses, records, seed }) {
    Object.assign(this, { pictures, backgrounds, fonts, words, courses, records });
    this.walls = wallPictures(pictures);
    this.rand = glibcRand(seed);
    this.win = new XWindow();
    this.view = new Int32Array(VIEW * VIEW);
    this.selected = 0; // cs_num, kept between games
    this.course = 1;
    this.ball = null;
    this.dirty = true;
    this.enterTitle();
  }

  // Runs the steps that fall due in the next ms milliseconds.
  advance(ms) {
    this.wait -= ms;
    while (this.wait <= 0) {
      this.wait += this.step();
      this.dirty = true;
    }
  }

  go(state, delay) {
    this.state = state;
    this.wait = delay;
    this.dirty = true;
  }

  // ---- title -------------------------------------------------------------

  enterTitle() {
    this.win.clear();
    this.r = 1 / 3;
    this.dr = (5 - 1 / 3) / (2 * DEG);
    this.frame = 0;
    this.go('spin', MSPF);
  }

  spinStep() {
    this.r += this.dr;
    screens.drawTitleFrame(this.win, this.view, this.pictures, this.frame % DEG, 1 / this.r, 50 << 7);
    if (++this.frame === 2 * DEG) {
      this.r += 2 * this.dr;
      this.dr = (this.r - 200 / VIEW) / 50;
      this.toy = 50 << 7;
      this.frame = 0;
      this.state = 'grow';
    }
    return MSPF;
  }

  growStep() {
    this.r -= this.dr;
    this.toy += 128;
    screens.drawTitleFrame(this.win, this.view, this.pictures, 0, 1 / this.r, this.toy);
    if (++this.frame === 50) {
      this.enterKeys();
      return this.wait;
    }
    return MSPF;
  }

  enterKeys() {
    this.elapsed = 0; // for the blinking of "PUSH SPACE KEY"
    this.frame = 0;
    this.shown = 0;
    this.next = 1;
    this.count = 32;
    this.green = 0x00ff00;
    this.drawKeys();
    this.go('keys', 60);
  }

  drawKeys() {
    const blink = Math.floor(this.elapsed / 900) % 2 ? 0 : screens.WHITE;
    screens.drawTitle(this.win, this.view, this.pictures, this.fonts, this.words, blink);
    screens.drawKeyLine(this.win, this.fonts, this.words.keys[this.shown], this.green);
  }

  keysStep() {
    this.elapsed += 60;
    // the first message stays for 16 steps before anything moves
    if (++this.frame <= 16) return 60;
    if (this.count === 0) {
      this.shown = this.next;
      this.next = (this.next + 1) % this.words.keys.length;
    }
    this.count = (this.count + 1) & 63;
    this.green = (Math.trunc(Math.sin((Math.PI / 64) * this.count) * 65535) >> 8) << 8;
    this.drawKeys();
    return 60;
  }

  // ---- course select -----------------------------------------------------

  enterSelect() {
    screens.drawCourseSelect(this.win, this.fonts, this.words, this.selected);
    this.go('select', 1000);
  }

  choose(number) {
    this.course = number;
    this.selected = number - 1;
    screens.drawCourseSelect(this.win, this.fonts, this.words, this.selected);
    // only the chosen line stays while the course is prepared
    const font = this.fonts.roman;
    const { left, right } = extents(font, this.words.courses[4]);
    const x = centred(font, this.words.courses[4]) + left;
    for (let i = 0; i < 7; i++) {
      if (i !== this.selected) this.win.fillRect(x, 45 + i * 25, right - left, 23, 0);
    }
    this.go('chosen', MSPF);
  }

  // ---- a course ----------------------------------------------------------

  // pre_ac(); after "restart" the course and the background stay
  prepare(restart) {
    if (!restart) {
      const { back, type } = screens.makeBack(this.pictures, this.backgrounds, (this.rand() & 0x60) >> 5);
      this.back = back;
      this.ballType = type;
      this.map = buildCourse(this.courses, this.walls, this.course, this.rand);
    }
    const soft = this.ball?.soft ?? 0;
    this.ball = newBall(this.courses, this.course, this.rand);
    this.ball.soft = soft;
    screens.drawWin(this.win, this.pictures);
    screens.drawView(this.win, this.view, this.map, this.back, this.ball);
    this.number = 2;
    screens.drawMessage(this.win, this.pictures, this.number);
    this.go('countdown', 700);
  }

  countdownStep() {
    if (this.ball.escape) {
      this.enterTitle();
      return this.wait;
    }
    this.ball.restart = false;
    this.number--;
    if (this.number >= 0) {
      screens.drawMessage(this.win, this.pictures, this.number);
      return 700;
    }
    screens.drawMessage(this.win, this.pictures, 3);
    this.ticks = 0;
    this.state = 'play';
    return MSPF;
  }

  playStep() {
    const ball = this.ball;
    if (ball.goal) {
      screens.drawGoalBall(this.win, this.pictures, this.ballType);
      screens.drawMessage(this.win, this.pictures, 4);
      this.state = 'goal';
      return 500;
    }
    if (ball.escape) {
      this.enterTitle();
      return this.wait;
    }
    if (ball.restart) {
      this.prepare(true);
      return this.wait;
    }
    move(ball, this.map);
    this.ticks++;
    screens.drawView(this.win, this.view, this.map, this.back, ball);
    return MSPF;
  }

  // ---- the goal ----------------------------------------------------------

  goalStep() {
    this.frame = 0;
    this.state = 'fade';
    return 0;
  }

  fadeStep() {
    if (this.frame < 25) {
      this.win.stipple(screens.FADE[this.frame++]);
      return this.frame < 25 ? 20 : 320;
    }
    // hundredths of a second, counted in steps of the game
    this.time = (this.ticks + 1) * 3;
    this.rank = this.records.add(this.course, this.time);
    this.drawResult();
    this.state = 'result';
    return 1000;
  }

  drawResult() {
    const table = this.records.table(this.course).map((r) => ({ time: r.time, name: r.name || this.words.none }));
    screens.drawResult(
      this.win, this.fonts, this.pictures, this.words, this.course, table, this.rank, this.time,
    );
  }

  // ------------------------------------------------------------------------

  step() {
    switch (this.state) {
      case 'spin': return this.spinStep();
      case 'grow': return this.growStep();
      case 'keys': return this.keysStep();
      case 'chosen':
        this.prepare(false);
        return this.wait;
      case 'countdown': return this.countdownStep();
      case 'play': return this.playStep();
      case 'goal': return this.goalStep();
      case 'fade': return this.fadeStep();
      default: return 1000; // waiting for a key: select, result
    }
  }

  // name: left, right, up, down, space, enter, escape or a digit
  key(name, down) {
    if (this.state === 'countdown' || this.state === 'play') {
      key(this.ball, name, down);
      return;
    }
    if (!down) return;
    const start = name === 'space' || DIGITS.includes(name);
    if (this.state === 'spin' || this.state === 'grow') {
      if (start) this.enterKeys();
    } else if (this.state === 'keys') {
      if (start) this.enterSelect();
    } else if (this.state === 'select') {
      if (name === 'up' || name === 'down') {
        this.selected = (this.selected + (name === 'up' ? 6 : 1)) % 7;
        screens.drawCourseSelect(this.win, this.fonts, this.words, this.selected);
        this.dirty = true;
      } else if (name === 'space') this.choose(this.selected + 1);
      else if (DIGITS.includes(name)) this.choose(Number(name));
    } else if (this.state === 'result' && name === 'space') {
      this.enterTitle();
    }
  }

  // another language, or other records: redraw the screens that stand still
  setWords(words) {
    this.words = words;
    if (this.state === 'keys') this.drawKeys();
    else if (this.state === 'select') screens.drawCourseSelect(this.win, this.fonts, words, this.selected);
    else if (this.state === 'result') this.drawResult();
    this.dirty = true;
  }
}
