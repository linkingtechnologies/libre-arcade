#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds the oracle from the untouched upstream archive (Linux or WSL, gcc and
# make; no X11 or curses needed). Usage: build.sh <output-binary>
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=$(realpath -m "$1")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tar -xzf "$here/../../reference/upstream/pente_2.2.5.orig.tar.gz" -C "$work"
cd "$work/pente-2.2.5"
HOME="$work" ./configure >/dev/null 2>&1
# Two widget files are not guarded for builds without X11; they are not used.
for dir in wmslib/obj-*; do
  for f in abut_abut abut_msg; do echo | gcc -c -x c - -o "$dir/$f.o"; done
done
make >"$work/make.log" 2>&1 || { tail -20 "$work/make.log"; exit 1; }
obj=$(ls -d obj-*)
gcc -O2 -I"$obj" -Isrc -Iwmslib/src "$here/harness.c" "$obj"/play.o "$obj"/board.o "$obj"/pe_snd.o \
  "$obj"/comp/*.o "$(find "$PWD" -name 'libwms*.a' | head -1)" -o "$out"
echo "built $out"
