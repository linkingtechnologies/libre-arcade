#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the oracle: reference/marryampic2 compiled unchanged, with harness.cc, against an SDL 1.2 that has the
# "dummy" video driver (headers and libSDL under $SDL_PREFIX; SDL_mixer's header only). Linux or WSL, g++.
#
#   SDL_PREFIX=/path/to/sdl1.2 MARRY_BUILD=/path/out ./build.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/../../reference/marryampic2"
SDL="${SDL_PREFIX:?set SDL_PREFIX to the prefix where SDL 1.2 is installed}"
OUT="${MARRY_BUILD:-$HERE/build}"
mkdir -p "$OUT"

# -ftrivial-auto-var-init=zero: SFont_InternalInput reads its SDL_Event before anything has set it, so what a
# second name entry does would otherwise depend on what the compiler left on the stack.
# -w: the 2009 code's warnings are not ours. PREFIX_PATH_GAME points nowhere, so only ./cards is scanned.
FLAGS=(-O2 -ftrivial-auto-var-init=zero -w -fpermissive -I"$HERE/stubs" -I"$SDL/include/SDL" -I"$SRC" -D_GNU_SOURCE=1 '-DPREFIX_PATH_GAME="/nonexistent/"')
g++ "${FLAGS[@]}" -Dmain=original_main -c "$SRC/marryampic2.cpp" -o "$OUT/marryampic2.o"
g++ "${FLAGS[@]}" -x c++ -c "$SRC/SFont.c" -o "$OUT/SFont.o"
g++ "${FLAGS[@]}" -c "$HERE/harness.cc" -o "$OUT/harness.o"

WRAP=()
for s in SDL_GetTicks SDL_Delay SDL_PollEvent SDL_WaitEvent SDL_SetTimer SDL_GetMouseState SDL_SetVideoMode SDL_UpdateRects SDL_UpdateRect SDL_RWFromFile; do
  WRAP+=("-Wl,--wrap=$s")
done
g++ -o "$OUT/marryampic-oracle" "$OUT/marryampic2.o" "$OUT/SFont.o" "$OUT/harness.o" "${WRAP[@]}" -L"$SDL/lib" -Wl,-rpath,"$SDL/lib" -lSDL -lpthread -lm
echo "built $OUT/marryampic-oracle"
