# Provenance

- Original: TaroTux 0.5.1, a French tarot game in Java. Authors: Marie Tonnelier and Yvan Norsa, 2003-2005. The
  computer player is "based on an earlier version" by Benjamin Burckhart, Fanny Klipfel and Marie Tonnelier
  (file headers). Graphic designer: Benoit Lesquerbault.
- Archive: `TaroTux-0.5.1.jar`, 1,386,518 bytes, SHA-256
  `1d891f20dd99f53c5502f11a43d3bec51c8fece600995f29fe9b8edf05d371b7`, fetched on 30 December 2026 from
  `https://downloads.sourceforge.net/project/tarotux/tarotux/0.5.1/TaroTux-0.5.1.jar`. The jar holds the
  sources of all 38 classes next to the compiled files.
- `reference/tarotux-0.5.1/`: the 38 `.java` files, the message files, the manifest and the `license` file,
  unchanged; checksums in `reference/SHA256SUMS`. The compiled classes and the pictures are left out.
- Licence: GPL version 2 "or (at your option) any later version", read in the header of each of the 38 source
  files. `license` is the text of the GPL version 2. The card pictures carry no notice of their own and are not
  used here.
- "Abandoned": the last release is from March 2005 and the last bug report from 2010, tarotux.org no longer
  resolves, and no fork or browser version was found (searched on 30 December 2026).
- The authors were not contacted.

## Rules

The engine is not TaroTux's: it was written from the rules of the French Tarot Federation (see
[specs/rules.md](specs/rules.md)).

## TarotClub's bot

- Original: the computer player of TarotClub, a French tarot program by Anthony Rabine ("Copyright (C) 2003-2999").
- Copy: `https://github.com/Baggel/tarotclub`, commit `cc0c1f27e959d4c72fa985ba3323a82edb2c3d3f`, fetched on
  30 December 2026. It is not the author's account and nothing here proves it is faithful to the author's last
  version; no other copy of these files was found.
- `reference/tarotclub/`: `assets/ai/main.js`, the six files of `assets/ai/tarotlib/` and `COPYING`, unchanged;
  checksums in `reference/SHA256SUMS`.
- Licence: GPL version 3 "or (at your option) any later version", read in the header of each of the seven
  JavaScript files. `COPYING` is the text of the GPL version 3.
- "Abandoned": `tarotclub.fr` offers the domain for sale, the official repository answers 404 and the copy's last
  commit is of August 2021. The copy also holds a web client (`www/`), which was not looked into. Weaker evidence
  than for TaroTux: see [docs/ai-survey.md](docs/ai-survey.md).
- The author was not contacted.

## Tiny 'Nux Tarot's player

- Original: the computer player of Tiny 'Nux Tarot (TnT) 0.3, a French tarot game in Vala by Élisabeth Henry, 2012.
- Copy: `https://github.com/crowdagger/tnt` (the address in its README, `lady-segfault/tnt`, redirects there),
  commit `fdac50fe755d9e83993560dbe44ff607f26c4eac` of 20 August 2012, the last one. Fetched on 30 December 2026.
- `reference/tnt/`: `IAPlayer.vala`, the six files of classes it uses or that show how it is called, `COPYING`,
  `AUTHORS` and `README.md`, unchanged; checksums in `reference/SHA256SUMS`. The pictures are left out.
- Licence: GPL version 2 "or (at your option) any later version", read in the header of `IAPlayer.vala`.
  `COPYING` is the text of the GPL version 2.
- "Abandoned": nothing since August 2012. The same author started `crowdagger/tinytarot` in Clojure in 2013,
  which also stopped that year. No browser version was looked for beyond a search of GitHub.
- The author was not contacted.

## The card pictures

- `public/cards/cardpics-marseille/`: the 79 files of `data/cards_marseille/` from `crowdagger/tnt`, commit
  `fdac50fe755d9e83993560dbe44ff607f26c4eac`, fetched on 30 December 2026 and unchanged: 533,028 bytes, all
  79x123, each checked against its git blob id in that commit.
- Licence, read at first hand: 57 files (suits and back) hold the text "Those cards are under licence GPL v2 or
  later, and part of the cardpic project", with "2001 Guillaume Weexsteen"; the
  [licence page](https://www.nongnu.org/cardpics/license.en.html) says the same for cardpics.
- The other 22 files (trumps and Excuse) hold no text. Tiny 'Nux Tarot's README says they are cardpics pictures
  modified with Jean Dodal's major arcana, "which are in public domain". Where the scans of those arcana come from is
  not stated.
- The pictures were not compared with the cardpics project's own archive.
