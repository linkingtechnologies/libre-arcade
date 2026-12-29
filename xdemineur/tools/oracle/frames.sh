#!/bin/bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Plays the steps of tools/scenes.mjs on the original program, on a virtual X
# screen, with the three Debian patches the port follows, and saves a gzipped XWD dump for each "shot".
#   frames.sh STEPS OUTPUT_DIR
# Needs gcc, patch, Xvfb, xdotool, xwd and the libX11, libXext and libXpm
# headers. Without root, unpack those Debian packages somewhere and set
# XDM_ROOT to that directory: they are then used from a private namespace.
set -u
here=$(cd "$(dirname "$0")" && pwd)

if [ -n "${XDM_ROOT:-}" ] && [ -z "${XDM_INSIDE:-}" ]; then
   XDM_INSIDE=1 exec unshare -rmn bash "$0" "$@"
fi

work=$(mktemp -d /dev/shm/xdemineur-frames.XXXXXX)
XPID=
P=
cleanup() {
   [ -n "$P" ] && kill "$P" 2>/dev/null
   [ -n "$XPID" ] && kill "$XPID" 2>/dev/null
   rm -rf "$work"
}
trap cleanup EXIT

INC=
LIBS="-lXpm -lXext -lX11"
XKB=
if [ -n "${XDM_ROOT:-}" ]; then
   mount -t overlay overlay -o "lowerdir=$XDM_ROOT/usr/bin:/usr/bin" /usr/bin || exit 1
   mount -t tmpfs none /tmp || exit 1
   L=$XDM_ROOT/usr/lib/x86_64-linux-gnu
   export LD_LIBRARY_PATH=$L
   INC=-I$XDM_ROOT/usr/include
   SYS=/usr/lib/x86_64-linux-gnu
   LIBS="$L/libXpm.so.4 $SYS/libXext.so.6 $SYS/libX11.so.6"
   XKB="-xkbdir $XDM_ROOT/usr/share/X11/xkb"
fi

tar -xzf "$here/../../reference/xdemineur-2.1.1.tar.gz" -C "$work" --no-same-owner || exit 1
src=$work/xdemineur-2.1.1
for p in endgame optionmines minimal-size; do
   patch -s -d "$src" -p1 < "$here/$p.patch" || exit 1
done
gcc -std=gnu89 -w -I"$src" $INC -o "$work/xdemineur" \
   "$src/demineur.c" "$src/main.c" "$src/util.c" "$src/xdemineur.c" $LIBS || exit 1
gcc -shared -fPIC -o "$work/fixtime.so" "$here/fixtime.c" || exit 1

export DISPLAY=:97
Xvfb $DISPLAY -screen 0 900x560x24 -nolisten tcp -fp built-ins $XKB >"$work/xvfb.log" 2>&1 &
XPID=$!
sleep 2

# The window has a border of one pixel, hence the +1.
while read -r verb a b c d; do
   case $verb in
   start)
      FIXTIME=$a LD_PRELOAD=$work/fixtime.so "$work/xdemineur" -geometry "${b}x${c}" -m "$d" >/dev/null 2>&1 &
      P=$!
      sleep 1.2 ;;
   press)   xdotool mousemove $((b + 1)) $((c + 1)) mousedown "$a"; sleep 0.02 ;;
   release) xdotool mousemove $((b + 1)) $((c + 1)) mouseup "$a"; sleep 0.02 ;;
   tick)    sleep 0.1; kill -ALRM "$P"; sleep 0.05 ;;
   shot)    sleep 0.5; xwd -root -silent | gzip -1 > "$2/$a.xwd.gz" ;;
   stop)    kill "$P"; wait "$P" 2>/dev/null; P= ;;
   esac
done < "$1"
