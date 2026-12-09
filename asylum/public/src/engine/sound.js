// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The sound requests of D2 (specs/port-map.md, sound.js row) used so far: bidforsound, bidforsoundforce. They only
// write the sound table (soundtabofs, eight channels of soundentlen bytes); makesounds (M6) plays it. D2:nnnnn are D2
// line numbers; the register file convention is board.js's.
//
// R0 channel, R1 sample, R2 volume, R3 pitch, R4 volume slide, R5 pitch slide, R6 lifetime (frames), R7 stereo.

import { K } from './d2.js';
import { VARS } from './ram.js';

const SOUNDTAB = VARS + K.soundtabofs;

// soundclaim (D2:4250-4340): the channel at R10 takes the sound. Changes R0, R2, R3, R6, R7.
function soundclaim(g, s10) {
  const r = g.r, m = g.ram;
  m.strb(r[10] + K.soundtabsample, r[1]);
  r[2] = r[2] & 0x7f;
  m.strb(r[10] + K.soundtabvol, r[2]);
  m.strb(r[10] + K.soundtabpitchlsb, r[3]);
  r[3] = r[3] >>> 8;
  m.strb(r[10] + K.soundtabpitchmsb, r[3]);
  m.str(r[10] + K.soundtabvolslide, r[4]);
  m.str(r[10] + K.soundtabpitchslide, r[5]);
  r[6] = r[6] | (1 << 7);
  m.strb(r[10] + K.soundtabctr, r[6]);
  if (r[7] > 127) r[7] = 127;
  if (r[7] < -127) r[7] = ~126;
  m.strb(r[10] + K.soundtabstereo, r[7]);
  r[10] = s10;
}

// bidforsoundforce (D2:3920-3950): the channel takes the sound whatever it is playing
export function bidforsoundforce(g) {
  const r = g.r, s10 = r[10];
  r[10] = SOUNDTAB;
  r[0] = r[0] & 7;
  r[10] = r[10] + (r[0] << K.soundtabshift);
  soundclaim(g, s10);
}

// bidforsound (D2:3965-4240): the channel takes the sound if it is free or playing something quieter. With sound type
// 3, explosions look for a channel among five from channel 3 + 3 (D2 adds the sound type, which is 3, to the address
// of channel 3 again, D2:4060), so channels 6 and 7 and three entries past the eight of the table (unused bytes
// before the text table) (literal).
export function bidforsound(g) {
  const r = g.r, m = g.ram, s10 = r[10];
  r[10] = SOUNDTAB;
  r[0] = r[0] & 7;
  const explo = r[0] === K.Explochannel;
  r[10] = r[10] + (r[0] << K.soundtabshift);
  r[0] = g.v.soundtype;
  if (explo && r[0] === 3) { // bidforexplo
    r[10] = r[10] + (r[0] << K.soundtabshift);
    for (let k = 0; k < 5; k++) {
      if (k > 0) r[10] = r[10] + K.soundentlen;
      r[0] = m.ldrb(r[10] + K.soundtabctr);
      if (r[0] === 0) return soundclaim(g, s10);
      r[0] = m.ldrb(r[10] + K.soundtabvol);
      if (r[0] < r[2]) return soundclaim(g, s10);
    }
    r[10] = s10;
    return;
  }
  r[0] = m.ldrb(r[10] + K.soundtabctr);
  if (r[0] === 0) return soundclaim(g, s10);
  r[0] = m.ldrb(r[10] + K.soundtabvol);
  if (r[0] < r[2]) return soundclaim(g, s10);
  r[10] = s10;
}

// the sound of something at (R1, R2) as heard from the player: volume from the distance, stereo from the side. Shared
// by makebul and explocreate (D2:6685-6740, 11920-11975), which write it out each. Sets R1 (the volume, or less than 80
// when too far to be heard), R2, R7; returns whether it is loud enough.
export function distancevolume(g) {
  const r = g.r, v = g.v;
  r[0] = v.xpos;
  r[1] = r[1] - r[0];
  r[7] = r[1] >> 9;
  if (r[1] < 0) r[1] = ~r[1];
  r[0] = v.ypos;
  r[2] = r[2] - r[0];
  if (r[2] < 0) r[2] = ~r[2];
  r[1] = r[1] + r[2];
  r[1] = r[1] >> 12;
  r[1] = 0x7f - r[1];
  return r[1] >= 80;
}

