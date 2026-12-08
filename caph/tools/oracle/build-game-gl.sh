#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the complete original game in its default configuration, the OpenGL renderer (src/confg unchanged), linked
# with game-shim.c compiled with -DSHIM_GL: the game's OpenGL calls run in an OSMesa context on a memory buffer. Two
# builds, which differ only in CFLAGS (the README lets CFLAGS be set):
#   $CAPH_BUILD/game-gl/caph-1.1/bin/caph          strict IEEE single precision (-ffp-contract=off, no -ffast-math):
#                                                  the physics of the JavaScript port, bit for bit, so that pictures
#                                                  can be compared frame by frame        (run-game.sh with CAPH_GL=1)
#   $CAPH_BUILD/game-gl-release/caph-1.1/bin/caph  the release's own CFLAGS, -O3 -ffast-math   (CAPH_GL=release)
# Needs build-deps.sh and fetch-osmesa.sh.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
REF="$ROOT/reference/caph-1.1"
DEPS="${CAPH_DEPS:-$HOME/.cache/caph-oracle/deps}"
OSM="${CAPH_OSMESA:-$HOME/.cache/caph-oracle/osmesa}"
OUT="${CAPH_BUILD:-$HOME/.cache/caph-oracle/build}"
LIB="$OSM/root/usr/lib/x86_64-linux-gnu"
export PATH="$DEPS/bin:$PATH"
export PKG_CONFIG_PATH="$DEPS/lib/pkgconfig"
[ -f "$LIB/libOSMesa.so.8" ] || { echo "run fetch-osmesa.sh first" >&2; exit 1; }
SDL_CFLAGS="$(sdl-config --cflags) -I$DEPS/include"
WRAPS='-Wl,--wrap=SDL_GetTicks -Wl,--wrap=SDL_Delay -Wl,--wrap=SDL_PollEvent -Wl,--wrap=SDL_Flip -Wl,--wrap=SDL_Init'
WRAPS="$WRAPS -Wl,--wrap=SDL_SetVideoMode -Wl,--wrap=SDL_GL_SwapBuffers -Wl,--wrap=glTexImage2D"

build_game() { # dir cflags
  local dir="$OUT/$1" G="$OUT/$1/caph-1.1"
  rm -rf "$dir"
  mkdir -p "$dir"
  cp -r "$REF" "$G"
  chmod +x "$G/src/confg" "$G/src/build" "$G/src/mkgen"
  # shellcheck disable=SC2086
  gcc -O2 -std=c99 -D_XOPEN_SOURCE=600 -DSHIM_GL $SDL_CFLAGS -I"$OSM/root/usr/include" -I"$REF/include"     -c "$HERE/game-shim.c" -o "$dir/game-shim.o"
  (
    cd "$G/src"
    export CFLAGS="$2 -I$DEPS/include -I$OSM/root/usr/include"
    export LFLAGS="$dir/game-shim.o $WRAPS -L$DEPS/lib -L$OSM/gl -L$LIB -lOSMesa -lpng12 -lz -Wl,-rpath,$LIB"
    ./confg > "$dir/confg.log" 2>&1
    ./build > "$dir/build.log" 2>&1
  )
  grep -E '^(CC|CFLAGS|LFLAGS)' "$G/src/caph.mk" > "$dir/BUILD-INFO.txt"
  sha256sum "$G/bin/caph"
}

build_game game-gl '-Wall -O3 -ffp-contract=off -pipe -g3'
build_game game-gl-release '-Wall -O3 -ffast-math -pipe -g3'
