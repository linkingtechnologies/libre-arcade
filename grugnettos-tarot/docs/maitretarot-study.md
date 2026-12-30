# MaitreTarot: M0 report

Moved on 30 December 2026 from its own study folder, `maitretarot/`, into this one.

Date: 2026-12-30. Study only, nothing ported.

## Verdict

**Not recommended as a port.** The rules server runs and is small and clearly
licensed, but the package has no usable opponent: the computer player always
passes and plays a random card. A single player game would need a new bidding
and card playing AI, so it would be mostly built here, not ported. The server
also has bugs that change who wins.

## Source

French Tarot for four players, in C, by Guillaume Weexsteen, Yves Mettier and
Philippe Brochard (2002-2003). From
`https://download.savannah.nongnu.org/releases/maitretarot/`, version 0.1.98,
downloaded on 2026-12-30:

| File (`.tar.gz`) | Bytes | SHA-256 |
|---|---:|---|
| `libmaitretarot-0.1.98` | 210901 | `18a871ca49c6bc41500e473c47e1e4e1123a5fc26912310f938d3f5f828bad13` |
| `maitretarot-0.1.98` | 111401 | `d345484363c98b47f9f203c1b7cca71dc1832a94ffe3386b1fc286b7dd2744db` |
| `mt_dolphin_ia-0.1.98` | 111565 | `1becfb8dcadd433f1b450547f3d59b6749c3ee879320197fc76c044ac1664a32` |
| `mt_gtk_client-0.1.98` | 230338 | `26f1e70871abd5483cbcc9c167a34cb363056fd246afa57168ce2f8775c0c680` |

The signature files next to them were not checked. The sources are not in this
repository.

The library holds the protocol, `maitretarot` the server and the rules,
`mt_dolphin_ia` the computer player, `mt_gtk_client` the GTK 2 interface.

## Licence

- Each archive carries the GPL version 2 text in `COPYING`.
- The C files carry a notice with "either version 2 of the License, or (at your
  option) any later version", the computer player included. FreeBSD's ports
  label it GPL-2.0-only; the headers do not say that.
- Three files have no notice: `libmt_xmlconfig.c`, `libmt_protocol_utils.c`
  and `.h`.
- `mt_dolphin_ia/doc/regles_tarot.txt` is a third party rules text with no
  licence in it. It should not be reused.
- The only picture is an icon. The cards shown by the GTK client are loaded
  from a separate directory (`cardpics_dir`); none are in these archives.

## Abandonment

The French development list ends in April 2006. FreeBSD and Gentoo still
package 0.1.98. A web search and a GitHub search found no fork or browser port
(one GitHub repository, a distribution's packaging). The CVS history could not
be viewed.

## The computer player

`player_client.c`, 250 lines:

- `player_client_make_bid` always sets "pass" (the line that would take is
  commented out);
- `player_client_choose_card` picks a random card of the hand, and the server
  refuses it until one is legal.

So four computer players never play a hand, and against one person who takes,
the three others play at random.

## Running the original

`tools/studies/maitretarot` compiles the server's `game.c` and `rules.c` unmodified on Linux
and plays the clients in-process. GLib, libxml, sockets and threads are
replaced by stand-ins; the library, the computer player and the GTK client are
not built.

```sh
sh tools/studies/maitretarot/run.sh <dir with the extracted 0.1.98 folders>
```

Results:

- 500 hands at the first bid, 500 at the second and 200 at the third were played
  to the end.
- **The discard is not counted.** In 1,000 hands out of 1,000 where the taker
  discards, those cards count for nobody: 5.8 to 5.9 points lost on average
  with random discards, and the result of the hand changes in 66.
  `manage_chien` marks them as still in the dog, `compute_scores` only counts
  cards marked as won.
- **A lone King is not forced.** `rule_check` looks for the led suit in 13 of
  its 14 ranks. Of 7,595,348 card checks against rules written separately,
  23,394 illegal cards were accepted, all for this reason; no legal card was
  refused and the trick winner always matched.
- **The shuffle is weak.** It swaps 10 to 109 pairs of a sorted deck: on
  average 22.4 of 78 cards stay in place (a fair shuffle: about 1).
- 1,000 deals with four computer players: 1,000 passed out.

Found by reading, not run:

- no "petit au bout" (commented out as a bug), no handful, no slam;
- four players only;
- trumps can never be discarded, even when nothing else is possible.

## A matching deck

Wikimedia Commons, `Category:Tarot nouveau - Grimaud - 1898`: 78 cards and a
back, about 1500x2640. The files checked are marked public domain and credit
BnF Gallica.

Checked later that day: 79 JPEG files, 39 MB, about 1500x2700. The BnF's
[reproduction page](https://www.bnf.fr/fr/reproduction-des-documents) says that non-commercial reuse is free with
the source named, and that commercial reuse needs its authorisation and a fee, public-domain documents included.
Gallica's own conditions page refused the request and was not read. A GPL game may be sold by anyone, so this is a
restriction to weigh before shipping these scans.

## Choices

1. **Stop**, and keep this report.
2. **Build a tarot game here**, with MaitreTarot's rules as a reference and a new
   AI. It would not be a port.
3. **Look for another original with an opponent.** Done: TaroTux has one and
   includes its sources. See [tarotux-study.md](tarotux-study.md).
