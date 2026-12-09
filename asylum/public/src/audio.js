// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The sound of the page (M6): a back end for the calls the engine records (engine/sound.js swi), in Web Audio. It plays what the
// model (engine/audio-model.js) says the Stasis and BodgeMusic modules do; like the model it is a reconstruction, labelled as
// such, and nothing here is compared with the original's sound.
//
//   - Effects: eight channels. Stasis_Link names the voice, Sound_Control starts a note, Sound_Stereo, Stasis_VolSlide and
//     Stasis_PitchSlide that follow it belong to it (makesounds always makes the five calls together), so the note starts when
//     the tick ends (flush). A VolSlide with no note starting is the slide of the note playing (wipesoundtab's kill).
//   - Music: BodgeMusic_Load names a tune for a slot, Start plays it round and round from the beginning at the normal tempo, Stop
//     ends it, Sound_QTempo changes the beat, BodgeMusic_Volume the loudness. The beats are scheduled a little ahead of the clock.
//   - Sound_Enable(1) is the sound turned off, Sound_Speaker 2 the speaker off (here: everything muted).
//   The browser lets sound start only after the person has pressed a key or clicked: resume() is for that.

import { TUNING, VOICES, decodeVoice, planEffect, renderEffect, ampOf, tuneBeats, beatLength, musicPath } from './engine/audio-model.js';

const VOICE_RATE = 8000; // the sample rate the voice buffers are declared at; their playback rate does the pitch
const AHEAD = 0.35; // seconds of music scheduled ahead
const TICK = 50; // ms between the scheduler's looks

