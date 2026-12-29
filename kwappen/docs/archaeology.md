# KWappen 1.1.5: what was recovered

Retrieved 2026-12-29. Checksums of the stored files are in [`../reference/SHA256SUMS`](../reference/SHA256SUMS). From the
game folder:

```sh
cd reference && sha256sum -c SHA256SUMS
```

## The archive used

`kwappen-1.1.5.tar.gz` from Linux Format DVD 58; address, size and SHA-256 are in [`../PROVENANCE.md`](../PROVENANCE.md).
It is not stored here, because it contains the original pictures.

## It is the author's own file

The Internet Archive also captured the tarball from the author's site, several times from 11 January 2006 to 24 June 2014.
The index of those captures gives one SHA-1 digest for all of them, `UBZARUFJUAI6YXHWJKJ3FUD7PYTXLURA` in base32. The file
taken from the DVD has the same digest. Only the index was read; the author's copy was not downloaded.

## Stored in `reference/kwappen-1.1.5/`

| File | Contents |
|---|---|
| `src/kwappen.cpp`, `src/kwappen.h`, `src/main.cpp` | The program |
| `src/kwappenui.rc`, `src/Makefile.am`, `src/kwappen.lsm`, `src/kwappen.desktop` | Menus, build list, catalogue entry |
| `COPYING`, `AUTHORS`, `ChangeLog`, `NEWS`, `TODO` | As shipped |

The list of what was left out, and why, is in [`../PROVENANCE.md`](../PROVENANCE.md).

## Seen but not stored

| Item | Why not stored |
|---|---|
| The author's pages `kwappen.htm` and `kwappen_eng.htm`, captures from 2002 to 2004 | Read for the history; no licence statement for the pages themselves |
| Binary and source RPMs of 1.0.3 to 1.1.5 and tarballs of 1.0.3 and 1.1.4, listed in the same captures | Only version 1.1.5 is ported; not downloaded |
| Screen pictures on the author's site | They show the original arms; not downloaded |
