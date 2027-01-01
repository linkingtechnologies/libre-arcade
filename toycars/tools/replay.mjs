// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Plays on the port what the original recorded (same keys, same length for every picture) and reports the first value
// that differs. The trigonometry is given the original's own results, so that every number must be equal bit for bit.

import { Game } from '../public/src/game.js';
import { M } from '../public/src/math.js';
import { gameRandom } from '../public/src/random.js';
import { forgetCars } from '../public/src/track.js';
import { DRIVING_KEYS } from '../public/src/keys.js';

export const FUNCTIONS = ['sin', 'cos', 'atan', 'atan2', 'exp'];
const SDL = {
  273: 'ArrowUp', 274: 'ArrowDown', 276: 'ArrowLeft', 275: 'ArrowRight',
  97: 'KeyA', 100: 'KeyD', 115: 'KeyS', 119: 'KeyW',
  105: 'KeyI', 106: 'KeyJ', 107: 'KeyK', 108: 'KeyL',
  260: 'Numpad4', 261: 'Numpad5', 262: 'Numpad6', 264: 'Numpad8',
};
const own = Object.fromEntries(FUNCTIONS.map((name) => [name, Math[name]]));

const bits = new DataView(new ArrayBuffer(8));
const keyOf = (v) => {
  bits.setFloat64(0, v);
  return `${bits.getUint32(0).toString(36)}.${bits.getUint32(4).toString(36)}`;
};

/** math.bin: quadruples of doubles (function, first, second argument, result). */
export function useOriginalMath(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const tables = FUNCTIONS.map(() => new Map());
  for (let at = 0; at + 32 <= buffer.byteLength; at += 32) {
    const f = view.getFloat64(at, true);
    const a = view.getFloat64(at + 8, true);
    const b = view.getFloat64(at + 16, true);
    tables[f].set(f === 3 ? `${keyOf(a)} ${keyOf(b)}` : keyOf(a), view.getFloat64(at + 24, true));
  }
  const missed = { count: 0 };
  FUNCTIONS.forEach((name, f) => {
    M[name] = (a, b) => {
      const found = tables[f].get(f === 3 ? `${keyOf(a)} ${keyOf(b)}` : keyOf(a));
      if (found !== undefined) return found;
      missed.count++;
      return own[name](a, b);
    };
  });
  forgetCars();
  return missed;
}

export function useOwnMath() {
  Object.assign(M, own);
  forgetCars();
}

const parse = (v) => (v === 'inf' ? Infinity : v === '-inf' ? -Infinity : v === 'nan' ? NaN : v);

const playerState = (game, p) => {
  const c = p.car;
  const s = p.sprite;
  return {
    body: [c.x, c.y, c.orientation, c.vx, c.vy, c.angularVelocity, c.ax, c.ay, c.angularAcceleration, c.normX, c.normY,
      c.localVx, c.localVy, c.rpm, c.steer, c.throttle, c.brake],
    wheels: c.wheels.map((w) => [w.angularVelocity, w.angularAcceleration, w.surface, w.vx, w.vy, w.slipVelocity]),
    bounds: [s.left, s.bottom, s.right, s.top],
    frame: s.frame,
    wheelFrames: [s.leftWheel.frame, s.rightWheel.frame],
    lap: [p.laps, p.lapFlag, p.revolutions, p.bestLapTime, p.courseTime, p.curLap],
    path: [p.pathIndex, p.pathSegmentDistance, p.closestX, p.closestY],
    sign: [p.signFade, p.nearestPathPos, p.rightWay ? 1 : 0, p.sign ? p.sign.type : -1],
    visible: s.visible ? 1 : 0,
    inGame: game.inGame.includes(p) ? 1 : 0,
  };
};

export function gameState(game) {
  const q = game.particles;
  const sums = [0, 0, 0, 0];
  for (let i = 0; i < q.max; i++) {
    if (q.life[i] > 0) {
      sums[0] += q.x[i];
      sums[1] += q.y[i];
      sums[2] += q.speed[i];
      sums[3] += q.colour[i * 3];
    }
  }
  const state = {
    time: game.time,
    players: game.players.map((p) => playerState(game, p)),
    order: game.inGame.map((p) => p.number),
    views: game.views.map((v) => [v.left, v.bottom, v.right, v.top, v.rotation, v.zoom]),
    particles: [q.count, ...sums],
  };
  if (game.mode === 'knock') state.scores = game.scores;
  if (game.mode === 'potato') {
    state.bomb = { holder: game.holder.number };
    const b = game.bomb;
    if (b) state.bomb.state = [b.fuse, b.frame, b.left, b.bottom];
  }
  return state;
}

/** The first difference between the recorded value and ours, as a path, or null. */
export function difference(expected, actual, path = '') {
  if (expected !== null && typeof expected === 'object') {
    const keys = Object.keys(expected);
    if (actual === null || typeof actual !== 'object' || Object.keys(actual).length !== keys.length) {
      return `${path}: ${JSON.stringify(expected)} but ${JSON.stringify(actual)}`;
    }
    for (const key of keys) {
      const found = difference(expected[key], actual[key], path ? `${path}.${key}` : key);
      if (found) return found;
    }
    return null;
  }
  return Object.is(parse(expected), actual) ? null : `${path}: original ${expected}, port ${actual}`;
}

export function createGame(scenario) {
  const [width, height] = scenario.size ?? [1024, 768];
  return new Game({
    mode: scenario.mode,
    track: scenario.track,
    players: scenario.players.map((p) => {
      const [who, car] = p.split(':');
      return { car, ai: who === 'ai' };
    }),
    screen: { width, height },
    fuse: scenario.fuse ?? 60,
    random: gameRandom(),
  });
}

const seconds = (us) => Math.floor(us / 1e6) + (us % 1e6) * 1e-6;

/**
 * Replays the lines of a trace. onPicture(name, game) is called where the original saved a picture, onStep(n, game)
 * after each step, and onGame(game) before the first.
 * Returns {pictures, failure}.
 */
export function replay(scenario, lines, onPicture, onStep, onGame) {
  const game = createGame(scenario);
  onGame?.(game);
  let last = null;
  let pictures = 0;
  for (const line of lines) {
    if (!line) continue;
    const record = JSON.parse(line);
    if (record.key !== undefined) {
      const drive = DRIVING_KEYS[SDL[record.key]];
      if (drive) game.key(drive.player, drive.action, !!record.down);
      else if (record.key === 99 && record.down) game.changeCamera();
    } else if (record.shot) {
      onPicture?.(record.shot, game);
    } else {
      const now = seconds(record.us);
      game.step(Math.min(now - (last ?? now), 0.02));
      last = now;
      pictures++;
      onStep?.(pictures, game);
      const expected = { ...record };
      delete expected.us;
      if (expected.time === undefined) continue; // a short recording keeps the state of some pictures only
      const failure = difference(expected, gameState(game));
      if (failure) return { pictures, failure: `picture ${pictures} (t=${game.time.toFixed(3)}): ${failure}`, game };
    }
  }
  return { pictures, failure: null, game };
}
