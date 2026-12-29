# Provenance

## Source

From https://deb.debian.org/debian/pool/main/h/holotz-castle/ on 2026-12-28.
The author's website has been reported unavailable by Debian since 2015.

| File in `reference/` | SHA-256 |
|---|---|
| `holotz-castle_1.3.14.orig.tar.gz` | `42903559a9821b39eac6eba7730be0fcba12c9ad861ba2691f372c54371039b1` |
| `holotz-castle_1.3.14-13.debian.tar.xz` | `2900579f3d7294d3ca0cca0e4953032119d1ba4768b56d33d1318ef18fdfe01d` |

Neither is edited. `public/data/` holds these from the first, byte for byte:
`res/theme`, `stories`, `menu`, `messages`, `help`, `intro`, `main`, `credits`,
`font/font.ttf`, `sound`, `languages.txt` and `LICENSE.txt`. Two files are generated:
`files.json` (`node tools/manifest.mjs`) and `font/LICENSE.txt`, the licence text
read from the font itself. The words of the closing credits, which the original
has in its C++, are in `public/src/credits.mjs`. The sounds have no credit or notice of their own; the game's
statement of its licence is what covers them. `public/src/wav.mjs` follows the
ADPCM decoder of SDL 1.2 (Sam Lantinga, LGPL-2.1 or later).

## Licence

All 53 files of the game's `src/` say GPL version 2 "or any later version"
(checked in the file headers). JLib's headers say Library GPL version 2 or any
later version (`Util/JRW.cpp` has no notice of its own). Graphics, story and
music are credited in the game to the same author and have no notice of their
own; Debian's `debian/copyright` records `Files: *` as GPL-2+. The rights table
is in [docs/m0/M0-REPORT.md](docs/m0/M0-REPORT.md).

The port and its tools are GPL-2.0-or-later.

## How the port was checked

Level 1 of the verification hierarchy: the original is built and run
(`tools/oracle/`) and the port is compared with it. See
[specs/port-map.md](specs/port-map.md).
