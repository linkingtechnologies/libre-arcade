// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The model of the sound the game asks for (M6): what the Stasis and BodgeMusic modules of the original do with the calls
// sound.js records, written as pure functions that make sample buffers, so they can be tested without a browser. audio.js plays
// the buffers with Web Audio.
//
// THIS IS A RECONSTRUCTION, NOT A TRANSCRIPTION. The two modules are ARM code with no source, and there is no RISC OS here to
// run them (decision: no RISC OS ROM), so nothing in this file is compared with the original's sound. What it rests on:
//   - the Voices files and the Music files, as the shipped game has them (header words: docs/m0/DATA-FORMAT-SPECIFICATION.md §7-8;
//     the Stasis module's own help text names the repeat offset and the repeat length);
//   - the original loader's slot numbers for the voices (!RunImage2: StasisLoad 1 Jump ... 26 Cymbal);
//   - the arguments the game gives each call (recorded and compared with the original's, tools/m5/flow-fixture.mjs);
//   - the synthesis the SDL port of 2006-2008 (Hugh Robinson, GPL-3.0-or-later, in reference/sdl-0.3.2) uses, which is the only
//     other implementation of these modules' behaviour: the 8-bit log-scale decoding, the pitch scales (effects: 500 Hz times 2^(pitch/4096);
//     music: 4000 Hz times 2^(pitch/12)), the slide rates, the music's beat. Where this file departs from SDL it says so.
// Every number that is a guess is in TUNING, in one place, for the owner's listening review.

export const TUNING = Object.freeze({
  outputRate: 22050, // the rate the buffers are made at (SDL's; the original's own was 10 or 21 kHz by the quality option)
  effectBaseRate: 500, // sample bytes per second at pitch 0 (SDL make_sound)
  pitchPerOctave: 4096, // a pitch word is 4096 to the octave (RISC OS sound system's; SDL's 4096.0)
  pitchSlideScale: 22, // pitch units per second per unit of the slide word (SDL: slide * 22 / 22050 per output sample)
  volSlideRef: 127, // a slide word is in amplitude units per second, where 127 is full amplitude (SDL: 0x7f + slide * t)
  volMax: 255 / 127, // a rising slide stops at twice the amplitude it began with (SDL: vscale at most 0xff)
  musicBaseRate: 4000, // sample bytes per second at music pitch 0; twelve pitches to the octave (SDL sdl_music_hook)
  beatSamples: 2756, // output samples to a beat at the tempo 0x1000 (SDL swi_sound_qtempo: 2756 * 0x1000 / tempo)
  sampleScale: 1 / (32768 * 4 * 1.3), // a log-scale byte to a sample in -1..1, as SDL's w / 4 / 1.3
  master: 2, // loudness of everything, together; SDL has none (its sums peak near 0.25): a choice for the page, owner's review
  loopCap: 6, // seconds a looped effect plays when the game gave no lifetime
  blipPitch: 16384, // the pitch of the menus' test sounds: their Sound_Control has a pitch (&20) below the game's range; unknown
  blipAmp: 100, // and an amplitude (-15, the BBC scale's loudest) the module's range for which is not known
});

// ----- the 8-bit log scale (SDL init_mulaw; DATA-FORMAT-SPECIFICATION.md §7): sign in bit 0, exponent in bits 5-7, mantissa in bits 1-4 -----
const SEGMENT = [0, 132, 396, 924, 1980, 4092, 8316, 16764];
export const MULAW = Int16Array.from({ length: 256 }, (_, i) => ((i & 1) ? -1 : 1) * (SEGMENT[i >> 5] + ((i & 0x1e) << (2 + (i >> 5)))));

// ----- the voices: slot numbers and files (the original loader, !RunImage2) -----
export const VOICES = Object.freeze({ 1: 'Jump', 2: 'Bonus', 3: 'Explo', 4: 'AtomExplo', 5: 'Cannon', 6: 'Rocket', 7: 'Hiss', 8: 'Stunned', 9: 'SmallZap',
  10: 'bigzap', 16: 'Organ', 17: 'Plink', 18: 'Plinkhard', 19: 'Raver', 20: 'Dome', 21: 'NasalStr', 22: 'BassHollow', 23: 'NasalBass',
  24: 'BassDrum', 25: 'Snare', 26: 'Cymbal' });
export const VOICE_PATHS = Object.freeze(Object.values(VOICES).map((n) => `Voices/${n}`));

// a voice file: "Sta1", a 20-byte name, then words: sample count, repeat offset, repeat length, fine tune, the offset of the data. A
// repeat length of 2 or less is no repeat (the files without one have 0 or 2)
export function decodeVoice(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (dv.getUint32(0, true) !== 0x31617453) throw new Error('not a Stasis voice file');
  const length = dv.getUint32(24, true), offset = dv.getUint32(28, true), repeat = dv.getUint32(32, true), start = dv.getUint32(40, true);
  const data = new Float32Array(length);
  for (let i = 0; i < length; i++) data[i] = MULAW[bytes[start + i]] * TUNING.sampleScale;
  const name = String.fromCharCode(...bytes.subarray(4, 24)).replace(/[\0 ]+$/, '');
  return { name, length, repeatStart: offset, repeatLength: repeat > 2 ? repeat : 0, fineTune: dv.getUint32(36, true), data };
}

