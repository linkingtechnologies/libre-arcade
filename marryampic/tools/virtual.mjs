// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs the page's game in Node on a virtual clock, the same way tools/oracle/harness.cc runs the original:
// same event queue, same timer, and one log line for every screen update and every sound.

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Marryampic, defaultSetup } from "../public/src/game.mjs";
import { decodePng } from "../public/src/png.mjs";
import { Surface } from "../public/src/screen.mjs";

export const CARDSETS = ["Animals", "Arcade", "Instruments"];
const END = Symbol("end of script");
const cache = new Map();

async function picture(url) {
  if (!cache.has(url.href)) cache.set(url.href, await readFile(url).then((bytes) => decodePng(new Uint8Array(bytes)), () => null));
  return cache.get(url.href);
}

// FNV-1a over the RGB bytes, as two 32-bit halves of the 64-bit product.
export function screenHash(surface) {
  let hi = 0xcbf29ce4;
  let lo = 0x84222325;
  const d = surface.data;
  for (let i = 0; i < d.length; i++) {
    if ((i & 3) === 3) continue;
    lo = (lo ^ d[i]) >>> 0;
    const low = lo * 0x1b3;
    hi = (Math.imul(hi, 0x1b3) + Math.floor(low / 0x100000000) + (lo << 8)) >>> 0;
    lo = low >>> 0;
  }
  return hi.toString(16).padStart(8, "0") + lo.toString(16).padStart(8, "0");
}

// events: [{t, kind: "move"|"down"|"key"|"quit", ...}] in time order. bot(world) is called when the game
// waits for an event and the queue is empty; it returns more events.
export async function runScript({ events = [], setup = {}, bot = null, end = 3_600_000, onUpdate = null }) {
  const queue = [...events];
  const script = [...events];
  const log = [];
  let now = 0;
  let timer = null;
  let mouse = { x: 0, y: 0 };
  let screen = null;
  const advance = (to) => {
    while (timer && timer.next <= to) {
      now = timer.next;
      timer.next += timer.interval;
      timer.fn();
    }
    now = to;
    if (now > end) throw END;
  };
  const take = () => {
    if (!queue.length || queue[0].t > now) return null;
    const event = queue.shift();
    if (event.kind === "move" || event.kind === "down") mouse = { x: event.x, y: event.y };
    return { ...event, type: event.kind };
  };
  const io = {
    cardsets: CARDSETS,
    ticks: () => now,
    mouse: () => mouse,
    delay: async (ms) => advance(now + ms),
    poll: () => take(),
    async wait() {
      for (;;) {
        const event = take();
        if (event) return event;
        if (!queue.length && bot) {
          const more = bot(game, now);
          queue.push(...more);
          script.push(...more);
        }
        let next = queue.length ? queue[0].t : end + 1;
        if (timer && timer.next < next) next = timer.next;
        advance(next);
      }
    },
    setTimer: (interval, fn) => {
      timer = interval ? { interval, fn, next: now + interval } : null;
    },
    screen: (w, h) => (screen = new Surface(w, h)),
    update: () => {
      log.push(`${now} U ${screenHash(screen)}`);
      onUpdate?.(screen, log.length - 1);
    },
    play: (file) => log.push(`${now} P ${file}`),
    load: (path) => picture(new URL(`../public/${path}`, import.meta.url)),
    text: (path) => readFile(new URL(`../public/${path}`, import.meta.url), "utf8"),
  };
  const game = new Marryampic(io, { setup: { ...defaultSetup(), ...structuredClone(setup) } });
  try {
    await game.run();
  } catch (error) {
    if (error !== END) throw error;
    log.push(`${now} END`);
  }
  return { log, script, game };
}

export const digest = (log) => createHash("sha256").update(log.join("\n")).digest("hex");
