# Provenance

## The original

- "Hnefatafl" by Alexander Söderlund, with Alexander Dolgunin (the search) and Damian Walker (rule files), releases of
  2013 and 2014. C, with a text interface and an optional X11 window.
- Home: <https://gitlab.com/soderlund/hnefatafl> and <https://hnefatafl.se> (whose downloads ask for a password and were
  not used).
- Download: `hnefatafl-master.tar.gz` from GitLab, 282,686 bytes, SHA-256
  `192955359039b66f6ebe92935d5cc44c80cb1788a825431935ee7f0970b3c9cf`, fetched on 2026-12-31. All its 263 files match
  commit `2611dcbef4df857f1d3d888b99b0c7e3270c937c` (2014-08-16), the last one.
- Kept unpacked and untouched in `reference/hnefatafl/`, with checksums in `reference/SHA256SUMS`.

## Licence

**ISC**, in [`reference/hnefatafl/LICENSE`](reference/hnefatafl/LICENSE):

```text
Copyright © 2013-2014 Alexander Söderlund (Sweden),
2013-2014 Alexander Dolgunin (Russia),
2014 Damian Walker (United Kingdom)
```

The evidence is the text of the archive itself: the notice, the source headers, and `CHANGES` of 2014-06-17 ("Everything
is released under the ISC license"). The manual says the contributors agreed and that the notice covers the other files
too, which is what the rule files and the pictures rest on. GitLab labels the licence 0BSD; the text requires the notice
to be kept, so it is ISC.

## Abandonment

On 2026-12-31: last commit and last release 2014-08-16, two forks on GitLab without changes. No browser version, port or
maintained copy of this program was found (GitHub repository and code search, web search, itch.io search). It is not in
Debian; the AUR package `hnefatafl-copenhagen` is another program. Hnefatafl games by other people are plentiful: this is
the recovery of one program, not the only way to play the game in a browser.

## What is distributed

- `public/data/rules/`: the 18 rule files, byte for byte.
- `public/pictures/50/`: the 50-pixel pictures of the original, converted from XPM to PNG with the same pixels
  (`tools/pictures.py`; a test compares them).
- `public/src/rules.js`, `engine.js`, `computer.js`, `draw.js`: translated by hand from `core/`, `aim/` and
  `uicx/xlib/uixpaint.c`, under the original's ISC licence.
- The rest of `public/` is new: the page, its controls, the worker, the English and Italian texts, the list of variants and
  the icon (GPL-3.0-or-later).

Not carried over: the text interface and its console, `gleipnir` (the string library), the X themes of 20, 30 and 40
pixels, the English and Swedish language files, saving and loading games, the transposition table (off in the original).
