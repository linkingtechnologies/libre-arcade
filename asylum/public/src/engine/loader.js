// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Loading a zone into the engine's memory (specs/port-map.md, game.js row: init, getfiles, getlevelfiles, loadzone's
// file part). The shipped game loads the files with OS_File into its storearea in an order the host's loader does not
// have to follow: this loader puts the decoded files in the storearea one after the other (16-byte aligned, in the
// order of the files below), sets the pointers D2 keeps to them, and gives the variables the values init,
// setdefaults and vduread leave. What the game does with them from there (setup, findplayer, restartplayer: newgame in
// game.js) is transcribed and compared. The addresses are therefore the engine's own, not the shipped game's; every
// routine reaches the files through those pointers.
//
// files: the bytes of the shipped files as they come from data/ (loaded() undoes the "Hmr" packing).

import { loaded, fspBank } from './data.js';
import { K } from './d2.js';
import { STORE, STORELEN, VARS, SCREEN, BANK_BYTES, makeState } from './ram.js';
import { FastSpr } from './fastspr.js';
import { switchbank, switchfspbank } from './render.js';
import { newgame } from './game.js';
import { makeIO } from './io.js';
import { getzonemusic } from './sound.js';

// the default controls, INKEY numbers as OS_Byte 129 takes them, which setdefaults stores (D2:48320-48355): the BBC key
// numbers 97, 66, 79, 104 and 73 EOR &FF
export const DEFAULT_KEYS = Object.freeze({ left: 97, right: 66, up: 79, down: 104, fire: 73 });

// the files of a zone, by the name loadgame takes: the shared ones (Resources/) and the zone's own
export const FILES = Object.freeze({
  gamescreen: 'Resources/GameScreen', chatscreen: 'Resources/chatscreen', chars: 'Resources/FSPCHARS',
  bloke: 'Resources/FSPBLOKE', explo: 'Resources/FSPEXPLO',
  blocks: (zone) => `${zone}/FSPBLOCKS`, aliens: (zone) => `${zone}/FSPALIENS`, back: (zone) => `${zone}/BACKFILE`,
  brain: (zone) => `${zone}/BRAIN`,
  neuronback: (zone) => `${zone}/Neurons/BACKFILE`, cell: (zone, n) => `${zone}/Neurons/CELL${n}`,
});

// the shared files and the machine, as init and getfiles leave them (D2:2050-2210): the screens and the three sprite banks the
// game keeps for good, the tables inside the variable block, the screen banks. files: a map from the paths above to bytes.
// seed: the random seed (D2's rnseed; the shipped game never sets it, the machine's own state does, so the host chooses).
export function makeGame(files, { seed = 0x1234567 } = {}) {
  const g = makeState(FastSpr);
  const v = g.v;
  g.files = files;
  g.polls = 0; // keyboard polls since the last frame (io.js)
  g.soundLog = []; // the calls to the sound system (sound.js)
  g.cliLog = []; // the commands given to the OS
  g.vs = 0; // frames since the start
  g.lastWait = 0; // g.vs at the last Blitz_Wait
  g.io = makeIO();
  g.at = STORE;
  v.charsadr = 0;
  v.gamescreenadr = place(g, FILES.gamescreen);
  v.chatscreenadr = place(g, FILES.chatscreen);
  v.charsadr = bank(g, FILES.chars, 'FSPCHARS');
  v.blokeadr = bank(g, FILES.bloke, 'FSPBLOKE');
  v.exploadr = bank(g, FILES.explo, 'FSPEXPLO');
  g.zoneAt = g.at;
  // init (D2:2125-2150) and vduread: the tables inside the variable block, mode 13 and its two banks
  v.colchadr = VARS + K.colchofs;
  v.bulcolchtab = VARS + K.bulcolchofs;
  v.textadr = VARS + K.texttabofs;
  v.screenstart = SCREEN;
  v.modesize = BANK_BYTES;
  v.hbytes = 320;
  v.screenuse = SCREEN;
  v.bank = 1;
  switchbank(g); switchfspbank(g);
  switchbank(g); switchfspbank(g);
  v.rnseed = seed;
  return g;
}

