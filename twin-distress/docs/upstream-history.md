# Twin Distress: project history and upstream status

Looked up on 2026-12-29. Dates come from the archive's own `ChangeLog` unless a page is named.

## Timeline

| Date | What |
|---|---|
| 2003-10-20 | Project registered on [SourceForge](https://sourceforge.net/projects/twind/) |
| 2003-12-31 | 1.0, first public release |
| 2004-01-01 to 2004-01-06 | 1.01, 1.02, 1.03: build and option fixes; on Insane, blocks come back shuffled after a wrong move |
| 2004-02 to 2004-07 | 1.1.0: shuffling and two mouse buttons on the hard levels, gravity, colour and no-mistake bonuses, 800x600 |
| 2004-07-15 | 1.1.0 released, the last version |
| 2013-03-20 | Last update shown by the SourceForge project page |

## Other builds of 1.1.0

The author's [home page](http://twind.sourceforge.net/) and the
[1.1.0 folder](https://sourceforge.net/projects/twind/files/twind/1.1.0/) list a Windows installer, the source, an AmigaOS 4 build
(`twin_distress.lha`, 2005, with help from Tony Aksnes) and a Nokia 770 package (`twind_1.12-1.deb`, 2006, with help from Uwe Koch).

Packaged by others:

- [FreeBSD `games/twind`](https://www.freshports.org/games/twind/), added in 2012, without a maintainer. Its last commit, in May
  2026, fixed spelling across several ports and does not change the game.
- [Gentoo `games-puzzle/twindistress`](https://packages.gentoo.org/packages/games-puzzle/twindistress), testing keywords.
- [MorphOS build on Aminet](https://aminet.net/package/game/think/twind-mos), 2005, uploaded by Fabrizio Bartoloni.

The search found no Debian distribution package.

## Is it abandoned?

No version has followed 1.1.0 since July 2004, and nothing found shows a later one in preparation. The FreeBSD and Gentoo packages
keep the old release buildable; they are not development of the game. The `TODO` file (split the source, autoconf, a real
path-finding algorithm, network play, command line options, a 3D version) was never carried out in a published release.

The author was not contacted.

## The original we used

`twind-1.1.0.tar.gz`, SHA-256 `392a09e92862cf8a89a9b8c6f5ed7255c15c7f058a89d889c32f59ed8da73382`, 2,837,845 bytes. FreeBSD's
[`distinfo`](https://cgit.freebsd.org/ports/plain/games/twind/distinfo) records the same checksum and size, and a copy on the Linux
Format 58 DVD is identical (see [PROVENANCE.md](../PROVENANCE.md)).
