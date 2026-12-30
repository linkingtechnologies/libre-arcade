# Slovenian tarok: study of jureslak/tarok

30 December 2026. A study, not a port: nothing of the program is in this folder.

## What it is

[jureslak/tarok](https://github.com/jureslak/tarok), a university programming project by Jure Slak: one person
against three computer players, Python 3 and Tkinter. MIT licence. Commit
`9dd83e8447d1d529bac4e87975b72b2596c4958c`, last push 15 May 2014. The seven code and text files were read
(53 KB); the card pictures were not downloaded, and nothing is said here about where they come from.

The computer player (`igralec.py`, about 380 lines) is a set of hand-written rules for the contract, the king
called, the pile taken from the talon, the discard and each card.

## Rules it plays

Contracts with a called king (1, 2 or 3 cards from the talon) and solo 1, 2, 3. Card points add up to 70.

It leaves out much of the real game, partly by its own statement: nobody can pass (everyone names a contract
and the highest one is played), no beggar or valat, no announcements, no bonus for the trula, the kings or
pagat ultimo, no penalty for losing the mond, scores not rounded.

## A fault in the game as published

In `main.py`, `zacniRundo` moves the order of the players on by one after `deliRundo` has handed out the
cards in the old order. So each computer player names its contract, chooses the king it calls and decides
whether to play alone **on another player's cards**, and then plays with its own. It happens in every deal.
The person is not affected, since the table shows the right cards.

## Measurements

The program's own `Game` and players, without the window. 20,000 deals, seeds 1 to 20000, each played four
times with the same contract and discard, changing who plays the cards by the program's rules and who plays a
random legal card. "Corrected" means one line changed in memory, so that each player decides on its own cards.
Points are those of the declaring side, out of 70; 95% intervals.

| Declaring side / defence | As published: points, contracts made | Corrected: points, contracts made |
|---|---|---|
| rules / rules | 29.4 ± 0.2, 30% | 41.4 ± 0.1, 75% |
| rules / random | 32.7 ± 0.2, 43% | 45.7 ± 0.1, 88% |
| random / rules | 24.2 ± 0.1, 15% | 35.9 ± 0.1, 53% |
| random / random | 26.6 ± 0.2, 25% | 41.5 ± 0.1, 74% |

| Gain over random card play | As published | Corrected |
|---|---|---|
| for the declaring side | 6.1 points | 4.2 points |
| for the defence | 2.4 points | 5.6 points |

- As published, the declarer ends up alone without asking for it in 28% of deals, mostly because the king
  "called" was already in their hand. Corrected, 10%, almost all with the king in the talon.
- Corrected, three contracts in four are made even with random card play: the contract and the discard of
  the strongest hand decide more than the way the cards are played.
- No crash, no card played against the rules and no discard against the rules in 80,000 plays of either
  version (checked: the number of cards, no king or honour set aside, no tarok while a plain card is left).

## What is not measured

Strength against a person, and against another Slovenian program: none with sources and a licence was found.
The figures cannot be set beside those of the French players, which are another game with other scoring.

## Verdict

Not worth adding now. **Decided on 30 December 2026: left out.** The game stays French, with its three levels.

- A Slovenian table needs its own rules engine, scoring and page: our French engine does not carry over.
- The player is weak and, as published, broken in its bidding. Using it would mean porting it with the fault
  corrected and documented, and writing a pass and the missing contracts, which it has no notion of.
- What it does offer is small but clean: MIT licence, no crash, and rule-respecting card play.

The harness stayed in the temporary folder of the session.
