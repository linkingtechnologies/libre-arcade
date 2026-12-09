// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Game flow (specs/port-map.md, game.js row): restartplayer, the start of a game, the frame, the main loop (game), the change of
// zone (loadzone) and the whole run from start-up to the exit (run). D2:nnnnn are D2 line numbers; the register file
// convention is board.js's.

import { K } from './d2.js';
import { screenwakeup, wakeupal } from './wakeup.js';
import { message, startmessage, texthandler } from './text.js';
import { A, VARS, codeAt } from './ram.js';
import { prepstrength, setfullclip, backprep } from './render.js';
import { backtranslate } from './board.js';
import { fuelairproc } from './explosions.js';
import { moval, saveal, restoreal } from './objects.js';
import { project } from './projectiles.js';
import { bullets, alfire } from './bullets.js';
import { getarms, plmove, playerplot, seeifdead } from './player.js';
import { bonuscheck, bonusplot } from './bonus.js';
import { cheatread, zonecheatread } from './input.js';
import { mazeplot, showgamescreen, switchbank, switchfspbank } from './render.js';
import { scoreadd, showstrength, scorewipe, showscore } from './hud.js';
import { wait } from './io.js';
import { options, prelude, showhighscore, escapehandler, setdefaults } from './menus.js';
import { loadconfig, permitid } from './files.js';
import { makesounds, swi, getmusicfiles, gamemusic, titlemusic, musicstop } from './sound.js';
import { getlevelfiles, getneuronfiles, retrievebackdrop } from './loader.js';

// restartplayer (D2:47265-47485): the player back at the start position (initplx, initply), the aliens round it woken;
// with every neuron of the zone shut down, the zone (or, from the third, the game) is complete
export function restartplayer(g) {
  const r = g.r, v = g.v;
  r[0] = v.initplx;
  v.xpos = r[0];
  r[0] = v.initply;
  v.ypos = r[0];
  screenwakeup(g);
  r[0] = 33;
  v.telepctr = r[0];
  r[0] = 28;
  v.bonusreplot = r[0];
  r[0] = 0;
  v.pladr1 = r[0];
  v.windctr = r[0];
  v.bonustimer = r[0];
  v.rocketblamctr = r[0];
  v.shutdownctr = r[0];
  r[0] = v.neuronctr;
  if (r[0] < K.neuronstoget) return;
  // completedzone
  r[0] = codeAt('completemes');
  message(g);
  message(g);
  r[1] = v.mentalzone;
  if (r[1] === 3) r[0] = codeAt('completedgamemes');
  message(g);
  r[0] = 0;
  v.lives = r[0];
  r[0] = 1;
  v.snuffctr = r[0];
}

// ----- the start of a game (D2 game, setup and what they call) -----
// Everything here that touches only the game's own memory is transcribed and compared with the shipped GameCode at the
// moment the game calls it (tools/m3/setup-parity.mjs). What the GameCode does through the OS (the sound claims, the
// music, the file loading) is not part of the engine: the sound table is wiped, Stasis_VolSlide is left to M6.

// wipetexttab (D2:58595-58635): no messages
export function wipetexttab(g) {
  const r = g.r, m = g.ram;
  r[10] = g.v.textadr;
  r[3] = K.textno * K.textlen;
  r[0] = 0;
  do { m.str(r[10], r[0]); r[10] = r[10] + 4; r[3] = r[3] - 4; } while (r[3] > 0);
}

// wipesoundtab (D2:58480-58535): the sound table cleared, the base pitch set (the volume slides are the OS's, M6)
export function wipesoundtab(g) {
  const r = g.r, m = g.ram;
  r[0] = 0x55;
  r[0] = r[0] + 0x2100;
  g.v.fullpitch = r[0];
  r[10] = VARS + K.soundtabofs;
  r[0] = 0;
  r[3] = K.soundentlen * 8;
  do { m.str(r[10], r[0]); r[10] = r[10] + 4; r[3] = r[3] - 4; } while (r[3] > 0);
  r[0] = 7; r[1] = 0xfc00; r[2] = 0; // the channels' volume slides, from 7 down to 0 (soundkillloop)
  do { swi(g, 'Stasis_VolSlide', r[0], r[1], r[2]); r[0] = r[0] - 1; } while (r[0] >= 0);
}

// initprojtab (D2:58655-58710): the projectile table: its address, the count, empty entries
export function initprojtab(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[10] = VARS + K.projofs;
  v.projadr = r[10];
  r[9] = K.projno;
  m.str(r[10], r[9]);
  r[10] = r[10] + 4;
  r[0] = 0;
  v.projctr = r[0];
  do { m.str(r[10], r[0]); r[10] = r[10] + K.projentlen; r[9] = r[9] - 1; } while (r[9] > 0);
}

