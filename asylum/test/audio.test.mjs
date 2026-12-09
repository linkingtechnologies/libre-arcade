// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The Web Audio back end (public/src/audio.js, M6) against a stand-in for the browser's AudioContext that records what is made
// and when: the five calls of a note start it once, a new note replaces the one on its channel, a slide with no note starting is
// the playing note's, the music is scheduled beat by beat at the tempo, and the sound can be turned off. What it sounds like is
// the owner's to judge: these tests cover what the page asks the browser to do.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../tools/m2/state.mjs';
import { createAudio } from '../public/src/audio.js';
import { VOICE_PATHS, TUNING, tuneBeats, beatLength } from '../public/src/engine/audio-model.js';

const files = new Map();
for (const p of [...VOICE_PATHS, 'Resources/Music1', 'Resources/Music2', '!Ego/Music1']) files.set(p, new Uint8Array(readFileSync(join(ROOT, 'public/data', p))));

// the stand-in: every node made is kept, with the calls on it
function fakeContext() {
  const made = { sources: [], gains: [], panners: [], buffers: [] };
  const param = (v = 1) => ({ value: v, ramps: [], setValueAtTime(x, t) { this.value = x; this.ramps.push(['set', x, t]); }, linearRampToValueAtTime(x, t) { this.ramps.push(['ramp', x, t]); } });
  const ctx = {
    currentTime: 0, state: 'suspended', destination: { id: 'out' }, made,
    resume() { this.state = 'running'; },
    createGain() { const n = { gain: param(), to: null, connect(t) { this.to = t; }, disconnect() { this.to = null; } }; made.gains.push(n); return n; },
    createStereoPanner() { const n = { pan: param(0), to: null, connect(t) { this.to = t; }, disconnect() { this.to = null; } }; made.panners.push(n); return n; },
    createBuffer(ch, length, rate) { const b = { length, rate, data: new Float32Array(length), getChannelData() { return this.data; } }; made.buffers.push(b); return b; },
    createBufferSource() { const n = { buffer: null, playbackRate: param(), loop: false, loopStart: 0, loopEnd: 0, startedAt: null, stoppedAt: null, to: null, connect(t) { this.to = t; }, start(t = 0) { this.startedAt = t; }, stop(t = 0) { this.stoppedAt = t; } }; made.sources.push(n); return n; },
  };
  return ctx;
}
function setup() {
  const ctx = fakeContext();
  const timers = { fns: [], set(f) { this.fns.push(f); return this.fns.length; }, clear(id) { this.fns[id - 1] = null; } };
  const audio = createAudio({ files, makeContext: () => ctx, timers });
  const call = (name, r0 = 0, r1 = 0, r2 = 0, r3 = 0, life = 0) => { const c = [0, name, r0, r1, r2, r3]; if (life) c.life = life; audio.swi(c); };
  const tick = (to) => { ctx.currentTime = to; for (const f of timers.fns) if (f) f(); };
  return { ctx, audio, call, timers, tick };
}
// what makesounds does for a new note
const note = (call, ch, slot, vol, pitch, stereo, vs, ps, life) => {
  call('Stasis_Link', ch, slot);
  call('Sound_Control', ch, 0x100 + vol, pitch, 0, life);
  call('Sound_Stereo', ch, stereo);
  call('Stasis_VolSlide', ch, vs & 0xffff, vs >> 16);
  call('Stasis_PitchSlide', ch, ps & 0xffff, ps >> 16);
};

test('before the page has been pressed there is no context: calls do nothing and do not fail; the first resume makes it', () => {
  const { ctx, audio, call } = setup();
  note(call, 1, 3, 100, 14336, 0, 0, 0, 30);
  audio.flush();
  assert.equal(ctx.made.sources.length, 0);
  audio.resume();
  assert.equal(audio.running, true);
});

