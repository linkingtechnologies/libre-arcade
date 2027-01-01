#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds Toy Cars 0.3.10 from reference/, unchanged, into $HOME/.cache/toycars-oracle. FMOD is not free and not in the
# sources: fmod/ stands in for it, and records the sound calls instead of playing them.
# The libraries may come from unpacked Debian packages: point the variables below at them. sdl.sh builds SDL.
set -e
GAME=$(cd "$(dirname "$0")/../.." && pwd)
TOOLS=$GAME/tools/oracle
OUT=$HOME/.cache/toycars-oracle
SDL=${SDL_PREFIX:-$OUT/sdl}
PNG=${PNG_PREFIX:-$HOME/.cache/caph-oracle/deps}
GL=${GL_ROOT:-$HOME/space-logic-oracle/root/usr}
GLU=${GLU_ROOT:-$HOME/.cache/asylum-oracle/glroot/usr}

mkdir -p "$OUT/obj" "$OUT/gl/GL"
rm -rf "$OUT/src" && cp -r "$GAME/reference/toycars-0.3.10" "$OUT/src"
# Corner.xml asks for Corner.map and the file is corner.map: on Linux the original cannot load that track as shipped.
cp "$OUT/src/data/tracks/Corner/corner.map" "$OUT/src/data/tracks/Corner/Corner.map"
cp "$GL"/include/GL/*.h "$OUT/gl/GL/"
cp -r "$GL/include/KHR" "$OUT/gl/"
cp "$GLU/include/GL/glu.h" "$OUT/gl/GL/"
cat > "$OUT/obj/config.h" <<CONF
#define HAVE_FMOD_LIB 1
#define VERSION "0.3.10"
#define DATA_DIR "$OUT/src"
CONF

CODE=$OUT/src/toycars/src
FLAGS="-O2 -w -fpermissive -DHAVE_CONFIG_H -I$OUT/obj -I$TOOLS -I$TOOLS/fmod -I$OUT/gl -I$SDL/include -I$SDL/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT"
FLAGS="$FLAGS -I$CODE -I$CODE/glf -I$CODE/MyFisix -I$CODE/Scoobie -I$CODE/tinyxml"
# EXTRA="-g -fsanitize=address" finds memory errors in the original.
FLAGS="$FLAGS ${EXTRA:-}"
LIST=$(sed -n 's/^toycars_SOURCES *= *//p' "$CODE/Makefile.am" | tr -d '\r')
rm -f "$OUT"/obj/*.o
for f in $LIST; do
  extra=
  [ "$f" = main.cpp ] && extra=-Dgettimeofday=toycars_gettimeofday
  g++ -std=gnu++98 $FLAGS $extra -c "$CODE/$f" -o "$OUT/obj/${f%.cpp}.o"
done
for d in MyFisix Scoobie tinyxml; do
  for f in "$CODE/$d"/*.cpp; do
    case $f in *xmltest.cpp) continue ;; esac
    g++ -std=gnu++98 $FLAGS -c "$f" -o "$OUT/obj/$d-$(basename "${f%.cpp}").o"
  done
done
gcc -O2 -w -I"$OUT/gl" -I"$CODE/glf" -c "$CODE/glf/glf.c" -o "$OUT/obj/glf.o"
g++ $FLAGS -c "$TOOLS/img_load.cpp" -I"$PNG/include" -o "$OUT/obj/img_load.o"
g++ -std=gnu++11 $FLAGS -c "$TOOLS/hook.cpp" -o "$OUT/obj/hook.o"
WRAP=
for s in SDL_GL_SwapBuffers SDL_PollEvent SDL_WaitEvent SDL_GetKeyState time clock sin cos atan atan2 exp sincos; do
  WRAP="$WRAP -Wl,--wrap=$s"
done
g++ ${EXTRA:-} "$OUT"/obj/*.o -o "$OUT/toycars" $WRAP \
  "$SDL/lib/libSDL.a" "$PNG/lib/libpng.a" "$PNG/lib/libz.a" \
  "$GLU/lib/x86_64-linux-gnu/libGLU.a" /lib/x86_64-linux-gnu/libGL.so.1 \
  /lib/x86_64-linux-gnu/libX11.so.6 /lib/x86_64-linux-gnu/libXext.so.6 -lm -lpthread -ldl
echo built "$OUT/toycars"
