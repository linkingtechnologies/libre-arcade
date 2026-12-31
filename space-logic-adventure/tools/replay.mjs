// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs the port over a script of the oracle and writes the same log as the original under tools/oracle/hook.cpp.

import { readFile } from 'node:fs/promises';
import { Game } from '../public/src/game.js';
import { load } from '../public/src/load.js';
import { SoundBoard } from '../public/src/sound.js';
import { WORDS } from '../public/src/words.js';

export const FRAME = 16667;

// How the oracle names the sounds: by their number of samples.
const SAMPLES = { menu: 766620, level: 1886208, completed: 141038, over: 199398 };

export const assets = () => load(async (path) => new Uint8Array(await readFile(new URL(`../public/${path}`, import.meta.url))));

export function parseScript(text) {
  return text.split('\n').filter(Boolean).map((line) => {
    const [frame, kind, value] = line.trim().split(/\s+/);
    return { frame: Number(frame), kind, value: kind === 'text' ? String.fromCharCode(Number(value)) : value };
  });
}

// The hash of the oracle: FNV-1a over the red, green and blue of every pixel.
export function hashPixels(pixels) {
  let hash = 2166136261;
  for (let i = 0; i < pixels.length; i += 4) {
    hash = Math.imul(hash ^ pixels[i], 16777619);
    hash = Math.imul(hash ^ pixels[i + 1], 16777619);
    hash = Math.imul(hash ^ pixels[i + 2], 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

// Runs frames 0..end-1. frame(n, screen, drawn) is called after every frame. With `lazy` the picture is drawn only
// when it changes, as the page does; otherwise at every frame, as the original does. Returns the sound lines of the log.
export function replay({ levels, screen }, script, end, { frame = () => {}, lazy = false } = {}) {
  const log = [];
  let at = 0;
  const sound = new SoundBoard({
    play: (name, loop, volume) => log.push(`S ${at} play ${SAMPLES[name]} ${loop ? 1 : 0} ${volume}`),
    stop: (name) => log.push(`S ${at} stop ${SAMPLES[name]}`),
    volume: (name, volume) => log.push(`S ${at} volume ${SAMPLES[name]} ${volume}`),
  });
  // A window as new as the original's.
  screen.pixels.fill(0);
  for (let i = 3; i < screen.pixels.length; i += 4) screen.pixels[i] = 255;
  screen.menuClean();
  let quit = false;
  const game = new Game({ levels, sound, words: WORDS.en, painter: screen, quit: () => { quit = true; } });
  game.start(0);
  let next = 0;
  for (at = 0; at < end && !quit; at++) {
    const now = at * FRAME;
    sound.update(now);
    while (next < script.length && script[next].frame === at) {
      const event = script[next++];
      if (event.kind === 'key') game.press(event.value, now);
      else game.type(event.value);
    }
    if (quit) break;
    game.update(now);
    let drawn = true;
    if (lazy) drawn = game.refresh(now);
    else game.draw(now);
    frame(at, screen, drawn);
  }
  return log;
}
