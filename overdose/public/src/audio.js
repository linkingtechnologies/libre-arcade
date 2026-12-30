// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The sounds through Web Audio: one effect at a time, as each `Sound` of the
// original takes all four of Paula's voices, and the tune in short pieces.

import { CLOCK, Player, readModule } from './med.js';

const PIECE = 0.2; // seconds of music rendered at a time
const AHEAD = 1; // seconds of music kept queued
const VOLUME = 0.6; // the level of the emulator's output
// A little of each side in the other, as in the emulator's output.
const CROSSFEED = 0.2;

/** The samples a Paula voice would give at `rate`, without interpolation. */
export function resample(sample, rate) {
  // Paula plays one byte every `period` clocks.
  const speed = CLOCK / Math.floor(CLOCK / sample.rate);
  const out = new Float32Array(Math.floor((sample.data.length * rate) / speed));
  for (let i = 0; i < out.length; i++) out[i] = sample.data[Math.floor((i * speed) / rate)] / 128;
  return out;
}

export function crossfeed(left, right) {
  for (let i = 0; i < left.length; i++) {
    const l = left[i];
    const r = right[i];
    left[i] = l * (1 - CROSSFEED) + r * CROSSFEED;
    right[i] = r * (1 - CROSSFEED) + l * CROSSFEED;
  }
}

export class Audio {
  constructor(assets) {
    this.samples = assets.samples;
    this.module = readModule(assets.tune);
    this.context = null;
    this.buffers = new Map();
    this.effectSource = null;
    this.player = null;
    this.queued = [];
    this.end = 0;
  }

  /** Must be called from a click, a tap or a key, or browsers stay silent. */
  unlock() {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    if (!this.context) {
      this.context = new Context();
      this.output = this.context.createGain();
      this.output.gain.value = VOLUME;
      this.output.connect(this.context.destination);
      setInterval(() => this.pump(), 100);
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  suspend(on) {
    if (on) this.context?.suspend();
    else this.context?.resume();
  }

  effect(name) {
    if (!this.context) return;
    let buffer = this.buffers.get(name);
    if (!buffer) {
      const data = resample(this.samples[name], this.context.sampleRate);
      buffer = this.context.createBuffer(1, data.length, this.context.sampleRate);
      buffer.getChannelData(0).set(data);
      this.buffers.set(name, buffer);
    }
    this.effectSource?.stop();
    this.effectSource = this.context.createBufferSource();
    this.effectSource.buffer = buffer;
    this.effectSource.connect(this.output);
    this.effectSource.start();
  }

  /** Starts the tune from the top, or stops it. */
  music(on) {
    if (on === Boolean(this.player) || (on && !this.context)) return;
    if (on) {
      this.player = new Player(this.module, this.context.sampleRate);
      this.end = this.context.currentTime + 0.05;
      this.pump();
    } else {
      this.player = null;
      for (const source of this.queued) source.stop();
      this.queued = [];
    }
  }

  pump() {
    if (!this.player) return;
    const { currentTime, sampleRate } = this.context;
    this.end = Math.max(this.end, currentTime);
    while (this.end < currentTime + AHEAD) {
      const buffer = this.context.createBuffer(2, Math.round(PIECE * sampleRate), sampleRate);
      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);
      this.player.render(left, right);
      crossfeed(left, right);
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.output);
      source.onended = () => {
        this.queued = this.queued.filter((s) => s !== source);
      };
      source.start(this.end);
      this.queued.push(source);
      this.end += buffer.duration;
    }
  }
}
