# xblackjack: M0 report

Date: 30 December 2026. No game code written, nothing published, no commit.

After this report the owner approved D1 to D5 and asked for M1 to M3; the result
is described in `../specs/port-map.md`.

## Verdict

**GO**, as a JavaScript port of **2.2** (the Motif build).

- X11-style licence on the author's code and on the Spider card art.
- Authentic source: the archive matches the FreeBSD port's size and SHA-256, and
  its 21 files are identical to the copy at `github.com/memarc/xblackjack`.
- The original builds and runs; a fixed seed gives predictable deals, and the
  program has its own trace of every payoff.
- No newer version, maintained fork or browser port found.

It is a small, complete game: blackjack against the dealer, with a card-counting
aid behind one click and an autoplay slider. There are no levels and no
opponents, and the program has no sound.

## Source

| | |
|---|---|
| Author | Kirk Erickson, Silicon Graphics; OLIT support by Guy Renard |
| Version | 2.2, patch level 0, files dated 18 June 1993 |
| Archive | `xblackjack-2.2.tar.Z`, 131,835 bytes |
| SHA-256 | `c81a1313c3c77237b38bb029e965102542bde870a5dda6cda20f63c09241a0fb` |
| Fetched from | `ftp://ftp.gwdg.de/pub/x11/x.org/contrib/games/` (the FreeBSD master site) |

Abandonment: the last release found is from 1993. The FreeBSD port has no
maintainer and its recent commits are infrastructure only. The searches found no
later version by the author and no browser port. The author was not contacted.

## Licences

| Files | Notice |
|---|---|
| `Main.c`, `Card.c`, `Strategy.c`, their headers, `Icon.h`, `Imakefile`, app defaults, man page | permission to "use, copy, modify, distribute, and sell" (Erickson and SGI, 1992), with a no-publicity clause on their names |
| `Draw.c`, `Bitmaps.h` (card drawing and art, from Spider) | the same grant; copyright lines of Woods and Sun (1989), Lemke and NCD (1990), and in `Draw.c` also Rose and Sun (1990) |
| `README`, `PatchLevel.h`, `Motif2OLIT.h` | no notice; small files of the author's own program |
| `Table.c`, `Table.h`, `TableP.h` | **no licence**: a layout widget by David Harrison, UC Berkeley, 1989 |

