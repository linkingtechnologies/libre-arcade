#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# M0 reference-execution aid: runs every scenario used as evidence in docs/m0/ORIGINAL-BUILD-REPORT.md, keeping a BMP
# of every 10th presented frame, into $1 (default ~/asy-runs). Deterministic: same build + same script = same frames.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
R="${1:-$HOME/asy-runs}"
shots() { local s=""; for i in $(seq 10 10 "$1"); do s="$s$i:f$i,"; done; echo "$s"; }
bash "$here/run-sdl.sh" "$here/scenarios/tour-ego.txt" "$R/tour-ego" 24000 "$(shots 2000)269:f269,271:f271,1239:f1239"
bash "$here/run-sdl.sh" "$here/scenarios/physics-ego.txt" "$R/physics-ego" 28000 ""
bash "$here/run-sdl.sh" "$here/scenarios/zone-start.txt" "$R/psyche" 14000 "$(shots 800)" \
  "OpenGL 0" "ScreenSize 0" "ScreenScale 1" "FullScreen 0" "SoundType 2" "MentalZone 2"
# Id needs the permit the game writes after Ego is completed ("You" line, file.c/asylum.c permitid()).
bash "$here/run-sdl.sh" "$here/scenarios/zone-start.txt" "$R/id" 14000 "$(shots 800)" \
  "OpenGL 0" "ScreenSize 0" "ScreenScale 1" "FullScreen 0" "SoundType 2" "MentalZone 3" "You"
