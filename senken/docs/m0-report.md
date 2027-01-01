# Senken: M0 report

Date: 2026-12-30. Study only, nothing ported. `senken` is the project's own
name, used here as a working folder name.

Later, on 2026-12-31, the rules were ported (`specs/port-map.md`) and the
unpacked source was added in `reference/`. The rest of this report is as it was
written.

## Verdict

**Suitable for a port, and a large one.** A complete isometric city builder with
six scenarios and its own pictures, GPL-2.0. The rules live in a separate server
that runs headless and, once its memory starts as zeros, repeats a game exactly,
so a transcription can be checked command by command. The graphical client also
builds and plays.

Against it: about 11,000 lines of rules to transcribe and a new interface to
write, rough game balance, and a licence that stays at version 2 only.

## Source

`https://distfiles.gentoo.org/distfiles/9d/senken-0.3.0.tar.gz`, downloaded on
2026-12-30: 1,391,010 bytes, SHA-256
`2b0c6c0f08a9dcc1c15d2c94f7c5f494953cb83bc387749fe46c1dc6fb7cb880`. Its BLAKE2B
and SHA-512 match the Gentoo Manifest. It is not in this repository.

Author: Tim Martin, 2003. `src/sdl.c` is by Michael Speck (2000),
`src/SDL_rotozoom.c` by A. Schiffler, the French translation by Frédéric
Rodrigo, who also drew many of the pictures (see Pictures).

## Licence

- Most sources carry GPL version 2 "or any later version". `src/sdl.c` does too.
- These files have **no header**: `server/happy.c`, `server/vars.c`,
  `server/traffic.c`, `src/gtkhelp_reports.c`, `src/tilespec.h`, their headers,
  and Glade's generated `src/interface.c` and `src/support.c`. `COPYING` says "All files are under the
  following license unless explicitly noted" and holds GPL version 2, with no
  "or later" of its own.
- `happy.c` and `vars.c` are part of the rules, so a port is **GPL-2.0-only**.
- `SDL_rotozoom` is LGPL with no version stated. A port does not need it.

## Abandonment

The archive on the Gentoo mirror dates from March 2004. FreeBSD removed its port
in January 2025 because the download sites were gone. Gentoo still packages it,
with three patches. The release folder on Savannah is empty. A web search found
no fork, remake or browser port, and no other game of the same name on Steam.

