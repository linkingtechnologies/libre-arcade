# Port map

Original: [`scopa.inf`](../reference/scopa_z6/source/scopa.inf) by Aldo Cumani.
Verification level: **1, executable oracle** (the original routines, see below).

| Original (lines) | Port | Notes |
|---|---|---|
| `VALUE`, `isgold`, `countgolds`, `sumcards`, `primeval`, `primescore` | `core/cards.js` | |
| `shuffle` (104–118) | `game.js` `shuffle` | random source injected |
| `givecd`, `deal`, `deal33` | `game.js` `startRound`, `dealHands` | |
| `next_combination`, `generate_moves`, `generate_all_moves` | `rules.js` `movesForCard`, `allMoves` | same order |
| `makemove` (272–311) | `rules.js` `applyMove` | returns a new position |
| `unmakemove` | none | not needed with immutable positions |
| `result`, `finalscore` | `rules.js` `scoreRound` | |
| `evaluate`, `getunknowncards`, `getnparity`, `changeparity`, `takesseven` | `ai.js` `evaluateMove` | |
| `choosebestmove` | `ai.js` `greedyMove` | first best wins |
| `evaltree` | `ai.js` `search`, `solveEndgame` | last best wins |
| `computermove` | `ai.js` `chooseMove` | |
| `Hand`, `Game`, `play` | `game.js` `play`, `finishRound`, `nextRound`, `createMatch` | |
| `updatedata`, `tablecardxid`, `highestprimecd`, card cycling | `ui/table.js` | |
| screens, `play`, `showmove`, summary, menu | `ui/app.js`, `index.html`, `style.css` | |
| `CardData`, `HardPic` | `tools/cards/extract.mjs` → `public/assets/milanese/` | 8 cards compared with sfrotz, 0 pixels differ |
| Help and Credits texts | `i18n.js` (English and Italian) | rewritten from the original |

## Deliberate differences

- The opponent's hand in the endgame is derived from the unseen cards, not read
  from the game state. The set is the same.
- `lasttocap` starts as the human instead of an unset address. It only matters
  in a round with no capture at all.
- The tie question after 11 ("go on?") is asked by the interface: `winner` is
  `"tie"`.
- No Quit button. The hidden key that skips the confirmations is not ported.
- The Neapolitan and Sicilian cards are cut again from the Commons photos, not
  taken from `scopa.blb`; all three backs stay distinct.
- With the Italian decks the suits and the figures take their Italian names.
- The layout stretches to the window instead of the fixed 640x480, and each move
  is also written out in words.

## Kept on purpose

The parity table that is never updated, the full penalty when no scopa is
possible, and the other behaviours in
[ORIGINAL-AI-ANALYSIS.md](../docs/ORIGINAL-AI-ANALYSIS.md).

## Oracle

`node tools/oracle/run.mjs [seeds] [rounds] [--fixture]` compiles, with Inform
6.31, the original lines cut from `scopa.inf` plus `tools/oracle/driver.inf`,
and runs them in `dfrotz`. Three patches, listed in `build.mjs`: the shuffle
reads its draws from input, the computer prints its move instead of drawing it,
and the endgame prints its score. The port and the original are compared token
by token: legal moves, every heuristic score, chosen moves, endgame score, table,
hands, piles (in order), scopas and round scores.

Half of the matches give the human seat random moves; the others give it mostly
the port's own choice for that seat. Only the computer's decisions are checked
against the original's.

`npm test` replays three seeds against digests of the original's output.

The oracle does not cover the interface.
