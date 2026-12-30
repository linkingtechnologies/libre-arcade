#!/bin/sh
# Builds the harness and records the runs the port is compared with.
# usage: run.sh OUTDIR [steps-per-run] [runs-per-configuration]
# See build.sh for what it needs. Then: node tools/compare.mjs OUTDIR
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$1
STEPS=${2:-3000}
RUNS=${3:-8}
mkdir -p "$OUT/build"
sh "$HERE/build.sh" "$OUT/build"
LD_LIBRARY_PATH=${XBJ_ROOT:-}/usr/lib/x86_64-linux-gnu
export LD_LIBRARY_PATH
i=0
for config in "" "autoplay=1" "autoplay=2" "decks=2" "decks=6 autoplay=1" \
	"bankroll=3" "bankroll=7 autoplay=2" "bankroll=5000 betunit=5 adjust=1" \
	"bankroll=100000 betunit=2 adjust=1 autoplay=2"; do
	n=0
	while [ $n -lt "$RUNS" ]; do
		i=$((i + 1))
		"$OUT/build/harness" $((i * 7919 + 12345)) "$STEPS" $config > "$OUT/run-$(printf %03d $i).jsonl"
		n=$((n + 1))
	done
done
echo "$i runs of $STEPS steps in $OUT"
