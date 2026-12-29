#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Umberto Bresciani
# SPDX-License-Identifier: GPL-2.0-or-later
#
# Builds the oracle from the archives in reference/: the author's sources with
# Debian's patches, unchanged otherwise, linked against SDL 1.2 (dummy video).
# Needs bash, tar, patch, python3, g++ and a static SDL 1.2 (SDL_PREFIX).
#
#   SDL_PREFIX=$HOME/.cache/caph-oracle/deps ./build.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$HERE/../.."
SDL_PREFIX="${SDL_PREFIX:-$HOME/.cache/caph-oracle/deps}"
OUT="${ORACLE_OUT:-$HOME/.cache/holotz-oracle}"
[ -f "$SDL_PREFIX/lib/libSDL.a" ] || { echo "no libSDL.a under $SDL_PREFIX: build SDL 1.2 and set SDL_PREFIX" >&2; exit 1; }

rm -rf "$OUT/build"
mkdir -p "$OUT/build/obj" "$OUT/build/include"
cd "$OUT/build"
tar -xzf "$ROOT/reference/holotz-castle_1.3.14.orig.tar.gz"
python3 -I -c 'import sys, tarfile; tarfile.open(sys.argv[1], "r:xz").extractall()' "$ROOT/reference/holotz-castle_1.3.14-13.debian.tar.xz"
SRC="$OUT/build/holotz-castle-1.3.14-src"
cd "$SRC"
while read -r name level; do
  case "$name" in ''|'#'*) continue ;; esac
  patch --binary -s ${level:--p1} < "../debian/patches/$name" >/dev/null 2>&1 ||
    patch --binary -s -p0 < "../debian/patches/$name" >/dev/null 2>&1 ||
    echo "note: patch $name did not apply cleanly"
done < ../debian/patches/series
# One change to the game itself: resetting its search map, the chaser writes one
# row and one column past the end of it, into whatever lies there.
sed -i 's/if (j < map->Rows()) cells\[j + 1\]/if (j < map->Rows() - 1) cells[j + 1]/; s/if (i < map->Cols()) cells\[j\]\[i + 1\]/if (i < map->Cols() - 1) cells[j][i + 1]/' src/HCEnemyChaser.cpp
[ "$(grep -c 'map->Rows() - 1) cells\|map->Cols() - 1) cells' src/HCEnemyChaser.cpp)" = 4 ] || { echo "chaser bounds not patched" >&2; exit 1; }
cd "$OUT/build"

# Declarations only: the functions are in stubs.cc.
cat > include/zlib.h <<'EOF'
#ifndef ORACLE_ZLIB_H
#define ORACLE_ZLIB_H
typedef unsigned char Byte;
typedef unsigned char Bytef;
typedef unsigned long uLong;
typedef unsigned long uLongf;
#define Z_OK 0
extern "C" {
int uncompress(Bytef *, uLongf *, const Bytef *, uLong);
int compress2(Bytef *, uLongf *, const Bytef *, uLong, int);
uLong compressBound(uLong);
}
#endif
EOF
cp -r "$HERE"/include/. include/

FLAGS="-std=gnu++98 -fpermissive -w -O2 -fno-strict-aliasing -D_GNU_SOURCE=1 -D_REENTRANT -I$OUT/build/include -I$SDL_PREFIX/include/SDL -I$SRC/src -I$SRC/JLib -include JLib/Util/JTypes.h -include JLib/Sound/JChunk.h -include datadirs.h"
FLAGS="$FLAGS ${ORACLE_CXXFLAGS:-}"

JLIB="Graphics/JImage Graphics/JImageSprite Graphics/JSprite Graphics/JFont Graphics/JTextMenu Util/JApp Util/JFile Util/JObject Util/JTextFile Util/JTextUtil Util/JTimer Util/JUtil Util/JRW"
for f in $JLIB; do g++ $FLAGS -c "$SRC/JLib/JLib/$f.cpp" -o "obj/j_$(basename $f).o"; done
for f in "$SRC"/src/HC*.cpp; do
  case "$(basename "$f")" in HCed.cpp) continue ;; esac
  g++ $FLAGS -c "$f" -o "obj/$(basename "${f%.cpp}").o"
done
g++ $FLAGS -c "$HERE/stubs.cc" -o obj/stubs.o
g++ $FLAGS -c "$HERE/harness.cc" -o obj/harness.o
# The whole application, for the menu, the story scenes and what lies between.
g++ $FLAGS -c "$HERE/appharness.cc" -o obj/appharness.o
for main in harness appharness; do
  others="$(ls obj/*.o | grep -v 'harness\.o$')"
  g++ ${ORACLE_CXXFLAGS:-} obj/$main.o $others "$SDL_PREFIX/lib/libSDL.a" -lm -ldl -lpthread \
    -Wl,--wrap=SDL_GetTicks -Wl,--wrap=rand -Wl,--wrap=srand -Wl,--wrap=asinf -Wl,--wrap=cosf -Wl,--wrap=SDL_Init -o "$OUT/$main"
done
echo "built $OUT/harness and $OUT/appharness"
