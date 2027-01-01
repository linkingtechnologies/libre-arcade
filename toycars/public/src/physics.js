// SPDX-FileCopyrightText: 2005-2009 Ruben Henner Zilibowitz
// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// Toy Cars 0.3.10: PacejkaCurve, Wheel, Vehicle and the MyFisix collisions. The order of the floating point
// operations is the original's.

import { M } from './math.js';

export const kScale = 55; // pixels / metre
export const kPi = Math.PI;
export const kTwoPi = 2.0 * kPi;
export const kInvTwoPi = 1.0 / kTwoPi;
export const kPiOn2 = 0.5 * kPi;
export const kMaxSteerAngle = kPi / 4.0;
export const kCollisionThreshold = -0.1;
const kCollisionRestitution = 0.25;
const kCollisionSeparation = 0.15;
const kEdgeEdgeThreshold = 0.0001;

export const sqr = (v) => v * v;
export const sign = (x) => (x < 0.0 ? -1.0 : 1.0);

function signSmooth(x, k) {
  if (-k < x && x < k) return x / k;
  if (x > 0.0) return 1.0;
  return -1.0;
}

export function reduceByAtMost(val, r) {
  if (val > r) return val - r;
  if (val < -r) return val + r;
  return 0.0;
}

export class Pacejka {
  constructor(D, C, B, E) {
    this.D = D;
    this.C = C;
    this.B = B;
    this.E = E;
    this.samples = 4096;
    this.granularity = this.samples / 6.0;
    const dx = 1e-6;
    let x1 = 0;
    let x2 = 10;
    let x;
    let dy;
    do {
      x = 0.5 * (x1 + x2);
      dy = this.fn(x + dx) - this.fn(x);
      if (dy < 0) x2 = x;
      else x1 = x;
    } while (Math.abs(dy) > dx * dx);
    this.peak = x;
    this.data = new Float64Array(this.samples);
    for (let i = 0; i < this.samples; i++) this.data[i] = this.fn(i / this.granularity);
  }

  fn(value) {
    value *= this.B;
    return this.D * M.sin(this.C * M.atan(value - this.E * (value - M.atan(value))));
  }

  at(value) {
    const x = Math.abs(value) * this.granularity;
    const fracX = x - Math.floor(x);
    const i = x & 0xffff;
    const { data, samples } = this;
    if (i >= samples - 1) return value > 0 ? data[samples - 1] : -data[samples - 1];
    if (value > 0) return (1 - fracX) * data[i] + fracX * data[i + 1];
    return (fracX - 1) * data[i] - fracX * data[i + 1];
  }
}

class Wheel {
  constructor(vehicle, slipRatioCurve, slipAngleCurve, hx, hy, radius, turnRadius, inertia, maxBrake, rolling) {
    this.vehicle = vehicle;
    this.slipRatioCurve = slipRatioCurve;
    this.slipAngleCurve = slipAngleCurve;
    this.hx = hx;
    this.hy = hy;
    this.radius = radius;
    this.jointRadius = turnRadius;
    this.orientation = 0;
    this.nx = -0;
    this.ny = 1;
    this.lx = hx + this.nx * turnRadius;
    this.ly = hy + this.ny * turnRadius;
    this.surface = 1.0;
    this.load = 0;
    this.inertia = inertia;
    this.invInertia = 1.0 / inertia;
    this.brake = 0;
    this.maxBrake = maxBrake;
    this.rolling = rolling;
    this.peakSlipRatio = slipRatioCurve.peak;
    this.peakSlipAngle = slipAngleCurve.peak;
    this.kill();
  }

  setOrientation(o) {
    this.orientation = o;
    this.nx = -M.sin(o);
    this.ny = M.cos(o);
    this.lx = this.hx + this.nx * this.jointRadius;
    this.ly = this.hy + this.ny * this.jointRadius;
  }

