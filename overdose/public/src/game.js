// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The screens of Overdose and the order they come in, ported from the Blitz
// Basic source by Matthijs Hollemans (public domain). The original waits for the
// video beam with VWait; here each `yield` is that wait, so the code below reads
// as the original does. Names in comments are the original's.

import { LEVELS } from './levels.js';
import {
  CODE_LENGTH, NAME_LENGTH, BAR_LENGTH, CLICK_DELAY, BUTTONS, Round,
  layout, levelForCode, typeLetter, newHallOfShame, placeScore, signScore,
} from './rules.js';
import { Bitmap } from './screen.js';

// Blocks on the board that is wanted.
const SMALL = [5, 6, 7, 8];
const POINTER = [33, 33, 33, 33, 34, 34, 34, 35, 35, 35, 35, 34, 34, 34, 34];
const CURSOR = 36;
const LETTERS = ['ABCDEFG', 'HIJKLMN', 'OPQRSTU', 'VWXYZ<>'];
const PUNCTUATION = ',.!?()*":<>';

const clamp = (v, low, high) => Math.min(Math.max(v, low), high);
const hit = (x, y, left, top, size) => x >= left && x < left + size && y >= top && y < top + size;

/**
 * The whole game. `frame(pointer)` advances 1/50 s with the mouse at {x, y} in
 * screen pixels and `down` for the left button. Afterwards:
 *
 * - `shown` is the bitmap on screen (null for black), `palette` its colours,
 *   `lines` its height;
 * - `sprites` are the pointer shapes on top of it;
 * - `view` is 'game', 'letters' or 'text';
 * - `sounds` are the samples started in this frame, `music` whether the tune
 *   should be playing, `actions` what the page is asked to do.
 */
export class Game {
  constructor(assets, { random = Math.random, levels = LEVELS, table = newHallOfShame(), saveTable = () => {} } = {}) {
    this.assets = assets;
    this.random = random;
    this.levels = levels;
    this.table = table;
    this.saveTable = saveTable;
    this.sfx = true;
    this.score = 0;
    this.number = 1;
    this.round = null;
    this.player = { mx: 8, my: 8, x: 1, y: 1, inside: false, pcount: 0 };
    this.screen = new Bitmap();
    this.shown = null;
    this.palette = assets.palettes.game;
    this.lines = 212;
    this.view = 'text';
    this.sprites = [];
    this.sounds = [];
    this.actions = [];
    this.music = false;
    this.pointer = { x: 8, y: 8, down: false };
    this.script = this.run();
  }

  frame(pointer) {
    this.pointer = pointer;
    this.sounds = [];
    this.actions = [];
    this.script.next();
  }

  play(name) {
    if (this.sfx) this.sounds.push(name);
  }

  *wait(frames) {
    for (let i = 0; i < frames; i++) yield;
  }

  /** `MouseWait`: returns at once if the button is already down. */
  *mouseWait() {
    while (!this.pointer.down) yield;
  }

  black() {
    this.shown = null;
    this.sprites = [];
  }

  show(palette, view, lines = 200) {
    this.shown = this.screen;
    this.palette = this.assets.palettes[palette];
    this.view = view;
    this.lines = lines;
  }

  /** `blittext{}` */
  text(x, y, string) {
    for (const char of string) {
      const code = char.charCodeAt(0);
      let glyph = PUNCTUATION.indexOf(char) + 36;
      if (char >= 'A' && char <= 'Z') glyph = code - 65;
      if (char >= '0' && char <= '9') glyph = code - 48 + 26;
      if (char !== ' ') this.screen.blit(this.assets.font[glyph], x, y);
      x += 8;
    }
  }

  /** `blitnum{}`: right aligned at x. */
  blitNumber(x, y, n) {
    do {
      this.screen.blit(this.assets.digits[n % 10], x, y);
      n = Math.floor(n / 10);
      x -= 8;
    } while (n);
  }

  shape(n, x, y) {
    this.screen.blit(this.assets.blocks[n], x, y);
  }

  /** `msgframe{}` */
  messageFrame() {
    this.screen.fill(15, 15, 196, 196, 15);
    this.screen.box(16, 16, 195, 195, 12);
  }

  barPiece(x) {
    this.screen.fill(x, 169, x, 179, 17);
  }

  pointerShape() {
    const { mx, my } = this.player;
    // The pointer shapes have their handle in the middle. A finger needs none.
    if (!this.pointer.touch) this.sprites.push({ shape: this.assets.blocks[POINTER[this.player.pcount]], x: mx - 8, y: my - 8 });
    this.player.pcount = (this.player.pcount + 1) % POINTER.length;
  }

