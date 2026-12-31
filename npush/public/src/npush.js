// SPDX-FileCopyrightText: 2008 The nPush Developers
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// nPush, translated from npush.cpp (SourceForge revision 37). The names and
// the order follow the original; specs/port-map.md lists the differences.
//
// The original waits for a key with getch(). Here each of those places is a
// `yield`: the program stops there until send() hands it the next input:
//   { type: 'key', code }               a key of the keyboard
//   { type: 'action', action, code }    an on-screen button
//   { type: 'mouse', pressed, x, y }    the left button, in screen cells
//   { type: 'cancel' }                  the pointer was lost while held
//   { type: 'pick', index }             a tap on a line of a menu
//   { type: 'redraw' }                  the language changed

import { ACS, BOLD, NORMAL, REVERSE, Term } from './term.js';
import { WORDS } from './words.js';

export const KEY = { DOWN: 0o402, UP: 0o403, LEFT: 0o404, RIGHT: 0o405, ENTER: 0o527, MOUSE: 0o631, F0: 0o410 };

// KeyType
export const UNKNOWN = 'unknown';
export const UP = 'up';
export const DOWN = 'down';
export const LEFT = 'left';
export const RIGHT = 'right';
export const BUTTON = 'button';
export const SWITCH = 'switch';
export const QUIT = 'quit';
export const UNDO = 'undo';
// not a KeyType of the original: the player has walked there with the mouse
const WALKED = 'walked';

// where the level is drawn
export const XOFFSET = 2;
export const YOFFSET = 1;

const ENTER_CODES = new Set([KEY.ENTER, 10]);

class Config {
  constructor() {
    this.charBind = new Map([
      [KEY.UP, UP], [KEY.DOWN, DOWN], [KEY.LEFT, LEFT], [KEY.RIGHT, RIGHT],
      [9, SWITCH], [113 /* q */, QUIT], [117 /* u */, UNDO], [KEY.ENTER, BUTTON], [10, BUTTON],
    ]);
  }

  bind(type, code) {
    this.charBind.set(code, type);
  }

  lookup(code) {
    return this.charBind.get(code) ?? UNKNOWN;
  }

  // removes the binding with the lowest code, as std::map would find it
  eraseKey(type) {
    const codes = [...this.charBind.keys()].filter((c) => this.charBind.get(c) === type);
    if (codes.length) this.charBind.delete(Math.min(...codes));
  }
}

export class Level {
  // Level::Level: the file is read with fgets into 80 bytes
  constructor(text, players) {
    this.map = [];
    this.goldNeeded = 0;
    if (text === null) return;
    players.length = 0;
    const lines = text.match(/[^\n]{0,79}\n|[^\n]{1,79}/g) ?? [];
    for (let y = 0; y < lines.length; y++) {
      const buffer = lines[y];
      for (let x = 0; x < buffer.length && buffer[x] !== '\n'; x++) {
        if (buffer[x] === ',') break; // comments, ignore rest of the line
        if (buffer[x] === '@') players.push(new Player(x, y));
        if (buffer[x] === '$') this.goldNeeded++;
      }
      this.map.push([...buffer]);
    }
  }

  clone() {
    const copy = new Level(null);
    copy.map = this.map.map((row) => row.slice());
    copy.goldNeeded = this.goldNeeded;
    return copy;
  }

  // Outside the map the original reads past its memory; here it is a wall.
  getField(x, y) {
    return this.map[y]?.[x] ?? '';
  }

  setField(x, y, field) {
    this.map[y][x] = field;
  }

  moveField(x, y, dx, dy) {
    const field = this.getField(x, y);
    this.setField(x, y, ' ');
    this.setField(x + dx, y + dy, field);
  }

  addGold(count) {
    this.goldNeeded = Math.max(0, this.goldNeeded + count);
  }

  clearPath() {
    for (const row of this.map) {
      for (let i = 0; i < row.length; i++) if (row[i] === '=') row[i] = ' ';
    }
  }