// ----- the calls to the sound system -----
// What D2 asks of the machine's sound system: the Stasis module (effects on eight channels), the BodgeMusic module (the music),
// and RISC OS's Sound_* calls. The engine does not make sound itself: each call is recorded, in the form the M2b oracle records
// the original's, as [flips, name, r0, r1, r2, r3] in g.soundLog, and given to g.audio (audio.js, when a page has one). The
// registers of a call are the ones the call reads; a BodgeMusic_Load has the file name where its R1 is.
// tools/m6/sound-fixture.mjs compares this log with the original's, call for call.
export const SWI_INPUTS = Object.freeze({
  Sound_Enable: 1, Sound_Configure: 4, Sound_Stereo: 2, Sound_Speaker: 1, Sound_Control: 4, Sound_QTempo: 1, Sound_QBeat: 1,
  Stasis_Link: 2, Stasis_Control: 2, Stasis_VolSlide: 3, Stasis_PitchSlide: 3,
  BodgeMusic_Load: 2, BodgeMusic_Start: 2, BodgeMusic_Stop: 0, BodgeMusic_Volume: 1,
});
export function swi(g, name, r0 = 0, r1 = 0, r2 = 0, r3 = 0, life = 0) {
  const call = [g.flips, name, r0 | 0, typeof r1 === 'string' ? r1 : r1 | 0, r2 | 0, r3 | 0];
  if (life) call.life = life; // not part of the call: the frames the sound table gave the note, for the sound back end
  (g.soundLog ??= []).push(call);
  g.audio?.swi(call);
  return call;
}
const swiR = (g, name, life = 0) => swi(g, name, g.r[0], g.r[1], g.r[2], g.r[3], life);

// the machine's version as OS_Byte 129 answers it (RISC OS 3.1x, as the oracle's machine does); soundupdate tests it for a RISC OS 2 bug
export const OS_VERSION = 0xa5;

// makesounds (D2:3565-3910): the claims bidforsound has put in the sound table (eight channels) are made, once each: the
// sample is linked, the volume and pitch set, the stereo position, the two slides; then each channel's lifetime runs down by the
// frame increment. A channel whose volume (soundvol allowing) is not above zero is not played, and its claim is not made
export function makesounds(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[11] = SOUNDTAB;
  r[6] = 8;
  do {
    r[8] = m.ldrb(r[11] + K.soundtabvol);
    if (r[8] !== 0) {
      r[0] = m.ldrb(r[11] + K.soundtabctr);
      if ((r[0] & 0x80) !== 0) { // not made yet
        const life = r[0] & 0x7f;
        r[0] = r[0] & ~0x80;
        m.strb(r[11] + K.soundtabctr, r[0]);
        r[1] = m.ldrb(r[11] + K.soundtabsample);
        r[0] = 9 - r[6];
        swiR(g, 'Stasis_Link');
        r[0] = m.ldrb(r[11] + K.soundtabpitchmsb);
        r[1] = m.ldrb(r[11] + K.soundtabpitchlsb);
        r[2] = r[1] + (r[0] << 8);
        r[0] = 9 - r[6];
        r[1] = v.soundvol;
        r[1] = r[1] - 0x7f;
        r[1] = r[1] + r[8];
        if (r[1] >= 0) {
          r[1] = r[1] + 0x100;
          r[3] = 0;
          swiR(g, 'Sound_Control', life);
          r[1] = (m.ldrb(r[11] + K.soundtabstereo) << 24) >> 24;
          swiR(g, 'Sound_Stereo');
          slide(g, K.soundtabvolslide, 'Stasis_VolSlide');
          slide(g, K.soundtabpitchslide, 'Stasis_PitchSlide');
        }
      }
      r[0] = m.ldrb(r[11] + K.soundtabctr);
      r[1] = v.frameinc;
      r[0] = r[0] - r[1];
      if (r[0] < 0) r[0] = 0;
      m.strb(r[11] + K.soundtabctr, r[0]);
    }
    r[11] = r[11] + K.soundentlen;
    r[6] = r[6] - 1;
  } while (r[6] > 0);
}
// the slide words (D2:3720-3855): the low half, signed, in R1; the high half in R2; zero if the word is
function slide(g, at, name) {
  const r = g.r;
  r[0] = g.ram.ldr(r[11] + at);
  r[1] = 0;
  r[2] = 0;
  if (r[0] !== 0) {
    r[1] = r[0] & 0xffff;
    r[2] = r[0] >>> 16;
    if ((r[1] & 0x8000) !== 0) r[1] = r[1] | 0xffff0000;
  }
  r[0] = 9 - r[6];
  swiR(g, name);
}

// soundupdate (D2:48365-48650): the sound system is set to the options: Sound_Enable, the channel count and the sample rate
// (Sound_Configure), the StasisTune command, the beat and the tempo, the music volume, the Stasis quality. With no sound
// (soundtype 0) the system is only disabled (soundkill)
export function soundupdate(g) {
  const r = g.r, v = g.v;
  r[5] = v.soundtype;
  r[6] = v.soundquality;
  if (r[5] === 0) { r[0] = 1; swiR(g, 'Sound_Enable'); return; }
  r[0] = 2;
  swiR(g, 'Sound_Enable');
  r[0] = 129; r[1] = OS_VERSION; r[2] = 0; // OS_Byte 129,0,&FF: the machine's version
  r[8] = r[1];
  r[0] = 8;
  if (r[5] === 1) r[0] = 4;
  r[1] = 208;
  r[2] = 96;
  if ((r[6] & 1) !== 0) r[2] = 48;
  if (r[8] < 0xa3) r[2] = 0; // RISC OS 2 bug
  r[3] = 0;
  r[4] = 0;
  swiR(g, 'Sound_Configure');
  const tune = (r[6] & 1) !== 0 || r[8] < 0xa3 ? 'StasisTune &4000' : 'StasisTune &8000'; // OS_CLI: the sample rate of the Stasis module
  (g.cliLog ??= []).push(tune);
  g.audio?.cli?.(tune);
  r[0] = (v.soundquality & 1) !== 0 ? 12 : 6;
  swiR(g, 'Sound_QBeat');
  r[0] = 0x1000;
  swiR(g, 'Sound_QTempo');
  r[0] = v.musicvol;
  swiR(g, 'BodgeMusic_Volume');
  r[0] = v.soundquality >>> 1;
  r[1] = 1;
  swiR(g, 'Stasis_Control');
}