// files: a Map from the data folder's paths to bytes (the Voices, the Music files). makeContext: how to make an AudioContext
// (the page's own, or a stand-in for the tests)
export function createAudio({ files, makeContext = () => new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(), timers = { set: (f, ms) => setInterval(f, ms), clear: (id) => clearInterval(id) } }) {
  let ctx = null, master = null, musicGain = null;
  let enabled = true, speakerOn = true;
  const voices = new Map(); // slot -> decoded voice
  const buffers = new Map(); // key -> AudioBuffer
  const channels = Array.from({ length: 9 }, () => ({ slot: 0, pending: null, node: null }));
  const music = { slots: new Map(), tunes: new Map(), vol: 127, tempo: 0x1000, wanted: null, playing: null };

  const voiceOf = (slot) => {
    if (!voices.has(slot)) {
      const f = files.get(`Voices/${VOICES[slot]}`);
      voices.set(slot, f ? decodeVoice(f) : null);
    }
    return voices.get(slot);
  };
  const level = () => (enabled && speakerOn ? TUNING.master : 0);
  const applyLevel = () => { if (master) master.gain.value = level(); };

  function resume() {
    if (!ctx) {
      try { ctx = makeContext(); } catch { ctx = null; return; }
      master = ctx.createGain();
      musicGain = ctx.createGain();
      musicGain.connect(master);
      master.connect(ctx.destination);
      applyLevel();
      musicGain.gain.value = music.vol / 128;
    }
    if (ctx.state === 'suspended') ctx.resume?.();
    if (music.wanted !== null && !music.playing) startMusic(music.wanted);
  }

  // ----- effects -----
  function startEffect(c) {
    const ch = channels[c], p = ch.pending;
    ch.pending = null;
    if (!ctx || !enabled || !p) return;
    const voice = voiceOf(ch.slot);
    if (!voice) return;
    stopChannel(ch);
    const plan = planEffect({ slot: ch.slot, amp: p.amp, pitch: p.pitch, volSlide: p.volSlide, pitchSlide: p.pitchSlide, life: p.life, blip: p.blip });
    const key = `${plan.slot}/${plan.pitch}/${plan.volSlide.slide}/${plan.pitchSlide.slide}/${plan.pitchSlide.limit}/${plan.life}`;
    let buf = buffers.get(key);
    if (!buf) {
      const data = renderEffect(voice, plan);
      if (!data.length) return;
      buf = ctx.createBuffer(1, data.length, TUNING.outputRate);
      buf.getChannelData(0).set(data);
      buffers.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = plan.amp / 127;
    const pan = ctx.createStereoPanner();
    pan.pan.value = p.pan;
    src.connect(gain);
    gain.connect(pan);
    pan.connect(master);
    src.start();
    src.onended = () => { if (ch.node?.src === src) ch.node = null; };
    ch.node = { src, gain };
  }
  function stopChannel(ch, fade = 0.01) {
    if (!ch.node) return;
    const { src, gain } = ch.node;
    ch.node = null;
    try {
      gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
      src.stop(ctx.currentTime + fade);
    } catch { /* already ended */ }
  }
  // the slide of a note already playing (wipesoundtab: -1024 on every channel at the start of a game): the gain follows it to zero
  function slidePlaying(ch, slide) {
    if (!ch.node || slide === 0) return;
    const { gain } = ch.node, now = ctx.currentTime, g0 = gain.gain.value;
    gain.gain.setValueAtTime(g0, now);
    if (slide < 0) { const t = TUNING.volSlideRef / -slide; gain.gain.linearRampToValueAtTime(0, now + t); try { ch.node.src.stop(now + t); } catch { /* ended */ } } else gain.gain.linearRampToValueAtTime(g0 * TUNING.volMax, now + (TUNING.volMax - 1) * TUNING.volSlideRef / slide);
  }

  // ----- music -----
  const tuneOf = (slot) => {
    const path = music.slots.get(slot);
    if (!path) return null;
    if (!music.tunes.has(path)) {
      const f = files.get(musicPath(path));
      music.tunes.set(path, f ? tuneBeats(f) : null);
    }
    return music.tunes.get(path);
  };
  function startMusic(slot) {
    stopMusic();
    music.wanted = slot;
    music.tempo = 0x1000;
    const beats = tuneOf(slot);
    if (!ctx || !enabled || !beats) return;
    const m = { beats, b: 0, next: ctx.currentTime + 0.05, voices: [0, 1, 2, 3].map((v) => {
      const gain = ctx.createGain(), pan = ctx.createStereoPanner();
      pan.pan.value = v & 1 ? 1 : -1;
      gain.connect(pan);
      pan.connect(musicGain);
      return { gain, pan, src: null };
    }), timer: null };
    m.timer = timers.set(() => schedule(m), TICK);
    music.playing = m;
    schedule(m);
  }
  function schedule(m) {
    while (m.next < ctx.currentTime + AHEAD) {
      const t = m.next;
      for (const n of m.beats[m.b]) {
        const v = m.voices[n.voice];
        if (v.src) { try { v.src.stop(t); } catch { /* ended */ } v.src = null; }
        const voice = n.inst ? voiceOf(n.inst) : null;
        if (!voice) continue;
        const src = ctx.createBufferSource();
        src.buffer = voiceBuffer(n.inst, voice);
        src.playbackRate.value = (TUNING.musicBaseRate * Math.pow(2, n.pitch / 12)) / VOICE_RATE;
        if (voice.repeatLength) { src.loop = true; src.loopStart = voice.repeatStart / VOICE_RATE; src.loopEnd = (voice.repeatStart + voice.repeatLength) / VOICE_RATE; }
        src.connect(v.gain);
        src.start(t);
        v.src = src;
      }
      m.next += beatLength(music.tempo) / TUNING.outputRate;
      m.b = (m.b + 1) % m.beats.length;
    }
  }
  function voiceBuffer(slot, voice) {
    const key = `v${slot}`;
    let b = buffers.get(key);
    if (!b) { b = ctx.createBuffer(1, voice.length, VOICE_RATE); b.getChannelData(0).set(voice.data); buffers.set(key, b); }
    return b;
  }
  function stopMusic() {
    const m = music.playing;
    if (!m) return;
    music.playing = null;
    timers.clear(m.timer);
    for (const v of m.voices) { if (v.src) { try { v.src.stop(); } catch { /* ended */ } } v.gain.disconnect(); v.pan.disconnect(); }
  }

  // ----- the calls (engine/sound.js: call = [flips, name, r0, r1, r2, r3]) -----
  function swi(call) {
    const [, name, r0, r1, r2] = call;
    const life = call.life ?? 0; // the lifetime the sound table gave the note, in frames: sound.js adds it to Sound_Control's call
    switch (name) {
      case 'Stasis_Link': if (r0 >= 1 && r0 <= 8) channels[r0].slot = r1; break;
      case 'Sound_Control': {
        if (r0 < 1 || r0 > 8) break;
        const blip = (r1 & ~0xff) !== 0x100 || r2 < 256; // a test sound's call (a BBC-scale amplitude or pitch), not the game's own
        channels[r0].pending = { amp: ampOf(r1), pitch: r2, volSlide: { slide: 0, limit: 0 }, pitchSlide: { slide: 0, limit: 0 }, pan: 0, life, blip };
        break;
      }
      case 'Sound_Stereo': if (channels[r0]?.pending) channels[r0].pending.pan = Math.max(-1, Math.min(1, r1 / 127)); break;
      case 'Stasis_VolSlide': {
        const ch = channels[r0];
        if (!ch) break;
        const slide = (r1 << 16) >> 16;
        if (ch.pending) ch.pending.volSlide = { slide, limit: r2 };
        else if (ctx) slidePlaying(ch, slide);
        break;
      }
      case 'Stasis_PitchSlide':
        if (channels[r0]?.pending) { channels[r0].pending.pitchSlide = { slide: (r1 << 16) >> 16, limit: r2 }; startEffect(r0); }
        break;
      case 'Sound_Enable':
        enabled = r0 !== 1;
        if (!enabled) { if (ctx) for (const ch of channels) stopChannel(ch); stopMusic(); } else if (music.wanted !== null && !music.playing && ctx) startMusic(music.wanted);
        applyLevel();
        break;
      case 'Sound_Speaker': if (r0 === 1 || r0 === 2) { speakerOn = r0 === 1; applyLevel(); } break;
      case 'Sound_QTempo': music.tempo = r0 > 0 ? r0 : 0x1000; break;
      case 'BodgeMusic_Load': music.slots.set(r0, r1); break;
      case 'BodgeMusic_Start': startMusic(r0); break;
      case 'BodgeMusic_Stop': music.wanted = null; stopMusic(); break;
      case 'BodgeMusic_Volume':
        music.vol = Math.max(0, Math.min(127, r0));
        if (musicGain) musicGain.gain.value = music.vol / 128;
        break;
      default: break; // Sound_Configure, Sound_QBeat, Stasis_Control: the machine's own sound settings, not the browser's
    }
  }
  // the end of a tick: a note whose slides did not come (the menus' test sounds) starts now
  function flush() { for (let c = 1; c <= 8; c++) if (channels[c].pending) startEffect(c); }

  // a new game: the sound system as the machine starts it
  function reset() {
    if (ctx) for (const ch of channels) stopChannel(ch);
    for (const ch of channels) { ch.slot = 0; ch.pending = null; }
    stopMusic();
    music.slots.clear(); music.wanted = null; music.tempo = 0x1000; music.vol = 127;
    enabled = true; speakerOn = true;
    if (musicGain) musicGain.gain.value = music.vol / 128;
    applyLevel();
  }

  // the page is hidden: the game stops with the browser's timers, so the sound does too; shown again, it goes on
  const suspend = () => { if (ctx && ctx.state === 'running') ctx.suspend?.(); };
  const wake = () => { if (ctx && ctx.state === 'suspended') ctx.resume?.(); };

  return { swi, flush, resume, reset, suspend, wake, speaker: () => (speakerOn ? 1 : 2), cli() {}, get running() { return !!ctx && ctx.state === 'running'; },
    get musicPlaying() { return !!music.playing; } };
}
