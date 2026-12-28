// SPDX-License-Identifier: GPL-3.0-only
// Runs the original and the port side by side with the same input and compares them at every place where the port yields.
import { Game } from '../../public/src/game.js';
import { RANGES } from '../extract-data.mjs';
import { Original } from './oracle.mjs';

/** The data the game holds, the OSWORD vector, the pigeon counter and the whole screen (MODE 7's cells included). */
export const COMPARED = [...RANGES.map(([from, to]) => [from, to]), [0x020c, 0x020e], [0x02fc, 0x02fd], [0x3000, 0x8000]];

export class Host {
  constructor() {
    this.keys = new Set();
    this.typed = []; // for the pause
    this.line = []; // for the high score name
    this.log = [];
  }

  keyDown(code) { return this.keys.has(code); }
  readKey() { return this.typed.shift() ?? null; }
  flushKeys() { this.typed.length = 0; }
  lineKey() { return this.line.shift() ?? null; }
  sound(block) { this.log.push(`S ${Buffer.from(block).toString('hex')}`); }
  envelope(block) { this.log.push(`E ${Buffer.from(block).toString('hex')}`); }
  soundBusy() { return false; }
}

const hex = (v) => `&${v.toString(16).padStart(4, '0')}`;

export function difference(original, port) {
  for (const [from, to] of COMPARED) {
    const a = Buffer.from(original.m.buffer, from, to - from);
    const b = Buffer.from(port.m.buffer, from, to - from);
    if (a.equals(b)) continue;
    const list = [];
    for (let i = 0; i < a.length && list.length < 8; i++) if (a[i] !== b[i]) list.push(`${hex(from + i)} original ${a[i]} port ${b[i]}`);
    return list.join('; ');
  }
  if (original.vdu.mode !== port.vdu.mode) return 'screen mode';
  if (!Buffer.from(original.vdu.palette).equals(Buffer.from(port.vdu.palette))) return 'palette';
  return null;
}

export class Lockstep {
  constructor({ fix = true } = {}) {
    this.originalHost = new Host();
    this.portHost = new Host();
    this.original = new Original(this.originalHost, { fix });
    this.port = new Game(this.portHost);
    this.run = this.port.run();
    this.ticks = 0;
    this.maxCycles = 0;
    this.kinds = { vsync: 0, wait: 0 };
  }

  get m() { return this.original.m; }

  /** The player can no longer be hit: the hit routine (&2238) returns at once, on both sides. */
  makeInvincible() {
    this.original.m[0x2238] = 0x60;
    // eslint-disable-next-line require-yield
    this.port.playerHit = function* never() { return false; };
  }

  /** Writes a value into both memories: how the tests skip levels or keep the player alive. */
  poke(at, value) {
    this.original.m[at] = value;
    this.port.m[at] = value;
  }

  /** One step of both, with the given held keys, typed characters and name. Throws at the first difference. */
  step({ keys = [], typed = [], line = null } = {}) {
    for (const host of [this.originalHost, this.portHost]) {
      host.keys = new Set(keys);
      host.typed.push(...typed);
      if (line !== null) host.line = [...line];
    }
    const before = this.original.cycles;
    const kind = this.original.tick();
    if (kind === 'vsync') this.maxCycles = Math.max(this.maxCycles, this.original.cycles - before);
    const portKind = this.run.next().value;
    this.ticks++;
    this.kinds[kind]++;
    const where = () => `tick ${this.ticks}, level ${this.original.m[0x1d5c]}`;
    if (portKind !== kind) throw new Error(`${where()}: the original stops at ${kind}, the port at ${portKind}`);
    const found = difference(this.original, this.port);
    if (found) throw new Error(`${where()}: ${found}`);
    const a = this.originalHost.log.join('\n');
    const b = this.portHost.log.join('\n');
    if (a !== b) throw new Error(`${where()}: sound calls differ\noriginal:\n${a}\nport:\n${b}`);
    const sounds = this.originalHost.log.splice(0);
    this.portHost.log.length = 0;
    return { kind, sounds };
  }
}
