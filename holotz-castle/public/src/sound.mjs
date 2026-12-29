// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
// Follows JLib's JChunk (Copyright 2004 Juan Carlos Seijo Pérez,
// LGPL-2.0-or-later) and, under it, the channels of SDL_mixer 1.2: which sound
// is playing where, on the game's own clock. Hearing it is left to a listener.

const CHANNELS = 16;
const RATE = 22050;

export const soundName = (file) => file.replace(/^.*[\\/]/, '').replace(/\..*$/, '');

export class Mixer {
  /**
   * clock: { ticks }; length(name): a sound's length in sample frames.
   * Each change is kept in `events` as text, and given to `listener`.
   */
  constructor(clock, length) {
    this.clock = clock;
    this.length = length;
    this.enabled = true;
    this.listener = null;
    this.events = [];
    this.channels = Array.from({ length: CHANNELS }, () => ({ sound: null, playing: false, start: 0, loops: 0, fading: null, fadeStart: 0, fadeMs: 0 }));
  }
  chunk() {
    return new Chunk(this);
  }
  note(verb, at, ...numbers) {
    const { sound } = this.channels[at];
    this.events.push([verb, sound.name, ...numbers].join(' '));
    this.listener?.(verb, at, sound.name, ...numbers);
  }
  playing(at) {
    const channel = this.channels[at];
    if (!channel.playing) return false;
    const elapsed = this.clock.ticks - channel.start;
    if (channel.loops >= 0 && elapsed * RATE >= channel.sound.frames * (channel.loops + 1) * 1000) channel.playing = false;
    if (channel.fading && this.clock.ticks - channel.fadeStart >= channel.fadeMs) {
      if (channel.fading === 'out') channel.playing = false;
      channel.fading = null;
    }
    if (!channel.playing) channel.fading = null;
    return channel.playing;
  }
  halt(at) {
    if (!this.playing(at)) return;
    this.note('stop', at);
    this.channels[at].playing = false;
    this.channels[at].fading = null;
  }
  /** Starts a sound on the first free channel; gives its number, or -1. */
  start(sound, loops, fadeMs) {
    let at = 0;
    while (at < CHANNELS && this.playing(at)) at++;
    if (at === CHANNELS) return -1;
    Object.assign(this.channels[at], { sound, playing: true, start: this.clock.ticks, fadeStart: this.clock.ticks, loops, fading: fadeMs ? 'in' : null, fadeMs });
    this.note('play', at, loops, fadeMs);
    return at;
  }
}

/** One of the game's sound objects: a file it has loaded and where it last played it. */
export class Chunk {
  constructor(mixer) {
    this.mixer = mixer;
    this.sound = null;
    this.channel = 0;
  }
  load(name) {
    this.free();
    this.sound = { name: soundName(name), frames: this.mixer.length(soundName(name)) };
    return this;
  }
  /** Freeing a sound stops it wherever it plays. */
  free() {
    if (!this.sound) return;
    this.mixer.channels.forEach((channel, at) => {
      if (channel.sound !== this.sound) return;
      this.mixer.halt(at);
      channel.sound = null;
    });
    this.sound = null;
  }
  get mine() {
    return this.sound !== null && this.mixer.channels[this.channel]?.sound === this.sound;
  }
  play(loops = 0) {
    if (this.sound) this.channel = this.mixer.start(this.sound, loops, 0);
  }
  fadeIn(ms, loops = 0) {
    if (this.sound) this.channel = this.mixer.start(this.sound, loops, ms);
  }
  fadeOut(ms) {
    if (!this.mine || !this.mixer.playing(this.channel)) return;
    const channel = this.mixer.channels[this.channel];
    if (channel.fading === 'out') return;
    Object.assign(channel, { fading: 'out', fadeStart: this.mixer.clock.ticks, fadeMs: ms });
    this.mixer.note('fade', this.channel, ms);
  }
  halt() {
    if (this.mine) this.mixer.halt(this.channel);
  }
  isPlaying() {
    return this.mine && this.mixer.playing(this.channel);
  }
  fading() {
    return this.isPlaying() && Boolean(this.mixer.channels[this.channel].fading);
  }
}
