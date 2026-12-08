// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs public/src/game.mjs the way tools/oracle/game-shim.c runs the original: a virtual clock that starts at
// 1000 ms with 16 ms frames (so srand() gets 1000), the events of a game script at their frames, and one trace line
// per frame in the shim's format (frame, virtual ms, map size, play/fail, object count, state hash). Shared by the
// replay comparison (tools/game-replay.mjs) and the picture comparison (tools/picture-compare.mjs). No file access.

import { CaphGame } from "../public/src/game.mjs";

// The shim's script format: "<frame> key <sym>", "<frame> down|up <x> <y> <button>", "<frame> move <x> <y>",
// "<frame> shot <file>", "<frame> dump", "<frame> quit"; # starts a comment.
export function parseScript(text) {
  const events = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const [fr, kind, ...rest] = line.split(/\s+/);
    const frame = Number(fr);
    if (!Number.isInteger(frame)) continue;
    if (kind === "key") events.push({ frame, type: "key", sym: Number(rest[0]) });
    else if (kind === "down" || kind === "up") {
      events.push({ frame, type: kind, x: Number(rest[0]), y: Number(rest[1]), button: Number(rest[2]) });
    } else if (kind === "move") events.push({ frame, type: "move", x: Number(rest[0]), y: Number(rest[1]) });
    else if (kind === "shot") events.push({ frame, type: "shot", path: rest[0] });
    else if (kind === "dump") events.push({ frame, type: "dump" });
    else if (kind === "quit") events.push({ frame, type: "quit" });
  }
  return events;
}

const FNV_PRIME = 16777619;
function fnv(h, w) {
  for (let k = 0; k < 4; k++) {
    h ^= (w >>> (8 * k)) & 0xff;
    h = Math.imul(h, FNV_PRIME) >>> 0;
  }
  return h >>> 0;
}

const bits = new Uint32Array(1);
const fbuf = new Float32Array(bits.buffer);

// trace_frame() of game-shim.c
export function traceLine(game, frame, ms) {
  const ph = game.phys;
  let h = 2166136261;
  let n = 0;
  const all = ph.getAll();
  if (all) {
    let c = all;
    do {
      ++n;
      h = fnv(h, c.flags >>> 0);
      for (let i = 0; i < 2 * c.pt; i++) {
        fbuf[0] = c.pts[i];
        h = fnv(h, bits[0]);
      }
      c = c.next;
    } while (c !== all);
  }
  return `{"frame":${frame},"ms":${ms},"map":[${ph.mapW},${ph.mapH}],"play":${ph.playCond},"fail":${ph.failCond},` +
    `"objects":${n},"h":"${h.toString(16).padStart(8, "0")}"}`;
}

// Runs a script. mapTexts/list as CaphGame takes them. onFrame(frame, game, shots) is called after each frame is
// drawn (shots: the "shot" names of that frame). The run ends at a quit event or after the last event's frame.
export function runScript(text, { list, mapTexts, renderer = null, onFrame, maxFrames = 100000 } = {}) {
  const events = parseScript(text);
  const last = events.reduce((m, e) => Math.max(m, e.frame), 0);
  let clock = 1000;
  const game = new CaphGame({ list, mapTexts, seed: clock });
  const lines = [];
  let p = 0;
  // As in main()'s do { … } while (run): a quit event still lets its own frame finish (update, drawing, flip).
  for (let frame = 0; frame <= Math.min(last, maxFrames); frame++) {
    const shots = [];
    while (p < events.length && events[p].frame < frame) p++;
    while (p < events.length && events[p].frame === frame) {
      const e = events[p++];
      if (e.type === "shot") shots.push(e.path);
      else if (e.type !== "dump") game.event(e);
    }
    clock += 16;
    game.frame(16, renderer);
    lines.push(traceLine(game, frame, clock));
    onFrame?.(frame, game, shots);
    if (!game.run) break;
  }
  return { game, lines };
}
