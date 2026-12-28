// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only (M3). One whole game, from the title screen through all
// 25 levels, played three ways on the restored page: key events on the
// game page, touch presses on the toolbar page's buttons (src/touch.js),
// and a simulated gamepad plugged in after the game started
// (src/pad.js). Each must equal the unmodified original frame by frame,
// sounds included, and the three traces must equal each other.
//
// The replay (test/fixtures/input-replay.json) never toggles on two steps
// in a row, which a gamepad read once per step could not do. It is played
// OFFSET steps late: the pad is plugged in at step PLUG, after the
// original's gamepad loop has already run once without a pad, which in the
// original stops that loop for good.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { serve, launch, evaluate, openDisplay, compareWithOracle } from "./support/browser.mjs";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));
const PORT = 9300 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}/`;
const replay = JSON.parse(await readFile(new URL("./fixtures/input-replay.json", import.meta.url), "utf8"));
const OFFSET = 30;
const PLUG = 10;
const END = replay.lastStep + OFFSET + 70; // into the congratulations

function stepActions(transport) {
  const map = new Map();
  const add = (step, action) => {
    if (!map.has(step)) map.set(step, []);
    map.get(step).push(action);
  };
  if (transport === "pad") add(PLUG, ["plug"]);
  for (const [step, type, key] of replay.keys) add(step + OFFSET, [type, key]);
  return map;
}

let server, browser;
const runs = {};
before(async () => {
  server = await serve(PUBLIC, PORT);
  browser = await launch();
  await browser.cdp.send("Network.enable");
  await browser.cdp.send("Network.setBlockedURLs", { urls: ["*gc.zgo.at*", "*goatcounter*"] });
});
after(async () => {
  await browser?.close();
  server?.close();
});

test("the replay never toggles on two steps in a row, and is played OFFSET steps late", () => {
  const toggles = replay.keys.filter(([, type, key]) => type === "down" && key === " ").map(([step]) => step);
  assert.ok(toggles.length > 50);
  toggles.slice(1).forEach((step, i) => assert.ok(step - toggles[i] >= 2, `toggles at ${toggles[i]} and ${step}`));
  assert.deepEqual(replay.keys[0], [0, "down", "Enter"]);
  assert.ok(PLUG > 1 && PLUG < OFFSET);
});

for (const transport of ["keys", "touch", "pad"]) {
  test(`the whole game played by ${transport} equals the original`, async () => {
    const run = await compareWithOracle(browser.cdp, BASE, `?seed=${replay.seed}`, {
      rate: 60, frames: END, stepActions: stepActions(transport), transport,
    });
    const end = run.oracle.at(-1);
    assert.equal(end.congrats, true, "the game is finished");
    assert.equal(end.deaths, "0");
    assert.equal(end.level, "25");
    runs[transport] = run;
  });
}

test("keys, touch and gamepad give identical traces", () => {
  for (const transport of ["keys", "touch", "pad"]) assert.ok(runs[transport], `${transport} ran`);
  // Compared frame by frame, so that a failure names the first frame that
  // differs instead of printing two whole games.
  const same = (name, a, b) => {
    assert.equal(a.out.length, b.out.length, `${name}: as many frames`);
    const at = a.out.findIndex((o, i) => JSON.stringify([o.steps, o.state]) !== JSON.stringify([b.out[i].steps, b.out[i].state]));
    assert.equal(at, -1, `${name}: first different display frame ${at}: ${JSON.stringify(a.out[at])} vs ${JSON.stringify(b.out[at])}`);
  };
  same("touch = keys", runs.touch, runs.keys);
  same("pad = keys", runs.pad, runs.keys);
  assert.deepEqual(runs.touch.sound, runs.keys.sound, "touch sounds = key sounds");
  assert.equal(runs.pad.sound.length, runs.keys.sound.length);
});

// A pad driven step by step on a page under the fake 60 Hz display
// (openDisplay): [frames to run, button to press or release] pairs.
async function padSession(url, script) {
  await openDisplay(browser.cdp, url);
  return evaluate(browser.cdp, `(() => {
    const STEP = 1000 / 60;
    const log = [];
    const run = (n) => { for (let i = 0; i < n; i++) window.__display(STEP); };
    const set = (i, pressed) => { window.__pad.buttons[i] = { pressed, touched: pressed, value: pressed ? 1 : 0 }; };
    const selected = (id) => [...document.querySelectorAll('#' + id + ' .menu .item')].findIndex((e) => e.classList.contains('selected'));
    for (const [frames, action, button] of ${JSON.stringify(script)}) {
      run(frames);
      if (action === 'plug') window.__pad = { id: 'test pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
      else if (action === 'press') set(button, true);
      else if (action === 'release') set(button, false);
      else if (action === 'look') log.push({ ...window.__state(), selected: selected('title'), jumpLit: document.getElementById('button-jump').classList.contains('light'), screen: window.LibreArcade ? window.LibreArcade.screen() : null });
    }
    return log;
  })()`);
}

const A = 0, BACK = 8, START = 9, UP = 12, DOWN = 13, RIGHT = 15;

test("a pad plugged in after the start: the original never reads it, the restored page does", async () => {
  const level = encodeURIComponent(JSON.stringify([[100, 300], [700, 60], [[0, 348, 768, 132, 1]], []]));
  const script = [[5, "plug"], [5, "look"], [0, "press", RIGHT], [30, "look"]];
  const [o0, o1] = await padSession(`${BASE}original/index.html?level=${level}`, script);
  assert.equal(o1.x, o0.x, "the original does not move");
  const [r0, r1] = await padSession(`${BASE}game.html?level=${level}`, script);
  assert.equal(r0.x, o0.x);
  assert.ok(r1.x > r0.x + 100, "the restored page walks right");
  // The same pad present from the first frame works in the original too.
  const [p0, p1] = await padSession(`${BASE}original/index.html?level=${level}`, [[0, "plug"], [5, "look"], [0, "press", RIGHT], [30, "look"]]);
  assert.equal(p1.x - p0.x, r1.x - r0.x, "as far as the original walks with a pad it saw from the start");
});

test("pad menus: d-pad chooses, A or Start confirms, Back goes back; A on the controls screen lights the jump button; A that starts a game does not jump", async () => {
  const log = await padSession(`${BASE}game.html`, [
    [5, "plug"],
    [2, "press", DOWN], [2, "release", DOWN], [2, "look"], // 0: CONTROLS selected
    [0, "press", A], [2, "look"], // 1: on the controls screen
    [0, "release", A], [2, "press", A], [2, "look"], // 2: A there lights JUMP, stays
    [0, "release", A], [2, "press", BACK], [2, "look"], // 3: Back: title
    [0, "release", BACK], [2, "press", UP], [2, "release", UP], [2, "look"], // 4: START selected
    [0, "press", START], [2, "release", START], [2, "look"], // 5: Start: playing level 1
    [30, "press", A], [1, "look"], [20, "look"], // 6, 7: A pressed during play jumps
  ]);
  assert.equal(log[0].selected, 1);
  assert.equal(log[1].screen, "controls");
  assert.equal(log[2].screen, "controls");
  assert.equal(log[2].jumpLit, true, "the controls screen shows A pressed");
  assert.equal(log[3].screen, "title");
  assert.equal(log[4].selected, 0);
  assert.equal(log[5].screen, "play");
  assert.ok(log[7].y < log[6].y, "A pressed during play jumps");

  const held = await padSession(`${BASE}game.html`, [
    [5, "plug"], [0, "press", A], [2, "look"], [40, "look"], [0, "release", A], [2, "press", A], [20, "look"],
  ]);
  assert.equal(held[0].screen, "play", "A started the game");
  assert.equal(held[1].y, held[0].y, "held from the title, A does not jump");
  assert.ok(held[2].y < held[1].y, "pressed again, it jumps");
});
