// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-only
//
// The decks' sounds, synthesised. Deterministic: the noise comes from a fixed seed.

export const RATE = 22050;
const TAU = Math.PI * 2;

let seed = 1;
const noise = () => {
  seed = (seed * 48271) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};

const buffer = (seconds) => new Float64Array(Math.round(seconds * RATE));
const at = (f, t) => (typeof f === "function" ? f(t) : f);
const note = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Adds a tone to `out`. freq may be a function of the time within the tone; harmonics are [multiple, level].
function tone(out, start, length, freq, { harmonics = [[1, 1]], level = 0.5, attack = 0.01, release = 0.05, decay = 0, vibrato = 0, rate = 5, square = 0, tremolo = 0 } = {}) {
  let phase = 0;
  const first = Math.round(start * RATE);
  for (let i = 0; i < length * RATE && first + i < out.length; i++) {
    const t = i / RATE;
    phase += (at(freq, t) * (1 + vibrato * Math.sin(TAU * rate * t))) / RATE;
    let v = 0;
    for (const [k, a] of harmonics) v += a * Math.sin(TAU * phase * k);
    if (square) v = v >= 0 ? square : -square;
    const env = Math.min(1, t / attack, (length - t) / release) * Math.exp(-decay * t) * (1 - tremolo * (0.5 + 0.5 * Math.sin(TAU * rate * t)));
    out[first + i] += v * level * Math.max(0, env);
  }
}

function hiss(out, start, length, { level = 0.5, decay = 0, low = 1, high = 0, attack = 0.002 } = {}) {
  let a = 0;
  let b = 0;
  const first = Math.round(start * RATE);
  for (let i = 0; i < length * RATE && first + i < out.length; i++) {
    const t = i / RATE;
    a += (noise() - a) * low;
    b += (a - b) * high;
    out[first + i] += (a - b) * level * Math.min(1, t / attack) * Math.exp(-decay * t);
  }
}

// A voice: a buzzing source through two or three resonances, which makes the vowel.
function voice(out, start, length, pitch, formants, { level = 1, breath = 0.02, rough = 0, roughRate = 30, attack = 0.04, release = 0.1 } = {}) {
  const first = Math.round(start * RATE);
  const state = formants.map(() => [0, 0]);
  let phase = 0;
  for (let i = 0; i < length * RATE && first + i < out.length; i++) {
    const t = i / RATE;
    phase = (phase + at(pitch, t) / RATE) % 1;
    const source = (phase * 2 - 1) + noise() * breath;
    let v = 0;
    formants.forEach(([freq, width, gain], n) => {
      const r = Math.exp((-Math.PI * width) / RATE);
      const y = source * (1 - r) + 2 * r * Math.cos((TAU * at(freq, t)) / RATE) * state[n][0] - r * r * state[n][1];
      state[n][1] = state[n][0];
      state[n][0] = y;
      v += y * gain;
    });
    const env = Math.max(0, Math.min(1, t / attack, (length - t) / release)) * (1 - rough * (0.5 + 0.5 * Math.sin(TAU * roughRate * t)));
    out[first + i] += v * env * level;
  }
}

const slide = (from, to, length) => (t) => from * (to / from) ** Math.min(1, t / length);
const arc = (from, top, to, length) => (t) => (t < length / 2 ? slide(from, top, length / 2)(t) : slide(top, to, length / 2)(t - length / 2));

function make(seconds, build) {
  const out = buffer(seconds);
  build(out);
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  return out.map((v) => (v / peak) * 0.8);
}

const melody = (seconds, notes, options) => make(seconds, (o) => {
  for (const [start, length, midi, extra] of notes) tone(o, start, length, note(midi), { ...options, ...extra });
});

const tune = [[0, 0.3, 67], [0.3, 0.3, 71], [0.6, 0.7, 74]];

