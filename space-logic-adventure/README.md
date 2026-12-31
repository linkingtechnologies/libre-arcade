# Space Logic Adventure

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/space-logic-adventure/public/index.html)**

An isometric puzzle by Jakub Młokosiewicz, written in C++ with SFML in 2017: bring the astronaut to the ship across
tiles that vanish behind you. Ported to JavaScript and checked against the original program, picture by picture.

- The seven levels of the original, with their level codes: vanishing tiles, yellow tiles that bear more steps, red
  tiles opened by light blue ones, violet teleports.
- The original title menu, pictures, lettering, music and sound effects. The port draws the window as the original does,
  pixel for pixel: see [`specs/port-map.md`](specs/port-map.md).
- Added: buttons on the screen and a menu that can be clicked or tapped, Italian, a layout for phones, a sound switch
  and help.
- Changed: *quit* returns to Libre Arcade; a step that closes the original with an error (level 5) is refused.
- Touch was tried in emulated phone sizes, not on a real phone. The sounds were not compared by ear: what is compared is
  when each one starts, stops and changes volume.

## Playing

Turn with ← → (or A D), walk forward and backward with ↑ ↓ (or W S), Enter or Space to start, Esc for the menu. With a
mouse or a finger, use the buttons under the game, or beside it on a phone held sideways. A tile starts to vanish when
you step on it: you have a second to leave.

## Commands

`npm run dev`, `npm run build`, `npm start`, `npm test`, `npm run lint`, `npm run check`. If port 8080 is taken:
`node scripts/serve.mjs public 8097`.

`npm run compare` plays the same games with the original and with the port and compares every picture and every sound
call (`--keep` leaves the logs, `--again` compares once more without running the original). It needs a Unix shell (WSL on
Windows) with `g++`, SFML 2.5 and Xvfb; `SFML_ROOT` points at the SFML packages when they are unpacked somewhere else
instead of installed. `npm test` replays what it recorded and needs none of that.

## Licence

The original code and levels are under the MIT licence, the graphics come from Kenney's Space Kit (CC0), music and sound
effects are under CC BY 3.0 and the font VT323 under the SIL Open Font License: see
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). The new code is GPL-3.0-or-later.

See [`SOFTWARE_ARCHAEOLOGY.md`](SOFTWARE_ARCHAEOLOGY.md), [`PROVENANCE.md`](PROVENANCE.md) and
[`specs/port-map.md`](specs/port-map.md).
