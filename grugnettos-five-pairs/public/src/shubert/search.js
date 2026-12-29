// SPDX-FileCopyrightText: 1994 William Shubert
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Port of comp/comp.c, comp/lmove.c, comp/move.c and comp/deeptree.c from
// Pente 2.2.5 (GPL-2.0-or-later). Scores are 32 bit integers: keep every "| 0".

import { DVEC, LOC_MIN, LOC_MAX, EMPTYA, EMPTYB, PLAYER, OPP, xyLoc, isStone, createRnd } from "./board.js";
import { evaluate, out, WINVAL, V_FORCE, COMPLEX, CPM, OSCORE, DEGEN } from "./eval.js";

const SCORE_MAX = 0x7fffffff;
const SCORE_MIN = -SCORE_MAX;
const DOUBLE_WIN = WINVAL * 2;

/** glibc's qsort is a top-down merge sort; comparators here can overflow. */
function msort(list, cmp) {
  if (list.length < 2) return list;
  const half = list.length >> 1;
  const a = msort(list.slice(0, half), cmp);
  const b = msort(list.slice(half), cmp);
  const merged = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) merged.push(cmp(a[i], b[j]) <= 0 ? a[i++] : b[j++]);
  return merged.concat(a.slice(i), b.slice(j));
}

const byKey = (key) => (a, b) => (a[key] === b[key] ? b.loc - a.loc : (b[key] - a[key]) | 0);

/** Puts a stone and marks nearby candidates, as the three search files do. */
function applyMove(grid, captures, loc, player) {
  const own = PLAYER(player);
  const other = OPP(player);
  const save = new Uint8Array(16);
  let caps = captures[player];
  grid[loc] = own;
  for (let dir = 0; dir < 4; dir++) {
    const d = DVEC[dir];
    const fa = (save[dir] = grid[loc + d]);
    const fb = (save[dir + 4] = grid[loc + 2 * d]);
    const ba = (save[dir + 8] = grid[loc - d]);
    const bb = (save[dir + 12] = grid[loc - 2 * d]);
    if (fb === EMPTYB) grid[loc + 2 * d] = EMPTYA;
    if (fa === EMPTYB) grid[loc + d] = EMPTYA;
    else if (fa === other && fb === other && grid[loc + 3 * d] === own) {
      caps++;
      grid[loc + d] = EMPTYA;
      grid[loc + 2 * d] = EMPTYA;
    }
    if (bb === EMPTYB) grid[loc - 2 * d] = EMPTYA;
    if (ba === EMPTYB) grid[loc - d] = EMPTYA;
    else if (ba === other && bb === other && grid[loc - 3 * d] === own) {
      caps++;
      grid[loc - d] = EMPTYA;
      grid[loc - 2 * d] = EMPTYA;
    }
  }
  captures[player] = caps;
  return save;
}

function restore(grid, loc, save) {
  for (let dir = 0; dir < 4; dir++) {
    const d = DVEC[dir];
    grid[loc + d] = save[dir];
    grid[loc + 2 * d] = save[dir + 4];
    grid[loc - d] = save[dir + 8];
    grid[loc - 2 * d] = save[dir + 12];
  }
  grid[loc] = EMPTYA;
}

// --- lmove.c ---------------------------------------------------------------

function endTiny(grid, captures, loc, player, nlcheck) {
  const own = PLAYER(player);
  const other = OPP(player);
  const save = new Uint8Array(16);
  const cappos = [];
  const mycap = [];
  let best = -DOUBLE_WIN;
  grid[loc] = own;
  for (let dir = 0; dir < 4; dir++) {
    const d = DVEC[dir];
    const fa = (save[dir] = grid[loc + d]);
    const fb = (save[dir + 4] = grid[loc + 2 * d]);
    const ba = (save[dir + 8] = grid[loc - d]);
    const bb = (save[dir + 12] = grid[loc - 2 * d]);
    if (fa === other) {
      if (fb === other && grid[loc + 3 * d] === own) {
        mycap.push(loc + d, loc + 2 * d);
        grid[loc + d] = EMPTYA;
        grid[loc + 2 * d] = EMPTYA;
      } else if (ba === own && bb <= 1) cappos.push(loc - 2 * d);
    } else if (fa <= 1 && ba === own && bb === other) cappos.push(loc + d);
    if (ba === other) {
      if (bb === other && grid[loc - 3 * d] === own) {
        mycap.push(loc - d, loc - 2 * d);
        grid[loc - d] = EMPTYA;
        grid[loc - 2 * d] = EMPTYA;
      } else if (fa === own && fb <= 1) cappos.push(loc + 2 * d);
    } else if (ba <= 1 && fa === own && fb === other) cappos.push(loc - d);
  }
  const foe = player ^ 1;
  const score = (cur) => evaluate(grid, captures, cur, foe, CPM | DEGEN);
  for (const cur of cappos) best = Math.max(best, score(cur));
  for (const cur of mycap) best = Math.max(best, score(cur));
  // nlcheck[1..9]; unused entries have loc 0, which is off the board.
  for (let i = 1; i <= 9; i++) {
    const cur = nlcheck.loc[i];
    if (grid[cur] > 1) continue;
    const s = score(cur);
    best = Math.max(best, s);
    if (s >= nlcheck.score[i]) break;
  }
  restore(grid, loc, save);
  return best;
}

