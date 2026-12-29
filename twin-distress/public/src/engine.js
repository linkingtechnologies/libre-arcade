// SPDX-FileCopyrightText: 2003-2004 Keith Frampton
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The rules of Twin Distress 1.1.0, transcribed from twind.c function by
// function (see specs/port-map.md). No DOM. The random generator and the
// clock come from the caller: every call that needs the time takes `now`, in
// milliseconds, and all timers wrap like the original's Uint32.
//
// One pass of the original main loop is:
//   beginFrame(now)  timer, reshuffle, end of level
//   click(...) or togglePause(now)   at most one input
//   endFrame(now)    path drawing and delayed block removal

export const SKILL = Object.freeze({ KIDS: 0, EASY: 1, NORMAL: 2, HARD: 3, VERYHARD: 4, INSANE: 5 });
export const STATUS = Object.freeze({ NORM: 0, HIGH: 1, GONE: 2, GOING: 3 });
export const LINE = Object.freeze({ VER: 0, HOR: 1, UL: 2, UR: 3, LR: 4, LL: 5, NONE: 6 });
export const TICKS = 156;
export const FRAME_MS = 10;

const DIR = { NONE: 0, UP: 1, RIGHT: 2, DOWN: 3, LEFT: 4 };
const LEVEL_TIMES = [770, 690, 620, 560, 500, 450, 410, 370, 340, 310, 290];
const BONUS = [0, 5, 10, 15, 25];
const PATH_TABLE = [
  [0, 0, 0, 0, 0],
  [0, LINE.VER, LINE.LR, 0, LINE.LL],
  [0, LINE.UL, LINE.HOR, LINE.LL, 0],
  [0, 0, LINE.UR, LINE.VER, LINE.UL],
  [0, LINE.UR, 0, LINE.LR, LINE.HOR],
];

/** mulberry32 returning a 31-bit integer, the range of glibc's rand(). */
export function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) >>> 1;
  };
}

/** The turn limit the "Skill Level" menu entry sets: 3 on Easy, else 2. */
export const maxTurnsFor = (skill) => (skill === SKILL.EASY ? 3 : 2);

export class Game {
  constructor({ skill = SKILL.NORMAL, gravity = false, rand = createRng(Date.now()), maxTurns = maxTurnsFor(skill) } = {}) {
    this.skill = skill;
    this.gravity = gravity;
    this.rand = rand;
    this.maxTurns = maxTurns;
    this.events = [];
    this.grid = [];
    for (let x = 0; x < 12; x++) {
      this.grid.push([]);
      for (let y = 0; y < 12; y++) this.grid[x].push({ status: STATUS.GONE, color: 0, lr: 0 });
    }
    this.eliminated = Array.from({ length: 50 }, () => ({ x: 0, y: 0, x2: 0, y2: 0 }));
    this.score = 0;
    this.noWrongMoves = 0;
    this.highx = 0;
    this.highy = 0;
    this.turns = 0;
    this.bestTime = 500000;
    this.level = 1;
    this.levelIndex = 0;
    this.levelTime = 0;
    this.stopTimer = 0;
    this.addedTime = 0;
    this.over = false;
    this.startLevel();
  }

  /** 1 + (int)(max * rand() / (RAND_MAX + 1.0)), with the original's float rounding. */
  rnd(max) {
    const product = Math.fround(Math.fround(max) * Math.fround(this.rand()));
    return 1 + Math.trunc(product / 2147483648);
  }

  // ---- levels ---------------------------------------------------------

