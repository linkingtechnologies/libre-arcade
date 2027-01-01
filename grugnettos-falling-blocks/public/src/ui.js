// SPDX-License-Identifier: GPL-3.0-or-later
//
// Browser shell: the choice of the game, painting, keyboard input and the
// clock. What the keys and the timer do is in loop.js (after game.c), a game for
// two is in match.js, and what is on the screen is composed by screen.js (after
// curses.c).

import { LANGUAGES, WORDS } from "./i18n.js";
import { NetrisLoop, originalKey } from "./loop.js";
import { LEVELS, NetrisMatch, SPEEDS } from "./match.js";
import { PLAYERS, shortName, year } from "./players.js";
import { bastetChooser } from "./ai/bastet.js";
import { composeBoards } from "./screen.js";

// setTimeout in the microseconds that loop.js and timer.js count.
const scheduler = {
  now: () => Math.round(performance.now() * 1000),
  set: (callback, delay) => setTimeout(callback, delay / 1000),
  clear: (handle) => clearTimeout(handle),
};

// curses.c asks for the terminal's own eight colours and does not define them.
// These are xterm's, on a black terminal: the index is the netris.h block type
// (white, blue, magenta, cyan, yellow, green, red).
const COLORS = ["#000000", "#e5e5e5", "#0000ee", "#cd00cd", "#00cdcd", "#cdcd00", "#00cd00", "#cd0000"];
const TEXT_COLOR = "#e5e5e5";

// One character cell, in canvas units; the canvas is painted at twice that
// size so it stays sharp when the page scales it.
const CELL_WIDTH = 10;
const CELL_HEIGHT = 20;
const SCALE = 2;
const FONT = '17px ui-monospace, "DejaVu Sans Mono", "Cascadia Mono", Consolas, monospace';

const LANGUAGE_KEY = "netris.language";
const CHOICE_KEY = "netris.choice";
const LEVEL_ICONS = ["🙂", "🌱", "🎯", "🔥", "👑"]; // those of Grugnetto's Briscola

function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // the choice lasts until the page is closed
  }
}

// What was chosen last time, as far as it still makes sense.
function lastChoice() {
  let saved = {};
  try {
    saved = JSON.parse(stored(CHOICE_KEY)) ?? {};
  } catch {
    // nothing usable
  }
  const index = (value, list, fallback) => (Number.isInteger(value) && list[value] ? value : fallback);
  return {
    mode: saved.mode === "solo" ? "solo" : "match",
    level: index(saved.level, LEVELS, 1),
    speed: index(saved.speed, SPEEDS, 2),
    opponent: Object.hasOwn(PLAYERS, saved.opponent ?? "") ? saved.opponent : "", // "": drawn from the level
    badPieces: saved.badPieces === true,
    autopilot: saved.autopilot === true,
    player: Object.hasOwn(PLAYERS, saved.player ?? "") ? saved.player : "sr", // who plays for you
  };
}

// A player's name without its authors and year.

class NetrisUI {
  constructor(root) {
    const find = (selector) => root.querySelector(selector);
    this.canvas = find("#board");
    this.ctx = this.canvas.getContext("2d");
    this.statusEl = find("#status");
    this.setupEl = find("#setup");
    this.playEl = find("#play");
    this.formEl = find("#setup-form");
    this.modeEl = find("#mode");
    this.levelEl = find("#level");
    this.levelsEl = root.querySelector("#levels");
    this.levelsButton = find("#open-levels");
    this.speedEl = find("#speed");
    this.opponentEl = find("#opponent");
    this.piecesEl = find("#pieces");
    this.autopilotEl = find("#autopilot");
    this.playerEl = find("#player");
    this.playerFieldEl = find("#player-field");
    this.fasterEl = find("#faster");
    this.watchEl = find("#watch");
    this.resumeEl = find("#resume");
    this.newGameEl = root.querySelector("#new-game");
    this.helpEl = root.querySelector("#help");
    this.page = root;

    const language = stored(LANGUAGE_KEY);
    this.language = LANGUAGES.includes(language) ? language
      : navigator.language?.startsWith("it") ? "it" : "en";
    this.choice = lastChoice();
    this.against = null; // the name of the one now playing
    this.match = null;
    this.loop = null;
    this.held = false; // paused by the page, not by the player

    this.listen();
    this.speak();
    this.openSetup();
  }

