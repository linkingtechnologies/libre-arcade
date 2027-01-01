// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// Toy Cars 0.3.10: CarGame, HotPotatoGame and KnockOutGame. Nothing here draws: step() leaves in `views` and in the
// sprites what is to be seen, and in `sounds` what is to be heard.

import { M } from './math.js';
import { GAS, REVERSE, Player, RobotHotPotatoPlayer, RobotPlayer, kMinTagVelocity } from './players.js';
import { Particles } from './particles.js';
import { gameRandom } from './random.js';
import { Bomb, CarSprite, Kaboom, SHEETS } from './sprites.js';
import { Vehicle, collideVehicles, collideWall, kCollisionThreshold, kPi, kScale, resolveCollisions, sign } from './physics.js';
import { Track, carSpec, kWallTile, tileGroup } from './track.js';

export const kNumStartLights = 3;
export const kNumLaps = 4;
const kStepFrequency = 500.0;
const kWrongWayInterval = 2.0;
const kWrongWayOffset = 1e-3;
const kSignFadeSpeed = 4.0;
const kDustProliferation = 25.0;
const kDustLife = 1.2;
const DIRT = [90, 23, 8];

export const ROTO_ZOOM = 0;
export const ZOOM = 1;
export const FIXED = 2;

const length = (x, y) => Math.sqrt(x * x + y * y);
const clampByte = (x) => Math.trunc(255 * Math.min(Math.max(x, 0), 1));

/** The seams between neighbouring wall tiles are sewn up, so that a car does not catch on them. */
function sewSeams(blocks) {
  let found;
  do {
    found = false;
    for (let a = 0; a < blocks.length && !found; a++) {
      for (let b = a + 1; b < blocks.length && !found; b++) {
        const first = blocks[a];
        const second = blocks[b];
        if (first.top === second.top && first.bottom === second.bottom) {
          if (first.right === second.left) {
            second.left = first.left;
            found = true;
          } else if (second.right === first.left) {
            second.right = first.right;
            found = true;
          }
        } else if (first.left === second.left && first.right === second.right) {
          if (first.top === second.bottom) {
            second.bottom = first.bottom;
            found = true;
          } else if (second.top === first.bottom) {
            second.top = first.top;
            found = true;
          }
        }
        if (found) blocks.splice(a, 1);
      }
    }
  } while (found);
}

export class Game {
  /**
   * mode: 'race', 'potato' or 'knock'. players: [{car, ai}], in the order they were added.
   * screen: the size of the canvas in the original's pixels.
   */
  constructor({ mode = 'race', track, players, screen, fuse = 60, random = gameRandom(), maxParticles = 6000 }) {
    this.mode = mode;
    this.track = new Track(track);
    this.screen = screen;
    this.random = random;
    this.fuse = fuse;
    this.time = 0.0;
    this.lastLight = -1;
    this.camera = ROTO_ZOOM;
    this.particles = new Particles(maxParticles);
    this.sounds = [];
    this.beforeCollisions = null;
    this.players = players.map((p, i) => this.createPlayer(p, i + 1));
    this.inGame = [...this.players];
    this.totalPathLength = this.computeTotalPathLength();
    this.setupStart();
    const humans = players.filter((p) => !p.ai).length;
    this.autoAccelerate = humans > 2;
    if (this.autoAccelerate) for (const p of this.players) p.keys[GAS] = true;

    this.bomb = null;
    this.kaboom = null;
    if (mode === 'potato') {
      this.holder = this.players[0];
      this.bomb = new Bomb(fuse, this.holder);
    }
    if (mode === 'knock') {
      this.scores = this.players.map(() => 0);
      this.out = [];
      this.winning = null;
    }

    this.views = [];
    const { width, height } = screen;
    if (mode !== 'knock' && players.length >= 2 && !players[0].ai && !players[1].ai) {
      const half = Math.trunc(width / 2);
      this.addView({ left: 0, bottom: 0, width: half - 1, height }, 1);
      this.addView({ left: half, bottom: 0, width: half - 1, height }, 0);
    } else {
      this.addView({ left: 0, bottom: 0, width, height }, 0);
    }
    this.clock = { time: 0 };
  }

