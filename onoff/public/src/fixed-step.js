// SPDX-License-Identifier: GPL-3.0-or-later
// Libre Arcade addition, not part of ONOFF. Loaded by game.html before the
// original game's modules.
//
// ONOFF moves everything by Math.round(speed * frameTime / 1000) pixels per
// animation frame, so its physics depend on the display's refresh rate: the
// jump is 130 px at 60 Hz, 65 px at 120 Hz and 44 px at 144 Hz. The game was
// made and tuned at 60 Hz. This file makes the unmodified game see a 60 Hz
// display everywhere: it replaces requestAnimationFrame and performance.now
// with a game clock that advances in whole 1/60 s steps, as many per real
// frame as real time requires. The original code is not edited.
//
// - Each step calls the callbacks queued since the previous step, in order,
//   with the game time as their timestamp, exactly as a 60 Hz display would.
// - Extra steps in the same real frame run as separate tasks, so the
//   game's async code (sleep() in death and level advance) resumes between
//   steps exactly as it does between two real frames.
// - After a long pause (hidden tab, debugger) at most MAX_CATCH_UP steps
//   run; the rest of the gap is dropped, so the game pauses with the tab
//   instead of fast-forwarding.
// See specs/design.md, "Fixed 60 Hz step".
(function () {
  const STEP = 1000 / 60;
  const MAX_CATCH_UP = 4;
  const EPSILON = 0.001; // ms

  const nativeRequest = window.requestAnimationFrame.bind(window);

  let queue = []; // [id, callback] waiting for the next game step
  let nextId = 0;
  let gameTime = 0; // milliseconds, always a whole number of steps
  let lastReal = null;
  let owed = 0; // real time not yet turned into steps
  let pendingSteps = 0;
  let nativeScheduled = false;

  const channel = new MessageChannel();
  channel.port1.onmessage = runStep;

  function scheduleNative() {
    if (nativeScheduled) return;
    nativeScheduled = true;
    nativeRequest(onNativeFrame);
  }

  function onNativeFrame(now) {
    nativeScheduled = false;
    // The first frame runs one step, as the first frame of a 60 Hz display would.
    owed += lastReal === null ? STEP : now - lastReal;
    lastReal = now;
    // EPSILON: 33.333… ms of real time is two steps, never 1.999… of them.
    let steps = Math.floor((owed + EPSILON) / STEP);
    owed -= steps * STEP;
    if (steps > MAX_CATCH_UP) {
      steps = MAX_CATCH_UP;
      owed = 0;
    }
    pendingSteps += steps;
    runStep();
  }

  function runStep() {
    if (pendingSteps === 0) {
      if (queue.length) scheduleNative();
      return;
    }
    pendingSteps -= 1;
    gameTime += STEP;
    const due = queue;
    queue = [];
    for (const [, callback] of due) {
      try {
        callback(gameTime);
      } catch (error) {
        // A throwing callback must not stop the others, as with the native API.
        setTimeout(() => { throw error; });
      }
    }
    if (pendingSteps > 0) channel.port2.postMessage(0);
    else if (queue.length) scheduleNative();
  }

  window.requestAnimationFrame = function (callback) {
    nextId += 1;
    queue.push([nextId, callback]);
    if (pendingSteps === 0) scheduleNative();
    return nextId;
  };

  window.cancelAnimationFrame = function (id) {
    queue = queue.filter((entry) => entry[0] !== id);
  };

  // sleep.js reads performance.now() next to the rAF timestamps: same clock.
  performance.now = function () {
    return gameTime;
  };
})();
