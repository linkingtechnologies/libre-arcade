// SPDX-FileCopyrightText: 1994 William Shubert
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of comp/eval.h and comp/eval.c from Pente 2.2.5 (GPL-2.0-or-later).
// The C header is included several times with different macros; here the same
// switches are flags. Two oddities of the original are kept on purpose and are
// marked ORIGINAL QUIRK: the computer plays differently without them.

import { DVEC, PLAYER, OPP } from "./board.js";

export const WINVAL = 0x20000000;
export const V_WIN = (WINVAL / 2) * 3;
export const V_FORCE = WINVAL / 32768;
const CAP0VAL = V_FORCE * 3 + 2;
const CAPVAL = [CAP0VAL, CAP0VAL + V_FORCE + 2, CAP0VAL + 2 * V_FORCE + 4,
  CAP0VAL + 3 * V_FORCE + 6, V_WIN, 0, 0, 0, 0, 0, 0, 0, 0];

export const COMPLEX = 1; // also look at the opponent's groups (ISCORE/OSCORE)
export const CPM = 2; // add the double-threat bonuses
export const OSCORE = 4; // also value the move for the opponent
export const DEGEN = 8; // lower double-threat bonuses

/** Outputs of the last evaluate() call. */
export const out = { iscore: false, oscore: 0 };

