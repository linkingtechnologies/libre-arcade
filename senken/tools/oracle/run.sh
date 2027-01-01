#!/bin/sh
# Builds the original Senken server rules with the M0 harness and checks that a
# game is reproducible from its random seed.
#
#   sh run.sh <unpacked senken-0.3.0 directory> [work directory]
#
# QUARTERS (default 8) sets the length of each game.
#
# The source tree is only read. Needs gcc; no other library.
set -e
here=$(cd "$(dirname "$0")" && pwd)
src=$(cd "$1" && pwd)
work=${2:-$(mktemp -d)}
rm -rf "$work/obj" "$work/games" "$work/img" "$work/run" "$work/out"
mkdir -p "$work/obj" "$work/run" "$work/out"
cp -r "$src/games" "$src/img" "$work/"
: > "$work/obj/config.h"

cflags="-g -O0 -std=gnu89 -fcommon -Wimplicit-function-declaration -Wint-conversion"
cflags="$cflags -I$work/obj -I$src/lib -I$src/server"
compile() {  # source, object name, extra flags
    gcc $cflags $3 -DPACKAGE='"senken"' -DVERSION='"0.3.0"' -DCONFIG_PREFIX='"/nowhere"' \
        -c "$1" -o "$work/obj/$2.o" 2>> "$work/out/warnings.txt"
}
for f in "$src"/lib/*.c "$src"/server/*.c; do
    name=$(basename "$f" .c)
    extra=
    [ "$name" = main ] && extra=-Dmain=senken_server_main
    compile "$f" "$name" "$extra" || { echo "compile failed: $f"; exit 1; }
done
compile "$here/harness.c" harness-raw ""
compile "$here/harness.c" harness-zero -DZERO_HEAP
objs=$(ls "$work"/obj/*.o | grep -v '/harness-')
gcc $objs "$work/obj/harness-raw.o" -o "$work/harness-raw" -lm
gcc $objs "$work/obj/harness-zero.o" -o "$work/harness-zero" -lm -Wl,--wrap=malloc,--wrap=realloc
echo "implicit declarations: $(grep -c 'implicit declaration' "$work/out/warnings.txt" || true)"
echo "int/pointer conversions: $(grep -c 'Wint-conversion' "$work/out/warnings.txt" || true)"

# The server looks for ../games/NAME and ../img/tiles.data from its directory.
# MALLOC_PERTURB_ fills fresh and freed heap blocks with a byte, which changes
# the result of any read of memory that was never written.
play() {  # binary, seed, perturb byte, script, transcript
    (cd "$work/run" && MALLOC_PERTURB_=$3 timeout ${LIMIT:-60} "$work/$1" "$2" "$5" < "$4" > server.log 2>&1) ||
        echo "harness $1 seed $2 perturb $3: exit $? (124 = still running after ${LIMIT:-60}s)" >> "$work/out/failures.txt"
}
script() {  # game name: no orders, a full dump every quarter
    echo "login tester x"
    echo "selectgame $1.game"
    for i in $(seq ${QUARTERS:-8}); do echo "!days 91"; echo "!dump"; done
}

status=0
same() { if cmp -s "$1" "$2"; then echo identical; else echo different; fi; }
check() {  # label, script
    o="$work/out/$1"
    start=$(date +%s%N)
    play harness-zero 1 0 "$2" "$o.zero-a"
    ms=$(( ($(date +%s%N) - start) / 1000000 ))
    play harness-zero 1 165 "$2" "$o.zero-b"
    play harness-zero 2 0 "$2" "$o.seed2"
    play harness-raw 1 0 "$2" "$o.raw-a"
    play harness-raw 1 165 "$2" "$o.raw-b"
    zero=$(same "$o.zero-a" "$o.zero-b")
    [ "$zero" = identical ] || status=1
    printf '%-10s zeroed heap: %-9s untouched heap: %-9s other seed: %-9s %7s bytes %6s ms\n' \
        "$1" "$zero" "$(same "$o.raw-a" "$o.raw-b")" "$(same "$o.zero-a" "$o.seed2")" \
        "$(stat -c %s "$o.zero-a")" "$ms"
}

for game in bigcity easy growcity iowa justplay makemoney; do
    script "$game" > "$work/out/$game.script"
    check "$game" "$work/out/$game.script"
done
check orders "$here/easy-orders.txt"
check commands "$here/commands.txt"
if [ -f "$work/out/failures.txt" ]; then cat "$work/out/failures.txt"; fi
echo "transcripts in $work/out"
exit $status
