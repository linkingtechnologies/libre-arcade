// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// New sounds. The six original .wav files are not distributed (their licence
// is unclear); these are synthesised to have a similar length, pitch and
// loudness, measured from the originals. They are not copies of them.

export function createSound() {
  let context = null;
  let noise = null;
  let volume = 1;

  const audio = () => {
    if (!context) {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Context) return null;
      context = new Context();
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume();
    return context;
  };

  function envelope(at, attack, length, level) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level * volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0005, at + length);
    gain.connect(context.destination);
    return gain;
  }

  function tone(type, from, to, delay, attack, length, level) {
    const at = context.currentTime + delay;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.linearRampToValueAtTime(to, at + length);
    osc.connect(envelope(at, attack, length, level));
    osc.start(at);
    osc.stop(at + length);
  }

  function hiss(frequency, q, delay, attack, length, level) {
    const at = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter).connect(envelope(at, attack, length, level));
    source.start(at);
    source.stop(at + length);
  }

  const effects = {
    apply: () => tone('sine', 1120, 1100, 0, 0.002, 0.04, 0.2),
    eliminate: () => {
      hiss(3400, 4, 0.02, 0.12, 0.25, 0.35);
      hiss(6100, 6, 0.17, 0.01, 0.09, 0.2);
    },
    click: () => {
      hiss(1700, 3, 0, 0.001, 0.05, 0.5);
      hiss(5600, 5, 0.1, 0.001, 0.05, 0.3);
    },
    menu: () => {
      hiss(2100, 7, 0, 0.001, 0.035, 0.9);
      hiss(2400, 7, 0.02, 0.001, 0.03, 0.4);
    },
    option: () => {
      tone('triangle', 2160, 2200, 0.035, 0.005, 0.09, 0.25);
      tone('sine', 6600, 6600, 0.07, 0.005, 0.07, 0.15);
    },
    wrong: () => {
      tone('square', 271, 271, 0, 0.06, 0.19, 0.18);
      tone('sawtooth', 366, 266, 0, 0.01, 0.06, 0.08);
    },
  };

  return {
    play(name) {
      if (volume > 0 && audio()) effects[name]?.();
    },
    /** 0..128, the range of the original's volume bar. */
    setVolume(value) {
      volume = value / 128;
    },
  };
}
