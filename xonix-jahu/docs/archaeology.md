# Xonix-Jahu: what was recovered

Retrieved 2026-12-29. Checksums of the stored files are in
[checksums.sha256](checksums.sha256). From the game folder:

```sh
sha256sum -c docs/checksums.sha256
```

## Stored in `reference/`

| File | Bytes | Dated | From |
|---|---|---|---|
| `upstream-author/xonix1.1.tar.gz` | 28,312 | 1998-12-30 (server) | <http://www.ucw.cz/~hubicka/xonix/packages/xonix1.1.tar.gz> |
| `debian/xonix-jahu_1.1.orig.tar.gz` | 28,312 | 1997-03-21 | <https://archive.debian.org/debian/pool/main/x/xonix-jahu/> |
| `debian/xonix-jahu_1.1-9.diff.gz`, `.dsc` | 7,406 / 583 | 1998-04-16 | <https://archive.debian.org/debian/dists/slink/main/source/games/> |
| `debian/xonix-jahu_1.1-10.diff.gz`, `.dsc` | 7,498 / 585 | 1999-09-07 | pool |
| `debian/xonix-jahu_1.1-15.diff.gz`, `.dsc` | 7,996 / 625 | 2001-11-28 | pool |

The slink copy of the `orig` archive is byte-identical to the pool one. Its
MD5 (`f113d172…f039`) matches all three `.dsc` files. The `.dsc` PGP
signatures were not verified.

## Which version is the original

The author's archive and Debian's `orig` differ as compressed files, because
Debian renamed the top folder from `xonix/` to `xonix-jahu-1.1.orig/`. **The
ten files inside are identical.** The canonical source is the author's 1.1.
The Debian diffs are later packaging and compile fixes, and change the default
background from "Sky Blue" to "Blue" after 1.1-10 (it is "Blue" in 1.1-15).

Contents: `xonix.c` (1,470 lines), `xgifload.c`, `xgif.h`, `xonix.bm`,
`Xonix.ad`, `Makefile`, `Imakefile`, `README`, `COPYING`, `xonix-src.lsm`.

## The other Xonix

Debian's package named `xonix`, by Torsten Schoenitz and Joerg Wunsch, is a
different program. This one was renamed `xonix-jahu` for that reason (1.1-1
changelog). Nothing here comes from the other one.

## Seen but not stored

| Item | SHA-256 | Why not stored |
|---|---|---|
| Homepage `english.html` | `036aad445ca1f2a6503382bc23dac75fd611df28e35a447565a1fc5329b27307` | "All rights reserved" |
| Homepage `images/logo.gif` | `a434ec86dd5a2b94c08f1218951945cece01b72f26ef5fab4a130e620946a15e` | Same |
| Homepage `images/game.gif` (15,650 bytes, server date 1995-01-28) | `b724846b943b523c473e7c2d75a91da54ded2ef635c60b11e50f5fa4ac3bd410` | Same, and the picture behind the playfield has unknown origin |
| `xgif-1.2-src-11.00.tar.gz` (13,718 bytes), from hpux.connect.org.uk | `cfdd3492d7f62eed1968cc5cb95f52143d9109688633518e7204bce9f7366113` | Evidence for the licence audit only, no licence |

The folder `screenshots/` holds two captures made for this audit from the
original program.
