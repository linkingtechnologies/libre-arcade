// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The screens around the game (specs/port-map.md, menus.js row; escapehandler, loselife, rejoin and adjustopt, which the
// port map puts in game.js, are here with the screens they show): the prelude, the options and their sub-menus, the key
// definition, the high scores, and the pause menu. D2:nnnnn are D2 line numbers; the register file convention is board.js's.
//
// D2 waits where the machine does: Blitz_Wait, a timed read of the keyboard, a loop that polls the keys. These routines are
// generators that yield once for each frame such a wait takes (io.js), so the host calls next() once per 50 Hz tick and the
// original's frame-by-frame timing is kept. "Returns V" below is D2's way of returning an escape or an error in the V flag
// (MOVS PC,R14 with bit 28 set): the generator returns true.
//
// What the original does through RISC OS sound calls (the Stasis and BodgeMusic modules, Sound_Configure and so on) is sound.js's:
// each call is recorded, and a sound back end (audio.js) makes the sound.

import { K } from './d2.js';
import { VARS, A, codeAt, markAddr } from './ram.js';
import { message, texthandler } from './text.js';
import { wipetexttab } from './game.js';
import { showchatscreen, showchatscores, showgamescreen, releaseclip, switchbank, switchfspbank, bankAt } from './render.js';
import { keyread } from './input.js';
import { wait, poll, timedkey } from './io.js';
import { checkifextend, loadscores, savescores, saveconfig } from './files.js';
import { soundupdate, swi, maketestsound, tunesoundtest, lettersound, speakerRead, speakerSet } from './sound.js';

const clip = (g) => g.fsp.setClipWindow(20, 20, 320 - 20 - 1, 255 - 20);
// the n messages from the one at label
const msgs = (g, label, n) => { g.r[0] = codeAt(label); for (let i = 0; i < n; i++) message(g); };
const mark = (g, name, code) => { g.ram.u8[markAddr(name)] = code; };

// showtext (D2:4355-4380): the messages move and are drawn, and the bank is shown
export function showtext(g) {
  texthandler(g);
  switchbank(g);
  switchfspbank(g);
}

// clearkeybuf (D2:48090-48165): until no key is down, then until the key buffer is empty
export function* clearkeybuf(g) {
  for (;;) {
    yield* poll(g);
    if (g.io.scan(0) === 0xff) break;
  }
  for (;;) {
    yield* timedkey(g, 1);
    if (g.r[2] === 0xff) break;
  }
}

// setdefaults (D2:48175-48310): the options of a machine with or without an ARM3 (g.arm3: the host's)
export function setdefaults(g) {
  const v = g.v;
  const arm3 = g.arm3 === false ? 0 : 1;
  v.arm3 = arm3;
  v.soundtype = 2;
  v.soundquality = arm3 ? 1 : 0;
  v.soundvol = 0x7f;
  v.musicvol = 0x7f;
  const keys = [97, 66, 79, 104].map((k) => k ^ 0xff);
  g.ram.u8.set(keys, A.leftkey);
  v.firekey = 73 ^ 0xff;
  v.gearchange = arm3 ? 1 : 0;
  v.explospeed = arm3 ? 1 : 2;
  v.joyno = 0;
  v.mentalzone = 1;
}

// soundupdate (D2:48365-48650): the sound system is set to the options (Sound_Enable, Sound_Configure, StasisTune, the volumes);
// the host's hook has the options in the variables
export { soundupdate };

// readopt (D2:51590-51855): a menu choice, a digit from 0 to R0 (g.r[0] on entry), or the fire key or a joystick fire button
// for 0. Returns V (escape, R0 = 0), with the choice in R0
export function* readopt(g, max) {
  const r = g.r, v = g.v;
  for (;;) { // keyloop
    if (v.joyno !== 0) {
      const j = g.io.joystick(v.joyno - 1);
      r[0] = j === null ? 0 : j;
      if (r[0] & (1 << 16)) { r[0] = 0; return false; } // optfire
    }
    yield* timedkey(g, 1);
    if (r[2] === 0x1b) { g.io.clearEscape(); r[0] = 0; return true; } // optescape
    if (r[2] !== 0) continue;
    const key = r[1];
    yield* poll(g);
    if (g.io.inkey(v.firekey)) { r[0] = 0; return false; }
    const d = key - 48;
    if (d < 0 || d > max) continue;
    r[0] = d;
    return false;
  }
}