  computeForceAndTorque() {
    const vehicle = this.vehicle;
    const { nx, ny, lx, ly } = this;
    const ax = vehicle.localVx + -ly * vehicle.angularVelocity;
    const ay = vehicle.localVy + lx * vehicle.angularVelocity;
    this.vx = ny * ax - nx * ay;
    this.vy = nx * ax + ny * ay;
    let virtualSpeed = Math.abs(this.vx);
    if (virtualSpeed < 6.0) virtualSpeed = 6.0;
    this.tangentVelocity = this.angularVelocity * this.radius;
    this.slipVelocity = this.vx - this.tangentVelocity;
    this.slipRatio = -this.slipVelocity / virtualSpeed;
    this.slipAngle = M.atan(-this.vy / virtualSpeed);
    const sx = this.slipRatio / this.peakSlipRatio;
    const sy = this.slipAngle / this.peakSlipAngle;
    const total = Math.sqrt(sx * sx + sy * sy);
    this.totalSlip = total;
    let fx = 0.0;
    let fy = 0.0;
    if (total > 0) {
      fx = ((this.surface * this.load * sx) / total) * this.slipRatioCurve.at(total * this.peakSlipRatio);
      fy = ((this.surface * this.load * sy) / total) * this.slipAngleCurve.at(total * this.peakSlipAngle);
    }
    this.fvx = ny * fx + nx * fy;
    this.fvy = -nx * fx + ny * fy;
    this.tractionTorque = -this.radius * fx;
    this.vehicleTorque = lx * this.fvy - ly * this.fvx;
    this.tractionTorque -= signSmooth(this.angularVelocity, 50.0) * (this.rolling + this.maxBrake * this.brake);
  }

  kill() {
    this.vx = 0;
    this.vy = 0;
    this.fvx = 0;
    this.fvy = 0;
    this.tractionTorque = 0;
    this.totalTorque = 0;
    this.vehicleTorque = 0;
    this.tangentVelocity = 0;
    this.angularVelocity = 0;
    this.angularAcceleration = 0;
    this.slipRatio = 0;
    this.slipVelocity = 0;
    this.slipAngle = 0;
    this.totalSlip = 0;
  }
}

/** A rigid body with four wheels. `spec` is in metres; `geometry` is a list of convex outlines. */
export class Vehicle {
  constructor(spec, curves, geometry) {
    this.mass = spec.mass;
    this.invMass = spec.mass > 1e6 ? 0 : 1 / spec.mass;
    this.invInertia = spec.inertia > 1e6 ? 0 : 1 / spec.inertia;
    this.x = 0;
    this.y = 0;
    this.orientation = 0;
    this.normX = -M.sin(0);
    this.normY = M.cos(0);
    this.geometry = geometry;
    this.world = geometry.map((convex) => convex.map(() => ({ x: 0, y: 0 })));
    this.computeWorld();
    this.geomRadius = 0;
    for (const convex of geometry) {
      for (const p of convex) {
        const r = Math.sqrt(p.x * p.x + p.y * p.y);
        if (r > this.geomRadius) this.geomRadius = r;
      }
    }
    this.drag = spec.drag;
    this.engineBrake = 1500.0;
    const { frontAxle, rearAxle, axleWidth, pinInset } = spec;
    const wheelbase = frontAxle + rearAxle;
    const front = (hy, inset) =>
      new Wheel(this, curves.frontSR, curves.frontSA, frontAxle, hy, spec.frontRadius, inset, spec.frontInertia, 4000, spec.rolling);
    const rear = (hy) =>
      new Wheel(this, curves.rearSR, curves.rearSA, -rearAxle, hy, spec.rearRadius, 0, spec.rearInertia, 4000, spec.rolling);
    this.fl = front(axleWidth / 2 - pinInset, pinInset);
    this.fr = front(-axleWidth / 2 + pinInset, -pinInset);
    this.bl = rear(axleWidth / 2);
    this.br = rear(-axleWidth / 2);
    this.wheels = [this.fl, this.fr, this.bl, this.br];
    this.fl.load = (0.5 * this.mass * 9.8 * rearAxle) / wheelbase;
    this.fr.load = (0.5 * this.mass * 9.8 * rearAxle) / wheelbase;
    this.bl.load = (0.5 * this.mass * 9.8 * frontAxle) / wheelbase;
    this.br.load = (0.5 * this.mass * 9.8 * frontAxle) / wheelbase;
    this.localVx = 0;
    this.localVy = 0;
    this.kill();
  }

  setSteer(a) {
    a %= kTwoPi;
    if (a > kPi) a -= kTwoPi;
    else if (a < -kPi) a += kTwoPi;
    if (a > kMaxSteerAngle) a = kMaxSteerAngle;
    else if (a < -kMaxSteerAngle) a = -kMaxSteerAngle;
    this.steer = a;
  }

