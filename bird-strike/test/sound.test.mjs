// SPDX-License-Identifier: GPL-3.0-only
// The model of the sound system. It is checked for what the game depends on (tunes end), not against a real machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound, toneFrequency } from '../public/src/sound.js';
import { Game, KEY } from '../public/src/game.js';

test('pitch 89 is the A of 440 Hz, and an octave is 48 steps', () => {
  assert.ok(Math.abs(toneFrequency(89) - 440) < 1);
  assert.ok(Math.abs(toneFrequency(137) - 880) < 4);
});

test('a plain note lasts its duration in twentieths of a second', () => {
  const sound = new Sound();
  sound.sound([0x11, 0, 0xf1, 0xff, 100, 0, 10, 0]); // channel 1, loudness -15, duration 10: half a second
  let ticks = 0;
  do { sound.tick(); ticks++; } while (sound.output().tones[0].volume > 0 && ticks < 1000);
  assert.ok(ticks >= 50 && ticks <= 52, String(ticks));
});

test("the game's own tune is heard, is waited for and ends", () => {
  const sound = new Sound();
  let pressed = true;
  let loudest = 0;
  const host = {
    keyDown: (code) => pressed && code === KEY.start, readKey: () => null, flushKeys: () => {}, lineKey: () => null,
    sound: (block) => sound.sound(block), envelope: (block) => sound.envelope(block), soundBusy: () => sound.busy(),
  };
  const game = new Game(host);
  const run = game.run();
  let frames = 0;
  while (game.vdu.mode !== 2 && frames < 3000) {
    run.next();
    for (let i = 0; i < 2; i++) { sound.tick(); loudest = Math.max(loudest, sound.output().tones[0].volume); }
    frames++;
  }
  pressed = false;
  assert.equal(game.vdu.mode, 2, 'the game started');
  assert.ok(loudest > 0, 'the tune sounds');
  assert.ok(frames > 100 && frames < 1500, String(frames));
});
