#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the libraries the original Caph 1.1 needs, from their 2009-2010 source releases, as static libraries under
# $CAPH_DEPS (default: ~/.cache/caph-oracle/deps). Nothing outside that folder is touched and no root access is needed.
#
#   SDL 1.2.14  (October 2009, the version of the SDL.dll shipped in caph-1.1-mingw32.zip)
#   zlib 1.2.5  (April 2010)
#   libpng 1.2.44 (June 2010; the Windows release ships libpng 1.2.37)
#
# SDL is configured with only its "dummy" video driver: no X11, no OpenGL, no audio. The physics harness needs only its
# headers (caph.h includes <SDL/SDL.h>); the headless game build links the library.
#
# The SHA-256 values below were computed when the archives were first downloaded for this restoration (2026-12-07); they
# pin the bytes, they are not an independent publication by the projects.
set -euo pipefail

DEPS="${CAPH_DEPS:-$HOME/.cache/caph-oracle/deps}"
mkdir -p "$DEPS/src"
cd "$DEPS/src"

fetch() { # url sha256
  local f; f="$(basename "$1")"
  [ -f "$f" ] || curl -sSL -o "$f" "$1"
  local got; got="$(sha256sum "$f" | cut -d' ' -f1)"
  [ "$got" = "$2" ] || { echo "$f has SHA-256 $got, expected $2" >&2; exit 1; }
}

fetch https://www.libsdl.org/release/SDL-1.2.14.tar.gz 5d927e287034cb6bb0ebccfa382cb1d185cb113c8ab5115a0759798642eed9b6
fetch https://zlib.net/fossils/zlib-1.2.5.tar.gz 6064e52e513facb0fbb7998c6413406cf253cfb986063d68f4771c2bf7a3f958
fetch https://download.sourceforge.net/libpng/libpng-1.2.44.tar.gz 6d5be02a1d9040bf4e8205e06c9fb6a070c8fc00859d9e1729c4c40ff101f67d

if [ ! -f "$DEPS/lib/libz.a" ]; then
  rm -rf zlib-1.2.5 && tar -xzf zlib-1.2.5.tar.gz && cd zlib-1.2.5
  CFLAGS='-O2 -fPIC' ./configure --prefix="$DEPS" --static > ../zlib.log 2>&1
  make -j"$(nproc)" libz.a >> ../zlib.log 2>&1
  # zlib 1.2.5's "make install" also tries to copy the shared library, which --static did not build: install by hand.
  mkdir -p "$DEPS/lib" "$DEPS/include"
  cp libz.a "$DEPS/lib/" && cp zlib.h zconf.h "$DEPS/include/"
  cd ..
fi

if [ ! -f "$DEPS/lib/libpng.a" ]; then
  rm -rf libpng-1.2.44 && tar -xzf libpng-1.2.44.tar.gz && cd libpng-1.2.44
  CPPFLAGS="-I$DEPS/include" LDFLAGS="-L$DEPS/lib" ./configure --prefix="$DEPS" --disable-shared --enable-static > ../libpng.log 2>&1
  make -j"$(nproc)" >> ../libpng.log 2>&1 && make install >> ../libpng.log 2>&1
  cd ..
fi

if [ ! -f "$DEPS/lib/libSDL.a" ]; then
  rm -rf SDL-1.2.14 && tar -xzf SDL-1.2.14.tar.gz && cd SDL-1.2.14
  ./configure --prefix="$DEPS" --disable-audio --disable-video-x11 --disable-video-opengl --disable-joystick --disable-cdrom \
    --disable-pulseaudio --disable-alsa --disable-esd --disable-arts --disable-nas --disable-oss --disable-input-events \
    --disable-input-tslib --disable-assembly --disable-video-fbcon --disable-video-directfb --disable-video-svga \
    --disable-video-vgl --disable-video-wscons --disable-video-aalib --disable-video-caca --disable-video-ggi \
    --disable-shared --enable-static > ../sdl.log 2>&1
  make -j"$(nproc)" >> ../sdl.log 2>&1 && make install >> ../sdl.log 2>&1
  cd ..
fi

echo "dependencies ready in $DEPS"
ls "$DEPS/lib"
