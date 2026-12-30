# Overdose

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/overdose/public/index.html)**

The puzzle game Matthijs Hollemans wrote for the Amiga in 1996, version 1.00, ported from Blitz Basic II to JavaScript and
checked against the original program. A click changes the four cells around the one you point at, never that cell itself: make
the big board equal to the small one, within the par of the level, through 50 levels.

- The rules and their timing are a translation of the author's source; [`specs/port-map.md`](specs/port-map.md) maps every
  routine and lists every difference.
- The same clicks on the original, running in an Amiga emulator, and on the port give the same boards: no difference in 1179
  cells.
- 36 screens of the port are identical to the original's, pixel by pixel.
- The pictures, the sounds and the title tune are the author's own files; the tune is played by a small player written for this
  version.
- The page adds mouse and touch, a layout for phones, scaling to the window, a help page in English and Italian, and scores
  that the browser keeps.
- Touch controls were tried in emulated phone sizes, not on a real phone, and only in Chrome.

![A level in play](screenshots/01-in-play.png)

## Playing

Click or touch the title, then type a password, or press the arrow (↵) to start at level 1. An empty cell gets a purple block, a
purple block turns blue, then yellow, then goes; the easier levels use fewer colours. A level is passed only within its par:
500 points, 100 for each move under par, and a bonus for the time left on the yellow bar. Time never ends the game.

Every level passed gives the password of the next. The five buttons are, from the left: full screen, sound, pause, start the
level again and leave the game. The ten best scores make the Hall of Shame.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8095`.

`npm run levels` and `npm run assets` make `public/src/levels.js` and `public/assets/` again from the archive in `reference/`.
The comparisons with the original program need an emulator: see [`tools/original/README.md`](tools/original/README.md).

## Licence

Matthijs Hollemans declared the program, its sources and all related data files public domain on 10 January 1999; the statement
is reproduced in [`public/CREDITS.md`](public/CREDITS.md). The new code of the port is GPL-3.0-or-later (see [`LICENSE`](LICENSE)).

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md),
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`docs/m0-report.md`](docs/m0-report.md).
