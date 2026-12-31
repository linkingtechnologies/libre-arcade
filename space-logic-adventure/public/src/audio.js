// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The sounds of a SoundBoard in the browser (Web Audio). A browser stays silent until the player has pressed or
// touched something: what should be playing is remembered until then.

import { SOUNDS } from './sound.js';

export class WebOutput {
  constructor() {
    this.context = null;
    this.master = null;
    this.buffers = new Map();
    this.wanted = new Map();
    this.nodes = new Map();
    this.muted = false;
  }

  // To be called from a key press or a touch.
  unlock() {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    if (this.context) {
      if (this.context.state === 'suspended' && !document.hidden) this.context.resume();
      return;
    }
    this.context = new Context();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.context.destination);
    for (const [name, sound] of Object.entries(SOUNDS)) this.fetch(name, sound.file);
  }

  async fetch(name, file) {
    try {
      const bytes = await (await fetch(file)).arrayBuffer();
      const buffer = await this.context.decodeAudioData(bytes);
      this.buffers.set(name, buffer);
      if (this.wanted.has(name)) this.start(name);
    } catch {
      // A browser that cannot read the file plays the game without it.
    }
  }

  start(name) {
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    this.halt(name);
    const { loop, volume } = this.wanted.get(name);
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    source.loop = loop;
    gain.gain.value = volume / 100;
    source.connect(gain).connect(this.master);
    source.onended = () => {
      if (this.nodes.get(name)?.source === source) {
        this.nodes.delete(name);
        this.wanted.delete(name);
      }
    };
    source.start();
    this.nodes.set(name, { source, gain });
  }

  halt(name) {
    const node = this.nodes.get(name);
    if (!node) return;
    this.nodes.delete(name);
    node.source.stop();
  }

  play(name, loop, volume) {
    this.wanted.set(name, { loop, volume });
    if (this.context) this.start(name);
  }

  stop(name) {
    this.wanted.delete(name);
    this.halt(name);
  }

  volume(name, volume) {
    const wanted = this.wanted.get(name);
    if (wanted) wanted.volume = volume;
    const node = this.nodes.get(name);
    if (node) node.gain.gain.value = volume / 100;
  }

  mute(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 1;
  }

  pause(paused) {
    if (!this.context) return;
    if (paused) this.context.suspend();
    else this.context.resume();
  }
}