function bytesOf(g, path) {
  const b = g.files.get(path);
  if (!b) throw new Error(`missing file ${path}`);
  return loaded(b);
}
// a file into the storearea after the last one (16-byte aligned), extra bytes of room after it
function place(g, path, extra = 0) {
  const bytes = bytesOf(g, path);
  const a = g.at;
  g.ram.u8.set(bytes, a);
  g.at = (a + bytes.length + extra + 15) & ~15;
  if (g.at > STORE + STORELEN) throw new Error('the zone does not fit in the storearea');
  return a;
}
function bank(g, path, name) {
  const bytes = bytesOf(g, path);
  const a = place(g, path);
  g.banks.set(a, fspBank(bytes, name));
  return a;
}

// getlevelfiles (D2:53855-54190): the files of the zone mental zone mentalzone names, placed after the shared ones; the music
// is the audio's (M6). The folder names are the shipped ones.
export const ZONES = Object.freeze({ 1: '!Ego', 2: '!Psyche', 3: '!Id' });
export function getlevelfiles(g, zone = ZONES[g.v.mentalzone] ?? ZONES[1]) {
  const v = g.v;
  g.at = g.zoneAt;
  g.zone = zone;
  v.currentzone = 0;
  v.blockadr = bank(g, FILES.blocks(zone), 'FSPBLOCKS');
  v.alspradr = bank(g, FILES.aliens(zone), 'FSPALIENS');
  v.backadr = place(g, FILES.back(zone), 4 * 1536); // room for backprep's turned copies
  v.brainadr = v.boardadr = place(g, FILES.brain(zone));
  getzonemusic(g); // the zone's two tunes (the audio's)
  g.neuronAt = g.at; // where a neuron's board goes (getneuronfiles)
  g.at = (g.at + NEURON_ROOM + 15) & ~15;
  if (g.at > STORE + STORELEN) throw new Error('the zone does not fit in the storearea');
}
const NEURON_ROOM = 0x4000; // the largest neuron board is 9,249 bytes

// retrievebackdrop (D2:54200-54265): the zone's own backdrop again, over the neuron's
export function retrievebackdrop(g) {
  g.ram.u8.set(bytesOf(g, FILES.back(g.zone)), g.v.backadr);
}

// getneuronfiles (D2:54275-54490): the neuron's backdrop over the zone's, and the board of the cell the player is in (the
// last one that exists if plzone is past them). Returns V when there are none (noneuronshere)
export function getneuronfiles(g) {
  const v = g.v;
  g.ram.u8.set(bytesOf(g, FILES.neuronback(g.zone)), v.backadr);
  v.neuronadr = v.boardadr = g.neuronAt;
  for (;;) {
    if (g.files.has(FILES.cell(g.zone, v.plzone))) break;
    v.plzone = v.plzone - 1;
    v.currentzone = v.plzone;
    if (v.plzone === 0) return true;
  }
  g.ram.u8.set(bytesOf(g, FILES.cell(g.zone, v.plzone)), g.neuronAt);
  return false;
}

// a new game in zone (a folder name such as '!Ego') from the files, with the options the shipped defaults give: returns the
// state, ready for frame(g)
export function loadgame(files, zone, { seed = 0x1234567 } = {}) {
  const g = makeGame(files, { seed });
  const v = g.v;
  getlevelfiles(g, zone);
  // setdefaults (D2:48175-48310): the controls and sound levels; checkifarm3 and the options are not the engine's
  v.leftkey = DEFAULT_KEYS.left ^ 0xff; v.rightkey = DEFAULT_KEYS.right ^ 0xff;
  v.upkey = DEFAULT_KEYS.up ^ 0xff; v.downkey = DEFAULT_KEYS.down ^ 0xff; v.firekey = DEFAULT_KEYS.fire ^ 0xff;
  v.joyno = 0;
  v.mentalzone = 1;
  v.soundtype = 2;
  v.soundvol = 0x7f;
  v.musicvol = 0x7f;
  v.explospeed = 2;
  newgame(g);
  v.currentzone = v.plzone;
  return g;
}
