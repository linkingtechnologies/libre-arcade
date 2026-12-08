#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Runs the original game built by build.sh, headless, on the virtual clock of game-shim.c.
#   run-game.sh <input-script> <out-dir>        (CAPH_GL=1 or release: the OpenGL builds of build-game-gl.sh)
# Screenshots named in the script (as plain file names) and trace.jsonl are written to <out-dir>; BMPs are converted to
# PNG by tools/bmp-to-png.mjs on the Windows side. HOME points to an empty folder so that no ~/.caph.conf is read and the
# release's own share/caph/caph.conf (1024 768 0) applies.
set -euo pipefail
OUT_BUILD="${CAPH_BUILD:-$HOME/.cache/caph-oracle/build}"
GAME_DIR=game
if [ "${CAPH_GL:-0}" != 0 ]; then
  GAME_DIR=game-gl
  [ "${CAPH_GL}" = release ] && GAME_DIR=game-gl-release
  export LD_LIBRARY_PATH="${CAPH_OSMESA:-$HOME/.cache/caph-oracle/osmesa}/root/usr/lib/x86_64-linux-gnu"
fi
script="$(realpath "$1")"
out="$(realpath -m "$2")"
mkdir -p "$out"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/home"
# Screenshot paths in the script are relative to <out-dir>.
sed -E "s#^([0-9]+) shot (.*)\$#\\1 shot $out/\\2#" "$script" > "$work/script.txt"
cd "$work"
HOME="$work/home" CAPH_SCRIPT="$work/script.txt" CAPH_TRACE="$out/trace.jsonl" \
  timeout 600 "$OUT_BUILD/$GAME_DIR/caph-1.1/bin/caph" > "$out/stdout.txt" 2> "$out/stderr.txt"
echo "exit $?" >> "$out/stdout.txt"
