#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Compiles the frozen TaroTux sources in reference/ and writes a trace of its computer players.
# Usage: sh tools/oracle/run.sh <sessions> <deals per session> [first session] > trace.jsonl
# Needs a javac with --release 8 and a Java 8 runtime (the SecurityManager is used).
# One change to the original code, made on a copy: the unseeded Random of Hand.getRandom()
# becomes the harness's seeded one, so that its random choices can be repeated.
set -e
here=$(cd "$(dirname "$0")" && pwd)
ref=$(cd "$here/../../reference/tarotux-0.5.1" && pwd)
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
sep=:
if command -v cygpath >/dev/null 2>&1; then
  sep=';'; here=$(cygpath -m "$here"); ref=$(cygpath -m "$ref"); build=$(cygpath -m "$build")
fi

mkdir -p "$build/patched/tarotux/tarot/cards" "$build/classes" "$build/resources/tarotux/tux/images/cards"
sed 's/new Random()/tarotux.tarot.Trace.random/' "$ref/tarotux/tarot/cards/Hand.java" > "$build/patched/tarotux/tarot/cards/Hand.java"
grep -q 'tarotux.tarot.Trace.random' "$build/patched/tarotux/tarot/cards/Hand.java"

# The card pictures are not kept in reference/; the classes only need the files to exist.
i=0
while [ "$i" -lt 78 ]; do : > "$build/resources/tarotux/tux/images/cards/$(printf '%02d' "$i").gif"; i=$((i + 1)); done
cp "$ref"/tarotux/*.properties "$build/resources/tarotux/"

javac --release 8 -nowarn -encoding ISO-8859-1 -d "$build/classes" \
  -sourcepath "$build/patched$sep$ref" "$here/tarotux/tarot/Trace.java" "$build/patched/tarotux/tarot/cards/Hand.java" 1>&2

java -Djava.security.manager -Djava.security.policy="$here/policy" -Doracle.dir="$build" \
  -Djava.awt.headless=true -cp "$build/classes$sep$build/resources" tarotux.tarot.Trace "$@"
