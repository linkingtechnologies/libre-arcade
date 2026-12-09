// SPDX-License-Identifier: GPL-3.0-or-later
// M2 evaluation tooling for ONOFF, not part of the game.
//
// A transcription of one 60 Hz game step of the original, used only to
// *search* for winning inputs: Scene.tick, Scene.setBounds, Scene.lost and the
// goal check in original/index.js, Guy.tick in src/guy.js, Body's geometry in
// src/body.js. At 60 Hz the original's scale() turns the per-second speeds
// into whole pixels per step: walk 6, jump -20, gravity +2, terminal 10.
//
// The model is never trusted on its own: every path it finds is replayed on
// the unmodified original in a browser, and the original's trace must equal
// the model's step for step (test/levels.test.mjs).

export const WIDTH = 768;
export const HEIGHT = 480;
const GUY_W = 26;
const GUY_H = 48;
const WALK = 6;
const JUMP = -20;
const GRAVITY = 2;
const TERMINAL = 10;

// A level as the original stores it: [[guyX, guyY], [goalX, goalY], bars, spikes],
// bars [x, y, w, h, on], spikes [x, y, w, h, on, direction].
export function compile([[gx, gy], [tx, ty], bars, spikes]) {
  const rect = ([x, y, w, h, on]) => ({
    x: x || 0, y: y || 0, w: Math.max(0, w || 0), h: Math.max(0, h || 0), on: !!on,
  });
  return {
    start: { x: gx || 0, y: gy || 0 },
    goal: { x: tx || 0, y: ty || 0, w: 22, h: 20 },
    bars: bars.map(rect),
    spikes: spikes.map(rect),
  };
}

const overlaps = (ax, ay, aw, ah, b) =>
  ax < b.x + b.w && ax + aw > b.x && ay < b.y + b.h && ay + ah > b.y;

// Scene.setBounds for the guy at (x, y) with the given layer.
function bounds(L, x, y, on) {
  let left = -x;
  let right = WIDTH - (x + GUY_W);
  let top = -y;
  let bottom = HEIGHT - (y + GUY_H) + 1;
  for (const bar of L.bars) {
    if (bar.on !== on) continue;
    if (bar.y < y + GUY_H && bar.y + bar.h > y) {
      if (bar.x >= x + GUY_W) right = Math.min(right, bar.x - (x + GUY_W));
      else if (bar.x + bar.w <= x) left = Math.max(left, bar.x + bar.w - x);
    }
    if (bar.x < x + GUY_W && bar.x + bar.w > x) {
      if (bar.y >= y + GUY_H) bottom = Math.min(bottom, bar.y - (y + GUY_H));
      else if (bar.y + bar.h <= y) top = Math.max(top, bar.y + bar.h - y);
    }
  }
  return { left, right, top, bottom };
}

// One step. state {x, y, vy, on}; input {h: -1|0|1, up: bool, toggle: bool}.
// The toggle is Space's keydown, which the original handles before the step.
// Returns the new state and whether it died or reached the goal.
export function step(L, { x, y, vy, on }, { h, up, toggle }) {
  if (toggle) on = !on;
  const vx = h * WALK;
  const b1 = bounds(L, x, y, on);
  x += Math.min(b1.right, Math.max(b1.left, vx));
  const b2 = bounds(L, x, y, on);
  y += Math.min(b2.bottom, Math.max(b2.top, vy));
  if (b2.bottom === 0) vy = up ? JUMP : 0;
  else vy = Math.min(TERMINAL, vy + GRAVITY);
  const dead = y + GUY_H > HEIGHT ||
    L.bars.some((bar) => bar.on === on && overlaps(x, y, GUY_W, GUY_H, bar)) ||
    L.spikes.some((spike) => spike.on === on && overlaps(x, y, GUY_W, GUY_H, spike));
  const won = !dead && overlaps(x, y, GUY_W, GUY_H, L.goal);
  return { state: { x, y, vy, on }, dead, won, grounded: b2.bottom === 0 };
}

export const ACTIONS = [];
for (const toggle of [false, true]) {
  for (const h of [1, 0, -1]) {
    for (const up of [false, true]) ACTIONS.push({ h, up, toggle });
  }
}