function lmove(grid, captures, loc, player) {
  const origCaps = captures[player];
  const save = applyMove(grid, captures, loc, player);
  const foe = player ^ 1;
  const nlcheck = {
    loc: new Int32Array(10),
    score: [SCORE_MAX, SCORE_MIN, SCORE_MIN, SCORE_MIN, SCORE_MIN, SCORE_MIN, SCORE_MIN, SCORE_MIN, SCORE_MIN, SCORE_MIN],
  };
  const capcheck = [];
  const capscore = [];
  let sscheck = [];
  let nscheck = -1;
  let best = -DOUBLE_WIN;
  let bestSscore = -DOUBLE_WIN;
  let bestNsscore = -DOUBLE_WIN;
  let ssNsc = -DOUBLE_WIN;

  for (let cur = LOC_MIN; cur < LOC_MAX; cur++) {
    if (grid[cur] !== EMPTYA) continue;
    const sscore = evaluate(grid, captures, cur, foe, COMPLEX | CPM | OSCORE);
    const nsscore = out.oscore;
    if (nlcheck.score[9] < nsscore) {
      let n;
      for (n = 8; nlcheck.score[n] < nsscore; n--) {
        nlcheck.loc[n + 1] = nlcheck.loc[n];
        nlcheck.score[n + 1] = nlcheck.score[n];
      }
      nlcheck.loc[n + 1] = cur;
      nlcheck.score[n + 1] = nsscore;
    }
    if (sscore >= WINVAL) {
      best = DOUBLE_WIN;
      break;
    } else if (sscore & 0x1e) {
      capcheck.push(cur);
      capscore.push(sscore);
    } else if (sscore > bestSscore || (sscore === bestSscore && sscore > V_FORCE)) {
      if (sscore > bestSscore) {
        sscheck = [];
        bestSscore = sscore;
      }
      sscheck.push(cur);
    }
    if (!(sscore & 0x1e)) {
      if (nsscore > bestNsscore || (nsscore === bestNsscore && sscore > ssNsc)) {
        bestNsscore = nsscore;
        nscheck = cur;
        ssNsc = sscore;
      }
    }
  }

  const consider = (value, cur) => {
    const s = (value - endTiny(grid, captures, cur, foe, nlcheck)) | 0;
    if (s > best) best = s;
  };
  for (let i = capcheck.length - 1; i >= 0; i--) consider(capscore[i], capcheck[i]);
  for (let i = sscheck.length - 1; i >= 0; i--) consider(bestSscore, sscheck[i]);
  if (nscheck !== -1) consider(ssNsc, nscheck);

  captures[player] = origCaps;
  restore(grid, loc, save);
  return best;
}

function endEval(grid, captures, loc, player) {
  const own = PLAYER(player);
  const other = OPP(player);
  const save = new Uint8Array(16);
  let best = -DOUBLE_WIN;
  grid[loc] = own;
  for (let dir = 0; dir < 4; dir++) {
    const d = DVEC[dir];
    const fa = (save[dir] = grid[loc + d]);
    const fb = (save[dir + 4] = grid[loc + 2 * d]);
    const ba = (save[dir + 8] = grid[loc - d]);
    const bb = (save[dir + 12] = grid[loc - 2 * d]);
    if (fa === EMPTYB) grid[loc + d] = EMPTYA;
    else if (fa === other && fb === other && grid[loc + 3 * d] === own) {
      grid[loc + d] = EMPTYA;
      grid[loc + 2 * d] = EMPTYA;
    }
    if (ba === EMPTYB) grid[loc - d] = EMPTYA;
    else if (ba === other && bb === other && grid[loc - 3 * d] === own) {
      grid[loc - d] = EMPTYA;
      grid[loc - 2 * d] = EMPTYA;
    }
  }
  const foe = player ^ 1;
  for (let cur = LOC_MIN; cur < LOC_MAX; cur++) {
    if (grid[cur] === EMPTYA) best = Math.max(best, evaluate(grid, captures, cur, foe, CPM | DEGEN));
  }
  restore(grid, loc, save);
  return best;
}