  setThrottle(x) {
    if (x > 1.0) x = 1.0;
    else if (x < -1.0) x = -1.0;
    this.throttle = x;
  }

  setBrake(x) {
    if (x > 1.0) x = 1.0;
    else if (x < 0.0) x = 0.0;
    this.brake = x;
  }

  computeWorld() {
    const { geometry, world, normX, normY, x, y } = this;
    for (let c = 0; c < geometry.length; c++) {
      for (let i = 0; i < geometry[c].length; i++) {
        const p = geometry[c][i];
        const q = world[c][i];
        q.x = normY * p.x + normX * p.y + x;
        q.y = -normX * p.x + normY * p.y + y;
      }
    }
  }

  computeForceAndTorque() {
    const { normX, normY, fl, fr, bl, br } = this;
    this.localVx = normY * this.vx - normX * this.vy;
    this.localVy = normX * this.vx + normY * this.vy;
    fl.setOrientation(this.steer);
    fr.setOrientation(this.steer);
    const k = -(this.drag * Math.sqrt(this.localVx * this.localVx + this.localVy * this.localVy));
    const dragX = this.localVx * k;
    const dragY = this.localVy * k;
    for (const wheel of this.wheels) {
      wheel.brake = this.brake;
      wheel.computeForceAndTorque();
    }
    this.rpm = 0.5 * (bl.angularVelocity + br.angularVelocity) * (60.0 * kInvTwoPi);
    const rpm = sign(this.throttle) * this.rpm;
    let drive = this.throttle * (rpm < 0.0 ? 4000 : 4000 - rpm * 0.5);
    drive -= signSmooth(this.rpm, 25.0) * (1 - Math.abs(this.throttle)) * this.engineBrake;
    bl.totalTorque = 0.9 * bl.tractionTorque - 0.05 * br.tractionTorque + 0.085 * drive;
    br.totalTorque = -0.05 * bl.tractionTorque + 0.9 * br.tractionTorque + 0.085 * drive;
    fl.totalTorque = fl.tractionTorque;
    fr.totalTorque = fr.tractionTorque;
    for (const wheel of this.wheels) wheel.angularAcceleration = wheel.totalTorque * wheel.invInertia;
    const tx = fl.fvx + fr.fvx + bl.fvx + br.fvx + dragX;
    const ty = fl.fvy + fr.fvy + bl.fvy + br.fvy + dragY;
    this.forceX = normY * tx + normX * ty;
    this.forceY = -normX * tx + normY * ty;
    this.torque = fl.vehicleTorque + fr.vehicleTorque + bl.vehicleTorque + br.vehicleTorque;
  }

  wrapAndCompute() {
    if (this.orientation < 0) this.orientation += kTwoPi;
    else if (this.orientation >= kTwoPi) this.orientation -= kTwoPi;
    this.normX = -M.sin(this.orientation);
    this.normY = M.cos(this.orientation);
    this.computeForceAndTorque();
    this.ax = this.forceX * this.invMass;
    this.ay = this.forceY * this.invMass;
    this.angularAcceleration = this.invInertia * this.torque;
  }

  rk2Step(dt) {
    const saveX = this.x;
    const saveY = this.y;
    const saveOrientation = this.orientation;
    const saveVx = this.vx;
    const saveVy = this.vy;
    const saveAngular = this.angularVelocity;
    const [w0, w1, w2, w3] = this.wheels;
    const s0 = w0.angularVelocity;
    const s1 = w1.angularVelocity;
    const s2 = w2.angularVelocity;
    const s3 = w3.angularVelocity;
    dt *= 0.5;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.orientation += dt * this.angularVelocity;
    this.vx += this.ax * dt;
    this.vy += this.ay * dt;
    this.angularVelocity += dt * this.angularAcceleration;
    for (const wheel of this.wheels) wheel.angularVelocity += dt * wheel.angularAcceleration;
    this.wrapAndCompute();
    dt *= 2.0;
    this.x = saveX + this.vx * dt;
    this.y = saveY + this.vy * dt;
    this.orientation = saveOrientation + dt * this.angularVelocity;
    this.vx = saveVx + this.ax * dt;
    this.vy = saveVy + this.ay * dt;
    this.angularVelocity = saveAngular + dt * this.angularAcceleration;
    w0.angularVelocity = s0 + dt * w0.angularAcceleration;
    w1.angularVelocity = s1 + dt * w1.angularAcceleration;
    w2.angularVelocity = s2 + dt * w2.angularAcceleration;
    w3.angularVelocity = s3 + dt * w3.angularAcceleration;
    this.wrapAndCompute();
  }

