// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Plays one seeded game with the port and prints its state in the same form as
// tools/oracle/Oracle.java. A simple bot supplies the keys, so that games
// reach wins; the recorded script is what the Java side replays.

import { JavaRandom } from "../public/src/java-random.js";
import { Game } from "../public/src/game.js";
import { GAME_RUNNING, KEY_SETS } from "../public/src/field.js";

const view = new DataView(new ArrayBuffer(4));
function bits(v) {
  view.setFloat32(0, v);
  return view.getUint32(0).toString(16);
}

export function stateLine(field) {
  const parts = [String(field.state)];
  for (const s of field.shariks) {
    const link = s.kind === "tail" && s.link ? field.shariks.indexOf(s.link) : -1;
    const owner = field.players.findIndex((p) => p.look === s.look);
    parts.push([bits(s.x), bits(s.y), bits(s.vx), bits(s.vy), link, owner].join(","));
  }
  return parts.join("|");
}

/** Every few frames each player heads for the nearest sphere it does not own. */
function botKeys(field, held) {
  const events = [];
  field.players.forEach((p, i) => {
    let best = null;
    let bestDistance = Infinity;
    for (const s of field.shariks) {
      if (s.kind !== "tail" || s.look === p.look) continue;
      const distance = Math.hypot(s.x - p.x, s.y - p.y);
      if (distance < bestDistance) [best, bestDistance] = [s, distance];
    }
    const [north, east, south, west] = KEY_SETS[p.keys];
    const want = new Set();
    if (best) {
      if (best.x - p.x > 8) want.add(east);
      if (p.x - best.x > 8) want.add(west);
      if (best.y - p.y > 8) want.add(south);
      if (p.y - best.y > 8) want.add(north);
    }
    for (const key of held[i]) if (!want.has(key)) events.push(["R", key]);
    for (const key of want) if (!held[i].has(key)) events.push(["P", key]);
    held[i] = want;
  });
  return events;
}

export function play({ seed, placement, players, frames }) {
  const game = new Game(new JavaRandom(seed), new JavaRandom(placement));
  game.startGame(players);
  const { field } = game;
  const held = field.players.map(() => new Set());
  const script = [`${seed} ${placement} ${players} ${frames}`];
  const lines = [];
  for (let frame = 0; frame < frames; frame++) {
    // Player 1's owner gets the fewest distractions: others react more slowly.
    if (frame % 12 === 0) {
      for (const [type, key] of botKeys(field, held)) {
        script.push(`${frame} ${type} ${key}`);
        if (type === "P") game.keyPressed(key);
        else game.keyReleased(key);
      }
    }
    game.update();
    lines.push(stateLine(field));
    if (field.state !== GAME_RUNNING) break;
  }
  return { script: script.join("\n") + "\n", lines };
}
