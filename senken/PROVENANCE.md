# Provenance

## The original

Senken 0.3.0, a city building game by **Tim Martin** (2003). Frédéric Rodrigo
drew many of its pictures and translated it into French.

- Archive: `https://distfiles.gentoo.org/distfiles/9d/senken-0.3.0.tar.gz`,
  downloaded on 2026-12-30.
- Size 1,391,010 bytes, SHA-256
  `2b0c6c0f08a9dcc1c15d2c94f7c5f494953cb83bc387749fe46c1dc6fb7cb880`. BLAKE2B
  and SHA-512 matched the Gentoo Manifest.
- The project's own download sites are gone. A search on 2026-12-30 found no
  fork, remake or browser version (`docs/m0-report.md`).

## `reference/senken-0.3.0/`

The unpacked archive, all 470 files, compared with `tar -d` on 2026-12-31: no
difference in content. Nothing there is modified. `.gitattributes` keeps git from
changing its line endings.

## Files copied into `public/`

Byte for byte, from the reference:

- `data/img/tiles.data` from `img/tiles.data`
- `data/games/*.game` from `games/`
- `data/img/**/*.png` from `img/`: the 119 pictures `tiles.data` names.
  `npm test` checks that each is the same file.
- `data/img/f_small_green.bmp` from `img/`: the font of the land prices, checked
  the same way.

## A scenario for the tests

`tools/scenarios/won.game` is `games/iowa.game` with the food goal set to nothing
and another description, to compare the message of a goal met. It is not part of
the page.

## Pictures

The three-dimensional renders (`commercial/`, `government/`, `house/`,
`industrial/`, `power/`), the roads and the zone squares were drawn for Senken by
Frédéric Rodrigo; the flat pictures used at first are Tim Martin's. The evidence
is the messages of the `senken-devel` mailing list, read in an archive
(`docs/m0-report.md`). No file states a licence of its own, so `COPYING` covers
them: GPL version 2.

## Licence

Most of the original's sources say GPL version 2 "or (at your option) any later
version". Six rule files carry no header: `server/happy.c`, `server/vars.c`,
`server/traffic.c` and their headers. For those, `COPYING` and `LICENSE` in the
archive apply: "All files are under the following license unless explicitly
noted", followed by GPL version 2 with no "or later" of its own. The evidence is
the upstream files themselves.

The building tools are transcribed from `src/callbacks.c`, `src/client.c` and
`lib/map.c`, the report figures from `src/client.c` and `src/gtkhelp_reports.c`, the loan and
tax orders from `src/client.c` and `src/callbacks.c`, and so is the reading of the
answer about a square. The drawing code is transcribed from `src/screen.c`, `src/sdlwin.c`
and `src/sdl.c` (the last is Copyright (C) 2000 Michael Speck, GPL version 2 or later,
with additions for Senken).

The port transcribes `happy.c` and `vars.c`, so this folder is
**GPL-2.0-only**. `LICENSE` is the original's `COPYING`.

## New here

`public/src/`, `tools/`, `test/`, `specs/` and the documents are written for
Libre Arcade. The code transcribed from the original is a derived work of it.
