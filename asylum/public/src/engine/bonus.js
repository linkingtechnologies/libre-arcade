// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Bonuses (specs/port-map.md, bonus.js row), so far what the player picks up: bonuscheck (with deadbonuscheck and
// deadbonuslim), bonuslim (neurons, electric fences, bonuses), bonusgot, addbonus, sortbonus, bonusstrength, the
// megabonuses (megabonus, bonusnumb, bonus1, bonus2, bonus3, bonus5, bonus10) and electrocute. D2:nnnnn are D2 line
// numbers; the register file convention is board.js's.

import { K } from './d2.js';
import { codeAt } from './ram.js';
import { backtranslate, plbombcheck } from './board.js';
import { makeobj } from './objects.js';
import { bidforsound } from './sound.js';
import { explogonopyro } from './explosions.js';
import { message } from './text.js';
import { weaponcheck } from './player.js';
import { prepstrength, writeclip, bankAt } from './render.js';

const ror = (x, n) => ((x >>> n) | (x << (32 - n))) | 0;

// bonuscheck (D2:40020-40165): the four tiles the player covers (pladr1-4), each for bombs, pickups and weapons. A
// megabonus returns from bonuscheck itself (megabonus pops bonuscheck's return address), so the tiles after it are
// not checked that frame (literal).
export function bonuscheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = v.snuffctr;
  if (r[0] !== 0) { deadbonuscheck(g); return; }
  r[0] = 0;
  v.atombombctr = r[0];
  v.electrocuting = r[0];
  for (const k of ['pladr1', 'pladr2', 'pladr3', 'pladr4']) {
    r[5] = v[k];
    r[0] = m.ldrb(r[5]);
    plbombcheck(g);
    if (bonuslim(g)) return;
    weaponcheck(g);
  }
}

// deadbonuscheck (D2:39920-40005): while dead, only the potion and skull bonuses count
function deadbonuscheck(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = 0;
  v.atombombctr = r[0];
  v.electrocuting = r[0];
  for (const k of ['pladr1', 'pladr2', 'pladr3', 'pladr4']) {
    r[5] = v[k];
    r[0] = m.ldrb(r[5]);
    deadbonuslim(g);
  }
}

// deadbonuslim (D2:42295-42320)
function deadbonuslim(g) {
  const r = g.r;
  if (r[0] < K.bonushigh - 2) return;
  if (r[0] > K.bonushigh) return;
  bonusgot(g);
}

// bonuslim (D2:42330-42465): the tile at R5: a neuron (the zone it leads to, and the restart point), an electric
// fence, a bonus or a megabonus. Returns true when a megabonus ended bonuscheck.
export function bonuslim(g) {
  const r = g.r, m = g.ram, v = g.v;
  r[0] = m.ldrb(r[5]);
  if (r[0] >= K.neuronlowlim && r[0] <= K.neuronhighlim) {
    r[0] = r[0] - (K.neuronlowlim - 1);
    v.plzone = r[0];
    r[0] = 0;
    m.strb(r[5], r[0]);
    r[0] = v.xpos;
    v.initplx = r[0];
    r[0] = v.ypos;
    v.initply = r[0];
    return false;
  }
  // noneuron
  if (r[0] >= K.eleclowlim && r[0] <= K.elechighlim) { electrocute(g); return false; }
  // bonuslimcont
  if (r[0] < K.bonuslow) return false;
  if (r[0] > K.megabonuslim) return false;
  if (r[0] > K.bonushigh) { megabonus(g); return true; } // no return
  bonusgot(g);
  return false;
}

