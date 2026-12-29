// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from HCApp (HolotzCastle.cpp, HCPlaylist and HCLoadSaveSlot,
// Copyright 2004 Juan Carlos Seijo Pérez, GPL-2.0-or-later): the introduction,
// the menu, the story scenes, the levels and what lies between them.

import { INPUT } from './character.mjs';
import { CREDITS } from './credits.mjs';
import { parseLevel } from './formats.mjs';
import { DIFFICULTY, FRAME_MS, HEIGHT, Level, WIDTH, randomSource } from './level.mjs';
import { Menu } from './menu.mjs';
import { Script, parseScript } from './script.mjs';
import { Mixer } from './sound.mjs';
import { Timer } from './sprite.mjs';
import { fade, rgb, surface } from './surface.mjs';
import { ALIGN, Balloon, printShaded } from './text.mjs';
import { loadTheme, picture } from './theme.mjs';
import { wavHeader } from './wav.mjs';

const f = Math.fround;

export const STORIES = ['holotzcastle', 'milanb'];
export const SLOTS = 5;

const KEYS = { ArrowLeft: INPUT.LEFT, ArrowRight: INPUT.RIGHT, ArrowUp: INPUT.UP, ArrowDown: INPUT.DOWN, Space: INPUT.JUMP };

const CREDIT_PICTURES = ['programming', 'story', 'drawing0', 'drawing1', 'drawing2', 'animation0', 'animation1', 'animation2', 'animation3', 'music'];

const utf8 = new TextDecoder();

/** A picture that can fade: a surface, where it is and how solid. */
const sprite = (image, alpha = 255) => ({ image, x: 0, y: 0, alpha });
const draw = (item, screen) => fade(item.image, screen, Math.trunc(item.x), Math.trunc(item.y), item.alpha);
const change = (item, by) => (item.alpha = (item.alpha + by) & 0xff);
const middle = (a, b) => Math.trunc((a - b) / 2);

export class App {
  /**
   * names, read: the data files (read(name) -> bytes).
   * fonts: small, medium and large (see text.mjs).
   * storage: { get(key), set(key, value) } for preferences and saved games.
   * options: `video`, menu entries of the desktop game that need the host (a
   * list of sizes, with Exit); `advert`, the original's advertisements for
   * two sites that are gone, kept only for the comparison with it.
   * Sounds are heard through `mixer.listener`.
   */
  constructor({ names, read, fonts, storage, video = null, advert = false, seed = 1 }) {
    this.advert = advert;
    this.names = new Set(names);
    this.dataNames = names;
    this.read = read;
    this.fonts = fonts;
    this.storage = storage;
    this.video = video;
    this.rand = randomSource(seed);
    this.clock = { ticks: 0 };
    this.screen = surface(WIDTH, HEIGHT);
    this.themes = new Map();
    this.held = new Set();
    this.events = [];
    this.story = 0;
    this.levelNumber = 1;
    this.languages = this.text('languages.txt').split(/\r?\n/).filter(Boolean).map((line) => line.split(';'));
    this.prefs = { language: 0, difficulty: DIFFICULTY.NORMAL, ...storage.get('preferences') };
    this.generalTimer = new Timer(this.clock, 1);
    this.mixer = new Mixer(this.clock, (name) => wavHeader(this.read(`sound/${name}.wav`)).frames);
    this.mixer.enabled = this.prefs.sound !== false;
    // The sounds the program keeps from one screen to the next, as the original does.
    const chunks = ['mainTitle', 'credits', 'gameOver', 'beginLevel', 'acquired', 'endLevel', 'unlocked'];
    this.audio = Object.fromEntries(chunks.map((name) => [name, this.mixer.chunk()]));
    this.clear();
    this.state = this.lastState = 'intro';
    this.changed = false;
    this.enter('intro');
  }

  // Files.
  text(name) {
    return utf8.decode(this.read(name));
  }
  localised(kind, file) {
    return this.text(`${kind}/${this.languages[this.prefs.language][1]}/${file}`);
  }
  picture(name, key = 0) {
    const image = picture(this.read(name));
    image.key = key;
    return image;
  }
  path(extension, folder = '') {
    return `stories/${STORIES[this.story]}/${folder}level${String(this.levelNumber).padStart(3, '0')}.${extension}`;
  }

