# nPush

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/npush/public/index.html)**

Collect all the gold, push the rocks out of the way, blow them up with dynamite and reach the exit. nPush is a puzzle game
for the text terminal by David Richmond (2008), with levels by three authors. This is its repository version (SourceForge
revision 37, 19 levels, never released as such), ported from C++ to JavaScript and checked against the original program.

- The same input on the original C++ code and on the port gives the same screen at every step, characters, colours and
  cursor: 64 scripts, 25,519 screens, over all nineteen levels and six small levels of our own made to exercise the rules.
- The original ran without a terminal for this, on a small stand-in for curses. The same drawing calls made on the real
  ncurses 6.4 give the same screens.
- One fault is corrected: a walk made with the mouse can be undone. A click outside the level, where the original reads past
  its memory, does nothing.
- Not compared: the look of a particular terminal (font and colours), the key handling of curses, timing, the Italian texts
  and the page around the screen.
- The page adds Italian and English, on-screen buttons, touch, clicks in the menus, a layout for small screens and help.
  Touch was tried in emulated phone sizes, not on a real phone.
- The original has no sound, and neither has the port. Only level 1 has been played to its end, in the comparison: whether
  all nineteen can be solved was not checked.

## Playing

Arrows move and push; `u` takes a move back, as often as you like; Tab changes player; `q` leaves the level. Hold the mouse
button (or a finger) on an empty place to walk there along the path shown. Everything is also on the buttons.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8146`.

`npm run compare` runs the comparison with the original: it needs g++, on Linux or in WSL, and takes a few minutes;
`node tools/compare.mjs --replay` adds the check against ncurses (python3 and the ncurses library). `npm run assets`
regenerates `public/src/assets.js` from `reference/`.

## Licence

The original is GPL-2.0-or-later; the port is GPL-3.0-or-later.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md),
[`specs/port-map.md`](specs/port-map.md) and [`docs/m0-report.md`](docs/m0-report.md).