// selectkey (D2:51405-51580): the message at R0 asks for a key; R0 is the key's internal number EOR &FF. Returns true when the
// escape key was pressed: D2 then leaves choosekeys and the options at once, one return address up (literal)
export function* selectkey(g, label) {
  const r = g.r;
  wipetexttab(g);
  showchatscreen(g);
  yield* clearkeybuf(g);
  r[0] = codeAt(label);
  message(g);
  showtext(g);
  for (;;) { // choosekeyloop
    yield* poll(g);
    if (g.io.scan(0) === 0xff) continue;
    yield* timedkey(g, 1);
    if (r[2] === 0x1b) { g.io.clearEscape(); return true; } // chooseescape
    yield* poll(g);
    const k = g.io.scan(0);
    if (k === 0xff) continue;
    r[0] = k ^ 0xff;
    return false;
  }
}

// soundfillin (D2:50355-50570): the ticks of the Tune Sound screen
function soundfillin(g) {
  const v = g.v;
  const tick = (c) => (c ? 16 : 17);
  mark(g, 'sound1', tick(v.soundtype === 0));
  mark(g, 'sound2', tick(v.soundtype === 1));
  mark(g, 'sound3', tick(v.soundtype === 2));
  mark(g, 'sound4', tick(v.soundtype === 3));
  mark(g, 'sound5', tick((v.soundquality & 1) === 0));
  mark(g, 'sound6', tick((v.soundquality & 1) !== 0));
  mark(g, 'sound7', tick((v.soundquality & 2) !== 0));
}

// options (D2:48710-48915): the options menu. gameon 0 from the start, 1 from the pause menu. Returns V when the game is to
// end (escape at the top menu or at the zone menu), with the settings in the variables
export function* options(g, gameon) {
  const v = g.v, r = g.r;
  v.gameon = gameon;
  v.savedornot = 0;
  for (;;) { // optionins
    yield* clearkeybuf(g);
    wipetexttab(g);
    showchatscreen(g);
    r[0] = codeAt('optionsmes');
    for (let i = 0; i < 4; i++) message(g);
    if (v.gameon === 0) message(g);
    if (v.gameon === 0 && v.savedornot === 1) message(g);
    showtext(g);
    if (yield* readopt(g, v.gameon === 0 ? 4 : 2)) return true; // optionexit
    v.savedornot = 1;
    const choice = r[0];
    if (choice === 1) { yield* choosecontrol(g); continue; } // choosekeys returns to choosecontrol's test, which goes back to optionins
    if (choice === 2) { yield* tunegame(g); continue; }
    if (choice === 3) {
      const z = yield* getzone(g);
      if (z === 'exit') return true; // LDMVSFD R13!,{PC}
      continue;
    }
    if (choice === 4) { saveconfig(g); v.savedornot = 0; continue; } // dosaveconf
    soundupdate(g);
    return false;
  }
}

// choosecontrol (D2:49260-49360). Every way out goes back to the options: choosekeys returns (its early exit too) to the test after
// choosecontrol's own readopt, where the key just defined is not a choice, and that test branches to optionins
function* choosecontrol(g) {
  const r = g.r;
  wipetexttab(g);
  showchatscreen(g);
  msgs(g, 'choosecontrolmes', 3);
  if (checkifextend()) message(g);
  showtext(g);
  if (yield* readopt(g, 2)) return;
  if (r[0] === 1) yield* choosekeys(g);
  else if (r[0] === 2) yield* choosestick(g);
}

// choosekeys (D2:49425-49520)
function* choosekeys(g) {
  const v = g.v;
  wipetexttab(g);
  showchatscreen(g);
  for (const [label, key] of [['keyleftmes', 'leftkey'], ['keyrightmes', 'rightkey'], ['keyupmes', 'upkey'], ['keydownmes', 'downkey'], ['keyfiremes', 'firekey']]) {
    if (yield* selectkey(g, label)) return;
    v[key] = g.r[0];
  }
}

// choosestick (D2:49605-49740)
function* choosestick(g) {
  const r = g.r, v = g.v;
  wipetexttab(g);
  showchatscreen(g);
  msgs(g, 'choosestickmes', 3);
  showtext(g);
  const esc = yield* readopt(g, 3);
  r[0] = esc ? 0 : r[0] + 1;
  v.joyno = r[0];
  if (esc) return;
  wipetexttab(g);
  showchatscreen(g);
  msgs(g, 'choosestickmes2', 6);
  showtext(g);
  yield* readopt(g, 9);
}

// tunegame (D2:49790-49880)
function* tunegame(g) {
  const r = g.r;
  wipetexttab(g);
  showchatscreen(g);
  msgs(g, 'tunegamemes', 4);
  showtext(g);
  if (yield* readopt(g, 3)) return;
  if (r[0] === 1) yield* tunesound(g);
  else if (r[0] === 2) yield* tunevolume(g);
  else if (r[0] === 3) yield* tunespeed(g);
}

