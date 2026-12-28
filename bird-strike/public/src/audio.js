// SPDX-License-Identifier: GPL-3.0-only
// Plays what sound.js says the chip is doing: three square waves and a shift-register noise, through Web Audio.

const gainOf = (volume) => (volume > 0 ? 0.12 * 10 ** ((volume - 15) / 10) : 0); // 2 dB a step

export class Speaker {
  constructor() {
    this.context = null;
    this.muted = false;
    this.time = 0;
  }

  /** Browsers allow sound only after a key or a touch: call this from one. */
  start() {
    if (this.context) { this.context.resume(); return; }
    if (typeof AudioContext === 'undefined') return;
    const context = new AudioContext();
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(context.destination);
    const voice = (source) => {
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(this.master);
      source.start();
      return { source, gain };
    };
    this.tones = [0, 1, 2].map(() => {
      const oscillator = context.createOscillator();
      oscillator.type = 'square';
      return voice(oscillator);
    });
    this.noise = [false, true].map((white) => {
      // One sample per shift of the chip's 15-bit register; played back at the shift rate.
      const length = 32767;
      const buffer = context.createBuffer(1, white ? length : 15 * 2048, context.sampleRate);
      const data = buffer.getChannelData(0);
      let register = 0x4000;
      for (let i = 0; i < data.length; i++) {
        data[i] = register & 1 ? 1 : -1;
        const bit = white ? (register ^ (register >> 1)) & 1 : register & 1;
        register = (register >> 1) | (bit << 14);
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      return voice(source);
    });
  }

  /** Stops what is sounding: nothing else would, while the game is not running. */
  silence() {
    if (!this.context) return;
    for (const { gain } of [...this.tones, ...this.noise]) {
      gain.gain.cancelScheduledValues(0);
      gain.gain.setValueAtTime(0, this.context.currentTime);
    }
    this.time = 0;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.context) this.master.gain.value = muted ? 0 : 1;
  }

  /** Schedules the state of the chip for the next hundredth of a second. */
  play(output) {
    const context = this.context;
    if (!context || context.state !== 'running') return;
    this.time = Math.max(this.time + 0.01, context.currentTime + 0.005);
    if (this.time > context.currentTime + 0.1) this.time = context.currentTime + 0.1;
    const at = this.time;
    output.tones.forEach((tone, i) => {
      this.tones[i].source.frequency.setValueAtTime(Math.min(tone.frequency, context.sampleRate / 2), at);
      this.tones[i].gain.gain.setValueAtTime(gainOf(tone.volume), at);
    });
    this.noise.forEach(({ source, gain }, white) => {
      const on = output.noise.white === !!white;
      source.playbackRate.setValueAtTime(output.noise.rate / context.sampleRate, at);
      gain.gain.setValueAtTime(on ? gainOf(output.noise.volume) : 0, at);
    });
  }
}
