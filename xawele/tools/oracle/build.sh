#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Compiles the original program's C files, unchanged, with our harness: sh build.sh OUTPUT
here=$(cd "$(dirname "$0")" && pwd)
ref="$here/../../reference/awele-1.0"
gcc -w -O2 -fcommon -I"$here/stub" -I"$ref" -o "$1" "$here/engine.c" "$ref/awelewish.c" "$ref/move.c" "$ref/util.c" "$ref/alphabeta.c"
