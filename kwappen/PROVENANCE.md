# Provenance

## Original

KWappen 1.1.5 by Jens Schulz, 2004 (first version 1.0, January 2002), C++ for KDE 3. The home page named in the sources,
`http://www.lcs-chemie.de`, no longer serves the program.

## Where the source was taken

| | |
|---|---|
| Item | Linux Format DVD 58, <https://archive.org/details/lxfdvd-58> |
| File | `Games/KWappen/kwappen-1.1.5.tar.gz`, inside `LXFDVD58.iso` |
| URL | <https://archive.org/download/lxfdvd-58/LXFDVD58.iso/Games%2FKWappen%2Fkwappen-1.1.5.tar.gz> |
| Date | 29 December 2026 |
| Size | 1,138,413 bytes |
| SHA-256 | `42e2d8677704f1c0b7b489afc50e5ffdb5c747cfa24aa28bfcaecc65ae6c9679` |

Only that file was downloaded, through the archive's ISO browser; the image itself was not, so its own checksum was not checked.
Nothing in the archive was executed, and the precompiled `src/kwappen` was not used.

| File | SHA-256 |
|---|---|
| `src/kwappen.cpp` | `7e83e48f8c92b0f6323d0ddb7a310e45fd4fd6834f899c26b044ea86e9b001e2` |
| `src/kwappen.h` | `3518b9055749ce53b47911657d78fa19f9286596bd0c5068cd038a36a49b9106` |
| `src/main.cpp` | `573b8b16f7a4a82b27d98dda5260f1d7435e40bbf46ab33971ee546de200de03` |

These are the values expected before the download.

The tarball also has the same SHA-1 digest as the copies the Internet Archive captured from the author's own site; see
[`docs/archaeology.md`](docs/archaeology.md). The research behind the port is in [`docs/`](docs/m0-report.md).

## What is in `reference/`

Unchanged copies of the source files, `COPYING`, `AUTHORS`, `ChangeLog`, `TODO` and `NEWS`, with their checksums in
[`reference/SHA256SUMS`](reference/SHA256SUMS).

**It is not the whole archive, on purpose.** The tarball itself and everything with a picture are left out (see below), and so are
the precompiled binary, the translations, the manuals (under the GNU FDL), the README of the build system and the generated
autotools files.

In `src/main.cpp` a fragment of the Portuguese manual sits inside the licence comment. It is like that in the archive.

## Licence

**GPL-2.0-or-later**, read in the headers of `kwappen.cpp`, `kwappen.h` and `main.cpp`: "either version 2 of the License, or (at
your option) any later version". `COPYING` is the text of the GPL version 2. Copyright 2001-2004 Jens Schulz, kept in the headers
of the translated files. The author was not contacted.

## Pictures: replaced, and why

No original picture is in this repository, not even in `reference/`.

| Original | Why it is left out | In its place |
|---|---|---|
| `wappen.png`, 16 `.jpg` arms | The real coats of arms of the German Länder, whose use is restricted whatever the licence of the program | 16 invented arms, `public/src/arms.js` |
| Icons `*-app-kwappen.png` | The same | `public/favicon.svg` |
| `background.jpg` | Shows the Enterprise of Star Trek (the source calls it "background 1 (star trek)") | `public/img/background-1.svg`, a planet and stars |
| `background_2.jpg` | Of unknown origin | `public/img/background-2.svg`, ice |

The new pictures are original work for this port, GPL-3.0-or-later.

Kept from the original design: stone *n* has suit *n* mod 4, shown as a card symbol beside the shield; stones 3 and 7, and 8 and
15, look alike, as the two pairs in the same places did. The menu "Heraldry" lists the new arms with their names.

## Verification

**Level 1, executable oracle**, for the logic: see [`specs/port-map.md`](specs/port-map.md).