// bonusgot (D2:42475-42600): the bonus R0 at R5 is taken: sortbonus, the tile cleared, score objects (addbonus), the
// sound. Keeps R5.
function bonusgot(g) {
  const r = g.r, m = g.ram;
  const s5 = r[5];
  r[1] = r[0];
  const s = r.slice(0, 6);
  sortbonus(g);
  r.set(s, 0);
  r[0] = 0;
  m.strb(r[5], r[0]);
  r[0] = r[1] - (K.bonuslow - 2);
  r[0] = r[0] >> 1;
  if (r[0] > 10) r[0] = 10;
  const s0 = r[0];
  addbonus(g);
  r[2] = s0;
  r[0] = K.Playerchannel;
  r[1] = K.SampBonus;
  r[2] = r[2] << 6;
  r[3] = r[2] + 0x3000;
  r[2] = 0x6e;
  r[4] = 0;
  r[5] = 0;
  r[6] = 3;
  r[7] = 0;
  bidforsound(g);
  r[5] = s5;
}

// addbonus (D2:42610-42770): R0 hundreds to the score, and a score object of that value flying off the tile at R5
function addbonus(g) {
  const r = g.r, v = g.v;
  r[6] = r[0];
  r[3] = 100;
  r[0] = Math.imul(r[3], r[0]);
  r[2] = v.plscoreadd;
  r[2] = r[2] + r[0];
  v.plscoreadd = r[2];
  r[0] = r[5];
  backtranslate(g);
  r[2] = r[1];
  r[1] = r[0];
  r[0] = v.rnseed;
  r[0] = r[0] + 137;
  r[0] = r[0] ^ ror(r[0], 13);
  r[4] = r[0];
  r[0] = r[0] + 137;
  r[0] = r[0] ^ ror(r[0], 13);
  v.rnseed = r[0];
  r[0] = r[0] & (0xfe << 1);
  r[0] = r[0] - 0xfe;
  r[3] = v.hvec;
  r[3] = r[0] + (r[3] >> 2);
  r[4] = r[4] & (0xfe << 2);
  r[4] = ~r[4];
  r[5] = 0xf60;
  r[5] = r[5] + (r[6] << 8);
  r[0] = K.Scoreobj;
  makeobj(g);
}

// sortbonus (D2:42800-42970): the bonus sequence: the next bonus in order (bonusctr) advances it, the last (15) starts
// it again and, taken while dead with strength left, brings the player back to life; the drinks (13, 14) give strength
export function sortbonus(g) {
  const r = g.r, v = g.v;
  r[0] = r[0] - K.bonuslow;
  if (r[0] === 13 || r[0] === 14) bonusstrength(g);
  r[1] = v.bonusctr;
  if (r[0] === r[1]) r[1] = r[1] + 1; // advancebonus
  else {
    if (r[0] !== 15) return;
    r[1] = 0;
    v.bonusctr = r[1];
    r[2] = v.snuffctr;
    if (r[2] !== 0) {
      r[2] = v.plstrength;
      if (r[2] > 0) {
        const s = r.slice(0, 12);
        prepstrength(g);
        r[0] = codeAt('reincarnatemes');
        message(g);
        message(g);
        r.set(s, 0);
      }
    }
  }
  // sortreplot
  v.bonusctr = r[1];
  r[0] = 28;
  v.bonusreplot = r[0];
}

// bonusstrength (D2:42980-43025): a drink: lagerctr up by 50 (150 for bonus 14); the strength shown is the strength now
function bonusstrength(g) {
  const r = g.r, v = g.v;
  r[1] = 50;
  if (r[0] === 14) r[1] = 150;
  r[2] = v.lagerctr;
  r[2] = r[2] + r[1];
  v.lagerctr = r[2];
  r[1] = v.plstrength;
  v.laststrength = r[1];
}

