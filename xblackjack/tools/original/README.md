# Running the 1993 original

Used for the M0 on Debian 12 (WSL), gcc 12, Motif 2.3.8, on an Xvfb display.
The upstream sources are not edited; the two aids below adapt them to today's
toolkit, and only in the build directory.

| File | What it does |
|---|---|
| `motif2-compat.h` | declares Motif functions that 2.3 still exports but no longer declares; passed with `-include` |
| `motif2-table.patch` | stops the `Table` widget from recursing without end at start-up (`TblResize`) |
| `fixtime.c` | `LD_PRELOAD` shim: `time()` returns `$XBJ_SEED`, so a seed always deals the same cards |

Needed: `libmotif-dev`, `libxm4`, `libx11-dev`, `libxt-dev`, `libxmu-dev`,
`xfonts-75dpi`.

The archive is not in this repository, because it contains the unlicensed
`Table` widget. Fetch `xblackjack-2.2.tar.Z` from
`ftp://ftp.gwdg.de/pub/x11/x.org/contrib/games/` and check it:
SHA-256 `c81a1313c3c77237b38bb029e965102542bde870a5dda6cda20f63c09241a0fb`.

```sh
mkdir -p build/X11 && ln -s /usr/include/Xm build/X11/Xm   # the sources include <X11/Xm/Xm.h>
tar -xzf xblackjack-2.2.tar.Z -C build
cd build/xblackjack-2.2
patch -p1 -l < ../../tools/original/motif2-table.patch
gcc -std=gnu89 -include ../../tools/original/motif2-compat.h -DVERSION='"2.2"' -I.. \
    Card.c Draw.c Main.c Strategy.c Table.c -o xblackjack -lXm -lXmu -lXt -lX11
XENVIRONMENT=$PWD/XBlackjack.MOTIF ./xblackjack
```

```sh
gcc -shared -fPIC -o fixtime.so ../../tools/original/fixtime.c
XBJ_SEED=12345 LD_PRELOAD=$PWD/fixtime.so XENVIRONMENT=$PWD/XBlackjack.MOTIF ./xblackjack
```

Add `-DDEBUG` to the compile line for the program's own trace on standard error:
the shuffled deck, the partial shuffles, the insurance bets and every payoff
with the bankroll.

Seeds checked on glibc: `188` K K against an ace (insurance), `1771` 9 9 against
6, `1785` 8 8 against 10 (shows the hint bug), `12345` 9 2 against 6.

The commands above assume Motif installed in the system. The M0 ran them against
a private unpacked copy of the Debian packages, with the matching `-I` and `-L`
options, so this system-wide form has not been run as written.
