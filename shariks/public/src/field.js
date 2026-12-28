// SPDX-FileCopyrightText: 2003-2014 Mikhail Kryshen
// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later
//
// JavaScript port (2026) of Field, Sharik, Player, Keyboarder, TailSharik,
// CrazySharik and Vector2D from Shariks 0.3.0. All arithmetic that is `float`
// in Java is rounded with Math.fround after every operation, and the random
// numbers are drawn in the original order, so a seeded game is bit-identical.

const f = Math.fround;

export const GAME_NOT_STARTED = -1;
export const GAME_PAUSED = 0;
export const GAME_MENU = 1;
export const GAME_FINISHED = 2;
export const GAME_RUNNING = 3;

const WINNER_CHECK_TIME = 1000000000; // 1 s, in ns
const BORDER_VERTICAL = -1;
const BORDER_HORIZONTAL = -2;

const NORTH = 0;
const DRIVING_FORCE = 18;
const P_DRIVING_FORCE = f(DRIVING_FORCE / f(Math.sqrt(2)));
// Force per direction: N, NE, E, SE, S, SW, W, NW.
const DIRECTION_FORCES = [
  [0, -DRIVING_FORCE],
  [P_DRIVING_FORCE, -P_DRIVING_FORCE],
  [DRIVING_FORCE, 0],
  [P_DRIVING_FORCE, P_DRIVING_FORCE],
  [0, DRIVING_FORCE],
  [-P_DRIVING_FORCE, P_DRIVING_FORCE],
  [-DRIVING_FORCE, 0],
  [-P_DRIVING_FORCE, -P_DRIVING_FORCE],
];

const ROPE_MAX_LENGTH = 100;
const ROPE_MIN_LENGTH = 10;
const ROPE_STRENGTH = f(0.05);

export const RADIUS = { player: 12, tail: 7, crazy: 17 };

// Java key codes per control set, in the order N, E, S, W.
export const KEY_SETS = [
  [38, 39, 40, 37], // arrows
  [80, 222, 59, 76], // P ' ; L
  [89, 74, 72, 71], // Y J H G
  [87, 68, 83, 65], // W D S A
];

class Sharik {
  constructor(field, kind, mass, radius, drag, look) {
    this.field = field;
    this.kind = kind;
    this.m = mass;
    this.r = radius;
    this.drag = drag;
    this.look = look;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.cid = 0;
    this.ct = 0;
  }

  getDrivingForce() {
    return { x: 0, y: 0 };
  }

  getAttractingForce() {
    return { x: 0, y: 0 };
  }
}

export class Player extends Sharik {
  constructor(field, color, name) {
    super(field, "player", 34000, RADIUS.player, 10, { color });
    this.name = name;
    this.orientation = NORTH;
  }

  getDirection() {
    return -1;
  }

  getDrivingForce() {
    const force = super.getDrivingForce();
    const direction = this.getDirection();
    if (direction < 0) return force;
    this.orientation = direction;
    const [dx, dy] = DIRECTION_FORCES[direction];
    force.x = f(force.x + dx);
    force.y = f(force.y + dy);
    return force;
  }
}

export class Keyboarder extends Player {
  constructor(field, color, name, keys) {
    super(field, color, name);
    this.keys = keys;
    this.direction = -1;
  }

  getDirection() {
    return this.direction;
  }

  keyCodeToDirection(keyCode) {
    const i = KEY_SETS[this.keys].indexOf(keyCode);
    return i < 0 ? -1 : i * 2;
  }

  keyPressed(keyCode) {
    const d = this.keyCodeToDirection(keyCode);
    if (d < 0) return;
    if (this.direction < 0) this.direction = d;
    else if ((d + 2) % 8 === this.direction) this.direction = (d + 1) % 8;
    else if ((this.direction + 2) % 8 === d) this.direction = (this.direction + 1) % 8;
    else this.direction = d;
  }

