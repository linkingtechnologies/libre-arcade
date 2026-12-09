#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# M0 reference-execution aid. Extracts reference/sdl-0.3.2/asylum-0.3.2.tar.gz (never modified) into
# $ASYLUM_ORACLE/build and compiles it twice from the untouched sources, with the Makefile's own compiler flags
# (g++ -O3 -funsigned-char, RESOURCEPATH/SCOREPATH as for HOST=generic):
#   asylum-headless  linked with shim.c (virtual clock, scripted keys, frame capture) and gl-stub.c
#   asylum-plain     linked with gl-stub.c only (used for --dumpmusic, which needs no display)
# Run build-deps.sh first. Writes the full compiler log to $ASYLUM_ORACLE/build/build.log.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
O="${ASYLUM_ORACLE:-$HOME/.cache/asylum-oracle}"
B="$O/build/asylum-0.3.2"
rm -rf "$O/build" && mkdir -p "$O/build" && cd "$O/build"
tar -xzf "$here/../../../reference/sdl-0.3.2/asylum-0.3.2.tar.gz"
cd "$B"
CFLAGS=(-O3 -funsigned-char '-DRESOURCEPATH="/usr/share/games/asylum"' '-DSCOREPATH="/var/games/asylum"'
        -I"$O/include" -I"$O/glroot/usr/include")
SRCS=(alien.c asylum.c bullet.c file.c keyboard.c maze.c menus.c player.c projectile.c sound.c vdu.c)
{
  echo "# $(date -u +%FT%TZ) $(g++ --version | head -1)"
  echo "# g++ ${CFLAGS[*]} ${SRCS[*]}"
  g++ "${CFLAGS[@]}" -c "${SRCS[@]}" 2>&1 || true
  gcc -O2 -I"$O/include" -c "$here/shim.c" -o shim.o 2>&1
  gcc -O2 -c "$here/gl-stub.c" -o gl-stub.o 2>&1
  LIBS=("$O/lib/libSDL_mixer.a" "$O/lib/libSDL.a" -lpthread -lm -ldl)
  g++ -o asylum-headless ./*.o -Wl,--wrap=SDL_Flip,--wrap=SDL_PollEvent,--wrap=SDL_Delay "${LIBS[@]}" 2>&1
  g++ -o asylum-plain $(printf '%s.o ' "${SRCS[@]%.c}") gl-stub.o "${LIBS[@]}" 2>&1
} > "$O/build/build.log"
ls -la asylum-headless asylum-plain >> "$O/build/build.log"
sha256sum asylum-headless asylum-plain >> "$O/build/build.log"
cat "$O/build/build.log"
