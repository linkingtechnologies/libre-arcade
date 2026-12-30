# Old programs for the regional tarot games

Survey of 30 December 2026, in two passes. The first read pagat.com's software lists, web search, GitHub and
SourceForge. The second read GitLab sites, the Internet Archive, the archived pages of one author, and searched
again in several languages. Pages, file lists and a few source files were read online; no program or archive was
downloaded or run. The question was whether an abandoned program with its sources and a computer player exists
for a regional game, as TaroTux does for French tarot.

## Answer

Only one candidate meets the whole test, a small Slovenian course project of 2014. Two others come close and
fail on the licence or the sources.

| Program | Game | What is missing |
|---|---|---|
| [jureslak/tarok](https://github.com/jureslak/tarok) | Slovenian tarok | nothing: the one candidate |
| [Timanx/TarokyAI](https://github.com/Timanx/TarokyAI) | Czech taroky | a licence |
| Card games by Athanasios Tsakonas | Sicilian, Lombard and Swiss tarot | sources and a licence |

**jureslak/tarok:** one person against three computer players, Python, MIT, last push May 2014, about 49 KB of
code, comments in Slovenian. `igralec.py` bids, discards and plays by rules. Read from its bidding method: it
never passes. Measured the same day ([slovenian-study.md](slovenian-study.md)): **left out**.

**Timanx/TarokyAI:** a Java console game of 2016 with computer players, the subject of a
[write-up at Masaryk University](https://nlp.fi.muni.cz/aiproject/ui/hanzl_martin2016/taroky_dokumentace.pdf),
which says some rules are still missing. The repository has the sources and no licence file, and the files read
have no notice. (An MIT link found inside the PDF belongs to an embedded font.)

**Athanasios (Thanos) Tsakonas:** Windows freeware, seen in the Internet Archive's copies of
`thanoscardgames.jimdo.com` (2009-2010): *Tarocchi Siciliani* 1.0.0 (the variant of Barcellona Pozzo di Gotto),
*Tarocchi Lombardi* 1.0.0 (two games of Lombardy and Piedmont, three players) and *Troggu* 1.4.0 (the tarot of
the Valais, three players). The pages read offer no sources. The author is quoted as calling the games
"completely freeware", which gives no right to change or port them. An
[Italian page](https://giocotarocchisiciliani.jimdofree.com/giocare/software-free/) still links the Sicilian one on a
file host. No newer version turned up in a search. The author's site is still online at
[thanoscardgames.jimdofree.com](https://thanoscardgames.jimdofree.com/).

## By game

| Game | With computer player and sources | Licence, state | Without sources |
|---|---|---|---|
| Slovenian tarok (54) | jureslak/tarok; [mytja/Tarok](https://github.com/mytja/Tarok) with the StockŠkis engine | MIT, 2014; AGPL-3.0 and GPL-3.0+, 2025 | [Tarok for DOS](https://archive.org/details/TAROK-dos) (1991), [Tarok for Windows](https://archive.org/details/tarok10) (1995), briskula.si |
| Königrufen and other Austrian tarock | [smatkovi/harbour-tarock](https://github.com/smatkovi/harbour-tarock); [LaJuMiRa/tarok-cardgame](https://github.com/LaJuMiRa/tarok-cardgame) (Zwanzigerrufen); [abartnof/strohmandeln](https://github.com/abartnof/strohmandeln) (two players) | GPL-3.0+, GPL-3.0, MIT; all of 2026 | [Königs Rufen 2000](https://archive.org/details/tarock-konigs-rufen-ed.-2000) (commercial CD), tarockapp.at, KubiTarock, tarock.at |
| Hungarian tarokk (42) | [palbert75/hungarian_tarock](https://github.com/palbert75/hungarian_tarock); [mitznsimz-tarokk](https://github.com/mitznsimz-cpu/mitznsimz-tarokk) | MIT, current | one Android app, Board Game Arena |
| Bolognese tarocchino (62) | [legacy-craft/carte-lunghe](https://github.com/legacy-craft/carte-lunghe), Android | GPL-3.0 stated in the README only, 2026 | none found |
| Florentine minchiate (97) | [ssilenuss/Minchiate](https://github.com/ssilenuss/Minchiate), in development (computer player not checked) | MIT, 2025 | none found |
| Sicilian tarocchi (63) | none found | | Tsakonas's freeware |
| Lombard and Piedmontese tarocchi (78) | none found | | Tsakonas's freeware; a current Scarto app for Android and Windows |
| Czech taroky | Timanx/TarokyAI; [coder0987/Taroky](https://github.com/coder0987/Taroky) | no licence | Taroky 2.09 (2005, 30-day trial), taroky.net (online) |
| Swiss Troccas and Troggu | [elFleppo/Troccas](https://github.com/elFleppo/Troccas), a student's learning agents | Unlicense, 2026 | Tsakonas's *Troggu* |
| Cego (54) | none found | | cego-online.de (Universität Furtwangen) |
| Danish grosstarok (78) | none found | | Board Game Arena |

Entries dated 2025 or 2026 are other people's current work, not abandoned programs. Some are listed from search
results and repository descriptions only.

## Looked at and set aside

- [SourceForge "tarokk"](https://sourceforge.net/projects/tarokk/) (Hungarian, C, GPL-2.0, 2008-2013): an
  unfinished client and server. The server's `game.c` only deals; the computer player was "planned".
- [semanticweights/tarok](https://github.com/semanticweights/tarok) (MIT, 2020): Slovenian rules as an
  environment for OpenSpiel, since merged into OpenSpiel (Apache-2.0). No trained player; OpenSpiel's general
  search methods could play it.
- [play-tarot/deep-tarot](https://framagit.org/play-tarot/deep-tarot) (French, 2019): no files visible.
- Without a licence: `janmerhar/tarock`, `zellerede/tarokk`, `manmat/tarokk`, `wachag/tarokk`, `kjozsa/tarokk`,
  `juditaczel/TarokkGame`, `tortelio/Tarokk.jl`, `marccathomen/troccas`, `corann/Koenigrufen-Rust`.
- `erkin/tapp-tarock` (MPL-2.0, 2021): a few kilobytes, no player seen.
- `pmyteh/minchiate` (MIT, 2017): a calendar file and a script, not a game.
- `solitarioita` on SourceForge: a solitaire with the Piedmontese deck.
- The Vassal and VirtualTabletop modules are tables for people.
- The program of Luštrek, Gams and Bratko's 2003 paper on tarok: no public copy found.

## Limits

- Codeberg turned the repository search away (too many requests); only a web search limited to it was run.
  GNOME's GitLab stopped answering partway.
- GNU Savannah answered with a page for scrapers, FreshPorts and ibiblio's card-game folder could not be read,
  and Repology did not answer.
- The Google Code archive and BerliOS were reached only through web search, which showed nothing.
- The card pictures of these games were not looked for. Projects were judged from their file lists, README and,
  for a few, parts of the code.