  keyReleased(keyCode) {
    if (this.direction < 0) return;
    const d = this.keyCodeToDirection(keyCode);
    if (d < 0) return;
    if (this.direction === d) this.direction = -1;
    else if ((d + 1) % 8 === this.direction) this.direction = (this.direction + 1) % 8;
    else if ((this.direction + 1) % 8 === d) this.direction = (this.direction + 7) % 8;
  }
}

export class TailSharik extends Sharik {
  constructor(field) {
    super(field, "tail", 1000, RADIUS.tail, 7, field.nobody.look);
    this.link = null;
    this.linked = false;
  }

  getAttractingForce(s) {
    const force = super.getAttractingForce();
    if ((s === this.link || this.link === null) && !(s.kind === "tail" && s.link === this)) {
      let dx = f(this.x - s.x);
      let dy = f(this.y - s.y);
      if (f(f(dx * dx) + f(dy * dy)) < ROPE_MAX_LENGTH * ROPE_MAX_LENGTH
        && this.field.random.nextInt() % 10000 !== 0) {
        const rest = f(f(this.r + s.r) + ROPE_MIN_LENGTH);
        const length = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));
        dx = f(dx - f(f(dx / length) * rest));
        dy = f(dy - f(f(dy / length) * rest));
        force.x = f(force.x + f(dx * ROPE_STRENGTH));
        force.y = f(force.y + f(dy * ROPE_STRENGTH));
        this.link = s;
        this.look = s.look;
      } else {
        this.link = null;
      }
    }
    return force;
  }
}

export class CrazySharik extends Sharik {
  constructor(field) {
    super(field, "crazy", 42000, RADIUS.crazy, 15, field.nobody.look);
  }

  getDrivingForce() {
    const force = super.getDrivingForce();
    const random = this.field.random;
    if (random.nextInt() % 1152 === 0) {
      force.x = f(force.x + f(f(random.nextFloat() - 0.5) * 7000));
      force.y = f(force.y + f(f(random.nextFloat() - 0.5) * 7000));
    }
    return force;
  }
}

export class Field {
  /**
   * @param random   the game's java.util.Random (ropes, crazy kicks, shuffle)
   * @param placement the generator behind Math.random() (start positions)
   * @param onWin    called with the winning player
   */
  constructor(random, placement, onWin = () => {}) {
    this.width = 1000;
    this.height = 700;
    this.random = random;
    this.placement = placement;
    this.onWin = onWin;
    this.players = [];
    this.shariks = [];
    this.shuffledShariks = [];
    this.nobody = new Player(this, "white", "Nobody");
    this.state = GAME_NOT_STARTED;
    this.resumed = false;
    // Java starts at Long.MIN_VALUE and counts up; only the distance matters.
    this.timeSinceWinnerCheck = 0;
    this.candidate = null;
  }

  start(players) {
    this.players = players;
    this.shariks = [];
    const [crazies, tails] = players.length === 1 ? [3, 20] : [1, 11];
    for (let i = 0; i < crazies; i++) this.shariks.push(new CrazySharik(this));
    for (let i = 0; i < tails; i++) this.shariks.push(new TailSharik(this));
    this.shariks.push(...players);
    this.shuffledShariks = [...this.shariks];

    for (let i = 0; i < this.shariks.length; i++) {
      const s1 = this.shariks[i];
      let free;
      do {
        const spanX = f(this.width - f(s1.r * 2));
        s1.x = f(f(spanX * f(this.placement.nextDouble())) + s1.r);
        const spanY = f(this.height - f(s1.r * 2));
        s1.y = f(f(spanY * f(this.placement.nextDouble())) + s1.r);
        free = true;
        for (let j = 0; j < i; j++) {
          const s2 = this.shariks[j];
          const dx = f(s2.x - s1.x);
          const dy = f(s2.y - s1.y);
          const rr = f(s2.r + s1.r);
          if (f(f(dx * dx) + f(dy * dy)) <= f(rr * rr)) {
            free = false;
            break;
          }
        }
      } while (!free);
    }
    this.changeGameState(GAME_RUNNING);
  }

