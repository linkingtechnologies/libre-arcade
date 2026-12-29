# Analysis harness (not a game)

Builds the XPat2 1.07 engine without X11, to deal games and test hints, undo
and saves. New code of this collection, GPL-3.0; it links with XPat2
(GPL-2.0-or-later). Linux or WSL with gcc:

```sh
sh tools/build.sh reference/originals/xpat2_1.07.orig.tar.gz "$PWD/tools/harness.c"
```

It prints a new directory under `/tmp` holding the program `xp`. Run it as
`xp <mode> <number-of-seeds>`; the modes are listed in `main()` of `harness.c`.
The script changes two array sizes in its temporary copy of `loadsave.c`
(see `docs/algorithms.md`). The archive is local only; download it from the URL
in `docs/archaeology.md`.

# Oracle and comparison

`oracolo.c` drives the original engine with random actions; `traccia.mjs`
repeats them on the JavaScript engine. Linux or WSL with gcc, plus Node:

```sh
node tools/casi.mjs 20 300 > cases.txt
X=$(sh tools/oracolo.sh reference/originals/xpat2_1.07.orig.tar.gz)
"$X" < cases.txt > trace.txt
node tools/traccia.mjs trace.txt
```

Without the original archive, pass `reference/xpat2-1.07-filtered` to
`oracolo.sh`. To record the test fixture again, use `node tools/casi.mjs 1 150`
and `gzip -9n` the trace into `test/fixtures/traccia.txt.gz`.
