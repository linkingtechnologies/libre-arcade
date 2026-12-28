# Changelog

## 1.0.0

First release in Libre Arcade.

- Bird Strike by Andrew Frigaard (Firebird, 1984, BBC Micro), ported to JavaScript from the source released by its author in 2021 under the GPL v3
- Behaviour follows the released disc binary. `reference/` holds the upstream snapshots, and `tools/m1/release.mjs` rebuilds the released game area from them
- An executable oracle compares the port with the original 6502 code after every frame: variables, lists, sprites, screen memory and `SOUND` blocks
- One change to the game: at most 11 bombs, because the original writes past its bomb list from level 12 and crashes in level 22
- Added by the page: a link to Libre Arcade, a help screen (the game waits behind it), arrow keys, touch buttons, a pause button, a sound button and a field for the high score name; the page fits the window without scrolling
- Reconstructed, not compared with a real machine: the sound, the font, the line drawing and the teletext page