// tunesound (D2:49985-50345)
function* tunesound(g) {
  const v = g.v, r = g.r;
  showchatscreen(g);
  clip(g);
  for (;;) { // tunesoundins
    wipetexttab(g);
    soundfillin(g);
    msgs(g, 'tunesoundmes', 10);
    yield* wait(g, 0);
    g.fsp.clearWindow();
    showtext(g);
    if (yield* readopt(g, 7)) return;
    const c = r[0];
    if (c >= 1 && c <= 4) v.soundtype = c - 1;
    else if (c === 5) v.soundquality = v.soundquality & ~1;
    else if (c === 6) v.soundquality = v.soundquality | 1;
    else if (c === 7) v.soundquality = v.soundquality ^ 2;
    else return;
    soundupdate(g); // tunesoundloop: the new setting is heard
    tunesoundtest(g);
  }
}

// tunevolume (D2:50630-51065)
function* tunevolume(g) {
  const v = g.v, r = g.r;
  showchatscreen(g);
  wipetexttab(g);
  g.r[0] = 1; g.r[1] = 0; // XBodgeMusic_Start only with music (soundtype 2), then the volume
  if (v.soundtype === 2) swi(g, 'BodgeMusic_Start', 1, 0);
  g.r[0] = v.musicvol;
  swi(g, 'BodgeMusic_Volume', g.r[0]);
  clip(g);
  msgs(g, 'tunevolumemes', 7);
  for (;;) { // tunevolumeloop
    mark(g, 'tunevol1', speakerRead(g) === 1 ? 17 : 16);
    yield* wait(g, 0);
    g.fsp.clearWindow();
    showtext(g);
    if (yield* readopt(g, 5)) return;
    const c = r[0];
    if (c === 1) v.soundvol = Math.min(v.soundvol + 1, 0x7f);
    else if (c === 2) v.soundvol = Math.max(v.soundvol - 1, 0);
    else if (c === 3) v.musicvol = Math.min(v.musicvol + 1, 0x7f);
    else if (c === 4) v.musicvol = Math.max(v.musicvol - 1, 0);
    else if (c === 5) { speakerSet(g, 3 - speakerRead(g)); continue; } // the speaker, on or off
    else return;
    g.r[1] = c <= 2 ? v.soundvol : v.musicvol;
    maketestsound(g);
  }
}

// tunespeed (D2:51150-51390)
function* tunespeed(g) {
  const v = g.v, r = g.r;
  showchatscreen(g);
  clip(g);
  for (;;) { // tunespeedloop
    wipetexttab(g);
    mark(g, 'speed1', v.gearchange === 1 ? 16 : 17);
    mark(g, 'speed2', v.explospeed !== 2 ? 16 : 17);
    msgs(g, 'tunespeedmes', 7);
    yield* wait(g, 0);
    g.fsp.clearWindow();
    showtext(g);
    if (yield* readopt(g, 2)) return;
    if (r[0] === 1) v.gearchange = v.gearchange ^ 1;
    else if (r[0] === 2) v.explospeed = v.explospeed ^ 3;
    else return;
  }
}

// getzone (D2:48995-49115) and testid (D2:49150-49220). 'exit' when escape ends the game, otherwise back to the options
function* getzone(g) {
  const v = g.v, r = g.r;
  wipetexttab(g);
  showchatscreen(g);
  msgs(g, 'getzonemes', 5);
  const extend = checkifextend();
  if (extend) message(g);
  showtext(g);
  if (yield* readopt(g, extend ? 4 : 3)) return 'exit';
  if (r[0] === 3) { // testid
    if (v.idpermit === 1) { v.mentalzone = r[0]; return 'back'; }
    wipetexttab(g);
    showchatscreen(g);
    msgs(g, 'idnowaymes', 3);
    showtext(g);
    yield* readopt(g, 0);
    return 'back';
  }
  v.mentalzone = r[0];
  return 'back';
}

// ----- the prelude -----

// prelude (D2:52000-52350): the title text scrolls up the chat screen until a key is pressed (the escape key ends the game).
// Returns V on escape
export function* prelude(g) {
  const v = g.v;
  v.cheatpermit = 0;
  v.frameinc = 1;
  showchatscreen(g);
  clip(g);
  g.fsp.clearWindow();
  wipetexttab(g);
  msgs(g, 'preludemes', 3);
  g.r[0] = codeAt('preludemes2');
  for (let i = 0; i < 11; i++) message(g);
  showtext(g);
  let r9 = 256 + 8;
  for (;;) { // loope0
    yield* wait(g, 2);
    if (r9 !== 0) {
      r9--;
      switchbank(g);
      switchfspbank(g);
      g.fsp.clearWindow();
      texthandler(g);
    }
    yield* poll(g);
    const k = g.io.scan(16);
    if (k !== 0xff && k !== 112) return false; // a key other than escape: endprelude
    yield* poll(g);
    if (g.io.inkey(~10)) { // gocheat: three keys together
      yield* poll(g);
      if (g.io.inkey(~5)) {
        yield* poll(g);
        if (g.io.inkey(~8)) { v.cheatpermit = 1; r9 = 1024; }
      }
    }
    if (g.io.escape()) { g.io.clearEscape(); return true; }
  }
}

