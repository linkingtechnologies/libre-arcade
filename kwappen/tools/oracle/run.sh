#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Build the oracle from reference/ in a temporary directory and feed it stdin.
# Needs g++ and glibc.
set -e
here=$(cd "$(dirname "$0")" && pwd)
src=$here/../../reference/kwappen-1.1.5/src
base=/dev/shm
[ -d "$base" ] || base=${TMPDIR:-/tmp}
work=$(mktemp -d "$base/kwappen-oracle.XXXXXX")
trap 'rm -rf "$work"' EXIT

# every Qt and KDE header the original includes is the same stub
for h in $(sed -n 's/^#include <\([kq][a-z]*\.h\)>.*/\1/p' "$src/kwappen.h"); do
  echo '#include "kde_stub.h"' > "$work/$h"
done
mkdir "$work/home"
# -fsigned-char: keep the object layout and the char of an x86 build
g++ -std=gnu++11 -O0 -w -fsigned-char -fno-access-control -I"$work" -I"$here/stubs" -I"$src" \
  -Wl,--wrap=rand -Wl,--wrap=time -o "$work/oracle" "$here/driver.cpp" "$src/kwappen.cpp"
TZ=UTC "$work/oracle" "$work/home"