export const animals = {
  cat: () => make(0.9, (o) => voice(o, 0, 0.85, arc(520, 760, 430, 0.85), [[arc(500, 1100, 600, 0.85), 120, 1], [arc(2200, 1600, 900, 0.85), 200, 0.6]], { attack: 0.1, release: 0.25 })),
  dog: () => make(0.8, (o) => { for (const s of [0, 0.36]) voice(o, s, 0.2, arc(260, 420, 200, 0.2), [[650, 150, 1], [1400, 250, 0.7]], { breath: 0.5, attack: 0.01, release: 0.08 }); }),
  cow: () => make(1.5, (o) => voice(o, 0, 1.45, arc(105, 135, 95, 1.45), [[arc(260, 420, 300, 1.45), 80, 1], [900, 150, 0.3]], { attack: 0.2, release: 0.35 })),
  horse: () => make(1.3, (o) => voice(o, 0, 1.25, (t) => slide(900, 260, 1.2)(t) * (1 + 0.12 * Math.sin(TAU * 11 * t)), [[900, 200, 1], [2400, 300, 0.7]], { breath: 0.3, rough: 0.5, roughRate: 11 })),
  pig: () => make(1, (o) => { for (const s of [0, 0.3, 0.6]) voice(o, s, 0.22, slide(110, 80, 0.22), [[450, 120, 1], [1100, 200, 0.6]], { breath: 0.8, rough: 0.9, roughRate: 45 }); }),
  sheep: () => make(1.2, (o) => voice(o, 0, 1.15, 290, [[700, 130, 1], [1800, 200, 0.5]], { rough: 0.85, roughRate: 9, breath: 0.15 })),
  rooster: () => make(1.6, (o) => {
    for (const [s, l, a, b] of [[0, 0.18, 500, 650], [0.24, 0.16, 620, 720], [0.46, 0.2, 700, 880], [0.72, 0.8, 1000, 620]]) {
      voice(o, s, l, arc(a, b, b * 0.9, l), [[1100, 200, 1], [2600, 250, 0.9]], { breath: 0.2, attack: 0.02, release: 0.05 });
    }
  }),
  duck: () => make(1, (o) => { for (const s of [0, 0.3, 0.6]) voice(o, s, 0.22, slide(330, 250, 0.22), [[1200, 120, 1], [2400, 200, 0.9]], { rough: 0.4, roughRate: 70, attack: 0.01 }); }),
  frog: () => make(1.1, (o) => { for (const s of [0, 0.5]) { voice(o, s, 0.15, slide(150, 200, 0.15), [[550, 100, 1], [1500, 200, 0.5]], { rough: 0.9, roughRate: 40 }); voice(o, s + 0.18, 0.22, slide(200, 260, 0.2), [[800, 100, 1], [1900, 200, 0.5]], { rough: 0.9, roughRate: 40 }); } }),
  owl: () => make(1.6, (o) => { for (const [s, l] of [[0, 0.3], [0.5, 0.18], [0.75, 0.7]]) tone(o, s, l, slide(390, 340, l), { harmonics: [[1, 1], [2, 0.12]], attack: 0.07, release: 0.1 }); }),
  lion: () => make(1.7, (o) => { voice(o, 0, 1.65, arc(70, 120, 55, 1.65), [[arc(300, 650, 280, 1.65), 200, 1], [1100, 400, 0.5]], { breath: 1.2, rough: 0.6, roughRate: 28, attack: 0.3, release: 0.5 }); }),
  elephant: () => make(1.3, (o) => voice(o, 0, 1.25, arc(380, 700, 560, 1.25), [[1000, 180, 1], [2000, 220, 0.9], [3200, 300, 0.5]], { breath: 0.4, rough: 0.3, roughRate: 60 })),
  bee: () => make(1.4, (o) => tone(o, 0, 1.35, (t) => 210 + 30 * Math.sin(TAU * 1.7 * t), { harmonics: [[1, 1], [2, 0.7], [3, 0.5], [4, 0.35], [5, 0.25], [7, 0.15]], vibrato: 0.03, rate: 23, attack: 0.15, release: 0.3 })),
  wolf: () => make(2, (o) => tone(o, 0, 1.95, (t) => (t < 0.5 ? slide(300, 620, 0.5)(t) : t < 1.3 ? 620 : slide(620, 380, 0.6)(t - 1.3)), { harmonics: [[1, 1], [2, 0.25], [3, 0.08]], vibrato: 0.012, attack: 0.2, release: 0.5 })),
};

// A plucked string (Karplus-Strong).
function pluck(out, start, length, freq, damping, soft) {
  const line = new Float64Array(Math.round(RATE / freq));
  let previous = 0;
  for (let i = 0; i < line.length; i++) previous = line[i] = previous + (noise() - previous) * soft;
  const first = Math.round(start * RATE);
  for (let i = 0; i < length * RATE && first + i < out.length; i++) {
    const j = i % line.length;
    out[first + i] += line[j] * Math.min(1, (length - i / RATE) / 0.05);
    line[j] = (line[j] + line[(j + 1) % line.length]) * 0.5 * damping;
  }
}