  startLevel() {
    if (this.levelIndex && ((this.stopTimer + this.addedTime) >>> 0) < this.bestTime) {
      this.bestTime = (this.stopTimer + this.addedTime) >>> 0;
    }
    if (this.level > 11) this.levelTime -= 10;
    else this.levelTime = LEVEL_TIMES[this.levelIndex];
    this.createRandomGrid();
    this.levelStarted = false;
    this.startTimer = 0;
    this.blockNum = 0;
    this.erased = 0;
    this.paused = false;
    this.pausedTime = 0;
    this.skippedTime = 0;
    this.combos = 0;
    this.bonusScore = 0;
    this.sets = 0;
    this.addedTime = 0;
    this.noMatching = 0;
    this.randomBlockTime = 0;
    this.noWrongMoves += 10;
    this.lastColor = -1;
    this.elapsed = 0;
    this.tempTime = 0;
    this.path = [];
  }

  createRandomGrid() {
    const g = this.grid;
    for (let x = 0; x < 12; x++) {
      for (let y = 0; y < 12; y++) {
        if (x === 0 || y === 0 || x === 11 || y === 11) g[x][y].status = STATUS.GONE;
        else {
          g[x][y].status = STATUS.NORM;
          g[x][y].color = x - 1;
          g[x][y].lr = this.rnd(2) - 1;
        }
      }
    }
    for (let x = 0; x < 10; x++) {
      for (let y = 0; y < 10; y++) {
        const nx = this.rnd(10) - 1;
        const ny = this.rnd(10) - 1;
        const save = g[x + 1][y + 1].color;
        g[x + 1][y + 1].color = g[nx + 1][ny + 1].color;
        g[nx + 1][ny + 1].color = save;
      }
    }
  }

  /** Very Hard and Insane: colours and L/R marks move among the blocks left. */
  randomizeBlocks() {
    const existing = [];
    for (let x = 1; x < 11; x++) {
      for (let y = 1; y < 11; y++) {
        const c = this.grid[x][y];
        if (c.status < STATUS.GONE) existing.push({ x, y, color: c.color, lr: c.lr });
      }
    }
    for (let i = 0; i < existing.length; i++) {
      const j = this.rnd(existing.length) - 1;
      const { color, lr } = existing[i];
      existing[i].color = existing[j].color;
      existing[j].color = color;
      existing[i].lr = existing[j].lr;
      existing[j].lr = lr;
    }
    for (const e of existing) {
      this.grid[e.x][e.y].color = e.color;
      this.grid[e.x][e.y].lr = e.lr;
    }
  }

  // ---- the main loop --------------------------------------------------

  beginFrame(now) {
    if (this.over) return;
    this.elapsed = (now - ((this.startTimer + this.pausedTime) >>> 0)) >>> 0;
    // as in the original, the reshuffle does not look at `paused`
    if (this.elapsed > this.randomBlockTime && this.skill > SKILL.HARD && this.levelStarted) {
      if (this.randomBlockTime > 0) {
        this.randomizeBlocks();
        this.events.push({ type: 'shuffle' });
      }
      this.randomBlockTime = (this.randomBlockTime + 15000 + this.rnd(5000)) >>> 0;
    }
    if (!this.levelStarted || this.paused) return;
    const cleared = this.blockNum === 50 && Math.trunc(this.stopTimer / this.levelTime) < TICKS;
    if (cleared) {
      if (this.erased === 50) {
        this.finishLevel();
        this.startLevel();
        this.beginFrame(now);
      }
    } else if (Math.trunc(this.elapsed / this.levelTime) > TICKS - 1) {
      this.over = true;
      this.events.push({ type: 'over', level: this.level, score: this.score, bestTime: this.bestTime });
    }
  }

  /** apply_bonus_score(): the three bonuses, in the order they are counted up. */
  finishLevel() {
    const ticks = Math.max(0, TICKS - Math.trunc(((this.stopTimer + this.skippedTime) >>> 0) / this.levelTime));
    const before = this.score;
    const combo = this.bonusScore;
    this.score += ticks + combo;
    this.bonusScore = 0;
    let noWrong = 0;
    if (this.noWrongMoves > 0) {
      noWrong = 40 + this.noWrongMoves;
      this.score += noWrong;
    }
    if (ticks + combo + noWrong > 0) this.sound('apply');
    this.events.push({ type: 'level', level: this.level, before, ticks, combo, noWrong, score: this.score });
    this.level++;
    if (this.levelIndex !== 12) this.levelIndex++;
  }

