#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The reference scenarios run by both the native harness and the JavaScript engine.
//   node tools/scenarios.mjs            writes scenarios/<name>.json (readable) and scenarios/txt/<name>.txt (harness input)
//
// Coordinates are map units of the original logical system: 1024 x 768, x to the right, y downwards (gravity +y).
// Objects are open polylines, as the game draws them; a closed shape repeats its first point.
// Floats are converted once to float32 and written as their bit patterns, so that C and JavaScript start from the
// same values.

import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const SOLID = "00000000";
const CONST = "00000010";
const SOFT = "00000020";
const BEND = "00000040";
const LOOP_SOFT = "00000022";
const PLAYER = "00001000";
const TARGET_CONST = "00002010";
const FLY_WHITE = "00010700";

const circle = (cx, cy, r, n, close = false) => {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  // A hand-drawn closed stroke ends near its start, never exactly on it: a repeated point would give a link of length
  // zero, whose 0/0 turns the whole object into NaN (see 15-degenerate-point).
  if (close) p.push([p[0][0] + 2, p[0][1] + 3]);
  return p;
};
const line = (x1, y1, x2, y2, n) => {
  const p = [];
  for (let i = 0; i < n; i++) p.push([x1 + ((x2 - x1) * i) / (n - 1), y1 + ((y2 - y1) * i) / (n - 1)]);
  return p;
};
const spiral = (cx, cy, r0, r1, turns, n) =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const a = 2 * Math.PI * turns * t;
    const r = r0 + (r1 - r0) * t;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + 0.5]];
const floor = (y = 700) => ["insert", CONST, [[-20, y], [300, y + 2], [700, y - 2], [1044, y]]];

