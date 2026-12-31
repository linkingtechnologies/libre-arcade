#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the original nPush without a terminal and runs it over a set of input
# scripts. Needs a Unix shell with g++; --replay also needs python3 and the
# ncurses library.
#
# usage: oracle.sh WORKDIR [--replay]
#   WORKDIR holds one folder per script: levels/ and keys. Each gets frames.txt
#   and, with --replay, real.txt.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
work=$(cd "$1" && pwd)
g++ -O1 -D_GLIBCXX_ASSERTIONS -I "$here" -o "$work/npush" "$here/../../reference/npush-r37/npush.cpp" "$here/curses.cpp"
for dir in "$work"/*/; do
    cd "$dir"
    NPUSH_LOG="$dir/calls.log" "$work/npush" < keys > frames.txt || { echo "the original stopped in $dir" >&2; exit 1; }
    if [ "${2:-}" = "--replay" ]; then
        TERM=xterm LINES=24 COLUMNS=80 python3 "$here/replay.py" calls.log real.txt > /dev/null
    fi
done