  createPlayer({ car, ai }, number) {
    const spec = carSpec(car);
    const vehicle = new Vehicle(spec.physics, spec.curves, spec.geometry);
    const Kind = !ai ? Player : this.mode === 'potato' ? RobotHotPotatoPlayer : RobotPlayer;
    const player = new Kind(vehicle, this.track.path, number);
    player.sprite = new CarSprite(spec.data, vehicle, SHEETS[car]);
    return player;
  }

  addView(port, follow) {
    const view = {
      port,
      follow,
      left: 0,
      bottom: 0,
      right: port.width,
      top: port.height,
      rotation: 0,
      zoom: 1,
      hud: {},
    };
    this.views.push(view);
    if (this.mode === 'knock') this.scrollToMiddle(view);
  }

  scrollTo(view, x, y) {
    const width = view.right - view.left;
    const height = view.top - view.bottom;
    view.left = x - width * 0.5;
    view.bottom = y - height * 0.5;
    view.right = x + width * 0.5;
    view.top = y + height * 0.5;
  }

  scrollBy(view, dx, dy) {
    view.left += dx;
    view.bottom += dy;
    view.right += dx;
    view.top += dy;
  }

  scrollToMiddle(view) {
    let x = 0;
    let y = 0;
    for (const p of this.inGame) {
      x += p.car.x * kScale;
      y += p.car.y * kScale;
    }
    x /= this.inGame.length;
    y /= this.inGame.length;
    this.scrollTo(view, Math.floor(x), Math.floor(y));
  }

  computeTotalPathLength() {
    const { path } = this.track;
    let dist = 0;
    for (let i = 0; i < path.length; i++) {
      const j = (i + 1) % path.length;
      dist += length(path[j].x - path[i].x, path[j].y - path[i].y);
    }
    return dist;
  }