  // `translate` gives the text of a comment in another language, or null.
  render(term, translate = () => null) {
    term.erase();
    let ypos = YOFFSET;
    for (const row of this.map) {
      term.move(ypos++, XOFFSET);
      let comment = false;
      let bold = false;
      for (let i = 0; i < row.length; i++) {
        let c = row[i];
        let started = false;
        term.attrset(NORMAL);
        if (!comment) {
          switch (c) {
            case ',':
              c = ' ';
              comment = started = true;
              break;
            case ';':
              c = ' ';
              comment = bold = started = true;
              break;
            case '#':
              term.colorPair(1);
              break;
            case 'x':
              term.colorPair(2);
              break;
            case '@':
              term.colorPair(3);
              break;
            case 'h':
              term.colorPair(4);
              break;
            case '$':
              term.attrset(BOLD);
              term.colorPair(1);
              break;
          }
        } else if (bold) {
          term.attrset(BOLD);
        }
        term.addch(c);
        if (started) {
          const tail = row.slice(i + 1).join('');
          const other = translate(tail.replace(/\n$/, ''));
          if (other !== null) {
            term.attrset(bold ? BOLD : NORMAL);
            term.print(other);
            if (tail.endsWith('\n')) term.addch('\n');
            break;
          }
        }
      }
    }
  }
}

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  clone() {
    return new Player(this.x, this.y);
  }

  render(term) {
    term.attrset(BOLD);
    term.colorPair(3);
    term.mvprint(this.y + YOFFSET, this.x + XOFFSET, '@');
    term.attrset(NORMAL);
  }

  // 'moved', 'complete' or 'none'
  handleInput(key, level) {
    let dx = 0;
    let dy = 0;
    if (key === UP) dy = -1;
    else if (key === DOWN) dy = 1;
    else if (key === LEFT) dx = -1;
    else if (key === RIGHT) dx = 1;
    else return 'none';
    const step = () => {
      level.moveField(this.x, this.y, dx, dy);
      this.x += dx;
      this.y += dy;
      return 'moved';
    };
    switch (level.getField(this.x + dx, this.y + dy)) {
      case '$':
        level.addGold(-1);
        return step();
      case ' ':
        return step();
      case 'O':
        // look beyond if we can push it
        if (level.getField(this.x + 2 * dx, this.y + 2 * dy) === ' ') {
          level.moveField(this.x + dx, this.y + dy, dx, dy); // move rock
          return step();
        }
        return 'none';
      case 'h': {
        const c = level.getField(this.x + 2 * dx, this.y + 2 * dy);
        if (c === 'O' || c === 'h') {
          level.setField(this.x + 2 * dx, this.y + 2 * dy, ' '); // explode
          return step();
        }
        if (c === ' ') {
          level.moveField(this.x + dx, this.y + dy, dx, dy); // move dynamite
          return step();
        }
        return 'none';
      }
      case 'x':
        return level.goldNeeded < 1 ? 'complete' : 'none';
      default:
        return 'none';
    }
  }
}

// Breadth first, one round per call; marks the path with dots.
export function findPath(nodes, y, x, level) {
  const next = [];
  const dx = [1, -1, 0, 0];
  const dy = [0, 0, 1, -1];
  for (const node of nodes) {
    for (let i = 0; i < 4; i++) {
      const px = node.x + dx[i];
      const py = node.y + dy[i];
      if (px === x && py === y) return node; // found it
      if (level.getField(px, py) === ' ') {
        next.push({ x: px, y: py, from: node });
        level.setField(px, py, '=');
      }
    }
  }
  if (!next.length) return null; // nowhere to go
  const found = findPath(next, y, x, level);
  if (found) {
    level.setField(found.x, found.y, '.');
    return found.from;
  }
  return null;
}

class Menu {
  constructor(app, title, showBigLogo = false) {
    this.app = app;
    this.title = title;
    this.items = [];
    this.showBigLogo = showBigLogo;
    this.current = 0;
  }

  add(item) {
    this.items.push(item);
  }

  get count() {
    return this.items.length;
  }

  drawBigLogo() {
    const { term, logo } = this.app;
    term.colorPair(1);
    logo.forEach((line, i) => term.mvprint(i + 3, 13, line));
  }

  *show() {
    const { app } = this;
    const { term } = app;
    for (;;) {
      term.erase();
      if (this.showBigLogo) this.drawBigLogo();
      app.printText(5, 3, app.word(this.title), 'game');

      const places = [];
      let y = 5;
      let x = 5;
      for (const item of this.items) {
        const text = app.word(item);
        places.push({ x, y, length: text.length });
        app.printText(x, y++, text, 'menu');
        if (y > 20) {
          y = 5;
          x = 40;
        }
      }
      if (this.current > 15) app.printText(38, this.current - 11, '*', 'menu');
      else app.printText(3, 5 + this.current, '*', 'menu');
      app.renderTitle();

      app.at = { mode: 'menu', places, logo: this.showBigLogo };
      const input = yield;
      if (input.type === 'pick') {
        if (input.index >= 0 && input.index < this.count) {
          this.current = input.index;
          return this.current;
        }
        continue;
      }
      const key = app.keyType(input);
      if (key === UP) {
        this.current = (this.current + this.count - 1) % this.count;
      } else if (key === DOWN) {
        this.current = (this.current + 1) % this.count;
      } else if (key === BUTTON) {
        return this.current;
      }
    }
  }
}

