#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds the original libraries and the oracle program outside the repository.
# usage: sh build.sh ORIGINAL_FOLDER BUILD_FOLDER
set -e
original=$1
build=$2
here=$(cd "$(dirname "$0")" && pwd)

rm -rf "$build"
mkdir -p "$build"
cp -r "$original"/. "$build"/
cd "$build"
# The text interface is enough here: take the X libraries out of the build.
sed -i 's/-DHNEFATAFL_UI_XLIB//; s/-lX11//g; s/-lXpm//g' src/uicx/mk.config src/uicx/makefile.in
# The original makefile puts -lm before the objects, so its last step (the program, not needed
# here) can fail; the two libraries are built before it.
make static CFLAGS=-O2 > build.log 2>&1 || true
test -f src/core/libhnefatafl.a && test -f src/aim/libhnefatafl_aim.a || { tail -n 20 build.log; exit 1; }
cc -O2 -DNDEBUG -Isrc -Isrc/core -Isrc/aim "$here"/oracle.c \
	src/aim/libhnefatafl_aim.a src/core/libhnefatafl.a -lm -o oracle