export const SCENARIOS = [
  {
    name: "01-free-fall",
    covers: "Free fall: Verlet integration and gravity of a solid triangle with no other object, 128 ticks (one second). The world is 1024 units tall so that the object stays inside it (0.1 * 128 * 129 / 2 = 825.6 units of fall).",
    commands: [["seed", 1], ["empty", 1024, 1024], ["insert", SOLID, [[500, 10], [540, 10], [520, 40]]], ["step", 128]],
  },
  {
    name: "02-floor-collision",
    covers: "Static floor collision: a solid box falls on a motionless (const) polyline and comes to rest.",
    commands: [["seed", 1], ["empty", 1024, 768], floor(), ["insert", SOLID, box(470, 500, 80, 50)], ["step", 600]],
  },
  {
    name: "03-slide-friction",
    covers: "Sliding and friction: a box on a motionless slope (tangential friction term of phys_push_point_line).",
    commands: [
      ["seed", 1], ["empty", 1024, 768],
      ["insert", CONST, [[60, 250], [980, 600]]],
      ["insert", SOLID, box(150, 220, 60, 40)],
      ["step", 900],
    ],
  },
  {
    name: "04-solid-collision",
    covers: "Solid-object collision: a box dropped on another box resting on the floor (point-segment CCD both ways).",
    commands: [
      ["seed", 1], ["empty", 1024, 768], floor(),
      ["insert", SOLID, box(450, 620, 120, 60)],
      ["step", 60],
      ["insert", SOLID, box(480, 300, 70, 70)],
      ["step", 700],
    ],
  },
  {
    name: "05-rotation",
    covers: "Rotational behaviour: a long bar falls with one end on a ledge and tips over (rigid links, no inertia model).",
    commands: [
      ["seed", 1], ["empty", 1024, 768], floor(),
      ["insert", CONST, [[250, 420], [430, 420]]],
      ["insert", SOLID, line(380, 300, 760, 300, 7)],
      ["step", 800],
    ],
  },
  {
    name: "06-distance-constraints",
    covers: "Distance constraints and joints: a stroke drawn across an existing object gets joint links to it (phys_intersection_links), both fall together.",
    commands: [
      ["seed", 1], ["empty", 1024, 768], floor(),
      ["insert", SOLID, box(420, 200, 160, 40)],
      ["insert", SOLID, [[470, 150], [480, 230], [500, 300], [540, 320]]],
      ["dump"],
      ["step", 600],
    ],
  },
  {
    name: "07-rope-deformation",
    covers: "Rope deformation: a 24-point wire (soft) object falls across a motionless peg and drapes over it.",
    commands: [
      ["seed", 1], ["empty", 1024, 768], floor(),
      ["insert", CONST, [[480, 470], [512, 430], [544, 470]]],
      ["insert", SOFT, line(300, 300, 724, 300, 24)],
      ["step", 900],
    ],
  },
  {
    name: "08-rope-breakage",
    covers: "Rope breakage on the historical level 5 (tear.map), as its own drawing suggests: a 'massive' 80-point scribble dropped on the tearable wire stretches two links by more than 20 units and they tear.",
    commands: [
      ["seed", 1], ["load", "tear.map"], ["step", 30],
      ["insert", SOLID, spiral(540, 80, 10, 60, 5, 80)],
      ["step", 600],
      ["dump"],
    ],
  },
  {
    name: "08b-rope-wire-joints",
    covers: "Wire jointed to a motionless bar (joint weight 1 on the wire side) holding a solid jointed to its lower end.",
    commands: [
      ["seed", 1], ["empty", 1024, 768], floor(760),
      ["insert", CONST, [[440, 100], [580, 100]]],
      ["insert", SOFT, line(512, 80, 512, 420, 12)],
      ["insert", SOLID, circle(512, 440, 40, 24, true)],
      ["dump"],
      ["step", 1200],
      ["dump"],
    ],
  },
  {
    name: "09-bendable",
    covers: "Bendable objects: a bendable bar lands on a peg; link rest lengths adapt by 20 % of any deviation above one unit.",
    commands: [
      ["seed", 1], ["empty", 1024, 768], floor(),
      ["insert", CONST, [[490, 520], [512, 480], [534, 520]]],
      ["insert", BEND, line(330, 400, 694, 400, 9)],
      ["step", 900],
      ["dump"],
    ],
  },
  {
    name: "10-polygon-construction",
    covers: "Polygon construction: a closed 16-point solid (all pairwise links) and a closed loop rope (loop link of rest length 16) fall on the floor.",
    commands: [
      ["seed", 1], ["empty", 1024, 768], floor(),
      ["insert", SOLID, circle(350, 300, 60, 16, true)],
      ["insert", LOOP_SOFT, circle(700, 250, 70, 20)],
      ["dump"],
      ["step", 800],
    ],
  },
  {
    name: "11-multiple-interacting",
    covers: "Multiple interacting objects: a stack, a rope, a flying object (rand()), and the red player touching the green target (play condition, both become flying).",
    commands: [
      ["seed", 12345], ["empty", 1024, 768], floor(),
      ["insert", TARGET_CONST, box(800, 640, 60, 40)],
      ["insert", FLY_WHITE, circle(200, 200, 15, 6, true)],
      ["insert", SOLID, box(300, 600, 100, 60)],
      ["insert", SOLID, box(320, 450, 60, 60)],
      ["insert", SOFT, line(450, 350, 650, 380, 10)],
      ["insert", PLAYER, circle(830, 450, 20, 10, true)],
      ["step", 120],
      ["insert", SOLID, [[640, 380], [690, 420], [760, 470], [880, 560], [900, 600]]],
      ["step", 1100],
    ],
  },
  {
    name: "12-delete-and-restart",
    covers: "Object deletion and restart: remove_back (D key), an object falling off the map is removed, the player falling off sets the fail condition, then a historical map is loaded, an object drawn, deleted, and the map reloaded (R key).",
    commands: [
      ["seed", 1], ["empty", 1024, 768],
      ["insert", CONST, [[0, 600], [400, 600]]],
      ["insert", TARGET_CONST, box(100, 560, 40, 40)],
      ["insert", SOLID, box(200, 500, 50, 50)],
      ["insert", SOLID, box(260, 400, 50, 50)],
      ["step", 60],
      ["remove_back"],
      ["step", 60],
      ["insert", PLAYER, circle(600, 300, 20, 8, true)],
      ["step", 400],
      ["load", "start.map"],
      ["step", 30],
      ["insert", SOLID, box(600, 300, 60, 60)],
      ["step", 100],
      ["remove_back"],
      ["step", 20],
      ["insert", SOLID, box(255, 430, 50, 40)],
      ["step", 100],
      ["reload"],
      ["step", 50],
    ],
  },
  {
    name: "13-game-frames",
    covers: "The game's own timing: phys_update() called with 16 ms frames (2 or 3 steps per frame), 50 ms stalls clamped to four steps, and time stopped (no calls).",
    commands: [
      ["seed", 1], ["load", "push.map"],
      ...Array.from({ length: 120 }, () => ["frame_ms", 16]),
      ["insert", SOLID, box(150, 300, 80, 60)],
      ...Array.from({ length: 10 }, () => ["frame_ms", 50]),
      ...Array.from({ length: 200 }, () => ["frame_ms", 16]),
    ],
  },
  {
    name: "15-degenerate-point",
    covers: "Degenerate input: a solid whose last point repeats its first exactly. The link of length zero divides 0 by 0 and the object becomes NaN in the original too; only the NaN bit patterns can differ.",
    commands: [["seed", 1], ["empty", 1024, 768], floor(), ["insert", SOLID, [[500, 300], [560, 300], [560, 360], [500, 300]]], ["step", 20]],
  },
  {
    name: "14-rand-probe",
    covers: "The C library generator: the first values of glibc rand() for three seeds.",
    commands: [["seed", 1], ["rand_probe", 64], ["seed", 12345], ["rand_probe", 64], ["seed", 4294967295], ["rand_probe", 64]],
  },
];

