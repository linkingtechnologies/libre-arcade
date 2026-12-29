# Upstream history

## Lineage

1. **1989**, Spider for NeWS/OpenWindows, Donald R. Woods (Sun).
2. **1990**, X11 Spider (Xlib, Athena, XView), David Lemke (NCD), with an XView
   front end from Sun.
3. **1993**, XPat: Heiko Eißfeldt and Michael Bischoff, built on Spider.
   `xpat.h` records release 0.1 on 24 February 1993 and 1.0 on 29 January 1994.
4. **1994**, XPat2: rule sets made generic, merged with ideas from the `xsol`
   solitaire (manual, introduction), Athena widgets.

## Releases

| Version | Date | Evidence | Notes |
| --- | --- | --- | --- |
| 0.91–1.00 | 1993–1994 | `etc/ChangeLog`, `xpat.h` | no archive found |
| 1.03 | 1994 or 1995 | Debian changelog | Debian's first source; no archive found |
| 1.04 | by May 1996 | Debian slink | XView, ELF fixes; 14 rule sets |
| 1.05 | 4 April 1996 | `ChangeLog`; manual PDF dated 12 March 1996 | Oonsoo; no archive found |
| 1.06 | May 1999 | ibiblio `xpat2-1.06.lsm` (15MAY99), file dates | Blue Moon, Qt, NAS sound, PySol script |
| 1.07 | November 2000 | LSM (05NOV00), file dates | "mostly a contrib release": German rules, new Motif GUI, Qt 2 |

The 1.04 archive is dated after 1.05's release note; the 1.04 `orig` tarball was
probably repackaged. 1.07 is the last release.

## Where the source comes from

- Primary site named upstream: `sunsite.unc.edu/pub/Linux/games/solitaires`,
  now [ibiblio](http://www.ibiblio.org/pub/Linux/games/solitaires/), which
  still serves `xpat2-1.07-src.tar.gz`.
- [archive.debian.org pool](https://archive.debian.org/debian/pool/main/x/xpat2/)
  (1.06, 1.07) and the
  [slink source directory](https://archive.debian.org/debian/dists/slink/main/source/games/) (1.04).
- `sources.debian.org` answered scripted requests with a bot check, so its
  licence page for 1.04-14 was not read. The Debian source files themselves
  were examined instead.
- Wayback Machine was partly offline during the search. No author home page was
  found there under `hexco.de` or `colossus.escape.de`.

## Authors

Contacts in the files: `heiko@hexco.de`, `heiko@colossus.escape.de`,
`Michael.Bischoff@gmx.net`. The last XPat2 activity found is the 1.07 release of
November 2000, with Bischoff as maintainer. Eißfeldt is also the original author
of `cdda2wav`, a separate project. Their current activity was not investigated
further and nobody was contacted.

## Packaging is not upstream development

- **Debian**: maintained since 1.03 by Sven Rudolph, Joel Rosdahl, Luk Claes,
  Michael Ablassmeier, Arne Wichmann; non-maintainer uploads up to
  1.07-20+nmu6 (May 2026). All on the 1.07 source.
- **FreeBSD** (`games/xpat2`, revision 5) and **OpenBSD** (`1.07p3`) ports:
  build patches only.
- **PLD** and **OpenMandriva** keep spec files and patches on GitHub.

## Abandonment

Upstream has had no release for 26 years while distributions keep the package
building. The original source tree was not found on GitHub: the three
repositories matching `xpat2` are two packaging repositories and an unrelated
profile. No fork or successor continuing XPat2 was found.
