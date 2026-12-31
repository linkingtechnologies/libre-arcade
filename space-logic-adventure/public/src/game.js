// SPDX-FileCopyrightText: 2017 Jakub Młokosiewicz (main.cpp, menuscreen.cpp, endscreen.cpp, creditsscreen.cpp, level.cpp)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (JavaScript translation)
// SPDX-License-Identifier: MIT
//
// The screens of the game and what leads from one to another, and what each of them draws.
// The painter given to draw() offers: background(), menuBackground(), tile(name, x, y, rgba), text(...) and
// centered(...); the game asks it to keep the picture on screen with keep().

import { COUNTING, COUNTING_SECONDS, LOST, SHOWING_INFO, WON, Level, seconds } from './level.js';
import { isometric, placeLevel, spriteOf } from './tiles.js';

const f = Math.fround;
export const WIDTH = 860;
export const HEIGHT = 700;
export const LIGHT_BLUE = [50, 200, 255];
export const WHITE = [255, 255, 255];
const PIXELS_PER_SECOND = 45;

export function parseList(text) {
  return text.split('\n').slice(1).filter((line) => line.trim()).map((line) => {
    const [file, lifetime, code, message] = line.replace(/\r$/, '').split(';');
    return { file, lifetime: Number(lifetime), code, message };
  });
}

export class Game {
  // levels: parseList() entries, each with the text of its file. sound: a SoundBoard.
  constructor({ levels, sound, words, painter, quit = () => {} }) {
    Object.assign(this, { levels, sound, words, painter, quit });
    this.options = [
      { id: 'tryAgain', active: false }, { id: 'newGame', active: true }, { id: 'code', active: true },
      { id: 'credits', active: true }, { id: 'quit', active: true },
    ];
    this.current = 1;
    this.code = '';
    this.index = 0;
    this.level = null;
    this.creditsOffset = 0;
    this.reword(words);
  }

  // Takes new words, or the same ones again, and has the picture drawn anew.
  reword(words) {
    this.words = words;
    // What the picture shows, and how many times it still has to be drawn.
    this.shown = '';
    this.pending = 0;
  }

  // draw() when there is something new to show; says whether it drew.
  refresh(now) {
    const appearance = this.appearance(now);
    if (appearance !== this.shown) {
      this.shown = appearance;
      // Twice: the second time removes the trace that an almost opaque background keeps of the picture before.
      this.pending = 2;
    }
    if (this.pending === 0) return false;
    this.pending -= 1;
    this.draw(now);
    return true;
  }

  start(now) {
    this.show('menu', now);
  }

  show(screen, now) {
    this.screen = screen;
    if (screen === 'credits') this.creditsSince = now;
    this.sound.music(screen === 'menu' || screen === 'credits' ? 'menu' : 'level', now);
  }

  select(id) {
    this.current = this.options.findIndex((option) => option.id === id);
  }

  openLevel(now) {
    if (this.index >= this.levels.length) return this.show('end', now);
    const entry = this.levels[this.index];
    this.level = new Level(entry.text, entry.lifetime, this.sound);
    this.place = placeLevel(this.level, WIDTH, HEIGHT);
    this.show('level', now);
    return undefined;
  }

  activate(now) {
    switch (this.options[this.current].id) {
      case 'tryAgain':
        this.openLevel(now);
        break;
      case 'newGame':
        this.index = 0;
        this.openLevel(now);
        break;
      case 'code': {
        const found = this.levels.findIndex((level) => level.code === this.code);
        if (found >= 0) {
          this.index = found;
          this.openLevel(now);
        } else {
          this.code = '';
        }
        break;
      }
      case 'credits':
        this.show('credits', now);
        break;
      default:
        this.quit();
    }
  }

  // A key, by the name SFML gives it.
  press(name, now) {
    if (this.screen === 'level') {
      this.level.press(name, now);
    } else if (this.screen === 'end') {
      if (name === 'Return' || name === 'Space') {
        this.painter.menuClean();
        this.options[0].active = false;
        this.select('newGame');
        this.show('menu', now);
      }
    } else if (this.screen === 'credits') {
      if (name === 'Escape') this.show('menu', now);
    } else if (name === 'Up' || name === 'Down') {
      const step = name === 'Up' ? this.options.length - 1 : 1;
      do this.current = (this.current + step) % this.options.length;
      while (!this.options[this.current].active);
      this.code = '';
    } else if (name === 'BackSpace') {
      this.code = this.code.slice(0, -1);
    } else if (name === 'Return' || name === 'Space') {
      this.activate(now);
    } else if (name === 'Escape') {
      if (this.options[this.current].id === 'quit') this.quit();
      else this.select('quit');
    }
  }

  // A typed character: letters and digits make up the level code.
  type(character) {
    if (this.screen === 'menu' && /^[A-Za-z0-9]$/.test(character)) this.code += character.toUpperCase();
  }

  update(now) {
    if (this.screen === 'level') {
      const result = this.level.update(now);
      if (result === 'finished') {
        this.index += 1;
        this.openLevel(now);
      } else if (result === 'menu') {
        this.painter.menuFromScreen();
        this.options[0].active = true;
        this.select('tryAgain');
        this.show('menu', now);
      }
    } else if (this.screen === 'credits') {
      this.creditsOffset = f(seconds(this.creditsSince, now) * -PIXELS_PER_SECOND);
      if (this.creditsOffset < -1510) this.show('menu', now);
    }
  }

