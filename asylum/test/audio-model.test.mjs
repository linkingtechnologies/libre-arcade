// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The sound model (engine/audio-model.js, M6): the pure part of the sound. It is a reconstruction (nothing is compared with the
// original's sound), so what is tested is what can be: the log-scale table by hand, every voice and tune file decoded to its own
// header, a tune written by hand read back, the pitch and amplitude slides by their formulas, and renders that are deterministic and
// last as long as the arithmetic says.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../tools/m2/state.mjs';
import { MULAW, VOICES, TUNING, decodeVoice, tuneBeats, beatLength, planEffect, pitchAt, gainAt, renderEffect, ampOf, musicPath } from '../public/src/engine/audio-model.js';
import { SWI_INPUTS } from '../public/src/engine/sound.js';

const data = (p) => new Uint8Array(readFileSync(join(ROOT, 'public/data', p)));
const voices = Object.fromEntries(Object.entries(VOICES).map(([slot, n]) => [slot, decodeVoice(data(`Voices/${n}`))]));

test('the log scale: sign in bit 0, exponent in bits 5-7, mantissa in bits 1-4 (hand-computed)', () => {
  assert.equal(MULAW[0], 0);
  assert.equal(MULAW[2], 132 * 0 + (2 << 2)); // segment 0, mantissa 1: 8
  assert.equal(MULAW[3], -8); // the same, negative
  assert.equal(MULAW[0x20], 132); // segment 1, mantissa 0
  assert.equal(MULAW[0x3e], 132 + (0x1e << 3)); // 372
  assert.equal(MULAW[0xff], -(16764 + (0x1e << 9))); // the largest: -32124
  assert.equal(MULAW[0xfe], 32124);
});

test('all 21 voices decode to their own headers: sample count = the file less 44, loops where the Stasis header says', () => {
  assert.equal(Object.keys(voices).length, 21);
  for (const [slot, v] of Object.entries(voices)) {
    assert.equal(v.length, data(`Voices/${VOICES[slot]}`).length - 44, v.name);
    assert.equal(v.data.length, v.length);
    for (let i = 0; i < v.length; i += 97) assert.ok(Math.abs(v.data[i]) <= 32124 * TUNING.sampleScale + 1e-6);
  }
  // the ones with a repeat (the others have 0 or the placeholder 2 for its length)
  const looped = Object.entries(voices).filter(([, v]) => v.repeatLength).map(([s, v]) => [s, v.name, v.repeatStart, v.repeatLength]);
  assert.deepEqual(looped, [['7', 'Hiss', 0, 7680], ['16', 'Organ', 1000, 6900], ['19', 'Raver', 500, 3108], ['21', 'Nasal_String', 300, 2924]]);
  for (const v of Object.values(voices)) if (v.repeatLength) assert.ok(v.repeatStart + v.repeatLength <= v.length, v.name);
  assert.equal(voices[1].fineTune, 0x4000); // effects: the normal fine tune
  assert.equal(voices[16].fineTune, 0x2000); // instruments: half of it
});

test('a tune written by hand is read as the format says: sections, pitch words, notes, the end of a beat and of a section', () => {
  const b = new Uint8Array(0x42 * 4 + 4 * 4 + 64);
  const dv = new DataView(b.buffer);
  b.set([0x42, 0x6f, 0x64, 0x67], 0); // "Bodg"
  b.set([1, 0, 0x80], 8); // sections 1 then 0; the byte with bit 7 ends the list
  dv.setUint32((0x42 + 0) * 4, 0x120, true);
  dv.setUint32((0x42 + 1) * 4, 0x130, true);
  // section 1: a beat of two notes (a pitch word, a note on voice 2; a pair with bit 6 ends it), then a beat that ends the section
  b.set([17, 30, 0, 2, 0, 0x41], 0x130); // inst 17 pitch 30: note on voice 2; then "0, 0x41": a note on voice 1 with no pitch word (inst 0, pitch 8), bit 6 ends the beat
  b.set([0, 0x80], 0x136); // a beat with a note on voice 0 and bit 7: the end of the section
  // section 0: one beat, the end
  b.set([20, 5, 0, 3, 0, 0xc3], 0x120); // inst 20 pitch 5 on voice 3; then a note on voice 3 again, ends beat and section
  const beats = tuneBeats(b);
  assert.deepEqual(beats, [
    [{ voice: 2, inst: 17, pitch: 30 }, { voice: 1, inst: 0, pitch: 8 }],
    [{ voice: 0, inst: 0, pitch: 8 }],
    [{ voice: 3, inst: 20, pitch: 5 }, { voice: 3, inst: 0, pitch: 8 }],
  ]);
});

