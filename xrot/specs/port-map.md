# Port map: XRot 2.0.0 to JavaScript

Source: `reference/xrot-2.0.0/`.

**Level of verification: 1, executable oracle** (`tools/oracle/`, `npm run compare`), for the physics, the course
building, the random maze and the screens listed below. The order of the screens and their timing (`game.js`) and the key
handling of the page are level 3: read against the source, not run next to it.

## Functions

| C | JavaScript (`public/src/`) | Notes |
|---|---|---|
| `init_table` | `TCO`, `TSI` (`engine.js`) | Same accumulated angle |
| `movex` (`xrot.c`) | `move` | Integer divisions truncate as in C |
| `screen` | `renderView` | |
| `screen_title` (`title.c`) | `renderTitle` | |
| `init_val` | `newBall` | `soft_key` is kept from one course to the next, as in C |
| `key_check` (`xwin.c`) | `key` | `q` is left out |
| `create_course`, `init_course` | `buildCourse` | |
| `c7_make`, `draw_c7` | `randomMaze` | |
| `rand`, `random`, `srand` (glibc) | `glibcRand` (`rand.js`) | In glibc the two share one generator |
| `set_background` | `makeBack` (`screens.js`) | |
| `draw_win`, `draw_mesg` | `drawWin`, `drawMessage` | |
| `draw_cst`, `draw_cst_sub` | `drawCourseSelect` | |
| `draw_result`, `conv_time` | `drawResult`, `convTime` | The red "over time" colour is left out |
| `set_fade`, `clear_screen` | `FADE`, `XWindow.stipple` | |
| `ti_draw`, `show_keys` | `drawTitle`, `drawKeyLine`, `Game.keysStep` | |
| `title` | `Game.spinStep`, `growStep` | |
| `course_select`, `cs_ev`, `keycheck3` | `Game.enterSelect`, `choose`, `key` | |
| `pre_ac`, `pre_ev` | `Game.prepare`, `countdownStep` | |
| `action` | `Game.playStep` | One step each 30 ms |
| `goal`, `goal_event` | `Game.goalStep`, `fadeStep`, `key` | |
| `check_record`, `rank` (`record.c`) | `Records.add` (`records.js`) | Browser storage, no lock file |
| `get_name`, `show_record` | the best-times window (`main.js`) | |
| `check_sp.c`, shared memory, colour maps | none | The view is always 200x200 |

## Data

| Original | Port |
|---|---|
| `pixmap/*.xpm` without `bg1`-`bg4` | `pixmaps.js` (`npm run assets`) |
| `c1.h` to `c7.h` | `courses.js` |
| the fonts `ncenI18`, `ncenR18`, `timB14`, Latin-1 part | `fonts.js` |
| `bg1.xpm` to `bg4.xpm` | replaced: `backgrounds.js` |

## What the comparison covers

- 36 runs: 21 games of random key presses (three on each course), restart, escape, six random mazes, seven ways to the
  goal, one per course. At every step: angle, position, speeds, remainders and a CRC of the turned view. For each run: CRC
  of the whole 1024x1024 course, of the first view, of the window at start and end.
- 31 screens: title turning and growing, title, key list, course list, results, two steps of the fade, "GOAL!" with both
  balls, the countdown pictures.

The backgrounds are synthetic on both sides. The fixtures (`test/fixtures/oracle.json`) hold states and CRCs only; `npm
test` replays them without the original.

## Differences

Listed in [`public/CHANGES-FROM-XROT.txt`](../public/CHANGES-FROM-XROT.txt).