// One scenario per historical level: load the map, simulate eight seconds with no input.
const MAP_LIST = readFileSync(join(ROOT, "public/maps/maps.list"), "latin1").split("\n").filter(Boolean);
MAP_LIST.forEach((name, i) => {
  SCENARIOS.push({
    name: `map-${String(i + 1).padStart(2, "0")}-${name.replace(/\.map$/, "")}`,
    covers: `Historical level ${i + 1} (${name}) loaded and simulated for 1024 ticks (8 s) with no input.`,
    commands: [["seed", 1000 + i], ["load", name], ["step", 1024]],
  });
});

const u32 = new Uint32Array(1);
const f32 = new Float32Array(u32.buffer);
const bits = (x) => {
  f32[0] = x;
  return u32[0].toString(16).padStart(8, "0");
};

export function toText(sc) {
  const out = [`# ${sc.name}: ${sc.covers}`];
  for (const c of sc.commands) {
    const [op, ...a] = c;
    switch (op) {
      case "insert":
        out.push(`insert ${a[0]} ${a[1].length} ${a[1].map(([x, y]) => `${bits(x)} ${bits(y)}`).join(" ")}`);
        break;
      case "pick":
      case "pick_move":
        out.push(`${op} ${bits(a[0])} ${bits(a[1])}`);
        break;
      case "frame_ms": {
        // caph.c: phys_update((float) dt * 0.001f), dt an int number of milliseconds
        const dt = Math.fround(Math.fround(a[0]) * Math.fround(0.001));
        out.push(`frame ${bits(dt)}`);
        break;
      }
      default:
        out.push([op, ...a].join(" "));
    }
  }
  return out.join("\n") + "\n";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  mkdirSync(join(ROOT, "scenarios/txt"), { recursive: true });
  for (const sc of SCENARIOS) {
    writeFileSync(join(ROOT, "scenarios", `${sc.name}.json`), JSON.stringify(sc, null, 1) + "\n");
    writeFileSync(join(ROOT, "scenarios/txt", `${sc.name}.txt`), toText(sc));
  }
  console.log(`${SCENARIOS.length} scenarios written`);
}