  cursor(x, y) {
    this.sprites.push({ shape: this.assets.blocks[CURSOR], x, y });
  }

  /** Where the original's mouse would be: it cannot leave its limits. */
  mouse(bottom) {
    return { mx: clamp(this.pointer.x, 8, 312), my: clamp(this.pointer.y, 8, bottom) };
  }

  *run() {
    for (;;) {
      yield* this.intro();
      yield* this.options();
      yield* this.playGame();
    }
  }

  /** `.intro`: title, Hall of Shame and credits in turn, until a click. */
  *intro() {
    this.black();
    yield* this.wait(10);
    this.music = this.sfx;
    let count = -1;
    while (!this.pointer.down) {
      yield;
      count = count >= 1500 ? 0 : count + 1;
      if (count !== 0 && count !== 500 && count !== 1000) continue;
      this.black();
      this.screen.copy(count === 0 ? this.assets.title : this.assets.introback);
      if (count === 0) this.titleText();
      else if (count === 500) this.hallOfShame();
      else this.credits();
      yield* this.wait(10);
      this.show('intro', 'text');
    }
    this.music = false;
  }

  titleText() {
    this.text(36, 4, '(C)OPYRIGHT 1996 FANTASY FREAKS');
    this.text(48, 14, 'CREATED BY MATTHYS HOLLEMANS');
    this.text(36, 158, 'LEVELS BY ROBERT JAN VELDHUIZEN,');
    this.text(8, 168, 'MILCO VELJANOSKI, ARNOLD VAN BEZOOIJEN');
    // The original adds PRESS ESCAPE TO QUIT: a web page is not quit.
  }

  hallOfShame() {
    this.text(76, 25, '*** HALL OF SHAME ***');
    this.table.forEach(({ name, score }, i) => {
      this.text(56, 65 + 10 * i, name);
      this.text(264 - String(score).length * 8, 65 + 10 * i, String(score));
    });
  }

  /** Takes the place of the shareware page, which asked for money by post. */
  credits() {
    const line = (y, string) => this.text((320 - 8 * string.length) / 2, y, string);
    line(10, '*** CREDITS ***');
    line(34, 'OVERDOSE 1.00, 1996, FANTASY FREAKS');
    line(54, 'PROGRAM AND MUSIC:');
    line(64, 'MATTHYS HOLLEMANS');
    line(84, 'LEVELS: ROBERT JAN VELDHUIZEN,');
    line(94, 'MILCO VELJANOSKI AND');
    line(104, 'ARNOLD VAN BEZOOIJEN');
    line(124, 'GIVEN TO THE PUBLIC DOMAIN');
    line(144, 'BROWSER VERSION: LIBRE ARCADE, 2026');
    line(180, 'THANKS...');
  }

  /** `.options`: the password. */
  *options() {
    this.black();
    yield* this.wait(10);
    this.screen.copy(this.assets.introback);
    this.text(72, 20, '*** ENTER PASSWORD ***');
    this.text(36, 50, 'IF YOU WANT TO START A NEW GAME');
    this.text(68, 60, 'THEN CLICK THE > BUTTON');
    const code = yield* this.getName(CODE_LENGTH, 132, 'options');
    this.black();
    this.number = levelForCode(this.levels, code);
  }

  /** `getname{}`: the letter board. */
  *getName(length, left, palette) {
    this.screen.fill(96, 91, 230, 100, 15);
    LETTERS.forEach((row, i) => this.text(88, 118 + 20 * i, [...row].join('  ')));
    this.show(palette, 'letters');
    let name = '';
    let letter = '';
    let clicked = false;
    let delay = 0;
    for (;;) {
      yield;
      this.sprites = [];
      const { mx, my } = this.mouse(192);
      Object.assign(this.player, { mx, my });
      LETTERS.forEach((row, j) => [...row].forEach((key, i) => {
        if (!hit(mx, my, 83 + 24 * i, 114 + 20 * j, 16)) return;
        this.cursor(83 + 24 * i, 114 + 20 * j);
        letter = key;
      }));
      let done = false;
      if (!clicked) {
        if (this.pointer.down) {
          this.play('click');
          // The last letter pointed at is typed, wherever the click lands.
          const next = typeLetter(name, letter, length);
          done = next.done;
          if (letter === '<' && name.length) this.screen.fill(left + next.text.length * 8, 91, left + 7 + next.text.length * 8, 100, 15);
          if (!done) this.text(left, 92, next.text);
          name = next.text;
          clicked = true;
        }
      } else if (++delay > CLICK_DELAY) {
        delay = 0;
        clicked = false;
      }
      this.pointerShape();
      if (done) return name;
    }
  }

