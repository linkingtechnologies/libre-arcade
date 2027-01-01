#!/bin/sh
# SDL 1.2.14 with X11 and OpenGL from its source tarball ($SDL_TARBALL), into $HOME/.cache/toycars-oracle/sdl.
# The GL headers must already be in $HOME/.cache/toycars-oracle/gl (build.sh puts them there).
set -e
OUT=$HOME/.cache/toycars-oracle
mkdir -p "$OUT/sdl-src"
cd "$OUT/sdl-src"
mkdir -p "$OUT/gl"
tar -xzf "${SDL_TARBALL:-$HOME/.cache/caph-oracle/deps/src/SDL-1.2.14.tar.gz}"
cd SDL-1.2.14
# libX11 1.5 and later declare _XData32 themselves, with const.
sed -i '/_XData32/s/register long \*data,/register _Xconst long *data,/' src/video/x11/SDL_x11sym.h
CPPFLAGS="-I$OUT/gl" CFLAGS="-O2 -w -std=gnu89" ./configure --prefix="$OUT/sdl" --disable-shared --enable-static \
  --enable-video-x11 --enable-video-opengl --disable-video-x11-xinerama --disable-video-x11-dga \
  --disable-video-x11-vm --disable-video-x11-xrandr --disable-video-x11-xv --disable-video-x11-xme \
  --disable-video-fbcon --disable-video-directfb --disable-alsa --disable-oss --disable-pulseaudio --disable-esd \
  --disable-nas --disable-arts --disable-input-tslib > configure.log 2>&1
make -j8 > make.log 2>&1 || { grep -m8 -E "error" make.log; exit 1; }
make install > install.log 2>&1
grep -E "^#define SDL_VIDEO_(DRIVER|OPENGL)" include/SDL_config.h