  // Everything the picture depends on but the words: while the answer stays the same there is nothing new to draw.
  appearance(now) {
    if (this.screen === 'menu') return `menu ${this.current} ${this.code} ${this.options[0].active}`;
    if (this.screen === 'credits') return `credits ${Math.trunc(this.creditsOffset)}`;
    if (this.screen === 'end') return 'end';
    const { state, since, hero, map } = this.level;
    const count = state === COUNTING ? Math.ceil(f(COUNTING_SECONDS - seconds(since, now))) : '';
    const tiles = [...map.values()].map((field) => `${field.tint},${field.alpha},${field.fenced}`).join(';');
    return `level ${this.index} ${state} ${count} ${hero.x},${hero.y},${hero.face} ${tiles}`;
  }

  draw(now) {
    if (this.screen === 'menu') this.drawMenu();
    else if (this.screen === 'level') this.drawLevel(now);
    else if (this.screen === 'end') this.drawEnd();
    else this.drawCredits();
  }

  drawMenu() {
    const { painter, words } = this;
    painter.menuBackground();
    painter.centered('Space Logic Adventure', 75, 3, 40, LIGHT_BLUE, WHITE);
    this.options.forEach((option, i) => {
      if (!option.active) return;
      let text = words.menu[option.id];
      let offset = 0;
      if (i === this.current) {
        text = `> ${text}`;
        offset = -30;
        if (option.id === 'code') {
          offset = -150;
          text += `: ${this.code}_`;
        }
      }
      painter.text(text, 50, 2, 250 + offset, 250 + i * 80, LIGHT_BLUE, WHITE);
    });
  }

  drawLevel(now) {
    const { painter, words, level, place } = this;
    painter.background();
    for (const { field, x, y, fences } of place.tiles) {
      const at = (dx, dy) => [f(dx + place.x), f(dy + place.y)];
      painter.tile(spriteOf(field.look), ...at(x, y), [...field.tint, field.alpha]);
      if (field.func === 'finish') painter.tile(spriteOf('ship'), ...at(x, y), [...field.firstTint, 255]);
      else if (field.fenced) {
        for (const fence of fences) painter.tile(spriteOf(fence.look), ...at(fence.x, fence.y), [255, 255, 255, 255]);
      }
    }
    const hero = `hero${level.hero.face}`;
    const { x, y } = isometric(level.hero.x, level.hero.y, hero);
    painter.tile(spriteOf(hero), f(x + place.x), f(y + place.y), [255, 255, 255, 255]);

    const centered = (text, size, outline, top) => painter.centered(text, size, outline, top, WHITE, LIGHT_BLUE);
    const entry = this.levels[this.index];
    if (level.state === SHOWING_INFO) {
      centered(`${words.levelCode}${entry.code}`, 40, 1, 10);
      centered(words.toStart, 50, 1, HEIGHT - 150);
      centered(words.messages[this.index] ?? entry.message, 40, 1, HEIGHT - 100);
    } else if (level.state === COUNTING) {
      const left = Math.ceil(f(COUNTING_SECONDS - seconds(level.since, now)));
      centered(String(left), 80, 3, HEIGHT / 2 - 80);
    } else if (level.state === WON) {
      centered(words.finished, 80, 3, HEIGHT / 2 - 80);
    } else if (level.state === LOST) {
      centered(words.lost, 80, 3, HEIGHT / 2 - 80);
    }
  }

  drawEnd() {
    const { painter, words } = this;
    painter.background();
    painter.centered(words.congratulations, 90, 3, HEIGHT / 2 - 160, WHITE, LIGHT_BLUE);
    painter.centered(words.allFinished, 60, 3, HEIGHT / 2 - 60, WHITE, LIGHT_BLUE);
    painter.centered(words.toMenu, 50, 1, HEIGHT - 150, WHITE, LIGHT_BLUE);
  }

  drawCredits() {
    const { painter, words } = this;
    painter.background();
    let y = Math.trunc(this.creditsOffset) + 680;
    const line = (step, text, size, outline) => {
      y += step;
      painter.centered(text, size, outline, y, LIGHT_BLUE, WHITE);
    };
    const c = words.credits;
    line(0, 'Space Logic Adventure', 75, 3);
    line(150, c.idea, 45, 2);
    line(50, 'Jakub Mlokosiewicz (github.com/hckr)', 40, 2);
    line(100, c.graphics, 45, 2);
    line(50, 'Space Kit by Kenney.nl', 40, 2);
    line(45, c.adapted, 30, 2);
    line(90, c.font, 45, 2);
    line(50, `VT323 ${c.by} Peter Hull ${c.and} Jacques Le Bailly`, 40, 2);
    line(100, c.music, 45, 2);
    line(50, 'freesound.org/people/LittleRobotSoundFactory/', 40, 2);
    line(45, 'freesound.org/people/landlucky/', 40, 2);
    line(45, c.adapted, 30, 2);
  }
}
