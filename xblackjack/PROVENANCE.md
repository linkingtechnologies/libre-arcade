# Provenance

- Original: xblackjack by Kirk Erickson (Silicon Graphics), with OLIT support by Guy Renard. Version ported: 2.2, patch level 0,
  files dated 18 June 1993, the Motif build.
- Archive: `xblackjack-2.2.tar.Z`, 131,835 bytes, SHA-256
  `c81a1313c3c77237b38bb029e965102542bde870a5dda6cda20f63c09241a0fb`, fetched on 30 December 2026 from
  `ftp://ftp.gwdg.de/pub/x11/x.org/contrib/games/` (the FreeBSD master site). Size and hash match the FreeBSD port's record, and
  its 21 files are identical to the copy at `github.com/memarc/xblackjack`.
- `reference/xblackjack-2.2/`: 18 of the 21 files, unchanged; checksums in `reference/SHA256SUMS`. `Table.c`, `Table.h` and
  `TableP.h` are left out: David Harrison's layout widget (UC Berkeley, 1989) carries no licence. To build the original, fetch
  the archive (see `tools/original/README.md`).
- Licence: an X11-style grant to use, copy, modify, distribute and sell, read in the headers of the source files; `README`,
  `PatchLevel.h` and `Motif2OLIT.h` carry no notice of their own. Card art and drawing code add the Spider copyright lines.
- "Abandoned": no release after 1993 was found, no maintained fork and no browser port; the FreeBSD port has no maintainer.
- The author was not contacted.