// bonusnumb (D2:43100-43285): score objects round the player for a megabonus: about R9 of them, in values 10 to 13
function bonusnumb(g) {
  const r = g.r, v = g.v;
  r[9] = r[9] & 0xff;
  do { // loopc3
    const s = [r[5], r[9]];
    r[1] = v.xpos;
    r[2] = v.ypos;
    r[0] = v.rnseed;
    r[0] = r[0] + 137;
    r[0] = r[0] ^ ror(r[0], 13);
    r[4] = r[0];
    r[0] = r[0] + 137;
    r[0] = r[0] ^ ror(r[0], 13);
    r[6] = r[0];
    r[0] = r[0] + 137;
    r[0] = r[0] ^ ror(r[0], 13);
    v.rnseed = r[0];
    r[0] = r[0] & (0xfe << 1);
    r[0] = r[0] - 0xfe;
    r[3] = v.hvec;
    r[3] = r[0] + (r[3] >> 2);
    r[4] = r[4] & (0xfe << 2);
    r[4] = ~r[4];
    r[6] = r[6] & 3;
    r[5] = 0xf60;
    r[5] = r[5] + (10 << 8);
    r[5] = r[5] + (r[6] << 8);
    r[0] = K.Scoreobj;
    const s6 = r[6];
    makeobj(g);
    r[6] = s6;
    [r[5], r[9]] = s;
    r[6] = r[6] + 1;
    r[9] = r[9] - r[6];
  } while (r[9] > 0);
}

// megabonus (D2:43300-43460): the megabonus R0 at R5: the tile cleared, the sound, then its bonus. bonushigh+4 goes to
// bonus5, so bonus4 is never given (literal).
function megabonus(g) {
  const r = g.r, m = g.ram;
  r[1] = 0;
  m.strb(r[5], r[1]);
  const s = [r[0], r[5]];
  r[0] = K.Playerchannel;
  r[1] = K.SampBonus;
  r[3] = 0x2200;
  r[2] = 0x7e;
  r[4] = 0;
  r[5] = 0;
  r[6] = 5;
  r[7] = 127;
  bidforsound(g);
  r[0] = K.Sparechannel;
  r[1] = K.SampBonus;
  r[3] = 0x2000;
  r[2] = 0x7e;
  r[4] = 0;
  r[5] = 0;
  r[6] = 5;
  r[7] = ~126;
  bidforsound(g);
  [r[0], r[5]] = s;
  if (r[0] === K.bonushigh + 1) bonusn(g, 10, 'bonus1mes', 100, 100);
  else if (r[0] === K.bonushigh + 2) bonusn(g, 20, 'bonus2mes', 200, 100);
  else if (r[0] === K.bonushigh + 3) bonusn(g, 30, 'bonus3mes', 300, 100);
  else if (r[0] === K.bonushigh + 4) bonusn(g, 50, 'bonus5mes', 250, 200);
  else bonusn(g, 100, 'bonus10mes', 100, 1000);
}

// bonus1, bonus2, bonus3, bonus5, bonus10 (D2:43470-43880): the score objects, the message, a * b to the score
function bonusn(g, count, mes, a, b) {
  const r = g.r, v = g.v;
  const s5 = r[5];
  r[9] = count;
  bonusnumb(g);
  r[0] = codeAt(mes);
  message(g);
  r[0] = a;
  r[1] = b;
  r[0] = Math.imul(r[1], r[0]);
  r[1] = v.plscoreadd;
  r[1] = r[0] + r[1];
  v.plscoreadd = r[1];
  r[5] = s5;
}

// electrocute (D2:43930-44035): touching an electric fence: sparks at the tile at R5, and the player is shown
// electrocuted this frame
function electrocute(g) {
  const r = g.r, v = g.v;
  const s5 = r[5];
  r[0] = 1;
  v.electrocuting = r[0];
  r[0] = r[5];
  backtranslate(g);
  r[2] = r[1] + (16 << 8);
  r[1] = r[0];
  r[5] = v.rnseed;
  r[5] = r[5] ^ ror(r[5], 3);
  r[5] = r[5] + 217;
  r[3] = r[5] & (0xfe << 2);
  r[3] = r[3] - (0xfe << 1);
  r[5] = r[5] ^ ror(r[5], 3);
  r[5] = r[5] + 217;
  r[4] = r[5] & (0xfe << 2);
  r[4] = r[4] - (0xfe << 1);
  v.rnseed = r[5];
  r[5] = 0;
  r[10] = 0;
  explogonopyro(g);
  r[5] = s5;
}

