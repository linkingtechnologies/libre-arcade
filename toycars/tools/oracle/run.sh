#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Runs the built game on a virtual screen.  usage: run.sh <script> <out folder> [preferences.xml]
# The out folder receives log.txt, trace.jsonl, sound.jsonl, math.bin and the pictures the script asks for.
OUT=$HOME/.cache/toycars-oracle
rm -rf "$OUT/home" && mkdir -p "$OUT/home/.toycars" "$2"
[ -n "$3" ] && cp "$3" "$OUT/home/.toycars/preferences.xml"
Xvfb :96 -screen 0 1680x1050x24 -nolisten tcp >/dev/null 2>&1 &
X=$!
sleep 1
HOME=$OUT/home DISPLAY=:96 LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy TOYCARS_SCRIPT=$1 TOYCARS_OUT=$2 \
  TOYCARS_TRACE=$2/trace.jsonl TOYCARS_MATH=$2/math.bin TOYCARS_SOUND=$2/sound.jsonl \
  timeout -s KILL "${LIMIT:-300}" stdbuf -oL -eL "$OUT/toycars" > "$2/log.txt" 2>&1
status=$?
kill $X
echo "exit $status"
