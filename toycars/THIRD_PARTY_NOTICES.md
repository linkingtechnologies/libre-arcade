# Third-party notices

The new code of this folder is GPL-3.0-or-later ([`LICENSE`](LICENSE)). The material below keeps its own licence and is
not relicensed by it.

## Toy Cars

Copyright (c) 2005-2009, Ruben Henner Zilibowitz. BSD 3-clause:
[`public/licenses/BSD-Toy-Cars.txt`](public/licenses/BSD-Toy-Cars.txt). The licence text is the original's `COPYING`.

Applies to `reference/toycars-0.3.10/`, to the pictures, sounds and track data in `public/data/`, and to the
translations of the code in `public/src/` (`physics.js`, `track.js`, `players.js`, `game.js`, `particles.js`,
`sprites.js`, `render.js`, `audio.js`, `menus.js`).

Jeff Hanson is credited by the game for the Hairpin track.

Its third clause forbids using the names of the author or contributors to promote derived work: this port names them
only to say who made the game.

## GLF library and font

Copyright (C) 2000, Romka Graphics (Roman Podobedov). "This library is freely distributable without any license or
permissions", with the condition that the header with the author's name is kept.

Applies to `public/data/cricket1.glf` and to `public/src/font.js`, which reads it as the library does.

## Also in `reference/`

- TinyXML (Lee Thomason), zlib licence, in `toycars/src/tinyxml/`. Not carried over: the track and car files are turned
  into `public/data/data.js` by `tools/data.mjs`.

## Not included

- The title song (`data/music/`), by James Englund with Crash Symphony: no licence is given. It is in neither
  `reference/` nor `public/`.
- `toycars/celica-render.png`, the program icon: a render of a third party's model of a real car, offered for
  non-commercial use.
- The FMOD library, which the original used for sound and does not ship in its sources. `tools/oracle/fmod/` is a
  stand-in written here from the calls the game makes; it holds none of FMOD.