  /** `.initgame`, then level after level until the game is left or won. */
  *playGame() {
    this.score = 0;
    for (;;) {
      const outcome = yield* this.playLevel();
      if (outcome === 'exit') return yield* this.gameOver();
      if (outcome === 'finished') {
        if (yield* this.nextLevel()) return yield* this.wellDone();
      }
    }
  }

  /** `.initlevel` and `.main`; returns 'finished', 'restart' or 'exit'. */
  *playLevel() {
    this.black();
    const level = this.levels[this.number - 1];
    const round = new Round(level, { random: this.random });
    round.sound = this.sfx;
    this.round = round;
    Object.assign(this.player, { x: 0, y: 0, inside: false, pcount: 0 });
    const at = layout(level);
    this.screen.copy(this.assets.gameback);
    for (const d of round.animate()) this.shape(d.shape, at.x + 16 * d.x, at.y + 16 * d.y);
    for (let y = 1; y <= level.rows; y++) {
      for (let x = 1; x <= level.cols; x++) this.shape(SMALL[round.wanted(x, y)], at.targetX + 8 * x, at.targetY + 8 * y);
    }
    // `showstatus` runs once here too, and counts a frame of the time bar.
    round.tick();
    if (round.bar) this.barPiece(211 + round.bar);
    this.blitNumber(230, 155, 0);
    const right = at.x + (level.cols + 1) * 16;
    const bottom = at.y + (level.rows + 1) * 16;
    this.screen.box(at.x + 13, at.y + 13, right + 2, bottom + 2, 15);
    this.screen.box(at.x + 14, at.y + 14, right + 1, bottom + 1, 12);
    this.screen.box(at.x + 15, at.y + 15, right, bottom, 15);
    const smallRight = at.targetX + (level.cols + 1) * 8;
    const smallBottom = at.targetY + (level.rows + 1) * 8;
    this.screen.box(at.targetX + 5, at.targetY + 5, smallRight + 2, smallBottom + 2, 15);
    this.screen.box(at.targetX + 6, at.targetY + 6, smallRight + 1, smallBottom + 1, 12);
    this.screen.box(at.targetX + 7, at.targetY + 7, smallRight, smallBottom, 15);
    this.blitNumber(294, 186, this.score);
    this.blitNumber(262, 155, level.par);
    this.blitNumber(294, 155, this.number);
    yield* this.wait(15);
    this.show('game', 'game', 212);

    for (;;) {
      yield;
      // What `.pause` copies is the frame on screen, with its pointer.
      this.onScreen = this.sprites;
      this.sprites = [];
      const { moves, bar } = round;
      const reads = !round.clicked;
      const { draws, events } = round.frame({ x: this.pointer.x, y: this.pointer.y, down: this.pointer.down });
      for (const d of draws) this.shape(d.shape, at.x + 16 * d.x, at.y + 16 * d.y);
      if (round.finished) return 'finished';
      this.blitNumber(230, 155, moves);
      if (round.bar !== bar) this.barPiece(211 + round.bar);
      // The pointer is only looked at, and so only moves, outside the delay.
      if (reads) {
        const { mx, my } = this.mouse(204);
        Object.assign(this.player, { mx, my }, round.cellAt(mx, my));
      }
      let outcome = null;
      for (const event of events) {
        if (event.type === 'block') this.play('block');
        else if (event.type === 'button') outcome = (yield* this.button(event.name, round)) ?? outcome;
      }
      const { x, y, inside, mx, my } = this.player;
      if (inside) this.cursor(x * 16 + at.x, y * 16 + at.y);
      for (const b of BUTTONS) {
        if (hit(mx, my, b.x - 1, b.y - 1, 16)) this.cursor(b.x, b.y - 1);
      }
      this.pointerShape();
      if (outcome) return outcome;
    }
  }

  *button(name, round) {
    if (name === 'sound') {
      // Heard whether it turns the sound on or off.
      this.sfx = round.sound;
      this.sounds.push('click');
      return null;
    }
    this.play('click');
    // The Workbench button, which made the Amiga's desktop visible.
    if (name === 'iconify') this.actions.push('fullscreen');
    if (name === 'pause') yield* this.pause();
    return name === 'restart' || name === 'exit' ? name : null;
  }

