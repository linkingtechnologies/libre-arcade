# Senken: port map

Original: `reference/senken-0.3.0/`. Port: `public/src/rules/` and
`public/src/view/`.
Verification level: **1, executable oracle**, for the rules, the drawing of the
map, the building tools, the passing of days under them, the reports, the loans, the
tax rates and the window about a square.

## Verification

`tools/oracle/run.sh` builds the unchanged `lib/` and `server/` with a small
harness that fixes the random seed and replaces the socket and the clock.
`tools/compare.mjs` plays the same scripts with the port and compares every byte
the two say. The last run, on 2026-12-31 (gcc 12.2, glibc 2.36, x86-64):

| Script | What it does | Seed 1 | Seed 2 |
|---|---|---|---|
| `bigcity`, `easy`, `growcity`, `iowa`, `justplay`, `makemoney` | the scenario left alone for 728 days, a full dump every 91 | identical | identical |
| `orders` (`easy`) | 355 orders, then two years | identical | identical |
| `commands` (`growcity`) | the other commands: loans, taxes, square reports, buying and selling land, raising it, demolishing, refusals | identical | identical |

A full dump is the board (object, height, owner and occupancy of every square),
the statistics, the accounts, the population by age and the happiness report.

`npm test` checks the port against the SHA-256 of the original's transcripts
(`test/fixtures/oracle.json`), so it needs no compiler. To rebuild them, on Linux:

```sh
sh tools/oracle/run.sh reference/senken-0.3.0 /tmp/senken
node tools/record.mjs /tmp/senken/out
node tools/compare.mjs /tmp/senken/out
```

The oracle is the original **with its memory filled with zeros**. Left as it is,
the original reads memory it never wrote and two runs with one seed can differ
(see `docs/m0-report.md`).

### Not compared

- Games longer than two years (ten for most scenarios, thirty-five for `justplay`).
- Seeds other than 1 and 2.
- `listgames` (the original lists in the order of the file system) and a second
  player.
- The speeds in real time: the port has no clock of its own.

## The drawing

`tools/oracle/draw.sh` builds the unchanged server together with the unchanged
drawing code of the client (`screen.c`, `sdlwin.c`, `sdl.c`,
`SDL_rotozoom.c`) into a program that paints into memory with SDL 1.2.
`sdlwin.c` gets one correction first, `tools/oracle/long-buildings.patch` (see
below); `ORIGINAL=1` builds without it. `tools/views.mjs` has the port draw the
same views and compares every pixel. The last run, on 2026-12-31 (SDL 1.2.15,
SDL_image 1.2.12, Debian 12):

| Views | What they show | Result |
|---|---|---|
| 182 of the six scenarios | four directions, five sizes, the edges of the maps, several window sizes, two towns after some months, and the map as the client rebuilds it on joining | identical |
| 160 of a map made for the test | every object, roads meeting in every way, every kind of ground on every kind of slope; four directions, five sizes | identical |
| 62,714 points of those | which square is under a point | the same square wherever the port names one |

All 119 pictures are drawn in at least one view. The correction changes 23 of the
views of the scenarios (all of `bigcity`, the only town seen with long buildings)
and 82 of the made map; the other 237 are the same as the unmodified original
draws. `npm test` checks the port
against the SHA-256 of the original's pictures (`test/fixtures/pictures.json`).
To rebuild them, on Linux with the development files of SDL 1.2, SDL_image 1.2 and
GTK 2:

```sh
sh tools/oracle/draw.sh reference/senken-0.3.0 /tmp/senken
for s in bigcity easy growcity iowa justplay makemoney gallery; do
  node tools/views.mjs script $s | (cd /tmp/senken/run && ../draw 1 ../$s.out > ../$s.log)
done
(cd /tmp/senken && sha256sum *.ppm > sha256.txt)
node tools/views.mjs record /tmp/senken
```

What SDL does, found by the comparison: it blends as
`d + (((s - d) * a + 255) >> 8)`, for opaque pixels too, so that white over black
is exact and black over white gives 1; pictures with a palette or a transparent
colour are copied instead.

### Not compared

- Timing and the window itself: the pictures are painted into memory, not on a
  screen.
- The other views (owners, police, hospital, fire) and the hidden buildings
  mode. None is ported yet.
- Movement, zooming and turning by hand: the page's controls are its own.

### Where the drawing differs

