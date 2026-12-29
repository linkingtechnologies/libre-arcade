# XDémineur: project history and upstream status

M0 audit of 29 December 2026.

## Timeline

| Date | Fact | Source |
|---|---|---|
| 1993 | Marc Baudoin writes it at ENSTA to learn C programming with Xlib | author's page |
| 14 Dec. 1993 | Date of the 1.1 man page | `xdemineur.man` 1.1 |
| 20 Dec. 1993 | The X11 games FAQ lists it: "version 1.1 coming soon", on `ftp.x.org/contrib` | `x11games.faq` |
| 30 Apr. 1997 | First Debian package, 1.1-1 (Mark Baker) | Debian changelog |
| 22 Jan. 1998 | Debian 1.1-5 adds Toni Giorgino's flood function | Debian changelog |
| 25 Jan. 1998 | 2.0: the README remains on a mirror of `ftp.x.org`, the archive was not found | `xdemineur-2.0.README` |
| 7-9 Feb. 1998 | 2.1: rewrite in English, colour XPM pixmaps, portability | `ChangeLog` |
| 1998 | Entry on spinne.com (kept by Jeff Garzik), with a link to the 1.1 source | Internet Archive |
| 12 Aug. 1999 | **2.1.1**, last release: only the icon for Window Maker | `ChangeLog`, `ANNOUNCE` |
| 2011-2026 | The author's page stays online and offers the 2.1.1 source | Internet Archive captures, site |

Version 1.0 (whose differences from 1.1 are listed in `CHANGES`) was not
recovered. No release after 2.1.1 appears on the author's site, the X11 mirror,
Debian, pkgsrc or the FreeBSD port.

## Recovered archives (in `reference/`, checksums in `reference/SHA256SUMS`)

- `xdemineur_1.1.orig.tar.gz`, `_1.1-11.diff.gz`, `_1.1-11.dsc` from
  `archive.debian.org` (slink).
- `xdemineur-2.1.1.tar.gz` from the author's site. It is byte-for-byte identical
  to Debian's `.orig.tar.gz` and to the copy on the mirror `ftp.icm.edu.pl`
  (SHA-256 `59382441…cbb9b`).
- `xdemineur-2.1.tar.gz` and the 2.0 and 2.1.1 READMEs from
  `https://ftp.icm.edu.pl/pub/X11/contrib/games/`.
- `xdemineur_2.1.1-23.debian.tar.xz` and `.dsc` from `deb.debian.org`.

2.1 differs from 2.1.1 only in addresses, dates, announcement and Window Maker
icon.

## Debian maintenance, distinct from upstream

- Mark Baker: 1.1-1 … 1.1-11 (1997-1998). In 1.1 he writes that he had not
  managed to contact the author.
- Orphaned package; upload by Andreas Tille (2001).
- August 2001, Adrian Bunk moves to 2.1.1 and removes the Debian patches: **the
  flood disappears**.
- September 2001, Ralf Treinen adopts the package and still maintains it:
  2.1.1-23 (August 2024), present in trixie, forky and sid.

The recent changes (Debian 2024, pkgsrc November 2025) are build fixes made by
distributors, not development of the game.

## Is it abandoned?

Development has been still since 1999: 27 years without a release. The project,
however, has not vanished: the author keeps the page and the source online, and
cites articles about the game up to 2025. The correct definition is **finished and
no longer developed**, not "abandoned by the author". There are no known remakes
by the author, active forks or browser ports (see `web-port-research.md`). The
author was not contacted.
