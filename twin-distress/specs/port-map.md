# Port map

Original: `reference/twind-1.1.0/twind.c`.

**Verification level 1 (executable oracle)** for the rules: the original loop, compiled with stand-ins for SDL, gives the same board,
score, time, bonus and sounds as `engine.js` after every command. Menus, bonus count, high scores and input are level 3 (read and
transcribed), with the screens listed below also compared as pictures.

| Original | Port |
|---|---|
| `rnd`, `create_random_grid`, `randomize_blocks` | `engine.js`: `rnd`, `createRandomGrid`, `randomizeBlocks` |
| `play_game`, `play_level` (one iteration) | `Game.beginFrame`, `Game.endFrame`, `startLevel`, `finishLevel` |
| `get_input_for_level` | `Game.click`, `Game.togglePause`; keys in `main.js` `playKey` |
| `change_grid`, `legal_move`, `setup_array`, `add_path_to_list` | `changeGrid`, `legalMove`, `searchOrder`, `addPath` |
| `show_path`, `create_path`, `erase_path` | `duePath`, `finishPath`, `erasePath` |
| `eliminate_blocks`, `unhighlight_block`, `keep_track_of_removed_blocks` | `eliminateBlocks`, `unhighlight`, `keepTrack` |
| `wrong_move_penalty`, `put_block_back_on_screen` | `wrongMovePenalty` |
| `add_gravity_effect`, `add_gravity_effect_for_blocks_put_back` | `addGravity`, `addGravityForPutBack` |
| `update_score_and_bonus` | `updateScoreAndBonus` |
| `apply_bonus_score` | `engine.js` `finishLevel` (totals), `main.js` `runBonus` (the count on screen) |
| `update_timer` | `main.js` `drawTimer` |
| `initialize_and_load` (fonts), `print_word`, `blit`, `change_corner_style` | `render.js` |
| `draw_grid_on_screen`, `draw_blocks`, `update_highlighted_block` | `main.js` `drawHud`, `drawBoard` |
| `display_menu`, `change_option` | `main.js` `menuItems`, `drawMenu` |
| `exit_game`, `game_over` | `main.js` `ask`, `answer`, `drawOver` |
| `update_highscores`, `print_time` | `scores.js` |
| `display_high_scores`, `display_help` | dialogs in `index.html` |
| `read_options_file`, `write_options_file` | `localStorage` |
| the words passed to `print_word` | `i18n.js` (the English ones are the original ones; Italian is new) |
| `fade_screen` | a short fade in from black |

## State comparison

`node tools/compare.mjs 30`, 2026-12-29: 360 games over the six skill levels with and without gravity, 220,984 commands, 218,367
states compared, 616 levels finished, 66 games lost, 8,132 penalties, 514 shuffles, 26,707 paths. **No differences.** 13 games were
cut short where the original reads outside its board (Hard 5, Very Hard 3, Insane 5, all without gravity).

The stand-in replaces `rand()` with the generator the port uses, so the comparison is about the rules, not about reproducing the
random numbers of a particular C library.

## Picture comparison

`node tools/pixels.mjs`, 800x600, English, 2026-12-29. The framebuffer drops the alpha channel, as `SDL_DisplayFormat` does; this is our
reading of SDL 1.2, not a run of SDL itself.

| Screen | Different pixels | Why |
|---|---|---|
| New game menu, Normal board, Insane board with gravity, pause, exit question, game over | 0 | |
| Main menu | 919 | "Libre Arcade" in place of "Exit" |
| Options menu | 13,146 | different list of options |
| Board after a pair, board with a selected block | 28 | the time bar is one pixel ahead |

Not compared: path pictures while they are on screen, the bonus count, help, high scores, the other block sets and rounded corners.

## Deliberate differences

See the list in `README.md`. In code: `erasePath` skips entries outside the board instead of reading `grid[-1]`, and the Easy level
has three turns however it was chosen.
