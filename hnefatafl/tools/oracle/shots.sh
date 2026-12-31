#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds the X version of the original and photographs its window on a virtual display.
# Needs a C compiler, the X11 and Xpm headers, Xvfb, xdotool, xwd and xwininfo.
# usage: sh shots.sh ORIGINAL_FOLDER JOB_LIST OUTPUT_FOLDER
# Each job line is: NAME RULES BUTTON CLICK_X CLICK_Y MOVES...   (BUTTON 0: no click; each move
# is four numbers, x1 y1 x2 y2)
set -e
original=$1
jobs=$2
out=$3
here=$(cd "$(dirname "$0")" && pwd)
build=$(mktemp -d)
mkdir -p "$out"

cp -r "$original"/. "$build"/
cd "$build"
# The original makefile puts -lm before the objects: build what it can, link the program by hand.
make static CFLAGS=-O2 > build.log 2>&1 || true
(cd src/uicx && cc -O2 -o hnefatafl *.o xlib/*.o ../aim/libhnefatafl_aim.a ../core/libhnefatafl.a \
	gleipnir/libgleipnir_lang.a gleipnir/libgleipnir_lineread.a gleipnir/libgleipnir_lines.a \
	gleipnir/libgleipnir_line.a -lm -lX11 -lXpm) || { grep -m5 error build.log; exit 1; }
cc -O2 -o wm "$here"/wm.c -lX11

display=:97
Xvfb $display -screen 0 1280x1100x24 > /dev/null 2>&1 &
server=$!
sleep 1
export DISPLAY=$display LANG=C.UTF-8
./wm &
manager=$!
sleep 1

while read -r name rules button x y moves; do
	mkfifo input
	src/uicx/hnefatafl -C -d "$build"/data -r "$rules" < input > run.log 2>&1 &
	program=$!
	exec 3> input
	set -- $moves
	while [ $# -ge 4 ]; do
		echo "m $1 $2 $3 $4" >&3
		shift 4
	done
	echo x >&3
	window=
	tries=0
	while [ -z "$window" ] && [ $tries -lt 50 ]; do
		sleep 0.1
		tries=$((tries + 1))
		window=$(xwininfo -root -tree | awk '$1 ~ /^0x/ && !/ 1x1\+/ { print $1; exit }')
	done
	sleep 0.6
	if [ "$button" != 0 ]; then
		xdotool mousemove --window "$window" "$x" "$y" click "$button"
		sleep 0.4
	fi
	xwd -id "$window" -silent > "$out/$name.xwd"
	exec 3>&-
	kill $program 2> /dev/null || true
	wait $program 2> /dev/null || true
	rm input
done < "$jobs"

kill $manager $server
rm -rf "$build"
