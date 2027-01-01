# Port map

Source: `reference/SourGumdropK-2.10/SourGumdropK.pyw`. Verification level 1: the original runs as the oracle.

## Translated by `tools/transpile.py` into `public/src/original.js`

Every class and function of the original keeps its name: `SGP` (the puzzles), `SGG`, `SGHint`, `BOT`, `SGBGCell`, `SGSCell`,
`SGCell`, `SGSudoku` (model, solver and hints), `SGWidgetData`, `SGMYCELLWIDGETS`, `SGMYGRIDWIDGETS`, `SGWG`,
`SGHandleStatus`, `Option`, `Options`, `SGWidget` (the window), `SelectPuzzle`, `ShowDifficulty`, `SGIO` (files), `MockPuzzle`,
`EnterPuzzle`, `set_puzzle_set`, `fetch_selected_puzzle`, `make_indexes`, `will_i_fit`, `init_SGWG`.

`ConfigureSG`, the appearance settings, is not translated.

## Replaced in `public/src/program.js`

| Original | Port |
|---|---|
| `get_app_dir`, `load_preferences` | nothing: no home folder |
| `dmblbit`, `where_am_i` | a screen large enough for any puzzle |
| `flash` | the page runs the colours along the toolbar |
| `Options.__init__` | the menu without "Configure", "Uninstall", "Quit" |
| `ido_select_puzzle`, `ido_get_puzzle_from_widget`, `ido_get_puzzle_from_file` | the same steps, run when the window closes or the file arrives, instead of waiting |
| `do_write_puzzle_to_file` | the same XML, offered as a download |
| `__main__` | the same steps |

## Differences

- Sets are walked in ascending order; in the original the order is that of Python's hash table. Where the order decides
  between equal choices, the original may choose differently from run to run; the comparison fixes it on both sides.
- Random numbers come from a seeded generator on both sides of the comparison.
- The sizes the program asks of the screen are those measured in the original window (cells of 47 by 46 pixels).
- Errors: as in Tk, a handler that fails stops and the program goes on. `exit(1)` closes the original; the page says so and
  starts again.

## What is compared

`node tools/compare.mjs` plays 160 scripts (free play, hints until solved, menus, dialogs and files) on both programs. After
every action the two must agree on every widget and option, the menus and their entries, the lists and text boxes, the values
of all the cells, the number of operations in the history, the messages shown and the text saved. `npm test` replays the same
scripts against the recorded hashes of the original's screens.

Not compared: the drawing itself, except by eye on a few pictures of the original window (start, and after some moves);
timing; the Italian texts; the page's own additions (keyboard, touch, layout).
