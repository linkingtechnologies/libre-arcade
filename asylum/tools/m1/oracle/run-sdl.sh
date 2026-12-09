#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# M1 reference-execution aid: tools/m0/oracle/run-sdl.sh for the M1 build (build-sdl.sh here). Runs it once:
#   run-sdl.sh <scenario.txt> <outdir> <max_ms> <shots> [config-lines...]
# <shots> is "flip:name,flip:name,..." (see shim.c). The game reads its options from $HOME/.asylum, so each run gets a
# fresh HOME holding only the config lines given (default: software renderer at 320x256, sound on). Audio goes to the
# SDL "disk" driver (raw signed 16-bit stereo at 22050 Hz) in <outdir>/audio.raw.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
O="${ASYLUM_ORACLE:-$HOME/.cache/asylum-oracle}"
B="$O/build-m1/asylum-0.3.2"
scenario="$(realpath "$1")"; out="$(realpath -m "$2")"; max="$3"; shots="$4"; shift 4
mkdir -p "$out" "$out/home"
rm -f "$B/hiscores/"*Scores
if [ $# -eq 0 ]; then set -- "OpenGL 0" "ScreenSize 0" "ScreenScale 1" "FullScreen 0" "SoundType 2"; fi
printf '%s\n' "$@" > "$out/home/.asylum"
cd "$B"
HOME="$out/home" SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=disk SDL_DISKAUDIOFILE="$out/audio.raw" SDL_DISKAUDIODELAY=0 \
ASYLUM_RNG="${ASYLUM_RNG:-glibc}" ASYLUM_RNG_SEED="${ASYLUM_RNG_SEED:-0}" ASYLUM_SCRIPT="$scenario" ASYLUM_OUT="$out" ASYLUM_MAX_MS="$max" ASYLUM_SHOTS="$shots" \
  ./asylum-headless > "$out/stdout.txt" 2> "$out/stderr.txt" || echo "exit status $?" >> "$out/stderr.txt"
tail -2 "$out/stderr.txt"