| Case | Original | Port |
|---|---|---|
| a building larger than one square, when the board is loaded on joining a game | not drawn: a black hole, or four overlapping copies when seen from one direction (run). `parse_data` sets every square of the block as if it began a building | drawn, as the original draws it when it is built during play |
| windows taller than 1000 pixels | arrays of 1000 rows: patterns stop, memory is overwritten (by reading) | no limit |
| a building of one square by two (flats, swimming pool) | drawn half a square off, and from a quarter turn across the wrong ground: black diamonds beside it (run) | drawn on its own ground, its one picture mirrored in the two quarter turns, and picked there |

Kept as the original has it, though it looks wrong: a road or other ground with no
picture for a slope is left black.

## The building tools

The same program also links the unchanged `callbacks.c` and `client.c`, so it can
be given a tool, button presses, movements and releases, and days to pass. The
client's commands go to the server built into it. `tools/actions.mjs` holds sixteen
sessions and plays each with the port and, as a script, with the original: all 31
tools of the menu, one session for each scenario, three in which time passes
(Grow city left to grow and then built on, a town built from nothing in Iowa, Big
city running into debt), a deadline that passes, a goal that is met, and three with
loans and tax rates, and two that borrow in order to build. The goal that is met
uses `tools/scenarios/won.game`, a scenario of ours: Iowa asking for no food.

| Compared | Number | Last run, 2027-01-01 |
|---|---|---|
| pictures: the marked area, red where it cannot be done, land prices, the map afterwards and as the town grows | 374 | identical |
| for each session, the commands sent, the money and the cost shown | 16 | identical |
| for each session, the board (object, height, owner, occupancy of every square) | 14 | identical |
| for each session, the reports with the loans and the tax rates, taken at its start and as it goes | 16 | identical |
| the end-of-game messages and the day each comes | 2 | identical |
| for each session that asks, the window about two squares of every kind on its map | 12 | identical |

`npm test` checks the port against the SHA-256 of what the original wrote
(`test/fixtures/tools.json`). To rebuild it, after `draw.sh` as above:

```sh
for g in growcity justplay justplay-built justplay-university iowa easy bigcity makemoney growcity-years iowa-town bigcity-years easy-deadline won growcity-loans makemoney-loans growcity-taxes; do
  node tools/actions.mjs script $g | (cd /tmp/senken/run && ../draw 1 ../$g.out > ../$g.log)
done
(cd /tmp/senken && sha256sum *-*.ppm *.state *.board *.report *.alerts *.spots > actions.sha256)
node tools/actions.mjs record /tmp/senken
```

The oracle here has the correction for long buildings, and is built with
`-ftrivial-auto-var-init=zero`: a flattening shows a cost the original never
sets.

Kept as the original has it:

- Letting go of *Flatten* takes one row and one column more than was marked.
- A road dragged towards smaller y leaves out its last square.
- While flattening is being dragged, the price of a square under the tool is
  whatever was not set; here zero.
- Raising and lowering always mark the square under the pointer.
- A stroke that cannot be paid turns red and orders nothing.

Not compared:

- The menus, the status bar and the mouse buttons of GTK. The page has its own:
  the tool menu, the money line, moving with the right button or two fingers,
  Escape, and the message after a refused stroke.
- Points outside the window: the original reads past its table there; the port
  finds no square.
- Timing: the oracle is told how many days pass. The page's clock uses the
  original's four day lengths, read from the source, not measured.

The pictures show the server's map. The original's client has a copy of its own,
kept up to date by the server's messages; here it has not, so what such a copy
would show (see below, large buildings) is not compared.

## The reports and messages

The oracle includes the original's `gtkhelp_reports.c`, with the calls that fill
GTK lists replaced by ones that write the rows down. The figures therefore come
through the client's own parser and sums: the totals of the income statement, the
averages of the population report, the money written out. The alert is the
client's too, given each `GAMEOVER` line of the server. The wording and layout of
the windows are not compared.

| Original | Port |
|---|---|
| the goal, in a window when a game is chosen | the same, when a town opens |
| menus for goal, finances, statistics, population and happiness, a window each | one window with five tabs |
| the server's own names (`AVG_HAPPY`, `LAND_SALES`) | worded, in English and Italian |
| goal and messages shown between quotes | without them |
| the income statement's fourth column is headed "Last Year" and holds the total of all time; last year is never shown | headed "All time" |
| the end-of-game window comes back at every change of month | shown once for each outcome in a town |
| a mood of nobody reads "-nan%" | "Nobody lives here yet" |
| game goes on after it is won or lost | the same |

