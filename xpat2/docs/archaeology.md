# XPat2: what was recovered

## Layout

| Path | Content | Published? |
| --- | --- | --- |
| `reference/originals/` | upstream and Debian archives, byte for byte | no (git-ignored) |
| `reference/xpat2-1.07-filtered/` | 1.07 without material of unclear rights | yes |
| `reference/spider/` | Spider notice, README and bitmaps, as evidence | yes |

## Downloads (2026-12-29)

Sizes in bytes. SHA-256 values are in [checksums.sha256](checksums.sha256).

| File | Size | URL |
| --- | --- | --- |
| `xpat2_1.04.orig.tar.gz` | 318,498 | https://archive.debian.org/debian/dists/slink/main/source/games/ |
| `xpat2_1.04-14.diff.gz`, `.dsc` | 5,397 / 562 | same |
| `xpat2_1.06.orig.tar.gz` | 443,882 | https://archive.debian.org/debian/pool/main/x/xpat2/ |
| `xpat2_1.06-1.diff.gz`, `.dsc` | 810 / 559 | same |
| `xpat2_1.07.orig.tar.gz` | 519,326 | same |
| `xpat2_1.07-2.diff.gz`, `.dsc` | 4,026 / 599 | same |
| `xpat2_1.07-20+nmu6.debian.tar.xz`, `.dsc` | 14,444 / 1,971 | http://deb.debian.org/debian/pool/main/x/xpat2/ |
| `ibiblio_xpat2-1.07-src.tar.gz` | 519,326 | http://www.ibiblio.org/pub/Linux/games/solitaires/xpat2-1.07-src.tar.gz |
| `ibiblio_xpat2.lsm` | 606 | same directory |
| `ibiblio_spider.tar.Z` | 209,283 | same directory, `spider.tar.Z` |
| `xpat2-1.05-manual.pdf` | 194,903 | https://zerker.ca/home/xpat2.pdf (third party, rebuilt from the LaTeX manual) |

The `ibiblio_` prefix is ours. ibiblio's HTTPS certificate failed to verify on
this machine, so those files came over HTTP; the XPat2 one matches Debian's and
the FreeBSD port's SHA-256.

## Versions compared

Regular files, counted in the archives.

| Step | Added | Removed | Changed | Identical | Main changes |
| --- | --- | --- | --- | --- | --- |
| 1.04 → 1.06 | 103 | 3 | 61 | 131 | Blue Moon, Oonsoo, Qt, portable layout code, PySol script, new backs |
| 1.06 → 1.07 | 145 | 2 | 21 | 272 | Anzenberger's Motif GUI and icons, German help, Qt 2 |

Between 1.06 and 1.07 no rule file, `moves.c` or `hints.c` changed.
**1.07 is the version selected** for study.

## Debian differences from upstream

The 1.07 `orig` tarball equals upstream. Debian's changes are patches on top:
quilt conversion, implicit declarations, format strings, icon removal,
localisation, a slot-number note and `patch-loadsave.diff` (2016), which fixes
the save buffer overflow described in [algorithms.md](algorithms.md). The
upstream tarball already carries an old `debian/` directory.

## Personal data

`etc/xpat.log` records winning games with user and host names. It stays inside
the untouched archive and is not in the filtered tree.

## Running the original program

Built on 2026-12-29 in WSL Debian 12 (`xutils-dev`, `libx11-dev`, `libxaw7-dev`,
`libxmu-dev`, `libxpm-dev`, `libxext-dev`), in a temporary copy of the untouched
1.07 archive:

1. In `src/Xpat.tmpl`, define `useXaw` in place of `useXQt`, and point
   `XPATROOT` and `SCOREFILE` to a writable directory.
2. In `src/`: `xmkmf && make xpat2` (40 warnings, no errors).
3. Copy `lib/` to `XPATROOT`.
4. Run with `XENVIRONMENT=<src>/XPat.ad`: `./xpat2 -rules Klondike 1` (the last
   argument is the seed, or a saved game).

It ran on `Xvfb`, driven by `xdotool`. Save writes `<Rules>.<seed>` in the
current directory without asking for a name. To save without crashing, enlarge
the two arrays in `loadsave.c` as described below. Screenshots are not kept in
the repository: they show the card back and other art excluded from reuse.

## Rebuilding the engine

[`tools/`](../tools/README.md) holds the harness used for this audit. In short: the
files `rules.c moves.c hints.c util.c commands.c loadsave.c messages.c layout.c
r_*.c`, compiled with `-std=gnu89 -fcommon -D_DEFAULT_SOURCE -DNO_CUSERID`,
linked with stubs for the drawing functions, and `args[24]`/`p[4*24]` in
`save_game` enlarged to `NARGS` in a temporary copy.
