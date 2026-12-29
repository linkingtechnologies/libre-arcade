#!/bin/sh
# Build the XPat2 1.07 engine (no X11) plus the M0 harness in a fresh directory.
# usage: build.sh <xpat2 orig tarball> <harness.c>
set -e
W=$(mktemp -d /tmp/xpat-m0.XXXXXX)
tar xzf "$1" -C "$W"
cp "$2" "$W/harness.c"
cd "$W"/xpat2-1.07/src
sed -i "s/long args\[24\];/long args[NARGS];/; s/unsigned char p\[4 \* 24\];/unsigned char p[4 * NARGS];/" loadsave.c
grep -q "long args\[NARGS\];" loadsave.c
gcc -std=gnu89 -g -O1 -fcommon -w -D_DEFAULT_SOURCE -DNO_CUSERID -DSCOREFILE='"/dev/null"' -DXPATLIBDIR='"/nonexistent"' -DLIBDIR='"/nonexistent"' -I. \
  -o "$W/xp" "$W/harness.c" rules.c moves.c hints.c util.c commands.c loadsave.c messages.c layout.c r_*.c -lm
echo "$W"
