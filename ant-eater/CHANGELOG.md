# Changelog

## 1.0.0

First release in Libre Arcade.

- Ant-Eater (Ed Fries, Romox, Atari 8-bit) ported to the browser from the MAC/65 sources and the files of the author's development disk: the game, the title screen with its choice of players and level, the demonstration and the music. English and Italian, keyboard and touch, sound that can be switched off.
- The original sources are preserved in `reference/`, without the disk image.
- A small Atari (`tools/atari-machine.mjs`) runs the original next to the port; recordings of it are the tests (`test/fixtures/`).
- Speed and colours measured against the Altirra emulator (`specs/port-map.md`).
- The score line is written with the game's own capitals instead of the Atari ROM font.