Not ported: the finances window's tab for borrowing and paying back, its empty
"Balance Sheet" tab.

## The window about a square

The oracle fills the client's own window (`update_info_window`) for the square
asked, through the client's parser. The squares are two of every kind a session's
map holds, by object, owner, power, water and the part of a large building, and
the last square of the map: 536 in all, with 52 of the 61 objects.

| Original | Port |
|---|---|
| right button on a square | right button without dragging, or a press with "About a square" in the tools |
| the names the server sends (`LAST_PROFIT`, `NOPOWER=yes`) with their quotes | worded, in English and Italian, the object as the title |
| the owner by name, "General population" | "You", "The townspeople" |
| the window stays open while the game goes on | the clock stops, as for the other windows |

The session with all the buildings starts in a town where the first of them takes
all the money, so the others were refused: until 2027-01-01 their orders and the
map with them built were not compared there. `justplay-built` and
`justplay-university` borrow first and build one of each.

## Loans and tax rates

The oracle calls the client's own `client_borrow`, `client_payoff_loan`,
`client_settaxrate` and `client_gettaxrate`; the loan list is the client's too. The
sessions borrow within and over the limit, pay back with and without the money, let
months of payments pass and set the rates from 0 to 100.

| Original | Port |
|---|---|
| borrowing and paying back in a tab of the finances window, the rates in a window of their own | two tabs of the same window |
| a loan is picked in the list, then "Payback selected" | a "Pay back" button on each loan |
| a loan reads "$10,000 at 0.07 - 0% paid off" | the same figures in columns, the rate as 7% |
| a refusal is not shown | it is said under the list |
| "Borrow" with an empty field takes a loan of nothing | asks for an amount |
| a second field after "loan at" is never read | left out |
| rates chosen with spin buttons from 0 to 100, "Okay" sends all four | number fields held to 0 to 100; an empty one keeps its rate |

## The clock

| Original | Port |
|---|---|
| a day every 0.5, 1, 1.5 or 3 seconds, or paused (`set_speed`) | the same (`app.js`) |
| a game starts at normal speed, set by the server | the same |
| the date on the client, "%b %e, %Y" | the date, written the English or the Italian way |
| time goes on whatever the client does | it stops while a window is open or the page is hidden |
| the speed is chosen from a menu | from a list next to the date |
| temperature and a weather picture | not shown; the rules still draw the weather |
| the server is seeded with the time | the page too |

## Files and functions