// maketestsound (D2:51000-51065): the sound the volume screens play on a change; R1 is the volume just set
export function maketestsound(g) {
  const r = g.r, s1 = r[1];
  r[0] = 1;
  r[1] = 1;
  swiR(g, 'Stasis_Link');
  r[0] = 1;
  r[1] = s1 | 0x100;
  r[2] = 0x20;
  r[3] = 0xfe;
  swiR(g, 'Sound_Control');
  r[0] = g.v.musicvol;
  swiR(g, 'BodgeMusic_Volume');
}
// the test sound of the Tune Sound screen after a change (D2:50030-50075: tunesoundloop, after soundupdate)
export function tunesoundtest(g) {
  const r = g.r;
  r[0] = 1;
  r[1] = 1;
  swiR(g, 'Stasis_Link');
  r[0] = 1;
  r[1] = ~14;
  r[2] = 0x20;
  r[3] = 0xfe;
  swiR(g, 'Sound_Control');
}
// the sound of a letter chosen in the high-score name (D2:57860-57915)
export function lettersound(g) {
  const r = g.r;
  r[0] = 1;
  r[1] = 18;
  swiR(g, 'Stasis_Link');
  r[0] = 1;
  r[1] = 0;
  r[2] = 0;
  swiR(g, 'Stasis_VolSlide');
  r[0] = 1;
  r[1] = 0x17c;
  r[2] = 140;
  r[3] = 0;
  swiR(g, 'Sound_Control');
}

// the speaker (Sound_Speaker, D2:50750-50990): 1 on, 2 off. The state is the sound back end's, on when there is none; the
// original's own call answers with R0 unchanged, as the oracle's does, so a run without a back end asks for a 0 and sees 16
export function speakerRead(g) {
  g.r[0] = 0;
  swiR(g, 'Sound_Speaker');
  g.r[0] = g.audio?.speaker?.() ?? 0;
  return g.r[0];
}
export function speakerSet(g, n) {
  g.r[0] = n;
  swiR(g, 'Sound_Speaker');
}

// the music: BodgeMusic_Start(tune, 0) and the volume (D2:2650-2670, 2330-2375, 53650-53710)
export const MUSIC_PATHS = Object.freeze({ main: '<PsychoResource$Path>Music1', death: '<PsychoResource$Path>Music2',
  1: ['<PsychoEgo$Path>Music1', '<PsychoEgo$Path>Music2'], 2: ['<PsychoPsyche$Path>Music1', '<PsychoPsyche$Path>Music2'], 3: ['<PsychoId$Path>Music1', '<PsychoId$Path>Music2'] });
export function getmusicfiles(g) {
  const r = g.r;
  r[0] = 1; r[1] = MUSIC_PATHS.main; swi(g, 'BodgeMusic_Load', 1, MUSIC_PATHS.main);
  r[0] = 2; r[1] = MUSIC_PATHS.death; swi(g, 'BodgeMusic_Load', 2, MUSIC_PATHS.death);
  r[0] = 1; r[1] = 0;
  swi(g, 'BodgeMusic_Start', 1, 0);
}
// the zone's two tunes (D2:54095-54170, the end of getlevelfiles' loading): slots 0 and 1
export function getzonemusic(g) {
  const z = MUSIC_PATHS[g.v.mentalzone === 2 ? 2 : g.v.mentalzone === 3 ? 3 : 1];
  swi(g, 'BodgeMusic_Load', 0, z[0]);
  swi(g, 'BodgeMusic_Load', 1, z[1]);
}
export const musicstop = (g) => swi(g, 'BodgeMusic_Stop');
// the music of a game, at each start of the screen (D2:2625-2670): tune 0 in the zone's first part, 1 in a neuron's
export function gamemusic(g) {
  const r = g.r;
  r[0] = 0; r[1] = 0;
  if (g.v.plzone !== 0) r[0] = 1;
  if (g.v.soundtype === 2) swi(g, 'BodgeMusic_Start', r[0], 0);
  r[0] = g.v.musicvol;
  swi(g, 'BodgeMusic_Volume', r[0]);
}
// after a game, back at the title (D2:2325-2375): the second resource tune with the tempo the title music is played at
export function titlemusic(g) {
  const r = g.r;
  if (g.v.soundtype === 2) swi(g, 'BodgeMusic_Start', 2, 0);
  r[0] = 0x980;
  swi(g, 'Sound_QTempo', 0x980);
  r[0] = g.v.musicvol;
  swi(g, 'BodgeMusic_Volume', r[0]);
}
