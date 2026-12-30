# The software archaeology behind xblackjack

This is xblackjack's own recovery story. For the philosophy shared by every game in this collection, see
[`../SOFTWARE_ARCHAEOLOGY.md`](../SOFTWARE_ARCHAEOLOGY.md). The evidence is in [`docs/m0-report.md`](docs/m0-report.md) and
[`specs/port-map.md`](specs/port-map.md).

## A trainer from 1993

Kirk Erickson worked at Silicon Graphics. His program is a blackjack table and a lesson in one: it follows Edward O. Thorp's
high-low count, suggests the bet, frames the choice it would make and, on request, shows the table of thresholds behind it. The
cards are those of the Solitaire "Spider", drawn pip by pip from small bitmaps.

## A toolkit that moved on

The sources were written for Motif 1.x and for Sun's OLIT. To run them in 2026 (Debian 12, Motif 2.3.8) two aids were needed,
both outside the sources: declarations for functions Motif no longer declares, and a guard against an endless resize recursion in
the layout widget.

## A widget that could not come along

The archive includes a table layout widget from Berkeley that has no licence. The web page lays itself out with CSS, so nothing
of it is needed, and the three files are not in this repository.

## The original as judge

Autoplay only ever follows the strategy, so it cannot test a bad decision. Instead the three files that hold the game,
`Main.c`, `Card.c` and `Strategy.c`, are compiled against pretend widgets that only remember what was written on them, and a
driver presses random buttons. Every state goes to a file and the port has to produce the same one. The cards were checked the
same way, by letting the original `Draw.c` paint them on a virtual X server.

## What the comparison turned up

Reading the code had shown a hint that prints a random number. Running it at length showed more: a hand that vanishes from the
table when you are down to your last dollar just as the deck is shuffled, and a balance that no longer fits its ten characters
once it passes a million.