| Original | Port | Notes |
|---|---|---|
| glibc `rand`, C conversions, `printf`, `qsort` | `c.js` | `TYPE_3` generator; `qsort` as glibc's merge sort, because one comparison never answers "equal" |
| `lib/function.c`: `function_parse`, `parse_op`, `make_args`, `function_evaluate` | `function.js`: `parseWords`, `parseString`, `evaluate` | no precedence, left to right |
| `lib/senkenconfig.c`: `config_getstring`, `_getint`, `_getswitch`, `_getfunction_evaluate` | `config.js`: `Config` | |
| `lib/map_item.c` | `objects.js`: `Objects` | |
| `lib/tiles.c`: `readspecfile`, `parseline`, `tiles_get*`, `tiles_heightsquare_to_slope`, `load_image`, `slope_image_height` | `tiles.js`: `Tiles` | picture names are kept, since a missing picture forbids building, and what each name stands for |
| `lib/tiles.c`: `actual_load_image`, `tile_image`; `src/sdlwin.c`: `sdlwin_loadimage`; `zoomSurface`; SDL_image | `view/pictures.js`, `view/png.js` | |
| `src/sdl.c`: `DoLine`, `PolyHelp`, `DoFilledPolygon`, `DoPattern`; SDL's blit | `view/raster.js` | |
| `src/screen.c` | `view/screen.js`: `Screen` | |
| `src/sdlwin.c`: `sdlwin_draw_spot`, `show_tile`, `draw_grid_lines`; `src/callbacks.c`: `draw_grid`, `recenter_screen` | `view/draw.js`, `Screen.centreOn` | the normal view with the grid, the highlights and land prices |
| `src/sdl.c`: the bitmap font | `view/font.js` | only what the prices need |
| `src/callbacks.c`: `on_map_button_press_event`, `on_map_motion_notify_event`, `on_map_button_release_event` | `view/tools.js`: `press`, `move`, `release` | |
| `src/client.c`: placing objects and changing heights | `view/tools.js`: `orders`, `send` | |
| `src/client.c`: `parse_data`, `parse_finances`; `src/gtkhelp_reports.c` | `view/reports.js` | the figures |
| `src/gtkhelp_reports.c`: the windows | `report-pages.js`, `app.js` | the port's own layout |
| `src/client.c`: `parse_spotinfo`; `src/callbacks.c`: right button | `view/reports.js`: `square`; `app.js` | the window about a square |
| `src/client.c`: `parse_loan`, `client_borrow`, `client_payoff_loan`, `client_settaxrate`; `src/callbacks.c`: borrow and tax buttons | `view/reports.js` | the orders and the loan list |
| `lib/map.c`: the temporary selection, `map_can_buyland`, `map_can_sellland`, `map_change_height_list` and its helpers | `view/tools.js` | |
| `src/callbacks.c`: menus and keys | `app.js`, `index.html` | the port's own |
| `lib/heightmap.c` | `heightmap.js`: `HeightMap` | |
| `lib/mapspot.c` | `spots.js`: `SpotList`, `addSpot`, `extractSpot` | |
| `lib/map.c` | `map.js`: `GameMap` | see below for what is left out |
| `lib/landvalue.c`: `government_calculate_onelandvalue`, `calc_landvalue_func` | `landvalue.js`: `landValue` | cache not ported |
| `lib/player.c` | `player.js`: `Player` | |
| `lib/utils.c`: `prettyprint_money`, `labor_count`, `set_map_byname` | `server.js` `money`, sums in place, `map.setByName` | |
| `server/vars.c` | `vars.js` | |
| `server/companies.c` | `companies.js`: `Companies` | `company_revenue` is `month`, `companies_out_of_business` is `closeBankrupt` |
| `server/happy.c` | `happy.js`: `startSurvey`, `up`, `down`, `upTo`, `downTo` | |
| `server/population.c` | `population.js`: `Population` | |
| `server/government.c` | `government.js`: `makeLandscape`, `givePlayerLand` | |
| `server/investment.c` | `investment.js`: `setUpInvestment`, `invest` | |
| `server/utilities.c` | `utilities.js`: `calculateUtilities`, `powerProduction` | |
| `server/protocol.c` | `server.js`: `Server` | one method for each command and each period |
| `server/main.c`: `give_time` | `server.js`: `passDay`; `app.js`: `tick` | the page keeps the time |
| `server/connections.c` | `server.js`: `send`, `read` | no network |
| `server/traffic.c` | none | an empty stub in the original |

Not ported from `lib/map.c`: `map_player_quit`.

## What the original does, and the port does too

Found while transcribing. None was changed.

- `set` always waits for `txn_commit`: the test for "in a transaction" tests the
  function, not its answer.
- Land is always worth a quarter: the roads that should raise it are never counted.
- When a bankrupt company is closed, the farms standing just before it in the
  same list leave the list too, and are never paid or staffed again.
- The tax on companies returns before doing anything.
- Shops and entertainment earn `$PATRONS` times a price, but a company's
  accounts do not know `$PATRONS`, so it is -1. School upkeep sees `$STUDENTS`
  the same way.
- Income tax is taken off a worker's savings twice.
- Children under four have an education level of 28 or more (five unsigned bits).
- Happiness is one byte and can wrap round.
- Jobs offered by private investors are listed as unskilled ones.
- The money of a land sale is paid once per square, on the running total.
- A new house can be picked one size smaller than wanted.
- The season changes every month (month modulo three).
- A square outside the map counts as empty land, so buildings and roads run off
  one side and come back on the other.
- Debt has no consequence.

## Where the port differs

Where the original crashes, hangs or reads at random, and in three answers
given before a game starts.

| Case | Original | Port |
|---|---|---|
| `payback` with a number that is not a loan | crashes (run) | `NO Error paying off loan` |
| `stats`, `spotinfo`, `refreshboard`, `gettax` before `selectgame` | crashes (run) | `NO Game hasn't started yet` |
| `finances`, `getgoal`, `set` before `selectgame` | answers (run) | `NO Game hasn't started yet` |
| `selectgame` twice, or before `login` | crashes (run) | refused |
| `spotinfo` outside the map | crashes (run) | `NO No such square` |
| an emptied list of houses or shops in `investment.c`; no flat place for a town | can loop for ever (by reading) | stops |
| `malloc` without initialisation | whatever was there | zero |