  get words() {
    return WORDS[this.language];
  }

  listen() {
    const on = (element, event, handler) => element.addEventListener(event, handler);
    for (const button of this.page.querySelectorAll("[data-choose]")) {
      on(button, "click", () => {
        this.language = button.dataset.choose;
        remember(LANGUAGE_KEY, this.language);
        button.blur(); // the keys are the game's again
        this.speak();
      });
    }
    on(this.formEl, "change", () => this.readSetup());
    on(this.formEl, "submit", (event) => {
      event.preventDefault();
      this.readSetup();
      remember(CHOICE_KEY, JSON.stringify(this.choice));
      document.activeElement?.blur();
      this.showGame();
      this.start();
    });
    on(this.resumeEl, "click", () => {
      this.resumeEl.blur();
      this.showGame();
      this.release();
    });
    // The original's "f" and "s", for those who have no use for the keys.
    for (const [button, key] of [[this.fasterEl, "f"], [this.watchEl, "s"]]) {
      on(button, "click", () => {
        button.blur();
        this.press(key);
      });
    }
    on(this.newGameEl, "click", () => {
      this.newGameEl.blur();
      this.openSetup();
    });
    on(this.levelsButton, "click", () => {
      this.levelsEl.showModal();
      this.levelsEl.scrollTop = 0;
    });
    on(this.page.querySelector("#close-levels"), "click", () => this.levelsEl.close());
    on(this.page.querySelector("#open-help"), "click", () => {
      this.hold();
      this.helpEl.showModal();
      this.helpEl.scrollTop = 0;
    });
    on(this.page.querySelector("#close-help"), "click", () => this.helpEl.close());
    on(this.helpEl, "close", () => {
      document.activeElement?.blur();
      if (!this.playEl.hidden) this.release();
    });
  }

  // Every word of the page in the chosen language.
  speak() {
    const words = this.words;
    this.page.documentElement.lang = this.language;
    for (const element of this.page.querySelectorAll("[data-say]")) element.textContent = words[element.dataset.say];
    for (const element of this.page.querySelectorAll("[data-language]")) element.hidden = element.dataset.language !== this.language;
    for (const element of this.page.querySelectorAll("[data-choose]")) {
      element.setAttribute("aria-pressed", String(element.dataset.choose === this.language));
    }
    this.fillLists();
    this.draw();
  }

  fillLists() {
    const words = this.words;
    const option = (value, text) => {
      const element = this.page.createElement("option");
      element.value = value;
      element.textContent = text;
      return element;
    };
    const stars = (i) => "★".repeat(i + 1) + "☆".repeat(LEVELS.length - 1 - i);
    const levelName = (i) => `${LEVEL_ICONS[i]} ${stars(i)} · ${words.levels[i]}`;
    this.modeEl.replaceChildren(option("match", words.modeMatch), option("solo", words.modeSolo));
    this.piecesEl.replaceChildren(option("normal", words.piecesNormal), option("bad", words.piecesBad));
    this.levelEl.replaceChildren(...LEVELS.map((level, i) => option(String(i), levelName(i))));
    this.speedEl.replaceChildren(...SPEEDS.map((speed, i) => option(String(i), words.speeds[i])));
    const playerName = (one) => (one === "xlock" ? `${shortName(one)} (${words.randomMoves})` : shortName(one));
    this.playerEl.replaceChildren(...Object.keys(PLAYERS).map((one) => option(one, playerName(one))));
    const groups = LEVELS.map(({ players }, i) => [words.levels[i], players]);
    groups.push([words.onNoLevel, Object.keys(PLAYERS).filter((one) => !LEVELS.some(({ players }) => players.includes(one)))]);
    this.opponentEl.replaceChildren(option("", words.anyOpponent), ...groups.map(([label, players]) => {
      const group = this.page.createElement("optgroup");
      group.label = label;
      group.append(...players.map((one) => option(one, playerName(one))));
      return group;
    }));
    this.levelsButton.setAttribute("aria-label", words.levelsInfo);
    this.levelsButton.title = words.levelsInfo;
    this.fillLevels([...LEVELS.map(({ players }, i) => [levelName(i), players]), groups.at(-1)]);
    this.showChoice();
  }

