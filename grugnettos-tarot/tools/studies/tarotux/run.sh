#!/bin/sh
# Usage: sh run.sh <dir holding the unpacked TaroTux-0.5.1.jar>
# Needs a javac with --release 8 and a Java 8 runtime (the SecurityManager is used).
# The jar is not in this repository.
set -e
here=$(cd "$(dirname "$0")" && pwd)
src=$(cd "$1" && pwd)
sep=:
if command -v cygpath >/dev/null 2>&1; then sep=';'; here=$(cygpath -m "$here"); src=$(cygpath -m "$src"); fi
build=$(mktemp -d)
if command -v cygpath >/dev/null 2>&1; then build=$(cygpath -m "$build"); fi
javac --release 8 -nowarn -implicit:none -cp "$src" -d "$build" "$here/tarotux/tarot/Rig.java"
java -Djava.security.manager -Djava.security.policy="$here/policy" -Dtarotux.dir="$src" \
     -Djava.awt.headless=true -cp "$build$sep$src" tarotux.tarot.Rig
rm -rf "$build"
