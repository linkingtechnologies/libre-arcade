# Provenance

- Upstream: <https://github.com/qurm/BirdStrike> by the game's author. `reference/birdstrike-2021/` is commit `b137045`,
  `reference/build-6fd80ee/` is the `Build/` folder of commit `6fd80ee`, both unchanged.
- Licence: GPL version 3. No "or later" statement was found, so **GPL-3.0-only**.
- Behaviour baseline: the released disc binary `$.BirdSk2` (published in <https://github.com/iainfm/BirdStrike>, SHA-256
  `1a999976925f161cf672472da5017e5e81c3ec505a1539c45b97dae9903cc639`). It is not included. `tools/m1/release.mjs` rebuilds its
  game area from `reference/` plus a list of differences, and a test checks the hash. The tape release was not compared.
- Not included: the tape loader, its music and the inlay.
- The 8-note tune of a new game is not identified. It is kept as in the released source.
- Firebird published the game. The author reports being paid a royalty. No contract was seen.