Spider's own notices, in the same permissive form, are in Debian's
[`copyright.h`](https://sources.debian.org/data/main/s/spider/1.2-4/copyright.h).
`xpat2/` in this collection already derives from the same cards. The grant is
compatible with GPLv3.

`Table` only places widgets on screen. A web version has no use for it.

## The game as the code plays it

- One deck by default (`decks` resource), $200 bankroll, refilled below $1.
- One card is buried after each shuffle; a new shuffle before the deal when 6 or
  fewer cards remain, and a partial one mid-hand if the deck runs out.
- Dealer draws to 16 and **hits soft 17**.
- Blackjack pays 3:2. Insurance costs half the bet, when the dealer shows an ace.
- Double down only on 10 or 11 (the ace counted as 1 or 11, so A+9 qualifies),
  also after a split.
- Split only two cards of the same rank; split aces get one card each. One deck
  allows four hands at most. The code sets no limit of its own, so more decks
  could overrun its five-hand array.
- Count: +1 for 2-6, -1 for tens and aces. Index = count x 100 / unseen cards.
- Suggested bet: 1 unit up to index 2, then index / 2 units.
- Hints: four strategy tables with play thresholds by index (from Thorp's
  *Beat the Dealer*), each cell coloured by what the current index advises
  (green: split, double or hit; red: do not).
- Autoplay follows the strategy, at a speed set by the slider.

The shuffle gives each card a `rand()` value and sorts, seeded with the time.

## Running the original

Built on Debian 12 with Motif 2.3.8 and run on a virtual display (no window on
the desktop). The upstream files were not edited. Two aids were needed, both in
`tools/original/`: declarations for functions Motif no longer declares, and a
five-line guard in `Table.c` against an endless resize recursion at start-up.
FreeBSD builds it against LessTif, which was not tried here.

Seen on screen: dealing, the index, the hard-hand and pair tables, the insurance
question, and autoplay. Screenshots in `img/`.

Ten Debian packages (Motif, the headers it needs, `libjpeg62-turbo` and
`xfonts-75dpi`; 8,447,964 bytes from `deb.debian.org`, hashes checked against
Debian's index) were unpacked in a private folder of WSL, not installed.

## Oracle

Level 1, executable, is within reach.

- With `fixtime.c`, the deals predicted from the source with glibc's `rand()`
  matched the screen for seeds 188, 1771 and 1785, and the trace for seed 12345.
- The `-DDEBUG` build logs deck, payoffs and bankroll. A 90-second autoplay run
  gave 395 payoffs, 30 of them on split hands, 4 insurance bets and one partial
  shuffle.
- Autoplay only follows the strategy. To cover other choices, M1 should compile
  `Main.c`, `Card.c` and `Strategy.c` against stubbed Motif calls and drive them
  with random decisions. This has not been tried.

The port needs glibc's `rand()` to replay the same seeds.

## Bugs found in the original

| Bug | Evidence |
|---|---|
| Hint for 8,8 against 10 (and 3,3 against 8) prints a random number: `sprintf` without its argument (`Strategy.c`) | seen: "Split, since -158860648 is less than 24" |
| The same function writes messages of up to about 60 characters into `char str[7]` | read in the code; no crash in this build |
| A 21 on two cards in the first split hand pays as blackjack; in the other split hands it does not (`BLACKJACK` macro, `Main.c`) | read in the code, not reproduced |
| `rot_180` reads one byte past a buffer when building the cards (`Draw.c`) | AddressSanitizer |
| Percentages are truncated, although the comment says they are rounded up | read in the code |

## Decisions for the owner

| | Question | Proposal |
|---|---|---|
| D1 | Original bugs? | keep the rules as they are, the split-hand payout included; fix the two hint messages; document all in `port-map.md` |
| D2 | `reference/` holds the whole archive, `Table.c` included. Keep it? | replace it, before committing, with the other files extracted, plus the archive's URL and SHA-256 |
| D3 | Look of the original (ochre Motif panel, green table, Spider cards) or a new one? | original look and cards, larger controls for touch |
| D4 | Font? The original uses Adobe Helvetica bold bitmaps. | a system sans-serif; compare frames on the cards and layout, not on the text |
| D5 | Name | `xblackjack`, the program's own; the authors appear in the credits only, not in any publicity |

## Not done or not verified

- Split, double down, mid-hand shuffle and the split payoff dialog were not
  checked by clicking through them; autoplay did exercise them.
- The strategy tables were not compared with Thorp's book.
- The OLIT build and the OpenVMS port (2.1) were not tried.
- ibiblio's copy of the archive did not answer, so it was not compared.
- No trademark search on the name.

## Following effort

Small to medium.

| Phase | Content |
|---|---|
| M1 | rules, shuffle and strategy in JavaScript; headless C harness; tests; `specs/port-map.md` |
| M2 | cards from `Bitmaps.h` and `Draw.c`, table, controls, mouse, keyboard, touch, fit to the window, frame comparison |
| M3 | release documents, `PROVENANCE.md`, `THIRD_PARTY_NOTICES.md`, cover, card in the index |

The screen is 520 x 400 with a panel on the left: on a phone it has to be
rearranged, and the four tables need their own overlay.

## Delivered

- `reference/`: the archive and `SHA256SUMS` (since replaced, as D2 proposes, by
  the extracted files without the `Table` widget).
- `.gitattributes`: `reference/** -text`.
- `tools/original/`: how to build and run the original.
- `docs/`: this report and the screenshots.
