# The trained player of play-tarot/tarot

Studied on 30 December 2026. Nothing was ported: no file of it is in this repository.

## Verdict

Not worth porting as an opponent. Its card play is weaker than both players we already have, and it has no
usable bidding: it only passes or bids garde contre, and loses heavily that way.

## What it is

- [play-tarot/tarot](https://framagit.org/play-tarot/tarot), "The Amazing Rules Of TAROT", by Vivien Kraus:
  a C library for three, four and five players, 2019-2024. Studied commit
  `5f10f0f14defa032be151e44e6c840ab67446760` (29 February 2024, the last activity).
- **Licence: GPL version 3 only.** The headers say "version 3 of the License" without "or any later version".
  The game would become GPL-3.0-only as a whole if it took this code or these weights.
- The network runs on [julien](https://framagit.org/gugurumbe/julien), by the same author, Apache-2.0,
  commit `7a8c5de0f5c470d9fad374807a66dbd475f2ceab` (25 November 2019).

## The network

- 63 inputs (36 for what the player sees, 27 for the move being weighed), two hidden layers of 16, one output:
  the score the player expects at the end of the deal. No biases, 1,280 weights, in
  `perceptron_private_static_weights.h`.
- Every legal move is scored and the highest score wins. For the discard it draws 20 sets of six cards and
  scores those. Declarations (slams) are switched off in the code.
- It was trained against itself (`tarot_perceptron_bootstrap.c`, 5% random moves, learning rate 1e-7) on a
  mix of three, four and five players.
- Four features are computed and never given to the network.

## How it was run

The library's C files were compiled with gcc 12.2 in WSL, with small stand-ins for the autotools header,
gnulib's `xalloc.h` and `gettext.h`, and Nettle's generator. The stand-in generator serves only the library's
random players and the discard draws, and no measurement used either. The graphical layout, GObject and Guile
parts were left out. A throwaway harness, not kept, let the library's own code choose the network's moves while
our engine held the game.

## Strength

Every deal is played twice, one A among three B and then one B among three A, in the same seat. Points per
deal in favour of A, with a 95% interval. "x+y" takes the bids and the discard from x and plays the cards as y.

Card play, with TaroTux bidding for both sides, against random card play (2,000 deals):

| Cards played by | Against random cards |
|---|---|
| TaroTux | +25.7 ± 3.2 |
| TarotClub | +15.5 ± 2.9 |
| the network | +9.0 ± 2.7 |

Head to head (2,000 deals, two seeds):

| A | B | Seed 1 | Seed 2 |
|---|---|---|---|
| tarotux+network | tarotux | -15.6 ± 2.6 | -14.4 ± 2.8 |
| tarotux+network | tarotux+tarotclub | -11.4 ± 2.9 | -13.1 ± 3.0 |

Bidding:

| A | B | A | A made its contracts |
|---|---|---|---|
| network | random (always passes) | -241.6 ± 16.8 | 16.8% |
| network+tarotux | tarotux | -274.2 ± 15.4 | 13.3% (TaroTux: 63.6%) |

The network never bid a prise, a garde or a garde sans: it passed about three times in four and bid garde
contre the rest of the time.

As in the arena, a move that TaroTux or TarotClub gets wrong is replaced by a legal one. About 1.5% of the
deals were dealt again, because the library refuses them (see below). The ported players were measured at
their own table of four; the network was also trained for other numbers of players.

## Where its rules differ from ours

Read in the code, and seen as different scores for the same deal:

- **The taker's Excuse is lost.** Points go to whoever wins the trick, so a taker who plays the Excuse and
  does not win loses it. Under the FFT rules it stays with its side.
- **The Excuse in the last trick** goes to whoever wins that trick. Our engine gives it to the other side, even
  when a partner of the player wins.
- **Slams** give their bonus even when not announced. Our engine leaves slams out.
- **Cancelled deals:** it also refuses a deal where the 1 of trumps is in the dog with no other trump, and it
  counts the Excuse as a trump when it looks for a lone 1.

The network learned on these rules.

## If it were ported anyway

It would be small: the weights, the features (`features_private_impl.h`) and a few lines for the forward pass,
checked against the library as the reference. It would be a curiosity with TaroTux bidding for it, not a
third level of difficulty.
