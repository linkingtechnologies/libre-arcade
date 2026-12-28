// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Web Audio around pokey.js: each frame of the game becomes one short buffer, queued after the last.

import { Pokey } from './pokey.js';

const GAIN = 0.7, LEAD = 0.06, LIMIT = 0.2;

export class Sound {
  constructor() {
    this.context = null;
    this.gain = null;
    this.pokey = null;
    this.writes = [];
    this.enabled = true;
    this.hidden = false;
    this.paused = false;
    this.at = 0;
  }

  // browsers allow sound only after a key or a touch
  unlock() {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!this.enabled || !Context) return;
    if (!this.context) {
      this.context = new Context();
      this.gain = this.context.createGain();
      this.gain.gain.value = GAIN;
      this.gain.connect(this.context.destination);
      const registers = this.pokey?.registers;
      this.pokey = new Pokey(this.context.sampleRate);
      if (registers) this.pokey.registers.set(registers);
    }
    this.update();
  }

  update() {
    if (!this.context) return;
    const silent = !this.enabled || this.hidden || this.paused;
    const call = silent ? this.context.suspend() : this.context.resume();
    call?.catch?.(() => {});
  }
  setEnabled(value) { this.enabled = value; this.update(); }
  suspendForVisibility(value) { this.hidden = value; this.update(); }
  suspendForUi(value) { this.paused = value; this.update(); }

  write(register, value, moment = 0) { this.writes.push([register, value, moment]); }

  // the game was switched off and on
  reset() { this.writes.length = 0; this.pokey?.registers.fill(0); }

  endFrame(seconds) {
    this.pokey ??= new Pokey();                 // keep the registers before any sound is allowed
    const writes = this.writes.splice(0);
    const context = this.context;
    if (!context || context.state !== 'running') {
      for (const [register, value] of writes) this.pokey.write(register, value);
      return;
    }
    const now = context.currentTime;
    if (this.at < now) this.at = now + LEAD;
    if (this.at > now + LIMIT) { for (const [register, value] of writes) this.pokey.write(register, value); return; }
    const length = Math.max(1, Math.round(seconds * context.sampleRate));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    this.pokey.render(buffer.getChannelData(0), writes);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.gain);
    source.start(this.at);
    this.at += length / context.sampleRate;
  }
}
