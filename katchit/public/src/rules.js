// SPDX-FileCopyrightText: 1999 Pascal Georges
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// JavaScript port of Katchit 0.2: game.cpp and the turn logic of katchit.cpp.
// The quirks of the original are kept on purpose; see specs/port-map.md.

export const LAND = 0, WATER = 1, BOMB = 2;
export const PLAYER = 0, TARGET = 1, BLUE = 2, YELLOW = 3, ORANGE = 4, BONUS1 = 5, BONUS2 = 6, BONUS3 = 7, PENGUIN = 8;
export const EASY = 0, NORMAL = 1, HARD = 2;

const ENEMIES = [5, 10, 15];
const BONUSES = [5, 3, 1];
const PERCENT_OF_LAND = 65;
const BONUS_GAIN = {
  [BONUS1]: { score: 100, ground: 1, bomb: 1 },
  [BONUS2]: { score: 200, ground: 3, bomb: 1 },
  [BONUS3]: { score: 400, ground: 5, bomb: 2 },
};
const STEPS = { 1: [-1, 1], 2: [0, 1], 3: [1, 1], 4: [-1, 0], 5: [0, 0], 6: [1, 0], 7: [-1, -1], 8: [0, -1], 9: [1, -1] };

/** A replacement for the C library's rand(): integers in [0, 2^31 - 128]. */
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state ^ (state << 13)) >>> 0;
    state = (state ^ (state >>> 17)) >>> 0;
    state = (state ^ (state << 5)) >>> 0;
    return Math.min(state >>> 1, 2147483520);
  };
}

export class Session {
  constructor({ seed = 1, difficulty = NORMAL, width = 20, height = 20, level = 1 } = {}) {
    this.random = makeRandom(seed);
    this.difficulty = difficulty;
    this.width = width;
    this.height = height;
    this.level = level;
    this.carried = { score: 0, water: 0, land: 0, bomb: 0 };
    this.newLevel();
  }

  // RAND_A_B(a, b) of the original: a + floor(b * rand / 2^31), with the product in single precision.
  rand(a, b) {
    return a + Math.trunc(Math.fround(Math.fround(b) * Math.fround(this.random())) / 2147483648);
  }

  /** "New game" of the menu. */
  startOver() {
    this.level = 1;
    this.carried = { score: 0, water: 0, land: 0, bomb: 0 };
    this.newLevel();
  }

  /** Katchit::newGame: also what changing an option does, from the start of the level. */
  newLevel() {
    this.score = this.carried.score;
    this.stock = [3 + this.carried.water, 3 + this.carried.land, 1 + this.carried.bomb];
    this.action = 0;
    this.generate();
  }

