# Hex A Deck: M0 report

Moved on 30 December 2026 from its own study folder, `hex-a-deck/`, into this one. It is about solitaires with a 68-card deck, **not about tarot**.

Date: 2026-12-30. Subject: the 17 solitaire games for a 68-card "Hex A Deck" in
UltraSol 1.0.2, by T. Kirk, built on Markus Oberhumer's PySol.
`hex-a-deck` is a working folder name, not a decision.

## Verdict

**Technically feasible. Not recommended as a new game under the collection's
current rule.**

- Feasible: the code is GPL-2.0-or-later, the original game logic runs here with
  no window, and the part of the engine to port is small.
- Against: all 17 games are also in PySolFC, which is maintained. The owner
  asks for new additions to have no maintained fork or successor.
- What would still be new: no browser version of these games was found (the
  search was not exhaustive). Going ahead means waiving the rule on purpose, as
  a preservation port.

## Source

- <http://www.ibiblio.org/pub/linux/games/solitaires/ultrasol-1.0.2.tar.gz>,
  9,318,893 bytes, SHA-256
  `361e81f3d85e1b8ffcd0b8a658d59dfa1162c62af8d0eb3e1478dd93e27cf305`.
- A second copy, <https://solitaire.vegard2.net/ultrasol102.zip>, has the same
  2,746 regular files but turns 200 symbolic links into text files. Use the
  tarball.
- The games are in `games/hexadeck.py` (1,403 lines).
- `version.py` says 1.00 (20 Aug 2003); the archive is named 1.0.2.

## Licences

- Code: the header of `games/hexadeck.py` is GPL version 2 or later
  (Copyright T. Kirk 2000, M. F. X. J. Oberhumer 1998-2000).
- Card art: `hamburg-hex` and `hannover-hex` link to the notices of
  `hamburg-1864` and `hannover-court`, both GPL version 2 or later.
- Open point: both notices describe the source of the court cards. Neither says
  where the Wizard pictures come from.
- PySolFC is GPL version 3 or later. A port should start from UltraSol and not
  copy PySolFC code, so that it can stay "2 or later".

## The deck and the games

68 cards: four suits of 16 ranks, plus four Wizards ranked 1 to 4. Ten games
use one deck, seven use two. The redeals below are what the code does.

| Game | Decks | Redeals | Columns |
| --- | --- | --- | --- |
| Bits n Bytes | 1 | 1 | 24 single-card cells |
| Hex A Klon | 1 | unlimited | 8 |
| Klondike Plus 16 | 1 | 1 | 8 |
| Hex A Klon by Threes | 1 | unlimited | 8 |
| King Only Hex A Klon | 1 | unlimited | 8 |
| The Familiar | 1 | 1 | 8 |
| Two Familiars | 2 | 1 | 12 |
| 10 x 8 | 2 | unlimited | 10 |
| Drawbridge | 1 | 1 | 7 |
| Double Drawbridge | 2 | 1 | 10 |
| Hidden Passages | 1 | 1 | 7 |
| Cluitjar's Lair | 1 | 0 | 7 |
| Merlin's Meander | 2 | 2 | 12, plus the braid |
| Mage's Game | 1 | 0 | 12 |
| Convolution | 2 | 0 | 9 |
| Labyrinth | 2 | 0 | 9 |
| Snakestone | 2 | 0 | 9 |

Each of the 17 has a rule page in `html/rules/`.

## Comparison with PySolFC

PySolFC's `pysollib/games/special/hexadeck.py` registers all 17 under the same
numbers. Two have other names ("Hex A Klon (Draw 3)", "Hex Labyrinth"). It adds
six more: Hex Yukon, Magic Montana, Wizard's Storeroom, Big Storeroom, Wizard's
Castle and Hex of Hearts. The file was read through a fetch tool; the rules were
not compared game by game.

## The other big decks

Checked the same day, after the hex games. UltraSol registers 450 games. Card
games with more than 52 cards in a deck (Mahjongg tiles and Matrix puzzles
excluded):

| Module | Deck | Games | Deal here | In PySolFC |
| --- | --- | --- | --- | --- |
| `hexadeck` | 68 | 17 | 17 | 17 |
| `tarock` | 78 | 18 | 18 | 18 |
| `mughal` | 96 | 18 | 18 | 18 |
| `dashavatara` | 120 | 17 | 17 | 17 |
| `larasgame` | 68, 78, 96 | 7 | 7 | 7 |
| **Total** | | **77** | **77** | **77** |