  changeGameState(state) {
    this.state = state;
    if (state === GAME_RUNNING) this.resumed = true;
  }

  /** One frame; `lag` is the frame interval in nanoseconds. */
  update(lag) {
    if (this.state !== GAME_RUNNING) return;
    if (this.resumed) {
      // Skip one update after resuming a paused game.
      this.resumed = false;
      return;
    }
    this.updatePositions(lag);
    this.timeSinceWinnerCheck += lag;
    if (this.timeSinceWinnerCheck > WINNER_CHECK_TIME) {
      this.timeSinceWinnerCheck = 0;
      if (this.candidate === null) {
        this.candidate = this.findWinner();
      } else {
        const oldCandidate = this.candidate;
        this.candidate = this.findWinner();
        if (oldCandidate === this.candidate) {
          this.changeGameState(GAME_FINISHED);
          this.onWin(this.candidate);
        }
      }
    }
  }

  findWinner() {
    let candidate = null;
    let ts = null;
    let n = 0;
    let anyDirect = false;

    for (const s of this.shariks) {
      if (s.kind !== "tail") continue;
      ts = s;
      let player = null;
      for (const p of this.players) if (ts.look === p.look) player = p;
      if (ts.link === player) {
        anyDirect = true;
        ts.linked = true;
      } else {
        ts.linked = false;
        n++;
      }
      if (player === null) return null;
      if (candidate === null) candidate = player;
      else if (candidate !== player) return null;
    }

    // A quirk of the original, kept: with no tail tied straight to the
    // player, the last one counts as tied.
    if (!anyDirect) {
      ts.linked = true;
      n--;
    }

    for (let i = 0; i < this.shariks.length; i++) {
      for (const s of this.shariks) {
        if (s.kind !== "tail") continue;
        const link = s.link;
        if (link !== null && link.kind === "tail"
          && (link.linked || s.linked) && !(link.linked && s.linked)) {
          n--;
          s.linked = link.linked = true;
        }
      }
    }
    return n === 0 ? candidate : null;
  }

  shuffle() {
    const list = this.shuffledShariks;
    for (let i = list.length; i > 1; i--) {
      const j = this.random.nextInt(i);
      const tmp = list[i - 1];
      list[i - 1] = list[j];
      list[j] = tmp;
    }
  }

  updatePositions(lag) {
    const t = f(f(lag) * f(1e-6)); // milliseconds
    const list = this.shuffledShariks;
    const n = this.shariks.length;

    this.shuffle();
    let cid = 1;

    // Accelerations.
    for (let i = 0; i < n; i++) {
      const s1 = list[i];
      const force = s1.getDrivingForce();
      force.x = f(force.x + f(-s1.vx * s1.drag));
      force.y = f(force.y + f(-s1.vy * s1.drag));
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const s2 = list[j];
        const pull = s2.getAttractingForce(s1);
        force.x = f(force.x + pull.x);
        force.y = f(force.y + pull.y);
        const back = s1.getAttractingForce(s2);
        force.x = f(force.x - back.x);
        force.y = f(force.y - back.y);
      }
      s1.ax = f(force.x / s1.m);
      s1.ay = f(force.y / s1.m);
      s1.ct = -1;
      s1.cid = 0;
    }