// the sample at a position (in sample bytes, fractional), linear between the two it falls between; a looped voice goes round its
// repeat, a one-shot is silence after its end. null when there is no more
function sampleAt(voice, pos) {
  const { data, length, repeatStart, repeatLength } = voice;
  if (repeatLength) {
    const end = repeatStart + repeatLength;
    if (pos >= end) pos = repeatStart + ((pos - repeatStart) % repeatLength);
  } else if (pos >= length) return null;
  const i = Math.floor(pos), f = pos - i;
  const a = data[i];
  let j = i + 1;
  if (repeatLength && j >= repeatStart + repeatLength) j = repeatStart;
  const b = j < length ? data[j] : 0;
  return a + (b - a) * f;
}

// ----- effects -----
// The amplitude a Sound_Control asks for: &100 + 0..127 is the amplitude itself (makesounds, maketestsound: the game's own
// numbers); anything else is a BBC-scale value (the menus' -15) taken as the blip amplitude
export const ampOf = (r1) => ((r1 & ~0xff) === 0x100 ? r1 & 0xff : TUNING.blipAmp);

// the plan of one effect: what a Sound_Control and the slides after it ask of a channel
//   slot, amp (0..127), pitch, volSlide and pitchSlide ({ slide (signed 16 bits), limit }), life (frames at 50 Hz, or 0)
export function planEffect({ slot, amp, pitch, volSlide = { slide: 0, limit: 0 }, pitchSlide = { slide: 0, limit: 0 }, life = 0, blip = false }) {
  return { slot, amp, pitch: blip ? TUNING.blipPitch : pitch, volSlide, pitchSlide, life };
}

// the pitch at t seconds: the slide moves it, to a limit when the game gave one (a falling slide stops at its limit)
export function pitchAt(plan, t) {
  let p = plan.pitch + plan.pitchSlide.slide * TUNING.pitchSlideScale * t;
  const { slide, limit } = plan.pitchSlide;
  if (slide !== 0 && limit !== 0) p = slide < 0 ? Math.max(p, limit) : Math.min(p, limit);
  return p;
}
// the multiplier of the amplitude at t seconds
export const gainAt = (plan, t) => Math.min(Math.max(1 + plan.volSlide.slide * t / TUNING.volSlideRef, 0), TUNING.volMax);

// the effect as a mono buffer at TUNING.outputRate, at the amplitude 1 (the player scales it): the voice walked at the rate the
// pitch gives, the slides applied. A one-shot ends with its sample, a looped one at its lifetime (or loopCap), a silent one at once
export function renderEffect(voice, plan) {
  const rate = TUNING.outputRate;
  const seconds = voice.repeatLength ? (plan.life ? plan.life / 50 : TUNING.loopCap) : Infinity;
  const maxSamples = Math.ceil(Math.min(seconds, 20) * rate);
  const out = [];
  let pos = 0;
  for (let n = 0; n < maxSamples; n++) {
    const t = n / rate;
    const gain = gainAt(plan, t);
    if (gain === 0 && plan.volSlide.slide < 0) break;
    const s = sampleAt(voice, pos);
    if (s === null) break;
    out.push(s * gain);
    pos += TUNING.effectBaseRate * Math.pow(2, pitchAt(plan, t) / TUNING.pitchPerOctave) / rate;
  }
  return Float32Array.from(out);
}

// ----- music: BodgeMusic files (DATA-FORMAT-SPECIFICATION.md §8; SDL sdl_music_hook) -----
// "Bodg", the list of sections from byte 8 (a byte with bit 7 set ends it), and from word 0x42 the offsets of the sections' event
// streams. A beat is the pairs up to one whose second byte has bit 6 or 7: a pair with a first byte sets the instrument (low 5 bits)
// and the pitch (low 6 bits of the second) of the next note, one without starts that note on the voice in the second byte's low 2
// bits. Bit 7 ends the section; the tune goes round when the list does. Returns the beats of one round: each a list of notes
// { voice, inst, pitch }. audio.js plays them: a note lasts until the next one on its voice or the end of its sample (a looped
// instrument until the next note), the voices 0 and 2 on the left and 1 and 3 on the right (SDL: voice & 1)
export function tuneBeats(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (dv.getUint32(0, true) !== 0x67646f42) throw new Error('not a BodgeMusic file');
  const sections = [];
  for (let p = 8; p < bytes.length && !(bytes[p] & 0x80); p++) sections.push(bytes[p]);
  const beats = [];
  for (const s of sections) {
    let p = dv.getUint32((0x42 + s) * 4, true);
    for (let guard = 0; ; guard++) {
      if (p + 1 >= bytes.length || guard > 100000) throw new Error(`section ${s}: no end`);
      const notes = [];
      let inst = 0, pitch = 8, second;
      do {
        const first = bytes[p++];
        second = bytes[p++];
        if (first) { inst = first & 0x1f; pitch = second & 0x3f; } else { notes.push({ voice: second & 3, inst, pitch }); inst = 0; pitch = 8; }
      } while ((second & 0xc0) === 0);
      beats.push(notes);
      if (second & 0x80) break;
    }
  }
  return beats;
}

// the length of a beat in output samples at a tempo (Sound_QTempo's argument; 0x1000 is the normal one)
export const beatLength = (tempo) => Math.floor((TUNING.beatSamples * 0x1000) / tempo);

// ----- the files the calls name -----
// a BodgeMusic_Load path ("<PsychoEgo$Path>Music1") as the data folder's path
export const musicPath = (name) => name.replace('<PsychoResource$Path>', 'Resources/').replace('<PsychoEgo$Path>', '!Ego/')
  .replace('<PsychoPsyche$Path>', '!Psyche/').replace('<PsychoId$Path>', '!Id/');
