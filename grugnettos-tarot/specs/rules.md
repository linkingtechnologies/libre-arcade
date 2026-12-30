# Rules applied by the engine

Four players, after the rules of the Fédération Française de Tarot
(`https://www.fftarot.fr/assets/documents/Reglement%20FFT.pdf`, read on 30 December 2026).

- 78 cards, 18 to each player, 6 in the dog. A player whose only trump is the 1, without the Excuse, cancels
  the deal before the bids.
- One round of bids, counter-clockwise: pass, prise, garde, garde sans, garde contre. Each bid must raise. If
  all four pass, the deal is over and the deal passes on.
- Prise and garde: the dog is shown, the taker takes it and discards six. No King and no oudler; trumps only
  when unavoidable, and then they are shown. The discard counts for the taker.
- Garde sans: the dog stays unseen and counts for the taker. Garde contre: it counts for the defence.
- The player after the dealer leads; then the winner of each trick.
- Follow the suit led; without it, play a trump; over a trump, go higher if possible. When trumps are led, go
  higher if possible. Without suit or trump, any card.
- The Excuse may be played at any time and never takes a trick. When it leads, the next card sets the suit.
  Its side keeps it and gives a half-point card in exchange; played in the last trick it changes side.
- Oudlers held by the taker at the end set the points needed: 56, 51, 41, 36.
- Score: (25 + difference) times 1, 2, 4 or 6. The 1 of trumps in the last trick adds 10, times the same, to
  the side that takes it. Each defender pays or receives the value, the taker three times it. A half point goes
  to the winning side.
- Handful (poignée): before its first card a player may show 10, 13 or 15 trumps, worth 20, 30 or 40. The
  Excuse stands for a missing trump, and showing it means there are no others. A taker with four Kings and 15
  trumps shows the discarded one too. The bonus does not grow with the contract and goes to the side that wins
  the deal.
- Slam (chelem), all 18 tricks: 400 more if the taker announced it, 200 if not; 200 less if announced and
  missed; if the defence takes every trick, each defender gets 200 more. The announcer leads the first trick.
  The Excuse led to the last trick by a side that took all the others wins it, it does not change side, and a
  1 of trumps played in the trick before counts as last. An Excuse held by the other side stays there.

## What the computer players do

None of the three announces a slam or shows a handful, as in the originals: TarotClub and Tiny 'Nux leave
both out. TaroTux has a method for it that its computer player's game never calls; if it did, it would count
oudlers where it means trumps and ask for more than 18 trumps for a slam, so it could declare neither.

## Left out

- Penalties for irregularities: the engine does not allow them.
