#!/bin/sh
# Builds the oracle harness from reference/ in a private directory.
# usage: build.sh OUTDIR
# Needs gcc, libmotif-dev and libxt-dev. No display is used. With Motif unpacked rather than installed, set XBJ_ROOT to the
# directory that holds usr/include.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
REF=$HERE/../../reference/xblackjack-2.2
OUT=$1
R=${XBJ_ROOT:-}
mkdir -p "$OUT/inc/X11"
ln -sfn "$R/usr/include/Xm" "$OUT/inc/X11/Xm"
cp "$REF"/*.c "$REF"/*.h "$OUT"/
cp "$HERE/Table.h" "$HERE/harness.c" "$OUT"/
cd "$OUT"
patch -s -p1 -l < "$HERE/fixes.patch"
INC="-I$OUT -I$OUT/inc -I$R/usr/include -I$R/usr/include/freetype2 -I/usr/include/freetype2"
CF="-std=gnu89 -O1 -fno-stack-protector -w $INC -DVERSION=\"2.2\""
gcc $CF -c Card.c Strategy.c
gcc $CF -Dmain=xbj_main -c Main.c
gcc -std=gnu99 -O1 -w $INC -c harness.c
# The libraries only supply their tables of strings: every call the program
# makes is answered by harness.c, whose definitions take precedence.
gcc Main.o Card.o Strategy.o harness.o -o harness -L"$R/usr/lib/x86_64-linux-gnu" -lXm -lXt -lX11 -Wl,-rpath-link,"$R/usr/lib/x86_64-linux-gnu"
