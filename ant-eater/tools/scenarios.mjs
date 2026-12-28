// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// The inputs used to compare the port with the cartridge. Each scenario makes a fresh `input`
// function, asked at every checkpoint.

const STICKS = [14, 13, 11, 7];                        // up, down, left, right (a clear bit is pushed)

function dice(seed) {
  let s = seed;
  return (n) => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 16) % n; };
}

// press START (or the trigger) at a chosen point of the title, then play
function fromTitle({ level = 0, players = 1, play }) {
  let selected = false, levels = 0, held = 0;
  return (context) => {
    const { name, count } = context;
    if (name === 'HDELAY') {
      held++;
      if (held % 2 === 0) return {};                   // let go between presses
      if (players === 2 && !selected) { selected = true; return { console: 2 }; }
      if (levels < level) { levels++; return { console: 4 }; }
      return { console: 1 };                           // START
    }
    if (name === 'BEGIN') return {};
    if (name === 'MAINLOOP') return play(context, count.MAINLOOP);
    return undefined;
  };
}

// a stick that changes its mind every so often, with the trigger now and then
function wanderer(seed, { hold = 40, fire = 12 } = {}) {
  const roll = dice(seed);
  let left = 0, stick = 15, trigger = false;
  return () => {
    if (left-- > 0) return undefined;
    left = 1 + roll(hold);
    stick = roll(9) === 0 ? 15 : STICKS[roll(4)];
    trigger = roll(fire) === 0;
    return { stick, fire: trigger };
  };
}

// An ant that knows the way: to the nearest lump of sugar, then home. It reads the cartridge's
// memory, so that whole levels get finished.
function collector(seed, { fire = 30 } = {}) {
  const roll = dice(seed);
  let stick = 15;
  return ({ ram }) => {
    const x = ram[0xc4], y = ram[0xc5];
    const trigger = roll(fire * 20) === 0;
    if (x & 3 || y & 7) return { stick, fire: trigger };
    const two = ram[0xf0], board = (ram[0xf3] | ram[0xf4] << 8), amflag = ram[0xce];
    const column = (px, left) => (px >> 2) - 11 - (left ? 1 : 0), row = (py) => (py >> 3) - 5;
    const at = (c, r) => ram[board + r * 40 + c];
    const carrying = ram[0xbc] !== 0;
    const targets = [];
    if (carrying) targets.push([column(0xc4, false), 18], [column(0xc4, true), 18]);
    else {
      const first = two ? 4 : 0;
      for (let i = ram[0xbd + two]; i < 4; i++) {
        const px = ram[0x80 + first + i];           // the sugar lies on the surface, row 2
        targets.push([column(px - 4, false), 2], [column(px + 4, true), 2]);
      }
    }
    const open = (c, r, dir) => {
      if (c < 0 || c > 39 || r < 0 || r > 19) return false;
      const t = at(c, r);
      if (t === 0x40 || t === 0x41 || t === 0x46 || t === 0x47) return true;
      if (t === 0x45) return dir > 1;
      return carrying ? false : t === 0x5d || t === 0x48 || t === 0x49;
    };
    // keep clear of the anteaters that are about
    const danger = [0, 1, 2].filter((i) => ram[0xdf + i]).map((i) => [(ram[0xd0 + i] >> 2) - 11, (ram[0xd3 + i] >> 3) - 5]);
    const near = (c, r) => danger.some(([ec, er]) => Math.abs(c - ec) + Math.abs(r - er) < 4);
    const steps = [[1, 0, 7], [-1, 0, 11], [0, 1, 13], [0, -1, 14]];
    const start = [column(x, amflag !== 0), row(y)];
    const seen = new Set([start.join()]);
    const queue = [[...start, -1]];
    let found = -1;
    for (let i = 0; i < queue.length && found < 0; i++) {
      const [c, r, first] = queue[i];
      for (let d = 0; d < 4; d++) {
        const nc = c + steps[d][0], nr = r + steps[d][1], key = `${nc},${nr}`;
        if (seen.has(key)) continue;
        const goal = targets.some(([tc, tr]) => tc === nc && tr === nr);
        if (!goal && (!open(nc, nr, d) || near(nc, nr))) continue;
        seen.add(key);
        const via = first < 0 ? d : first;
        if (goal) { found = via; break; }
        queue.push([nc, nr, via]);
      }
    }
    stick = found < 0 || roll(12) === 0 ? STICKS[roll(4)] : steps[found][2];
    return { stick, fire: trigger };
  };
}

