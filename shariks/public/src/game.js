// SPDX-FileCopyrightText: 2003-2014 Mikhail Kryshen
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The controller half of Shariks 0.3.0's Game and Field classes: menu,
// messages, keys and the three-second wait after a win. No DOM here.

import { Field, Keyboarder, GAME_FINISHED, GAME_MENU, GAME_PAUSED, GAME_RUNNING } from "./field.js";

export const TITLE = "Shariks";
export const VERSION = "0.3.0";
/** The original's 60 fps repaint interval, in nanoseconds. */
export const FRAME_NS = Math.floor(1000000000 / 60);
const WIN_DELAY_NS = 3000000000;

export const MENU_ITEMS = ["Single Player", "Two Players", "Three Players", "Four Players"];

// Colour and control set of each player, by number of players.
const LINEUPS = [
  [["green", 0]],
  [["green", 0], ["blue", 3]],
  [["green", 0], ["blue", 1], ["red", 3]],
  [["green", 0], ["blue", 1], ["red", 2], ["black", 3]],
];

const KEY = { enter: 10, pause: 19, escape: 27, up: 38, down: 40 };

export class Game {
  constructor(random, placement) {
    this.field = new Field(random, placement, (winner) => {
      this.message = `${winner.name} wins!`;
      this.menuDelay = WIN_DELAY_NS;
    });
    this.message = null;
    this.menu = null; // { selected } while the menu takes the keys
    this.menuDelay = 0;
    this.displayMenu();
  }

  displayMenu() {
    this.menu = { selected: 0 };
    this.repaintMenu();
  }

  repaintMenu() {
    const lines = MENU_ITEMS.map((item, i) => (i === this.menu.selected ? `> ${item} <` : item));
    this.message = `${TITLE} ${VERSION}            \n            www.games1729.com\n \n${lines.join("\n")}`;
  }

  startGame(count) {
    const players = LINEUPS[count - 1].map(([color, keys]) =>
      new Keyboarder(this.field, color, `${color[0].toUpperCase()}${color.slice(1)} player`, keys));
    this.menu = null;
    this.message = null;
    this.field.start(players);
  }

  keyPressed(keyCode) {
    // Who is listening is decided before the key is handled, as in AWT.
    const running = this.field.state === GAME_RUNNING;
    const menu = this.menu;

    if (keyCode === KEY.escape) {
      if (running || this.field.state === GAME_PAUSED) {
        this.field.changeGameState(GAME_MENU);
        this.displayMenu();
        if (!menu) return;
      }
    } else if (keyCode === KEY.pause) {
      if (running) {
        this.field.changeGameState(GAME_PAUSED);
        this.message = "*** Pause ***";
      } else if (this.field.state === GAME_PAUSED) {
        this.message = null;
        this.field.changeGameState(GAME_RUNNING);
      }
    }

    if (menu) this.menuKey(keyCode);
    else if (running) for (const p of this.field.players) p.keyPressed(keyCode);
  }

  keyReleased(keyCode) {
    // Players stop listening while the game is not running, so a key let go
    // during a pause leaves its direction set, as in the original.
    if (this.field.state === GAME_RUNNING) for (const p of this.field.players) p.keyReleased(keyCode);
  }

  menuKey(keyCode) {
    if (keyCode === KEY.up || keyCode === KEY.down) {
      const step = keyCode === KEY.up ? -1 : 1;
      this.menu.selected = (this.menu.selected + step + MENU_ITEMS.length) % MENU_ITEMS.length;
      this.repaintMenu();
    } else if (keyCode === KEY.escape) {
      if (this.field.state === GAME_MENU) {
        this.menu = null;
        this.message = null;
        this.field.changeGameState(GAME_RUNNING);
      }
    } else if (keyCode === KEY.enter) {
      this.startGame(this.menu.selected + 1);
    }
  }

  /** One frame of `lag` nanoseconds. */
  update(lag = FRAME_NS) {
    if (this.field.state === GAME_FINISHED && this.menuDelay > 0) {
      this.menuDelay -= lag;
      if (this.menuDelay <= 0) this.displayMenu();
    }
    this.field.update(lag);
  }
}