// initbultab (D2:58720-58775): the same for bullets, with projno as the count, not bulno (D2:58735, literal)
export function initbultab(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[10] = VARS + K.bulofs;
  v.buladr = r[10];
  r[9] = K.projno;
  m.str(r[10], r[9]);
  r[10] = r[10] + 4;
  r[0] = 0;
  v.bulctr = r[0];
  do { m.str(r[10], r[0]); r[10] = r[10] + K.bulentlen; r[9] = r[9] - 1; } while (r[9] > 0);
}

// initweapon (D2:58790-58850): no shot yet; speed, rate and charges for the weapon in plweapontype
export function initweapon(g) {
  const r = g.r, v = g.v;
  r[0] = 0;
  v.firelastframe = r[0];
  r[2] = v.plweapontype;
  const ge = r[2] >= K.rockbase;
  r[0] = ge ? 2 : 8;
  v.plweaponspeed = r[0];
  r[0] = ge ? 12 : 4;
  v.firerate = r[0];
  r[0] = 5;
  v.rocketblamctr = r[0];
}

// prepfueltab (D2:58875-58935)
export function prepfueltab(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = 0;
  r[1] = VARS + K.fueltabofs;
  v.fueltabread = r[1];
  m.str(r[1], r[0]);
  r[1] = r[1] + K.fueltablim;
  r[1] = r[1] + 4;
  v.fueltabwrite = r[1];
  m.str(r[1], r[0]);
  r[0] = 0;
  v.fueltabctr = r[0];
  v.fuelairlastframe = r[0];
}

// scorezero (D2:58945-58995): score 0, two lives, no neurons
export function scorezero(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = 0;
  v.plscoreadd = r[0];
  r[1] = A.plscore;
  m.str(r[1], r[0]);
  m.str(r[1] + 4, r[0]);
  r[0] = 2;
  v.lives = r[0];
  r[0] = 0;
  v.neuronctr = r[0];
}

// wipealtab (D2:59005-59060): the object table: its address, alno, empty entries (alno + 1 of them, BGE). It has no
// return: it runs on into boardreg (literal)
export function wipealtab(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[10] = VARS + K.alofs;
  v.aladr = r[10];
  r[9] = K.alno;
  m.str(r[10], r[9]);
  r[10] = r[10] + 4;
  r[0] = 0;
  v.alctr = r[0];
  r[0] = 0;
  do { m.str(r[10], r[0]); r[10] = r[10] + K.alentlen; r[9] = r[9] - 1; } while (r[9] >= 0);
  boardreg(g);
}

// boardreg (D2:59070-59150): the board's size and limits from its header
export function boardreg(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[11] = v.boardadr;
  r[1] = m.ldr(r[11] + 4);
  v.boardwidth = r[1];
  r[1] = r[1] << 12;
  v.xposmax = r[1];
  r[2] = m.ldr(r[11] + 8);
  r[2] = r[2] << 12;
  v.yposmax = r[2];
  r[0] = r[11] + K.boardhdrlen;
  v.boardlowlim = r[0];
  r[1] = m.ldr(r[11] + 4);
  r[2] = m.ldr(r[11] + 8);
  r[1] = Math.imul(r[2], r[1]);
  r[0] = r[0] + r[1];
  v.boardhighlim = r[0];
}

// initrockettab (D2:59845-59870), addtabinit (D2:59780-59790), getstrengthtab (D2:59690-59700)
export function initrockettab(g) {
  const r = g.r, v = g.v;
  r[0] = 0;
  v.rocketctr = r[0];
  v.rocketflag = r[0];
  r[0] = codeAt('rockettab');
  v.rockettabadr = r[0];
}
export function addtabinit(g) { g.r[0] = codeAt('addtab'); g.v.addtabadr = g.r[0]; }
export function getstrengthtab(g) { g.r[0] = codeAt('strengthcol'); g.v.strengthcoltab = g.r[0]; }

// getvars (D2:59500-59545): the player's starting block (xpos, ypos, then six zero words: initplx, initply, hvec, vvec,
// pladr1, pladr2) and the strength colours
export function getvars(g) {
  const r = g.r, m = g.ram;
  getstrengthtab(g);
  r[0] = codeAt('initvars');
  r[1] = A.xpos;
  r[2] = 8;
  const s3 = r[3];
  r[2] = r[2] - 1;
  do { r[3] = m.ldr(r[0]); r[0] = r[0] + 4; m.str(r[1], r[3]); r[1] = r[1] + 4; r[2] = r[2] - 1; } while (r[2] >= 0); // shiftblock
  r[3] = s3;
  r[0] = 0;
  g.v.plface = r[0];
}

