#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds the oracle and plays every game of the job list with the original.
# usage: sh run.sh ORIGINAL_FOLDER JOB_LIST OUTPUT_FOLDER
# Each job line is: NAME RULES SEED PLIES DEPTH AI_EVERY OPENING
set -e
original=$1
jobs=$2
out=$3
here=$(cd "$(dirname "$0")" && pwd)
build=$(mktemp -d)

sh "$here"/build.sh "$original" "$build"
mkdir -p "$out"
while read -r name rules seed plies depth every opening; do
	"$build"/oracle "$original/data/rules/$rules" "$seed" "$plies" "$depth" "$every" "$opening" < /dev/null > "$out/$name.txt"
done < "$jobs"
rm -rf "$build"
