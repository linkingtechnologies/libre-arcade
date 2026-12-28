# Ant-Eater

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/ant-eater/public/index.html)**

HTML5 port of **Ant-Eater**, the game Ed Fries wrote in 6502 assembly for the Atari 8-bit computers and Romox published in the early 1980s. You are an ant. Four lumps of sugar lie on the surface and the nest is underground: dig your way up, bring the lumps home one at a time, and keep away from the anteaters that come down your tunnels.

The port follows the program as it is on the author's development disk, which is dated 1983 on its title screen and offers a choice of level. It is very probably a later revision than the cartridge that was sold (see [`PROVENANCE.md`](PROVENANCE.md)).

## Play

- **Goal.** Carry the four lumps of sugar, one at a time, from the top left of the surface to the nest at the bottom right. Then the next level starts.
- **Digging.** The ant digs as it walks. An anteater that finds a tunnel reaching the surface goes down it.
- **Eggs.** You have five. An egg explodes a while after you lay it, and the blast gets anteaters and the ant alike.
- **Rocks.** Dig out what holds one and it falls.
- **Bonus.** It counts down while you play and is added to the score when the level is done. At zero the ant dies.
- **Keyboard.** Arrows or **WASD** move, **Space** (or Z, X, Ctrl) lays an egg. **Enter** is START, **Shift** or **Backspace** is SELECT, **O** or **P** is OPTION.
- **Touch.** The pad moves, **EGG** lays an egg, and there are buttons for **START**, **SELECT** and **OPTION**.
- **The console keys.** On the title screen START plays, SELECT chooses one or two players and OPTION the level (0 to 9). During a game START begins again, SELECT returns to the title and OPTION pauses. Two players take turns, with the same controls.
- **Options** at the top: sound on and off, EN and IT, and the information panel.

Left alone, the title screen is followed by a demonstration.

## What is preserved

The logic is a transcription of the original's assembly, routine by routine, and it keeps every variable at the address the cartridge gives it:

- the two boards as screen memory, drawn with the game's own character set, and the colours changed down the screen by its two display list interrupts;
- the ant, the anteaters and the sugar as the machine's players and missiles, and the collisions that decide who is caught;
- the anteaters' patrol, chase and wandering, the falling rocks, the eggs, the bonus, the scoring in decimal;
- the demonstration's recorded input, and the music of the title, a Bach invention that goes on quietly during play;
- the quirks, such as an anteater walled in on all four sides, which stops the original and stops this too (use "Switch off and on" in the panel).

The page, the information panel, the Italian text and the touch controls are new. The score line used the lettering built into the computer, which is not the author's to give: the port writes it with the capitals of the game's own title screen.

## Run

```sh
npm run dev      # serve public/ at http://localhost:8080
```

There is no framework and no build step to play: `public/` is plain HTML, CSS and JavaScript (ES modules), and any static web server will do. `npm run build` packages `public/` into a gitignored `game/` folder for deployment on its own; `npm start` builds and serves it.

## Test

```sh
npm test         # node --test: a few seconds, no cartridge needed
npm run lint
npm run check    # lint + test
```

`test/fixtures/` holds recordings of the original running in a small Atari written for this purpose (`tools/atari-machine.mjs`): the input, the random numbers, the collisions, every write to the sound chip and checksums of the memory and of the picture. The tests replay them against the port. To record and compare again, the upstream repository is needed, because its disk image is not kept here:

```sh
ANTEATER_CLONE=<clone of github.com/savetz/edfries-anteater> npm run oracle
```

**What this does and does not show.** The port agrees with the cartridge's program as run by a machine model written by the same hands. Speed and colours were also measured against the Altirra emulator running the cartridge as an NTSC Atari 800: the speed of the main loop is within 1% at levels 0, 3 and 5, and the colours follow Altirra's default picture, except three dark greens of the ground, kept brighter so that the tunnels can be seen. The sound has not been compared, and nothing was compared with a real Atari. See [`specs/port-map.md`](specs/port-map.md).

## License

Ed Fries's program and data are used under the MIT licence published with the sources in 2021. That notice names Kay Savetz, who published the disk and states that Ed Fries released the code; the title screen itself says "COPYRIGHT 1983 ROMOX INC". Both are recorded in [`PROVENANCE.md`](PROVENANCE.md). The code written for the port is GPL-3.0-or-later. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
