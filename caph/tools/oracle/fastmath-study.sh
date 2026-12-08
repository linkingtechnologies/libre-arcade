#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Which part of -ffast-math makes the release build's numbers differ from strict IEEE single precision?
# phys.c (unmodified, from the build folder of build.sh) is compiled with each flag set below; every resulting harness
# runs five scenarios, and its sequence of state hashes is classified as equal to harness-original ("ORIG"), equal to
# harness-strict ("STRICT") or neither ("other"). Output: one line per scenario. Needs build.sh to have run.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
R="$(cd "$HERE/../.." && pwd)"
B="${CAPH_BUILD:-$HOME/.cache/caph-oracle/build}"
D="${CAPH_DEPS:-$HOME/.cache/caph-oracle/deps}"
W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT
SDL="$("$D/bin/sdl-config" --cflags) -I$D/include"
base='-O3 -std=c99 -D_XOPEN_SOURCE=600 -D_OPENGL'
declare -A V=(
 [fm]="-ffast-math"
 [fm_norecip]="-ffast-math -fno-reciprocal-math"
 [fm_noassoc]="-ffast-math -fno-associative-math"
 [fm_norecip_noassoc]="-ffast-math -fno-reciprocal-math -fno-associative-math"
 [recip_only]="-freciprocal-math"
 [assoc_only]="-fassociative-math -fno-signed-zeros -fno-trapping-math"
 [finite_only]="-ffinite-math-only"
 [fm_O2]="-O2 -ffast-math"
)
# shellcheck disable=SC2086
gcc -O2 -std=c99 -D_XOPEN_SOURCE=600 -I"$B/src-plain/include" $SDL -c "$B/src-plain/src/maps.c" -o "$W/maps.o"
# shellcheck disable=SC2086
gcc -O2 -std=c99 -D_XOPEN_SOURCE=600 -I"$B/src-plain/include" $SDL -c "$HERE/harness.c" -o "$W/harness.o"
for k in "${!V[@]}"; do
  # shellcheck disable=SC2086
  gcc $base ${V[$k]} -I"$B/src-plain/include" $SDL -c "$B/src-plain/src/phys.c" -o "$W/phys-$k.o"
  gcc -o "$W/h-$k" "$W/harness.o" "$W/phys-$k.o" "$W/maps.o" -Wl,--wrap=rand -lm
done
hashes() { grep -o '"h":"[0-9a-f]*"' "$1" | md5sum | cut -c1-12; }
data="$R/reference/caph-1.1/share/caph"
echo "flags: $(for k in $(echo "${!V[@]}" | tr ' ' '\n' | sort); do printf '%s=[%s] ' "$k" "${V[$k]}"; done)"
for s in 04-solid-collision 05-rotation 07-rope-deformation map-13-roll map-22-infinity; do
  "$B/harness-strict" "$data" "$R/scenarios/txt/$s.txt" "$W/strict.jsonl" > /dev/null
  "$B/harness-original" "$data" "$R/scenarios/txt/$s.txt" "$W/orig.jsonl" > /dev/null
  st=$(hashes "$W/strict.jsonl"); og=$(hashes "$W/orig.jsonl")
  line="$s:"
  for k in $(echo "${!V[@]}" | tr ' ' '\n' | sort); do
    "$W/h-$k" "$data" "$R/scenarios/txt/$s.txt" "$W/$k.jsonl" > /dev/null
    a=$(hashes "$W/$k.jsonl")
    tag=other; [ "$a" = "$st" ] && tag=STRICT; [ "$a" = "$og" ] && tag=ORIG
    line="$line $k=$tag"
  done
  echo "$line"
done