export const instruments = {
  piano: () => melody(1.6, [[0, 1.5, 60], [0.25, 1.3, 64], [0.5, 1.1, 67]], { harmonics: [[1, 1], [2, 0.45], [3, 0.2], [4, 0.1], [6, 0.05]], decay: 2.6, attack: 0.004, level: 0.4 }),
  violin: () => melody(1.6, [[0, 0.7, 76], [0.7, 0.85, 81]], { harmonics: [[1, 1], [2, 0.6], [3, 0.5], [4, 0.35], [5, 0.3], [6, 0.2], [7, 0.15]], attack: 0.15, release: 0.15, vibrato: 0.011, rate: 6 }),
  guitar: () => make(1.8, (o) => [40, 47, 52, 56, 59, 64].forEach((m, i) => pluck(o, i * 0.06, 1.7 - i * 0.06, note(m), 0.996, 0.55))),
  trumpet: () => melody(1.4, [[0, 0.15, 70], [0.2, 0.15, 70], [0.4, 0.9, 77]], { harmonics: [[1, 0.7], [2, 1], [3, 0.8], [4, 0.6], [5, 0.45], [6, 0.3], [7, 0.2], [8, 0.12]], attack: 0.035, release: 0.06 }),
  flute: () => make(1.6, (o) => { for (const [s, l, m] of [[0, 0.25, 84], [0.25, 0.25, 86], [0.5, 0.25, 88], [0.75, 0.75, 91]]) { tone(o, s, l, note(m), { harmonics: [[1, 1], [2, 0.08]], attack: 0.06, vibrato: 0.006 }); hiss(o, s, l, { level: 0.04, low: 0.5, high: 0.1 }); } }),
  drum: () => make(1.3, (o) => { for (const s of [0, 0.25, 0.375, 0.5, 0.75]) { tone(o, s, 0.3, slide(190, 90, 0.12), { decay: 18, attack: 0.002 }); hiss(o, s, 0.2, { level: 0.5, decay: 30, low: 0.6, high: 0.1 }); } }),
  bell: () => make(2, (o) => { for (const s of [0, 0.8]) tone(o, s, 1.2, 620, { harmonics: [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.93, 0.2]], decay: 3, attack: 0.002 }); }),
  harp: () => make(1.8, (o) => [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => pluck(o, i * 0.11, 1.1, note(m), 0.998, 0.25))),
  xylophone: () => melody(1.1, [[0, 0.3, 84], [0.15, 0.3, 81], [0.3, 0.3, 79], [0.45, 0.3, 76], [0.6, 0.45, 72]], { harmonics: [[1, 1], [3.9, 0.5], [9.2, 0.15]], decay: 14, attack: 0.002 }),
  accordion: () => make(1.6, (o) => { for (const [s, m] of [[0, [57, 60, 64]], [0.55, [52, 56, 59]], [1.05, [57, 60, 64]]]) for (const x of m) for (const detune of [0.997, 1.004]) tone(o, s, 0.5, note(x) * detune, { harmonics: [[1, 1], [2, 0.7], [3, 0.55], [4, 0.3], [5, 0.3], [7, 0.15]], attack: 0.07, level: 0.15 }); }),
  clarinet: () => melody(1.6, tune.map(([s, l, m]) => [s, l, m - 17]), { harmonics: [[1, 1], [3, 0.55], [5, 0.3], [7, 0.15], [9, 0.08]], attack: 0.06, release: 0.08 }),
  organ: () => make(1.8, (o) => { for (const m of [36, 48, 55, 60, 64, 67]) tone(o, 0, 1.75, note(m), { harmonics: [[1, 1], [2, 0.8], [4, 0.5], [8, 0.3]], attack: 0.02, release: 0.2, level: 0.2 }); }),
  triangle: () => make(1.7, (o) => { for (const s of [0, 0.3, 0.6]) tone(o, s, 1, 4100, { harmonics: [[1, 1], [1.51, 0.6], [2.13, 0.4]], decay: 3.5, attack: 0.001 }); }),
  cymbals: () => make(1.6, (o) => { hiss(o, 0, 1.55, { level: 1, decay: 3, low: 1, high: 0.55 }); tone(o, 0, 1.2, 540, { harmonics: [[1, 0.2], [1.48, 0.2], [2.03, 0.15], [2.6, 0.1]], decay: 3, level: 0.4 }); }),
};

