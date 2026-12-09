// SPDX-License-Identifier: GPL-3.0-or-later
// Dev tooling only. Runs the original game and the restored page side by
// side in headless Chrome (DevTools protocol, no dependency).
//
// - The oracle is public/original/index.html, unmodified, under the M0
//   harness's virtual clock at exactly 60 frames per second.
// - The restoration is public/game.html with its real fixed-step shim. Only
//   the display is simulated: requestAnimationFrame is replaced, before any
//   page script, by a fake display refreshing at the rate a test picks. The
//   shim reads that as its native rAF and turns it into 60 Hz game steps.
//
// A test applies inputs on display frames, records after each display frame
// how many game steps have run, then replays the same inputs on the oracle at
// the steps where they actually landed, and compares the states step by step.

import assert from "node:assert/strict";
import { serve, launch, open, run, evaluate, setInit, INIT, STATE_JS } from "../../tools/m0/harness.mjs";
import { drawsSource } from "../../tools/m2/draws.mjs";

export { serve, launch, open, run, evaluate, INIT };

export const STEP = 1000 / 60;
export const MAX_CATCH_UP = 4;

// Records every sound the game starts: each TinyMusic Sequence.play()
// creates an oscillator, calls start(), then schedules its notes on
// osc.frequency. One entry per start(): [game step, the first four scheduled
// frequencies (Hz, rounded), the context's state]. With synthetic keys only,
// the AudioContext stays suspended, so its clock is frozen and the looping
// music never restarts on its own: the list depends on the game alone.
export const AUDIO_JS = `(() => {
  window.__sound = [];
  const notes = new WeakMap(); // osc.frequency -> its entry's note list
  const set = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function (value, time) {
    const list = notes.get(this);
    if (list && list.length < 4) list.push(Math.round(value));
    return set.call(this, value, time);
  };
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...args) {
    const list = [];
    notes.set(this.frequency, list);
    window.__sound.push([Math.round(performance.now() / (1000 / 60)), list, this.context.state]);
    return start.apply(this, args);
  };
})();`;

// A display that refreshes when the test says so. No performance.now
// override: the shim provides the game's clock.
export const DISPLAY_INIT = `(() => {
  let seq = 0, display = 0;
  const queue = [];
  window.requestAnimationFrame = (cb) => { queue.push([++seq, cb]); return seq; };
  window.cancelAnimationFrame = (id) => { const i = queue.findIndex((e) => e[0] === id); if (i >= 0) queue.splice(i, 1); };
  window.__display = (dt) => { display += dt; for (const [, cb] of queue.splice(0)) cb(display); };
  let seed = Number(new URLSearchParams(location.search).get('seed') || 1) >>> 0;
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  window.__pad = null;
  Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad, null, null, null], configurable: true });
  ${STATE_JS}
})();
${AUDIO_JS}`;

export async function openDisplay(cdp, url) {
  await setInit(cdp, DISPLAY_INIT);
  const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
  await cdp.send("Page.navigate", { url });
  await loaded;
}

// The toolbar page with its frame on game.html + query (the frame starts
// on game.html; the display does not run until the test drives it).
export async function openShell(cdp, base, query) {
  await openDisplay(cdp, `${base}index.html`);
  if (!query) return;
  await evaluate(cdp, `new Promise((ok) => {
    const frame = document.getElementById('game');
    frame.addEventListener('load', () => ok(true), { once: true });
    frame.src = 'game.html' + ${JSON.stringify(query)};
  })`);
}

// Drives the restored page: `frames` display frames of `dt` ms each.
// Inputs are keyed by display frame (`actions`) or by game step
// (`stepActions`: applied before the first display frame that starts with
// that many steps run; a display at 60 Hz or more reaches every step).
// Returns, per display frame, the number of game steps run so far, the state
// and whether inputs were applied before it; each input with the step count
// at which it was applied; the sounds; and step inputs never applied.
//
// `transport` says how an input reaches the game (M3):
// - "keys": a key event on the game page, as a keyboard sends it;
// - "framekeys": the same, with the game in the toolbar page's frame (the
//   page is opened by the test, with its own query string);
// - "touch": a touch press or release on the toolbar page's touch button
//   for that key (src/touch.js), with the game in its frame;
// - "pad": the simulated gamepad's button for that key (src/pad.js reads
//   it once per step). ["plug"] connects the pad, all buttons released. A
//   release in the same step as its press is made one step later: a
//   gamepad read once per step would never see the press otherwise.
export const PAD_BUTTONS = { Enter: 0, w: 0, " ": 1, Escape: 8, ArrowUp: 12, ArrowDown: 13, a: 14, ArrowLeft: 14, d: 15, ArrowRight: 15 };
export const TOUCH_SLOTS = { a: 0, ArrowLeft: 0, d: 1, ArrowRight: 1, " ": 2, Escape: 2, w: 3, ArrowUp: 3, Enter: 3 };

