# ONOFF: M2 report (gameplay and level parity)

Date: 2026-12-08. Scope: [`../m0/RESTORATION-ROADMAP.md`](../m0/RESTORATION-ROADMAP.md),
"M2", and the M2 rows of [`../m0/PARITY-TEST-PLAN.md`](../m0/PARITY-TEST-PLAN.md).
Nothing was committed, pushed or published. No file in `public/` changed in
M2; only tests, tools, fixtures, evidence and documents were added.

## Result

**M2 acceptance met.**

- Every trace of the restored page is identical to the unmodified original,
  step for step, sounds included.
- Every level is won by a completion replay, on the original and on the
  restored page.
- So is a whole game from the title through all 25 levels without a death.

New finding, reported and not fixed: the original's random levels 14 and 17
are sometimes unwinnable. That happens in about 5 % of games (see "Random
levels").

| Acceptance criterion (roadmap) | Evidence | Status |
|---|---|---|
| Every trace identical to the oracle | `test/replay.test.mjs`, `test/levels.test.mjs`, `test/fixed-step.test.mjs`: every compared display frame equal; sounds equal in order, step and notes | met |
| Every level's completion replay reaches the goal on the restoration | `test/levels.test.mjs`: 25 levels plus 15 random draws, on the original and the restored page; whole game in `test/replay.test.mjs` at 60, 144, 240 Hz | met |
| Random levels: completability reported | `evidence/m2/random-levels.json`, 400 draws of each | reported below |

## Method

The oracle is `public/original/index.html`, the authors' files unchanged,
under the M0 harness's virtual 60 Hz clock with a seeded `Math.random`. The
restoration is `public/game.html` with its real 60 Hz clock, under a
simulated display at a chosen rate. Inputs are applied at exact game steps.
After every display frame, the restoration's state is compared with the
oracle's at the same step. State means:

- the guy's position and visibility;
- the layer and the body classes;
- the counters;
- the visible screen.

The sounds both pages start are compared too: one entry per oscillator
`start()`, that is per TinyMusic `Sequence.play()`, with its step and first
four notes. Method details: [`../../specs/design.md`](../../specs/design.md),
"Gameplay and level parity (M2)".

**Winning inputs.** No recorded human solutions exist. `tools/m2/model.mjs`
transcribes one 60 Hz step of the original and searches breadth-first over
every keyboard input a step can see. The model only *proposes* paths. Each
path is replayed on the unmodified original, whose position and layer must
equal the model's at every step, ending on the goal with no death. That held
for all 25 levels, the 15 random draws and the whole game: about 9,000
steps checked against the original.

**Evidence level** (`AGENTS.md` hierarchy):

- **Level 1 (executable oracle)** for everything played: the levels, the
  whole game, the pauses, the sounds, the random key presses.
- **"Unwinnable" claims** can't be replayed, since a failed search leaves
  no path to play. They rest on the model's exhaustive search, a model that
  matched the original on every path replayed. For level 17 an independent
  hand rule agrees on all 400 draws.

## Test results

`npm run check`, 2026-12-08, before D13: lint clean, 151 tests, 151
passed, 0 failed (`node --test` prints 152, counting
`test/support/browser.mjs`). It took 265 s, run while the random-level
sweep was loading the machine. Headless Chrome, Windows 11. After D13 was
implemented: 155 tests, 155 passed, in 96 s (see "D13 implemented").

| Suite | Tests | What |
|---|---|---|
| `reference.test.mjs` | 7 | as M1 |
| `shell.test.mjs` | 3 | as M1 |
| `fixed-step.test.mjs` | 18 | M1, with 50, 90 and 165 Hz added (now 30, 50, 60, 75, 90, 120, 144, 165, 240 Hz) and the sound comparison |
| `levels.test.mjs` | 41 | fixture hashes; each of the 25 levels won on the original (trace = model) and on the restored page at 144 Hz; 15 random draws (levels 12, 14, 17 × 5 seeds) won on both at 90 Hz |
| `replay.test.mjs` | 82 | whole game on the original (each level's trace, the pauses to the step, counters, `finish` class); whole game on the restored page at 60, 144, 240 Hz; death pause to the step; `vy` kept through a death; toggle inside a bar, onto spikes, in mid-air, layer kept through a death, each event's sound; 3 × 900 steps of random keys on each level at 60, 75 and 144 Hz |

Also run, outside the suites:

- `tools/m0/measure-physics.mjs` on the restoration (`public game.html`) at
  60 frames per second: every value identical to the original's
  (`evidence/m0/physics-zip.json`). At 144 its frame-timed scenarios do not
  apply (they press keys on display frames: the 1-frame tap lasts 7 ms,
  shorter than a game step). The held-jump apex and walk speed are still
  identical. Output: [`../../evidence/m2/physics-restoration-60-144.json`](../../evidence/m2/physics-restoration-60-144.json).
- `tools/m2/random-levels.mjs`, seeds 1–400: below.

## Findings

**All 25 levels can be won.** Shortest wins, in 60 Hz steps:

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12* | 13 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Steps | 113 | 55 | 113 | 113 | 82 | 93 | 88 | 111 | 196 | 137 | 114 | 114 | 151 |

| Level | 14* | 15 | 16 | 17* | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Steps | 116 | 55 | 47 | 113 | 34 | 37 | 115 | 37 | 99 | 72 | 40 | 39 |

\* the draw the tests play since D13: mulberry32 seed 64, the one
`draws.js` picks for test seed 1. Before D13 the tests played the LCG's
seed 1 draw, with level 14 in 114 steps. These are machine inputs,
frame-exact: some toggle on one precise step.

**A whole game** from the title, all 25 levels, takes 5,229 steps (87 s at
60 steps per second, pauses included) with no death, on both pages (5,260
with the draws played before D13).

**The guy keeps his vertical speed** across a level change and a death
(`reset()` reloads only x and y). In the whole game most levels start with
him still falling at 10 px per step. This is the original's behaviour, kept;
the tests reproduce it on both pages.

**Pauses, to the step.**

- A death hides the guy for `sleep(700)`, which lasts 42 or 43 steps.
- A level change has two `sleep(1000)`, of 60 or 61 steps each.

It depends on where the float clock (repeated addition of 1000/60 ms)
falls: over 20,000 starting steps, 42 or 43 about evenly, and 60 or 61
likewise. The restored page reproduces the exact step every time because
its clock is built the same way.

**Sounds.** Every sound is reproduced at the same step and with the same
notes:

- six music sequences at load;
- jump;
- the two toggle sounds;
- goal and death;
- the two win sequences.

**Random levels.** The three random levels are drawn once per page load
(`levels.js`), so every visit is a new draw. There were 400 draws of each,
using mulberry32 seeds 1–400 rather than the tests' LCG, whose consecutive
seeds give nearly equal first numbers. Each was searched exhaustively from
rest:

| Level | Draws | Winnable | Unwinnable |
|---|---|---|---|
| 12 | 400 | 400 | 0 |
| 14 | 400 | 385 | 15 (3.75 %) |
| 17 | 400 | 395 | 5 (1.25 %) |

No search gave up. About 5 % of games (1 − 0.9625 × 0.9875) deal at least
one unwinnable level. The original has no way past a level, so such a game
can only be restarted, which redraws everything. In the restoration, Game →
New game reloads the page and redraws too, but it also starts again from
level 1.

- **Level 17** has one light floor (spikes are never solid). A held jump
  peaks 130 px above it, so the goal is reachable only if
  `goalY > floorY − 198`. That rule agrees with the search on all 400 draws,
  both ways.
- **Level 14** (24 small blocks at random heights in random layers) has no
  such simple rule. Every unwinnable draw is in the evidence file with its
  data.
- **Starting speed.** The 20 unwinnable draws were searched again from every
  vertical speed the guy can carry into a level (−20 to 10, the even
  values the game produces). None became winnable:
  [`../../evidence/m2/unwinnable-every-vy.json`](../../evidence/m2/unwinnable-every-vy.json).
  This was not repeated the other way round (winnable draws from every
  speed).

**A key tap shorter than one step (16.7 ms) can go unseen**, as on the
original at 60 Hz. It is a consequence of D1, documented in
`specs/design.md`. Space acts on `keydown` and is never missed.

## What was added

- `tools/m2/model.mjs`: the 60 Hz step model, the search, keys ↔ inputs.
- `tools/m2/make-fixtures.mjs`: writes `test/fixtures/solutions.json`
  (25 levels, the whole game, 15 random draws).
- `tools/m2/random-levels.mjs`, `tools/m2/mulberry32.mjs`: the sweep.
- `tools/m0/levels.mjs`: `loadLevels(seed, random)` now accepts another
  generator. The default is unchanged, so the M0 results are unchanged.
- `test/levels.test.mjs`, `test/replay.test.mjs`.
- `test/support/browser.mjs`:
  - sound recording on both pages;
  - inputs at exact game steps;
  - one shared comparison `compareWithOracle`, now also used by
    `fixed-step.test.mjs`.
- `evidence/m2/`: `random-levels.json`, `unwinnable-every-vy.json`,
  `physics-restoration-60-144.json`.
- `specs/design.md`: the M2 section, and the short-tap consequence of D1.
  `CHANGELOG.md`: one entry.

## Deviations from the plan

- **Random levels.** The plan said "seeds 1–50" of the tests' LCG. The
  sweep instead used 400 mulberry32 seeds, because LCG seeds 1–50 all start
  from almost the same number. "Identical generated data" on both pages is
  shown by the whole-game comparison, which plays seed 1's draws on both.
  Both pages run the same `levels.js`, and the 60 Hz clock calls no
  `Math.random`.
- **Audio.** The plan said "a `Sequence.play` wrapper". `Sequence` lives
  inside the game's modules and can't be reached without editing them, so
  the tests hook `OscillatorNode.prototype.start`, which every
  `Sequence.play` calls exactly once. The music's own looping is driven by
  the audio clock, not by the game. It does not run in tests (the context
  stays suspended with synthetic keys), so it is not compared.
- **File names.** `test/fixed-step.test.mjs` covers the plan's
  `physics.test.mjs` and `framerate.test.mjs`.

## Open points

- **Unwinnable random draws** (about 5 % of games) are the original's
  behaviour. **Owner decision D13, 2026-12-08: exclude them without touching
  the original files.** Implemented the same day; see "D13 implemented".
- **Audible sound** was never checked: headless, muted, context suspended.
  M3 covers unlocking it.
- **Gamepad, touch, editor, saving**: M3 and M4, as planned.

## Next

M3 (responsive interface, localisation, mobile controls) is not started and
waits for the owner's authorisation.

## D13 implemented (2026-12-08)

The owner chose to exclude unwinnable draws without touching the original
files, as completion of M2. Design:
[`../../specs/design.md`](../../specs/design.md), "Random levels (D13)".

- **`public/src/draws.js`** (new, GPL-3.0-or-later). `game.html` loads it
  after the 60 Hz clock and before the game. It picks one of 256 seeds with
  the browser's `Math.random`, then makes `Math.random` a mulberry32
  generator from that seed. `levels.js`, the only original file that calls
  `Math.random`, draws from it unchanged.
- **The seeds.** `tools/m2/verify-seeds.mjs` checked mulberry32 seeds 1–280
  (four processes, 40 min). A seed passes when levels 12, 14 and 17 can each
  be won from every starting vertical speed (−20 to 10). 265 passed. The
  first 256 (1–271) are the list
  ([`../../evidence/m2/draw-seeds.json`](../../evidence/m2/draw-seeds.json)).
  The 15 that failed are exactly the 16 unwinnable draws the sweep had found
  in that range (seed 183 fails on both 14 and 17). So in seeds 1–280, no
  level that can be won from rest becomes unwinnable from another starting
  speed.
- **The faster search.** Checking from 16 speeds needed a faster search:
  `winnable()` in `tools/m2/model.mjs` answers yes or no without keeping
  paths, and skips the jump key in mid-air, where it changes nothing. It
  agreed with `solve()` on 72 cases before it was used: the 25 levels, the
  20 unwinnable draws, and 27 draws from three speeds.
- **Tests.**
  - The oracle now runs `draws.js` too, injected before its first script,
    so both pages draw from the same numbers.
  - The fixtures were regenerated for the levels as played (test seed 1
    picks seed 64).
  - New checks:
    - `draws.js` lists exactly the seeds that passed;
    - its generator equals the tools' mulberry32;
    - the seed the tests play is checked again from all 16 speeds;
    - only `levels.js` calls `Math.random` in the original;
    - `game.html` differs from the original exactly by the documented
      lines.
- **Text.** The Instructions say levels 12, 14 and 17 change every game. The
  Credits (both languages), `public/CREDITS.md`, `CHANGELOG.md` and
  `specs/design.md` describe the change as a deliberate deviation.
- **2018.** The original generator is the same in the competition build
  (`Math.random()*(e-t)` in the zip's `onoff/index.js`) and in the hosted
  copy, so 2018 players met unwinnable draws at the same rate.

`npm run check` after the change: lint clean, 155 tests, 155 passed, 0
failed, 96 s.