  /** A click on column x, row y (1..10). `button` is 'L' or 'R'. */
  click(x, y, button, now) {
    if (this.over || this.paused) return;
    if (!this.levelStarted) {
      this.startTimer = now >>> 0;
      this.pausedTime = 0;
      this.levelStarted = true;
    }
    const before = this.path.length;
    this.changeGrid(x, y, button, now);
    if (this.path.length !== before) {
      this.updateScoreAndBonus(now);
      this.grid[x][y].status = STATUS.GOING;
      this.grid[this.highx][this.highy].status = STATUS.GOING;
      this.highx = 0;
      this.highy = 0;
      this.turns = 0;
    }
  }

  togglePause(now) {
    if (this.over) return;
    if (!this.paused) {
      this.tempTime = now >>> 0;
      this.paused = true;
    } else {
      this.pausedTime = (this.pausedTime + now - this.tempTime) >>> 0;
      this.paused = false;
    }
    this.sound('option');
  }

  endFrame(now) {
    if (this.over) return;
    const block = this.duePath(now);
    if (block !== null) {
      this.erased++;
      this.erasePath(block);
    }
  }

  /** show_path(): marks the line pieces that are due, returns the first due end. */
  duePath(now) {
    for (const p of this.path) {
      if (now >>> 0 > p.blitTime && p.x !== -1) {
        if (p.direction !== LINE.NONE) p.shown = true;
        else return p.blockNum;
      }
    }
    return null;
  }

  erasePath(blockNum) {
    let count = 0;
    let first = null;
    for (const p of this.path) {
      // An entry already erased (x = -1) can carry the same block number after
      // a penalty. twind.c then reads grid[-1]; here it is skipped.
      if (p.blockNum === blockNum && p.x !== -1) {
        if (this.skill >= SKILL.HARD || this.gravity) {
          if (!first) first = { blitTime: p.blitTime, x: p.x, y: p.y };
          else if (first.blitTime === p.blitTime) {
            const [y, y2] = this.addGravity(first.x, first.y, p.x, p.y);
            first.y = y;
            this.keepTrack(first.x, y, p.x, y2);
          }
        }
        const cell = this.grid[p.x][p.y];
        if (cell.status === STATUS.GOING) cell.status = STATUS.GONE;
        count++;
        p.x = -1;
        this.sound('eliminate');
      } else if (p.x === -1) count++;
    }
    if (count === this.path.length) this.path = [];
  }

  // ---- moves ----------------------------------------------------------

  changeGrid(x, y, button, now) {
    const g = this.grid;
    if (g[x][y].status >= STATUS.GONE) {
      if (this.highx === 0 || this.skill < SKILL.HARD) return;
      this.wrongMovePenalty();
      this.sound('wrong');
      this.unhighlight(this.highx, this.highy);
      return;
    }
    if (this.skill === SKILL.INSANE && ((button === 'L' && g[x][y].lr === 1) || (button === 'R' && g[x][y].lr === 0))) {
      this.wrongMovePenalty();
      this.sound('wrong');
      if (this.highx !== 0) this.unhighlight(this.highx, this.highy);
      else {
        this.combos = 0;
        this.sets = 0;
        this.lastColor = -1;
      }
      return;
    }
    if (this.highx === 0) {
      g[x][y].status = STATUS.HIGH;
      this.highx = x;
      this.highy = y;
      return;
    }
    const differ = g[x][y].color !== g[this.highx][this.highy].color;
    if ((x === this.highx && y === this.highy) || differ) {
      if (this.skill > SKILL.NORMAL && g[x][y].color !== g[this.highx][this.highy].color) this.wrongMovePenalty();
      this.unhighlight(x, y);
      return;
    }
    const dx = Math.abs(x - this.highx);
    const dy = Math.abs(y - this.highy);
    if (this.skill === SKILL.KIDS || dx + dy === 1) {
      this.updateScoreAndBonus(now);
      this.setStopTimer(now);
      this.blockNum++;
      this.erased++;
      this.eliminateBlocks(x, y);
    } else if (this.enclosed(x, y) || this.enclosed(this.highx, this.highy)) {
      if (this.skill > SKILL.NORMAL) this.wrongMovePenalty();
      this.unhighlight(x, y);
    } else {
      const before = this.path.length;
      this.firstBlock = false;
      this.legalMove(x, y, DIR.NONE, DIR.NONE, now);
      if (this.path.length !== before) this.finishPath(x, y, before, now);
      else {
        if (this.skill > SKILL.NORMAL) this.wrongMovePenalty();
        this.unhighlight(x, y);
      }
    }
  }

