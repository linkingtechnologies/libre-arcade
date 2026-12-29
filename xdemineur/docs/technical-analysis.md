# XDémineur: technical analysis

29 December 2026. Reference: 2.1.1 without patches, except where stated.

## Structure

| File | Role |
|---|---|
| `demineur.c` | rules; does not include X11 |
| `xdemineur.c` | window, drawing, mouse, keys (Xlib + Xpm) |
| `main.c` | options, random seed, timer signal |
| `util.c` | `xmalloc` |

About 1,750 lines of `.c` and `.h`. 1.1 (about 1,700 lines of `.c`, comments in
French) is different code, with XBM graphics.

## How it was run

- WSL Debian 12, gcc 12.2, user namespace, private mounts and network
  (`unshare -rmn`), Xvfb virtual screen. The necessary Debian packages were
  verified by SHA-256 and extracted into RAM, without installing them. It is a
  light isolation, not a virtual machine.
- Built with `gcc` directly (not with `xmkmf`), sources unmodified: 2.1.1, 1.1
  (`-DUSE_RAND48`), 1.1 with the Debian patch 1.1-11.
- With `time()` fixed through `LD_PRELOAD` the field is reproducible: the
  original engine, called by a test bench with the same seed, prints its map.
  With that map I won and lost a game in the real program using `xdotool`.

Screenshots in `img/`: start (`211-start`), flag and `?`
(`211-flag-question`), win (`211-won`), loss (`211-lost`), new game, 1.1 and
flood before and after.

## Field generation

1. `srand(time(NULL))` once at start-up.
2. A linked list of all the squares; for each mine it draws
   `rand() % remaining` and removes that square. Drawing without replacement,
   uniform apart from the negligible modulo error.
3. Two border rows and two border columns (uncovered, without mines) avoid edge
   checks in the count.

1.1 draws row and column and repeats if the square is already mined.

## Counting

`around` is the sum of the 8 neighbours, computed once after the mines are laid.

## Recursive opening

`demineur_play` uncovers only `HIDDEN` squares; if it is not a mine and
`around == 0` it calls `demineur_clear`, which calls `demineur_play` again on the
8 neighbours. Recursion is at most as deep as the number of squares. Flags and
question marks **stop** the opening.

## Flags, controls, end of game

- Right button: covered → flag → `?` → covered.
- Flags cannot exceed the number of mines; the counter is mines minus flags.
- Middle button (chord) on an uncovered number: acts only if the neighbouring
  flags equal the number and there is at least one covered square.
- **The game is won only with all the mines flagged and no square covered or
  marked `?`.** Uncovering all the safe squares is not enough (unlike Windows).
- On losing: mines shown, wrong flags crossed out.
- Face at the top: new game. `q`, `Q`, `Esc`: quit.
- The timer starts when the window becomes visible, **before the first click**;
  it stops at the end of the game, and with the window iconified or covered.

## Difficulty

**There are no levels.** A single default field, 30×16 with 100 mines
(`int(rows × columns / 4.8)`, density 20.8%). No high-score table.

- `-m N`: if N ≥ squares it falls back to the default. A negative N is not
  checked (from reading, not tried).
- `-geometry CxR`: minimum 30×16 (verified: `10x10` becomes 30×16). Debian
  lowers the minimum to 12×1.
- 1.1: `-l`, `-c`, `-m`, minimum 5 rows and 10 columns.

## First move and solvability

**No guarantee of a solvable game.** Upstream has no solver and no regeneration
of the field.

**No protection of the first click**, but 2.1.1 has an **automatic opening**: if
at least one square with 0 neighbouring mines exists, one is chosen at random and
opened before the player touches the field. The player's first click can still
hit a mine.

Measurements on the original engine, 20,000 30×16 fields per row:

| Mines | No opening | Opening on a mine |
|---|---|---|
| 100 (default) | 0 | 0 |
| 99 | 0 | 0 |
| 200 | 189 (0.9%) | 0 |
| 300 | 14,992 (75%) | 0 |

In 1.1 the opening is optional (`-ouvre`) and, if no square is 0, the program
**enters an infinite loop** (verified with `-m 400`, killed after 5 s).

## Flood (only Debian 1.1-5 … 1.1-11)

With `-flood`, `f` makes one pass over all the uncovered numbers: if the unknown
squares equal the remaining mines it places the flags, if no mines remain it
opens the neighbours. `F` repeats until nothing changes. It trusts the player's
flags: a wrong one can cause an explosion. In the test, one `F` after the initial
opening solved a large part of the field.

The same patch reads the X resources with
`strcmp(x,"yes") || strcmp(x,"true")`, always true: any value turns the option on
(from reading).

## Confirmed defects

| Defect | Proof | Debian fix |
|---|---|---|
| False win: one wrong flag and the last covered square is a mine | test bench: `WON`; with the `endgame` patch: `LOST` | `endgame` |
| A new game from the face loses `-m` | reading (`demineur_initialize(0)`) | `optionmines` |

## Notes for a possible port

- Small rules, no dependencies: they can be compared automatically with the
  compiled `demineur.c` (level 1 oracle). For the same field one must reproduce
  glibc's `rand()`, or else pass the mine map.
- Three mouse buttons: touch needs a long press and a tap on the number.
- 30×16 squares of 20 px (window 661×432) do not sit well on a phone held
  upright.