// --- move.c ----------------------------------------------------------------

function move(grid, captures, loc, player, checkSimple) {
  const origCaps = captures[player];
  const save = applyMove(grid, captures, loc, player);
  const foe = player ^ 1;
  const list = [];
  const sscores = [];
  let best = (-WINVAL * 3 - 1) | 0;

  for (let cur = LOC_MIN; cur < LOC_MAX; cur++) {
    if (grid[cur] !== EMPTYA) continue;
    const sscore = evaluate(grid, captures, cur, foe, COMPLEX);
    const iscore = out.iscore;
    if (sscore >= WINVAL) {
      best = DOUBLE_WIN;
      list.length = 0;
      break;
    } else if (checkSimple || iscore) {
      if (sscore > V_FORCE) {
        const s = (sscore - lmove(grid, captures, cur, foe)) | 0;
        if ((s & 1) === 0 && s > best) {
          best = s;
          if (best >= WINVAL) {
            list.length = 0;
            break;
          }
        }
      } else {
        list.push(cur);
        sscores.push(sscore);
      }
    }
  }

  for (let i = list.length - 1; i >= 0; i--) {
    const s = (sscores[i] - lmove(grid, captures, list[i], foe)) | 0;
    if ((s & 1) === 0 && s > best) {
      best = s;
      if (best >= WINVAL) break;
    }
  }

  captures[player] = origCaps;
  restore(grid, loc, save);
  return best;
}

// --- deeptree.c ------------------------------------------------------------

function deeptree(ctx, loc, level, player) {
  const { grid, captures, rnd } = ctx;
  const origCaps = captures[player];
  const save = applyMove(grid, captures, loc, player);
  const foe = player ^ 1;
  let dtd = [];
  let count = 0;
  let best = -DOUBLE_WIN;

  for (let cur = LOC_MIN; cur < LOC_MAX; cur++) {
    if (grid[cur] !== EMPTYA) continue;
    const evs = evaluate(grid, captures, cur, foe, COMPLEX);
    const iscore = out.iscore;
    if (evs >= WINVAL) {
      best = DOUBLE_WIN;
      count = 1;
      level = 4;
      break;
    }
    const cscore = (evs - move(grid, captures, cur, foe, iscore)) | 0;
    if ((cscore & 1) === 0 && cscore > -WINVAL) {
      if (cscore > best) {
        if (cscore >= WINVAL) {
          best = DOUBLE_WIN;
          count = 1;
          level = 4;
          break;
        }
        best = cscore;
      }
      dtd.push({ loc: cur, iscore, score: cscore, modscore: (cscore + (rnd.int32() & (V_FORCE - 1))) | 0, evscore: evs });
      count++;
    }
  }

  if (count && level > 4) {
    dtd = msort(dtd, byKey("modscore"));
    let simples = level - Math.floor(level / 3);
    let limit = level;
    best = (-WINVAL * 3 - 1) | 0;
    for (let i = 0; i < limit && i < dtd.length; i++) {
      if (!simples && !dtd[i].iscore) {
        limit++;
        continue;
      }
      if (dtd[i].score <= -WINVAL) break;
      simples += (dtd[i].iscore ? 1 : 0) - 1;
      const s = (dtd[i].evscore - deeptree(ctx, dtd[i].loc, level - 1, foe)) | 0;
      if (s > best) best = s;
    }
  }

  captures[player] = origCaps;
  restore(grid, loc, save);
  return best;
}

// --- comp.c ----------------------------------------------------------------

function markCandidates(grid) {
  for (let loc = LOC_MIN; loc < LOC_MAX; loc++) {
    if (grid[loc] > 1) continue;
    grid[loc] = EMPTYB;
    for (const d of DVEC) if (isStone(grid[loc + d])) grid[loc] = EMPTYA;
  }
  for (let loc = LOC_MIN; loc < LOC_MAX; loc++) {
    if (!isStone(grid[loc])) continue;
    for (const d of DVEC) {
      if (grid[loc + d] === grid[loc] && grid[loc + 3 * d] === EMPTYB) grid[loc + 3 * d] = EMPTYA;
    }
  }
}