// Breadth-first search over 60 Hz steps: the fewest steps to the goal,
// from the level's start with the given vertical speed (the original keeps
// the guy's vy across a level change). ACTIONS covers every keyboard input a
// step can see, so the search is exhaustive. Returns { path } (the inputs),
// { path: null } when every reachable state was explored without reaching
// the goal (the level cannot be won), or { path: null, gaveUp: true } past
// maxStates.
//
// toggleGap (added in M3): no toggle on the step right after a toggle. A
// gamepad is read once per step, so pressing B twice needs a step with B
// released in between; with this option the path can be played on a pad
// as well as on a keyboard. The state then also records whether the last
// step toggled. Without it the search is unchanged.
export function solve(level, { vy = 0, maxStates = 20e6, toggleGap = false } = {}) {
  const L = compile(level);
  const key = (s) => (((((s.x + 64) * 1024 + (s.y + 64)) * 64 + (s.vy + 32)) * 2) + (s.on ? 1 : 0)) * 2 + (s.toggled ? 1 : 0);
  const start = { x: L.start.x, y: L.start.y, vy, on: true, toggled: false };
  const parent = new Map([[key(start), null]]);
  let frontier = [start];
  while (frontier.length) {
    const next = [];
    for (const s of frontier) {
      const k = key(s);
      for (let a = 0; a < ACTIONS.length; a++) {
        if (toggleGap && s.toggled && ACTIONS[a].toggle) continue;
        const { state, dead, won } = step(L, s, ACTIONS[a]);
        if (dead) continue;
        if (toggleGap) state.toggled = ACTIONS[a].toggle;
        const nk = key(state);
        if (parent.has(nk) && !won) continue;
        if (won) {
          const path = [a];
          for (let p = parent.get(k); p; p = parent.get(p.from)) path.push(p.action);
          return { path: path.reverse().map((i) => ACTIONS[i]), states: parent.size };
        }
        parent.set(nk, { from: k, action: a });
        next.push(state);
      }
    }
    if (parent.size > maxStates) return { path: null, gaveUp: true, states: parent.size };
    frontier = next;
  }
  return { path: null, states: parent.size };
}

// Runs inputs through the model; returns the per-step states and the outcome.
export function simulate(level, inputs, { vy = 0 } = {}) {
  const L = compile(level);
  let s = { x: L.start.x, y: L.start.y, vy, on: true };
  const trace = [];
  for (const input of inputs) {
    const r = step(L, s, input);
    s = r.state;
    trace.push({ ...s, dead: r.dead, won: r.won });
    if (r.dead || r.won) break;
  }
  return trace;
}

// Inputs as key events, the form the tests replay: [step, "down"|"up", key],
// step n meaning "before game step n+1". Right is d, left a, jump w, toggle
// a Space press and release. All keys are released after the last step.
export function toKeys(inputs, offset = 0) {
  const events = [];
  const held = { a: false, d: false, w: false };
  const want = (i, k, on) => {
    if (held[k] !== on) { events.push([offset + i, on ? "down" : "up", k]); held[k] = on; }
  };
  inputs.forEach(({ h, up, toggle }, i) => {
    want(i, "a", h === -1);
    want(i, "d", h === 1);
    want(i, "w", up);
    if (toggle) events.push([offset + i, "down", " "], [offset + i, "up", " "]);
  });
  for (const k of ["a", "d", "w"]) want(inputs.length, k, false);
  return events;
}

// The reverse of toKeys: per-step inputs for steps offset .. offset+steps-1.
export function fromKeys(keys, steps, offset = 0) {
  const held = new Set();
  const inputs = [];
  for (let i = 0; i < offset + steps; i++) {
    let toggle = false;
    for (const [at, type, key] of keys) {
      if (at !== i) continue;
      if (key === " ") toggle = toggle || type === "down";
      else if (type === "down") held.add(key);
      else held.delete(key);
    }
    if (i < offset) continue;
    const h = held.has("d") && !held.has("a") ? 1 : held.has("a") && !held.has("d") ? -1 : 0;
    inputs.push({ h, up: held.has("w"), toggle });
  }
  return inputs;
}

// Whether the goal can be reached at all: the same search as solve(),
// without the parent map (a bitset of visited states and flat queues). The
// jump key only matters on a step that starts on the ground (Scene.tick reads
// it when the bounds say so), so in the air only the no-jump input is tried:
// the jump input would give the same state.
export function winnable(level, { vy = 0 } = {}) {
  const L = compile(level);
  const enc = (x, y, v, on) => ((((x + 64) * 1024 + (y + 64)) * 64 + (v + 32)) * 2) + (on ? 1 : 0);
  const seen = new Uint32Array((1024 * 1024 * 64 * 2) >>> 5);
  const mark = (k) => {
    const bit = 1 << (k & 31);
    if (seen[k >>> 5] & bit) return false;
    seen[k >>> 5] |= bit;
    return true;
  };
  let frontier = [enc(L.start.x, L.start.y, vy, true)];
  mark(frontier[0]);
  while (frontier.length) {
    const next = [];
    for (const k of frontier) {
      const on = (k & 1) === 1;
      const v = ((k >>> 1) & 63) - 32;
      const y = ((k >>> 7) & 1023) - 64;
      const x = Math.floor(k / (2 * 64 * 1024)) - 64;
      const s = { x, y, vy: v, on };
      for (const a of ACTIONS) {
        if (a.up) continue;
        for (const input of [a, { ...a, up: true }]) {
          const { state, dead, won, grounded } = step(L, s, input);
          if (won) return true;
          if (!dead) {
            const nk = enc(state.x, state.y, state.vy, state.on);
            if (mark(nk)) next.push(nk);
          }
          if (!grounded) break; // in the air, jumping changes nothing
        }
      }
    }
    frontier = next;
  }
  return false;
}
