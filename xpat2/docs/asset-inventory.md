# Asset inventory (upstream 1.07)

| Path | What it is | Origin | Kept |
| --- | --- | --- | --- |
| `src/face.bm` | 12 court cards, 47×46 half images | Spider (Woods, Lemke) | yes |
| `src/rank.bm`, `src/suit.bm` | rank and suit symbols | Spider header | yes |
| `lib/default/Pictures.xpm`, `Ranks.xpm`, `Suits.xpm` | coloured courts and symbols | derived from the above (by eye) | yes |
| `lib/fallback/Pictures.xpm`, `Ranks.xpm`, `Suits.xpm` | fewer-colour versions | same | yes |
| `lib/default/Cardback0,1,5.xpm` | ornamental back marked "Ric" | unknown | no |
| `lib/default/Cardback2.xpm` | Tux on turquoise | Larry Ewing's penguin, uncredited | no |
| `lib/default/Cardback3.xpm` | geometric pattern | unknown | no |
| `lib/default/Cardback4.xpm` | scan of a hand | unknown | no |
| `lib/default/Cardback6*.xpm` | photograph of a woman's face | unknown | no |
| `lib/fallback/Cardback1.xpm` | "Ric" back | unknown | no |
| `lib/*/Background.xpm`, `makecards/Background.xpm` | X logo | X Window System mark | no |
| `src/Joker.bm` | joker, bearded figure | unknown, looks scanned | no |
| `makecards/{American,French,Louis-XV,Stein}/*.bm` | large rank and suit symbols | unknown (one variant named `cmr10`) | no (their `config.h` kept) |
| `lib/french.cards`, `lib/small.cards` | binary card data | unknown | no |
| `lib/PySol-*/Empty.*.xpm` | empty foundation marks | PySol authors, GPL-2.0+ | yes |
| `src/Xpm*/`, `src/Xpat2*.pm` | toolbar and window icons | unknown | no |
| `src/*.xpm` | Qt toolbar icons | unknown | no |
| `lib/audio/*.au`, `*.wav` | cannotsave, giveup, goodbye, success | unknown | no |
| `lib/russian/sq01.bdf` | font | public domain (stated) | yes |
| `src/logo.bm`, `pat.bm`, `rule.bm`, `r.bm`, `smallrank.bm`, `clip*.bm`, `gray1.bm`, `stipple.bm` | patterns, masks, small symbols | XPat2, no per-file notice | yes |
| `successful/*` | saved winning games | XPat2 authors | yes |
| `lib/help*`, `lib/{german,french,italian,russian}/`, `doc/xpat2.tex` | help, translations, manual | authors and translators | yes |

Upstream has 438 regular files and 4 symbolic links (`lib/de_DE`, `lib/fr_FR`,
`lib/it_IT`, one French bitmap). The filtered tree has 260 files: the links are
not reproduced, and the material marked "no" above is removed, together with
the Motif sources and `etc/xpat.log`.

PySol card images themselves are not shipped. `lib/docvt` and the Makefiles
convert a locally installed PySol cardset.

## Custom decks

`-xpmdir` selects a directory with `Cards.conf` (card size, number of backs and
jokers, placement), `Cardback<n>.xpm`, `Background.xpm`, rank, suit and court
pixmaps, or one image per card (the PySol route).
