#!/bin/sh
# Usage: sh run.sh <dir holding the extracted 0.1.98 source folders>
# Needs gcc on Linux (or WSL); no GLib, libxml or GTK. The sources are not in this repository.
set -e
here=$(cd "$(dirname "$0")" && pwd)
src=$(cd "$1" && pwd)
server="$src/maitretarot-0.1.98/src"
out=$(mktemp)
gcc -O1 -w -I"$here/shim" -I"$server" -I"$src/libmaitretarot-0.1.98/src" -include "$here/quiet.h" \
    -Daccept=harness_accept -Dtime=harness_time "$here/harness.c" "$server/rules.c" -o "$out"
"$out"
rm -f "$out"