  // Keys. A key counts when it is let go, except for the ones held to play.
  keyDown(code) {
    this.held.add(code);
  }
  keyUp(code, shift = false) {
    this.held.delete(code);
    this.events.push([code, shift]);
  }

  /** One frame of 40 ms: the keys, then the state's update, then its picture. */
  step() {
    this.clock.ticks += FRAME_MS;
    for (const [code, shift] of this.events.splice(0)) this.released(code, shift);
    if (this.changed) this.process();
    this[`update_${this.state}`]?.();
    this[`draw_${this.state}`]();
    return this.screen;
  }

  go(state) {
    this.lastState = this.state;
    this.state = state;
    this.changed = true;
  }
  now(state) {
    this.go(state);
    this.process();
  }

  released(code, shift) {
    const enter = code === 'Enter' || code === 'NumpadEnter';
    switch (this.state) {
      case 'playing':
        if (code === 'Escape') this.now('menu');
        else if (code === 'KeyP') this.now('paused');
        else if (code === 'F1') {
          this.now('paused');
          this.openHelp();
        }
        break;
      case 'endlevel':
        break;
      case 'gameover':
        if (enter) this.now('playing');
        else if (code === 'Escape') this.now('menu');
        break;
      case 'script':
        if (enter) this.now('endlevel');
        else if (code === 'Space') this.script.skip();
        else if (code === 'Escape') this.now('menu');
        else if (code === 'KeyP') this.now('paused');
        break;
      case 'paused':
        if (code === 'Escape' || code === 'F1' || code === 'KeyP') {
          this.help = null;
          this.now(this.lastState);
        }
        break;
      case 'menu':
        if (!this.help) this.menu.key(code, shift);
        else if (code === 'Escape' || code === 'F1' || code === 'KeyP') this.help = null;
        break;
      default:
        this.now('menu');
    }
  }

  clear() {
    this.script?.free();
    for (const name of ['acquired', 'endLevel', 'mainTitle', 'credits', 'gameOver']) this.audio[name].free();
    this.back = this.backText = this.help = this.menu = this.title = this.intro = this.credits = this.script = this.level = null;
  }

  process() {
    this.changed = false;
    const from = this.lastState;
    const to = this.state;
    if (from === 'paused') {
      this.level.timer.resume();
      this.back = this.backText = null;
      return;
    }
    const within = { playing: ['endlevel', 'script', 'paused', 'gameover'], script: ['endlevel', 'paused', 'gameover'] };
    if (within[from] ? !within[from].includes(to) : true) this.clear();
    this.enter(to);
  }

  enter(state) {
    if (state === 'intro') this.openIntro();
    else if (state === 'menu') this.openMenu();
    else if (state === 'playing') this.openLevel();
    else if (state === 'paused') this.openPause();
    else if (state === 'gameover') this.openGameOver();
    else if (state === 'endlevel') this.back = sprite(this.snapshot());
    else if (state === 'credits') this.openCredits();
  }

  openGameOver() {
    this.generalTimer.start();
    if (this.mixer.enabled) this.audio.gameOver.load('HCGameOver').fadeIn(5000);
  }

  snapshot() {
    return surface(WIDTH, HEIGHT, this.screen.pixels.slice());
  }
  fill(colour = 0) {
    this.screen.pixels.fill(colour);
  }

  // Introduction.
  openIntro() {
    const word = this.localised('intro', 'intro.txt').trim().split(/\s+/)[0];
    const logo = sprite(this.picture('intro/intro.tga'), 0);
    const fun = this.advert ? sprite(this.picture('intro/ff.tga', 0xffff), 0) : null;
    const words = sprite(this.fonts[1].shaded(word, [0xff, 0xcc, 0], [0, 0, 0]), 0);
    for (const item of [logo, fun].filter(Boolean)) {
      item.x = middle(WIDTH, item.image.width);
      item.y = middle(HEIGHT, item.image.height);
    }
    words.x = middle(WIDTH, words.image.width);
    const below = logo.y + logo.image.height;
    words.y = f(below + Math.trunc((HEIGHT - below - words.image.height) / 2));
    this.intro = { logo, fun, words };
    this.generalTimer.start(1000);
  }
  /** The introduction's clock. Without the advertisement it starts past it. */
  introTime() {
    return this.generalTimer.total() + (this.advert ? 0 : 7000);
  }
  update_intro() {
    const t = this.introTime();
    const { logo, fun, words } = this.intro;
    if (t > 10000) {
      if (logo.alpha > 0) {
        change(logo, -15);
        change(words, -15);
      } else this.now('menu');
    } else if (t > 7000) {
      if (logo.alpha < 255) change(logo, 15);
      else if (t > 8000 && words.alpha < 255) change(words, 15);
    } else if (t > 5000) {
      if (fun.alpha > 0) change(fun, -15);
    } else if (fun.alpha < 255) change(fun, 15);
  }
  draw_intro() {
    if (!this.intro) return;
    const t = this.introTime();
    if (t < 6000) {
      this.fill(0xffff);
      draw(this.intro.fun, this.screen);
    } else if (t < 7000) {
      const a = 255 - Math.trunc(((t - 6000) * 255) / 1000);
      this.fill(rgb(a, a, a));
    } else {
      this.fill();
      draw(this.intro.logo, this.screen);
      draw(this.intro.words, this.screen);
    }
  }

