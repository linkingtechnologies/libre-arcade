# Sea Chase

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/sea-chase/public/index.html)**

Ed Fries's submarine game for the Atari 8-bit computers, published by Romox in 1983, ported to the browser
from the source code released under the MIT License.

![Sea Chase](screenshots/01-in-play.png)

Pick up the treasures in the waters under an enemy ship, keep the tank from running dry, dodge mines,
depth charges and drones. After eleven treasures comes a missile: fire it up into the ship.

## Controls

| | Keyboard | Touch |
|---|---|---|
| move | arrows or WASD | pad (diagonals too) |
| fire | Space | FIRE |
| START (during a game it starts over) | Enter | START |
| difficulty A to D, on the title | Shift | SELECT |
| pause | P or Esc | PAUSE |

## How close it is to the original

The port is compared with the cartridge's own code, run on a small Atari written for this folder: after every
frame the game's variables, its screen and player memory, the sound registers and **the picture, pixel by
pixel**, must be equal. About 54,000 frames of ten scripted and random games agree
(`npm run compare`, or `npm test`).

What differs, on purpose:

- the frame round the title is new (the original's is made of boxed letters "R");
- the status line and messages use a new lettering (the original takes it from the Atari's ROM);
- the title tune is not included; the game still starts playing itself when it would have ended.

What is **not** established:

- the Atari it is compared with is ours, and has not been compared with a real one or with another emulator;
- the sound is synthesised from the registers the game writes, and nobody has compared it by ear;
- the frames while a level is being set up are not compared, and their number is measured, not computed;
- the sound registers are not compared on the title screen, where the original plays its tune;
- with START held down, the original and the port restart over and over at slightly different rates.

## Running it

```sh
npm run dev     # serves public/ on http://localhost:8100
npm start       # builds game/ and serves it
npm test        # about a minute and a half
```

`public/` is the game: plain HTML and JavaScript, no build step, served by any web server.

## Documents

- [Where it comes from and what it may be used for](PROVENANCE.md), [notices](THIRD_PARTY_NOTICES.md)
- [Original routine by routine](specs/port-map.md)
- [Story](STORY.md), [software archaeology](SOFTWARE_ARCHAEOLOGY.md), [changes](CHANGELOG.md)
- [M0: what survives, its versions and rights](docs/m0/M0-REPORT.md), [M1: the oracle](docs/m1/M1-REPORT.md)

The original code is MIT; the code written here is GPL-3.0-or-later ([LICENSE](LICENSE)).
