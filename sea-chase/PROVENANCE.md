# Provenance

| | |
|---|---|
| Game | Sea Chase, Atari 8-bit, 1983 |
| Author | Ed Fries ("Eddy Fries" on its title screen) |
| Publisher | Romox Inc. |
| Source | <https://github.com/savetz/edfries-seachase>, commit `1138143` |
| Licence | MIT, `Copyright (c) 1983 Ed Fries` |
| Kind of recovery | ported (`AGENTS.md`) |

## The licence

Ed Fries gave his source files to Kay Savetz, who published them in 2021 stating that Fries released them
under the MIT License. No statement in Fries's own words was found, and the copyright line of the licence
file was written by a third party in 2022. The whole account, with its links, is in
[docs/m0/PROVENANCE-AND-RIGHTS.md](docs/m0/PROVENANCE-AND-RIGHTS.md).

## What the MIT grant does not cover, and what the port does about it

Decided by the owner of this collection on 2026-12-28.

| Material | In the port |
|---|---|
| the title's frame of boxed "R"s | replaced by a new one |
| the publisher | named in the credits; the title screen's own line `COPYRIGHT 1983 ROMOX INC` is shown as it was |
| thin letters of the title's character set, apparently Atari's; the Atari ROM font | not shipped; new lettering |
| the title tune, an unidentified composition | not shipped |

No contract between Fries and Romox was found, so a claim on Romox's side is not excluded.

## What is kept here

`reference/` is frozen and byte exact: the repository's text files and Fries's own files extracted from its
disk image (hashes in `reference/SHA256SUMS`). The disk image, which also holds other companies' tools, and
the two cartridge dumps used in M0 are not kept.

Two things in the repository, outside `public/`, still show the original's material: `reference/` holds the
title's character set and the tune as Fries saved them, and the pictures in `evidence/` are of the original
running, frame and all.
