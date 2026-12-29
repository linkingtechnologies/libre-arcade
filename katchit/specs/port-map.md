# Port map

| Original (`reference/katchit-0.2/katchit/`) | Port |
|---|---|
| `resources.h` `RAND_A_B` | `rules.js` `Session.rand` (same single precision product) |
| `resources.h` constants, `game.h` constants | `rules.js`, top |
| `Game::Game`, `Game::generateGame` | `newLevel`, `generate` |
| `Game::isOccupied`, `isNearPlayer` | `isOccupied`, inline in `enemyTurn` |
| `Game::makeListOfPossibleMoves` | `possibleMoves` |
| `Game::playerMove`, `targetMove`, `toggleTargetSprite` | `playerMove`, `targetMove`, `press('target')` |
| `Game::doAction`, `setActionMode` | `doAction`, `press('action')` |
| `Game::enemyTurn`, `jumpOnBomb` | `enemyTurn`, `closestToPlayer` |
| `Game::detectCollisionPlayerMove`, `detectCollisionEnemyMove`, `gameOver` | `collectAfterPlayer`, end of `press` |
| `Katchit::keyPressEvent`, `checkGameState`, `startNewGame`, `newGame` | `press`, `finish`, `startOver`, `newLevel` |
| `Katchit` menus | Options dialog in `app.js` |
| `Board::setGame`, `setBackgroundImage`, `allSpriteMove`, `animateSprites` | `app.js` `draw`, `animate` |
| `Board::scrollView`, `smoothScroll` | `view.js` `offsetFor`, `scrollStep` |
| `KAudio` `lost.wav` | `sound.js` (new) |

## Verification

**Level 1, executable oracle**, for the rules and the turn order. `tools/oracle/build.sh` compiles the
original `game.cpp`, `spritebase.cpp` and `katchit.cpp` against `tools/oracle/stubs/kstubs.h`. The copies it
compiles get syntax changes only, for GNU extensions that current compilers reject (listed in the script).
`rand()` is replaced by a generator that both sides share. The state after every key is compared.

**Level 3, source reading**, for drawing, scrolling, animation and the screen layout.

## Quirks kept

1. Nothing checks that the penguin can be reached.
2. An adjacent enemy jumps onto the player, whatever lies on the diagonal. A blue one only if it moves.
3. When an enemy dies on a mine, the next one in the list misses its turn.
4. A diagonal move into the edge of the board slides along it.
5. No key passes the turn, so a walled in player can do nothing more. The page says so; the rules are unchanged.
6. Changing an option, other than animation, starts the current level again.

One thing is not reproduced: `RAND_A_B` can, about once in thirty million draws, return one more than its
range because of single precision rounding. The shared generator stays below that value.