  enclosed(x, y) {
    const g = this.grid;
    return g[x - 1][y].status < STATUS.GONE && g[x + 1][y].status < STATUS.GONE &&
      g[x][y - 1].status < STATUS.GONE && g[x][y + 1].status < STATUS.GONE;
  }

  addPath(x, y, direction) {
    this.path.push({ x, y, direction, blitTime: 0, blockNum: 0, shown: false });
  }

  finishPath(x, y, start, now) {
    this.addPath(x, y, LINE.NONE);
    const path = this.path;
    const end = path.length - 1;
    // create_path(): turn travel directions into line pieces
    for (let i = end - 1; i > start; i--) path[i].direction = PATH_TABLE[path[i - 1].direction][path[i].direction];
    path[start].direction = LINE.NONE;
    let time = now >>> 0;
    for (let i = start + 1; i < end; i++) {
      path[i].blitTime = time;
      path[i].blockNum = this.blockNum;
      if (!this.gravity) time += 40;
    }
    path[start].blitTime = time + (this.gravity ? 70 : 20);
    path[start].blockNum = this.blockNum;
    path[end].blitTime = path[start].blitTime;
    path[end].blockNum = path[start].blockNum;
    this.events.push({ type: 'path', cells: path.slice(start).map((p) => [p.x, p.y]) });
  }

  /**
   * The original depth-first search from the second block back to the first,
   * limited to maxTurns turns. It finds a path, not always the shortest one.
   */
  legalMove(x, y, dir, prev, now) {
    const turned = dir !== prev && prev !== DIR.NONE;
    if (turned) this.turns++;
    if (x === this.highx && y === this.highy) {
      this.setStopTimer(now);
      this.firstBlock = true;
      this.blockNum++;
      return;
    }
    if (dir !== DIR.NONE && this.grid[x][y].status < STATUS.GONE) {
      if (turned) this.turns--;
      return;
    }
    for (const d of this.searchOrder(x, y)) {
      let nx = x;
      let ny = y;
      let back;
      if (d === DIR.UP) {
        if (dir === DIR.DOWN || y === 0) continue;
        ny--;
        back = DIR.DOWN;
      } else if (d === DIR.RIGHT) {
        if (dir === DIR.LEFT || x === 11) continue;
        nx++;
        back = DIR.LEFT;
      } else if (d === DIR.DOWN) {
        if (dir === DIR.UP || y === 11) continue;
        ny++;
        back = DIR.UP;
      } else {
        if (dir === DIR.RIGHT || x === 0) continue;
        nx--;
        back = DIR.RIGHT;
      }
      if (this.turns === this.maxTurns && dir !== d) continue;
      const before = this.path.length;
      this.legalMove(nx, ny, d, dir, now);
      if (this.path.length !== before || this.firstBlock) {
        this.addPath(nx, ny, back);
        return;
      }
    }
    if (turned) this.turns--;
  }

