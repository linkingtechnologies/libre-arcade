# Changelog

## 0.1.0

First version in Libre Arcade, made on 28 December 2026.

- Studied what survives of the game, its versions and the rights (`docs/m0/`).
- Kept the source files under `reference/`: the text files of
  [savetz/edfries-seachase](https://github.com/savetz/edfries-seachase) and Fries's own files extracted from
  its disk image.
- Wrote an oracle: the cartridge rebuilt from those files, running on a minimal Atari (`docs/m1/`).
- Ported the game to JavaScript in `public/`, compared with the oracle frame by frame, picture included.
  English and Italian, keyboard and touch, sound that can be switched off.
- Replaced the title's frame and the lettering of the status line and messages; left out the title tune.

**Known limits.** The oracle has not been compared with a real Atari or another emulator. The sound has not
been compared by ear. The page was tried in Chrome only, with simulated phone screens.
