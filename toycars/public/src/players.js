// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// Toy Cars 0.3.10: Player, RobotPlayer and RobotHotPotatoPlayer.

import { M } from './math.js';
import { kMaxSteerAngle, kPi, kPiOn2, kScale, kTwoPi, reduceByAtMost, sqr } from './physics.js';
import { kWallTile } from './track.js';

export const LEFT = 0;
export const RIGHT = 1;
export const GAS = 2;
export const REVERSE = 3;
const BRAKE_MORE = 4;
const BRAKE_LESS = 5;

const kSteerSpeed = kMaxSteerAngle * 1.6;
const kSteerReturnSpeed = kSteerSpeed * 10;
const kThrottleSpeed = 2.0;
const kThrottleReturnSpeed = kThrottleSpeed * 10;
const kBrakeSpeed = 4.0;
const kBrakeReturnSpeed = kBrakeSpeed * 10;

const length = (x, y) => Math.sqrt(x * x + y * y);

function pathLength(path) {
  let dist = 0;
  for (let i = 0; i < path.length; i++) {
    const j = (i + 1) % path.length;
    dist += length(path[j].x - path[i].x, path[j].y - path[i].y);
  }
  return dist;
}

export class Player {
  constructor(car, path, number) {
    this.car = car;
    this.path = path;
    this.number = number;
    this.ai = false;
    this.keys = [false, false, false, false, false, false];
    this.lapFlag = 0;
    this.laps = -1;
    this.curLap = -1e-1;
    this.prevLap = -1e-1;
    this.revolutions = -1;
    this.bestLapTime = Infinity;
    this.courseTime = 0.0;
    this.pathA = 0;
    this.pathB = 0;
    this.pathIndex = 0;
    this.pathSegmentDistance = 0;
    this.pathClosestPerp = Infinity;
    this.closestX = 0;
    this.closestY = 0;
    this.actualPathSize = pathLength(path);
    this.sign = null;
    this.signFade = 1;
    this.nearestPathPos = 0;
    this.rightWay = true;
  }

  pathDistance() {
    return (this.pathIndex + this.pathSegmentDistance) / this.path.length;
  }

  actualPathDistance() {
    const { path } = this;
    const size = path.length;
    let reduced = this.pathIndex % size;
    let cur = size - 1;
    let dist = 0;
    while (reduced < 0) reduced += size;
    for (let i = 0; i < reduced; i++) {
      const previous = path[cur];
      cur = (cur + 1) % size;
      dist += length(path[cur].x - previous.x, path[cur].y - previous.y);
    }
    dist += length(this.closestX - path[cur].x, this.closestY - path[cur].y);
    dist += (Math.trunc(this.pathIndex / size) - (this.pathIndex < 0 ? 1 : 0)) * this.actualPathSize;
    return dist;
  }

  testPoint(b) {
    const v = this.path[b];
    const px = this.car.x - v.x;
    const py = this.car.y - v.y;
    const d = px * px + py * py;
    if (d >= this.pathClosestPerp) return false;
    this.pathClosestPerp = d;
    this.closestX = v.x;
    this.closestY = v.y;
    this.pathSegmentDistance = 0;
    this.pathA = (b + 1) % this.path.length;
    this.pathB = b;
    return true;
  }

  testSegment(a, b) {
    const va = this.path[a];
    const vb = this.path[b];
    const lx = va.x - vb.x;
    const ly = va.y - vb.y;
    const dist = ((this.car.x - vb.x) * lx + (this.car.y - vb.y) * ly) / (lx * lx + ly * ly);
    const qx = lx * dist + vb.x;
    const qy = ly * dist + vb.y;
    const px = this.car.x - qx;
    const py = this.car.y - qy;
    const d = px * px + py * py;
    if (!(dist >= 0 && dist < 1 && d < this.pathClosestPerp)) return false;
    this.pathClosestPerp = d;
    this.closestX = qx;
    this.closestY = qy;
    this.pathSegmentDistance = dist;
    this.pathA = a;
    this.pathB = b;
    return true;
  }

  computePathLocation() {
    const size = this.path.length;
    this.pathClosestPerp = Infinity;
    for (let a = 0, b = size - 1; a < size; b = a++) {
      if (this.testPoint(b)) this.pathIndex = a;
      if (this.testSegment(a, b)) this.pathIndex = a;
    }
  }

  updatePathLocation() {
    const size = this.path.length;
    const curA = this.pathA;
    const curB = this.pathB;
    const curIndex = this.pathIndex;
    const next = (i) => (i + 1) % size;
    const previous = (i) => (i + size - 1) % size;
    this.pathClosestPerp = Infinity;
    this.testSegment(curA, curB);
    this.testPoint(curB);
    if (this.testPoint(curA)) this.pathIndex = curIndex + 1;
    if (this.testSegment(next(curA), next(curB))) this.pathIndex = curIndex + 1;
    if (this.testSegment(previous(curA), previous(curB))) this.pathIndex = curIndex - 1;
  }

