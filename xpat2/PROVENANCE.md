# Provenance

## Upstream

XPat2 1.07 (November 2000), by Heiko Eißfeldt and Michael Bischoff. It is the
last release found. Sources, sizes and history are in
[docs/archaeology.md](docs/archaeology.md) and
[docs/upstream-history.md](docs/upstream-history.md); checksums are in
[docs/checksums.sha256](docs/checksums.sha256).

## Licence evidence

`etc/COPYRIGHT.xpat2` and the header of `src/xpat.h` grant the GNU GPL,
"either version 2 of the License, or (at your option) any later version". This
is primary-source evidence. The port is distributed under GPL-3.0-or-later.
The full audit, file by file, is in
[docs/license-audit.md](docs/license-audit.md).

## The reference tree is filtered

Libre Arcade normally commits an untouched upstream snapshot under
`reference/`. **This game is an exception.** The 1.07 archive contains files
whose rights are missing or unclear (the Motif interface, card backs, the
joker and some bitmaps, icons, sounds, a log with user names), so:

- `reference/xpat2-1.07-filtered/` is 1.07 **with those files removed**. The
  remaining files are unmodified.
- `reference/spider/` holds material of the Spider distribution used for the
  comparison in the licence audit.
- `reference/originals/` holds the untouched archives. It is ignored by git and
  exists only on the machine that downloaded them.

The list of exclusions and the reason for each are in
[docs/license-audit.md](docs/license-audit.md).

## What was translated

The engine C code (`moves.c`, `rules.c`, `r_*.c`, `hints.c`, `util.c` and the
game commands of `commands.c`) was rewritten in JavaScript by reading it, then
checked by running it. No interface code, image or sound was taken.
