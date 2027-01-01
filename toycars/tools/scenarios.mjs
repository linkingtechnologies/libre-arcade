// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The races played both by the original (through tools/oracle) and by the port (tools/compare.mjs).
// Players: 'ai:car' or 'me:car'. press: [picture, key, pictures held]. dt: [picture, microseconds per picture].

export const CAR_IDS = ['sedan', 'formula', 'roadster'];
export const TRACK_NAMES = ['Oval', 'Corner', 'Hairpin', 'Snake', 'Edmonton', 'Brasilia', 'Arizona'];
export const MODES = ['race', 'potato', 'knock'];

/** A driver who holds the accelerator and taps left and right in a fixed pattern. */
function driver(keys, from, to, seed) {
  const [up, down, left, right] = keys;
  const press = [[from, up, to - from]];
  let x = seed;
  for (let t = from + 40; t < to - 40; ) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const which = (x >> 16) % 8;
    const held = 4 + ((x >> 8) % 24);
    if (which < 3) press.push([t, left, held]);
    else if (which < 6) press.push([t, right, held]);
    else if (which === 6) press.push([t, down, held]);
    t += held + 6 + ((x >> 4) % 30);
  }
  return press;
}

const P1 = ['up', 'down', 'left', 'right'];
const P2 = ['w', 's', 'a', 'd'];
const P3 = ['i', 'k', 'j', 'l'];
const P4 = ['kp8', 'kp5', 'kp4', 'kp6'];

export const SCENARIOS = [
  { name: 'oval', mode: 'race', track: 'Oval', players: ['me:sedan', 'ai:formula', 'ai:roadster'], frames: 900,
    press: driver(P1, 140, 900, 7), shots: [2, 40, 80, 150, 300, 600, 900] },
  { name: 'split', mode: 'race', track: 'Hairpin', players: ['me:formula', 'me:roadster', 'ai:sedan'], frames: 800,
    press: [...driver(P1, 130, 800, 3), ...driver(P2, 150, 800, 11)], dt: [[200, 20000], [400, 7000], [600, 30000]],
    shots: [120, 300, 500, 800] },
  { name: 'crowd', mode: 'race', track: 'Snake', frames: 900, shots: [100, 400, 900],
    players: ['me:sedan', 'ai:sedan', 'ai:formula', 'ai:roadster', 'ai:formula', 'ai:sedan'] },
  { name: 'potato', mode: 'potato', track: 'Corner', players: ['me:sedan', 'ai:formula', 'ai:roadster', 'ai:sedan'],
    frames: 1100, fuse: 15, press: driver(P1, 130, 1100, 23), shots: [200, 500, 880, 905, 960, 1100] },
  { name: 'tag', mode: 'potato', track: 'Oval', frames: 1815, fuse: 30, shots: [600, 1200],
    players: ['ai:sedan', 'ai:formula', 'ai:roadster', 'ai:sedan', 'ai:formula'] },
  { name: 'pass', mode: 'potato', track: 'Corner', frames: 900, shots: [500, 900],
    players: ['ai:sedan', 'ai:formula', 'ai:roadster', 'ai:sedan', 'ai:formula', 'ai:roadster'] },
  { name: 'camera', mode: 'race', track: 'Corner', players: ['me:formula', 'ai:sedan'], frames: 700,
    press: [...driver(P1, 130, 700, 13), [250, 'c', 2], [500, 'c', 2]], shots: [240, 420, 680] },
  { name: 'knock', mode: 'knock', track: 'Oval', players: ['me:roadster', 'ai:formula', 'ai:sedan', 'ai:roadster'],
    frames: 1500, press: driver(P1, 300, 500, 5), shots: [150, 400, 800, 1500] },
  { name: 'four', mode: 'race', track: 'Brasilia', players: ['me:sedan', 'me:formula', 'me:roadster', 'me:sedan'],
    frames: 600, shots: [300, 600],
    press: [...driver(P1, 130, 600, 1), ...driver(P2, 130, 600, 2), ...driver(P3, 130, 600, 4), ...driver(P4, 130, 600, 8)]
      .filter(([, key]) => !['up', 'w', 'i', 'kp8'].includes(key)) },
  { name: 'edmonton', mode: 'race', track: 'Edmonton', players: ['ai:sedan', 'ai:formula', 'ai:roadster'], frames: 900,
    size: [800, 600], shots: [400, 900] },
  { name: 'arizona', mode: 'race', track: 'Arizona', players: ['ai:formula', 'ai:sedan'], frames: 900,
    size: [1280, 800], shots: [400, 900] },
  { name: 'laps', mode: 'race', track: 'Oval', players: ['ai:formula', 'ai:roadster'], frames: 4200, fps: 20000,
    shots: [4200] },
];

/** The script the oracle reads: the way through the menus, then the race. */
export function script(s) {
  const lines = [];
  let t = 20;
  const press = (key, wait = 12) => {
    lines.push(`${t} down ${key}`, `${t + 2} up ${key}`);
    t += wait;
  };
  const downs = (n) => {
    for (let i = 0; i < n; i++) press('down');
  };
  if (s.fps) lines.push(`1 dt ${s.fps}`);
  press('return');
  downs(MODES.indexOf(s.mode));
  press('return');
  downs(TRACK_NAMES.indexOf(s.track));
  press('return');
  let chosen = 0; // the "add player" menu remembers its line
  const choose = (line) => {
    while (chosen < line) { press('down'); chosen += 1; }
    while (chosen > line) { press('up'); chosen -= 1; }
    press('return');
  };
  for (const player of s.players) {
    const [who, car] = player.split(':');
    choose(who === 'me' ? 1 : 0);
    downs(CAR_IDS.indexOf(car));
    press('return');
  }
  choose(2);
  for (const [frame, us] of s.dt ?? []) lines.push(`r${frame} dt ${us}`);
  const race = [];
  for (const frame of s.shots ?? []) race.push([frame, `shot ${s.name}-${frame}`]);
  for (const [frame, key, held] of s.press ?? []) {
    race.push([frame, `down ${key}`], [frame + held, `up ${key}`]);
  }
  race.push([s.frames, 'quit']);
  const dts = (s.dt ?? []).map(([frame, us]) => [frame, `dt ${us}`]);
  const all = [...race, ...dts].sort((a, b) => a[0] - b[0] || (a[1] === 'quit') - (b[1] === 'quit'));
  return [...lines.filter((l) => !l.startsWith('r')), ...all.map(([f, a]) => `r${f} ${a}`)].join('\n') + '\n';
}

export function preferences(s) {
  const [width, height] = s.size ?? [1024, 768];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>
<preferences><screen width="${width}" height="${height}" fullscreen="no" /><graphics maxParticles="6000" />
<bomb time="${s.fuse ?? 60}" /><music enabled="no" /><sounds enabled="yes" />
<controllers><player1 type="0" /><player2 type="0" /><player3 type="0" /><player4 type="0" /></controllers></preferences>
`;
}