test('a note: nothing starts until the five calls are in, then one source, at the amplitude and the side the calls gave', () => {
  const { ctx, audio, call } = setup();
  audio.resume();
  call('Stasis_Link', 2, 6);
  call('Sound_Control', 2, 0x100 + 64, 8533, 0, 40);
  call('Sound_Stereo', 2, -127);
  call('Stasis_VolSlide', 2, 0, 0);
  assert.equal(ctx.made.sources.length, 0);
  call('Stasis_PitchSlide', 2, 0, 0);
  assert.equal(ctx.made.sources.length, 1);
  const src = ctx.made.sources[0], gain = src.to, pan = gain.to;
  assert.equal(src.startedAt, 0);
  assert.equal(gain.gain.value, 64 / 127);
  assert.equal(pan.pan.value, -1);
  assert.equal(src.buffer.rate, TUNING.outputRate);
  assert.ok(src.buffer.length > 0);
  audio.flush();
  assert.equal(ctx.made.sources.length, 1); // nothing pending
});

test('a new note on a channel replaces the one playing; another channel keeps its own', () => {
  const { ctx, audio, call } = setup();
  audio.resume();
  note(call, 1, 3, 100, 14336, 0, 0, 0, 30);
  note(call, 2, 6, 100, 8533, 0, 0, 0, 30);
  ctx.currentTime = 0.5;
  note(call, 1, 9, 100, 12629, 20, 0, 0xffff & -512 | (8533 << 16), 12);
  const [a, b, c] = ctx.made.sources;
  assert.ok(a.stoppedAt > 0.5 && a.stoppedAt < 0.6); // replaced, with a short fade
  assert.equal(b.stoppedAt, null);
  assert.equal(c.startedAt, 0);
});

test('a slide with no note starting is the playing note\'s: wipesoundtab\'s -1024 fades every channel out in 127/1024 s', () => {
  const { ctx, audio, call } = setup();
  audio.resume();
  note(call, 4, 3, 100, 14336, 0, 0, 0, 30);
  const gain = ctx.made.sources[0].to;
  ctx.currentTime = 1;
  call('Stasis_VolSlide', 4, 0xfc00, 0);
  const ramp = gain.gain.ramps.find((r) => r[0] === 'ramp' && r[1] === 0);
  assert.ok(ramp, 'a ramp to zero');
  assert.ok(Math.abs(ramp[2] - (1 + 127 / 1024)) < 1e-9);
  assert.ok(Math.abs(ctx.made.sources[0].stoppedAt - ramp[2]) < 1e-9);
  call('Stasis_VolSlide', 7, 0xfc00, 0); // a channel with nothing on it: nothing happens
  assert.equal(ctx.made.sources.length, 1);
});

test('a menu\'s test sound (a BBC-scale amplitude, a pitch below the game\'s) starts at the end of the tick, at the blip pitch and amplitude', () => {
  const { ctx, audio, call } = setup();
  audio.resume();
  call('Stasis_Link', 1, 1);
  call('Sound_Control', 1, -15, 0x20, 0xfe);
  assert.equal(ctx.made.sources.length, 0);
  audio.flush();
  assert.equal(ctx.made.sources.length, 1);
  assert.equal(ctx.made.sources[0].to.gain.value, TUNING.blipAmp / 127);
  const expected = Math.ceil(8192 / (TUNING.effectBaseRate * Math.pow(2, TUNING.blipPitch / 4096)) * TUNING.outputRate);
  assert.ok(Math.abs(ctx.made.sources[0].buffer.length - expected) <= 1);
});

test('the music: Start plays the tune round from the first beat at 8 beats a second, a note per event, the voices on the two sides', () => {
  const { ctx, audio, call, tick } = setup();
  audio.resume();
  call('BodgeMusic_Load', 1, '<PsychoResource$Path>Music1');
  call('BodgeMusic_Volume', 127);
  call('BodgeMusic_Start', 1, 0);
  assert.equal(audio.musicPlaying, true);
  tick(0);
  const beats = tuneBeats(files.get('Resources/Music1'));
  const first = beats.slice(0, 3).flat().filter((n) => n.inst);
  const started = ctx.made.sources.filter((s) => s.startedAt !== null);
  assert.ok(started.length >= first.length);
  // the first beat's first note: its rate is the pitch's, a looped instrument has its repeat
  const n0 = beats[0].find((n) => n.inst);
  const s0 = started[0];
  assert.ok(Math.abs(s0.playbackRate.value - (4000 * Math.pow(2, n0.pitch / 12)) / 8000) < 1e-9);
  assert.ok(Math.abs(s0.startedAt - 0.05) < 1e-9);
  // later beats land at multiples of the beat
  tick(1);
  const times = [...new Set(ctx.made.sources.map((s) => (s.startedAt - 0.05).toFixed(9)))].map(Number);
  const beat = beatLength(0x1000) / TUNING.outputRate;
  for (const t of times) assert.ok(Math.abs(t / beat - Math.round(t / beat)) < 1e-6, `${t} is not on a beat`);
  assert.ok(times.length >= 8);
  // the voices sit on the two sides
  assert.deepEqual([...new Set(ctx.made.panners.map((p) => p.pan.value))].sort(), [-1, 1]);
});