The [developers' list](https://lists.nongnu.org/archive/html/senken-devel/) runs
from February 2003 to December 2004. Rodrigo released an unofficial 0.2.7 in
June 2003, and
[wrote in November 2003](https://lists.nongnu.org/archive/html/senken-devel/2003-11/msg00002.html)
that development had paused or stopped and that there was no time on their
side to maintain the game.

## The game

Buy land, lay roads, zone it (housing, office, industry, commerce, farm,
landfill) and pay for power, water, schools, police, hospitals and fire
stations. Private investors build inside the zones. There are taxes, loans and
reports on finances, population and happiness. `img/tiles.data` defines 61 map
objects with their costs and effects.

| Scenario | Goal | Map | From, to |
|---|---|---|---|
| `easy` | 2,000 people | 150x150 | 1998, 2000 |
| `growcity` | 5,000 people | 100x100 | 1980, 1990 |
| `bigcity` | GDP of $20M, starting from a large town | 200x200 | 1980, 1990 |
| `iowa` | 200 food in one month | 100x100 | 1980, 1990 |
| `makemoney` | a profit with 2,000 people | 150x150 | 1990, 1995 |
| `justplay` | none | 150x150 | 1990, 2025 |

A day of game time passes every 0.5, 1, 1.5 or 3 seconds. Ten years at the
normal 1.5 seconds take about 90 minutes.

Two rules are not visible to the player: past 50 inhabitants investors need both
wells (which produce water) and a tower (which stores it), and a power plant
needs a road within three squares.

A scripted player reached 188 people in `easy`, about 600 in `growcity`, a GDP
of about $13M in `bigcity` and 23 food in `iowa`, and won none. It never changed
the taxes, so this says little about how hard the game is. `makemoney` was not
tried.

## Running the original

### Rules

```sh
sh tools/oracle/run.sh <unpacked senken-0.3.0 directory>
```

It builds `lib/` and `server/` unchanged with `gcc -std=gnu89 -fcommon` (libc
only) and links them with `tools/oracle/harness.c`, which calls the server's own
command handler and day function with a fixed random seed, no socket and no
clock.

Two game years, a full dump every quarter, seed 1:

| Scenario | Zeroed heap | Heap as the original leaves it | Time |
|---|---|---|---:|
| `bigcity` | identical | **different** | 6.7 s |
| `easy` | identical | **different** | 1.2 s |
| `growcity` | identical | **different, one run hangs** | 0.8 s |
| `iowa` | identical | identical | 0.5 s |
| `justplay` | identical | **different** | 1.1 s |
| `makemoney` | identical | identical | 1.1 s |
| `easy` with 355 orders | identical | **different** | 1.3 s |

"Identical" and "different" compare two runs of the same seed, the second with
freed and new heap blocks filled with a byte (`MALLOC_PERTURB_`). Another seed
always gives another game.

The original therefore reads memory it never wrote. Without that filling, two
short runs in a row agreed in the two scenarios where this was tried (`easy`,
`bigcity`). The harness that is the oracle links with `--wrap` so that every
block starts as zeros. A JavaScript transcription gets the same start for free.

### Graphical client

Built on Debian 12 (x86-64) from development packages unpacked in memory, and
run on a virtual X screen. One line was added: `gtkhelp_reports.c` calls
`lookup_widget()` without declaring it, which on 64 bits truncates the pointer
and crashes on the first report.

Tried and working: login, choosing a scenario, buying land, roads, zones, power,
well and tower, investors building, zoom, and the finance, population and
happiness reports. It looks like a game of its period and is easy to read.

## Defects

Confirmed by a run:

- Uninitialised heap reads, above.
- AddressSanitizer: the map generator reads outside its arrays. `lib/map.c` 1432
  and 1433 read a square before checking its bounds (the value is then
  discarded). `make_roads` in `server/government.c` can walk off the map, and
  `map_item_emptyland` then reads in front of its table. UndefinedBehaviorSanitizer
  reported nothing.
- At start the status bar says `Road`, but nothing is built until a tool is
  picked from a menu.
- The weather icon is missing.
- The client keeps one processor fully busy.
- Some blocks of `bigcity` are drawn black. The cause was not found. (Found on
  2026-12-31, with the map: see "Where the drawing differs" in
  `specs/port-map.md`.)
- Money goes far below zero (-$424M seen) with no consequence.

Found by reading, not run:

- `cmd_set` tests the address of `connection_txn_active` instead of calling it,
  so every order waits for a commit. The client always sends one.
- `map_player_quit` in `lib/map.c` loops one row past the map.
- `server/traffic.c` is an empty stub; there is no saving and no map loading.

## Pictures

147 files: 123 PNG, 22 XPM, 2 BMP. `COPYING` covers them as it covers the rest.
None carries a text note and the release names no artist. The developers' list
does (all 70 messages read on 2026-12-30).

- **The 3D renders are by Frédéric Rodrigo, drawn for Senken.** These are the
  52 files in `commercial/`, `government/`, `house/`, `industrial/` and
  `power/`: 13 buildings seen from four angles. Tim Martin
  [asked for graphics](https://lists.nongnu.org/archive/html/senken-devel/2003-02/msg00001.html)
  in February 2003. Rodrigo sent buildings from February to June, among them the
  house, police, fire, power station, industrial, restaurant, petrol station and
  water tower pictures, and Martin
  [confirmed including them](https://lists.nongnu.org/archive/html/senken-devel/2003-03/msg00015.html).
  The match is by subject and file naming: Rodrigo's art pages no longer open,
  so no picture was compared with the originals.
- **Rodrigo also drew the roads and zone tiles**
  ([February 2003](https://lists.nongnu.org/archive/html/senken-devel/2003-02/msg00012.html)).
- **The flat pictures** were at first Martin's (February 2003: "my crappy
  graphics"). Rodrigo also announced apartment and park buildings in April 2003;
  which files those are, and who drew the later ones, was not established.
  `university.png` is a placeholder with the word on it.

No message mentions a licence for the pictures. What covers them is that
Rodrigo gave them to a GPL project in answer to its call, shipped them in their
own 0.2.7 (that archive was not read), and `COPYING` in 0.3.0 covers every
file not noted otherwise. In this report's judgement that is enough to use them
under GPL-2.0, with Rodrigo credited by name.

`tiles.data` includes a brothel among the buildings.

## A port

- To transcribe: `lib/*.c` and `server/*.c`, about 11,300 lines, less about 600
  for sockets. The scenario files and `tiles.data` can be read as they are.
- To write anew: the interface. The client is about 9,300 lines, much of it
  generated or helper code that a browser replaces. It needs an isometric map
  with four rotations and zoom, the tools, and the reports.
- Oracle: level 1, same seed and same commands, comparing full dumps.
- What the transcription must copy exactly:
  - glibc's `rand()`, and the order in which it is called, including inside one
    expression;
  - C integer division, and `float` where the source uses it (money is
    `double`);
  - the reads outside the map in the generator, or an agreed replacement for
    them.
- Leave out: several players over a network.
- Suggested first milestone: the rules alone, headless, identical to the oracle,
  before any interface.

## Decisions for the owner

1. Port or stop.
2. Accept GPL-2.0-only for this folder.
3. Keep the original balance, including debt without consequence, or change it
   openly.
4. Use the pictures, crediting Rodrigo and Martin (recommended), or replace
   them.
5. Keep the brothel or remove it.

## Not done or not verified

- No scenario was won, and no human has played it.
- The oracle runs covered two game years, not the full length of the scenarios,
  with one compiler (gcc 12.2, x86-64).
- No JavaScript version of `rand()` or of any rule was written or tested.
- In the graphical client: rotation, demolishing, changing the terrain, loans,
  taxes and the end of a game were not tried.
- The Savannah page and its CVS repository were not read.
- Rodrigo's 0.2.7 was not downloaded or compared with 0.3.0, and the 3D models
  behind the renders were not found.

## Delivered

`docs/m0-report.md`, `tools/oracle/` (harness, script, one order file) and
`.gitattributes` to keep those files with LF line endings.