  // Menu.
  openMenu() {
    this.title = sprite(this.picture('main/main.tga'), 0);
    this.title.x = middle(WIDTH, this.title.image.width);
    this.title.y = Math.trunc((HEIGHT - this.title.image.height) / 8);
    this.menu = new Menu(this.fonts[2], this.entries());
    this.audio.mainTitle.load('HCMainTitle');
    if (this.mixer.enabled) this.audio.mainTitle.fadeIn(1000, -1);
  }
  entries() {
    const lines = this.localised('menu', 'menu.txt').split('\n').map((line) => line.replace(/\r$/, ''));
    const [resume, play, help, options, videoWord, size, depth, windowWord, windowed, full, defaults, soundWord, on, off,
      difficulty, toy, easy, medium, hard, language, load, save, credits, exit] = lines;
    const nothing = () => {};
    const slots = (act, emptyToo) =>
      Array.from({ length: SLOTS }, (_, slot) => {
        const saved = this.storage.get(`slot${slot}`);
        if (saved) return { label: `< ${saved.story} - ${saved.level} >`, action: () => act(slot, saved) };
        return { label: '< ******* >', action: emptyToo ? () => act(slot) : null };
      });
    const level = (label, value) => ({
      label,
      action: () => {
        this.prefs.difficulty = value;
        this.savePreferences();
        this.menu.root();
      },
    });
    const desktop = this.video && {
      label: videoWord,
      children: [
        { label: size, children: this.video.map((mode) => ({ label: mode, action: nothing })) },
        { label: depth, children: ['32', '24', '16', '8'].map((bits) => ({ label: bits, action: nothing })) },
        { label: windowWord, children: [{ label: windowed, action: nothing }, { label: full, action: nothing }] },
        { label: defaults, action: nothing },
      ],
    };
    return [
      { label: resume, action: () => this.go('playing') },
      {
        label: play,
        children: STORIES.map((name, story) => ({
          label: name,
          action: () => {
            this.story = story;
            this.levelNumber = 1;
            this.go('playing');
          },
        })),
      },
      { label: help, action: () => this.openHelp() },
      {
        label: options,
        children: [
          desktop,
          { label: soundWord, children: [{ label: on, action: () => this.setSound(true) }, { label: off, action: () => this.setSound(false) }] },
          { label: difficulty, children: [level(toy, DIFFICULTY.TOY), level(easy, DIFFICULTY.EASY), level(medium, DIFFICULTY.NORMAL), level(hard, DIFFICULTY.HARD)] },
          {
            label: language,
            children: this.languages.map(([name], index) => ({
              label: name,
              action: () => {
                this.prefs.language = index;
                this.savePreferences();
                this.go('menu');
              },
            })),
          },
        ].filter(Boolean),
      },
      {
        label: load,
        children: slots((slot, saved) => {
          const story = STORIES.indexOf(saved.story);
          if (story < 0) return;
          this.story = story;
          this.levelNumber = saved.level;
          this.go('playing');
        }, false),
      },
      {
        label: save,
        children: slots((slot) => {
          this.storage.set(`slot${slot}`, { story: STORIES[this.story], level: this.levelNumber });
          this.go('menu');
        }, true),
      },
      { label: credits, action: () => this.go('credits') },
      this.video && { label: exit, action: nothing },
    ].filter(Boolean);
  }
  setSound(on) {
    this.mixer.enabled = on;
    if (!on) this.audio.mainTitle.halt();
    this.prefs.sound = on;
    this.savePreferences();
    if (on && !this.audio.mainTitle.isPlaying()) this.audio.mainTitle.fadeIn(1000, -1);
  }
  savePreferences() {
    this.storage.set('preferences', this.prefs);
  }
  openHelp() {
    const image = printShaded(this.fonts[2], ALIGN.CENTER, [0xff, 0xcc, 0], [0, 0, 0x33], this.localised('help', 'help.txt'));
    this.help = sprite(image, 128);
    this.help.x = middle(WIDTH, image.width);
    this.help.y = middle(HEIGHT, image.height);
  }
  update_menu() {
    if (this.title.alpha < 255) change(this.title, 15);
  }
  draw_menu() {
    this.fill();
    draw(this.title, this.screen);
    if (this.help) draw(this.help, this.screen);
    else this.menu.draw(this.screen);
  }