    // Collisions, one at a time in order of occurrence.
    let dt = 0;
    while (dt < t) {
      let ct = f(t - dt); // time to the next collision
      let cs1 = null;
      let cs2 = null;

      for (let i = 0; i < n; i++) {
        const s1 = list[i];

        for (let j = i + 1; j < n; j++) {
          const s2 = list[j];
          const dvx = f(s1.vx - s2.vx);
          const dvy = f(s1.vy - s2.vy);
          const a = f(f(dvx * dvx) + f(dvy * dvy));
          if (a === 0) continue;
          const dx = f(s1.x - s2.x);
          const dy = f(s1.y - s2.y);
          const rr = f(s1.r + s2.r);
          const b = f(f(dvx * dx) + f(dvy * dy));
          const c = f(f(f(dx * dx) + f(dy * dy)) - f(rr * rr));
          const d = f(f(b * b) - f(a * c)); // a t^2 + 2 b t + c = 0
          if (!(d >= 0)) continue;
          const root = f(Math.sqrt(d));
          let t1 = f(f(-b - root) / a);
          const t2 = f(f(-b + root) / a);
          if (t2 >= 0 && t2 < t1) t1 = t2;
          if (t1 < ct && (t1 > 0 || (t1 === 0
            && (s1.ct < f(dt + t1) || s2.ct < f(dt + t1) || s1.cid !== s2.cid)))) {
            ct = t1;
            cs1 = s1;
            cs2 = s2;
          }
        }

        // Borders.
        if (s1.vx !== 0) {
          const t1 = s1.vx < 0
            ? f(f(s1.r - s1.x) / s1.vx)
            : f(f(f(this.width - s1.r) - s1.x) / s1.vx);
          if (t1 < ct && (t1 > 0 || (t1 === 0
            && (s1.ct < f(dt + t1) || s1.cid !== BORDER_VERTICAL)))) {
            ct = t1;
            cs1 = s1;
            cs2 = null;
          }
        }
        if (s1.vy !== 0) {
          const t1 = s1.vy < 0
            ? f(f(s1.r - s1.y) / s1.vy)
            : f(f(f(this.height - s1.r) - s1.y) / s1.vy);
          if (t1 < ct && (t1 > 0 || (t1 === 0
            && (s1.ct < f(dt + t1) || s1.cid !== BORDER_HORIZONTAL)))) {
            ct = t1;
            cs1 = null;
            cs2 = s1;
          }
        }
      }

      dt = f(dt + ct);

      for (let i = 0; i < n; i++) {
        const s = list[i];
        s.x = f(s.x + f(s.vx * ct));
        s.y = f(s.y + f(s.vy * ct));
        s.vx = f(s.vx + f(s.ax * ct));
        s.vy = f(s.vy + f(s.ay * ct));
      }

      if (cs1 !== null && cs2 !== null) {
        const rx = f(cs1.x - cs2.x);
        const ry = f(cs1.y - cs2.y);
        const lr = f(Math.sqrt(f(f(rx * rx) + f(ry * ry))));
        let v1 = f(f(f(rx * cs1.vx) + f(ry * cs1.vy)) / lr);
        let v2 = f(f(f(rx * cs2.vx) + f(ry * cs2.vy)) / lr);
        const vnx1 = f(cs1.vx - f(f(rx * v1) / lr));
        const vny1 = f(cs1.vy - f(f(ry * v1) / lr));
        const vnx2 = f(cs2.vx - f(f(rx * v2) / lr));
        const vny2 = f(cs2.vy - f(f(ry * v2) / lr));
        const vt = v1;
        const mass = f(cs1.m + cs2.m);
        v1 = f(f(f(f(cs1.m - cs2.m) * v1) + f(f(2 * cs2.m) * v2)) / mass);
        v2 = f(f(f(f(cs2.m - cs1.m) * v2) + f(f(2 * cs1.m) * vt)) / mass);
        cs1.vx = f(vnx1 + f(f(rx * v1) / lr));
        cs1.vy = f(vny1 + f(f(ry * v1) / lr));
        cs2.vx = f(vnx2 + f(f(rx * v2) / lr));
        cs2.vy = f(vny2 + f(f(ry * v2) / lr));
        cs1.ct = dt;
        cs2.ct = dt;
        cs1.cid = cs2.cid = cid++;
      } else if (cs1 !== null) {
        cs1.vx = -cs1.vx;
        cs1.ct = dt;
        cs1.cid = BORDER_VERTICAL;
      } else if (cs2 !== null) {
        cs2.vy = -cs2.vy;
        cs2.ct = dt;
        cs2.cid = BORDER_HORIZONTAL;
      }
    }
  }
}
