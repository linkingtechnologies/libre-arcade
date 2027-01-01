# XRot

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/xrot/public/index.html)**

Turn the whole maze and let the falling ball find its way to the red goal. XRot is a game Masao Shiraishi (msiro) wrote for
Unix and X11 in 1997-1998; this is its last version, 2.0.0, ported from C to JavaScript and checked against the original
program.

- The same key presses on the original C code and on the port give the same state at every step, over 36 games and 21,709
  steps, with every course played to its goal. With the same seed the random maze is the same.
- 31 screens of the original, taken on a virtual X server, and of the port are identical pixel by pixel, and so is the
  turning view at every step of the games.
- The four background photographs of the original have no stated origin and are replaced by free ones (see
  [`tools/backgrounds/SOURCES.md`](tools/backgrounds/SOURCES.md)). The comparisons use made-up backgrounds on both sides.
- Not compared: timing against the clock, the keyboard handling of X, the Italian texts and the page around the game window.
- The page adds Italian and English, touch controls, best times and help. Touch controls were tried in emulated phone sizes,
  not on a real phone.
- The original has no sound, and neither has the port.

## Playing

The ball always falls towards the bottom of the window; you turn the maze. Left and right arrows turn, space speeds up, up
jumps when the ball is slow, down softens a bounce if pressed at the right instant, Enter restarts the course, Esc goes back
to the title. At the title press space; pick a course with 1-7 or with the arrows and space. On a touch screen use the
buttons, and tap the window to go on and to pick a course.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8145`.

`npm run compare` runs the comparison with the original C code. It needs, on Linux or in WSL: gcc, the X11, Xext and Xpm
headers, `Xvfb`, `bdftopcf`, `mkfontdir` and `python3`. `npm run assets` regenerates the data modules from `reference/` and
`tools/backgrounds/`; `node tools/screenshots.mjs` the screenshots.

## Licence

The original is free software under its author's own short notice, kept in
[`public/LICENSE-XRot.txt`](public/LICENSE-XRot.txt), and the translated code keeps it. The new code of the port is
GPL-3.0-or-later.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md),
[`specs/port-map.md`](specs/port-map.md) and [`docs/m0-report.md`](docs/m0-report.md).