const chip = (seconds, notes, options) => melody(seconds, notes, { square: 0.5, attack: 0.002, release: 0.01, ...options });

export const arcade = {
  rocket: () => make(1.3, (o) => { hiss(o, 0, 1.25, { level: 1, low: 0.12, high: 0.005, attack: 0.3, decay: 0.8 }); tone(o, 0, 1.25, slide(60, 400, 1.25), { square: 0.2, level: 0.4, attack: 0.3, release: 0.3 }); }),
  coin: () => chip(0.6, [[0, 0.09, 83], [0.09, 0.5, 88, { decay: 4 }]]),
  jumper: () => make(0.5, (o) => tone(o, 0, 0.45, slide(180, 720, 0.45), { square: 0.5, attack: 0.002 })),
  bomb: () => make(1.3, (o) => { hiss(o, 0, 1.25, { level: 1, low: 0.18, decay: 3 }); tone(o, 0, 0.6, slide(120, 30, 0.6), { square: 0.4, decay: 4 }); }),
  ghost: () => make(1.4, (o) => tone(o, 0, 1.35, (t) => 520 + 160 * Math.sin(TAU * 2.2 * t), { harmonics: [[1, 1], [2, 0.15]], vibrato: 0.02, rate: 7, attack: 0.2, release: 0.3 })),
  heart: () => make(1.4, (o) => { for (const s of [0, 0.22, 0.75, 0.97]) tone(o, s, 0.2, slide(95, 45, 0.15), { harmonics: [[1, 1], [2, 0.4], [3, 0.2]], decay: 14, attack: 0.004 }); }),
  key: () => chip(0.9, [[0, 0.1, 76], [0.12, 0.1, 80], [0.24, 0.1, 83], [0.36, 0.1, 88], [0.48, 0.4, 92]]),
  laser: () => make(0.9, (o) => { for (const s of [0, 0.28, 0.56]) tone(o, s, 0.24, slide(1800, 200, 0.22), { square: 0.45, attack: 0.001, decay: 3 }); }),
  star: () => make(1.3, (o) => { for (let i = 0; i < 24; i++) tone(o, i * 0.05, 0.05, note([72, 76, 79, 84, 88, 91][i % 6] + Math.floor(i / 12) * 2), { square: 0.4, attack: 0.001, release: 0.01 }); }),
  snake: () => make(1.2, (o) => hiss(o, 0, 1.15, { level: 1, low: 0.9, high: 0.6, attack: 0.25, decay: 1.2 })),
  paddle: () => chip(1, [[0, 0.06, 69], [0.3, 0.06, 57], [0.6, 0.06, 69], [0.9, 0.06, 57]]),
  apple: () => make(0.8, (o) => { for (const s of [0, 0.3]) { hiss(o, s, 0.14, { level: 1, low: 0.5, high: 0.2, decay: 14 }); tone(o, s, 0.1, slide(300, 150, 0.1), { square: 0.3, decay: 20 }); } }),
  invader: () => chip(1.3, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i * 0.16, 0.11, [43, 41, 39, 38][i % 4]])),
  door: () => make(1.3, (o) => { voice(o, 0, 0.8, slide(70, 140, 0.8), [[900, 60, 1], [2100, 90, 0.6]], { rough: 0.7, roughRate: 17 }); tone(o, 0.9, 0.35, slide(110, 50, 0.2), { square: 0.6, decay: 9 }); hiss(o, 0.9, 0.3, { level: 0.4, low: 0.2, decay: 18 }); }),
};

export const jingles = {
  found: () => chip(0.6, [[0, 0.1, 72], [0.1, 0.1, 76], [0.2, 0.35, 79]]),
  finished: () => melody(1.8, [[0, 0.18, 67], [0.2, 0.18, 72], [0.4, 0.18, 76], [0.6, 0.45, 79], [1.1, 0.15, 76], [1.3, 0.5, 79]], { harmonics: [[1, 1], [2, 0.5], [3, 0.3], [4, 0.15]], attack: 0.02 }),
};

export function wav(samples) {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + samples.length * 2, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(RATE, 24);
  out.writeUInt32LE(RATE * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return out;
}