  /** `.pause` */
  *pause() {
    yield* this.wait(10);
    const game = this.screen;
    this.screen = new Bitmap().copy(game);
    // The copy is of the frame on screen, pointer and all.
    for (const s of this.onScreen) this.screen.blit(s.shape, s.x, s.y);
    this.sprites = [];
    this.messageFrame();
    this.text(62, 60, 'GAME PAUSED');
    this.text(62, 140, 'CLICK MOUSE');
    this.text(30, 150, 'TO CONTINUE PLAYING');
    this.shown = this.screen;
    yield* this.mouseWait();
    yield* this.wait(10);
    this.screen = game;
    this.shown = game;
  }

  /** `.nextlevel`: true when the last level has been passed. */
  *nextLevel() {
    const { round } = this;
    const { level, moves } = round;
    this.sprites = [];
    yield* this.wait(25);
    if (moves > level.par) {
      this.messageFrame();
      this.text(42, 50, 'YOU FINISHED THE');
      this.text(86, 60, 'LEVEL');
      this.text(38, 90, 'BUT THE NUMBER OF');
      this.text(50, 100, 'MOVES YOU MADE');
      this.text(42, 110, 'WAS ABOVE PAR!!!');
      this.text(50, 140, 'I AM SORRY BUT');
      this.text(42, 150, 'YOU WILL HAVE TO');
      this.text(58, 160, 'TRY AGAIN...');
      this.play('lose');
      yield* this.mouseWait();
      yield* this.wait(25);
      this.black();
      yield* this.wait(10);
      return false;
    }
    this.score += 500;
    this.screen.fill(212, 186, 301, 193, 15);
    this.score += (level.par - moves) * 100;
    this.blitNumber(294, 186, this.score);
    yield* this.wait(25);
    this.score -= 10;
    let count = 5;
    for (let t = round.bar; t <= BAR_LENGTH; t++) {
      yield;
      this.score += 10;
      this.blitNumber(294, 186, this.score);
      this.barPiece(211 + t);
      if (++count > 8) {
        this.play('bonus');
        count = 0;
      }
    }
    if (this.number >= this.levels.length) return true;
    this.messageFrame();
    this.text(66, 50, 'WELL DONE!');
    this.text(42, 70, 'YOU FINISHED THE');
    this.text(74, 80, 'LEVEL!!!');
    this.text(66, 110, 'LEVELCODE:');
    this.text(74, 130, this.levels[this.number].code);
    this.text(62, 160, 'CLICK MOUSE');
    yield* this.wait(25);
    this.play('applause');
    yield* this.mouseWait();
    yield* this.wait(25);
    this.black();
    yield* this.wait(10);
    this.number++;
    return false;
  }

  /** `.gameover` */
  *gameOver() {
    const { table, place } = placeScore(this.table, this.score);
    if (place >= 0) {
      yield* this.wait(10);
      this.screen.copy(this.assets.introback);
      this.text(64, 16, '*** G A M E   O V E R ***');
      this.text(48, 36, 'ALTHOUGH YOU DID NOT COMPLETE');
      this.text(72, 46, 'ALL LEVELS, YOUR TALENT');
      this.text(36, 56, 'GOT YOU INTO THE HALL OF SHAME!');
      this.play('cheer');
      yield* this.enterName(table, place);
    }
    this.black();
    yield* this.wait(10);
  }

  /** `.welldone` */
  *wellDone() {
    yield* this.wait(10);
    this.screen.copy(this.assets.introback);
    this.text(84, 10, 'CONGRATULATIONS FOR');
    this.text(64, 20, 'COMPLETING ALL LEVELS!!!');
    this.text(76, 40, 'WE HAVE A WINNER HERE!');
    this.text(56, 50, 'WOW! YOU ARE SIMPLY AMAZING');
    this.text(72, 60, '(OR SIMPLY CHEATING...)');
    this.play('cheer');
    const { table, place } = placeScore(this.table, this.score);
    if (place >= 0) {
      yield* this.enterName(table, place);
    } else {
      this.show('intro', 'text');
      this.text(28, 100, 'UNFORTUNATELY ENOUGH, YOU DID NOT');
      this.text(28, 110, 'MAKE IT INTO THE HALL OF SHAME...');
      this.text(72, 180, 'CLICK MOUSE TO CONTINUE');
      yield* this.mouseWait();
    }
    this.black();
    yield* this.wait(10);
  }

  /** `.dohiscores` */
  *enterName(table, place) {
    this.text(104, 80, 'ENTER YOUR NAME');
    const name = yield* this.getName(NAME_LENGTH, 104, 'intro');
    this.table = signScore(table, place, name);
    this.saveTable(this.table);
  }
}
