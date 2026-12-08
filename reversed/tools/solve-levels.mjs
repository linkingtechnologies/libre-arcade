// SPDX-License-Identifier: MIT
// Dev tooling only. Proves every level of Reversed can be finished: runs
// upstream's own game logic (levels.js, loader.js, collide.js, main.js and
// control.js's flipGravity, unmodified, from public/original/) in a VM with
// drawing and sound stubbed out and a fixed-step clock, then searches each
// level for a sequence of gravity flips that reaches the right edge without
// touching a spike. See specs/design.md, "Verification".
//
// Usage: node tools/solve-levels.mjs [fps] [plan.json]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ORIGINAL = fileURLToPath(new URL("../public/original/", import.meta.url));

function loadGame(dir) {
  const clock = { now: 0 };
  const sounds = [];
  const nop = () => {};
  const el = { addEventListener: nop, style: {} };
  const ctx = vm.createContext({
    Date: { now: () => clock.now },
    Math,
    isMobile: false,
    cwidth: 960, cheight: 540, playerwidth: 92, playerheight: 90, // util.js, ascii.js
    asciireversed: false, asciileft: 0, asciitop: 0,
    $s: el, $t: el, $i: el, $m: el,
    document: { body: el },
    requestAnimationFrame: nop,
    paintLevel: nop, paintEnding: nop, paintBackdrop: nop, asciiUpdate: nop,
    charAnimate: nop, nextPalette: nop, initializeMusic: nop, playLoop: nop,
    aa: { play: (name) => sounds.push(name) },
  });
  for (const file of ["levels.js", "loader.js", "collide.js", "main.js", "control.js"]) {
    vm.runInContext(fs.readFileSync(path.join(dir, file), "utf8"), ctx, { filename: file });
  }
  return { ctx, clock, sounds };
}

export function solveLevels({ fps = 60, dir = ORIGINAL, levels, maxStates = 3e6 } = {}) {
  const { ctx, clock, sounds } = loadGame(dir);
  const dt = 1000 / fps;

  const snapshot = () => ({ c: { ...ctx.character }, then: ctx.then, now: clock.now, rev: ctx.asciireversed });
  const restore = (s) => {
    ctx.character = { ...s.c };
    ctx.then = s.then;
    clock.now = s.now;
    ctx.asciireversed = s.rev;
  };
  // One frame as the browser runs it: input (a flip) between frames, then mainloop().
  const step = (flip, level) => {
    sounds.length = 0;
    if (flip) ctx.flipGravity();
    clock.now += dt;
    ctx.mainloop();
    if (ctx.currentLevel !== level) return "next";
    return sounds.includes("die") ? "dead" : "ok";
  };
  const key = (c) => [Math.round(c.x), Math.round(c.y), Math.round(c.velocityy * 4),
    Math.round(c.velocityx * 4), c.g > 0 ? 1 : 0, c.grip ? 1 : 0].join(",");

  function solve(level) {
    ctx.character = ctx.initCharacter();
    ctx.initLevel(level);
    ctx.then = clock.now;
    const start = snapshot();
    const seen = new Set();
    let states = 0;
    // Depth-first, "no flip" explored first, so solutions use few flips.
    const stack = [{ s: start, frame: 0, flips: [] }];
    while (stack.length && states < maxStates) {
      const { s, frame, flips } = stack.pop();
      const children = [];
      for (const flip of [false, true]) {
        restore(s);
        if (ctx.currentLevel !== level) ctx.initLevel(level);
        const r = step(flip, level);
        states++;
        if (r === "dead") continue;
        const next = flip ? [...flips, frame] : flips;
        if (r === "next") return { ok: true, flips: next, frames: frame + 1, states };
        const k = key(ctx.character);
        if (seen.has(k)) continue;
        seen.add(k);
        children.push({ s: snapshot(), frame: frame + 1, flips: next });
      }
      stack.push(...children.reverse());
    }
    return { ok: false, states };
  }

  const names = ctx.levelNames;
  const wanted = levels ?? names.map((_, i) => i).slice(1);
  return wanted.map((level) => ({ level, name: names[level], ...solve(level) }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const fps = Number(process.argv[2] || 60);
  const results = solveLevels({ fps });
  for (const r of results) {
    console.log(`level ${r.level} "${r.name}": ` + (r.ok
      ? `passed in ${r.frames} frames, flips at frames ${JSON.stringify(r.flips)}`
      : `no way through (${r.states} states searched)`));
  }
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({ fps, results }, null, 1));
}
