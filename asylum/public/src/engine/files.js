// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The game's small files (specs/port-map.md, files.js row): the configuration, the Id permit and the high scores. D2 keeps
// them as files (Resources.Config, Resources.Idpermit, the four score files); here they are entries of g.store, which the
// host backs with localStorage (store.js) or, in tests, a Map: get(name) gives the bytes or null, set(name, bytes) keeps
// them. The file loading of D2 (getfiles, getvitalfiles, loadhammered, the error screens) is the host's: fetch gives the
// engine its files (loader.js).
//
// The formats are the original's, so a Config or HighScores file from the shipped game is readable and the reverse.

import { A, VARS } from './ram.js';
import { K } from './d2.js';

// the controls and options D2 saves (savestart to saveend, D2:1340-1410): thirteen bytes from leftkey
export const SAVE_START = 44, SAVE_END = 57;
// the high scores: five entries of thirteen bytes (eight digits, a space, three letters, a newline), then a check byte
export const SCORE_ENTRY = 13, SCORE_ENTRIES = 5, SCORE_BYTES = SCORE_ENTRY * SCORE_ENTRIES + 1;

// OS_CRC as the game uses it: 16 bits, least significant bit first, polynomial &A001, start value 0
export function crc(bytes) {
  let c = 0;
  for (const b of bytes) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c & 1) ? (c >>> 1) ^ 0xa001 : c >>> 1;
  }
  return c & 0xffff;
}

export const ID_PERMIT_TEXT = 'You are now permitted to play the ID!!!\r';

// checkifextend (D2:52550-52605): the extended level is there if PsychoExtend$Path is set. The shipped files here have no
// extended level (it is the 2.02 release's, not cleared for this collection), so it never is.
export function checkifextend() { return false; }

// loadconfig (D2:52725-52845). With no Config file it returns at once, and the Id permit is not looked for (the shipped
// code, D2:52751; d2-shipped-patch.json); with one, the thirteen bytes are read over the controls and options, then the permit
export function loadconfig(g) {
  const f = g.store.get('config');
  if (!f) return;
  const n = Math.min(f.length, SAVE_END - SAVE_START);
  g.ram.u8.set(f.subarray(0, n), A.leftkey);
  g.v.idpermit = g.store.get('idpermit') ? 1 : 0;
}

// saveconfig (D2:52850-53050)
export function saveconfig(g) {
  g.store.set('config', g.ram.u8.slice(VARS + SAVE_START, VARS + SAVE_END));
}

// permitid (D2:52615-52670): the Id is open from now on
export function permitid(g) {
  g.v.idpermit = 1;
  g.store.set('idpermit', Uint8Array.from(ID_PERMIT_TEXT, (c) => c.charCodeAt(0)));
}

// the score file of the mental zone (D2:54910-54960): 1 Ego, 2 Psyche, 3 Id, 4 the extended level; anything else Ego
const scoreName = (z) => (z === 2 ? 'scores-psyche' : z === 3 ? 'scores-id' : z === 4 ? 'scores-extended' : 'scores-ego');

// the five default entries (D2:55315-55320)
const DEFAULT_ENTRY = Uint8Array.from('00000000 PSY\n', (c) => c.charCodeAt(0));

// loadscores (D2:55105-55310): the zone's file into highscorearea; a missing file, or one whose check byte (the low byte of
// the CRC of the 65 bytes) is wrong, gives the defaults
export function loadscores(g) {
  const at = VARS + K.highscorearea;
  const f = g.store.get(scoreName(g.v.mentalzone));
  if (f && f.length >= SCORE_BYTES) {
    g.ram.u8.set(f.subarray(0, SCORE_BYTES), at);
    if ((crc(f.subarray(0, SCORE_ENTRY * SCORE_ENTRIES)) & 0xff) === f[SCORE_ENTRY * SCORE_ENTRIES]) return;
  }
  for (let i = 0; i < SCORE_ENTRIES; i++) g.ram.u8.set(DEFAULT_ENTRY, at + i * SCORE_ENTRY);
}

// savescores (D2:54985-55095)
export function savescores(g) {
  const at = VARS + K.highscorearea, u = g.ram.u8;
  u[at + SCORE_ENTRY * SCORE_ENTRIES] = crc(u.subarray(at, at + SCORE_ENTRY * SCORE_ENTRIES)) & 0xff;
  g.store.set(scoreName(g.v.mentalzone), u.slice(at, at + SCORE_BYTES));
}

// a store in memory, for tests and for a host without localStorage
export function memoryStore() {
  const m = new Map();
  return { get: (n) => m.get(n) ?? null, set: (n, b) => { m.set(n, Uint8Array.from(b)); }, map: m };
}