// setup (D2:58365-58470): a new game's tables and numbers (the board and backdrop come from the loaded zone)
export function setup(g) {
  const r = g.r, v = g.v;
  r[0] = 0;
  v.framectr = r[0];
  r[0] = K.firstzone;
  v.plzone = r[0];
  wipesoundtab(g);
  initweapon(g);
  initprojtab(g);
  initbultab(g);
  setfullclip(g);
  initrockettab(g);
  addtabinit(g);
  getvars(g);
  prepstrength(g);
  scorezero(g);
  backprep(g);
  boardreg(g);
  wipealtab(g);
  prepfueltab(g);
}

// switchcolch (D2:3275-3365): the collision tables swap: this frame's becomes the last, the other one starts
export function switchcolch(g) {
  const r = g.r, v = g.v;
  r[0] = v.colchtab;
  v.oldcolchtab = r[0];
  r[0] = v.colchptr;
  v.oldcolchptr = r[0];
  r[0] = v.colchadr;
  r[2] = v.colchplace;
  const eq = r[2] === 1;
  r[2] = eq ? 0 : 1;
  v.colchplace = r[2];
  if (!eq) { r[0] = r[0] + K.colchlim; r[0] = r[0] + 16; } // for safety
  v.colchtab = r[0];
  v.colchptr = r[0];
  r[0] = v.bulcolchtab; // reset bullet checking table
  v.bulcolchptr = r[0];
}

// findplayer (D2:47495-47625): the board's start marker (tile 255, the last one if several) is cleared and the player
// starts one tile above it (64, 64 pixels if there is none)
export function findplayer(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = 0;
  v.bonusctr = r[0];
  r[11] = v.boardadr;
  r[1] = m.ldr(r[11] + 4);
  r[2] = m.ldr(r[11] + 8);
  r[11] = r[11] + K.boardhdrlen - 1;
  r[3] = Math.imul(r[1], r[2]);
  r[1] = 0;
  r[5] = 0;
  do { // loop60
    r[0] = m.ldrb(r[11] + r[3]);
    if (r[0] === K.markerno) { m.strb(r[11] + r[3], r[1]); r[5] = r[11] + r[3]; }
    r[3] = r[3] - 1;
  } while (r[3] > 0);
  r[0] = r[5];
  if (r[5] === 0) { r[0] = 64 << 8; r[1] = 64 << 8; } else backtranslate(g);
  r[1] = r[1] - (1 << 8);
  v.initplx = r[0];
  v.initply = r[1];
}

// the start of a game (D2:2550-2610): tables, the first message, the player found on the board, no weapon, then the
// restart of the zone (restartplayer), and the first screen
export function newgame(g) {
  wipetexttab(g);
  setup(g);
  switchcolch(g); // setup colch vars
  startmessage(g);
  findplayer(g);
  getarms(g);
  restartplayer(g);
  showgamescreen(g);
  g.v.frameinc = 1;
  g.v.rate50 = 1;
}

// the parts of the frame: the world's (the fuel-air clouds, the objects, the player's projectiles, the aliens' bullets, alien
// fire, waking aliens as the screen scrolls; M4) are the engine's own; the bonus indicator and the sound claims belong to
// milestones after M4, and the host may give hooks for any of them, by D2's name; a step with neither is skipped and
// g.pending says which were skipped
const WORLD = { fuelairproc, moval, project, bullets, alfire, wakeupal, bonusplot, makesounds };
export const PENDING = [];

// one frame at 50 Hz (D2:2800-2945, the rate50link path the game takes when each wait is one frame, and 3065-3115): the
// player moves and picks things up, the board and the player are drawn, the status panel and messages follow, and the
// banks swap. The clock (Blitz_Wait) is the host's: it calls this 50 times a second; frameinc stays 1.
export function frame(g) {
  framebody(g);
  frameend(g);
}

// everything up to the wait (D2:2800-2945). The game loop (game, below) waits for the vertical sync here, and shows the
// finished frame after it.
export function framebody(g) {
  const v = g.v, r = g.r;
  const hook = (name) => { const f = g.hooks?.[name] ?? WORLD[name]; if (f) f(g); else (g.pending ??= new Set()).add(name); };
  plmove(g);
  bonuscheck(g);
  hook('fuelairproc');
  mazeplot(g);
  switchcolch(g);
  r[0] = 1;
  v.masterplotal = r[0];
  if ((v.snuffctr & 0xff) !== 0) playerplot(g); // LDRB: a word that is a multiple of 256 counts as 0 (D2:2840, literal)
  hook('moval');
  hook('project');
  hook('bullets');
  hook('alfire');
  if ((v.snuffctr & 0xff) === 0) playerplot(g); // (D2:2875)
  hook('bonusplot');
  scoreadd(g);
  showstrength(g);
  texthandler(g);
  seeifdead(g);
  hook('makesounds');
  hook('wakeupal');
  if (v.cheatpermit === 1) cheatread(g);
  scorewipe(g);
  showscore(g);
}