export class NPush {
  // `originalUndo` keeps the fault of the original, where a walk made with the
  // mouse cannot be undone. Only the comparison with the original sets it.
  constructor({ levels, logo, language = 'en', originalUndo = false }) {
    this.levels = levels;
    this.logo = logo;
    this.language = language;
    this.originalUndo = originalUndo;
    this.term = new Term();
    this.at = { mode: 'menu', places: [] };
    this.program = this.run();
    this.program.next();
  }

  send(input) {
    this.program.next(input);
  }

  // ---- words ---------------------------------------------------------------

  word(english) {
    return WORDS[this.language]?.text[english] ?? english;
  }

  comment(english) {
    return WORDS[this.language]?.comments[english.trim()]
      ? english.match(/^ */)[0] + WORDS[this.language].comments[english.trim()]
      : null;
  }

  // ---- Screen --------------------------------------------------------------

  printText(x, y, text, font) {
    this.term.attrset(font === 'game' ? BOLD : NORMAL);
    this.term.mvprint(y, x, text);
  }

  renderTitle() {
    this.term.mvprint(1, 1, '-=[ nPush ]=-   -=[ nPush ]=-                 http://npush.sourceforge.net/');
    this.term.move(1, 15);
  }

  renderCorner() {
    this.term.mvprint(0, 67, 'nPush.sf.net');
    this.term.move(0, 67);
  }

  // what getch() would return, for the dialogs that read the raw key
  static code(input) {
    if (input.type === 'key' || input.type === 'action') return input.code;
    if (input.type === 'mouse') return KEY.MOUSE;
    return null;
  }

  // what Config::lookup() gives
  keyType(input) {
    if (input.type === 'action') return input.action;
    if (input.type === 'key') return this.config.lookup(input.code);
    // As in the original, letting the button go counts as the key KEY_MOUSE,
    // which does nothing unless it has been bound.
    if (input.type === 'mouse' && !input.pressed) return this.config.lookup(KEY.MOUSE);
    return UNKNOWN;
  }

  *getChar(level, player) {
    const input = yield;
    if (input.type === 'redraw') return UNKNOWN;
    if (input.type !== 'mouse' || !input.pressed) return this.keyType(input);

    const x = input.x - XOFFSET;
    const y = input.y - YOFFSET;
    // not in the game or not free space
    if (!level || !player || level.getField(x, y) !== ' ') return UNKNOWN;

    // create a copy of level to search in it
    const copy = level.clone();
    if (!findPath([{ x: player.x, y: player.y, from: null }], y, x, copy)) return UNKNOWN;

    // render path and wait for release
    copy.clearPath();
    copy.render(this.term, (text) => this.comment(text));
    this.term.move(input.y, input.x);
    this.at = { ...this.at, mode: 'holding' };
    for (;;) {
      const next = yield;
      if (next.type === 'cancel') return UNKNOWN;
      if (next.type === 'mouse' && !next.pressed) break;
    }
    // move the player there
    level.moveField(player.x, player.y, x - player.x, y - player.y);
    player.x = x;
    player.y = y;
    const bound = this.config.lookup(KEY.MOUSE);
    return bound === UNKNOWN ? WALKED : bound;
  }

  // ---- dialogs -------------------------------------------------------------

  box(x0, y0, x1, y1) {
    const { term } = this;
    term.attrset(BOLD);
    for (let y = y0; y < y1; y++) {
      term.move(y, x0);
      for (let x = x0; x < x1; x++) term.addch(' ');
    }
    for (let x = x0; x < x1; x++) {
      term.mvaddch(y0, x, ACS.HLINE);
      term.mvaddch(y1, x, ACS.HLINE);
    }
    for (let y = y0; y < y1; y++) {
      term.mvaddch(y, x0, ACS.VLINE);
      term.mvaddch(y, x1, ACS.VLINE);
    }
    term.mvaddch(y0, x0, ACS.ULCORNER);
    term.mvaddch(y0, x1, ACS.URCORNER);
    term.mvaddch(y1, x0, ACS.LLCORNER);
    term.mvaddch(y1, x1, ACS.LRCORNER);
  }

  // Box of 6 lines around a text, in the middle of the screen.
  frame(text) {
    const x0 = Math.trunc((80 - text.length - 2) / 2);
    const y0 = Math.trunc((24 - 5) / 2);
    this.box(x0, y0, x0 + text.length + 3, y0 + 5);
    this.term.attrset(BOLD);
    this.term.mvprint(y0 + 1, x0 + 2, text);
    return { x: x0, y: y0, w: text.length + 4, h: 6 };
  }

