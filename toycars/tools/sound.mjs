// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Compares what the port means to play (listen() and started() in public/src/audio.js) with the calls the original made
// to FMOD, as tools/oracle/fmod recorded them. FMOD takes single-precision numbers, so ours are rounded the same way.

import { listen, SOUNDS, started as startedSounds } from '../public/src/audio.js';

const f = Math.fround;
const close = (theirs, ours) => Math.abs(f(theirs) - f(ours)) <= 1e-6 * Math.max(1, Math.abs(theirs));
const NAME_OF = Object.fromEntries(Object.entries({
  engine: 'sounds/engine.wav', mud: 'sounds/mud.wav', bang: 'sounds/bang_6.wav', explosion: 'sounds/Explosion.ogg',
  count: 'sounds/organ-c6.aif', go: 'sounds/organ-c7.aif',
}).map(([name, file]) => [file, name]));

/** The lines of sound.jsonl: {setup: calls before the first picture, pictures: [the calls of each picture]}. */
export function pictures(text) {
  const groups = [];
  let calls = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    const call = JSON.parse(line);
    if (call[0] === 'picture') {
      groups.push(calls);
      calls = [];
    } else calls.push(call);
  }
  return groups;
}

/** The distances the original set, and which sounds it loops and places in space. */
export function checkSetup(calls) {
  const near = {};
  for (const [what, file, a] of calls) {
    if (what === 'sound' && NAME_OF[file] && a & 16) near[NAME_OF[file]] = 1; // FMOD_3D: one metre unless told
    if (what === 'distance') near[NAME_OF[file]] = a;
  }
  for (const [name, distance] of Object.entries(near)) {
    if (SOUNDS[name].near !== distance) return `${name}: full volume to ${distance} m, port ${SOUNDS[name].near}`;
  }
  for (const [name, sound] of Object.entries(SOUNDS)) {
    if (sound.near !== undefined && near[name] === undefined && name !== 'explosion') return `${name}: not placed`;
  }
  return null;
}

/** Records on a game what the port hears, for checkPicture. */
export function hear(game) {
  game.beforeCollisions = (g) => {
    g.heard = listen(g);
  };
}

/**
 * One picture, after hear(game). The channels are numbered as the original opened them: for each car its engine and
 * four tyres, then one for each sound that starts. Returns {failure, values: compared, started: names}.
 */
export function checkPicture(game, calls) {
  // Nothing is heard of the cars before they move: then neither the original nor the port says anything of them.
  const heard = { ear: null, cars: [], ...game.heard, events: startedSounds(game) };
  const moved = !!game.heard;
  game.heard = null;
  const result = { failure: null, values: 0 };
  const fail = (text) => (result.failure ??= text);
  const equal = (what, theirs, ours) => {
    result.values++;
    if (!close(theirs, ours)) fail(`${what}: original ${theirs}, port ${ours}`);
  };

  const loops = game.players.length * 5;
  const cars = new Map(heard.cars.map((car) => [car.player.number - 1, car]));
  const seen = new Set();
  const started = new Map();
  const paused = new Set();
  let ear = null;
  for (const [what, first, ...rest] of calls) {
    if (what === 'paused') {
      if (rest[0]) paused.add(Math.floor(first / 5));
      continue;
    }
    if (what === 'ear') ear = [first, ...rest];
    else if (what === 'play') {
      if (first >= loops) started.set(first, { name: NAME_OF[rest[0]] });
    } else if (first >= loops) {
      const event = started.get(first);
      if (!event) continue;
      if (what === 'at') [event.x, event.y] = rest;
      else event[what] = rest[0];
    }
  }

  // The loops, once every car's pause is known: a car that leaves in this picture was still updated by the original.
  // Only the last word about each channel counts: the first picture also holds the silence each channel opens with.
  const last = new Map();
  for (const call of calls) {
    if (['at', 'frequency', 'volume'].includes(call[0]) && call[1] < loops) last.set(`${call[1]} ${call[0]}`, call);
  }
  const updated = calls.some(([what]) => what === 'frequency');
  if (updated !== moved) fail(`moving sounds: original ${updated ? 'set' : 'left'}, port ${moved ? 'set' : 'left'}`);
  for (const [what, id, ...rest] of updated ? last.values() : []) {
    const number = Math.floor(id / 5);
    const car = cars.get(number);
    if (!car) {
      if (!paused.has(number)) fail(`car ${number + 1}: heard by the original only`);
      continue;
    }
    const ours = id % 5 ? car.tyres[(id % 5) - 1] : car.engine;
    const where = `car ${number + 1}, channel ${id % 5}`;
    if (what === 'at') {
      equal(`${where} x`, rest[0], ours.x);
      equal(`${where} y`, rest[1], ours.y);
      equal(`${where} vx`, rest[2], ours.vx);
      equal(`${where} vy`, rest[3], ours.vy);
    } else equal(`${where} ${what}`, rest[0], ours[what]);
    seen.add(`${id} ${what}`);
  }
  if (updated) {
    for (const number of cars.keys()) {
      for (let i = 0; i < 5; i++) {
        if (!seen.has(`${number * 5 + i} frequency`)) fail(`car ${number + 1}, channel ${i}: heard by the port only`);
      }
    }
    if (!ear !== !heard.ear) fail(`listener: original ${ear ? 'set' : 'left'}, port ${heard.ear ? 'set' : 'left'}`);
    else if (ear) {
      const e = heard.ear;
      [e.x, e.y].forEach((v, i) => equal(`ear ${i}`, ear[i], v));
      [e.vx, e.vy].forEach((v, i) => equal(`ear speed ${i}`, ear[i + 2], v));
      [e.forwardX, e.forwardY].forEach((v, i) => equal(`ear forward ${i}`, ear[i + 4], v));
    }
  }

  const theirs = [...started.values()];
  if (theirs.map((e) => e.name).join() !== heard.events.map((e) => e.name).join()) {
    fail(`sounds started: original [${theirs.map((e) => e.name)}], port [${heard.events.map((e) => e.name)}]`);
  } else {
    theirs.forEach((event, i) => {
      const ours = heard.events[i];
      for (const key of ['x', 'y', 'volume', 'frequency']) {
        if (event[key] !== undefined || ours[key] !== undefined) equal(`${event.name} ${key}`, event[key], ours[key]);
      }
    });
  }
  return { ...result, started: theirs.map((e) => e.name) };
}
