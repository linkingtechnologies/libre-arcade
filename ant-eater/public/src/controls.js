// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Keys and touch buttons as one Atari joystick, its trigger and the three console keys.
// The trigger and the console keys are kept down until the program has looked at them, however short
// the press: the title screen looks only a few times a second.

const DIRECTIONS = { up: 1, down: 2, left: 4, right: 8 };
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const CONSOLE = { start: 1, select: 2, option: 4 };

export const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  Space: 'fire', KeyZ: 'fire', KeyX: 'fire', ControlLeft: 'fire', ControlRight: 'fire',
  Enter: 'start', NumpadEnter: 'start',
  ShiftLeft: 'select', ShiftRight: 'select', Backspace: 'select',
  KeyO: 'option', KeyP: 'option',
};

export class Controls {
  constructor() { this.clear(); }

  clear() {
    this.held = new Map();          // name → the keys and buttons holding it
    this.order = [];                // directions, the latest last
    this.tapped = new Set();
  }

  press(name, source = name) {
    if (!this.held.has(name)) this.held.set(name, new Set());
    this.held.get(name).add(source);
    if (name in DIRECTIONS) this.order = [...this.order.filter((n) => n !== name), name];
    else this.tapped.add(name);
  }

  release(name, source = name) {
    const sources = this.held.get(name);
    sources?.delete(source);
    if (sources && !sources.size) {
      this.held.delete(name);
      this.order = this.order.filter((n) => n !== name);
    }
  }

  down(name) { return this.held.has(name) || this.tapped.has(name); }

  // the state for the next frame; both joystick ports, so that two players can take turns
  sample() {
    let stick = 15;
    for (const name of this.order) {
      const later = this.order.slice(this.order.indexOf(name) + 1);
      if (!later.includes(OPPOSITE[name])) stick &= ~DIRECTIONS[name];
    }
    let keys = 0;
    for (const [name, bit] of Object.entries(CONSOLE)) if (this.down(name)) keys |= bit;
    const fire = this.down('fire');
    return { stick, stick2: stick, fire, fire2: fire, console: keys };
  }

  // after a frame: let go of the short presses the program has seen
  consumed(polled) {
    if (polled.fire) this.tapped.delete('fire');
    if (polled.console) for (const name of Object.keys(CONSOLE)) this.tapped.delete(name);
  }
}
