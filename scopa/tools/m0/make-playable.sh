#!/bin/sh
# Test copy only: removes the two EXT:29 (buffer_screen) calls that stop Frotz 2.54.
# Usage: make-playable.sh <outdir>. Needs INFORM (Inform 6.31 binary).
set -e
D=$(cd "$(dirname "$0")" && pwd); R="$D/../../reference/scopa_z6"
mkdir -p "$1"; cp "$R/source/milcards.h" "$R/scopa.blb" "$1/"
sed 's|if (terpOK & V101) @"EXT:29S" -1 -> \([a-z]*\);|! test patch: buffer_screen removed|' "$R/source/scopa.inf" > "$1/scopa.inf"
cd "$1" && "${INFORM:?}" "+include_path=$PWD/" -v6 scopa.inf scopa.z6
