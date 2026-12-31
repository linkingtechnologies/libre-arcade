#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the untouched original game, the library preloaded into it and the glyph dumper.
# usage: sh build.sh ORIGINAL-DIR OUTPUT-DIR
# SFML 2.5 is taken from the system, or from $SFML_ROOT when its packages are unpacked somewhere else.
set -e
original=$1
out=$2
tools=$(dirname "$0")
flags=""
libs=""
if [ -n "$SFML_ROOT" ]; then
    flags="-I$SFML_ROOT/usr/include"
    libs="-L$SFML_ROOT/usr/lib/x86_64-linux-gnu -Wl,-rpath-link,$SFML_ROOT/usr/lib/x86_64-linux-gnu"
fi
mkdir -p "$out/run"
cp -r "$original/dist/assets" "$out/run/"
g++ -std=c++17 -O2 -w $flags "$original"/*.cpp -o "$out/game" $libs -lsfml-audio -lsfml-graphics -lsfml-window -lsfml-system
g++ -std=c++17 -O2 -w -shared -fPIC $flags "$tools/hook.cpp" -o "$out/hook.so" $libs \
    -lsfml-audio -lsfml-graphics -lsfml-window -lsfml-system -l:libGL.so.1 -ldl
g++ -std=c++17 -O2 -w $flags "$tools/glyphs.cpp" -o "$out/glyphs" $libs -lsfml-graphics -lsfml-window -lsfml-system
