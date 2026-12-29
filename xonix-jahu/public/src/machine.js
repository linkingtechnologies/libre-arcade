// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Stands for what the C gets from the operating system: the event queue and
// the one-shot interval timer whose signal interrupts the event loop.
//
// The tick handler can itself wait for events (level change, game over).
// While it does, events go to it, and no new tick is due: the handler has not
// yet reached its setitimer().

export function createMachine(game, host) {
  let armed = null; // the pending delay in microseconds, or null
  let handler = null; // a tick suspended in pokus()
  const queue = [];
  host.setitimer = (sec, usec) => {
    armed = sec * 1e6 + usec;
  };
  host.eventsQueued = () => queue.length > 0;
  const main = game.main();

  function deliver(event) {
    if (handler) {
      if (handler.next(event).done) handler = null;
    } else main.next(event);
  }

  function drain() {
    while (queue.length) deliver(queue.shift());
  }

  main.next();
  return {
    send(event) {
      queue.push(event);
      drain();
    },
    // The timer signal. Returns false if no tick was due.
    tick() {
      if (armed === null || handler) return false;
      armed = null;
      const run = game.pohyb();
      if (!run.next().done) handler = run;
      return true;
    },
    delay: () => (handler ? null : armed),
  };
}