  *message(english) {
    const text = this.word(english);
    const area = this.frame(text);
    this.term.attrset(REVERSE);
    this.term.mvprint(area.y + 3, area.x + Math.trunc(text.length / 2), ' OK');
    this.term.attrset(NORMAL);
    this.at = { mode: 'message', area };
    for (;;) {
      const input = yield;
      const code = NPush.code(input);
      if (code === KEY.F0 + 12) return false;
      if (ENTER_CODES.has(code)) return true;
    }
  }

  *prompt(english) {
    const area = this.frame(this.word(english));
    this.term.attrset(NORMAL);
    this.at = { mode: 'prompt', area };
    for (;;) {
      // As in the original, any getch() counts, the mouse button too; the page
      // sends no pointer here.
      const code = NPush.code(yield);
      if (code !== null) return code;
    }
  }

  // ---- the screens ---------------------------------------------------------

  *configureControls() {
    this.term.erase();
    const menu = new Menu(this, 'Configuring Controls');
    for (const item of ['Move Left', 'Move Right', 'Move Up', 'Move Down', 'Switch Player', 'Undo Last Move',
      'Quit Game', 'Return to Main Menu']) menu.add(item);
    this.renderTitle();
    const prompts = [
      [LEFT, 'Press a key for Left'],
      [RIGHT, 'Press a key for Right'],
      [UP, 'Press a key for Up'],
      [DOWN, 'Press a key for Down'],
      [SWITCH, 'Press a key for switching the player'],
      [UNDO, 'Press a key for undoing moves'],
      [QUIT, 'Press a key for quiting the game'],
    ];
    for (;;) {
      const result = yield* menu.show();
      if (result === 7) return;
      const [type, question] = prompts[result];
      const code = yield* this.prompt(question);
      this.config.eraseKey(type);
      this.config.bind(type, code);
    }
  }

  *selectLevel() {
    const menu = new Menu(this, 'Select a level');
    for (const level of this.levels) menu.add(level.name);
    menu.add('Back to main menu');
    let result = yield* menu.show();
    if (result >= menu.count - 1) return;
    for (;;) {
      const complete = yield* this.game(this.levels[result].text);
      if (!complete) return; // exited
      result++;
      if (result < menu.count - 1) continue;
      yield* this.message('No more levels');
      return;
    }
  }

  // true when the level was completed
  *game(text) {
    let players = [];
    let level = new Level(text, players);
    if (!players.length) {
      yield* this.message('Bad level, no players found!');
      return false;
    }
    const state = () => ({ level: level.clone(), players: players.map((p) => p.clone()) });
    const undo = [state()];
    let current = 0;
    for (;;) {
      level.render(this.term, (t) => this.comment(t));
      players[current].render(this.term);
      this.renderCorner();

      this.at = { mode: 'game', level, player: players[current], players: players.length };
      const key = yield* this.getChar(level, players[current]);
      if (key === SWITCH) {
        current = (current + 1) % players.length;
      } else if (key === QUIT) {
        return false;
      } else if (key === UNDO) {
        if (undo.length > 1) {
          undo.pop(); // remove current state
          const top = undo[undo.length - 1];
          level = top.level.clone();
          players = top.players.map((p) => p.clone());
        }
      } else if (key === WALKED) {
        if (!this.originalUndo) undo.push(state());
      } else {
        const action = players[current].handleInput(key, level);
        if (action === 'complete') {
          yield* this.message('Well done. Level completed.');
          return true;
        }
        if (action === 'moved') undo.push(state());
      }
    }
  }

  // main()
  *main() {
    this.config = new Config();
    const menu = new Menu(this, 'Welcome to nPush', true);
    for (const item of ['Start a new game', 'Configure controls', 'Quit']) menu.add(item);
    for (;;) {
      const result = yield* menu.show();
      if (result === 0) yield* this.selectLevel();
      else if (result === 1) yield* this.configureControls();
      else return;
    }
  }

  // After "Quit" the original gives the terminal back to the shell. The port
  // shows an empty one and starts the program again on request.
  *run() {
    for (;;) {
      yield* this.main();
      for (;;) {
        const { term } = this;
        term.erase();
        term.attrset(NORMAL);
        term.mvprint(2, 0, this.word('Press Enter to start nPush again.'));
        term.mvprint(0, 0, '$ ');
        this.at = { mode: 'shell' };
        const input = yield;
        if (ENTER_CODES.has(NPush.code(input))) break;
      }
    }
  }
}