  // The window behind the ⓘ: who plays at each level, and from which year.
  fillLevels(groups) {
    const add = (parent, tag, text = "") => {
      const element = this.page.createElement(tag);
      element.textContent = text;
      parent.append(element);
      return element;
    };
    const list = this.page.querySelector("#levels-list");
    list.replaceChildren();
    for (const [title, players] of groups) {
      add(list, "h3", title);
      const rows = add(list, "ul");
      for (const one of players) {
        const row = add(rows, "li");
        add(row, "span", shortName(one));
        add(row, "span", year(one));
      }
    }
  }

  showChoice() {
    const { mode, level, speed, opponent, badPieces, autopilot, player } = this.choice;
    this.modeEl.value = mode;
    this.levelEl.value = String(level);
    this.speedEl.value = String(speed);
    this.opponentEl.value = opponent;
    this.piecesEl.value = badPieces ? "bad" : "normal";
    this.autopilotEl.checked = autopilot;
    this.playerEl.value = player;
    this.playerFieldEl.hidden = !autopilot;
    for (const part of this.formEl.querySelectorAll("[data-mode]")) part.hidden = part.dataset.mode !== mode;
    // A chosen opponent has its own strength; xlock has its own pace as well.
    this.levelEl.disabled = opponent !== "";
    this.speedEl.disabled = opponent === "xlock";
  }

  readSetup() {
    this.choice = {
      mode: this.modeEl.value,
      level: Number(this.levelEl.value),
      speed: Number(this.speedEl.value),
      opponent: this.opponentEl.value,
      badPieces: this.piecesEl.value === "bad",
      autopilot: this.autopilotEl.checked,
      player: this.playerEl.value,
    };
    this.showChoice();
  }

  openSetup() {
    this.hold();
    this.showChoice();
    this.resumeEl.hidden = !this.loop || this.over;
    this.newGameEl.hidden = true;
    this.playEl.hidden = true;
    this.setupEl.hidden = false;
  }

  showGame() {
    this.setupEl.hidden = true;
    this.playEl.hidden = false;
    this.newGameEl.hidden = false;
  }

  // The game waits while its rules or the choice of another one are on screen.
  hold() {
    if (!this.loop || this.over || this.loop.paused) return;
    (this.match ?? this.loop).key("p");
    this.held = true;
  }

  release() {
    if (this.held && !this.over && this.loop.paused) (this.match ?? this.loop).key("p");
    this.held = false;
  }

  start() {
    this.match?.stop();
    this.loop?.timer.set(0, 0);
    this.match = null;
    this.loop = null;
    this.held = false;
    const { mode, level, speed, opponent, badPieces, autopilot, player } = this.choice;
    // util.c InitUtil seeds with time(0): seconds, and shown on the screen.
    const seed = Math.floor(Date.now() / 1000);
    const onChange = () => this.draw();
    if (mode === "solo") {
      this.loop = new NetrisLoop({
        seed, scheduler, onChange, player,
        chooser: badPieces ? bastetChooser() : null,
      });
    } else {
      const { players } = LEVELS[level];
      this.against = opponent || players[Math.floor(Math.random() * players.length)];
      const { step } = SPEEDS[speed];
      this.match = new NetrisMatch({ seed, scheduler, player: this.against, step, onChange });
      this.loop = this.match.you;
      this.loop.player = player;
    }
    if (autopilot) this.loop.toggleRobot();
    this.draw();
  }