  // Levels.
  openLevel() {
    // After the menu this finds the title music already freed, and does nothing.
    if (this.mixer.enabled) this.audio.mainTitle.fadeOut(3000);
    this.loadLevel();
  }
  loadLevel() {
    this.level = null;
    if (!this.names.has(this.path('hlv'))) {
      this.levelNumber = 1;
      if (this.story + 1 < STORIES.length) {
        this.story++;
        return this.loadLevel();
      }
      this.story = 0;
      return this.now('credits');
    }
    const path = this.path('hlv');
    const data = parseLevel(this.read(path));
    if (!this.themes.has(data.theme)) this.themes.set(data.theme, loadTheme(this.read, this.dataNames, data.theme));
    const theme = this.themes.get(data.theme);
    const background = this.names.has(`${path}.tga`) ? picture(this.read(`${path}.tga`)) : null;
    this.level = new Level(data, theme, background, {
      difficulty: this.prefs.difficulty,
      rand: this.rand,
      clock: this.clock,
      font: this.fonts[2],
      mixer: this.mixer,
      audio: this.audio,
    });
    const script = this.path('hcs', `script/${this.languages[this.prefs.language][1]}/`);
    if (this.names.has(script)) {
      this.level.scripted = true;
      this.script = new Script(parseScript(this.text(script)), { level: this.level, theme, fonts: this.fonts, clock: this.clock, mixer: this.mixer });
      this.now('script');
    } else {
      if (this.mixer.enabled) this.audio.beginLevel.load('HCBeginLevel').play();
      this.level.timer.start();
    }
  }
  actions() {
    let mask = 0;
    for (const code of this.held) mask |= KEYS[code] ?? 0;
    // Left wins over right, up over down.
    if (mask & INPUT.LEFT) mask &= ~INPUT.RIGHT;
    if (mask & INPUT.UP) mask &= ~INPUT.DOWN;
    return mask;
  }
  update_playing() {
    const result = this.level.step(this.actions());
    if (result === 1) this.now('gameover');
    else if (result === 2) this.now('endlevel');
  }
  update_script() {
    this.script.update();
    this.level.step(null);
    if (this.script.finished) this.now('endlevel');
  }
  draw_playing() {
    this.level.draw(this.screen);
  }
  draw_script() {
    this.level.draw(this.screen);
  }

  // Pause, the end of a level and the end of the game.
  narrative(line) {
    const text = this.localised('messages', 'messages.txt').split('\n')[line];
    const box = new Balloon(this.clock, this.level.theme.narrative[0], this.fonts[2], text);
    box.place(middle(WIDTH, box.image.width), middle(HEIGHT, box.image.height));
    return box;
  }
  openPause() {
    this.level.timer.pause();
    this.back = sprite(this.snapshot());
    this.backText = this.narrative(1);
  }
  update_paused() {
    if (!this.help && this.backText.update()) this.backText.reset();
  }
  draw_paused() {
    this.fill();
    draw(this.back, this.screen);
    if (this.help) draw(this.help, this.screen);
    else this.backText.draw(this.screen);
  }
  update_endlevel() {
    if (this.back.alpha > 0) change(this.back, -15);
    else {
      this.levelNumber++;
      this.now('playing');
    }
  }
  draw_endlevel() {
    this.fill();
    if (this.back) draw(this.back, this.screen);
  }
  update_gameover() {
    const t = this.generalTimer.total();
    if (t <= 4000) {
      this.level.step(null);
      return;
    }
    if (!this.back) {
      this.back = sprite(this.snapshot());
      this.backText = this.narrative(0);
      this.backText.alpha = 0;
    }
    if (this.back.alpha > 0) {
      change(this.back, -15);
      change(this.backText, 15);
    } else if (t > 8000) {
      if (this.backText.alpha > 0) change(this.backText, -15);
      else this.now('playing');
    }
  }
  draw_gameover() {
    this.fill();
    if (this.back) {
      draw(this.back, this.screen);
      this.backText.draw(this.screen);
    } else this.level.draw(this.screen);
  }

