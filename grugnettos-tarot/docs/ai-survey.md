# Which other computer players could we reuse?

Survey of 30 December 2026. Read on the web only: nothing was downloaded, built or run, except MaitreTarot,
which had been studied before, and later the two projects noted below. "Reusable" means a licence that fits a GPL-3 game and a player that does more
than move at random. It says nothing about strength, which only the arena can measure.

## The list that was checked

| Project | Licence | State | Computer player | Reusable |
|---|---|---|---|---|
| MaitreTarot, with `mt_dolphin_ia` (its computer player, not a second project) | GPL-2.0+ | nothing since 2006 | always passes, plays a random card ([report](maitretarot-study.md)) | no |
| TarotClub | GPL-3.0+ (`bot.js`, `main.js` headers) | site domain for sale, official repository gone | hand-written bidding, discard, attack and defence, in JavaScript | **yes** |
| [play-tarot/tarot](https://framagit.org/play-tarot/tarot) | GPL-3.0 (no "or later" in the headers) | last commit 29 February 2024 | a small trained network, weights in the sources | **yes** |
| [Tiny 'Nux Tarot](https://github.com/crowdagger/tnt) | GPL-2.0+ (`IAPlayer.vala` header) | last commit 20 August 2012 | simple hand-written bidding, discard and card play, in Vala | **yes** |
| [BzTarot](https://www.beuselinck.fr/article3.html) | "GPL", no version stated | 1.02 of November 2004; its author moved to WebTarot | hand-written bidding, discard and card play with signals, in Pascal | **left out** |
| [Sophie-Williams/TarotBot](https://github.com/Sophie-Williams/TarotBot) | none | last push 2016 | C++ heuristics for card play, no bidding method seen | no |
| [GautierDulac/RL-tarot](https://github.com/GautierDulac/RL-tarot) | none | last push 2020 | reinforcement learning on a copy of RLCard, 35 MB of weights | no |
| [AdrienPensart/rtarot](https://github.com/AdrienPensart/rtarot) | none | active, commit of 18 December 2026 | rules of thumb in `core/src/bot.rs`, added October 2026 | no |

Without a licence the code cannot be copied unless its author grants one.

## TarotClub

- The only copy found is [Baggel/tarotclub](https://github.com/Baggel/tarotclub), not the author's account; its
  last commit is of 4 August 2021. `github.com/tarotclub/tarotclub` answers 404 and `tarotclub.fr` offers the
  domain for sale. An earlier note here said the game had been revived; nothing found today supports that.
- `assets/ai/tarotlib/bot.js` and `game.js` hold the player; `main.js` calls it "beginner's level". It never
  declares a handful or a slam.
- Read before running: in the attack's lead, the suit is chosen with the player's number where the suit's was
  meant. That line is never reached: see [SOFTWARE_ARCHAEOLOGY.md](../SOFTWARE_ARCHAEOLOGY.md).
- **Ported the same day**, for the arena. It is much weaker than TaroTux (figures in the [README](../README.md)),
  mostly because it bids too much.
- Being JavaScript already, the original can run in Node and act as its own reference.
- The 2005 release on SourceForge says it has no artificial intelligence: the player above is later.
- [nnayo/tarotclub_ai](https://github.com/nnayo/tarotclub_ai) (GPL-3.0, Python, 2015) calls itself "very stupid"
  and is: no.

## play-tarot/tarot

- "The Amazing Rules Of TAROT", by Vivien Kraus, in C, 2019-2024. An earlier note here listed it among the
  random players: that was wrong. It has a random player, a wrapper that adds noise to another one, and a
  perceptron with two hidden layers of 16, which the solo game uses.
- About 1,300 weights are in `perceptron_private_static_weights.h`; their commits ("Re-learn", "Learn faster")
  run into January 2020.
- It was run and measured ([study](framagit-study.md)): card play weaker than TaroTux and TarotClub, no
  usable bidding. Not worth porting as an opponent.
- Under GPL-3.0 only, the game that includes it would be distributed as GPL-3.0.
- The project is quieter than TarotClub for less long: check before calling it abandoned.

## Two programs the first pass missed

Added on 30 December 2026, from a list brought by the owner. Read online at first; BzTarot's sources were
downloaded and read later that day.

**Tiny 'Nux Tarot**, by Élisabeth Henry (`lady-segfault/tnt` now redirects to `crowdagger/tnt`):

- `src/IAPlayer.vala`, about 450 lines, holds the player. It bids by thresholds on oudlers, trumps and card
  points, discards to empty a short suit, and follows a few rules of thumb in the play.
- **Ported the same day**: the hard level of the table. Simple as it reads, it beats TaroTux and TarotClub (figures in the
  [README](../README.md)).
- The README says that handfuls, misère and petit au bout are missing.
- `crowdagger/tinytarot` (Clojure, 2013), listed below, is a later start by the same author.
- The card pictures come from the cardpics project: their licence was not checked.

**BzTarot**, by Beuz (Vincent Beuselinck). Sources downloaded and read on 30 December 2026 (owner's approval),
nothing run: `bztarot-1.02.tar.bz2` from `vbeuselinck.free.fr/linux/`, 2,883,051 bytes,
SHA-256 `6d330347c1db163ec8fe20913873fec2309cf45d72df669af62aeae1c428590c`.

- **Licence:** the archive has no licence file and no notice in any source; the About box says only
  "Copyright V. BEUSELINCK". The author's page says "Ce logiciel est sous licence GPL (General Public Licence)",
  with no version number, and links to a page that reproduces a French text of version 2. Section 9 of the GPL lets
  the recipient choose any version when none is stated; reading the link as naming version 2 alone would bar it
  from this GPL-3 game. The same page says the licence shipped with versions up to 1.00 no longer holds.
- **Player:** `strateg.pas`, about 1,900 non-blank lines of Pascal (Kylix). Bidding by points on its own cards,
  a discard that builds voids and singletons, and card play with signals between defenders and a hunt for the
  petit. By far the richest player found.
- **It sees a little more than it should:** in garde sans and garde contre the defence counts the suits of the
  hidden dog when it chooses what to lead (`coulcompte(.,1,1)`); one routine also reads who holds the petit from
  the holder's private flags, once the petit has been signalled.
- **Faults seen by reading:** when piling points on a partner, it proposes the King's number for a Queen, Knight or
  Jack it holds (`def_rep_defausse`), so another card is played; some arrays are read out of bounds. A port would
  have to reproduce or fix them.
- **Checking a port** would be possible by compiling `strateg.pas` with a stand-in for its window unit. It needs
  Free Pascal, not installed here.
- [WebTarot](https://www.webtarot.fr/), the author's successor, is alive (news of December 2026, version 1.38 of
  November 2022): a Windows shareware with computer players and no sources. The pages read do not name BzTarot.
  Whether that rules it out, as it would for adopting a game, is the owner's decision.

Also seen in a search and not checked: "Le Tarot", by François Uhrich, with a Java version by Pascal Wassong.

## Two more, from a later list

Read online on 30 December 2026. The other names on that list were already covered here; "The Amazing Rules of
Tarot" (`play-tarot.frama.io`) is the web page of play-tarot/tarot.

- [mmai/webtarot](https://github.com/mmai/webtarot) (Rust, last push May 2026): has a rule-based computer player
  in `webtarot_bot`, which bids, discards and plays. It is not the WebTarot of BzTarot's author. No licence file;
  only the `tarotgame` crate declares MIT, the bot declares nothing. Active work, so not an abandoned program: no.
- [Tarot 2.1 for the Atari ST](https://atariuptodate.de/en/12784/tarot), by Jean-Michel Kerdal, 1987: listed as
  freeware, against two computer players, no sources mentioned. The page does not say which tarot it is: no.

## Outside the list

- [brontavel/tarot-bot](https://github.com/brontavel/tarot-bot) (Rust, MIT, September 2026): trained networks for
  discard and play, no bidding. Its own figures: the taker wins 29% of deals against a random defence, with the
  taker imposed on every hand. Weak.
- Web and desktop games of 2025-2026 with computer players, seen only as file lists and READMEs:
  [Davy45270/tarot](https://github.com/Davy45270/tarot) (MIT, heuristics and tree search),
  [Rosca75/tarot](https://github.com/Rosca75/tarot) (Apache-2.0, Go, four levels),
  [marcboscher/tarot-coach](https://github.com/marcboscher/tarot-coach) (MIT),
  [VBlackJack/coach-tarot](https://github.com/VBlackJack/coach-tarot) (Apache-2.0),
  [jnghf/Tarot_Go_Server](https://github.com/jnghf/Tarot_Go_Server) (MIT, "rudimentary" by its own README).
  Their licences allow reuse, but they are other people's current work, not abandoned programs.
- No computer player: `crowdagger/tinytarot`, `jrp55/tarot` (cards and rules only), Tarot M+ on SourceForge
  (network game for people).

## Suggested order

1. TarotClub: little work, a second style of play for the table and the arena. Done.
2. play-tarot/tarot: studied and left out, it plays worse than the two we have.
3. Tiny 'Nux Tarot: done, and the strongest so far. BzTarot: read and **left out** (owner's decision, 30 December 2026): a large port, with its licence version open.
4. Nothing else from the list unless an author adds a licence.
