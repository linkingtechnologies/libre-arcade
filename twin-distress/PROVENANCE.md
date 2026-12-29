# Provenance

## Source

- Twin Distress 1.1.0, by Keith Frampton, <http://twind.sourceforge.net>.
- `twind-1.1.0.tar.gz`, 2,837,845 bytes, downloaded on 2026-12-29 from
  <https://downloads.sourceforge.net/project/twind/twind/1.1.0/twind-1.1.0.tar.gz>.
- SHA-256 `392a09e92862cf8a89a9b8c6f5ed7255c15c7f058a89d889c32f59ed8da73382`. The author published no checksum;
  FreeBSD's [`distinfo`](https://cgit.freebsd.org/ports/plain/games/twind/distinfo) records the same one and the same size (read on
  2026-12-29).
- Second copy: the Linux Format 58 cover DVD, `Games/TwinDistress/twind-1.1.0.tar.gz` inside
  <https://archive.org/details/lxfdvd-58>. It is identical byte for byte.
- `reference/twind-1.1.0/` holds the sources, documents and graphics, unchanged. **Music and sounds are not copied.**
  `reference/SHA256SUMS` lists every file of the archive, including those left out.
- Nothing from the archive was run as a script. The C file was compiled for the comparisons described in `specs/port-map.md`.
- The author was not contacted.

History, other builds and web ports: [docs/](docs/). Licence audit: [docs/license-audit.md](docs/license-audit.md).

## Licence of the code

GPL version 2 **or later**: the header of `twind.c` says so. `COPYING` is the GPL version 2.

## Pictures

The evidence for the pictures is weaker than for the code. The archive states "Licensed under the GNU General Public License" for the
program as a whole (`README`), and `AUTHORS` names one person. No picture carries its own notice. Libre Arcade uses all the original
PNG files on that basis, by decision of the collection's maintainer.

| Files | What the archive says | Status |
|---|---|---|
| Titles, background, blocks, highlights, L/R marks, path, timer, volume bar, icon | Nothing beyond the package licence | Package licence |
| `snake_skin.png` | `CREDITS`: from a tutorial by Marin Laetitia (titix) on the Gimp User Group site | **Tutorial not verified**: it was not found, so its terms are unknown |
| `freeserif_*.png` | Nothing. The names suggest they were rendered from GNU FreeFont's FreeSerif | Presumed from the name only |
| Lettering in the titles | Nothing | Typeface unknown |

`gug.sunsite.dk`, the site named in `CREDITS`, no longer resolves. Its likely successor answered with an invalid certificate, which
was not bypassed.

## Left out

- **Music** (`music/*.ogg`): `CREDITS` thanks Conrad Rotondella "for letting me use his excellent music loops in my game". That is a
  permission to the author, not a free licence.
- **Sounds** (`sound/*.wav`): from flashkit.com, "only sounds with the license of Freeware", with no authors or titles.

The sounds of the port are synthesised in `public/src/sound.js`. Their length, pitch and loudness were measured on the originals to
make them similar; no sample from the originals is used.