// bonus1 as the routine D2 calls (D2:43470-43520): ten score objects and 100 * 100
export function bonus1(g) { bonusn(g, 10, 'bonus1mes', 100, 100); }

// ----- the bonus room (D2:29585-30449): the weapon indicator and the way to and from the bonus room -----

// the position of the first board tile numbered starsno, which is cleared; null when there is none (D2:30050-30110)
function findstars(g) {
  const m = g.ram, r = g.r;
  let p = g.v.boardadr;
  const n = Math.imul(m.ldr(p + 4), m.ldr(p + 8));
  p += K.boardhdrlen;
  for (let i = 0; i < n; i++) if (m.ldrb(p + i) === K.starsno) { m.strb(p + i, 0); r[0] = p + i; return true; }
  return false;
}

// bonusplot (D2:29585-30010): the bonus counter's three digits slide up the right of the panel; with the counter at 13 or more
// and the digits done, the player is sent to the bonus room
export function bonusplot(g) {
  const r = g.r, v = g.v;
  const r2 = Math.min(v.frameinc, 2);
  r[0] = v.bonustimer;
  if (r[0] !== 0) { r[0] = r[0] - r2; v.bonustimer = r[0]; }
  if (r[0] === 1 || r[0] === 2) bonusreset(g);
  r[0] = v.bonusctr;
  if (v.bonusctr >= 13 && v.bonusreplot === 0) { bonusbonus(g); return; }
  r[0] = v.bonusreplot;
  if (r[0] === 0) return;
  r[0] = r[0] - r2;
  if (r[0] < 0) r[0] = 0;
  v.bonusreplot = r[0];
  const f = g.fsp;
  f.area = bankAt(g, v.blockadr);
  f.lx = K.bonusxplace - 8 + 0x100; f.ly = K.bonusyplace - 20; f.hx = K.bonusxplace + 8 + 0x100; f.hy = K.bonusyplace + 20;
  f.clearWindow();
  let r3 = v.bonusreplot - 8;
  if (r3 < 0) r3 = 0;
  const digit = (n, dy) => {
    if (n > K.bonuslow + 12) n = 0;
    f.plot(n, K.bonusxplace + 0x100, K.bonusyplace + dy + r3);
  };
  digit(v.bonusctr + 16, 0);
  if (v.bonusctr !== 0) digit(v.bonusctr + 15, -20); // nosecond
  if (v.bonusctr !== 12) digit(v.bonusctr + 17, 20); // nothird
  writeclip(g);
}

// bonusbonus (D2:30015-30195): the counter's room: marked at the star tile if the board has one
function bonusbonus(g) {
  const r = g.r, v = g.v;
  v.bonusctr = 8;
  v.bonusreplot = 28;
  v.keypressed = 0;
  if (!findstars(g)) { bonus1(g); return; }
  backtranslate(g);
  r[1] = r[1] - (1 << 8);
  v.telepxpos = r[0];
  v.telepypos = r[1];
  v.telepctr = 1;
  v.bonusxpos = v.xpos;
  v.bonusypos = v.ypos;
  v.bonustimer = 0x180;
}

// bonusreset (D2:30205-30445): the way back from the bonus room. Keeps R2
export function bonusreset(g) {
  const r = g.r, v = g.v;
  const s2 = r[2];
  if (v.keypressed === 0) {
    v.bonusctr = 0;
    v.bonusreplot = 28;
    v.keypressed = 1;
    if (findstars(g)) {
      backtranslate(g);
      r[1] = r[1] - (1 << 8);
      v.telepxpos = r[0];
      v.telepypos = r[1];
      v.telepctr = 1;
      v.bonustimer = 0x180;
      r[2] = s2;
      return;
    }
    bonus1(g);
  }
  v.telepctr = 1; // normreset
  v.telepxpos = v.bonusxpos;
  v.telepypos = v.bonusypos;
  v.bonustimer = 0;
  r[2] = s2;
}
