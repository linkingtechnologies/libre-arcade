#!/bin/sh
# Draws every card with the original Draw.c on a private X server.
# usage: cards.sh OUTDIR          writes OUTDIR/cards.ppm
# Needs gcc, Xvfb and the X11, Xt, Xmu and Motif headers and libraries; with
# Motif unpacked rather than installed, set XBJ_ROOT as for build.sh.
# Then: node tools/frames.mjs OUTDIR/cards.ppm
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
REF=$HERE/../../reference/xblackjack-2.2
OUT=$1
R=${XBJ_ROOT:-}
mkdir -p "$OUT/inc/X11"
ln -sfn "$R/usr/include/Xm" "$OUT/inc/X11/Xm"
cp "$REF"/Draw.c "$REF"/*.h "$OUT"/
cp "$HERE/cards.c" "$OUT"/
cd "$OUT"
INC="-I$OUT -I$OUT/inc -I$R/usr/include -I$R/usr/include/freetype2 -I/usr/include/freetype2"
gcc -std=gnu89 -O1 -w $INC -c Draw.c
gcc -std=gnu99 -O1 -w $INC -c cards.c
gcc Draw.o cards.o -o cards -L"$R/usr/lib/x86_64-linux-gnu" -lXmu -lXt -lX11 -Wl,-rpath-link,"$R/usr/lib/x86_64-linux-gnu"
Xvfb :78 -screen 0 1280x1024x24 -nolisten tcp >/dev/null 2>&1 &
X=$!
trap 'kill $X' EXIT
sleep 1.5
DISPLAY=:78 LD_LIBRARY_PATH=$R/usr/lib/x86_64-linux-gnu ./cards "$OUT/cards.ppm"
echo "$OUT/cards.ppm"