PySolFC was matched by game number only, in `pysollib/games/special/`; names
and rules were not compared. So no big-deck game is exclusive to UltraSol, and
the verdict above holds for all of them. The non-hex games were only dealt
(twice, with the same result): no moves were played.

For this run the whole program was translated in memory, which needed two more
fixes: `gamedb` tests `altnames` against `str`, not `bytes`, and
`string.letters` is put back for `mahjongg`.

## The whole program

All 450 games UltraSol registers, against the 109 game files of PySolFC
(`master`, read on 2026-12-30):

- 313 have the same number and name; the others were matched by name, by number
  with a translated or reworded name, or, for Mahjongg, by board layout (101 of
  the 102 layouts are identical strings).
- Seven were not found:
  - Rock Hopper, Cross 1, Cross 2, 6x6 and 7x7: tile puzzles built on Pegged,
    where a tile jumps without removing the one it passes over;
  - New Tower of Hanoi, a disk puzzle (PySolFC has other Hanoi games);
  - the Mahjongg layout Space Ship.

**No card solitaire was found that exists only in UltraSol.** The match is on
numbers, names and layouts, not on rules.

## Running the original

There is no Python 2 on this machine, and none was needed. The engine modules
and `hexadeck.py` were copied to a temporary folder, translated with `lib2to3`
(Python 3.12), and had their tabs expanded to multiples of 8. The probe in
[`tools/studies/hex-a-deck/`](../tools/studies/hex-a-deck/) then restores the Python 2 behaviour the
translation does not cover:

- `/` between integers stays integer division;
- removed functions (`string.lower` and friends, `time.clock`) are put back;
- `Layout_Method` does not receive the game as an extra argument;
- widgets, images, sound and the status bar are stand-ins.

Results:

- 17 of 17 games deal all their cards; the same seed gives the same deal and
  another seed a different one.
- 24,381 random moves were played over 17 games and 10 seeds each, then undone:
  every game came back to its deal and no card was lost.

This is a translated original, not the original interpreter. It is close to
level 1 of the verification hierarchy, with that caveat.

To repeat it, from an empty folder that holds the unpacked sources:

```sh
py -3.12 -m lib2to3 -w -n *.py games/hexadeck.py
# expand tabs (size 8) in every .py, then:
py -3.12 -I -W ignore oracle_probe.py <folder>
py -3.12 -I -W ignore playout.py <folder>
```

## Size of a port

Statements inside functions that deal, random play and undo reached:

| Module | Reached | In the file |
| --- | --- | --- |
| `game` | 307 | 1,332 |
| `stack` | 353 | 985 |
| `layout` | 178 | 485 |
| `move` | 68 | 167 |
| others (`acard`, `gamedb`, `random`, `util`, `mfxutil`) | 117 | 618 |
| `hint`, `mfxtools` | 0 | 395 |
| **Total** | **1,023** | **3,982** |

`hexadeck.py` comes on top. Drag and drop, highlighting and hints were not
exercised, so the real figure is higher. Deals depend on two small generators
(a 31-bit one up to seed 32000, a 64-bit one above it, which needs `BigInt` in
JavaScript) and a Knuth shuffle.

## Found in the original

- The rule page of King Only Hex A Klon says one redeal; the code allows any
  number.

## Decisions for the owner

1. Waive the "no maintained successor" rule for these games, or stop here.
2. If going ahead: all 17 games or a few.
3. Folder and title. No trademark search was made for "Hex A Deck".
4. Deck: `hamburg-hex` (82x122 pixels) or `hannover-hex` (62x100). Both are
   small on a modern screen, and the Wizards' source is open.

## Not done or not verified

- No game was won: random play does not get there, so `isGameWon` was never
  seen to return true.
- Hints, drag and drop, saving and statistics were not exercised.
- The original window was never opened, so there is no picture to compare with.
- Only seven of the 17 rule pages were read.

## Following effort

- M1: port the engine subset and the games, compared state by state with the
  probe.
- M2: page, cards, touch.
- M3: documents, cover, arcade card.

## Delivered

This report and the two probe scripts in [`tools/studies/hex-a-deck/`](../tools/studies/hex-a-deck/).
No game code. The downloaded archive and the translated copy stay outside the
repository.
