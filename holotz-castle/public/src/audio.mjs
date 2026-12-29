// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Plays what the mixer (sound.mjs) decides, through Web Audio. Browsers stay
// silent until a key or a click: what is due by then starts at that moment.

import { decodeWav } from './wav.mjs';

/** files: [name, bytes] pairs. Returns null where there is no Web Audio. */
export function createAudio(files) {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Context) return null;
  const context = new Context();
  const buffers = new Map();
  for (const [name, bytes] of files) {
    const { rate, channels } = decodeWav(bytes);
    const buffer = context.createBuffer(channels.length, channels[0].length, rate);
    channels.forEach((samples, c) => buffer.getChannelData(c).set(Float32Array.from(samples, (s) => s / 32768)));
    buffers.set(name, buffer);
  }
  const voices = [];
  const stop = (at) => {
    voices[at]?.source.stop();
    voices[at] = null;
  };
  const ramp = (gain, from, to, ms) => {
    gain.setValueAtTime(from, context.currentTime);
    gain.linearRampToValueAtTime(to, context.currentTime + ms / 1000);
  };
  let held = false;
  let touched = false;
  const update = () => {
    if (held) context.suspend();
    else if (touched) context.resume();
  };

  return {
    listener(verb, at, name, ...numbers) {
      if (verb === 'play') {
        const [loops, fade] = numbers;
        stop(at);
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffers.get(name);
        source.loop = loops !== 0;
        source.connect(gain).connect(context.destination);
        if (fade) ramp(gain.gain, 0, 1, fade);
        source.start();
        if (loops > 0) source.stop(context.currentTime + source.buffer.duration * (loops + 1));
        voices[at] = { source, gain };
      } else if (verb === 'stop') stop(at);
      else if (voices[at]) {
        const [ms] = numbers;
        const { source, gain } = voices[at];
        ramp(gain.gain, gain.gain.value, 0, ms);
        source.stop(context.currentTime + ms / 1000);
      }
    },
    /** The player has pressed something: sound may start. */
    unlock() {
      touched = true;
      update();
    },
    /** While the game stands still, so does the sound. */
    hold(still) {
      held = still;
      update();
    },
  };
}
