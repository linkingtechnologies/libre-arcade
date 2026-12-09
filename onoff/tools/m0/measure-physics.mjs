// SPDX-License-Identifier: GPL-3.0-or-later
// M0 evaluation tooling for ONOFF. Measures movement, jump, fall, death and
// level-advance timing of an unmodified build at several frame rates, with
// the virtual clock of harness.mjs. Writes JSON to stdout.
//
// Usage: node tools/m0/measure-physics.mjs <build-dir> [file] [fps,...]

import { serve, launch, open, run } from "./harness.mjs";

const [dir, file = "index.html", fpsList = "30,50,60,75,90,120,144,165,240"] = process.argv.slice(2);
const FPS = fpsList.split(",").map(Number);
const PORT = 8720 + Math.floor(Math.random() * 50);

const FLOOR = [[100, 300], [740, 20], [[0, 348, 768, 132, 1]], []];
const TALL = [[100, 0], [740, 20], [[0, 470, 768, 10, 1]], []];
// Spikes (up) on the floor to the right of the guy, and a goal further right.
const SPIKE = [[100, 300], [700, 300], [[0, 348, 768, 132, 1]], [[200, 340, 64, 8, 1, "up"]]];
const GOAL = [[100, 300], [160, 320], [[0, 348, 768, 132, 1]], []];
// A dark-layer (0) wall in front of the guy: only solid after a toggle.
const LAYER = [[100, 300], [740, 20], [[0, 348, 768, 132, 1], [0, 348, 768, 132, 0], [200, 200, 16, 148, 0]], []];

const srv = await serve(dir, PORT);
const browser = await launch();
const results = [];

async function scenario(level, fps, frames, actions) {
  await open(browser.cdp, `http://127.0.0.1:${PORT}/${file}?level=${encodeURIComponent(JSON.stringify(level))}`);
  return run(browser.cdp, { frames, dt: 1000 / fps, actions: new Map(actions) });
}

for (const fps of FPS) {
  const second = fps; // frames in one second of virtual time
  const r = { fps };

  // Walk right for exactly one second.
  let s = await scenario(FLOOR, fps, 3 + second + 2, [[2, [["down", "d"]]], [2 + second, [["up", "d"]]]]);
  r.walk_px_per_s = s[1 + second].x - s[1].x;
  r.walk_px_per_frame = s[3].x - s[2].x;

  // Jump with the key held for half a second, then released.
  s = await scenario(FLOOR, fps, 2 + 3 * second, [[2, [["down", "w"]]], [2 + Math.round(second / 2), [["up", "w"]]]]);
  const ys = s.map((st) => st.y);
  r.jump_held_apex_px = 300 - Math.min(...ys);
  const landed = ys.findIndex((y, i) => i > 3 && y === 300);
  r.jump_held_airtime_frames = landed - 2;
  r.jump_held_airtime_ms = Math.round((landed - 2) * 1000 / fps);
  r.jump_held_trace = ys.slice(1, landed + 1);

  // Jump key held for one frame only (a tap).
  s = await scenario(FLOOR, fps, 2 + 2 * second, [[2, [["down", "w"]]], [3, [["up", "w"]]]]);
  r.jump_tap_apex_px = 300 - Math.min(...s.map((st) => st.y));

  // Fall from the top of the screen onto a floor 470 px down.
  s = await scenario(TALL, fps, 2 * second, []);
  const fy = s.map((st) => st.y);
  const steps = fy.slice(1).map((y, i) => y - fy[i]);
  r.fall_max_px_per_frame = Math.max(...steps);
  r.fall_time_to_floor_ms = Math.round((fy.findIndex((y) => y === 422) + 1) * 1000 / fps);

  // Walk into spikes: death, hidden time, respawn, death counter.
  s = await scenario(SPIKE, fps, 2 * second, [[2, [["down", "d"]]]]);
  const died = s.findIndex((st) => st.guyHidden);
  const back = s.findIndex((st, i) => i > died && !st.guyHidden);
  r.death_frame = died;
  r.death_hidden_ms = Math.round((back - died) * 1000 / fps);
  r.respawn_xy = [s[back].x, s[back].y];
  r.death_counter_after = s[back].deaths;

  // Reach the goal: level advance and the congrats screen for a one-level set.
  s = await scenario(GOAL, fps, 4 * second, [[2, [["down", "d"]]], [3 + second, [["up", "d"]]]]);
  const fin = s.findIndex((st) => st.body.includes("finish"));
  const finEnd = s.findIndex((st, i) => i > fin && !st.body.includes("finish"));
  r.goal_frame = fin;
  r.finish_class_ms = Math.round((finEnd - fin) * 1000 / fps);
  r.congrats_after = s.at(-1).congrats;
  r.level_counter_after = s.at(-1).level;

  // Layers. A wall that exists only in the dark layer (0) on a floor present
  // in both layers. (a) No toggle: the guy walks through it.
  s = await scenario(LAYER, fps, second, [[2, [["down", "d"]]]]);
  r.layer_light_walks_through_dark_wall = s.some((st) => st.x > 216);
  // (b) Toggle first (space): the wall is solid, the guy stops against it.
  s = await scenario(LAYER, fps, second, [[1, [["down", " "], ["up", " "]]], [2, [["down", "d"]]]]);
  r.layer_dark_on_after_toggle = s[2].on === false;
  r.layer_dark_blocked_at_x = s.at(-1).x;
  // (c) Toggle while overlapping the wall: instant death.
  const t = 2 + Math.round(0.26 * fps);
  s = await scenario(LAYER, fps, second, [[2, [["down", "d"]]], [t, [["down", " "], ["up", " "]]]]);
  r.layer_toggle_inside_wall_dies = s.slice(t).some((st) => st.guyHidden);
  results.push(r);
}

console.log(JSON.stringify(results, null, 1));
await browser.close();
srv.close();
