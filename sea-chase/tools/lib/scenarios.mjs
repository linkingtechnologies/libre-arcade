// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Inputs for tools/lockstep.mjs: each is a generator of one input per frame, which may look at the
// port's state to decide what to press.

function* hold(frames, input = {}) {
  for (let i = 0; i < frames; i++) yield input;
}

// A player who presses things at random, changing their mind every few frames.
function wander(seed, frames, { fire = 0.1, keys = false } = {}) {
  return function* () {
    let state = seed;
    const chance = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    yield* hold(30);
    yield* hold(3, { fire: true });
    let input = {};
    for (let i = 0; i < frames; i++) {
      if (chance() < 0.04) {
        const h = chance(), v = chance();
        input = { left: h < 0.3, right: h > 0.7, up: v < 0.3, down: v > 0.7, fire: chance() < fire };
        if (keys && chance() < 0.03) input = { [['start', 'select', 'option'][Math.floor(chance() * 3)]]: true };
      }
      yield input;
    }
  };
}

const playing = (g) => g.dlist === 'game' && !g.initflag && !g.busy && !g.subex && !g.shipsunk;

// nothing can destroy the submarine; its missile too passes through the scenery if asked
const invulnerable = (clearMissile) => (c) => {
  c.ppf[0] = 0;
  c.ppl[0] &= ~0x0c;
  c.mpl[2] &= ~1;
  c.mpl[3] &= ~1;
  if (clearMissile) c.ppf[1] = 0;
};

// Takes the treasure over and over, then fires the missile: under the ship if aim, else where it is.
function* hunt(g, cheat, frames, aim) {
  for (let i = 0; i < frames; i++) {
    let input = {};
    if (playing(g)) {
      if (!g.polarm) {
        if (i % 40 === 0) {
          cheat.poke('loc', g.trx, 0);
          cheat.poke('loc', g.try_, 1);
          cheat.poke('vec', 0, 0);
          cheat.poke('vec', 0, 1);
        }
      } else if (!g.polflag) {
        if (i % 16 === 0) {
          cheat.poke('loc', aim ? g.sx1 : 0x50, 0);
          cheat.poke('loc', 0x88, 1);
          input = { fire: true };
        }
      } else if (aim) cheat.register('hposp', (g.sx1 + 4) & 255, 1);
    }
    yield input;
  }
}

export const scenarios = {
  opening: { seed: 1, *steps() { yield* hold(60); yield* hold(3, { fire: true }); yield* hold(600); } },
  attract: { seed: 3, *steps() { yield* hold(4200); } },
  menu: {
    seed: 5,
    *steps() {
      yield* hold(20);
      for (let i = 0; i < 3; i++) { yield* hold(10, { select: true }); yield* hold(30); }
      yield* hold(5, { start: true });
      yield* hold(300, { left: true });
      yield* hold(5, { option: true }); yield* hold(90); yield* hold(5, { option: true }); yield* hold(90);
      yield* hold(2, { start: true });
      yield* hold(300, { down: true });
    },
  },
  wander1: { seed: 11, steps: wander(11, 6000) },
  wander2: { seed: 12, steps: wander(12, 6000, { fire: 0.4 }) },
  wander3: { seed: 13, steps: wander(13, 6000, { keys: true }) },

  // every level in turn, past the last of the eight set-ups, with the extra submarine on the way
  victory: {
    seed: 21,
    *steps(g, cheat) {
      cheat.shield(invulnerable(true));
      yield* hold(30);
      yield* hold(3, { fire: true });
      yield* hunt(g, cheat, 16000, true);
    },
  },
  // the missile misses, and hits the scenery
  missed: {
    seed: 22,
    *steps(g, cheat) {
      cheat.shield(invulnerable(false));
      yield* hold(30);
      yield* hold(3, { fire: true });
      yield* hunt(g, cheat, 5000, false);
    },
  },
  // hardest setting: drones, their torpedoes, depth charges, then a dry tank
  drones: {
    seed: 23,
    *steps(g, cheat) {
      cheat.shield(invulnerable(false));
      yield* hold(20);
      for (let i = 0; i < 3; i++) { yield* hold(5, { select: true }); yield* hold(20); }
      let state = 23, input = {}, dry = false;
      const chance = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32);
      yield* hold(3, { fire: true });
      for (let i = 0; i < 7000; i++) {
        if (chance() < 0.05) {
          const h = chance(), v = chance();
          input = { left: h < 0.35, right: h > 0.65, up: v < 0.3, down: v > 0.7, fire: chance() < 0.6 };
        }
        if (i < 5000 && i % 200 === 0 && playing(g)) cheat.poke('fuel', 0x53);
        if (i === 5200 && playing(g)) {                    // and only the empty tank can sink it
          const safe = invulnerable(false);
          cheat.shield((c) => { if (!dry) safe(c); });
          cheat.poke('fuel', 0x12);
        }
        dry = i >= 5200 && !g.fuel;                       // read once, so both sides agree
        yield input;
      }
    },
  },
  // time runs out with a high score; the next game shows it
  timeout: {
    seed: 24,
    *steps(g, cheat) {
      cheat.shield(invulnerable(true));
      yield* hold(30);
      yield* hold(3, { fire: true });
      yield* hunt(g, cheat, 400, true);
      cheat.poke('bonus', 0x00, 2);
      cheat.poke('bonus', 0x60, 0);
      yield* hold(900);
      yield* hold(3, { fire: true });
      yield* hunt(g, cheat, 600, true);
    },
  },
};
