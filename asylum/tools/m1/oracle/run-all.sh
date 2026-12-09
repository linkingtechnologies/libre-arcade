#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# M1 reference-execution aid: runs the four M0 evidence scenarios (tools/m0/oracle/scenarios) with the M1 build into
# $1 (default ~/asy-runs-m1), then checks that the M1 shim changed nothing: each run's trace.tsv must be byte-identical
# to the M0 trace kept in evidence/m0/sdl-0.3.2/traces. No frames are saved (the M0 frames are the frame evidence).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
sc="$here/../../m0/oracle/scenarios"
ev="$here/../../../evidence/m0/sdl-0.3.2/traces"
R="${1:-$HOME/asy-runs-m1}"
run() { bash "$here/run-sdl.sh" "$@"; rm -f "$2/audio.raw"; }
run "$sc/tour-ego.txt" "$R/tour-ego" 24000 ""
run "$sc/physics-ego.txt" "$R/physics-ego" 28000 ""
run "$sc/zone-start.txt" "$R/psyche" 14000 "" \
  "OpenGL 0" "ScreenSize 0" "ScreenScale 1" "FullScreen 0" "SoundType 2" "MentalZone 2"
run "$sc/zone-start.txt" "$R/id" 14000 "" \
  "OpenGL 0" "ScreenSize 0" "ScreenScale 1" "FullScreen 0" "SoundType 2" "MentalZone 3" "You"
status=0
for s in tour-ego physics-ego psyche id; do
  if cmp -s "$R/$s/trace.tsv" "$ev/$s.tsv"; then echo "$s: trace.tsv identical to M0"
  else echo "$s: trace.tsv DIFFERS from M0"; status=1; fi
  echo "$s: $(($(wc -l < "$R/$s/objects.tsv") - 1)) object rows, $(($(wc -l < "$R/$s/board.tsv") - 1)) board rows," \
       "$(awk -F'\t' 'NR>1{s+=$2}END{print s}' "$R/$s/rng.tsv") random() calls"
done
exit $status