export async function runDisplay(cdp, { frames, dt, actions = new Map(), stepActions = new Map(), gaps = new Map(), transport = "keys" }) {
  const scope = transport === "touch" || transport === "framekeys" ? "document.getElementById('game').contentWindow" : "window";
  return evaluate(cdp, `(async () => {
    const W = ${scope};
    const actions = new Map(${JSON.stringify([...actions])});
    const stepActions = new Map(${JSON.stringify([...stepActions])});
    const gaps = new Map(${JSON.stringify([...gaps])});
    const transport = ${JSON.stringify(transport)};
    const PAD = ${JSON.stringify(PAD_BUTTONS)};
    const SLOTS = ${JSON.stringify(TOUCH_SLOTS)};
    const STEP = ${STEP};
    const ch = new W.MessageChannel();
    const tick = () => new Promise((r) => { ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
    const steps = () => Math.round(W.performance.now() / STEP);
    const pressedAt = new Map(); // pad button -> step of its press
    let later = []; // [step, button]: pad releases put off by one step
    const button = (i, pressed) => { W.__pad.buttons[i] = { pressed, touched: pressed, value: pressed ? 1 : 0 }; W.__pad.timestamp += 1; };
    const apply = (now, type, key) => {
      if (transport === 'keys' || transport === 'framekeys') {
        W.document.dispatchEvent(new W.KeyboardEvent(type === 'down' ? 'keydown' : 'keyup', { key, bubbles: true, cancelable: true }));
      } else if (transport === 'touch') {
        const slot = SLOTS[key];
        const target = document.querySelectorAll('#touchControls button')[slot];
        target.dispatchEvent(new PointerEvent(type === 'down' ? 'pointerdown' : 'pointerup',
          { pointerId: 10 + slot, pointerType: 'touch', isPrimary: false, bubbles: true, cancelable: true }));
      } else if (type === 'plug') {
        W.__pad = { id: 'test pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0],
          buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
      } else if (type === 'down') {
        button(PAD[key], true);
        pressedAt.set(PAD[key], now);
      } else if (pressedAt.get(PAD[key]) === now) {
        later.push([now + 1, PAD[key]]);
      } else {
        button(PAD[key], false);
      }
    };
    const out = [], inputs = [];
    for (let f = 0; f < ${frames}; f++) {
      const now = steps();
      for (const [at, i] of later) if (at <= now) button(i, false);
      later = later.filter(([at]) => at > now);
      const due = [...(actions.get(f) || []), ...(stepActions.get(now) || [])];
      stepActions.delete(now);
      for (const [type, key] of due) {
        if (type !== 'plug') inputs.push([now, type, key]);
        apply(now, type, key);
      }
      W.__display(gaps.get(f) ?? ${dt});
      // Let the shim run its extra steps (one task each) and the game's
      // async code settle.
      for (let i = 0; i < ${MAX_CATCH_UP + 3}; i++) await tick();
      out.push({ steps: steps(), state: W.__state(), input: due.some(([type]) => type !== 'plug') });
    }
    return { out, inputs, sound: W.__sound, missed: [...stepActions.keys()].filter((k) => k < steps()) };
  })()`);
}

// The unmodified original under the M0 virtual clock, recording sounds too.
// public/src/draws.js runs first, as in game.html (decision D13): it picks
// its seed with the harness's seeded Math.random and replaces it, so both
// pages draw the same random levels from the same numbers.
export async function openOracle(cdp, url) {
  await setInit(cdp, INIT + AUDIO_JS + drawsSource());
  const loaded = new Promise((ok) => cdp.on((m) => m.method === "Page.loadEventFired" && ok()));
  await cdp.send("Page.navigate", { url });
  await loaded;
}