test('the eight tunes: every beat ends, the instruments are slots with a voice, pitches fit six bits, the lengths are the arithmetic\'s', () => {
  const expected = { 'Resources/Music1': 2176, 'Resources/Music2': 1344, '!Ego/Music1': 2304, '!Ego/Music2': 1536, '!Psyche/Music1': 2752, '!Psyche/Music2': 2112, '!Id/Music1': 1536, '!Id/Music2': 1792 };
  for (const [path, n] of Object.entries(expected)) {
    const beats = tuneBeats(data(path));
    assert.equal(beats.length, n, path); // computed by tuneBeats from the files: a regression guard, not an outside figure
    for (const notes of beats) for (const note of notes) {
      assert.ok(note.voice >= 0 && note.voice <= 3, path);
      assert.ok(note.inst === 0 || voices[note.inst], `${path}: instrument ${note.inst}`);
      assert.ok(note.pitch >= 0 && note.pitch <= 63, path);
    }
  }
});

test('the beat: 2756 output samples at the normal tempo (8 a second), longer at the slower one the title music has', () => {
  assert.equal(beatLength(0x1000), 2756);
  assert.equal(beatLength(0x980), Math.floor((2756 * 0x1000) / 0x980)); // 4641
  assert.equal(beatLength(0x980), 4641);
});

test('the slides: pitch moves 22 units a second per unit of the slide word to its limit, amplitude by the slide in 127ths', () => {
  const plan = planEffect({ slot: 9, amp: 100, pitch: 12629, pitchSlide: { slide: -512, limit: 8533 } });
  assert.equal(pitchAt(plan, 0), 12629);
  assert.ok(Math.abs(pitchAt(plan, 0.1) - (12629 - 512 * 22 * 0.1)) < 1e-9);
  assert.equal(pitchAt(plan, 5), 8533); // the limit
  const kill = planEffect({ slot: 1, amp: 100, pitch: 0, volSlide: { slide: -1024, limit: 0 } });
  assert.equal(gainAt(kill, 0), 1);
  assert.ok(Math.abs(gainAt(kill, 0.06) - (1 - 1024 * 0.06 / 127)) < 1e-12);
  assert.equal(gainAt(kill, 0.125), 0); // 127 / 1024 = 0.124 s
  const up = planEffect({ slot: 1, amp: 100, pitch: 0, volSlide: { slide: 500, limit: 0 } });
  assert.equal(gainAt(up, 10), TUNING.volMax);
  assert.equal(ampOf(0x17c), 0x7c);
  assert.equal(ampOf(-15), TUNING.blipAmp);
});

test('an effect renders as long as the arithmetic says, the same every time, no louder than the scale allows', () => {
  const cannon = voices[5];
  const plan = planEffect({ slot: 5, amp: 100, pitch: 17920 });
  const a = renderEffect(cannon, plan), b = renderEffect(cannon, plan);
  assert.deepEqual(a, b);
  const seconds = cannon.length / (TUNING.effectBaseRate * Math.pow(2, 17920 / 4096));
  assert.ok(Math.abs(a.length / TUNING.outputRate - seconds) < 0.001, `${a.length / TUNING.outputRate} against ${seconds}`);
  assert.ok(a.every((x) => Math.abs(x) <= 0.25));
  // a looped voice stops at the lifetime the sound table gave it (frames at 50 Hz), or at the cap
  const hiss = voices[7];
  assert.equal(renderEffect(hiss, planEffect({ slot: 7, amp: 100, pitch: 8533, life: 25 })).length, Math.ceil(0.5 * TUNING.outputRate));
  assert.equal(renderEffect(hiss, planEffect({ slot: 7, amp: 100, pitch: 8533 })).length, TUNING.loopCap * TUNING.outputRate);
  // a note killed by a falling amplitude ends when it reaches zero
  const killed = renderEffect(hiss, planEffect({ slot: 7, amp: 100, pitch: 8533, life: 100, volSlide: { slide: -1024, limit: 0 } }));
  assert.ok(Math.abs(killed.length / TUNING.outputRate - 127 / 1024) < 0.001);
});

test('the music files named by BodgeMusic_Load are the data folder\'s', () => {
  assert.equal(musicPath('<PsychoResource$Path>Music1'), 'Resources/Music1');
  assert.equal(musicPath('<PsychoEgo$Path>Music2'), '!Ego/Music2');
  assert.equal(musicPath('<PsychoPsyche$Path>Music1'), '!Psyche/Music1');
  assert.equal(musicPath('<PsychoId$Path>Music2'), '!Id/Music2');
});

test('the sound calls the engine makes are all known to the model: each name has its registers counted', () => {
  assert.deepEqual(Object.keys(SWI_INPUTS).sort(), ['BodgeMusic_Load', 'BodgeMusic_Start', 'BodgeMusic_Stop', 'BodgeMusic_Volume', 'Sound_Configure', 'Sound_Control',
    'Sound_Enable', 'Sound_QBeat', 'Sound_QTempo', 'Sound_Speaker', 'Sound_Stereo', 'Stasis_Control', 'Stasis_Link', 'Stasis_PitchSlide', 'Stasis_VolSlide']);
});
