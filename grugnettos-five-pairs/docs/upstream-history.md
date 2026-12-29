# Project history and abandonment check

Date: 2026-12-29.

## Versions

| Version | Date | Source of the date | Source code recovered |
|---|---|---|---|
| 1.0.0 | about 1994 | README ("alt.games.abstract FTP") | no |
| 1.1.0, 1.1.1 | unknown | README | no |
| 2.0.0, 2.0.5 | unknown | README | no |
| 2.1.0, 2.1.7 | unknown | README | no |
| 2.1.11 | 1995-1996 (`configure.in` says 8/4/1995, files up to 9/4/1996) | tarball | yes |
| 2.2.0 | 1997 | hevanet page of 1997-06-05, Debian changelog | no |
| 2.2.1 | 1997-11-30 | README | yes |
| 2.2.2 | dated 30/11/1997 in the README; files up to 21/12/1997 | tarball | yes |
| 2.2.3 | 2001-07-29 (Debian upload) | Debian changelog 2.2.3-1 | no |
| 2.2.4 | 2001-07 | README and man page | no (appears only as a number) |
| **2.2.5** | **2001-07-31 / 08-01** | README, gzip | **yes, the last** |

I found no version after 2.2.5: not in Debian (snapshot.debian.org), not in the
captures of the author's page, not on GitHub.

## Which distribution is the most complete

**2.2.5**. Compared with 2.2.2: help texts and translations corrected, new
contact addresses, `configure` regenerated, `Makefile-std` removed. The game
logic and the AI (`src/comp`, `play.c`, `board.c`) do not change between 2.2.1
and 2.2.5; compared with 2.1.11 the differences in `play.c` and `board.c` are
only of type (`const`).

2.2.2 removed from `wmslib` the third-party `vroot.h` code present in 2.2.1.

## Authenticity

The Wayback capture of
`http://www.igoweb.org/~wms/comp/pente/pente-2.2.5.tar.gz` is **byte-for-byte
identical** to Debian's `pente_2.2.5.orig.tar.gz`:

- 201,851 bytes
- SHA-256 `bcd2a43d512d23cd73f0ee3c3378c540189b823d49d99937e4e364b97b84a14e`
- the base32 SHA-1 digest matches the one in the CDX index
  (`SN6K7XM5Y7WGBFCESYCJMG5QCJCZMLY6`, captures 2005-2015)

The other versions come from snapshot.debian.org and their SHA-1 matches the
service's index. The 2.2.1 from archive.debian.org (slink) is identical to the
snapshot one. For 2.1.11, 2.2.1 and 2.2.2 there is no independent comparison
with the author's site.

## The author's sites

- `hevanet.com/wms/comp/pente/`: captures from 1997; 404 from 2001.
- `igoweb.org/~wms/comp/pente/`: captures from 2001; the last with content on
  2017-06-01, in 2018 only redirects and captures with no result.
- On 2026-12-29 `www.igoweb.org` does not answer (timeout on 80 and 443).

## Author

William M. Shubert (wms@igoweb.org), also the author of CGoban and of the KGS Go
Server. According to Wikipedia he transferred KGS to the American Go Foundation
in spring 2017. I found no later activity of his on Pente, nor a remake. His
current activity is not verified. He was not contacted.

## Debian maintenance, distinct from upstream development

Debian has had the package since 1996 (2.1.11) and still maintains it: 2.2.5-13
of 2026-12-04, for the Debian Games Team. These are packaging and compatibility
changes, not new versions of the program:

- `fix-configure.patch`, `support-sound-again.patch`, `cross.patch`,
  `build-flags.patch`
- `.desktop` file, icon, build rules, `debian/copyright`

`debian/watch` was removed in 2.2.5-11 "because there is nothing to track
anymore". Some documentation fixes by a maintainer were accepted by the author in
2.2.5.

## Is the source already on GitHub?

Yes, at least twice, both third-party copies:

| Repository | What it is | State |
|---|---|---|
| [theasciiverse/ninuki](https://github.com/theasciiverse/ninuki) | 2.2.5 + Debian patches, renamed **Ninuki**, terminal builds for Linux, macOS and Windows | **active**: created 2026-11-03, last push 2026-12-22, release `v2.2.5-av.4` |
| [CaseyReeseKunst/bills-pente](https://github.com/CaseyReeseKunst/bills-pente) | copy of the C sources | still since 2025-01-29 |

`ninuki` is part of Asciiverse, a catalogue of over 400 terminal programs. It
changes neither rules nor AI; it adds building without X11, on Windows (the AI in
a thread instead of a child process) and the new name.

The Debian packaging repository is at `salsa.debian.org/games-team/pente`.

## Judgement on abandonment

- **Original development: abandoned.** Last version in 2001, site gone, no
  successor by the author.
- **The program, however, is not forgotten**: Debian still builds it and since
  November 2026 `ninuki` has redistributed it on new platforms. Neither of them
  develops the game.
