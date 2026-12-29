# Technical analysis

Date: 2026-12-29. Version: 2.2.5.

## Components

- **Engine** (`board.*`, `play.*`): one-dimensional grid with a border of
  sentinels (22 columns), list of moves, undo and redo by replaying from the
  first move. No graphical dependency.
- **AI** (`src/comp/`): see `ai-analysis.md`.
- **Interfaces:** X11 (`src/xio/` on top of the `wmslib` library), curses
  (`cio.c`), text (`textio.c`).
- No external game engine.

## Rules implemented (`play.c`)

- 19×19 board, columns a-t without i.
- The first player opens in the centre; their second stone may not be in the
  central 5×5 square. The only restriction.
- Capture of **exactly two** opposing stones enclosed between the stone just
  placed and another of one's own, in 8 directions, several at once too. Moving
  in between two opposing stones loses nothing.
- Win with **5 or more** in a row, or **5 pairs** captured.
- No handling of draws.
- **No selectable variant** (no Keryo, G, double-three ban).

## Modes

- Two humans at the same computer; human against computer; computer against
  computer.
- Network (X11 only): direct TCP connection, port 15023, no server.
- State saved in `~/.pente.ad`, with the game resumed; OSS or Sun sounds;
  English, French, Italian (X11 only).

## Build and run

Environment: WSL Debian 12, gcc 12.2, a copy in a temporary folder
(`/tmp/pente-m0.*`), separate `HOME`, no package installed.

1. `./configure` (2001) finishes without errors; it detects that curses and X are
   missing.
2. `make` **fails** without X11: `wmslib/src/abut/abut.c` and `msg.c` are not
   protected by `#ifdef X11_DISP`.
3. With two empty objects in place of `abut_abut.o` and `abut_msg.o` (sources
   untouched) the build succeeds: `Pente 2.2.5`, text interface.

Tests run in text mode:

| Test | Outcome |
|---|---|
| computer against computer, levels 1-7 | games completed |
| levels 8 and 9 | not completed in 90 s |
| human against computer, moves from a pipe | moves accepted, game saved |
| `-perf` | fails: 30 moves instead of 34 |

**Not run:** the **X11** and **curses** interfaces (the development libraries are
missing, and I did not download or install them), sounds, network. For these two
interfaces the analysis comes from reading only.

## Notes for a port

- Engine and AI translate into JavaScript; 32-bit arithmetic (`|0`, `>>>0`) is
  needed for the random generator and the scores.
- Sorting uses subtraction comparators: replicate their result.
- The AI goes in a Web Worker.
- **Executable oracle available** (level 1 of the collection's hierarchy): the C
  engine builds without libraries and can be compared move by move with the same
  seed.
- The network and interface code is not to be ported; it is 1990s C, not fit to
  receive untrusted data.
