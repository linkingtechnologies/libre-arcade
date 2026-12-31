# Provenance

## The original

- AWELE 1.0, known as Xawele, by Jean-Paul Berroir, December 1995 (the date of the manual page).
- Download: `awele1.0.tgz`, 15,796 bytes, SHA-256 `3ff81fa20ee01016610696968d0808cfa339bc25fc906e3a32d389f159f970b6`, from
  `distcache.freebsd.org`, fetched on 2026-12-31. The checksum is the one recorded in the FreeBSD port.
- The author's address for it, `www-rocq.inria.fr/air/ftp/Jean-Paul/`, is the one its README names.
- Kept in `reference/`, the archive and its files unpacked, with checksums in `reference/SHA256SUMS`. The folder of the
  archive is called `awele`; here it is `awele-1.0`.

## Licence

Two notices, both by the author:

- `COPYRIGHT` gives permission "to use, copy, modify, and distribute this software and its documentation for any purpose and
  without fee", keeping the copyright and permission notices. This is what the port relies on.
- The manual page says the program may be redistributed and modified "under the terms of the GNU General Public License",
  naming no version.

The evidence is the text of the archive itself.

## Abandonment

On 2026-12-31: web, GitHub repository and code search, itch.io search, AUR, Debian sources and SourceForge. No browser
version, port, fork or newer version of Xawele was found. It is still in the FreeBSD ports, without a maintainer.

## What is distributed

- `public/src/engine.js`: `move.c`, `alphabeta.c`, `util.c` and the four commands of `awelewish.c`, translated by hand.
- `public/src/script.js`: the procedures of the `xawele` script, translated by hand.
- `public/src/rules.js`: the English and French rules of the script, taken out by `tools/rules.mjs`.
- Everything else in `public/` is new: the small canvas (`canvas.js`), the drawing (`draw.js`, `main.js`), the two
  functions of the C library the computer's first move uses (`random.js`), the Italian texts and the line that says who won
  (`i18n.js`), the page and the icon.

`tkAppInit.c` (Tcl/Tk's start-up file, with its own notice by the Regents of the University of California) is kept in
`reference/` and is not ported.
