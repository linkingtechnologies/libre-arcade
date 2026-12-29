# Licence audit

This is not legal advice.

## Code

**The author's text** (README, repeated in the game's Credits): "Its source code
(in the source/ folder of the distribution) is released under the Gnu General
Public License (GPL - see the file COPYING for details)."

- `scopa.inf` and `milcards.h` have no licence or copyright headers.
- `COPYING` is the text of the GPL version 2, June 1991.
- In no file does the author write "version 2", "only" or "or later".

**Section 9 of the GPLv2**: "If the Program does not specify a version number of
this License, you may choose any version ever published by the Free Software
Foundation."

| Reading | Arguments |
|---|---|
| A: any version, so GPLv3 is possible | The author's notice names the "GPL" without a number; the reference to COPYING is "for details"; the text of section 9 applies directly |
| B: GPLv2 only | The author attached precisely v2 and refers to it; the `AGENTS.md` rule on a COPYING without "or later" points this way |

**Owner's decision, 2026-12-28: reading A.** The port is `GPL-3.0-or-later`.

Reading A is, in my judgement, the stronger one, but it is an interpretation. I
found no authoritative external source on the exact case (the Fedora
documentation refused automated access; the GPLv2 FAQ does not deal with an
omitted version).

Under reading B a port derived from the engine would have to be GPL-2.0-only,
against the requirement "new code GPLv3".

The AI has no separate licence: it is part of `scopa.inf`. Rewriting it in
JavaScript by following the source is a derivative work.

## Component inventory

| Component | Content | Declared licence | Use in the port | Risk |
|---|---|---|---|---|
| `source/scopa.inf` | rules, AI, interface | GPL without version | derived as GPLv3 (after D1) | medium until D1 |
| `source/milcards.h` | Milanese deck in compressed rows | GPL source; drawings public domain "as far as I'm concerned" | yes | low |
| `scopa.z6` | binary | as the source | reference only | none |
| `scopa.blb` Pict 100–140 | Neapolitan, 52×84 | public domain (author and Commons) | yes, better from the Commons scan | medium: the PD mark is declared by the uploader, the maker of the deck is not identified |
| `scopa.blb` Pict 300–340 | Sicilian, 52×84 | GFDL according to the author | do not reuse the Blorb images; crop again from Commons under CC BY-SA | medium: rights on the design of the printed deck unknown |
| card back (Pict 100, 300) | geometric pattern | not declared separately | redraw | low |
| texts (Help, Credits, messages) | English | GPL with the source | rewrite in Italian and English, keeping the credits | low |
| `README` | documentation | not declared separately | reference only | low |
| `COPYING` | GPLv2 | FSF text, free to copy | reference | none |
| `fdl.txt` | GFDL 1.3 | FSF text, free to copy | reference | none |

## Graphics and GPLv3

- The GFDL is not compatible with the GPL. The Commons files, however, also offer
  CC BY-SA 3.0: that one is chosen, attribution goes to Matsoftware and the images
  stay under their licence, separate from the code. The version reworked by Cumani
  is declared GFDL only, so it must be redone from the originals.
- The repository still holds, in `reference/`, the files as distributed, with
  `fdl.txt` and `COPYING` beside them.

## Alternative decks

- **BriscoLab**: the bitmap decks are not declared CC0 (see the report). Do not
  use them without a check of one's own.
- **Klondike** (`letele/playing-cards`, `SONDLecT/woodcut-cards`): CC0 according
  to its `THIRD_PARTY_NOTICES.md`; French suits, with J, Q, K matching 8, 9, 10
  of the original Milanese deck. A good fallback.
