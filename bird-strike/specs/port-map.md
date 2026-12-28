# Port map

`public/src/game.js` transcribes the original routine by routine, keeps variables at their original addresses and marks routines
with those addresses. Sources: `reference/build-6fd80ee/*.asm`, with the differences of the release in `tools/m1/release.mjs`.

## Verification level

| Part | Level | How |
|---|---|---|
| Game logic, lists, screen memory in MODE 2, `SOUND` and `ENVELOPE` blocks | 1, executable oracle | `test/oracle.test.mjs` runs the original 6502 code beside the port |
| Text, `PLOT` lines, palette (`vdu.js`) | 3, review | shared by port and oracle, so the oracle says nothing about it |
| Teletext page (`screen.js`), font, sound (`sound.js`, `audio.js`) | 3, review | written from documented behaviour |

The oracle stubs the operating system. Nothing was compared with a BBC Micro or an emulator.

## Differences from the release

- Bomb slots stop at 11 (`MAX_BOMB_BYTES`). Without it the original crashes in level 22.
- The copy protection check passes.
- Keys typed while the game is not reading are not buffered as the operating system would.
- Arrow keys, touch buttons, a pause button and a mute button are added by the page.