export function evaluate(grid, captures, loc, player, flags) {
  const complex = (flags & COMPLEX) !== 0;
  const cpm = (flags & CPM) !== 0;
  const opp = (flags & OSCORE) !== 0;
  const own = PLAYER(player);
  const other = OPP(player);
  let score = 0;
  let oscore = 0;
  let iscore = false;
  let fcaps = captures[player];
  let ecaps = captures[player ^ 1];
  let ff3 = 0, ff4 = 0, ef3 = 0, ef4 = 0;

  const threat = () => { score += V_FORCE; iscore = true; };
  const three = () => { threat(); ff3++; };
  const four = () => { threat(); ff4++; };
  const oThree = () => { if (opp) { if (cpm) ef3++; oscore += V_FORCE; } iscore = true; };
  const oFour = () => { if (opp) { if (cpm) ef4++; oscore += V_FORCE; } iscore = true; };

  for (let dir = 0; dir < 4; dir++) {
    let fcg = 1, ecg = 1, ffg = 0, efg = 0, fbg = 0, ebg = 0;
    const d = DVEC[dir];
    let ff = loc + d;
    let ef = ff;
    let temp;

    // Forward.
    if (grid[ff] === own) {
      do {
        fcg++;
        ff += d;
      } while (grid[ff] === own);
      if (fcg === 3) {
        if (grid[ff] === other) {
          threat();
          if (opp) oscore += CAPVAL[ecaps++];
        } else if (opp && grid[ff] <= 1) oscore += V_FORCE;
      }
    } else if (grid[ff] === other) {
      if (!complex) {
        if (grid[ff + d] === other) {
          if (grid[ff + 2 * d] === own) score += CAPVAL[fcaps++];
          else if (grid[ff + 2 * d] <= 1) score += V_FORCE;
        }
      } else {
        do {
          ecg++;
          ef += d;
        } while (grid[ef] === other);
        if (ecg === 3) {
          if (grid[ef] === own) {
            score += CAPVAL[fcaps++];
            iscore = true;
            if (opp) oscore += V_FORCE;
          } else if (grid[ef] <= 1) threat();
        }
      }
    }
    if (grid[ff] <= 1 && grid[ff + d] === own) {
      ffg++;
      ff += 2 * d;
      while (grid[ff] === own) {
        ffg++;
        ff += d;
      }
    } else if (complex && grid[ef] <= 1 && grid[ef + d] === other) {
      efg++;
      ef += 2 * d;
      while (grid[ef] === other) {
        efg++;
        ef += d;
      }
    }

    // Backward.
    let fb = loc - d;
    let eb = fb;
    if (grid[fb] === own) {
      temp = 1;
      fb -= d;
      while (grid[fb] === own) {
        temp++;
        fb -= d;
      }
      fcg += temp;
      if (temp === 2) {
        if (grid[fb] === other) {
          threat();
          if (opp) oscore += CAPVAL[ecaps++];
        } else if (opp) {
          // ORIGINAL QUIRK: misplaced parenthesis in eval.h makes this
          // unconditional (the forward side tests for an empty point).
          oscore += V_FORCE;
        }
      }
    } else if (grid[fb] === other) {
      if (!complex) {
        if (grid[fb - d] === other) {
          if (grid[fb - 2 * d] === own) score += CAPVAL[fcaps++];
          else if (grid[fb - 2 * d] <= 1) score += V_FORCE;
        }
      } else {
        temp = 1;
        eb -= d;
        while (grid[eb] === other) {
          temp++;
          eb -= d;
        }
        ecg += temp;
        if (temp === 2) {
          if (grid[eb] === own) {
            score += CAPVAL[fcaps++];
            iscore = true;
            if (opp) oscore += V_FORCE;
          } else if (grid[eb] <= 1) threat();
        }
      }
    }
    if (grid[fb] <= 1 && grid[fb - d] === own) {
      fbg++;
      fb -= 2 * d;
      while (grid[fb] === own) {
        fbg++;
        fb -= d;
      }
    } else if (complex && grid[eb] <= 1 && grid[eb - d] === other) {
      ebg++;
      eb -= 2 * d;
      while (grid[eb] === other) {
        ebg++;
        eb -= d;
      }
    }

    // The mover's own groups.
    switch (fcg) {
      case 1:
        if (ffg === 2 && grid[ff] <= 1 && (grid[fb] <= 1 || fbg !== 0)) three();
        else if (ffg >= 3) four();
        if (fbg === 2 && grid[fb] <= 1 && (grid[ff] <= 1 || ffg !== 0)) three();
        else if (fbg >= 3) four();
        break;
      case 2:
        temp = 0;
        if (ffg !== 0) temp = 1;
        else if (grid[ff] <= 1) temp = 1;
        else if (grid[ff] === other) temp = 2;
        if (fbg !== 0) temp |= 1;
        else if (grid[fb] <= 1) temp |= 1;
        else if (grid[fb] === other) temp |= 2;
        if (temp === 3) score -= 2 * V_FORCE;
        if (ffg === 1 && grid[ff] <= 1 && (grid[fb] <= 1 || fbg !== 0)) three();
        else if (ffg >= 2) four();
        if (fbg === 1 && grid[fb] <= 1 && (grid[ff] <= 1 || ffg !== 0)) three();
        else if (fbg >= 2) four();
        break;
      case 3:
        if (ffg === 0 && fbg === 0 && grid[fb] <= 1 && grid[ff] <= 1) three();
        else {
          if (ffg) four();
          if (fbg) four();
        }
        break;
      case 4:
        if (ffg !== 0 || grid[ff] <= 1) four();
        if (fbg !== 0 || grid[fb] <= 1) four();
        break;
      default:
        score = V_WIN;
        iscore = true;
    }

    if (!complex) continue;

    // The opponent's groups.
    switch (ecg) {
      case 1:
        if (efg === 2 && grid[ef] <= 1 && (grid[eb] <= 1 || ebg !== 0)) oThree();
        else if (efg >= 3) oFour();
        if (ebg === 2 && grid[eb] <= 1 && (grid[ef] <= 1 || efg !== 0)) oThree();
        else if (ebg >= 3) oFour();
        break;
      case 2:
        if (opp) {
          temp = 0;
          if (efg !== 0) temp = 1;
          else if (grid[ef] <= 1) temp = 1;
          else if (grid[ef] === own) temp = 2;
          if (ebg !== 0) temp |= 1;
          else if (grid[eb] <= 1) temp |= 1;
          else if (grid[eb] === own) temp |= 2;
          if (temp === 3) oscore -= 2 * V_FORCE;
        }
        if (efg === 1 && grid[ef] <= 1 && (grid[eb] <= 1 || ebg !== 0)) oThree();
        else if (efg >= 2) oFour();
        if (ebg === 1 && grid[eb] <= 1 && (grid[ef] <= 1 || efg !== 0)) oThree();
        else if (ebg >= 2) oFour();
        break;
      case 3:
        if (efg === 0 && ebg === 0 && grid[eb] <= 1 && grid[ef] <= 1) oThree();
        else {
          if (efg) oFour();
          if (ebg) oFour();
        }
        break;
      case 4:
        if (efg !== 0 || grid[ef] <= 1) oFour();
        if (ebg !== 0 || grid[eb] <= 1) oFour();
        break;
      default:
        if (opp) oscore = V_WIN;
        iscore = true;
    }
  }

  if (cpm) {
    const degen = (flags & DEGEN) !== 0;
    if (ff4 > 1) score += degen ? WINVAL / 8 : WINVAL / 4;
    else if (ff3 + ff4 > 1) score += degen ? WINVAL / 64 : WINVAL / 32;
    // ORIGINAL QUIRK: both opponent cases add the double-four bonus.
    if (opp && (ef4 > 1 || ef3 + ef4 > 1)) oscore += WINVAL / 4;
  }
  out.iscore = iscore;
  out.oscore = oscore | 0;
  return score | 0;
}