  generate() {
    const { width, height, level } = this;
    let enemyCount = ENEMIES[this.difficulty] + level - 1;
    const bonusCount = Math.max(2, BONUSES[this.difficulty] + 1 - level);
    this.board = Array.from({ length: height }, () => new Array(width).fill(LAND));
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        this.board[y][x] = this.rand(1, 100) > PERCENT_OF_LAND + level ? WATER : LAND;
      }
    }

    let x = this.rand(0, width);
    this.player = { x, y: height - 1 };
    this.board[height - 1][x] = LAND;
    this.target = { x, y: height - 1, visible: false };

    x = this.rand(0, width);
    this.penguin = { x, y: 0 };
    this.board[0][x] = LAND;

    this.bonuses = [];
    this.enemies = [];
    const freeLand = (rows) => {
      let px, py;
      do {
        px = this.rand(0, width);
        py = this.rand(0, rows);
      } while (this.isOccupied(px, py) || this.board[py][px] !== LAND);
      return { x: px, y: py };
    };
    for (let i = 0; i < bonusCount; i++) {
      const at = freeLand(height);
      this.bonuses.push({ type: BONUS1 + this.rand(1, 3) - 1, ...at });
    }
    this.enemies.push({ type: ORANGE, ...freeLand(height - 5) });
    for (let i = 0; i < enemyCount; i++) {
      const at = freeLand(height - 5);
      const r = this.rand(1, 10);
      this.enemies.push({ type: r <= 5 ? BLUE : r <= 9 ? YELLOW : ORANGE, ...at });
    }
  }

  isOccupied(x, y) {
    const here = (o) => o.x === x && o.y === y;
    return here(this.player) || here(this.penguin) || this.bonuses.some(here) || this.enemies.some(here);
  }

  /**
   * One key of the original. `key` is '1'..'9' (keypad), 'target', 'action' (cycle) or 'do'.
   * Returns { changed, moved, outcome } where outcome is '', 'over' or 'won'. After 'over' or
   * 'won' the next board is already in place, as in the original once its dialog is closed.
   */
  press(key) {
    const result = { changed: false, moved: false, outcome: '' };
    if (key === 'action') {
      this.action = (this.action + 1) % 3;
      result.changed = true;
      return result;
    }
    if (key === 'target') {
      if (!this.target.visible) Object.assign(this.target, { x: this.player.x, y: this.player.y });
      this.target.visible = !this.target.visible;
      result.changed = true;
      return result;
    }
    if (key === 'do') {
      result.changed = this.target.visible && this.doAction();
      return result;
    }
    const step = STEPS[key];
    if (!step) return result;
    if (this.target.visible) {
      this.targetMove(...step);
      result.changed = true;
      return result;
    }
    this.state = '';
    if (!this.playerMove(...step)) return result;
    result.changed = result.moved = true;
    this.collectAfterPlayer();
    if (this.finish(result)) return result;
    this.enemyTurn();
    if (this.enemies.some((e) => e.x === this.player.x && e.y === this.player.y)) this.state = 'over';
    this.finish(result);
    return result;
  }

  finish(result) {
    if (!this.state) return false;
    result.outcome = this.state;
    // The board as it stood when the game ended, for the screen behind the message.
    result.last = {
      board: this.board, player: this.player, penguin: this.penguin, target: this.target,
      enemies: this.enemies, bonuses: this.bonuses, score: this.score, level: this.level, stock: this.stock, action: this.action,
    };
    this.state = '';
    if (result.outcome === 'over') {
      this.startOver();
    } else {
      this.level++;
      const [water, land, bomb] = this.stock;
      this.carried = { score: this.score, water, land, bomb };
      this.newLevel();
    }
    return true;
  }

  playerMove(dx, dy) {
    let { x, y } = this.player;
    if (dx === 0 && dy === 0) return false;
    // Each axis is clamped on its own, so a diagonal into an edge slides along it.
    if (x + dx >= 0 && x + dx < this.width) x += dx;
    if (y + dy >= 0 && y + dy < this.height) y += dy;
    if (x === this.player.x && y === this.player.y) return false;
    if (this.board[y][x] === WATER) return false;
    this.player = { x, y };
    if (this.board[y][x] === BOMB) this.state = 'over';
    return true;
  }

  targetMove(dx, dy) {
    let { x, y } = this.player;
    if (dx === 0 && dy === 0) return;
    if (x + dx >= 0 && x + dx < this.width) x += dx;
    if (y + dy >= 0 && y + dy < this.height) y += dy;
    Object.assign(this.target, { x, y });
  }

  /** Water, land or a mine on the targeted square. Costs no turn. */
  doAction() {
    const { x, y } = this.target;
    const ground = this.board[y][x];
    const wanted = [WATER, LAND, BOMB][this.action];
    if (this.isOccupied(x, y) || this.stock[this.action] <= 0) return false;
    if (this.action === 2 ? ground !== LAND : ground === wanted) return false;
    this.board[y][x] = wanted;
    this.stock[this.action]--;
    return true;
  }

  collectAfterPlayer() {
    const { x, y } = this.player;
    for (let i = 0; i < this.bonuses.length; i++) {
      const b = this.bonuses[i];
      if (b.x !== x || b.y !== y) continue;
      const gain = BONUS_GAIN[b.type];
      this.score += gain.score;
      this.stock[0] += gain.ground;
      this.stock[1] += gain.ground;
      this.stock[2] += gain.bomb;
      this.bonuses.splice(i, 1);
    }
    if (this.enemies.some((e) => e.x === x && e.y === y)) {
      this.state = 'over';
      return;
    }
    if (this.penguin.x === x && this.penguin.y === y) this.state = 'won';
  }

  /**
   * Walled in: no key moves the player and no land is left to fill a square with. Since no key
   * passes the turn, nothing else can happen. Not in the original, which just stays there;
   * the page asks this to say so.
   */
  isStuck() {
    if (this.stock[1] > 0) return false;
    const { x, y } = this.player;
    return Object.values(STEPS).every(([dx, dy]) => {
      const px = x + dx >= 0 && x + dx < this.width ? x + dx : x;
      const py = y + dy >= 0 && y + dy < this.height ? y + dy : y;
      return (px === x && py === y) || this.board[py][px] === WATER;
    });
  }

  possibleMoves(x, y) {
    const moves = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const px = x + dx, py = y + dy;
        if (px >= 0 && px < this.width && py >= 0 && py < this.height && !this.isOccupied(px, py)
          && (this.board[py][px] === LAND || this.board[py][px] === BOMB)) moves.push({ x: px, y: py });
      }
    }
    return moves;
  }

  closestToPlayer(moves) {
    let best = 0;
    let dist = 1000000;
    moves.forEach((m, j) => {
      const d = Math.sqrt((m.x - this.player.x) ** 2 + (m.y - this.player.y) ** 2);
      // The original keeps the distance in a float, which decides which of two equal moves wins.
      if (dist >= d) {
        dist = Math.fround(d);
        best = j;
      }
    });
    return moves[best];
  }

  enemyTurn() {
    // Not a for-of: removing an enemy that stepped on a mine makes the next one miss its turn.
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (enemy.type === BLUE && this.rand(1, 3) === 1) continue;
      if (Math.abs(this.player.x - enemy.x) <= 1 && Math.abs(this.player.y - enemy.y) <= 1) {
        // Straight onto the player, whatever lies between.
        enemy.x = this.player.x;
        enemy.y = this.player.y;
        continue;
      }
      const moves = this.possibleMoves(enemy.x, enemy.y);
      if (moves.length > 0) {
        let random = true;
        if (enemy.type === YELLOW) random = this.rand(1, 100) > 15;
        if (enemy.type === ORANGE) random = this.rand(1, 100) > 90;
        const to = random ? moves[this.rand(0, moves.length)] : this.closestToPlayer(moves);
        enemy.x = to.x;
        enemy.y = to.y;
      }
      if (this.board[enemy.y][enemy.x] === BOMB) {
        this.board[enemy.y][enemy.x] = WATER;
        this.enemies.splice(i, 1);
      }
    }
  }
}