// after the wait (D2:2970-3125): one frame has passed, so rate50 stays 1 and frameinc 1; the new frame is shown
export function frameend(g) {
  const v = g.v, r = g.r;
  r[0] = 1;
  v.frameinc = r[0];
  v.framectr = v.framectr + r[0];
  v.rate50 = 1;
  switchbank(g);
  switchfspbank(g);
}

// ----- the zone changes, the game and the run -----

// loadzone (D2:57210-57400): plzone is not currentzone: the player has gone into a neuron (plzone is its cell) or come out of it
// (plzone 0). The first time in, the zone's objects are saved. With no neuron files there (V) it is a way out
export function loadzone(g) {
  const v = g.v;
  const before = v.currentzone;
  v.currentzone = v.plzone;
  if (v.plzone !== 0) { // enterneuron
    if (before === 0) saveal(g);
    if (!getneuronfiles(g)) {
      wipealtab(g);
      getarms(g);
      initweapon(g);
      initprojtab(g);
      initbultab(g);
      backprep(g);
      boardreg(g);
      prepfueltab(g);
      findplayer(g);
      return;
    }
  }
  v.boardadr = v.brainadr; // exitneuron
  restoreal(g);
  initweapon(g);
  initprojtab(g);
  initbultab(g);
  retrievebackdrop(g);
  backprep(g);
  boardreg(g);
  prepfueltab(g);
  wipesoundtab(g);
}

// game (D2:2550-3260): one game, from the new tables to the end of the last life. Returns V when it was abandoned. The
// original's waits are one frame each (the machine keeps up, and the owner chose 50 Hz only: no 25 Hz gear), and the clock
// is the host's tick: each yield is one frame
export function* game(g) {
  const v = g.v;
  wipetexttab(g);
  setup(g);
  switchcolch(g);
  startmessage(g);
  findplayer(g);
  getarms(g);
  if (v.cheatpermit === 1) zonecheatread(g);
  let at = 'zonerestart';
  for (;;) {
    if (at === 'zonerestart') restartplayer(g);
    // mainrestart
    showgamescreen(g);
    gamemusic(g);
    v.frameinc = 1;
    v.rate50 = 1;
    yield* wait(g, 1);
    for (;;) { // mainloop
      if (v.plzone !== v.currentzone) { loadzone(g); at = 'zonerestart'; break; } // switchzone
      framebody(g);
      yield* wait(g, 1);
      frameend(g);
      if (v.snuffctr >= 300) { // playerdead
        showgamescreen(g);
        if (v.lives === 0) return false;
        v.lives = Math.min(v.lives - 1, 9);
        prepstrength(g);
        at = 'zonerestart';
        break;
      }
      if (g.io.escape()) {
        musicstop(g); // XBodgeMusic_Stop before escapehandler (D2:3155)
        const gone = yield* escapehandler(g);
        v.bonusreplot = 4;
        if (gone) return true;
        at = 'mainrestart';
        break;
      }
    }
  }
}

// the whole run (D2:2050-2430, init and its playloop): the options and the prelude, then a game after each choice of zone, the
// high scores after each game, until the escape key ends it at the prelude or the zone menu. The host has made the state
// (loader.js makeGame) and calls next() once per 50 Hz tick
export function* run(g) {
  const v = g.v;
  getmusicfiles(g); // getfiles: the two resource tunes are loaded and the first one plays
  setdefaults(g);
  loadconfig(g);
  if (yield* prelude(g)) { musicstop(g); return; } // abort
  scorezero(g);
  for (;;) { // playloop
    g.io.clearEscape();
    if (yield* options(g, 0)) { musicstop(g); return; } // abort
    showgamescreen(g); // getlevelfiles starts with the game screen
    getlevelfiles(g);
    musicstop(g);
    if (yield* game(g)) continue;
    if (v.neuronctr === K.neuronstoget) { // zonedone
      if (v.idpermit === 0) permitid(g);
      swi(g, 'BodgeMusic_Start', 3, 0);
      yield* showhighscore(g);
      continue;
    }
    if (yield* showhighscore(g)) continue;
    titlemusic(g);
  }
}
