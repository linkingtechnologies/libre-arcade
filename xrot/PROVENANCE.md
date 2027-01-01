# Provenance

## The original

- XRot by Masao Shiraishi (`msiro`), 1997-1998, written in C for X11. Version ported: **2.0.0**, published by the author in
  2015.
- From the author's repository, <https://github.com/msiro/xrot>, file `xrot-2.0.0.tar.gz`, downloaded on 2026-12-30:
  136,694 bytes, SHA-256 `315d18c06647ea723cacb1572b3a874b72d2dd1b7d4edefbd70accb93af3768f`. Nothing independent was found
  to compare it with.
- Version 1.3.2 (FreeBSD's distfile, matching FreeBSD's checksum) was used only for comparison, and is not in this
  repository.

## `reference/xrot-2.0.0/`

The sources, unchanged, byte for byte. **Left out** of the archive's content:

- `pixmap/bg1.xpm` to `pixmap/bg4.xpm`, the four background photographs: no origin is stated for them;
- the `Xcode6.3/` folder, the author's project files for macOS, not needed by the port.

`reference/SHA256SUMS` lists the checksum of every file of the archive, the ones left out included, so that a copy of the
archive can be checked against this tree.

The repository therefore does not hold the archive itself: it cannot be rebuilt from here with its original backgrounds.

## Licence

Read in the README of the original (Japanese, quoted and translated in
[`public/LICENSE-XRot.txt`](public/LICENSE-XRot.txt)): free software, modification and redistribution allowed, modified
versions to be passed on with the README and a list of changes, no warranty. It is a short notice of the author's own, not
one of the standard licences. The files carry no other notice.

The pictures have no separate statement. The port ships the walls, balls, title and countdown pictures under the package's
terms; if some of their textures came from elsewhere, nothing in the package says so.

The new code of the port is GPL-3.0-or-later. The files translated from the original (`engine.js`, `screens.js`, `game.js`,
`records.js`, `words.js`) keep the original's terms (`LicenseRef-XRot`).

## Added material

- Three photographs for the backgrounds: [`tools/backgrounds/SOURCES.md`](tools/backgrounds/SOURCES.md).
- `reference/font-adobe-75dpi/`: three fonts and the licence file from
  <https://xorg.freedesktop.org/archive/individual/font/font-adobe-75dpi-1.0.3.tar.gz> (SHA-256 begins `61eb1fcfec89f743`),
  the fonts the original asks the X server for.

## Choice of the game

No browser version or remake of XRot was found on 2026-12-30 (web, repository and itch.io searches). The README calls it a game in
the style of *Cameltry* (Taito, 1989); no name or material of that game is used. Details in
[`docs/m0-report.md`](docs/m0-report.md). The author was not contacted.