  get over() {
    return this.match ? this.match.result !== null : this.loop.game.gameOver;
  }

  // Returns true when the key was one of the game's.
  press(eventKey) {
    if (eventKey.toLowerCase() === "r") this.start();
    else {
      const key = originalKey(eventKey);
      if (!key) return false;
      (this.match ?? this.loop).key(key);
    }
    return true;
  }

  // The keys belong to the game only while it is on the screen.
  get playing() {
    return !this.playEl.hidden && !this.helpEl.open;
  }

  draw() {
    // The first alarm can only come after the constructor, so loop is set.
    if (!this.loop) return;
    const { you, computer } = this.words;
    this.paint(this.match
      ? composeBoards(this.match.boards(), [you, computer])
      : composeBoards([this.loop.game.board]));
    this.statusEl.textContent = this.status();
    // "f" is only for a game for one, "s" only for a game for two.
    this.fasterEl.hidden = Boolean(this.match);
    this.watchEl.hidden = !this.match;
    this.watchEl.textContent = this.match?.spied ? this.words.follow : this.words.freeze;
    this.fasterEl.disabled = this.watchEl.disabled = this.over;
  }

  // Not on the original's screen, which simply ends with the program and knows
  // nothing of a choice of opponents.
  status() {
    const words = this.words;
    if (this.match?.result) return this.match.result === "won" ? words.won : words.lost;
    if (!this.match && this.loop.game.gameOver) return words.over;
    const parts = [];
    if (this.match) {
      const { level, speed, opponent } = this.choice;
      parts.push(opponent ? words.vs(shortName(this.against)) : `${words.vsComputer}: ${words.levels[level]}`);
      if (this.against !== "xlock") parts.push(words.atSpeed(words.speeds[speed]));
    }
    if (this.loop.paused) parts.unshift(words.paused);
    if (this.loop.robot) parts.push(words.autopilot(shortName(this.choice.player)));
    if (!this.match && this.choice.badPieces) parts.push(words.difficult);
    return parts.join(" · ");
  }

  paint({ chars, colors }) {
    const { ctx } = this;
    const columns = chars[0].length;
    const rows = chars.length;
    const width = columns * CELL_WIDTH * SCALE;
    const height = rows * CELL_HEIGHT * SCALE;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.canvas.style.setProperty("--ratio", String(width / height));
    }
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = COLORS[0];
    ctx.fillRect(0, 0, columns * CELL_WIDTH, rows * CELL_HEIGHT);
    ctx.font = FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let row = 0; row < rows; ++row) {
      for (let col = 0; col < columns; ++col) {
        const color = colors[row][col];
        const x = col * CELL_WIDTH;
        const y = row * CELL_HEIGHT;
        if (color) {
          ctx.fillStyle = COLORS[color];
          ctx.fillRect(x, y, CELL_WIDTH, CELL_HEIGHT);
        }
        if (chars[row][col] === " ") continue;
        // PlotBlock1 writes blocks in black on their colour.
        ctx.fillStyle = color ? COLORS[0] : TEXT_COLOR;
        ctx.fillText(chars[row][col], x + CELL_WIDTH / 2, y + CELL_HEIGHT / 2);
      }
    }
  }
}

function boot() {
  const ui = new NetrisUI(document);
  window.addEventListener("keydown", (event) => {
    // Leave the browser's own shortcuts alone.
    if (event.ctrlKey || event.metaKey || event.altKey || !ui.playing) return;
    if (ui.press(event.key)) event.preventDefault();
  });
}

document.addEventListener("DOMContentLoaded", boot);
