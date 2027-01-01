# Toy Cars

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/toycars/public/index.html)**

Small cars seen from above, on seven tracks: Ruben Henner Zilibowitz's racing game from 2005-2009, written in C++ with
SDL and OpenGL. Ported to JavaScript and checked against the original program: the races come out number for number.

- Three games: a timed race of four laps, Hot Potato (pass the bomb on by bumping into another car) and Knock 'em Out
  (drop off the screen and you are out).
- Computer drivers, and up to four people at one keyboard.
- The original physics: every number of a race is the same as in the original. Its graphics, title picture and sound
  effects.
- Added: buttons for mouse and touch, Italian, a sound switch and help.
- Changed: the title song is left out, which has no licence; the cars named after real makes are now Formula and
  Roadster.
- Touch was tried in emulated phone sizes, not on a real phone, and drives one person's car.
- The sound calls match the original's. How they then sound is rebuilt on Web Audio and was not compared by ear.

## Playing

Choose a game and a track, add the drivers, then **Done**. Driver 1 uses the arrow keys, driver 2 W A S D, driver 3
I J K L, driver 4 the number pad (8 4 5 6). **C** changes the view, **P** pauses, **Esc** goes back to the menu. With a
mouse or a finger, **Pads** puts steering and pedals on the screen.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8097`.

To record the original again and compare it with the port:

- `tools/oracle/build.sh` compiles it (Linux or WSL, with a C++ compiler, OpenGL, GLU, libpng and Xvfb; `sdl.sh` builds
  SDL 1.2.14 from its sources; `fmod/` stands in for the sound library and records the calls);
- `node tools/oracle.mjs` records the races into `evidence/`, `npm run compare` replays them on the port (state and
  sound calls), and
  `node tools/fixtures.mjs` makes the short recordings that `npm test` uses;
- for the pictures, serve this folder (`node scripts/serve.mjs . 8097`) and open `/tools/pixels.html`.

## Licence

The original is under the BSD 3-clause licence; the new code is GPL-3.0-or-later. See
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md), [`PROVENANCE.md`](PROVENANCE.md),
[`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md) and [`specs/port-map.md`](specs/port-map.md).