// the ants never run out, three lumps are already home and no anteater gets going, so that levels
// get finished
function finisher(play, lumps = 3) {
  return (context) => {
    const { name, ram } = context;
    const two = ram[0xf0], poke = [];
    if (name === 'NEXTANT') poke.push([0x9d + two, 3]);
    if (name === 'MAINLOOP' && ram[0xbd + two] < lumps && !ram[0xbc]) poke.push([0xbd + two, lumps]);
    if (name === 'MAINLOOP') for (let i = 0; i < 3; i++) if (ram[0xdf + i]) poke.push([0xdf + i, 0]);
    const wanted = play(context);
    if (!poke.length) return wanted;
    return { ...wanted, poke };
  };
}

// the keys during a game: START starts again, SELECT goes back to the title, and the trigger takes
// over from the demonstration
function keys() {
  const play = wanderer(101);
  let taken = false, restarted = false, left = false;
  const title = fromTitle({
    play: (context, pass) => {
      if (!restarted && pass >= 700) { restarted = true; return { console: 1 }; }
      if (restarted && !left && pass >= 2000) { left = true; return { console: 2 }; }
      return play(context);
    },
  });
  return (context) => {
    const { name, count, ram } = context;
    if (name === 'MAINLOOP' && ram[0xfa] && !taken && count.MAINLOOP >= 300) { taken = true; return { fire: true }; }
    if (taken) return name === 'TITLE' || name === 'TITLE2' ? {} : title(context);
    return undefined;
  };
}

export const SCENARIOS = {
  demonstration: { frames: 9000, seed: 1, input: () => () => undefined },
  'wandering-1': { frames: 12000, seed: 2, input: () => fromTitle({ play: wanderer(11) }) },
  'wandering-2': { frames: 12000, seed: 3, input: () => fromTitle({ play: wanderer(23, { hold: 200, fire: 3 }) }) },
  'level-9': { frames: 9000, seed: 4, input: () => fromTitle({ level: 9, play: wanderer(37, { hold: 60, fire: 4 }) }) },
  'two-players': { frames: 14000, seed: 5, input: () => fromTitle({ players: 2, play: wanderer(41, { hold: 90, fire: 6 }) }) },
  'collector-1': { frames: 20000, seed: 6, input: () => fromTitle({ play: collector(53) }) },
  'collector-2': { frames: 20000, seed: 7, input: () => fromTitle({ level: 3, play: collector(61, { fire: 4 }) }) },
  'finisher-1': { frames: 20000, seed: 9, input: () => finisher(fromTitle({ play: collector(83, { fire: 1e6 }) })) },
  'finisher-pair': { frames: 20000, seed: 10, input: () => finisher(fromTitle({ players: 2, level: 7, play: collector(97, { fire: 40 }) })) },
  keys: { frames: 9000, seed: 11, input: () => keys() },
  'collector-pair': { frames: 20000, seed: 8, input: () => fromTitle({ players: 2, level: 1, play: collector(71, { fire: 8 }) }) },
};

// shorter runs of the same scenarios, kept as test fixtures
export const FIXTURE_FRAMES = {
  demonstration: 4000, 'wandering-1': 4000, 'wandering-2': 4000, 'level-9': 4000, 'two-players': 5000,
  'collector-1': 5000, 'collector-2': 5000, keys: 5000, 'finisher-1': 5000, 'finisher-pair': 5000, 'collector-pair': 5000,
};