  searchOrder(x, y) {
    const hx = this.highx;
    const hy = this.highy;
    const { UP, RIGHT, DOWN, LEFT } = DIR;
    if (y === hy) return x < hx ? [RIGHT, UP, DOWN, LEFT] : [LEFT, UP, DOWN, RIGHT];
    if (x === hx) return y < hy ? [DOWN, LEFT, RIGHT, UP] : [UP, LEFT, RIGHT, DOWN];
    const flat = Math.abs(x - hx) < Math.abs(y - hy);
    if (x > hx && y > hy) return flat ? [LEFT, UP, RIGHT, DOWN] : [UP, LEFT, DOWN, RIGHT];
    if (x < hx && y > hy) return flat ? [RIGHT, UP, LEFT, DOWN] : [UP, RIGHT, DOWN, LEFT];
    if (x < hx && y < hy) return flat ? [RIGHT, DOWN, LEFT, UP] : [DOWN, RIGHT, UP, LEFT];
    return flat ? [LEFT, DOWN, RIGHT, UP] : [DOWN, LEFT, UP, RIGHT];
  }

  eliminateBlocks(x, y) {
    this.grid[x][y].status = STATUS.GONE;
    this.grid[this.highx][this.highy].status = STATUS.GONE;
    const [ny, hy] = this.addGravity(x, y, this.highx, this.highy);
    this.highy = hy;
    this.keepTrack(x, ny, this.highx, this.highy);
    this.events.push({ type: 'removed' });
    this.sound('eliminate');
    this.highx = 0;
    this.highy = 0;
    this.turns = 0;
  }

  unhighlight(x, y) {
    this.grid[this.highx][this.highy].status = STATUS.NORM;
    if (x !== this.highx || y !== this.highy) {
      this.combos = 0;
      this.sets = 0;
      this.noWrongMoves = 0;
      this.lastColor = -1;
      this.sound('wrong');
    }
    this.highx = 0;
    this.highy = 0;
    this.turns = 0;
  }

  setStopTimer(now) {
    const from = (this.startTimer + this.skippedTime + this.pausedTime) >>> 0;
    this.stopTimer = now >>> 0 < from ? 0 : ((now >>> 0) - from) >>> 0;
  }

  updateScoreAndBonus(now) {
    this.score++;
    const color = this.grid[this.highx][this.highy].color;
    if (this.lastColor === color) {
      this.combos++;
      this.bonusScore += BONUS[this.combos];
      if (this.combos === 4) {
        // all five pairs of one colour: five ticks go back on the clock
        this.combos = 0;
        this.noMatching = 0;
        this.bonusScore += 10 * this.sets;
        this.sets++;
        const give = this.levelTime * 5;
        if (this.blockNum !== 50) this.addedTime = (this.addedTime + give) >>> 0;
        this.pausedTime = (this.pausedTime + give) >>> 0;
        const time = now >>> 0;
        const from = (this.startTimer + this.pausedTime) >>> 0;
        if (time < from && this.startTimer < 4e9) {
          if (this.blockNum !== 50) this.addedTime = (this.addedTime - (from - time)) >>> 0;
          this.pausedTime = (this.pausedTime - (from - time)) >>> 0;
        }
        this.events.push({ type: 'set' });
      }
    } else {
      this.noMatching++;
      if (this.noMatching > 1) this.sets = 0;
      this.combos = 0;
    }
    this.lastColor = color;
  }

  // ---- Hard and above -------------------------------------------------

  keepTrack(x, y, x2, y2) {
    if (this.skill < SKILL.HARD) return;
    const e = this.eliminated[this.erased - 1];
    e.x = x;
    e.y = y;
    e.x2 = x2;
    e.y2 = y2;
  }

