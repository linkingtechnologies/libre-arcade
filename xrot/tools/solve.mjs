// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Looks for a sequence of left and right presses that brings the ball to the
// goal, so that the comparison also covers the end of a course. A beam search
// over the port's own engine; the oracle then has to agree on every step.

import courses from '../public/src/courses.js';
import pixmaps from '../public/src/pixmaps.js';
import { GOAL_COLOUR, MAP, buildCourse, key, move, newBall, wallPictures } from '../public/src/engine.js';
import { decode } from '../public/src/pictures.js';
import { glibcRand } from '../public/src/rand.js';

const walls = wallPictures(Object.fromEntries(Object.entries(pixmaps).map(([n, p]) => [n, decode(p)])));
const CELL = 8;
const SIDE = MAP / CELL;
const BEAM = 600;
const HOLD = 6;
const cache = new Map();

// distance to the goal over the cells the ball's centre can occupy
function distances(map) {
  const free = new Uint8Array(SIDE * SIDE);
  const goal = [];
  for (let cy = 1; cy < SIDE - 1; cy++) {
    for (let cx = 1; cx < SIDE - 1; cx++) {
      const x = cx * CELL + 4;
      const y = cy * CELL + 4;
      let open = 1;
      for (let j = -6; j <= 6 && open; j += 2) {
        for (let i = -6; i <= 6; i += 2) {
          const value = map[(y + j) * MAP + x + i];
          if (value && value !== GOAL_COLOUR) {
            open = 0;
            break;
          }
          if (value === GOAL_COLOUR) goal.push(cy * SIDE + cx);
        }
      }
      free[cy * SIDE + cx] = open;
    }
  }
  const distance = new Int32Array(SIDE * SIDE).fill(1 << 20);
  const queue = [];
  for (const at of goal) {
    distance[at] = 0;
    queue.push(at);
  }
  for (let q = 0; q < queue.length; q++) {
    const at = queue[q];
    for (const next of [at - 1, at + 1, at - SIDE, at + SIDE]) {
      if (free[next] && distance[next] > distance[at] + 1) {
        distance[next] = distance[at] + 1;
        queue.push(next);
      }
    }
  }
  return distance;
}

export function solve(course, seed, maxTicks = 3600) {
  const id = `${course}:${seed}:${maxTicks}`;
  if (cache.has(id)) return cache.get(id);
  const rand = glibcRand(seed);
  rand();
  const map = buildCourse(courses, walls, course, rand);
  const start = newBall(courses, course, rand);
  const distance = distances(map);
  const score = (b) => distance[Math.trunc(b.y / CELL) * SIDE + Math.trunc(b.x / CELL)];

  let beam = [{ ball: start, path: null }];
  let found = null;
  for (let tick = 0; tick < maxTicks && !found && beam.length; tick += HOLD) {
    const next = new Map();
    for (const node of beam) {
      for (const turn of [-1, 0, 1]) {
        const ball = { ...node.ball };
        key(ball, 'left', turn < 0);
        key(ball, 'right', turn > 0);
        let steps = 0;
        while (steps < HOLD && !ball.goal) {
          move(ball, map);
          steps++;
        }
        const path = { turn, previous: node.path };
        if (ball.goal) {
          found = { ticks: tick + steps, path };
          break;
        }
        const state = `${ball.deg},${ball.x >> 2},${ball.y >> 2},${ball.vx >> 8},${ball.vy >> 8}`;
        if (!next.has(state)) next.set(state, { ball, path, score: score(ball) });
      }
      if (found) break;
    }
    beam = [...next.values()].sort((a, b) => a.score - b.score);
    // keep the best of each cell, so that the beam does not crowd one corner
    const cells = new Map();
    beam = beam.filter((n) => {
      const cell = `${n.ball.x >> 4},${n.ball.y >> 4}`;
      cells.set(cell, (cells.get(cell) ?? 0) + 1);
      return cells.get(cell) <= 12;
    }).slice(0, BEAM);
  }

  let way = null;
  if (found) {
    const turns = [];
    for (let p = found.path; p; p = p.previous) turns.push(p.turn);
    turns.reverse();
    const events = [];
    let held = 0;
    turns.forEach((turn, i) => {
      if (turn === held) return;
      events.push([i * HOLD, 'left', turn < 0 ? 1 : 0], [i * HOLD, 'right', turn > 0 ? 1 : 0]);
      held = turn;
    });
    way = { ticks: found.ticks, events };
  }
  cache.set(id, way);
  return way;
}
