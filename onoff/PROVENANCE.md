# Provenance

| | |
|---|---|
| Game | ONOFF, a puzzle platformer |
| Authors | Daniel Marino (`starzonmyarmz`), Brad Dunbar (`braddunbar`) |
| Made for | js13kGames 2018 (13 Aug to 13 Sep 2018, theme "Offline"); entry page https://js13kgames.com/games/onoff, overall rank 6 (shown as "6 / 150"), 12,340-byte archive |
| Source | https://github.com/starzonmyarmz/js13k-2018, archived by its owner (GitHub reports `archived: true`, consistent with 2026-10-28) |
| Contest copy | https://github.com/js13kGames/onoff (fork, adds `.website/game.zip`) |
| Snapshot vendored | `cb1e2e4615af6195aeb0dade06c08738511dd3b6` (2021-10-08), game files identical to `43db207f43576a1c4d7b8ef4976d3eb0326fbe6a` (2018-09-12, the last code commit) |
| License | MIT, "Copyright (c) 2018 Daniel Marino and Brad Dunbar", added 2021-10-08 by Marino. Earlier, `package.json` (2018-08-28, Dunbar) declared `"license": "ISC"`. Both are permissive and GPL-compatible; the repository does not record Dunbar's own agreement to the 2021 notice. Evidence kind: the repository's own `LICENSE` file and `package.json`. |
| Third-party code | TinyMusic 1.0.0 by Kevin Ennis, MIT (upstream `LICENSE` verified at `ebc559c`) |
| Category | Restored: the original JavaScript is served as committed, not re-implemented |
| Recovered | 2026-12-08 |

## Evidence

- The readable sources are the submitted game: rebuilding `43db207` with the
  2018 toolchain from the committed lockfile reproduces the competition zip
  byte for byte ([`evidence/m0/rebuild-competition-zip.txt`](evidence/m0/rebuild-competition-zip.txt)).
- Every recovered artefact (source tree, history bundle, competition zip,
  hosted copy, API snapshots) is in [`reference/onoff/`](reference/onoff/),
  hashed in `reference/onoff/SHA256SUMS`.
- [`specs/upstream.sha256`](specs/upstream.sha256) lists the vendored files;
  `test/reference.test.mjs` checks them against both lists.

Full investigation: [`docs/m0/`](docs/m0/M0-ARCHAEOLOGICAL-REPORT.md).
