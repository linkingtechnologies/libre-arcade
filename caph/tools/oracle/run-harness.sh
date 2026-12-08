#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Runs one native harness variant (built by build.sh) on every scenario in scenarios/txt, or on the ones named.
#   run-harness.sh <variant> <out-dir> [scenario-name...]
# variant: original | strict | strict-instr | original-instr | original-o2
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
BUILD="${CAPH_BUILD:-$HOME/.cache/caph-oracle/build}"
variant="$1"; shift
out="$(realpath -m "$1")"; shift
mkdir -p "$out"
bin="$BUILD/harness-$variant"
[ -x "$bin" ] || { echo "no $bin: run build.sh" >&2; exit 1; }
data="$ROOT/reference/caph-1.1/share/caph"
if [ $# -eq 0 ]; then
  set -- $(cd "$ROOT/scenarios/txt" && ls *.txt | sed 's/\.txt$//')
fi
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
for name in "$@"; do
  # The trace is written on the Linux side first (much faster than /mnt/c), then copied.
  "$bin" "$data" "$ROOT/scenarios/txt/$name.txt" "$tmp/$name.jsonl" > "$tmp/$name.stdout"
  cp "$tmp/$name.jsonl" "$out/$name.jsonl"
done
echo "$variant: $# scenarios -> $out"
