# TaroTux: M0 report

Moved on 30 December 2026 from its own study folder, `tarotux/`, into this one. The port that followed has its own oracle, in `tools/oracle/`.

Date: 2026-12-30. Study only, nothing ported.

## Verdict

**Suitable for a port.** French Tarot for one player against three computer
players that bid, discard and play with a strategy, with complete sources under
GPL-2.0-or-later, and it runs headless as an oracle. It has bugs, listed below,
that a port would have to keep or fix openly. The card pictures have no notice
of their own.

## Source

`https://downloads.sourceforge.net/project/tarotux/tarotux/0.5.1/TaroTux-0.5.1.jar`,
downloaded on 2026-12-30: 1,386,518 bytes, SHA-256
`1d891f20dd99f53c5502f11a43d3bec51c8fece600995f29fe9b8edf05d371b7`.

The jar holds 38 `.java` files (about 16,000 lines), 61 classes, the licence, a
French help page and the pictures. It is not in this repository. The CVS
repository was not downloaded.

Authors in the headers: Marie Tonnelier and Yvan Norsa, 2003-2005; the
computer player is based on an earlier version by Benjamin Burckhart, Fanny
Klipfel and Marie Tonnelier. Graphic designer: Benoit Lesquerbault.

## Licence

- All 38 sources carry "either version 2 of the License, or (at your option)
  any later version". The file `license` is GPL version 2.
- The pictures carry no notice. The only evidence is that they ship with the
  program. 79 GIFs, 79x123: CardPics style pips (the ace of clubs says
  "cardpics") and figures built on Tux, Larry Ewing's mascot; the knight of
  clubs rides a GNU. A port should say all this in its provenance file.

## Abandonment

Last release March 2005, last bug report 2010. `tarotux.org` does not resolve.
A web search and a GitHub search found no fork or browser port.

## Running the original

`tools/studies/tarotux/tarotux/tarot/Rig.java` drives the classes in the jar, unmodified, without the
window, under a Java 8 SecurityManager. It replaces `SinglePlayerGame.run()`
with a loop that makes the same calls, seeds the deal, and copies two private
methods (turn order and Excuse). Legality is judged by rules written
separately.

```sh
sh tools/studies/tarotux/run.sh <dir with the unpacked jar>
```

The 38 sources also compile with `--release 8` into 61 classes, and the harness
gives the same results with them, within run-to-run noise. Some fallbacks of the
computer player use an unseeded random generator, so counts move by a few units
from run to run.

20,000 deals, four computer players:

| | |
|---|---:|
| Deals passed out | 6,562 |
| Hands played to the end | 13,438 |
| Crashes, hangs, wrong trick winners | 0 |
| First bid / second / third / fourth | 12,299 / 1,134 / 4 / 1 |

Strength, 13,376 hands on the same deals and bids:

| Card play | Contract made |
|---|---:|
| Computer against computers | 57.9% |
| Computer against random cards | 70.1% |
| Random cards against computers | 41.1% |

So the opponent plays clearly better than chance. How it compares with a good
human player was not measured.

## Defects

Confirmed by the run:

- The computer plays an illegal card in 0.49% of its plays (4,780 of 967,536):
  - 1,668 times it does not follow suit, always by playing the Petit, forced by
    the "Petit bug patch" in `ComputerPlayer.playDefence`;
  - 3,112 times it does not play a trump when it must.
- Its discard holds a King, which is not allowed, in 932 of 13,433 cases (6.9%).
  Bug report 19 of the project says the same.
- The human player is never allowed an illegal card. The only legal cards
  greyed out are on the 17th trick, where holding the Excuse forces it.

Found by reading, not run:

- no handful and no slam: `chooseDeclarations` is never called;
- "petit au bout" counts only for the taker;
- in garde sans, oudlers in the dog do not lower the target;
- the side keeping the Excuse gets its 4.5 points and gives no half point back;
- if everybody keeps passing there is no way back to the menu (bug report 23).

Bug report 18 (the last trick counted for the taker) was not reproduced; the
score window was not run.

## A port

- To transcribe: the computer player, cards, hand, trick and score classes,
  about 4,500 lines with comments. `SinglePlayerGame` and `Game` (about 3,200
  lines) are mostly Swing and would be a new interface.
- Oracle: level 1, deal by deal against the original classes, after making the
  random fallbacks seedable in the harness.
- Leave out: the network game.
- Pictures: the originals are small; enlarging them needs care. The other
  choice is the Grimaud 1898 scans (see [maitretarot-study.md](maitretarot-study.md)).

## Decisions for the owner

1. Port or stop.
2. Fix the illegal plays and discards, or reproduce them. Fixing the discard
   and the forced Petit changes how the computer plays.
3. The penguin pictures or the historical deck.
