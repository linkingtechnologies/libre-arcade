#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Runs the original over scripts on a virtual display.
# usage: sh run.sh BUILD-DIR JOBS
# JOBS is a directory with one NAME.script and NAME.meta ("END" then the frames to dump) per run; the run writes
# NAME.log and NAME.frames/.
# The builds find SFML through $SFML_ROOT, as in build.sh.
build=$1
jobs=$2
if [ -n "$SFML_ROOT" ]; then
    export LD_LIBRARY_PATH="$SFML_ROOT/usr/lib/x86_64-linux-gnu"
fi
export ALSOFT_DRIVERS=null
export LIBGL_ALWAYS_SOFTWARE=1
export GALLIUM_DRIVER=llvmpipe
export DISPLAY=:97
Xvfb $DISPLAY -screen 0 1280x1024x24 >/dev/null 2>&1 &
server=$!
sleep 2
status=0
for script in "$jobs"/*.script; do
    name=${script%.script}
    read -r end dump < "$name.meta"
    mkdir -p "$name.frames"
    (cd "$build/run" && LOG="$name.log" SCRIPT="$script" END="$end" DUMP="$dump" DUMPDIR="$name.frames" \
        LD_PRELOAD="$build/hook.so" timeout 600 "$build/game" >/dev/null 2>"$name.err") || {
        echo "failed: $name"; cat "$name.err"; status=1; }
done
kill $server
exit $status