  integrateKeys(dt) {
    const { keys, car } = this;
    if (keys[LEFT]) car.setSteer(car.steer + kSteerSpeed * dt);
    if (keys[RIGHT]) car.setSteer(car.steer - kSteerSpeed * dt);
    if (!(keys[LEFT] || keys[RIGHT])) car.setSteer(reduceByAtMost(car.steer, kSteerReturnSpeed * dt));

    keys[BRAKE_MORE] = false;
    if (keys[GAS]) {
      car.setThrottle(car.throttle + kThrottleSpeed * dt);
      if (car.localVx < 0) keys[BRAKE_MORE] = true;
    }
    if (keys[REVERSE]) {
      car.setThrottle(car.throttle - kThrottleSpeed * dt);
      if (car.localVx > 0) keys[BRAKE_MORE] = true;
    }
    if (!(keys[GAS] || keys[REVERSE])) car.setThrottle(reduceByAtMost(car.throttle, kThrottleReturnSpeed * dt));

    if (keys[BRAKE_MORE]) car.setBrake(car.brake + kBrakeSpeed * dt);
    if (keys[BRAKE_LESS]) car.setBrake(car.brake - kBrakeSpeed * dt);
    if (!(keys[BRAKE_MORE] || keys[BRAKE_LESS])) car.setBrake(reduceByAtMost(car.brake, kBrakeReturnSpeed * dt));
  }

  /** Line ends in pixels. Returns true when a lap has just been counted. */
  updateLaps(lineA, lineB, time, clockwise) {
    const a = clockwise ? lineB : lineA;
    const b = clockwise ? lineA : lineB;
    const x1 = this.car.x * kScale - a.x;
    const y1 = this.car.y * kScale - a.y;
    const x2 = b.x - a.x;
    const y2 = b.y - a.y;
    this.prevLap = this.curLap;
    this.curLap = x2 * y1 - y2 * x1;
    if (clockwise) this.curLap = -this.curLap;
    if (x1 * x2 + y1 * y2 < 0) return false;
    if (this.curLap > 0 && this.prevLap <= 0) {
      this.lapFlag++;
      this.revolutions++;
    } else if (this.curLap < 0 && this.prevLap >= 0) {
      this.lapFlag--;
      this.revolutions--;
    }
    if (this.lapFlag === 1) {
      this.laps++;
      this.lapFlag = 0;
      if (this.laps > 0) this.bestLapTime = Math.min(time - this.courseTime, this.bestLapTime);
      this.courseTime = time;
      return true;
    }
    if (this.lapFlag === -2) this.lapFlag = -1;
    return false;
  }

  /** Player::reset, after a round of Knock 'em Out. */
  reset(lineA, lineB, winner, clockwise) {
    const a = clockwise ? lineB : lineA;
    const b = clockwise ? lineA : lineB;
    const x1 = this.car.x * kScale - a.x;
    const y1 = this.car.y * kScale - a.y;
    this.curLap = (b.x - a.x) * y1 - (b.y - a.y) * x1;
    if (clockwise) this.curLap = -this.curLap;
    this.prevLap = this.curLap;
    this.lapFlag = 0;
    this.laps = 0;
    this.revolutions = 0;
    this.bestLapTime = Infinity;
    this.courseTime = 0;
    if (this === winner) return;
    const size = this.path.length;
    const half = Math.trunc(size / 2);
    this.computePathLocation();
    this.pathIndex += Math.trunc(winner.pathIndex / size) * size;
    while (winner.pathIndex - this.pathIndex > half) this.pathIndex += size;
    while (this.pathIndex - winner.pathIndex > half) this.pathIndex -= size;
  }

  isStuck(track) {
    const { car } = this;
    const k = car.geomRadius + 0.1;
    const x = car.x - -car.normY * k;
    const y = car.y - car.normX * k;
    return track.tileAt(x * kScale, y * kScale) === kWallTile;
  }
}

const kMaxUnstickingBackupDist = 7.0;

export class RobotPlayer extends Player {
  constructor(car, path, number) {
    super(car, path, number);
    this.ai = true;
    this.backupDist = 0;
  }

  integrateKeys(dt, game) {
    this.followPath(true, dt, game);
  }

  driveTowards(aimX, aimY, throttle) {
    const { car } = this;
    let angle = M.atan2(aimY - car.y, aimX - car.x);
    angle -= car.orientation;
    angle %= kTwoPi;
    if (angle > kPi) angle -= kTwoPi;
    else if (angle < -kPi) angle += kTwoPi;
    const nx = aimX - car.x;
    const ny = aimY - car.y;
    if (Math.abs(angle) > kPiOn2) {
      car.setThrottle(-throttle);
      car.setSteer(car.orientation + kPi - M.atan2(ny, nx));
    } else {
      car.setThrottle(throttle);
      car.setSteer(M.atan2(ny, nx) - car.orientation);
    }
  }