test('the tempo: a slower Sound_QTempo spaces the beats further apart; Stop ends the notes and the scheduling; Volume sets the loudness', () => {
  const { ctx, audio, call, tick, timers } = setup();
  audio.resume();
  call('BodgeMusic_Load', 2, '<PsychoResource$Path>Music2');
  call('BodgeMusic_Start', 2, 0);
  call('Sound_QTempo', 0x980);
  tick(0);
  tick(2);
  // the beats scheduled before the call (Start sets the normal tempo, the QTempo after it is for what follows) are 0.125 s apart, the later ones at the slower tempo
  const times = [...new Set(ctx.made.sources.map((s) => s.startedAt.toFixed(9)))].map(Number).sort((a, b) => a - b);
  const late = times.filter((t) => t > 0.6);
  assert.ok(late.length >= 3);
  const slow = beatLength(0x980) / TUNING.outputRate; // (a beat with no note starts nothing: the gaps are whole beats)
  for (let i = 1; i < late.length; i++) assert.ok(Math.abs((late[i] - late[0]) / slow - Math.round((late[i] - late[0]) / slow)) < 1e-6, `gap ${late[i] - late[0]}`);
  call('BodgeMusic_Volume', 64);
  assert.equal(ctx.made.gains[1].gain.value, 64 / 128); // the music's gain node (the second made)
  const live = ctx.made.sources.filter((s) => s.stoppedAt === null).length;
  assert.ok(live > 0);
  call('BodgeMusic_Stop');
  assert.equal(audio.musicPlaying, false);
  assert.ok(timers.fns.every((f) => f === null));
  assert.ok(ctx.made.sources.every((s) => s.stoppedAt !== null || s.startedAt === null || s.startedAt > 2));
});

test('Start on a slot nothing was loaded in (the original\'s tune 3) is silent; a Start before the page was pressed plays at the first press', () => {
  const a = setup();
  a.audio.resume();
  a.call('BodgeMusic_Start', 3, 0);
  assert.equal(a.audio.musicPlaying, false);
  const b = setup();
  b.call('BodgeMusic_Load', 1, '!Ego/Music1'.replace('!Ego/', '<PsychoEgo$Path>'));
  b.call('BodgeMusic_Start', 1, 0);
  assert.equal(b.audio.musicPlaying, false);
  b.audio.resume();
  assert.equal(b.audio.musicPlaying, true);
});

test('Sound_Enable 1 (the sound off) stops everything and mutes; 2 turns it on; Sound_Speaker 2 mutes and 1 unmutes; reset puts it all back', () => {
  const { ctx, audio, call } = setup();
  audio.resume();
  const master = ctx.made.gains[0];
  assert.equal(master.gain.value, TUNING.master);
  call('BodgeMusic_Load', 1, '<PsychoResource$Path>Music1');
  call('BodgeMusic_Start', 1, 0);
  note(call, 1, 3, 100, 14336, 0, 0, 0, 30);
  call('Sound_Enable', 1);
  assert.equal(audio.musicPlaying, false);
  assert.equal(master.gain.value, 0);
  note(call, 1, 3, 100, 14336, 0, 0, 0, 30); // while off nothing starts
  const n = ctx.made.sources.length;
  note(call, 2, 3, 100, 14336, 0, 0, 0, 30);
  assert.equal(ctx.made.sources.length, n);
  call('Sound_Enable', 2);
  assert.equal(master.gain.value, TUNING.master);
  call('Sound_Speaker', 2);
  assert.equal(master.gain.value, 0);
  assert.equal(audio.speaker(), 2);
  call('Sound_Speaker', 1);
  assert.equal(audio.speaker(), 1);
  audio.reset();
  assert.equal(audio.musicPlaying, false);
  assert.equal(master.gain.value, TUNING.master);
});