// The oracle, with inputs at given game steps (step n = before step n+1).
export async function runOracle(cdp, url, { steps, inputs }) {
  await openOracle(cdp, url);
  const actions = new Map();
  for (const [step, type, key] of inputs) {
    if (!actions.has(step)) actions.set(step, []);
    actions.get(step).push([type, key]);
  }
  return run(cdp, { frames: steps, dt: STEP, actions });
}

// Keys as [step, type, key] (test/fixtures/solutions.json) to a Map.
export function byStep(keys) {
  const map = new Map();
  for (const [step, type, key] of keys) {
    if (!map.has(step)) map.set(step, []);
    map.get(step).push([type, key]);
  }
  return map;
}

// Plays the restored page (base + "game.html" + query) on a display at
// `rate` Hz, then the unmodified original (base + "original/index.html" +
// query) at 60 Hz with every input at the step where it landed, and compares
// the two after every display frame. Space toggles the layer in its keydown
// handler, between steps: above 60 Hz the display frames from an input until
// the next game step show a state the oracle, which records once per step,
// never records, so those are skipped (at most 10 %, or the comparison
// fails). The sounds must match in order, step and notes.
//
// With transport "touch" the toolbar page (index.html) is opened and its
// frame pointed at game.html + query; with "pad" each toggle sound is
// recorded one step later than the oracle's (the pad's B is read at the
// start of the step that a Space press precedes: the same moment, on the
// other side of the step boundary), and only those may differ by a step.
//
// With transport "framekeys" the toolbar page is opened with the query as
// its own address, as a shared link would be. `oracleQuery` is the original's
// query when it differs (a level written out by the editor).
export async function compareWithOracle(cdp, base, query, { rate, frames, actions, stepActions, transport = "keys", oracleQuery = query }) {
  if (transport === "touch") await openShell(cdp, base, query);
  else if (transport === "framekeys") await openDisplay(cdp, `${base}index.html${query}`);
  else await openDisplay(cdp, `${base}game.html${query}`);
  const { out, inputs, sound, missed } = await runDisplay(cdp, { frames, dt: 1000 / rate, actions, stepActions, transport });
  assert.deepEqual(missed, [], "every step input applied at its step");
  const total = out.at(-1).steps;
  const oracle = await runOracle(cdp, `${base}original/index.html${oracleQuery}`, { steps: total, inputs });
  const oracleSound = await evaluate(cdp, "window.__sound");
  let compared = 0;
  let waiting = null; // step count at the last input, until a step runs
  for (const [f, { steps, state, input }] of out.entries()) {
    if (input) waiting = f === 0 ? 0 : out[f - 1].steps;
    if (waiting !== null && steps === waiting) continue;
    waiting = null;
    if (steps === 0) continue;
    assert.deepEqual(state, oracle[steps - 1], `display frame ${f} (${rate} Hz), game step ${steps}`);
    compared += 1;
  }
  assert.ok(compared >= 0.9 * out.length, `compared ${compared} of ${out.length} display frames`);
  if (transport === "pad") {
    const toggles = new Set(inputs.filter(([, type, key]) => type === "down" && key === " ").map(([step]) => step));
    assert.equal(sound.length, oracleSound.length, "as many sounds as the original");
    let shifted = 0;
    const aligned = sound.map(([step, notes, state], i) => {
      const [oracleStep] = oracleSound[i];
      if (step === oracleStep + 1 && toggles.has(oracleStep)) { shifted += 1; return [oracleStep, notes, state]; }
      return [step, notes, state];
    });
    assert.deepEqual(aligned, oracleSound, "the same sounds in the same order, toggles a step later");
    assert.equal(shifted, toggles.size, "every toggle sound, and only those, a step later");
  } else {
    assert.deepEqual(sound, oracleSound, "the same sounds, at the same steps, in the same order");
  }
  return { out, total, oracle, sound, inputs };
}

// Seeded pseudo-random key presses, keyed by display frame.
export function randomInputs(seed, frames, perSecondDisplay) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const keys = ["a", "d", "w", " ", "ArrowLeft", "ArrowRight", "ArrowUp"];
  const down = new Set();
  const actions = new Map();
  for (let f = 1; f < frames; f++) {
    if (rnd() < 6 / perSecondDisplay) {
      const key = keys[Math.floor(rnd() * keys.length)];
      if (key === " ") actions.set(f, [["down", " "], ["up", " "]]);
      else if (down.has(key)) { down.delete(key); actions.set(f, [["up", key]]); }
      else { down.add(key); actions.set(f, [["down", key]]); }
    }
  }
  return actions;
}