  backup(forwards, dt) {
    const p = this.path[forwards ? this.pathB : this.pathA];
    const aimX = this.closestX * 0.5 + p.x * 0.5;
    const aimY = this.closestY * 0.5 + p.y * 0.5;
    const { car } = this;
    if (sqr(car.x - aimX) + sqr(car.y - aimY) < sqr(1)) this.backupDist = -1;
    car.setBrake(0.0);
    this.driveTowards(aimX, aimY, 0.75);
    this.backupDist -= length(car.vx, car.vy) * dt;
  }

  followPath(forwards, dt, game) {
    const { car, path } = this;
    const size = path.length;
    if (this.isStuck(game.track)) this.backupDist = kMaxUnstickingBackupDist;
    if (this.backupDist > 0) {
      this.backup(true, dt);
    } else if (car.localVx < -0.5) {
      car.setThrottle(0.0);
      car.setBrake(1.0);
    } else {
      car.setBrake(0.0);
      let c;
      if (forwards) {
        c = (this.pathB + 1) % size;
      } else {
        c = this.pathA === 0 ? size - 1 : this.pathA;
        c--;
      }
      const from = path[forwards ? this.pathB : this.pathA];
      const lineX = path[c].x - from.x;
      const lineY = path[c].y - from.y;
      car.setSteer(M.atan2(lineY, lineX) - car.orientation);
      const nx = this.closestX - car.x;
      const ny = this.closestY - car.y;
      if (lineX * ny - lineY * nx < 0) car.setSteer(car.steer - length(nx, ny) * 0.1);
      else car.setSteer(car.steer + length(nx, ny) * 0.1);
      const d = forwards ? (c + 1) % size : c === 0 ? size - 1 : c - 1;
      const ex = path[d].x - path[c].x;
      const ey = path[d].y - path[c].y;
      const pathAngle = M.atan2(lineX * ey - lineY * ex, lineX * ex + lineY * ey);
      const endDistance = length(car.x - path[c].x, car.y - path[c].y);
      car.setSteer(car.steer + pathAngle / (endDistance + 0.5));
      const temp = (2 * Math.abs(pathAngle) * car.localVx) / (endDistance + 1.0);
      car.setThrottle(temp > 1.0 ? 1.0 / temp : 1.0);
    }
    const slip = car.bl.slipVelocity + car.br.slipVelocity;
    if (Math.abs(slip) > 5) car.setThrottle(5 / -slip);
  }
}

const kMaxPathDistForDirectChase = 5.0;
const kHaltingDistance = 3.0;
export const kMinTagVelocity = 4.0;
const FORWARDS = 0;
const BACKWARDS = 1;
const DIRECT = 2;

export class RobotHotPotatoPlayer extends RobotPlayer {
  /** Distance to another player and the way to it: along the track, either way, or straight. */
  routeTo(other) {
    const size = this.actualPathSize;
    let pathDist = (other.actualPathDistance() - this.actualPathDistance()) % size;
    let route;
    while (pathDist < 0) pathDist += size;
    if (pathDist > size * 0.5) {
      pathDist = size - pathDist;
      route = BACKWARDS;
    } else {
      route = FORWARDS;
    }
    if (pathDist < kMaxPathDistForDirectChase) {
      return [DIRECT, length(this.car.x - other.car.x, this.car.y - other.car.y)];
    }
    return [route, this.pathClosestPerp + pathDist + other.pathClosestPerp];
  }

  integrateKeys(dt, game) {
    const holder = game.holder;
    if (holder !== this) {
      this.avoid(holder, dt, game);
      return;
    }
    let minDist = Infinity;
    let fastest = FORWARDS;
    let closest = null;
    for (const other of game.inGame) {
      if (other === this) continue;
      const [route, dist] = this.routeTo(other);
      if (dist < minDist) {
        minDist = dist;
        fastest = route;
        closest = other;
      }
    }
    if (closest === null) return;
    const { car } = this;
    let dx = car.x - closest.car.x;
    let dy = car.y - closest.car.y;
    const r = length(dx, dy);
    if (r !== 0.0) {
      dx *= 1.0 / r;
      dy *= 1.0 / r;
    }
    if (minDist + ((car.vx - closest.car.vx) * dx + (car.vy - closest.car.vy) * dy) / kMinTagVelocity < 1.0) {
      car.setThrottle(0);
    } else {
      this.catchUp(closest, dt, fastest, game);
    }
  }

  avoid(other, dt, game) {
    const size = this.actualPathSize;
    let pathDist = (other.actualPathDistance() - this.actualPathDistance()) % size;
    while (pathDist < 0) pathDist += size;
    const forwards = pathDist > size * 0.5;
    if (Math.abs(size * 0.5 - pathDist) < kHaltingDistance) {
      this.car.setThrottle(0.0);
      this.car.setBrake(1.0);
    } else {
      this.car.setBrake(0.0);
      this.followPath(forwards, dt, game);
    }
  }

  catchUp(other, dt, route, game) {
    this.car.setBrake(0.0);
    if (route === DIRECT) this.driveTowards(other.car.x, other.car.y, 1.0);
    else this.followPath(route === FORWARDS, dt, game);
  }
}
