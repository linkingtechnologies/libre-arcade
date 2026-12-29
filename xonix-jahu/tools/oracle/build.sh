#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the oracle: the original xonix.c from reference/ linked with stub.c.
#   sh tools/oracle/build.sh OUTPUT
# Needs gcc and the X11 headers (libx11-dev, x11proto-dev). XINCLUDE=dir points
# at headers unpacked elsewhere. No X library is linked.
# The one change to the source: three "exit ()" calls get an argument.
# -ftrivial-auto-var-init=zero (gcc 12) gives draw()'s "st", which the C can
# read before setting, the 0 of Debian's fix instead of whatever is in memory.
set -e
here=$(cd "$(dirname "$0")" && pwd)
out=$1
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tar -xzf "$here/../../reference/debian/xonix-jahu_1.1.orig.tar.gz" -C "$work" --strip-components=1
sed -i 's/exit ();/exit (1);/' "$work/xonix.c"
inc=${XINCLUDE:+-isystem $XINCLUDE}
gcc -std=gnu89 -w -O1 -fwrapv -ftrivial-auto-var-init=zero $inc -Dmain=xonix_main -c "$work/xonix.c" -o "$work/xonix.o"
printf 'int xonix_main (int, char **);\nint main (void) { static char *a[] = { "xonix", 0 }; return xonix_main (1, a); }\n' > "$work/start.c"
gcc -std=gnu11 -O1 -Wall -Wno-unused $inc -I"$work" "$here/stub.c" "$work/start.c" "$work/xonix.o" -lm -o "$out"
