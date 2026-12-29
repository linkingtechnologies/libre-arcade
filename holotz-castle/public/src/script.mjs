// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Transcribed from HCScript, HCScriptBlock and HCScriptAction
// (Copyright 2004 Juan Carlos Seijo Pérez, GPL-2.0-or-later): the story scenes.

import { INPUT, STATE } from './character.mjs';
import { ALIGN, Balloon } from './text.mjs';
import { Timer } from './sprite.mjs';

const NUM = '\\s*(-?\\d+)';
const fields = (...names) => names.map((name) => `\\s*${name}=${NUM}`).join('');
const PATTERNS = {
  MOVE: new RegExp(`^\\[\\s*MOVE\\s+([A-Za-z]+)\\s*\\(${NUM}\\s*\\)${fields('dir', 'amount')}`),
  DIALOG: new RegExp(`^\\[\\s*DIALOG\\s+([A-Za-z]+)\\s*\\(${NUM}\\s*\\)\\s*text="([^"]+)"${fields('txtAlign', 'speed', 'size', 'align', 'r', 'g', 'b', 'subtype')}`),
  NARRATIVE: new RegExp(`^\\[\\s*NARRATIVE\\s+text="([^"]+)"${fields('txtAlign', 'speed', 'size', 'align', 'r', 'g', 'b', 'subtype')}`),
  SOUND: new RegExp(`^\\[\\s*SOUND\\s+file="([^"]*)"${fields('loops', 'waitToEnd')}`),
  WAIT: new RegExp(`^\\[\\s*WAIT${fields('millis')}`),
};

/**
 * The text of an .hcs file as blocks of { kind, args }. A line that cannot be
 * read is left out: the original would crash on it (there is one, in Swedish).
 */
export function parseScript(text) {
  return [...text.matchAll(/\{([^}]*)\}/g)].map(([, block]) => {
    const actions = [];
    for (let at = block.indexOf('['); at >= 0; at = block.indexOf('[', at + 1)) {
      const rest = block.slice(at);
      const kind = rest.match(/^\[\s*(\w+)/)?.[1];
      const args = PATTERNS[kind]?.exec(rest)?.slice(1);
      if (!args) continue;
      actions.push({ kind, args });
      at += PATTERNS[kind].exec(rest)[0].length;
    }
    return actions;
  });
}

const textAlign = (value) => (value % 3 === 0 ? ALIGN.RIGHT : value % 3 === 2 ? ALIGN.CENTER : ALIGN.LEFT);
const fontSize = (fonts, size) => fonts[Math.max(1, Math.min(3, size)) - 1];

/** Walks, climbs or jumps a character by so many cells. */
function move(character, direction, amount) {
  let done = 0;
  let lastRow = 0;
  let lastCol = 0;
  const action = {
    finished: false,
    current() {
      lastRow = character.row();
      lastCol = character.col();
      done = 0;
    },
    update() {
      const stop = () => {
        character.vx = character.ax = 0;
        character.setState(STATE.STOP);
        action.finished = true;
      };
      const land = () => {
        character.vy = 0;
        character.setState(STATE.STOP);
        action.finished = true;
      };
      if (direction === 2) {
        character.act(INPUT.DOWN);
        if (character.state !== STATE.DOWN) return land();
      } else if (direction === 4) {
        character.act(INPUT.LEFT);
        if (character.ax > -0.001) return stop();
      } else if (direction === 5) {
        character.act(INPUT.JUMP);
        if (character.vy > 0 || character.state !== STATE.JUMP) action.finished = true;
      } else if (direction === 6) {
        character.act(INPUT.RIGHT);
        if (character.ax < 0.001) return stop();
      } else if (direction === 7) {
        character.act(INPUT.JUMP | INPUT.LEFT);
        if (character.ax > -0.001 || character.state !== STATE.JUMPLEFT) action.finished = true;
      } else if (direction === 8) {
        character.act(INPUT.UP);
        if (character.state !== STATE.UP) return land();
      } else if (direction === 9) {
        character.act(INPUT.JUMP | INPUT.RIGHT);
        if (character.ax < 0.001 || character.state !== STATE.JUMPRIGHT) action.finished = true;
      }
      if (action.finished && [5, 7, 9].includes(direction)) return;
      const row = character.row();
      const col = character.col();
      if (row !== lastRow) {
        lastRow = row;
        if (direction === 8 || direction === 2) done++;
      }
      if (col !== lastCol) {
        lastCol = col;
        done++;
      }
      if (done >= amount) action.finished = true;
      if (action.finished) {
        character.act(direction === 5 ? INPUT.JUMP : 0);
        direction = 0;
      }
    },
  };
  return action;
}

