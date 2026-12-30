# Recovering three computer players

The shared reasons are in the [collection's own note](../SOFTWARE_ARCHAEOLOGY.md).

## TaroTux

TaroTux was a student-era Java game, last released in 2005. What is worth keeping in it is a way of playing
French tarot written by hand: a bidding count after Noël Chavey, a discard, a handful of plans for the taker
and the defence, and a memory of who has run out of which suit.

The jar on SourceForge carries its own sources, so nothing had to be decompiled. The frozen sources still
compile with a current Java compiler, which makes the original its own judge: the harness in `tools/oracle/`
lets four of its players play many deals and writes down every decision, and the port must take the same ones.
On 30 December 2026 it did, over 20,000 deals: 80,000 bids, 13,474 discards and 970,776 cards, no difference.

The same run shows what the original gets wrong, and the port gets wrong with it: 4,846 cards against the
rules (0.5%) and 920 discards (6.8%). Reading the code explains several:

- with the 1 as last trump, a "Petit bug patch" plays it even when the suit can be followed;
- a search for "the best card" never finds anything, so a card picked by another rule takes its place;
- a search for a card of one suit returns the first card in hand, of any suit, when there is none;
- the last-resort choice of a discard can land on a King;
- the second suit to be emptied in the discard is computed as the first one again, so it never happens;
- a player keeps the plan it made as taker in the deals that follow.

## TarotClub's bot

This one was JavaScript already, a script the C++ game called, so recovering it meant giving it back the calls it
expected. Comparing and reading show how little of the written strategy ever ran:

- the memory of who is out of a suit is stored under letters and read under numbers, so it is never found: the
  bot never tries to make anyone ruff on purpose, and never notices that nobody else has trumps;
- the Excuse is compared as text while it is a number, so a trick it opens keeps trumps as its suit, and the
  defence then fails on an empty search for the leading card (every one of its errors in the runs was this);
- its bid is a sum of points in the hand with low thresholds: it takes twice as often as TaroTux does.

## Tiny 'Nux Tarot's player

The player is one Vala file. It is compiled unchanged, with a stand-in for the Gtk game around it, and the port
must take the same decisions: over 6,000 deals it did. Two lines of the other copied files are changed so that
today's compiler and library accept them.

It is a short list of fixed rules, and it plays the first card that suits it in the order of its list, so the
port has to rebuild that order at each turn. It never breaks a rule, and in the arena it beats both larger
players. One flaw cannot be kept: with fewer than six cards it may discard, the original's discard never ends.
No deal of the comparison reached that.
