// SPDX-FileCopyrightText: 2017 Jakub Młokosiewicz (soundmanager.cpp)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (JavaScript translation)
// SPDX-License-Identifier: MIT
//
// Which sound plays when: two looping tunes, two effects, and the tune turned down while an effect lasts.

// Lengths in microseconds, as SFML reads them from the files.
export const SOUNDS = {
  menu: { file: 'sounds/menu.ogg', micros: 7985625, loop: true },
  level: { file: 'sounds/level.ogg', micros: 19648000, loop: true },
  completed: { file: 'sounds/level_completed.ogg', micros: 1469145, loop: false },
  over: { file: 'sounds/game_over.ogg', micros: 2260748, loop: false },
};

const silent = { play() {}, stop() {}, volume() {} };

export class SoundBoard {
  // output: play(name, loop, volume), stop(name), volume(name, volume); volumes from 0 to 100
  constructor(output = silent) {
    this.output = output;
    this.levels = { menu: 100, level: 100 };
    this.tune = null;
    this.playing = null;
  }

  music(name) {
    if (name === this.tune) return;
    if (this.tune) this.output.stop(this.tune);
    this.output.play(name, true, this.levels[name]);
    this.tune = name;
  }

  turnDown(volume) {
    for (const name of Object.keys(this.levels)) {
      this.levels[name] = volume;
      if (name === this.tune) this.output.volume(name, volume);
    }
  }

  effect(name, now) {
    this.turnDown(50);
    this.output.play(name, false, 100);
    this.playing = { name, since: now };
  }

  update(now) {
    if (this.playing && now - this.playing.since >= SOUNDS[this.playing.name].micros) {
      this.turnDown(100);
      this.playing = null;
    }
  }
}
