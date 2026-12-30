# Running the original

The released game runs in FS-UAE with the free AROS ROM that FS-UAE carries. No
Amiga Kickstart is needed. Everything happens on a virtual display, so no window
opens.

## What is needed

- Linux, or WSL, with Xvfb, `xdotool` and `xwd` (`x11-apps`).
- FS-UAE 3.1.66. It was not installed: the Debian 12 package `fs-uae` and the 27
  libraries it lacked were downloaded and unpacked in a private folder.

```sh
mkdir -p ~/overdose-m0/debs ~/overdose-m0/root && cd ~/overdose-m0/debs
apt-get download $(apt-get -qq --print-uris -y install --no-install-recommends fs-uae |
    awk '{print $2}' | cut -d_ -f1)
for f in ./*.deb; do dpkg-deb -x "$f" ../root; done
```

On the machine used here WSL could not resolve host names, so the same files were
fetched from Windows and checked against the SHA-256 values in Debian's index.

## Running it

Unpack `reference/overdose.lha` outside the repository (Windows `tar.exe` reads
LHA), then:

```sh
sh drive.sh GAME_DIR OUT_DIR STEPS
```

A steps file that starts a new game and takes one picture of level 1:

```sh
click 0.4          # leave the title
sleep 2
home
goto 235 182       # the enter button of the password screen
click
sleep 2
goto 8 198         # out of the way
sleep 1
shot level1
```

Coordinates are Amiga screen pixels. In the 800 x 600 dump, pixel (x, y) of a
game screen is the 2 x 2 square at (98 + 2x, 86 + 2y).

The pointer is moved by counting, so no `goto` may go past the limit of the
screen it is on: (312, 204) in the game, (312, 192) on the letter boards. After
such a move, use `home` again.

The centre of cell (x, y), counted from 1, on a level `w` cells wide and `h` high
is at `(106 - (w + 2) * 8 + x * 16 + 8, 106 - (h + 2) * 8 + y * 16 + 8)`.

## Comparing with the port

```sh
node tools/original/oracle.mjs run WORKDIR              # all scenarios, a few minutes
node tools/original/oracle.mjs run WORKDIR bombs held   # or some of them
node tools/original/oracle.mjs check WORKDIR --record
```

`run` unpacks the game into `WORKDIR` (outside the repository), writes a steps
file for each scenario from the port's model and plays it. On Windows it calls
WSL (`WSL_DISTRO`, Debian if unset). `check` compares the pictures with the
model; `--record` writes `test/fixtures/original.json`, which `npm test` replays.

The password of each level is pictured before it is confirmed
(`typed-L*.xwd`): in one run a click was lost and the game started at level 1.

## Pictures and sound

`oracle.mjs run` also plays a `screens` scenario, with no board to check. Then

```sh
node tools/original/pictures.mjs WORKDIR --save DIFFDIR    # pixel by pixel
node tools/original/pictures.mjs WORKDIR --record          # test/fixtures/screens.json
```

`AUDIO=1 sh drive.sh ...` records what the emulator plays, through the wave
writer of OpenAL, to `OUT_DIR/audio.wav` (48 kHz float, stereo, about 400 KB a
second).
