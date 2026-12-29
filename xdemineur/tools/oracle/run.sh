#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Build the oracle from reference/ in a temporary directory and feed it stdin.
# Usage: run.sh [unpatched]   Needs a C compiler, make nothing else; glibc.
set -e
here=$(cd "$(dirname "$0")" && pwd)
base=/dev/shm
[ -d "$base" ] || base=${TMPDIR:-/tmp}
work=$(mktemp -d "$base/xdemineur-oracle.XXXXXX")
trap 'rm -rf "$work"' EXIT
tar -xzf "$here/../../reference/xdemineur-2.1.1.tar.gz" -C "$work" --no-same-owner
src=$work/xdemineur-2.1.1
[ "$1" = unpatched ] || patch -s -d "$src" -p1 < "$here/endgame.patch"
gcc -std=gnu89 -w -I"$src" -o "$work/oracle" "$here/driver.c" "$src/demineur.c" "$src/util.c"
"$work/oracle"
