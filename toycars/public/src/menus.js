// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// The original's menus (main.cpp, Menu.cpp, TcPreferences.cpp) without the drawing: which boxes are shown, which one
// is chosen and what choosing it does. "Quit" and the screen, music and controller settings are not here.

import { CARS, TRACKS } from '../data/data.js';

const MODES = ['race', 'potato', 'knock'];
export const MAX_PLAYERS = 80;
export const DEFAULTS = { particles: 6000, fuse: 60, sound: true };

const AI = 0;
const DONE = 2;
const CANCEL = 3;
const SAVE = 4;

export class Menus {
  constructor(settings = DEFAULTS) {
    this.settings = { ...DEFAULTS, ...settings };
    this.main = 0;
    this.toMain();
  }

  toMain() {
    this.screen = 'main';
    this.current = this.main;
  }

  open(screen) {
    this.screen = screen;
    this.current = 0;
  }

  /** What is to be drawn, in the words of `text`. */
  view(text) {
    if (this.screen === 'credits') return { kind: 'credits', lines: text.credits, footer: text.anyKey };
    const { title, items } = this.boxes(text);
    return { kind: 'menu', title, items, current: this.current };
  }

  boxes(text) {
    const number = (this.setup?.players.length ?? 0) + 1;
    switch (this.screen) {
      case 'type':
        return { title: text.chooseType, items: text.types };
      case 'track':
        return { title: text.chooseTrack, items: TRACKS.map((t) => t.name) };
      case 'player':
        return { title: text.addPlayer(number), items: [text.aiPlayer, text.humanPlayer, text.done] };
      case 'car':
        return { title: text.chooseCar(number), items: CARS.map((c) => c.name) };
      case 'preferences': {
        const { particles, fuse, sound } = this.draft;
        return {
          title: '',
          items: [text.particles(particles), text.fuse(fuse), text.sounds(sound), text.cancel, text.save],
        };
      }
      default:
        return { title: '', items: text.main };
    }
  }

  get count() {
    return { main: 3, type: 3, track: TRACKS.length, player: 3, car: CARS.length, preferences: 5 }[this.screen] ?? 0;
  }

  /** Up and down stop at the ends. */
  move(step) {
    this.current = Math.min(Math.max(this.current + step, 0), Math.max(this.count - 1, 0));
    if (this.screen === 'main') this.main = this.current;
  }

  /**
   * Choose a box. Returns null, {type: 'start', setup: {mode, track, players}} or {type: 'save', settings}.
   */
  choose(index = this.current) {
    if (this.screen === 'credits') {
      this.toMain();
      return null;
    }
    if (!Number.isInteger(index) || index < 0 || index >= this.count) return null;
    this.current = index;
    switch (this.screen) {
      case 'main':
        this.main = index;
        if (index === 0) this.open('type');
        else if (index === 1) {
          this.draft = { ...this.settings };
          this.open('preferences');
        } else this.open('credits');
        return null;
      case 'type':
        this.setup = { mode: MODES[index], players: [] };
        this.open('track');
        return null;
      case 'track':
        this.setup.track = TRACKS[index].name;
        this.playerItem = 0;
        this.open('player');
        return null;
      case 'player':
        this.playerItem = index;
        if (index === DONE) {
          const needed = this.setup.mode === 'race' ? 1 : 2;
          return this.setup.players.length >= needed ? this.start() : null;
        }
        this.ai = index === AI;
        this.open('car');
        return null;
      case 'car':
        this.setup.players.push({ car: CARS[index].id, ai: this.ai });
        if (this.setup.players.length >= MAX_PLAYERS) return this.start();
        this.open('player');
        this.current = this.playerItem;
        return null;
      default:
        return this.preference(index);
    }
  }

  preference(index) {
    const draft = this.draft;
    if (index === 0) draft.particles = draft.particles < 10000 ? draft.particles + 1000 : 1000;
    else if (index === 1) draft.fuse = draft.fuse < 180 ? draft.fuse + 15 : 5;
    else if (index === 2) draft.sound = !draft.sound;
    else if (index === CANCEL) this.toMain();
    else if (index === SAVE) {
      this.settings = draft;
      this.toMain();
      return { type: 'save', settings: this.settings };
    }
    return null;
  }

  start() {
    const setup = this.setup;
    this.setup = null;
    this.toMain();
    return { type: 'start', setup };
  }

  /** Escape: every screen goes back to the main menu, as in the original. */
  back() {
    this.setup = null;
    this.toMain();
  }
}