/** A balloon or a narrative: over once its text has faded away. */
function show(balloon, give) {
  const action = {
    finished: false,
    current() {
      balloon.reset();
      give(balloon);
    },
    update() {
      if (!balloon.visible) action.finished = true;
    },
  };
  return action;
}

export class Script {
  /**
   * level: a scripted Level; theme: its theme; fonts: small, medium, large;
   * clock: the game's; mixer: for the scene's music, if any.
   */
  constructor(blocks, { level, theme, fonts, clock, mixer = null }) {
    this.chunks = [];
    const character = (name, index) => {
      const found = name === 'main' ? level.character : name === 'enemy' ? level.enemies[index] : null;
      if (!found) throw new Error(`no such character: ${name}(${index})`);
      return found;
    };
    const make = {
      MOVE: ([name, index, direction, amount]) => move(character(name, +index), +direction, +amount),
      DIALOG: ([name, index, text, align, , size, left, r, g, b, subtype]) => {
        const who = character(name, +index);
        const balloon = new Balloon(clock, theme.dialog[+subtype], fontSize(fonts, +size), text, {
          align: textAlign(+align), dialog: true, left: +left !== 0, colour: [+r, +g, +b],
        });
        balloon.follow = who;
        const { maxW, maxH } = who.sprite;
        balloon.place(+left !== 0 ? Math.trunc(maxW / 2) : -Math.trunc(maxH / 2), -Math.trunc(maxH / 2));
        const action = show(balloon, () => (who.dialog = balloon));
        action.skip = () => balloon.skip();
        return action;
      },
      NARRATIVE: ([text, align, , size, position, r, g, b, subtype]) => {
        const balloon = new Balloon(clock, theme.narrative[+subtype], fontSize(fonts, +size), text, { align: textAlign(+align), colour: [+r, +g, +b] });
        const { width, height } = balloon.image;
        const column = [1, 4, 7].includes(+position) ? 0 : [2, 5, 8].includes(+position) ? 1 : [3, 6, 9].includes(+position) ? 2 : 0;
        const row = +position >= 1 && +position <= 3 ? 2 : +position >= 4 && +position <= 6 ? 1 : 0;
        balloon.place([0, Math.trunc((640 - width) / 2), 640 - width][column], [0, Math.trunc((480 - height) / 2), 480 - height][row]);
        return show(balloon, () => (level.narrative = balloon));
      },
      // Loaded with the scene; only a sound to be waited for holds its block.
      SOUND: ([file, loops, wait]) => {
        const chunk = mixer?.chunk();
        if (mixer?.enabled) chunk.load(file);
        if (chunk) this.chunks.push(chunk);
        const action = {
          finished: +wait === 0,
          current: () => mixer?.enabled && chunk.play(+loops),
          update: () => (action.finished = !chunk?.isPlaying()),
        };
        return action;
      },
      WAIT: ([millis]) => {
        const timer = new Timer(clock);
        const action = {
          finished: false,
          current: () => timer.start(+millis),
          update() {
            if (timer.changed()) action.finished = true;
          },
        };
        return action;
      },
    };
    this.blocks = blocks.map((block) => block.map(({ kind, args }) => make[kind](args)));
    this.at = 0;
    this.blocks[0]?.forEach((action) => action.current());
  }
  /** Stops the scene's sounds. */
  free() {
    for (const chunk of this.chunks) chunk.free();
  }
  get finished() {
    return this.at === this.blocks.length;
  }
  /** Space: hurries the balloons of this block away. */
  skip() {
    this.blocks[this.at]?.forEach((action) => action.skip?.());
  }
  update() {
    const block = this.blocks[this.at];
    if (!block) return;
    for (const action of block) if (!action.finished) action.update();
    if (block.every((action) => action.finished)) {
      this.at++;
      this.blocks[this.at]?.forEach((action) => action.current());
    }
  }
}