  // Credits: pictures and words that scroll up.
  openCredits() {
    const pictures = [...CREDIT_PICTURES.map((name) => `credits/${name}.tga`), 'main/main.tga', 'intro/intro.tga'].map((name) => sprite(this.picture(name)));
    const colour = [128, 128, 255];
    const texts = CREDITS.map((written) => {
      const words = this.advert ? written : written.replace('\nCheck for more games at\nwww.mainreactor.net\n&\nwww.FatalFun.com', '');
      const item = sprite(printShaded(this.fonts[2], ALIGN.CENTER, [...colour], [0, 0, 0], words));
      colour[0] = (colour[0] + 18) & 0xff;
      colour[1] = (colour[1] + 10) & 0xff;
      colour[2] = (colour[2] - 36) & 0xff;
      return item;
    });
    const [programming, story, d0, d1, d2, a0, a1, a2, a3, music, castle, logo] = pictures;
    const [tProgramming, tStory, tDrawing, tAnimation, tMusic, tCastle, tLogo, thanks] = texts;
    // The last text of the list is the acknowledgements, which come first.
    thanks.y = HEIGHT;
    const under = (text, item) => (text.y = item.y + item.image.height);
    const after = (items, item) => items.forEach((next) => (next.y = item.y + 2 * item.image.height));
    programming.y = thanks.y + thanks.image.height + HEIGHT / 2;
    under(tProgramming, programming);
    after([story], programming);
    under(tStory, story);
    after([d0, d1, d2], story);
    under(tDrawing, d0);
    after([a0, a1, a2, a3], d0);
    under(tAnimation, a0);
    after([music], a0);
    under(tMusic, music);
    after([castle], music);
    under(tCastle, castle);
    after([logo], castle);
    under(tLogo, logo);
    const centre = (item) => (item.x = f((WIDTH - item.image.width) / 2));
    [...texts, castle, logo].forEach(centre);
    programming.x = f(WIDTH * f(0.3));
    story.x = f(WIDTH * f(0.5));
    for (const item of [d0, d1, d2]) item.x = f(WIDTH * f(0.2));
    for (const item of [a0, a1, a2, a3]) item.x = f(WIDTH * f(0.6));
    music.x = f(WIDTH * f(0.4));
    for (const item of [d1, d2, a1, a2, a3]) item.alpha = 0;
    this.credits = {
      pictures,
      texts,
      drawing: { items: [d0, d1, d2], out: 0, into: 1 },
      animation: { items: [a0, a1, a2, a3], out: 0, into: 1 },
      logo,
      logoText: tLogo,
    };
    // The original plays this one even with sound off.
    this.audio.credits.load('HCCredits').fadeIn(1000, -1);
  }
  update_credits() {
    const { pictures, texts, logo, logoText } = this.credits;
    for (const item of [...pictures, ...texts]) item.y -= 1;
    for (const cycle of [this.credits.drawing, this.credits.animation]) {
      if (cycle.items[cycle.out].alpha > 0) {
        change(cycle.items[cycle.out], -5);
        change(cycle.items[cycle.into], 5);
      } else {
        cycle.out = cycle.into;
        cycle.into = (cycle.into + 1) % cycle.items.length;
      }
    }
    if (logo.y <= Math.trunc((HEIGHT - logo.image.height) / 2)) {
      if (this.mixer.enabled && !this.audio.credits.fading()) this.audio.credits.fadeOut(3000);
      if (logo.alpha > 0) {
        change(logo, -5);
        if (logo.alpha < 85) change(logoText, -15);
      } else this.now('menu');
    }
  }
  draw_credits() {
    this.fill();
    if (!this.credits) return;
    for (const item of [...this.credits.pictures, ...this.credits.texts]) {
      if (item.y < HEIGHT && item.y + item.image.height > 0) draw(item, this.screen);
    }
  }
}
