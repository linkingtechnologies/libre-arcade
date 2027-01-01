#!/bin/sh
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the original XRot with driver.c from reference/ and runs it on a
# virtual X server. Commands on standard input, results on standard output.
# Needs gcc, the X11, Xext and Xpm headers, Xvfb, bdftopcf, mkfontdir, python3.
#
# The four backgrounds of the original are not in the repository: synthetic
# ones are made here, so that the pictures can be compared without them.
set -e
here=$(cd "$(dirname "$0")" && pwd)
src=$here/../../reference/xrot-2.0.0
work=${XROT_ORACLE_DIR:-$HOME/.cache/xrot-oracle}
rm -rf "$work"
mkdir -p "$work/fonts"
cp -r "$src/." "$work"

python3 - "$work" "$here/../../reference/font-adobe-75dpi" <<'PY'
import re, sys
work, fonts = sys.argv[1], sys.argv[2]
for n in range(4):
    pal = ['"%c c #%02X%02X%02X",' % (40 + i + (i >= 52), i * 4, 255 - i * 4, (i * 37) & 255) for i in range(64)]
    rows = []
    for y in range(200):
        rows.append(''.join(chr(40 + i + (i >= 52)) for i in (((x >> 3) + (y >> 3) * 3 + n * 16) % 64 for x in range(200))))
    open('%s/pixmap/bg%d.xpm' % (work, n + 1), 'w').write(
        '/* XPM */\nstatic char * bg%d_xpm[] = {\n"200 200 64 1",\n%s\n%s\n};\n'
        % (n + 1, '\n'.join(pal), '\n'.join('"%s",' % r for r in rows)))
# the Latin-1 part of each font, under the names the original asks for
for name in ('ncenI18', 'ncenR18', 'timB14'):
    head, *chars = open('%s/%s.bdf' % (fonts, name), encoding='latin-1').read().split('STARTCHAR')
    keep = [c for c in chars if int(re.search(r'\nENCODING (-?\d+)', c).group(1)) in range(32, 256)]
    head = head.replace('-ISO10646-1', '-ISO8859-1')
    head = re.sub(r'CHARSET_REGISTRY ".*"', 'CHARSET_REGISTRY "ISO8859"', head)
    head = re.sub(r'CHARSET_ENCODING ".*"', 'CHARSET_ENCODING "1"', head)
    head = re.sub(r'\nCHARS \d+', '\nCHARS %d' % len(keep), head)
    text = head + ''.join('STARTCHAR' + c for c in keep)
    if not text.rstrip().endswith('ENDFONT'):
        text = text.rstrip() + '\nENDFONT\n'
    open('%s/fonts/%s.bdf' % (work, name), 'w', encoding='latin-1').write(text)
PY
for f in "$work"/fonts/*.bdf; do
    bdftopcf -o "${f%.bdf}.pcf" "$f"
    rm "$f"
done
mkfontdir "$work/fonts"

cd "$work"
set -- -O2 -fcommon -w -DMITSHM -DHINT_TRUE "-DRECDIR=\"$work\"" '-DRECFILE="record"'
gcc "$@" -Dmain=xrot_main -c xrot.c
for f in xwin.c title.c record.c check_sp.c; do
    gcc "$@" -c "$f"
done
gcc "$@" -I. -c "$here/driver.c" -o driver.o
gcc -o driver driver.o xrot.o xwin.o title.o record.o check_sp.o -lXpm -lXext -lX11 -lm

# one private server, on the first display that is free
n=60
while [ -e /tmp/.X$n-lock ]; do n=$((n + 1)); done
Xvfb :$n -screen 0 640x480x24 -fp "$work/fonts,/usr/share/fonts/X11/misc" >/dev/null 2>&1 &
server=$!
trap 'kill $server' EXIT
i=0
while [ ! -e /tmp/.X11-unix/X$n ] && [ $i -lt 50 ]; do sleep 0.1; i=$((i + 1)); done
DISPLAY=:$n ./driver
