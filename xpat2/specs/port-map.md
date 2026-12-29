# Port map

Source: `reference/xpat2-1.07-filtered/src/`. Target: `public/src/engine/`.

## Functions

| Original | Port |
| --- | --- |
| `util.c` `sprand`, `prand` | `rng.js` `creaGeneratore` |
| `moves.c` `myrand` | `rng.js` `sotto` |
| `xpat.h`, `xpatgame.h` constants and move words | `costanti.js` |
| `rules.c` `new_rules` | `partita.js` `preparaRegole` |
| `moves.c` `shuffle`, `newgame` | `partita.js` `mescola`, constructor |
| `rules.c` `gen_newgame`, `distribute`, `MO_newgame` | `distribuisci`, `ripartisci`, `distribuisciInSequenza` |
| `rules.c` `in_relaxed_sequence`, `in_strong_sequence` | `inSequenzaLarga`, `inSequenzaStretta` |
| `rules.c` `slotsequence`, `relaxedslotsequence`, `maxsequence` | `sequenza`, `sequenzaMassima` |
| `rules.c` `complete_suit`, `stackable` | `semeCompleto`, `portabileInBase` |
| `rules.c` `default_movevalid`, `move_valid` | `mossaValidaStandard`, `mossaValida` |
| `rules.c` `std_good_hint` | `suggerimenti.js` `suggerimentoStandard` |
| `hints.c` `collect_hints` | `suggerimenti.js` `suggerimenti` |
| `moves.c` `do_move` | `sposta` |
| `moves.c` `RotateUp`, `RotateDown`, `SlotShuffle` | `ruota`, `rimescolaColonne` |
| `moves.c` `store_move`, `undo_move`, `redo_move`, `jumpto_movenr` | `registra`, `annulla`, `ripeti`, `vaiA` |
| `moves.c` `give_new_cards`, `undo_give_cards`, `check_new_cards` | `carteNuove`, `ritira`, `possoDistribuire` |
| `moves.c` `check_win_game` | `controllaVittoria` |
| `moves.c` `move_to_stack`, `all_to_stack`, `generic_automove` | `portaInBase`, `portaTuttoInBase`, `mossaAutomatica` |
| `commands.c` deal, restart, bookmark, all moves | `distribuisciCarte`, `ricomincia`, `mettiSegnalibro`, `tornaAlSegnalibro`, `muoviDaSolo` |
| `loadsave.c` | `salva`, `carica` |
| `r_*.c` (16 files) | `varianti.js` |

## Differences on purpose

| Difference | Reason |
| --- | --- |
| Undo and redo update the reshuffle count | defect fix (`SlotShuffle` callers) |
| Calculation rejects a fourteenth card on a foundation | defect fix (read past `order[4][13]`) |
| Adjusted rules that need more cards than the pack are refused | the original reads past its arrays |
| `muoviDaSolo` stops after a limit (500 moves) | the original loop has none |
| Saved games are JSON | the binary format is not needed |
| No score log, no messages, no window state | interface, left to stage 2 |

Kept as in the original: the Spider hint bonus that never applies, the value
read at card index -1, the deal numbering.

## Verification level: executable oracle

`tools/oracolo.c` links the original engine, with the two defect fixes above and
the save buffer fix applied to a temporary copy. It plays random actions and
prints after each one: a hash of the whole state, a hash of all legal moves, the
score and the ordered hints. `tools/traccia.mjs` replays the actions on the port
and compares every line.

| Run | Games | Actions compared | Differences |
| --- | --- | --- | --- |
| Full (2026-12-29): 16 games and 17 adjusted rule sets, 20 deals each | 660 | 198,660 | 0 |
| Recorded in `test/fixtures/`, one deal each | 33 | about 5,000 | 0 |

A deliberately broken move rule and a shortened hint list are both reported by
the comparison.

Limits:

- Saved games use a new format, so loading is not compared with the original.
- Mouse handling (selection, dragging) belongs to the interface and is not ported.
- The fixed defects cannot be compared with the unfixed program.
- Actions are random: winning positions occur, but no game is played with skill.

## Interface

The interface (`public/src/ui/`) is new work, not a port: XPat2's X11 code was
not translated. It calls the engine functions listed above.

| Original | Browser |
| --- | --- |
| Left click: move the card to the best place | Tap the selected card again, right click, or the "one tap" setting |
| Middle button: choose source, then destination | Tap the card, then the destination; or drag |
| Deal by clicking the face-down stock | The same, or the Deal button |
| Key bindings `u r d n o ?` | The same keys, plus `b` to restart and `h` for a hint |
| Rule switching and custom rules from menus | Games list and Settings |
| Four rows of Blue Moon | Drawn as columns on a narrow upright screen |

Not carried over: score log, sounds, card animations, the choice of card backs,
and window layout commands.

Checked in Chromium only (desktop, and emulated 375x812 and 812x375). Not tried
on real phones, Firefox or Safari.