/**
 * originalHangs: in the last selectMove() call the C program would never have
 * answered (every move loses at level 1, and its unsigned level underflows).
 */
export const lastSearch = { originalHangs: false };

/** The 24 points of the 7x7 ring used for the first player's second stone. */
const RING = [];
for (let y = 6; y <= 12; y++) {
  for (let x = 6; x <= 12; x++) if (x === 6 || x === 12 || y === 6 || y === 12) RING.push(xyLoc(x, y));
}

/**
 * The computer's move for the position in `game`, at `level` 1..9, using the
 * generator `rnd` (see createRnd). The game is not modified. Returns null only
 * on a full board, where the original would loop for ever.
 */
export function selectMove(game, level, rnd = createRnd(Date.now())) {
  const grid = game.grid.slice();
  const captures = game.captures.slice();
  const { player, turn } = game;
  lastSearch.originalHangs = false;

  if (turn === 0 && player === 0) return xyLoc(9, 9);
  if (turn === 1 && player === 0) {
    let loc;
    do {
      loc = RING[rnd.int32() % RING.length];
    } while (grid[loc] > 1);
    return loc;
  }

  const ctx = { grid, captures, rnd };
  for (;;) {
    let movlist = [];
    markCandidates(grid);
    for (let cur = LOC_MIN; cur < LOC_MAX; cur++) {
      if (grid[cur] !== EMPTYA) continue;
      const score = evaluate(grid, captures, cur, player, COMPLEX);
      const iscore = out.iscore;
      const cpmscore = evaluate(grid, captures, cur, player, CPM);
      if (score >= WINVAL) return cur;
      movlist.push({ score, cpmscore, loc: cur, iscore });
    }
    if (movlist.length === 0) return null;
    movlist = msort(movlist, byKey("cpmscore"));

    let kept = [];
    let best = -WINVAL + 1;
    for (const entry of movlist) {
      let s = entry.score;
      const cur = entry.loc;
      if (s < WINVAL) {
        if (level >= 4) {
          s = (s - move(grid, captures, cur, player, entry.iscore)) | 0;
          if (level > 4 && (s & 1) === 0 && s > -WINVAL) {
            if (s > best) {
              if (s >= WINVAL) return cur;
              best = s;
            }
            kept.push({ loc: cur, score: entry.score, cpmscore: (s + (rnd.int32() & (V_FORCE - 1))) | 0, iscore: entry.iscore });
          }
        } else if (level === 3) s = (s - lmove(grid, captures, cur, player)) | 0;
        else if (level === 2) s = (s - endEval(grid, captures, cur, player)) | 0;
      }
      if (level <= 4 && (s & 1) === 0 && s >= best) {
        if (s >= WINVAL) return cur;
        if (s > best) {
          best = s;
          kept = [];
        }
        kept.push({ loc: cur });
      }
    }

    if (!kept.length) {
      // Every move loses: look less far. The original underflows below level 2.
      if (level < 2) {
        lastSearch.originalHangs = true;
        return movlist[0].loc;
      }
      level = (level - 2) | 1;
      continue;
    }
    if (level > 4) {
      let limit = level;
      let simples = level - Math.floor(level / 3);
      best = -WINVAL + 1;
      kept = msort(kept, byKey("cpmscore"));
      if (kept.length === 1 || kept[1].cpmscore <= -WINVAL) return kept[0].loc;
      const finalists = [];
      for (let i = 0; i < limit && i < kept.length; i++) {
        const entry = kept[i];
        if (!simples && !entry.iscore) {
          limit++;
          continue;
        }
        if (entry.cpmscore <= -WINVAL) break;
        simples += (entry.iscore ? 1 : 0) - 1;
        const s = (entry.score - deeptree(ctx, entry.loc, level - 1, player)) | 0;
        if ((s & 1) === 0 && s >= best) {
          if (s > best) {
            if (s >= WINVAL) return entry.loc;
            finalists.length = 0;
            best = s;
          }
          finalists.push(entry);
        }
      }
      if (!finalists.length) {
        level = (level - 2) | 1;
        continue;
      }
      return finalists[rnd.int32() % finalists.length].loc;
    }
    return kept[rnd.int32() % kept.length].loc;
  }
}
