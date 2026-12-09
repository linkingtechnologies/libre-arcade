#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# M1 reference-execution aid: the M0 build (tools/m0/oracle/build-sdl.sh) with the M1 shim (object table, board writes,
# random() calls; see shim.c). Extracts reference/sdl-0.3.2/asylum-0.3.2.tar.gz (never modified) into
# $ASYLUM_ORACLE/build-m1 and compiles it from the untouched sources with the Makefile's own compiler flags
# (g++ -O3 -funsigned-char, RESOURCEPATH/SCOREPATH as for HOST=generic):
#   asylum-headless  linked with this folder's shim.c and the M0 gl-stub.c
# Run tools/m0/oracle/build-deps.sh first. Writes the full compiler log to $ASYLUM_ORACLE/build-m1/build.log.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
O="${ASYLUM_ORACLE:-$HOME/.cache/asylum-oracle}"
B="$O/build-m1/asylum-0.3.2"
rm -rf "$O/build-m1" && mkdir -p "$O/build-m1" && cd "$O/build-m1"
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
  gcc -O2 -c "$here/../../m0/oracle/gl-stub.c" -o gl-stub.o 2>&1
  LIBS=("$O/lib/libSDL_mixer.a" "$O/lib/libSDL.a" -lpthread -lm -ldl)
  g++ -o asylum-headless ./*.o -Wl,--wrap=SDL_Flip,--wrap=SDL_PollEvent,--wrap=SDL_Delay,--wrap=random "${LIBS[@]}" 2>&1
} > "$O/build-m1/build.log"
ls -la asylum-headless >> "$O/build-m1/build.log"
sha256sum asylum-headless >> "$O/build-m1/build.log"
cat "$O/build-m1/build.log"
