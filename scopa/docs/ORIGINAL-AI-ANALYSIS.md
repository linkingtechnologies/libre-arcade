# The original computer opponent

Line references to [../reference/scopa_z6/source/scopa.inf](../reference/scopa_z6/source/scopa.inf).
"Confirmed" marks a behaviour run with the original routines
([evidence/oracle.txt](evidence/oracle.txt)); the rest is read in the source.

## Two modes (`computermove`, lines 619–643)

| Deck | Method |
|---|---|
| there are cards still to deal | heuristic evaluation of every move of the turn (`choosebestmove` + `evaluate`), with no lookahead |
| deck empty (last deal) | full negamax search to the last card (`evaltree`) |

No randomness in the decisions. No Monte Carlo, no learning, no alpha-beta.

## Candidate moves (`generate_moves`, lines 190–224)

1. Empty table: lay the card.
2. If there are cards of equal value, only those single captures.
3. Otherwise all the combinations with that sum, by increasing number of cards and
   in lexicographic order over the table order.
4. Otherwise lay the card. A card that can capture cannot merely be laid.

## Information used

Its own pile, the table, its own hand, the opponent's pile, the number of the
opponent's cards, who is the dealer. The unknown cards are obtained by difference
(`getunknowncards`, lines 396–404): **before the last deal it does not look at the
opponent's hand**. With the deck empty the opponent's hand can be deduced by
anyone who counts cards, and the program uses it.

## Evaluation function (`evaluate`, lines 432–535)

A sum of terms, in this order.

| Term | Rule |
|---|---|
| Scopa | takes the whole table: +100, and skips the "leaving a scopa" term |
| Settebello | captures it: +100; lays it: −50 |
| Spariglio | 6 × number of values with an odd count among the played card and the captured ones; sign inverted if the computer is the dealer (see anomaly 1) |
| Denari | only if it has fewer than 6 denari. n = denari gained, g = already owned. With a capture: g+n>5 gives +100 if g<5, otherwise +50; g+n=5 gives +50; otherwise 5n. Laying a denaro: −3 |
| Cards | only if it has fewer than 21 cards. c = owned, d = captured+1. With a capture: c+d>20 gives +100 if c<20, otherwise +50; c+d=20 gives +50; otherwise 4d. Laying: −1 |
| Primiera | with a capture: increase in the sum of the best values per suit (missing suits = 0). Values: A 16, 2–5 from 12 to 15, 6 18, 7 21, face cards 10 |
| Leaving a scopa | if it makes no scopa and the resulting table sums to s ≤ 10: −(100 − p), where p is the percentage probability that the opponent has no s (see anomaly 2) |

The probability is hypergeometric, computed with 16-bit integers: the numerator is
reduced by dividing numerator and denominator by the same k until it is ≤ 327,
then `100*num/den` with truncation. The port must repeat the truncations.

**Tie-break**: the **first** move generated with the highest score wins
(confirmed).

## Endgame (`evaltree`, lines 590–617)

Negamax on the difference of the points **of the current hand** (scope, cards,
denari, settebello, primiera). It ignores the game total and the threshold of 11.
Tie-break: the **last** move generated wins (confirmed), the opposite of the
heuristic phase.

## Anomalies

1. **Parity is never updated** (confirmed). `parity` is zeroed in `deal` and
   changed only inside `evaluate`, which then restores it. The "before" is
   therefore always zero and the term does not depend on the table: it rewards (or
   punishes, when dealer) only the shape of the capture. A single capture is worth
   0, 7 = 4+3 is worth ±18. The "spariglio" as the author meant it does not work.
2. **Maximum penalty when a scopa is impossible** (confirmed). If s ≤ 10 but no
   unknown card is worth s, `favprob` stays 0 and the move loses 100 points, as if
   the opponent's scopa were certain. In the test: −101 for the safe move against
   −34 for the risky one.
3. **Last play of a deal** (read). If the opponent has no cards, `favprob` is 100
   even though they are about to receive three and play first.

Minor limits: the scopa risk considers only a capture with a card of value s and
only the immediate reply; the primiera contribution does not look at the
opponent; the denari and card thresholds do not look at the other's score.

## Complexity

Heuristic phase: few moves, each O(40). Endgame: at most 3 cards each, a few
hundred nodes.

## Isolating the engine

Feasible as a pure module, without DOM.

- Input: table, hand, the two piles, number of the opponent's cards, dealer flag,
  cards in the deck. The opponent's hand in the endgame must be **deduced** inside
  the module, not passed in: that keeps the interface honest for an arena.
- **Order matters** (it decides the tie-breaks): table in order of arrival, hand in
  dealing order, endgame with the same generation order.
- Reproduce the anomalies; a corrected variant, if ever, will be a separate
  player.
- Oracle (level 1): extend the bench in [../tools/m0](../tools/m0) to random
  positions and compare scores and chosen move with the JS module.
