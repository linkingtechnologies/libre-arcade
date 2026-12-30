# Grugnetto's Tarot

**[▶ Play here](https://linkingtechnologies.github.io/libre-arcade/grugnettos-tarot/public/index.html)**

French tarot, four players, against computer players recovered from old free programs. You call a contract or
defend with two of them. In Italian and English.

## Play

- **Deal.** 18 cards each and 6 in the dog; you pass or raise from Petite to Guard against, then 18 tricks.
- **Score.** The oudlers you end with set the points needed. Handfuls, slams and the petit au bout add to it.
- **Controls.** With a mouse a click plays a card; by touch the first tap lifts it and the second plays it.
- **Start screen.** Three levels and two decks; the ⚙ button brings it back.

## What is in it

| Part | State |
|---|---|
| Rules, score, one-deal engine (`public/src/core/`) | done, after the FFT rules |
| TaroTux 0.5.1's computer player (`public/src/players/tarotux/`) | ported, decides as the original does |
| TarotClub's bot (`public/src/players/tarotclub/`) | done, answers as the original does; the easy level |
| Tiny 'Nux Tarot's player (`public/src/players/tnt/`) | ported, decides as the original does; the hard level |
| Arena (`tools/arena.mjs`) | TaroTux, TarotClub, Tiny 'Nux, random, and bids from one with play from another |
| Page: you against three computer players, easy, normal or hard, Italian and English | playable |
| Card faces | chosen on the start screen: Marseille (the cardpics pictures, offered first) or Simple (drawn with text and CSS) |
| Handfuls (poignées) and slams | scored; you may show and announce them, the computer players do not |

## Commands

```sh
npm run dev                      # play at http://localhost:8080
npm test                         # rules, engine, page, and the ports against their originals
npm run arena -- tarotux tarotclub 20000
npm run arena -- tarotux+tarotclub tarotclub 20000   # TaroTux's bids, TarotClub's card play
npm run compare -- 1000 20       # the original and the port live, 20,000 deals (needs Java)
```

## Where it comes from

Three computer players, one from each program:

- **TaroTux**, by Marie Tonnelier and Yvan Norsa (2003-2005), written in Java. Its player builds on an earlier
  version by Benjamin Burckhart, Fanny Klipfel and Marie Tonnelier.
- **TarotClub**, by Anthony Rabine: the JavaScript script its C++ game called.
- **Tiny 'Nux Tarot**, by Élisabeth Henry (2012), written in Vala.

See [PROVENANCE.md](PROVENANCE.md), [SOFTWARE_ARCHAEOLOGY.md](SOFTWARE_ARCHAEOLOGY.md) and
[specs/port-map.md](specs/port-map.md).

## Who plays better

Points per deal over 20,000 deals, each played twice with the same cards (seed 1, 95% interval).

| Compared | Difference |
|---|---|
| Tiny 'Nux over TaroTux | 7.3 ± 0.9 |
| Tiny 'Nux over TarotClub | 48.0 ± 1.3 |
| TaroTux over TarotClub | 31.4 ± 1.2 |
| TaroTux over TarotClub's card play, both with TaroTux's bids | 7.7 ± 0.8 |
| TaroTux's bids over TarotClub's, both with TarotClub's card play | 29.8 ± 1.1 |
| TaroTux over a random player | 18.9 ± 0.8 |
| TarotClub over a random player | -18.4 ± 1.3 |
| Tiny 'Nux over a random player | 16.7 ± 0.6 |
| Tiny 'Nux's card play over TaroTux's, both with TaroTux's bids | 3.3 ± 0.8 |
| Tiny 'Nux's card play over TarotClub's, both with TaroTux's bids | 8.4 ± 0.9 |
| Tiny 'Nux's bids and discard over TaroTux's, both with TaroTux's card play | 2.1 ± 0.8 |

Tiny 'Nux, a handful of fixed rules, is the strongest of the three. It bids
little and makes about four contracts in five against random players, where TaroTux bids more often: against a
random player TaroTux still earns a little more. It never breaks a rule, while the moves that TaroTux and
TarotClub get wrong are replaced by random ones, which is part of its lead. A second seed gives the same order.

TarotClub takes contracts twice as often and makes about a third of them: that is why it loses even to a player
that always passes and plays at random.

At the table, **Easy** is TarotClub, **Normal** is TaroTux and **Hard** is Tiny 'Nux. The order comes from the arena,
where computers play each other: how hard each is for a person has not been measured.

## The original's mistakes

The ports keep them. Now and then TaroTux plays a card the rules forbid, or discards a King; TarotClub fails
when the Excuse opens a trick. The engine refuses the move, plays a legal one in its place and counts it
(`public/src/core/referee.js`), as TarotClub's own server did.

## Studies

Programs looked at and not used, or looked at before porting. Harnesses are in `tools/studies/`; none of the
studied programs' files are there.

- Which computer players could be reused: [ai-survey.md](docs/ai-survey.md).
- Programs for the regional tarot games: [regional-survey.md](docs/regional-survey.md).
- Card pictures that could be used: [card-art.md](docs/card-art.md).
- [TaroTux](docs/tarotux-study.md), [MaitreTarot](docs/maitretarot-study.md),
  [the Framagit trained player](docs/framagit-study.md), [a Slovenian tarok](docs/slovenian-study.md).
- [Hex A Deck solitaires](docs/hex-a-deck-study.md), which are not about tarot.

## Licence

New code: GPL-3.0-or-later ([LICENSE](LICENSE)). The ported TaroTux files: GPL-2.0-or-later, and TarotClub's
bot: GPL-3.0-or-later, Tiny 'Nux's player: GPL-2.0-or-later, as the originals. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