// ----- the high scores -----

// comparescore (D2:57980-58105): the player's score (plscore) against the entry at R10: true when it is not less (C set)
export function comparescore(g, entry) {
  const u = g.ram.u8;
  for (let i = 0; i < 8; i++) {
    const a = u[entry + i] - 48, b = u[A.plscore + i];
    if (a === b) continue;
    return a < b;
  }
  return true;
}

// showhst (D2:58140-58355): the table over the chat screen, the new entry marked
export function* showhst(g) {
  const v = g.v, u = g.ram.u8;
  yield* wait(g, 0);
  switchbank(g);
  switchfspbank(g);
  showchatscores(g);
  wipetexttab(g);
  g.r[0] = codeAt('hstmes');
  message(g);
  texthandler(g);
  g.fsp.area = bankAt(g, v.charsadr);
  let p = VARS + K.highscorearea, x = 32, y = 64, lines = 5;
  for (;;) {
    const c = u[p++];
    if (c <= 0x0a) { // showhstnewline
      x = 32;
      y += 32;
      if (--lines <= 0) break;
      continue;
    }
    g.fsp.plot(c - 48, x, y);
    x += 16;
  }
  if (v.hstindex === 5) return;
  g.fsp.plot(13, 280, (v.hstindex + 2) << 5);
}

// updatehst (D2:57510-57965): the score takes its place in the table and its initials are chosen with left, right and fire
export function* updatehst(g) {
  const v = g.v, u = g.ram.u8;
  const table = VARS + K.highscorearea;
  let r4 = 5, r10 = table + 4 * 13;
  for (;;) {
    if (!comparescore(g, r10)) break; // lessthan
    r10 -= 13;
    if (--r4 <= 0) break;
  }
  r10 += 13;
  v.hstindex = r4;
  if (r4 === 5) return; // notontable
  const r3 = 4 - r4;
  if (r3 > 0) { // the entries below move down one place
    let r9 = table + 4 * 13 - 1;
    for (let n = 13 * r3; n > 0; n--, r9--) u[r9 + 13] = u[r9];
  }
  for (let i = 0; i < 8; i++) u[r10 + i] = u[A.plscore + i] + 48;
  r10 += 8 + 1;
  let r9 = 1024, r8 = 3;
  for (;;) { // scorekeyloop
    if (--r9 <= 0) break;
    keyread(g);
    let r1 = u[r10];
    if (g.v.leftpress === 0) r1++;
    if (g.v.rightpress === 0) r1--;
    if (r1 < 48) r1 = 48;
    if (r1 > 90 + 4) r1 = 90 + 4;
    u[r10] = r1;
    yield* showhst(g);
    if (g.v.fire === 0) continue;
    r10++;
    lettersound(g);
    if (--r8 <= 0) break;
    yield* wait(g, 20);
  }
  savescores(g); // scoreexit
}

// showhighscore (D2:57420-57500): after every game. Returns V when escape is pending
export function* showhighscore(g) {
  loadscores(g);
  yield* updatehst(g);
  yield* showhst(g);
  wipetexttab(g);
  g.r[0] = codeAt('highscorepress');
  message(g);
  releaseclip(g);
  showtext(g);
  yield* readopt(g, 0);
  return g.io.escape();
}

// ----- the pause menu -----

// escapehandler (D2:46650-46960): the game is interrupted. Returns V when the game is abandoned; with Q (lose this life), R
// (return) or O (options) it returns the way rejoin does, V clear, once the game screen is back
export function* escapehandler(g) {
  g.v.frameinc = 1;
  showchatscreen(g);
  clip(g);
  g.fsp.clearWindow();
  wipetexttab(g);
  msgs(g, 'escapemes', 6);
  showtext(g);
  g.io.clearEscape();
  let r9 = 64;
  for (;;) { // loopb8
    yield* wait(g, 0);
    if (r9 !== 0) {
      r9--;
      switchbank(g);
      switchfspbank(g);
      g.fsp.clearWindow();
      texthandler(g);
    }
    yield* poll(g);
    if (g.io.inkey(~16)) { loselife(g); return rejoin(g); }
    yield* poll(g);
    if (g.io.inkey(~54)) { yield* options(g, 1); return rejoin(g); } // adjustopt
    yield* poll(g);
    if (g.io.inkey(~51)) return rejoin(g);
    if (g.io.escape()) { g.io.clearEscape(); return true; }
  }
}

// loselife (D2:46965-46980): no strength; it runs on into rejoin
function loselife(g) {
  g.v.lagerctr = 0;
  g.v.plstrength = 0;
}

// rejoin (D2:46990-47020): back to the game screen
function rejoin(g) {
  wipetexttab(g);
  showgamescreen(g);
  return false;
}