  nearestPathPosition(x, y) {
    const { path } = this.track;
    let best = 0;
    let along = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < path.length; i++) {
      const from = path[i];
      const to = path[(i + 1) % path.length];
      let px = to.x - from.x;
      let py = to.y - from.y;
      const len = length(px, py);
      if (len !== 0.0) {
        px *= 1.0 / len;
        py *= 1.0 / len;
      }
      const t = px * (x - from.x) + py * (y - from.y);
      if (0 <= t && t <= len) {
        const nx = px * t + from.x;
        const ny = py * t + from.y;
        const d = (nx - x) * (nx - x) + (ny - y) * (ny - y);
        if (d < bestDistance) {
          bestDistance = d;
          best = along + t;
        }
      }
      const d = (from.x - x) * (from.x - x) + (from.y - y) * (from.y - y);
      if (d < bestDistance) {
        bestDistance = d;
        best = along;
      }
      along += len;
    }
    return best;
  }

  /** Where the cars stand: two by two behind the start line, on the side the path leaves from. */
  setupStart() {
    const { path, startA, startB } = this.track;
    const ax = startA.x / kScale;
    const ay = startA.y / kScale;
    const bx = startB.x / kScale;
    const by = startB.y / kScale;
    let x = 0;
    let y = 0;
    for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
      const e = path[i];
      const f = path[j];
      const divisor = ax * (f.y - e.y) + bx * (e.y - f.y) + (by - ay) * f.x + (ay - by) * e.x;
      const s = -(bx * (f.y - e.y) + e.x * (by - f.y) + (e.y - by) * f.x) / divisor;
      const t = (ax * (f.y - by) + bx * (ay - f.y) + (by - ay) * f.x) / divisor;
      if (0 <= s && s < 1 && 0 <= t && t < 1) {
        x = ax * s + bx * (1 - s);
        y = ay * s + by * (1 - s);
        break;
      }
    }
    let dx = ax - bx;
    let dy = ay - by;
    const len = length(dx, dy);
    if (len !== 0.0) {
      dx *= 1.0 / len;
      dy *= 1.0 / len;
    }
    const vx = -dy;
    const vy = dx;
    const hx = -vy;
    const hy = vx;
    const theta = M.atan2(-vy, -vx);
    this.players.forEach((player, k) => {
      const { sprite, car } = player;
      let px;
      let py;
      if (k % 2 === 0) {
        const w = sprite.width;
        x += (vx * w) / kScale;
        y += (vy * w) / kScale;
        px = x - ((hx * sprite.height) / kScale) * 0.55;
        py = y - ((hy * sprite.height) / kScale) * 0.55;
      } else {
        px = x + ((hx * sprite.height) / kScale) * 0.55;
        py = y + ((hy * sprite.height) / kScale) * 0.55;
      }
      car.x = px;
      car.y = py;
      car.orientation = theta;
      player.computePathLocation();
      player.nearestPathPos = this.nearestPathPosition(car.x, car.y);
    });
    for (const player of this.inGame) player.car.rk2Step(0.001);
  }

  /** A player's key: LEFT, RIGHT, GAS or REVERSE. With more than two people the cars accelerate by themselves. */
  key(index, action, down) {
    const player = this.players[index];
    if (!player) return;
    if (this.autoAccelerate && action === GAS) return;
    player.keys[action] = down;
    if (this.autoAccelerate && action === REVERSE) player.keys[GAS] = !down;
  }

  changeCamera() {
    this.camera = (this.camera + 1) % 3;
  }

  step(dt) {
    this.sounds.length = 0;
    this.dt = dt;
    if (this.mode === 'knock') this.followPack(dt);
    if (this.time >= kNumStartLights - 1) this.computePhysics(dt);
    this.processAnimation(dt);
    const { startA, startB, clockwise } = this.track;
    for (const p of this.inGame) p.updateLaps(startA, startB, this.time, clockwise);
    if (this.mode === 'knock') this.drawKnockOut(dt);
    else this.drawViews(dt);
    this.clock.time = this.mode === 'potato' ? this.fuse - this.time : this.time;
    this.time += dt;
  }

  processAnimation(dt) {
    this.particles.process(dt);
    for (const p of this.players) p.sprite.process();
    const { bomb } = this;
    let fresh = null;
    if (bomb && bomb.process(dt)) {
      fresh = new Kaboom(0.5 * (bomb.right + bomb.left), 0.5 * (bomb.top + bomb.bottom), 10.0);
      this.detonate(bomb.holder);
      this.bomb = null;
    }
    this.kaboom ??= fresh;
    if (this.kaboom && !this.kaboom.process(dt)) this.kaboom = null;
  }

  computePhysics(dt) {
    const steps = Math.ceil(dt * kStepFrequency);
    const small = dt / steps;
    for (const player of this.inGame) {
      const { car } = player;
      let t = 0.0;
      for (let j = 0; j < steps; j++) {
        player.updatePathLocation();
        player.integrateKeys(small, this);
        this.surfaceFactors(car);
        car.rk2Step(small);
        t += small;
        for (const wheel of car.wheels) this.dust(wheel, small, t);
      }
      car.computeWorld();
    }

    const contacts = [];
    const { inGame } = this;
    for (let i = 0; i < inGame.length; i++) {
      this.wallContacts(inGame[i], contacts);
      for (let j = i + 1; j < inGame.length; j++) {
        if (collideVehicles(inGame[i].car, inGame[j].car, contacts)) this.bumped(contacts, inGame[i], inGame[j]);
      }
    }
    let minVelocity = 0;
    let where = null;
    for (const c of contacts) {
      const v = c.velocity();
      if (v < minVelocity) {
        minVelocity = v;
        where = c;
      }
    }
    if (minVelocity < kCollisionThreshold) {
      this.sounds.push({
        type: 'crash',
        x: (where.pax + where.pbx) * 0.5,
        y: (where.pay + where.pby) * 0.5,
        volume: 0.1 + -minVelocity * 0.09,
      });
    }
    this.beforeCollisions?.(this); // where the original tells FMOD where the cars are
    resolveCollisions(contacts);
  }

  surfaceFactors(car) {
    for (const wheel of car.wheels) {
      // The original adds the wheel's place in the car without turning it by the car's heading.
      const x = wheel.lx + car.x;
      const y = wheel.ly + car.y;
      wheel.surface = tileGroup(this.track.tileAt(x * kScale, y * kScale)).grip;
    }
  }

  dust(wheel, dt, rewind) {
    const car = wheel.vehicle;
    const { normX, normY } = car;
    const slipping = Math.abs(wheel.slipVelocity) > 5.0;
    if (!slipping && !(Math.abs(wheel.vy) > 5.0)) return;
    const random = this.random;
    const x = (car.x + (normY * wheel.lx + normX * wheel.ly)) * kScale;
    const y = (car.y + (-normX * wheel.lx + normY * wheel.ly)) * kScale;
    const group = tileGroup(this.track.tileAt(x, y));
    const latX = normY * wheel.nx + normX * wheel.ny;
    const latY = -normX * wheel.nx + normY * wheel.ny;
    const spray = (dirX, dirY, speed, factor) => {
      if (!(Math.abs(speed) > 5.0)) return;
      const wanted = dt * factor * kDustProliferation * Math.abs(speed);
      const count = wanted - Math.floor(wanted) > random() ? Math.trunc(wanted) + 1 : Math.trunc(wanted);
      for (let i = 0; i < count; i++) {
        // The compiled original reads the second argument first.
        const second = random();
        const first = random();
        this.particles.add(
          x,
          y,
          kDustLife,
          dirX + ((first - 0.5) / speed) * 4.0,
          dirY + ((second - 0.5) / speed) * 4.0,
          speed * kScale,
          group.colour,
          rewind,
        );
      }
    };
    spray(latY, -latX, wheel.slipVelocity, 2);
    spray(latX, latY, wheel.vy, 3);
  }

  wallContacts(player, contacts) {
    const { track } = this;
    const box = player.sprite;
    const size = track.tileWidth;
    const firstRow = Math.max(Math.trunc(Math.trunc(box.bottom) / size), 0);
    const lastRow = Math.min(Math.trunc(Math.trunc(box.top) / size), track.height - 1);
    const firstCol = Math.max(Math.trunc(Math.trunc(box.left) / size), 0);
    const lastCol = Math.min(Math.trunc(Math.trunc(box.right) / size), track.width - 1);
    const blocks = [];
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        if (track.tile(col, row) === kWallTile) blocks.push({ right: col + 1, left: col, top: row + 1, bottom: row });
      }
    }
    sewSeams(blocks);
    for (const block of blocks) {
      const right = (block.right * size) / kScale;
      const left = (block.left * size) / kScale;
      const top = (block.top * size) / kScale;
      const bottom = (block.bottom * size) / kScale;
      collideWall(
        player.car,
        [
          { x: left, y: top },
          { x: left, y: bottom },
          { x: right, y: bottom },
          { x: right, y: top },
        ],
        contacts,
      );
    }
  }

  bumped(contacts, first, second) {
    if (this.mode !== 'potato') return;
    if (-contacts[contacts.length - 1].velocity() > kMinTagVelocity) {
      if (this.holder === first) this.holder = second;
      else if (this.holder === second) this.holder = first;
      if (this.bomb) this.bomb.holder = this.holder;
    }
  }

  detonate(player) {
    this.inGame = this.inGame.filter((p) => p !== player);
    player.sprite.visible = false;
    const random = this.random;
    const x = player.car.x * kScale;
    const y = player.car.y * kScale;
    for (let i = 0; i < 2200; i++) {
      const vy = (random() - 0.5) * 20.0;
      const vx = (random() - 0.5) * 20.0;
      this.particles.add(x, y, 8.0, vx, vy, kScale, DIRT);
    }
    for (const other of this.inGame) {
      const dx = other.car.x - player.car.x;
      const dy = other.car.y - player.car.y;
      const k = 40.0 / (dx * dx + dy * dy);
      other.car.vx += dx * k;
      other.car.vy += dy * k;
    }
    this.sounds.push({ type: 'explosion', x: player.car.x, y: player.car.y });
  }

  // ---- what each view shows -----------------------------------------------------------------------------------------

  clampView(view) {
    const right = this.track.width * this.track.tileWidth;
    const top = this.track.height * this.track.tileWidth;
    if (view.left < 0) this.scrollBy(view, 0 - view.left, 0);
    if (view.bottom < 0) this.scrollBy(view, 0, 0 - view.bottom);
    if (view.right > right) this.scrollBy(view, right - view.right, 0);
    if (view.top > top) this.scrollBy(view, 0, top - view.top);
  }

  drawViews(dt) {
    for (const view of this.views) {
      const player = this.players[view.follow];
      const { car } = player;
      this.scrollTo(view, Math.floor(car.x * kScale), Math.floor(car.y * kScale));
      this.clampView(view);
      let turn = (this.camera === ROTO_ZOOM ? -((car.orientation * 180) / kPi - 90) : 0) - view.rotation;
      while (turn > 180) turn -= 360;
      while (turn < -180) turn += 360;
      if (Math.abs(turn) > 1e4 * dt) turn = sign(turn) * 1e4 * dt;
      view.rotation += dt * turn * 4;
      const zoom = (this.camera !== FIXED ? 1 / (0.001 * (car.localVx * car.localVx) + 1) : 1) - view.zoom;
      view.zoom += dt * zoom * 4;

      const hud = {
        speed: car.localVx * 5 - 90.0,
        revs: car.rpm * 0.1 - 90.0,
        laps: this.mode === 'potato' ? null : player.laps,
        finish:
          this.mode !== 'potato' && player.laps >= kNumLaps
            ? { time: player.courseTime, best: player.bestLapTime }
            : null,
        result: this.mode === 'potato' && this.time > this.fuse ? (this.holder === player ? 'lose' : 'win') : null,
      };
      view.hud = hud;
      this.drawLights(hud);
      this.drawSign(player, hud, dt);
    }
  }

  drawLights(hud) {
    hud.light = null;
    if (!(this.time < kNumStartLights + 1)) return;
    const k = Math.trunc(this.time);
    if (k !== this.lastLight) {
      if (k <= kNumStartLights - 2) this.sounds.push({ type: 'count' });
      else if (k === kNumStartLights - 1) this.sounds.push({ type: 'go' });
    }
    hud.light =
      k === kNumStartLights
        ? { image: k - 1, alpha: Math.trunc(255 * (4 - this.time)) & 255 }
        : { image: k, alpha: 255 };
    this.lastLight = k;
  }

  signInterval(player) {
    const position = this.nearestPathPosition(player.car.x, player.car.y);
    const further = position + this.totalPathLength;
    return (
      this.track.signs.find((s) => (s.start <= position && position <= s.end) || (s.start <= further && further <= s.end)) ??
      null
    );
  }

  drawSign(player, hud, dt) {
    const phase = this.time % kWrongWayInterval;
    if (phase < 1 && phase + dt > 1) {
      const position = this.nearestPathPosition(player.car.x, player.car.y);
      const half = this.totalPathLength * 0.5;
      player.rightWay =
        (position + kWrongWayOffset > player.nearestPathPos || player.nearestPathPos - position > half) &&
        position - player.nearestPathPos < half;
      player.nearestPathPos = position;
    }
    const interval = this.signInterval(player);
    hud.sign = null;
    if (interval && player.rightWay) {
      if (player.signFade < 1) player.signFade += dt * kSignFadeSpeed;
      player.sign = interval;
      hud.sign = { type: interval.type, alpha: clampByte(player.signFade) };
    } else if (player.signFade > 0) {
      player.signFade -= dt * kSignFadeSpeed;
      if (player.sign) hud.sign = { type: player.sign.type, alpha: clampByte(player.signFade) };
    }
    hud.wrongWay = !player.rightWay;
  }

  // ---- Knock 'em Out ------------------------------------------------------------------------------------------------

  /** One view for all, drawn towards whoever leads. */
  followPack(dt) {
    const view = this.views[0];
    let best = -100;
    let winning = null;
    for (const p of this.inGame) {
      if (p.pathDistance() > best) {
        winning = p;
        best = p.pathDistance();
      }
    }
    let x = 0;
    let y = 0;
    for (const p of this.inGame) {
      x += p.closestX * kScale;
      y += p.closestY * kScale;
    }
    const inverse = 1.0 / this.inGame.length;
    x *= inverse;
    y *= inverse;
    const bias = 0.8;
    x = x * (1 - bias) + winning.closestX * bias * kScale;
    y = y * (1 - bias) + winning.closestY * bias * kScale;
    x -= (view.left + view.right) * 0.5;
    y -= (view.top + view.bottom) * 0.5;
    x *= 20 * dt;
    y *= 20 * dt;
    this.scrollBy(view, Math.floor(x), Math.floor(y));
  }

  drawKnockOut(dt) {
    const view = this.views[0];
    this.clampView(view);
    // What is on the screen this time was decided before anyone is put out.
    view.shown = { left: view.left, bottom: view.bottom, right: view.right, top: view.top };
    view.visible = this.players.map((p) => p.sprite.visible);
    const hud = { scores: [...this.scores] };
    view.hud = hud;

    let winning = null;
    let best = -2;
    for (const p of this.inGame) {
      const distance = p.pathDistance();
      if (distance > best) {
        winning = p;
        best = distance;
      }
    }
    for (let i = 0; i < this.inGame.length; i++) {
      const p = this.inGame[i];
      const box = p.sprite;
      const gone = box.right < view.left || box.left > view.right || box.bottom > view.top || box.top < view.bottom;
      if (!gone || p === winning) continue;
      const first = i === 0;
      this.inGame.splice(i, 1);
      i--;
      this.out = [p, ...this.out.filter((q) => q !== p)];
      p.sprite.visible = false;
      p.car.kill();
      if (this.inGame.length === 1) {
        this.scores[winning.number - 1]++;
        this.out = [winning, ...this.out.filter((q) => q !== winning)];
        winning.car.kill();
        this.restartFrom(winning);
        break;
      }
      // Removing the first of the list ends the original's loop for this picture.
      if (first) break;
    }
    this.drawLights(hud);
    this.drawSign(winning, hud, dt);
  }

  restartFrom(winner) {
    let x = winner.closestX;
    let y = winner.closestY;
    const a = this.track.path[winner.pathA];
    const b = this.track.path[winner.pathB];
    let vx = a.x - b.x;
    let vy = a.y - b.y;
    const len = length(vx, vy);
    if (len !== 0.0) {
      vx *= 1.0 / len;
      vy *= 1.0 / len;
    }
    const hx = -vy;
    const hy = vx;
    const theta = M.atan2(vy, vx);
    this.out.forEach((player, count) => {
      const { car, sprite } = player;
      const side = (0.55 * sprite.height) / kScale;
      if (count % 2 === 1) {
        car.x = x - hx * side;
        car.y = y - hy * side;
        const back = sprite.width / kScale;
        x -= vx * back;
        y -= vy * back;
      } else {
        car.x = x + hx * side;
        car.y = y + hy * side;
      }
      car.orientation = theta;
      sprite.visible = true;
    });
    this.inGame = [];
    winner.updatePathLocation();
    const { startA, startB, clockwise } = this.track;
    for (const player of this.out) {
      this.inGame.push(player);
      player.reset(startA, startB, winner, clockwise);
    }
    this.scrollToMiddle(this.views[0]);
  }
}
