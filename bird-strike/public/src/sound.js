// SPDX-License-Identifier: GPL-3.0-only
// A model of the BBC Micro's SOUND and ENVELOPE: four channels, each with a queue, stepped every 10 ms. It is written from the
// documented behaviour of the operating system and its SN76489 chip and has not been compared with a real machine: the game's
// calls are exact (test/oracle.test.mjs), the sound they make here is a reconstruction.

const signed8 = (v) => (v << 24) >> 24;
const signed16 = (lo, hi) => ((lo | (hi << 8)) << 16) >> 16;

/** Pitch 89 is the A of 440 Hz and there are four steps to a semitone; the chip divides 125 kHz by a whole number. */
export function toneFrequency(pitch) {
  const wanted = 440 * 2 ** ((pitch - 89) / 48);
  return 125000 / Math.max(1, Math.min(1023, Math.round(125000 / wanted)));
}

export class Sound {
  constructor() {
    this.envelopes = [];
    this.channels = [0, 1, 2, 3].map(() => ({ queue: [], note: null, level: 0 }));
  }

  /** The 14 bytes of an OSWORD 8 block. */
  envelope(b) {
    this.envelopes[b[0]] = {
      step: (b[1] & 127) || 1, repeat: !(b[1] & 128),
      pitch: [signed8(b[2]), signed8(b[3]), signed8(b[4])], steps: [b[5], b[6], b[7]],
      attack: signed8(b[8]), decay: signed8(b[9]), sustain: signed8(b[10]), release: signed8(b[11]),
      attackTo: b[12], decayTo: b[13],
    };
  }

  /** The 8 bytes of an OSWORD 7 block: channel, amplitude or envelope, pitch, duration in twentieths of a second. */
  sound(b) {
    const channel = this.channels[b[0] & 3];
    if (b[0] & 0xf0) { // the flush digit
      channel.queue.length = 0;
      channel.note = null;
      channel.level = 0;
    }
    channel.queue.push({ amplitude: signed16(b[2], b[3]), pitch: b[4], duration: b[6] });
  }

  /** Notes waiting to start on channel 1: what the game waits on after a tune. */
  busy() { return this.channels[1].queue.length > 0; }

  silence() {
    for (const channel of this.channels) {
      channel.queue.length = 0;
      channel.note = null;
      channel.level = 0;
    }
  }

  /** One hundredth of a second. */
  tick() {
    for (const channel of this.channels) this.advance(channel);
  }

  start(channel) {
    const note = channel.queue.shift();
    const envelope = note.amplitude > 0 ? this.envelopes[note.amplitude] : null;
    channel.note = {
      ...note, envelope, left: note.duration === 255 ? Infinity : note.duration * 5,
      phase: 'attack', wait: 0, section: 0, count: 0, offset: 0,
    };
    if (!envelope) channel.level = note.amplitude > 0 ? 0 : Math.min(15, -note.amplitude) * 8;
  }

  advance(channel) {
    let note = channel.note;
    if (note?.phase === 'release' && channel.queue.length) note = channel.note = null;
    if (!note) {
      if (!channel.queue.length) return;
      this.start(channel);
      note = channel.note;
    }
    if (note.left <= 0 && note.phase !== 'release') {
      if (!note.envelope) {
        channel.note = null;
        channel.level = 0;
        return;
      }
      note.phase = 'release';
    }
    note.left--;
    const e = note.envelope;
    if (!e) return;
    if (note.wait-- > 0) return;
    note.wait = e.step - 1;
    this.stepPitch(note, e);
    this.stepLevel(channel, note, e);
    if (note.phase === 'release' && channel.level === 0) channel.note = null;
  }

  stepPitch(note, e) {
    while (note.section < 3 && note.count >= e.steps[note.section]) { note.section++; note.count = 0; }
    if (note.section === 3) {
      if (!e.repeat || !e.steps.some(Boolean)) return;
      note.section = 0;
      note.count = 0;
      note.offset = 0;
      while (e.steps[note.section] === 0) note.section++;
    }
    note.offset += e.pitch[note.section];
    note.count++;
  }

  stepLevel(channel, note, e) {
    const clamp = (v) => Math.max(0, Math.min(126, v));
    const reached = (value, rate, target) => (rate >= 0 ? value >= target : value <= target);
    if (note.phase === 'attack') {
      channel.level = clamp(channel.level + e.attack);
      if (reached(channel.level, e.attack, e.attackTo)) { channel.level = e.attackTo; note.phase = 'decay'; }
    } else if (note.phase === 'decay') {
      channel.level = clamp(channel.level + e.decay);
      if (reached(channel.level, e.decay, e.decayTo)) { channel.level = e.decayTo; note.phase = 'sustain'; }
    } else {
      channel.level = clamp(channel.level + (note.phase === 'sustain' ? e.sustain : e.release));
    }
  }

  pitchOf(channel) {
    const note = channel.note;
    return note ? (note.pitch + note.offset) & 0xff : 0;
  }

  /** What the chip is doing: the noise channel and the three tones, volumes 0 to 15. */
  output() {
    const [noise, ...tones] = this.channels.map((channel) => ({ volume: channel.note ? channel.level >> 3 : 0, pitch: this.pitchOf(channel) }));
    const kind = noise.pitch & 7;
    const rate = (kind & 3) === 3 ? toneFrequency(tones[0].pitch) : [7812.5, 3906.25, 1953.125][kind & 3];
    return {
      noise: { volume: noise.volume, white: kind >= 4, rate },
      tones: tones.map((t) => ({ volume: t.volume, frequency: toneFrequency(t.pitch) })),
    };
  }
}