  wrongMovePenalty() {
    this.noWrongMoves = 0;
    this.score--;
    this.startTimer = (this.startTimer - this.levelTime) >>> 0;
    this.skippedTime = (this.skippedTime + this.levelTime) >>> 0;
    this.events.push({ type: 'penalty' });
    if (this.erased <= 0) {
      this.startTimer = (this.startTimer - this.levelTime * 2) >>> 0;
      this.skippedTime = (this.skippedTime + this.levelTime * 2) >>> 0;
      this.score -= 2;
      return;
    }
    const e = this.eliminated;
    const g = this.grid;
    if (this.erased > 1) {
      for (let i = 0; i < this.erased; i++) {
        const a = this.rnd(this.erased) - 1;
        const b = this.rnd(this.erased) - 1;
        const { x, y, x2, y2 } = e[i];
        e[i].x = e[a].x;
        e[i].y = e[a].y;
        e[i].x2 = e[b].x2;
        e[i].y2 = e[b].y2;
        e[a].x = x;
        e[a].y = y;
        e[b].x2 = x2;
        e[b].y2 = y2;
      }
    }
    let { x, y, x2, y2 } = e[this.erased - 1];
    if (g[x][y].color !== g[x2][y2].color) {
      const save = g[x2][y2].color;
      const replace = g[x][y].color;
      g[x2][y2].color = replace;
      for (let i = 0; i < this.erased; i++) {
        const c = g[e[i].x2][e[i].y2];
        if (c.color === replace) {
          c.color = save;
          break;
        }
      }
    }
    [y, y2] = this.addGravityForPutBack(x, y, x2, y2);
    g[x][y].status = STATUS.NORM;
    g[x2][y2].status = STATUS.NORM;
    this.erased--;
    this.blockNum--;
  }

  // ---- gravity --------------------------------------------------------

  /** Lets the columns fall into the two removed cells; returns where the holes end up. */
  addGravity(x, y, x2, y2) {
    if (!this.gravity) return [y, y2];
    const ys = [y, y2];
    const xs = [x, x2];
    const order = x === x2 && y > y2 ? [1, 0] : [0, 1];
    for (const n of order) {
      const column = this.grid[xs[n]];
      let i = ys[n];
      const temp = { ...column[i] };
      while (i > 1) {
        if (column[i - 1].status > STATUS.HIGH) break;
        Object.assign(column[i], column[i - 1]);
        i--;
      }
      ys[n] = i;
      Object.assign(column[i], temp);
    }
    return ys;
  }

  addGravityForPutBack(x, y, x2, y2) {
    if (!this.gravity || this.erased <= 1) return [y, y2];
    const ys = [y, y2];
    const xs = [x, x2];
    const order = x === x2 && y < y2 ? [1, 0] : [0, 1];
    for (const n of order) {
      const tx = xs[n];
      const ty = ys[n];
      const column = this.grid[tx];
      const temp = { ...column[ty] };
      let i = ty + 1;
      while (i < 11 && column[i].status >= STATUS.GONE) i++;
      i--;
      Object.assign(column[ty], column[i]);
      Object.assign(column[i], temp);
      for (let j = 0; j < this.erased - 1; j++) {
        const e = this.eliminated[j];
        const first = e.x === tx && e.y === i;
        if (first || (e.x2 === tx && e.y2 === i)) {
          if (first) e.y = ty;
          else e.y2 = ty;
          break;
        }
      }
      ys[n] = i;
      column[i].status = STATUS.NORM;
    }
    return ys;
  }

  // ---- helpers for the page -------------------------------------------

  sound(name) {
    this.events.push({ type: 'sound', name });
  }

  takeEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  /** Milliseconds used on the level's clock (frozen while paused). */
  used(now) {
    if (!this.levelStarted) return 0;
    const at = this.paused ? this.tempTime : now >>> 0;
    return (at - ((this.startTimer + this.pausedTime) >>> 0)) | 0;
  }

  get blocksLeft() {
    let n = 0;
    for (let x = 1; x < 11; x++) for (let y = 1; y < 11; y++) if (this.grid[x][y].status < STATUS.GONE) n++;
    return n;
  }
}