  kill() {
    this.forceX = 0;
    this.forceY = 0;
    this.torque = 0;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.angularVelocity = 0;
    this.angularAcceleration = 0;
    this.steer = 0;
    this.throttle = 0;
    this.brake = 0;
    this.rpm = 0;
    for (const wheel of this.wheels) wheel.kill();
  }
}

// ---- collisions ----------------------------------------------------------------------------------------------------

/** The original's gNullbody: what a wall is. Nothing ever moves it. */
const WALL = { invMass: 0, invInertia: 0, x: 0, y: 0, vx: 0, vy: 0, angularVelocity: 0, orientation: 0 };

class Contact {
  constructor(bodyA, bodyB, pa, pb, nx, ny) {
    this.a = bodyA ?? WALL;
    this.b = bodyB ?? WALL;
    this.pax = pa.x;
    this.pay = pa.y;
    this.pbx = pb.x;
    this.pby = pb.y;
    this.nx = nx;
    this.ny = ny;
    this.rax = pa.x - this.a.x;
    this.ray = pa.y - this.a.y;
    this.rbx = pb.x - this.b.x;
    this.rby = pb.y - this.b.y;
    this.k =
      this.a.invMass +
      this.b.invMass +
      sqr(this.rax * ny - this.ray * nx) * this.a.invInertia +
      sqr(this.rbx * ny - this.rby * nx) * this.b.invInertia;
  }

  velocity() {
    const { a, b } = this;
    const vax = a.vx + -this.ray * a.angularVelocity;
    const vay = a.vy + this.rax * a.angularVelocity;
    const vbx = b.vx + -this.rby * b.angularVelocity;
    const vby = b.vy + this.rbx * b.angularVelocity;
    return (vax - vbx) * this.nx + (vay - vby) * this.ny;
  }

  resolveCollision() {
    const relative = this.velocity();
    let epsilon;
    if (relative < kCollisionThreshold) epsilon = kCollisionRestitution;
    else if (relative < 0.0) epsilon = 1.0;
    else return false;
    const j = (-(1 + epsilon) * relative) / this.k;
    const ix = this.nx * j;
    const iy = this.ny * j;
    const { a, b } = this;
    if (a !== WALL) {
      a.vx += ix * a.invMass;
      a.vy += iy * a.invMass;
      a.angularVelocity += a.invInertia * (this.rax * iy - this.ray * ix);
    }
    if (b !== WALL) {
      b.vx -= ix * b.invMass;
      b.vy -= iy * b.invMass;
      b.angularVelocity -= b.invInertia * (this.rbx * iy - this.rby * ix);
    }
    return true;
  }

  resolveOverlap() {
    const overlap = (this.pax - this.pbx) * this.nx + (this.pay - this.pby) * this.ny;
    if (overlap >= 0) return;
    const s = (-kCollisionSeparation * overlap) / this.k;
    const sx = this.nx * s;
    const sy = this.ny * s;
    const { a, b } = this;
    if (a !== WALL) {
      a.x += sx * a.invMass;
      a.y += sy * a.invMass;
      a.orientation += a.invInertia * (this.rax * sy - this.ray * sx);
    }
    if (b !== WALL) {
      b.x -= sx * b.invMass;
      b.y -= sy * b.invMass;
      b.orientation -= b.invInertia * (this.rbx * sy - this.rby * sx);
    }
  }
}

function deepest(points, nx, ny) {
  let spanMin = Infinity;
  let found = 0;
  for (let i = 0; i < points.length; i++) {
    const d = points[i].x * nx + points[i].y * ny;
    if (d < spanMin) {
      spanMin = d;
      found = i;
    }
  }
  return found;
}

