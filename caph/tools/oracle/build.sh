#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds, from reference/caph-1.1 (never modified: everything is copied to $CAPH_BUILD first):
#
#   harness-original        phys.c + maps.c with the release's own default flags (src/confg):
#                           -Wall -O3 -ffast-math -pipe -g3 -std=c99 -D_XOPEN_SOURCE=600 -D_OPENGL
#   harness-strict          the same sources with -ffast-math removed and -ffp-contract=off: every float operation
#                           is one IEEE-754 single-precision operation, which is what the JavaScript port reproduces
#   harness-strict-instr    harness-strict with instrument.patch applied (counts contacts per collision pass)
#   harness-original-instr  harness-original with instrument.patch applied
#   harness-original-o2     the release flags with -O2 instead of -O3: a second build of the same unmodified code, to
#                           measure how far two compilations of the original disagree (PHYSICS-PARITY-REPORT.md)
#   game/caph-1.1/bin/caph  the complete original game, built by its own confg/build scripts in software-rendering mode
#                           (confg-no-opengl.patch, the option its README documents) and linked with game-shim.c
#
# Needs tools/oracle/build-deps.sh to have run. Usage: CAPH_BUILD=... ./build.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
REF="$ROOT/reference/caph-1.1"
DEPS="${CAPH_DEPS:-$HOME/.cache/caph-oracle/deps}"
OUT="${CAPH_BUILD:-$HOME/.cache/caph-oracle/build}"
export PATH="$DEPS/bin:$PATH"
export PKG_CONFIG_PATH="$DEPS/lib/pkgconfig"

[ -f "$DEPS/lib/libSDL.a" ] || { echo "run build-deps.sh first" >&2; exit 1; }
rm -rf "$OUT"
mkdir -p "$OUT/src-plain" "$OUT/src-instr"
cp -r "$REF/src" "$REF/include" "$OUT/src-plain/"
cp -r "$REF/src" "$REF/include" "$OUT/src-instr/"
(cd "$OUT/src-instr" && patch -s -p1 < "$HERE/instrument.patch")

ORIGINAL_FLAGS='-Wall -O3 -ffast-math -pipe -g3 -std=c99 -D_XOPEN_SOURCE=600 -D_OPENGL'
ORIGINAL_O2_FLAGS='-Wall -O2 -ffast-math -pipe -g3 -std=c99 -D_XOPEN_SOURCE=600 -D_OPENGL'
STRICT_FLAGS='-Wall -O3 -ffp-contract=off -pipe -g3 -std=c99 -D_XOPEN_SOURCE=600 -D_OPENGL'
SDL_CFLAGS="$(sdl-config --cflags) -I$DEPS/include"

build_harness() { # name src-dir engine-flags [harness-define]
  local name="$1" src="$2" flags="$3" def="${4:-}" obj="$OUT/obj-$1"
  mkdir -p "$obj"
  # shellcheck disable=SC2086
  gcc $flags -I"$src/include" $SDL_CFLAGS -c "$src/src/phys.c" -o "$obj/phys.o"
  # shellcheck disable=SC2086
  gcc $flags -I"$src/include" $SDL_CFLAGS -c "$src/src/maps.c" -o "$obj/maps.o"
  # The harness itself is compiled without -ffast-math: it does no arithmetic on the engine's floats.
  # shellcheck disable=SC2086
  gcc -Wall -O2 -std=c99 -D_XOPEN_SOURCE=600 $def -I"$src/include" $SDL_CFLAGS -c "$HERE/harness.c" -o "$obj/harness.o"
  gcc -o "$OUT/$name" "$obj/harness.o" "$obj/phys.o" "$obj/maps.o" -Wl,--wrap=rand -lm
}

build_harness harness-original "$OUT/src-plain" "$ORIGINAL_FLAGS"
build_harness harness-strict "$OUT/src-plain" "$STRICT_FLAGS"
build_harness harness-strict-instr "$OUT/src-instr" "$STRICT_FLAGS" -DHARNESS_INSTRUMENTED
build_harness harness-original-instr "$OUT/src-instr" "$ORIGINAL_FLAGS" -DHARNESS_INSTRUMENTED
build_harness harness-original-o2 "$OUT/src-plain" "$ORIGINAL_O2_FLAGS"

# The complete game, with its own build scripts.
G="$OUT/game/caph-1.1"
mkdir -p "$OUT/game"
cp -r "$REF" "$G"
chmod +x "$G/src/confg" "$G/src/build" "$G/src/mkgen"
(cd "$G" && patch -s -p1 < "$HERE/confg-no-opengl.patch")
gcc -O2 -std=c99 -D_XOPEN_SOURCE=600 $SDL_CFLAGS -I"$REF/include" -c "$HERE/game-shim.c" -o "$OUT/game/game-shim.o"
WRAPS='-Wl,--wrap=SDL_GetTicks -Wl,--wrap=SDL_Delay -Wl,--wrap=SDL_PollEvent -Wl,--wrap=SDL_Flip -Wl,--wrap=SDL_Init'
(
  cd "$G/src"
  # CFLAGS: the default of confg plus the folder that holds SDL/SDL.h (the README allows CFLAGS to be set this way).
  export CFLAGS="-Wall -O3 -ffast-math -pipe -g3 -I$DEPS/include"
  # LFLAGS: confg appends SDL, libpng and -lm to these; zlib is listed here because the libraries are static.
  export LFLAGS="$OUT/game/game-shim.o $WRAPS -L$DEPS/lib -lpng12 -lz"
  ./confg > "$OUT/game/confg.log" 2>&1
  ./build > "$OUT/game/build.log" 2>&1
)
ls -l "$G/bin/caph"
{
  echo "gcc: $(gcc --version | head -1)"
  echo "glibc: $(ldd --version | head -1)"
  echo "kernel: $(uname -sr)"
  echo "sdl: $(sdl-config --version)"
  echo "libpng: $(libpng-config --version)"
  grep -E '^(CC|CFLAGS|LFLAGS)' "$G/src/caph.mk"
} > "$OUT/BUILD-INFO.txt"
cat "$OUT/BUILD-INFO.txt"
sha256sum "$OUT"/harness-* "$G/bin/caph"