function cropEdges(nx, ny, p1, q1, p2, q2) {
  const cross = (ax, ay) => nx * ay - ny * ax;
  const towards = (from, to, l) => ({ x: (from.x - to.x) * l + to.x, y: (from.y - to.y) * l + to.y });
  let newP1 = p1;
  let newQ2 = q2;
  let lambda = cross(q2.x - q1.x, q2.y - q1.y) / cross(p1.x - q1.x, p1.y - q1.y);
  if (lambda < 1) {
    newP1 = towards(p1, q1, lambda);
  } else {
    lambda = cross(p1.x - q2.x, p1.y - q2.y) / cross(p2.x - q2.x, p2.y - q2.y);
    newQ2 = towards(p2, q2, lambda);
  }
  lambda = cross(p2.x - q1.x, p2.y - q1.y) / cross(p1.x - q1.x, p1.y - q1.y);
  if (lambda > 0) {
    q1 = towards(p1, q1, lambda);
  } else {
    lambda = cross(q1.x - q2.x, q1.y - q2.y) / cross(p2.x - q2.x, p2.y - q2.y);
    p2 = towards(p2, q2, lambda);
  }
  return [newP1, q1, p2, newQ2];
}

/** Convex::collide: separating axes, then one or two contact points. */
function collideConvex(a, bodyA, b, bodyB, contacts) {
  let touching = a;
  let touchingBody = bodyA;
  let receivingBody = bodyB;
  let bestDepth = Infinity;
  let va;
  let vb;
  let p = 0;
  let nx = 0;
  let ny = 0;
  for (const [edges, others, swap] of [
    [b, a, false],
    [a, b, true],
  ]) {
    for (let i = 0, j = edges.length - 1; i < edges.length; j = i++) {
      const ex = -(edges[j].y - edges[i].y);
      const ey = edges[j].x - edges[i].x;
      const deep = deepest(others, ex, ey);
      let depth = (others[deep].x - edges[j].x) * ex + (others[deep].y - edges[j].y) * ey;
      if (depth > 0) return false;
      depth = sqr(depth) / (ex * ex + ey * ey);
      if (depth < bestDepth) {
        va = edges[i];
        vb = edges[j];
        p = deep;
        nx = ex;
        ny = ey;
        bestDepth = depth;
        if (swap) {
          touching = b;
          touchingBody = bodyB;
          receivingBody = bodyA;
        }
      }
    }
  }
  const length = Math.sqrt(nx * nx + ny * ny);
  if (length !== 0.0) {
    const inverse = 1.0 / length;
    nx *= inverse;
    ny *= inverse;
  }
  const count = touching.length;
  const at = touching[p];
  const next = touching[(p + 1) % count];
  const prev = touching[(p + count - 1) % count];
  const pax = next.x - at.x;
  const pay = next.y - at.y;
  const bpx = at.x - prev.x;
  const bpy = at.y - prev.y;
  let edge = null;
  if (sqr(pax * nx + pay * ny) / (pax * pax + pay * pay) < kEdgeEdgeThreshold) edge = [next, at];
  else if (sqr(bpx * nx + bpy * ny) / (bpx * bpx + bpy * bpy) < kEdgeEdgeThreshold) edge = [at, prev];
  if (edge) {
    const [p1, q1, p2, q2] = cropEdges(nx, ny, edge[0], edge[1], va, vb);
    contacts.push(new Contact(touchingBody, receivingBody, p1, q2, nx, ny));
    contacts.push(new Contact(touchingBody, receivingBody, q1, p2, nx, ny));
  } else {
    const ex = va.x - vb.x;
    const ey = va.y - vb.y;
    const lambda = ((at.x - vb.x) * ex + (at.y - vb.y) * ey) / (ex * ex + ey * ey);
    const q = { x: vb.x + ex * lambda, y: vb.y + ey * lambda };
    contacts.push(new Contact(touchingBody, receivingBody, at, q, nx, ny));
  }
  return true;
}

/** Every outline of a vehicle against one wall block. */
export function collideWall(vehicle, block, contacts) {
  for (const convex of vehicle.world) collideConvex(convex, vehicle, block, null, contacts);
}

export function collideVehicles(first, second, contacts) {
  let collided = false;
  for (const a of first.world) {
    for (const b of second.world) {
      if (collideConvex(a, first, b, second, contacts)) collided = true;
    }
  }
  return collided;
}

export function resolveCollisions(contacts) {
  let collisions;
  let iterations = 20;
  do {
    collisions = false;
    for (const c of contacts) {
      if (c.resolveCollision()) collisions = true;
    }
  } while (collisions && --iterations);
  for (const c of contacts) c.resolveOverlap();
}
